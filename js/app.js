// D:\CreativeTrainer\js\app.js
// Главный координатор приложения CreativeTrainer

import {
  initDB,
  getSettings,
  saveSettings,
  getStats,
  getAllJournalEntries,
  deleteJournalEntry,
  completeExerciseTransaction,
  exportAllDataJSON,
  importAllDataJSON,
  clearAllUserData
} from "./db.js";

import {
  getCategories,
  getAllExercises,
  getExerciseById,
  getRandomExercise,
  getExerciseDataForLevel
} from "./exercises.js";

import { awardCompletion, calculateRank } from "./gamification.js";
import { sfx, showToast, renderExerciseCard, renderJournal, renderProgress } from "./ui.js";

// Текущее состояние приложения в памяти
const state = {
  currentExercise: null,
  currentLevel: "normal", // 'normal' | 'turbo' | 'turbo2'
  hintRevealed: false,
  exampleRevealed: false,
  selfCheckRevealed: false,
  checkedCriteria: [],
  draftText: "",
  activeTab: "trainer",
  deferredPrompt: null,
  isSubmitting: false,
  nextExerciseTimer: null
};

// Инициализация при загрузке страницы
document.addEventListener("DOMContentLoaded", async () => {
  try {
    await initDB();
    const settings = getSettings();
    state.currentLevel = settings.level || "normal";
    sfx.enabled = settings.soundEnabled ?? true;

    // Регистрация Service Worker для PWA
    registerServiceWorker();

    // Слушатель установки PWA
    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      state.deferredPrompt = e;
      const installBtn = document.getElementById("btn-install-pwa");
      if (installBtn) installBtn.style.display = "inline-flex";
    });

    setupNavigation();
    setupLevelToggles();
    setupSettingsControls();
    updateHeaderStats();

    // Загрузка стартового упражнения
    const lastId = settings.lastExerciseId;
    state.currentExercise = lastId ? getExerciseById(lastId) : getRandomExercise();
    loadDraft();
    renderCurrentExercise();
  } catch (err) {
    console.error("Initialization error:", err);
    showToast("Ошибка загрузки данных: " + err.message, "error", "⚠️");
  }
});

// Регистрация Service Worker
function registerServiceWorker() {
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker
        .register("./sw.js")
        .then((reg) => {
          console.log("Service Worker registered successfully:", reg.scope);
        })
        .catch((err) => {
          console.warn("Service Worker registration failed:", err);
        });
    });
  }
}

// Навигация по вкладкам (Тренажёр / Журнал / Прогресс / Настройки)
function setupNavigation() {
  const tabs = document.querySelectorAll(".nav-item");
  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const target = tab.getAttribute("data-tab");
      switchTab(target);
    });
  });

  const nextBtn = document.getElementById("btn-next-exercise");
  if (nextBtn) {
    nextBtn.addEventListener("click", () => {
      sfx.play("click");
      pickNextExercise();
    });
  }

  const installBtn = document.getElementById("btn-install-pwa");
  if (installBtn) {
    installBtn.addEventListener("click", async () => {
      if (state.deferredPrompt) {
        state.deferredPrompt.prompt();
        const { outcome } = await state.deferredPrompt.userChoice;
        if (outcome === "accepted") {
          installBtn.style.display = "none";
          showToast("IDEA FORGE успешно установлена!", "success", "📲");
        }
        state.deferredPrompt = null;
      }
    });
  }
}

export function switchTab(tabId) {
  state.activeTab = tabId;
  sfx.play("click");

  // Переключение классов активной вкладки
  document.querySelectorAll(".nav-item").forEach((btn) => {
    btn.classList.toggle("active", btn.getAttribute("data-tab") === tabId);
  });

  // Переключение видимости секций
  document.querySelectorAll(".view-section").forEach((sec) => {
    sec.classList.toggle("active", sec.id === `view-${tabId}`);
  });

  // Динамическая загрузка данных нужного экрана
  if (tabId === "journal") {
    loadAndRenderJournal();
  } else if (tabId === "progress") {
    renderProgress(getStats());
  } else if (tabId === "settings") {
    syncSettingsView();
  }
}

// Переключатели уровня сложности: Обычный / Турбо / Турбо2
function setupLevelToggles() {
  const buttons = document.querySelectorAll(".level-toggle-btn");
  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const lvl = btn.getAttribute("data-level");
      if (lvl === state.currentLevel || state.isSubmitting) return;

      state.currentLevel = lvl;
      saveSettings({ level: lvl });
      sfx.play("click");

      // Загружаем сохранённое состояние самопроверки для нового уровня, не теряя текст
      loadCheckStateForCurrentLevel();

      updateLevelButtonsUI();
      renderCurrentExercise();

      const messages = {
        normal: "Включен базовый режим изобретательства",
        turbo: "⚡ Активирован режим Турбо: добавлены строгие ограничения!",
        turbo2: "🔥 Внимание: активирован максимальный системный вызов Турбо2!"
      };
      showToast(messages[lvl] || "Уровень обновлен", lvl === "normal" ? "info" : "turbo", lvl === "turbo2" ? "🔥" : "⚡");
    });
  });

  updateLevelButtonsUI();
}

function updateLevelButtonsUI() {
  const buttons = document.querySelectorAll(".level-toggle-btn");
  buttons.forEach((btn) => {
    const lvl = btn.getAttribute("data-level");
    btn.classList.toggle("active", lvl === state.currentLevel);
  });
}

// Отображение текущего упражнения
function renderCurrentExercise() {
  if (!state.currentExercise) return;

  const exData = getExerciseDataForLevel(state.currentExercise, state.currentLevel);

  renderExerciseCard(exData, {
    hintRevealed: state.hintRevealed,
    exampleRevealed: state.exampleRevealed,
    selfCheckRevealed: state.selfCheckRevealed,
    checkedCriteria: state.checkedCriteria,
    draftText: state.draftText
  });

  attachCardEventListeners();
  updateWordCounter();
}

function attachCardEventListeners() {
  // Кнопка подсказки
  const hintBtn = document.getElementById("btn-toggle-hint");
  if (hintBtn) {
    hintBtn.addEventListener("click", () => {
      state.hintRevealed = !state.hintRevealed;
      sfx.play("click");
      renderCurrentExercise();
    });
  }

  // Кнопка перехода к самопроверке идеи
  const checkBtn = document.getElementById("btn-self-check");
  if (checkBtn) {
    checkBtn.addEventListener("click", () => {
      const text = (state.draftText || "").trim();
      if (text.length < 5) {
        showToast("Пожалуйста, сначала сформулируйте вашу идею (хотя бы пару слов).", "warning", "✍️");
        const textarea = document.getElementById("solution-input");
        if (textarea) textarea.focus();
        return;
      }
      state.selfCheckRevealed = true;
      saveCheckState();
      sfx.play("click");
      renderCurrentExercise();
      showToast("Критерии открыты! Проверьте решение и дополните мысль.", "info", "📋");
    });
  }

  // Чекбоксы критериев самопроверки
  const checkboxes = document.querySelectorAll(".criteria-checkbox");
  checkboxes.forEach((cb) => {
    cb.addEventListener("change", () => {
      const idx = parseInt(cb.getAttribute("data-index"), 10);
      const isChecked = cb.checked;
      const set = new Set(state.checkedCriteria);
      if (isChecked) {
        set.add(idx);
      } else {
        set.delete(idx);
      }
      state.checkedCriteria = Array.from(set).sort((a, b) => a - b);
      saveCheckState();
      sfx.play("click");

      const parentLabel = cb.closest(".criteria-item");
      if (parentLabel) {
        parentLabel.classList.toggle("checked", isChecked);
      }
      const counter = document.getElementById("criteria-counter");
      if (counter && state.currentExercise) {
        const exData = getExerciseDataForLevel(state.currentExercise, state.currentLevel);
        const total = exData.criteria ? exData.criteria.length : 0;
        counter.textContent = `${state.checkedCriteria.length} из ${total}`;
      }
    });
  });

  // Кнопка примера (доступна во время/после самопроверки)
  const exBtn = document.getElementById("btn-toggle-example");
  if (exBtn) {
    exBtn.addEventListener("click", () => {
      state.exampleRevealed = !state.exampleRevealed;
      sfx.play("click");
      renderCurrentExercise();
    });
  }

  // Поле ввода решения (автосохранение черновика)
  const textarea = document.getElementById("solution-input");
  if (textarea) {
    textarea.addEventListener("input", (e) => {
      state.draftText = e.target.value;
      saveDraft();
      updateWordCounter();
    });
  }

  // Кнопка сохранения в Журнал
  const saveBtn = document.getElementById("btn-save-journal");
  if (saveBtn) {
    saveBtn.addEventListener("click", handleSaveToJournal);
  }

  // Кнопка устного выполнения
  const oralBtn = document.getElementById("btn-oral-done");
  if (oralBtn) {
    oralBtn.addEventListener("click", handleOralDone);
  }
}

function setCompletionButtonsDisabled(disabled) {
  const saveBtn = document.getElementById("btn-save-journal");
  const oralBtn = document.getElementById("btn-oral-done");
  if (saveBtn) saveBtn.disabled = disabled;
  if (oralBtn) oralBtn.disabled = disabled;
}

async function finalizeExerciseCompletion({ isWritten, entry = null, wordCount = 0 }) {
  if (state.isSubmitting || !state.currentExercise) return;

  state.isSubmitting = true;
  setCompletionButtonsDisabled(true);

  const exData = getExerciseDataForLevel(state.currentExercise, state.currentLevel);
  const hintsCount = state.hintRevealed ? 1 : 0;
  const exampleSeen = state.exampleRevealed;

  const session = {
    exerciseId: exData.id,
    level: state.currentLevel,
    action: isWritten ? "solved_written" : "solved_oral",
    hintsUsed: hintsCount,
    exampleViewed: exampleSeen
  };

  if (isWritten) {
    session.criteriaCheckedCount = state.checkedCriteria.length;
    session.totalCriteria = exData.criteria ? exData.criteria.length : 0;
  }

  try {
    const txResult = await completeExerciseTransaction({
      session,
      journalEntry: isWritten ? entry : null
    });

    const categoryByExerciseId = new Map(
      getAllExercises()
        .filter((ex) => ex && ex.id && ex.category)
        .map((ex) => [ex.id, ex.category])
    );
    const uniqueCategories = Array.from(
      new Set(
        (txResult.completedExerciseIds || [])
          .map((id) => categoryByExerciseId.get(id))
          .filter(Boolean)
      )
    );

    const reward = awardCompletion({
      level: state.currentLevel,
      isWritten,
      isRepeat: txResult.isRepeat,
      wordCount,
      category: exData.categoryKey,
      uniqueCategories,
      hintsUsed: hintsCount,
      exampleViewed: exampleSeen
    });

    sfx.play("success");

    if (reward.isRepeat) {
      const msg = isWritten
        ? "Идея сохранена в Журнал (0 XP — повтор на этом уровне)"
        : "Повторная тренировка засчитана (0 XP — уже решено на этом уровне)";
      showToast(msg, "info", isWritten ? "📜" : "🔁");
    } else {
      const msg = isWritten
        ? `+${reward.xpGained} XP! Идея сохранена в Журнал`
        : `+${reward.xpGained} XP! Упражнение засчитано`;
      showToast(msg, isWritten ? "success" : "info", isWritten ? "📜" : "✅");
    }

    if (!reward.isRepeat && reward.unlockedNow && reward.unlockedNow.length > 0) {
      const achDelay = isWritten ? 600 : 500;
      reward.unlockedNow.forEach((ach) => {
        setTimeout(() => {
          sfx.play("level_up");
          showToast(`Новое достижение: «${ach.title}»!`, "turbo", ach.icon);
        }, achDelay);
      });
    }

    clearDraft();
    updateHeaderStats();

    if (isWritten) {
      state.nextExerciseTimer = setTimeout(() => {
        pickNextExercise();
      }, 1200);
    } else {
      pickNextExercise();
    }
  } catch (err) {
    console.error("Completion error:", err);
    showToast("Ошибка сохранения: " + err.message, "error", "⚠️");
    state.isSubmitting = false;
    setCompletionButtonsDisabled(false);
  }
}

// Обработка сохранения решения в Журнал
async function handleSaveToJournal() {
  if (state.isSubmitting || !state.currentExercise) return;

  const text = (state.draftText || "").trim();
  if (text.length < 5) {
    showToast("Пожалуйста, опишите вашу мысль подробнее (хотя бы пару слов).", "warning", "✍️");
    return;
  }

  const exData = getExerciseDataForLevel(state.currentExercise, state.currentLevel);
  const words = text.split(/\s+/).filter(Boolean).length;

  const entry = {
    exerciseId: exData.id,
    title: exData.title,
    task: exData.task,
    category: exData.categoryKey,
    categoryName: exData.categoryName,
    level: state.currentLevel,
    components: exData.components,
    userSolution: text,
    wordCount: words,
    criteriaChecked: state.checkedCriteria,
    totalCriteria: exData.criteria ? exData.criteria.length : 0
  };

  await finalizeExerciseCompletion({ isWritten: true, entry, wordCount: words });
}

// Обработка устного решения
async function handleOralDone() {
  await finalizeExerciseCompletion({ isWritten: false });
}

function pickNextExercise() {
  if (state.nextExerciseTimer) {
    clearTimeout(state.nextExerciseTimer);
    state.nextExerciseTimer = null;
  }
  state.isSubmitting = false;

  const settings = getSettings();
  state.currentExercise = getRandomExercise(settings.categoryFilter, state.currentExercise?.id);
  state.hintRevealed = false;
  state.exampleRevealed = false;
  loadDraft();

  saveSettings({ lastExerciseId: state.currentExercise.id });
  renderCurrentExercise();
}

// Обновление шапки с опытом и уровнем
function updateHeaderStats() {
  const stats = getStats();
  const rank = calculateRank(stats.xp);

  const levelBadge = document.getElementById("header-level-badge");
  const xpBadge = document.getElementById("header-xp-badge");

  if (levelBadge) {
    levelBadge.innerHTML = `${rank.icon} Ур. ${rank.level}`;
  }
  if (xpBadge) {
    xpBadge.textContent = `${stats.xp} XP`;
  }
}

// Загрузка и рендеринг Журнала
async function loadAndRenderJournal() {
  const entries = await getAllJournalEntries();
  renderJournal(entries, null, async (idToDelete) => {
    await deleteJournalEntry(idToDelete);
    sfx.play("click");
    showToast("Запись удалена из Журнала", "info", "🗑");
    loadAndRenderJournal();
  });
}

// Настройки, Экспорт и Импорт
function setupSettingsControls() {
  const soundToggle = document.getElementById("setting-sound");
  if (soundToggle) {
    soundToggle.checked = sfx.enabled;
    soundToggle.addEventListener("change", (e) => {
      sfx.enabled = e.target.checked;
      saveSettings({ soundEnabled: e.target.checked });
      if (sfx.enabled) sfx.play("click");
    });
  }

  // Экспорт данных
  const exportBtn = document.getElementById("btn-export-data");
  if (exportBtn) {
    exportBtn.addEventListener("click", async () => {
      try {
        const jsonStr = await exportAllDataJSON();
        const blob = new Blob([jsonStr], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        const dateStr = new Date().toISOString().slice(0, 10);
        a.href = url;
        a.download = `creativetrainer_backup_${dateStr}.json`;
        a.click();
        URL.revokeObjectURL(url);
        sfx.play("success");
        showToast("Резервная копия успешно выгружена!", "success", "📥");
      } catch (err) {
        showToast("Ошибка экспорта: " + err.message, "error", "⚠️");
      }
    });
  }

  // Импорт данных
  const importInput = document.getElementById("import-file-input");
  const importBtn = document.getElementById("btn-import-trigger");
  if (importBtn && importInput) {
    importBtn.addEventListener("click", () => importInput.click());
    importInput.addEventListener("change", async (e) => {
      const file = e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = async (event) => {
        try {
          await importAllDataJSON(event.target.result);
          const importedSettings = getSettings();
          const restoredExercise = importedSettings.lastExerciseId
            ? getExerciseById(importedSettings.lastExerciseId)
            : null;
          if (restoredExercise?.id === importedSettings.lastExerciseId) {
            state.currentExercise = restoredExercise;
            state.hintRevealed = false;
            state.exampleRevealed = false;
            loadDraft();
          }
          state.currentLevel = ["normal", "turbo", "turbo2"].includes(importedSettings.level)
            ? importedSettings.level
            : "normal";
          sfx.enabled = importedSettings.soundEnabled ?? true;
          loadCheckStateForCurrentLevel();
          updateLevelButtonsUI();
          syncSettingsView();
          sfx.play("success");
          showToast("Данные успешно восстановлены!", "success", "🔄");
          updateHeaderStats();
          renderCurrentExercise();
          if (state.activeTab === "journal") loadAndRenderJournal();
          if (state.activeTab === "progress") renderProgress(getStats());
        } catch (err) {
          showToast("Ошибка импорта: " + err.message, "error", "⚠️");
        }
      };
      reader.readAsText(file);
      importInput.value = "";
    });
  }

  // Очистка данных
  const clearBtn = document.getElementById("btn-clear-data");
  if (clearBtn) {
    clearBtn.addEventListener("click", async () => {
      if (confirm("Вы уверены? Это действие безвозвратно удалит ваш прогресс, достижения и все записи Журнала.")) {
        await clearAllUserData();
        sfx.play("click");
        showToast("Все данные сброшены", "info", "🔄");
        updateHeaderStats();
        pickNextExercise();
        switchTab("trainer");
      }
    });
  }
}

function syncSettingsView() {
  const settings = getSettings();
  const soundToggle = document.getElementById("setting-sound");
  if (soundToggle) soundToggle.checked = settings.soundEnabled ?? true;
}

// Работа с черновиком и состоянием самопроверки
function saveDraft() {
  if (state.currentExercise) {
    localStorage.setItem(`ct_draft_${state.currentExercise.id}`, state.draftText);
  }
}

function loadDraft() {
  if (state.currentExercise) {
    state.draftText = localStorage.getItem(`ct_draft_${state.currentExercise.id}`) || "";
    loadCheckStateForCurrentLevel();
  }
}

function saveCheckState() {
  if (state.currentExercise) {
    localStorage.setItem(
      `ct_check_${state.currentExercise.id}_${state.currentLevel}`,
      JSON.stringify({
        revealed: state.selfCheckRevealed,
        checked: state.checkedCriteria
      })
    );
  }
}

function loadCheckStateForCurrentLevel() {
  if (!state.currentExercise) return;
  try {
    const savedCheck = localStorage.getItem(
      `ct_check_${state.currentExercise.id}_${state.currentLevel}`
    );
    if (savedCheck) {
      const parsed = JSON.parse(savedCheck);
      state.selfCheckRevealed = !!parsed.revealed;
      state.checkedCriteria = Array.isArray(parsed.checked) ? parsed.checked : [];
    } else {
      state.selfCheckRevealed = false;
      state.checkedCriteria = [];
    }
  } catch (e) {
    state.selfCheckRevealed = false;
    state.checkedCriteria = [];
  }
}

function clearDraft() {
  state.draftText = "";
  state.selfCheckRevealed = false;
  state.checkedCriteria = [];
  if (state.currentExercise) {
    localStorage.removeItem(`ct_draft_${state.currentExercise.id}`);
    localStorage.removeItem(`ct_check_${state.currentExercise.id}_${state.currentLevel}`);
  }
  const textarea = document.getElementById("solution-input");
  if (textarea) textarea.value = "";
  updateWordCounter();
}

function updateWordCounter() {
  const counter = document.getElementById("word-counter");
  if (!counter) return;
  const words = (state.draftText || "").trim().split(/\s+/).filter(Boolean).length;
  counter.textContent = `Слов: ${words}`;
}
