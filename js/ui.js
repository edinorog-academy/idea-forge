// D:\CreativeTrainer\js\ui.js
// Рендеринг интерфейса, анимации, аудио-эффекты через Web Audio API и уведомления

import { calculateRank, ACHIEVEMENTS } from "./gamification.js";

// Лёгкий звуковой синтезатор на Web Audio API (0 байт внешних файлов, 100% офлайн)
class SoundFX {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  init() {
    if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
    }
  }

  play(type = "click") {
    if (!this.enabled) return;
    try {
      this.init();
      if (!this.ctx) return;
      if (this.ctx.state === "suspended") {
        this.ctx.resume();
      }

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.connect(gain);
      gain.connect(this.ctx.destination);

      const now = this.ctx.currentTime;

      if (type === "click") {
        osc.frequency.setValueAtTime(600, now);
        osc.frequency.exponentialRampToValueAtTime(300, now + 0.05);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
        osc.start(now);
        osc.stop(now + 0.05);
      } else if (type === "success") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.setValueAtTime(660, now + 0.08);
        osc.frequency.setValueAtTime(880, now + 0.16);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.start(now);
        osc.stop(now + 0.28);
      } else if (type === "level_up") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.1);
        osc.frequency.setValueAtTime(783.99, now + 0.2);
        osc.frequency.setValueAtTime(1046.5, now + 0.3);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
        osc.start(now);
        osc.stop(now + 0.5);
      }
    } catch (e) {
      // Игнорируем блокировки автовоспроизведения
    }
  }
}

export const sfx = new SoundFX();

// Всплывающие уведомления (Toast)
export function showToast(message, type = "info", icon = "💡") {
  const container = document.getElementById("toast-container");
  if (!container) return;

  const toast = document.createElement("div");
  toast.className = `toast toast-${type} animate-fade-in`;
  toast.innerHTML = `
    <span class="toast-icon">${icon}</span>
    <span class="toast-msg">${message}</span>
  `;

  container.appendChild(toast);

  setTimeout(() => {
    toast.classList.add("toast-hiding");
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

// Рендеринг карточки упражнения
export function renderExerciseCard(exData, state = { hintRevealed: false, exampleRevealed: false, selfCheckRevealed: false, checkedCriteria: [], draftText: "" }) {
  const card = document.getElementById("exercise-card");
  if (!card) return;

  const levelLabels = {
    normal: { text: "Обычный", class: "badge-normal", icon: "🟢" },
    turbo: { text: "Турбо", class: "badge-turbo", icon: "⚡" },
    turbo2: { text: "Турбо2", class: "badge-turbo2", icon: "🔥" }
  };

  const levelInfo = levelLabels[exData.level] || levelLabels.normal;

  // Компоненты-теги
  const componentsHtml = exData.components
    .map((c) => `<span class="tag-component">🧩 ${escapeHtml(c)}</span>`)
    .join('<span class="tag-plus">+</span>');

  // Модификаторы Турбо / Турбо2
  let modifierHtml = "";
  if (exData.level === "turbo" && exData.modifier) {
    modifierHtml = `
      <div class="callout callout-turbo animate-fade-in">
        <div class="callout-header">⚡ Ограничение Турбо:</div>
        <div class="callout-text">${exData.modifier}</div>
      </div>
    `;
  } else if (exData.level === "turbo2" && exData.systemChallenge) {
    modifierHtml = `
      <div class="callout callout-turbo2 animate-fade-in">
        <div class="callout-header">🔥 Системный вызов Турбо2:</div>
        <div class="callout-text">${exData.systemChallenge}</div>
      </div>
    `;
  }

  // Подсказки
  let hintsHtml = "";
  if (state.hintRevealed && exData.hints.length > 0) {
    hintsHtml = `
      <div class="insight-box insight-hints animate-fade-in">
        <div class="insight-title">🔍 Эвристический намёк:</div>
        <ul class="insight-list">
          ${exData.hints.map((h) => `<li>${h}</li>`).join("")}
        </ul>
      </div>
    `;
  }

  // Пример решения (доступен только после перехода к самопроверке)
  let exampleHtml = "";
  if (state.selfCheckRevealed && state.exampleRevealed && exData.example) {
    exampleHtml = `
      <div class="insight-box insight-example animate-fade-in">
        <div class="insight-title">📖 Образец изобретательского решения:</div>
        <div class="example-concept"><strong>💡 Концепция:</strong> ${exData.example.concept}</div>
        <div class="example-viability"><strong>🛠 Реализуемость:</strong> ${exData.example.viability}</div>
      </div>
    `;
  }

  // Блок критериев самопроверки
  let criteriaHtml = "";
  if (state.selfCheckRevealed && exData.criteria && exData.criteria.length > 0) {
    const checkedArr = Array.isArray(state.checkedCriteria) ? state.checkedCriteria : [];
    const checkedCount = checkedArr.length;
    const totalCount = exData.criteria.length;

    const itemsHtml = exData.criteria
      .map((crit, idx) => {
        const isChecked = checkedArr.includes(idx);
        return `
          <label class="criteria-item ${isChecked ? "checked" : ""}" data-index="${idx}">
            <input type="checkbox" class="criteria-checkbox" data-index="${idx}" ${isChecked ? "checked" : ""}>
            <span class="criteria-text">${crit}</span>
          </label>
        `;
      })
      .join("");

    criteriaHtml = `
      <div class="criteria-box animate-fade-in" id="criteria-box">
        <div class="criteria-header">
          <div class="criteria-title">
            <span>📋 Чек-лист самопроверки решения:</span>
          </div>
          <span class="criteria-counter-badge" id="criteria-counter">${checkedCount} из ${totalCount}</span>
        </div>
        <p class="criteria-desc">
          Отметьте критерии, которым уже отвечает ваше решение. Вы можете дополнить или улучшить текст ниже с учётом этих требований:
        </p>
        <div class="criteria-list">
          ${itemsHtml}
        </div>
      </div>
    `;
  }

  // Кнопки действий зависят от этапа: до самопроверки или во время/после неё
  let actionsHtml = "";
  let labelText = "✍️ Ваша первоначальная идея:";
  if (!state.selfCheckRevealed) {
    actionsHtml = `
      <div class="solution-actions">
        <button class="btn btn-primary btn-check-idea" id="btn-self-check">
          🔍 Проверить мою идею
        </button>
        <button class="btn btn-secondary" id="btn-oral-done">
          ✅ Решено устно
        </button>
      </div>
    `;
  } else {
    labelText = "✍️ Ваша идея (дополните с учётом критериев):";
    actionsHtml = `
      <div class="solution-actions">
        <button class="btn btn-primary" id="btn-save-journal">
          💾 Сохранить в Журнал
        </button>
        <button class="btn btn-helper" id="btn-toggle-example">
          📖 ${state.exampleRevealed ? "Скрыть образец" : "Сравнить с образцом"}
        </button>
        <button class="btn btn-secondary" id="btn-oral-done">
          ✅ Решено устно
        </button>
      </div>
    `;
  }

  card.innerHTML = `
    <div class="exercise-header">
      <div class="category-badge">
        <span class="category-icon">${exData.categoryIcon}</span>
        <span class="category-name">${exData.categoryName}</span>
      </div>
      <div class="level-badge ${levelInfo.class}">
        ${levelInfo.icon} ${levelInfo.text}
      </div>
    </div>

    <h2 class="exercise-title">${exData.title}</h2>

    <div class="components-row">
      ${componentsHtml}
    </div>

    <div class="exercise-task-box">
      <div class="task-label">🎯 Изобретательская задача:</div>
      <p class="task-text">${exData.task}</p>
    </div>

    ${modifierHtml}

    <div class="exercise-helpers">
      <button class="btn btn-helper" id="btn-toggle-hint">
        🔍 ${state.hintRevealed ? "Скрыть намёк" : "Дай намёк"}
      </button>
    </div>

    ${hintsHtml}

    <div class="solution-area">
      <label for="solution-input" class="solution-label">
        <span>${labelText}</span>
        <span class="word-counter" id="word-counter">Слов: 0</span>
      </label>
      <textarea
        id="solution-input"
        class="solution-textarea"
        placeholder="Опишите, как работает ваше изобретение: физический принцип, польза, преодоление ограничений..."
        rows="4"
      >${escapeHtml(state.draftText || "")}</textarea>

      ${criteriaHtml}
      ${exampleHtml}
      ${actionsHtml}
    </div>
  `;
}

// Рендеринг Журнала изобретений
export function renderJournal(entries, onOpenItem, onDeleteItem) {
  const container = document.getElementById("journal-list");
  if (!container) return;

  if (!entries || entries.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">📜</div>
        <h3>Ваш журнал изобретений пока пуст</h3>
        <p>Решите упражнение в тренажёре и нажмите «Сохранить в Журнал», чтобы зафиксировать авторскую идею в локальной базе.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = entries
    .map((item) => {
      const dateStr = new Date(item.timestamp).toLocaleDateString("ru-RU", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit"
      });

      const levelLabels = {
        normal: { text: "Обычный", class: "badge-normal", icon: "🟢" },
        turbo: { text: "Турбо", class: "badge-turbo", icon: "⚡" },
        turbo2: { text: "Турбо2", class: "badge-turbo2", icon: "🔥" }
      };
      const lvl = levelLabels[item.level] || levelLabels.normal;
      const components = Array.isArray(item.components)
        ? item.components.map((part) => escapeHtml(part)).join(" + ")
        : "";

      return `
        <div class="journal-card animate-fade-in" data-id="${item.id}">
          <div class="journal-card-top">
            <div class="journal-meta">
              <span class="journal-category">${escapeHtml(item.categoryName || "Изобретение")}</span>
              <span class="level-badge ${lvl.class}">${lvl.icon} ${lvl.text}</span>
            </div>
            <span class="journal-date">${dateStr}</span>
          </div>

          <h3 class="journal-title">${escapeHtml(item.title)}</h3>

          ${item.totalCriteria ? `
            <div class="journal-criteria-meta">
              ✅ Самопроверка: ${Array.isArray(item.criteriaChecked) ? item.criteriaChecked.length : 0} из ${item.totalCriteria} критериев
            </div>
          ` : ""}

          <div class="journal-solution">
            ${escapeHtml(item.userSolution)}
          </div>

          <div class="journal-card-footer">
            <span class="journal-components">🧩 ${components}</span>
            <button class="btn-icon-delete" data-action="delete" data-id="${item.id}" title="Удалить запись">
              🗑
            </button>
          </div>
        </div>
      `;
    })
    .join("");

  // Навешиваем слушатели удаления
  container.querySelectorAll('[data-action="delete"]').forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const id = btn.getAttribute("data-id");
      if (confirm("Удалить эту запись из вашего Журнала?")) {
        onDeleteItem(id);
      }
    });
  });
}

// Рендеринг Прогресса и Достижений
export function renderProgress(stats) {
  const container = document.getElementById("progress-view-content");
  if (!container) return;

  const rank = calculateRank(stats.xp);

  // Сетка достижений
  const achievementsHtml = ACHIEVEMENTS.map((ach) => {
    const isUnlocked = Array.isArray(stats.unlockedAchievements) && stats.unlockedAchievements.includes(ach.id);
    const descText = isUnlocked ? (ach.unlockedDesc || "Достижение получено") : ach.desc;
    return `
      <div class="achievement-badge ${isUnlocked ? "unlocked" : "locked"}">
        <div class="ach-icon">${ach.icon}</div>
        <div class="ach-info">
          <div class="ach-title">${ach.title} ${isUnlocked ? "✅" : "🔒"}</div>
          <div class="ach-desc">${descText}</div>
        </div>
      </div>
    `;
  }).join("");

  container.innerHTML = `
    <div class="rank-card animate-fade-in">
      <div class="rank-header">
        <div class="rank-avatar">${rank.icon}</div>
        <div class="rank-details">
          <div class="rank-level">Уровень ${rank.level}</div>
          <h2 class="rank-title">${rank.title}</h2>
          <div class="rank-xp-label">${stats.xp} XP ${rank.nextRank ? `/ ${rank.targetXp} XP` : "(Максимум)"}</div>
        </div>
      </div>

      <div class="xp-bar-bg">
        <div class="xp-bar-fill" style="width: ${rank.progressPercent}%"></div>
      </div>
      <div class="rank-next-label">
        ${rank.nextRank ? `До звания «${rank.nextRank.title}»: ${rank.targetXp - stats.xp} XP` : "Высшее звание достигнуто!"}
      </div>
    </div>

    <div class="stats-grid animate-fade-in">
      <div class="stat-box">
        <div class="stat-val">🔥 ${stats.streak || 0}</div>
        <div class="stat-lbl">Дней подряд</div>
      </div>
      <div class="stat-box">
        <div class="stat-val">💡 ${stats.solvedCount?.total || 0}</div>
        <div class="stat-lbl">Всего решено</div>
      </div>
      <div class="stat-box">
        <div class="stat-val">⚡ ${(stats.solvedCount?.turbo || 0) + (stats.solvedCount?.turbo2 || 0)}</div>
        <div class="stat-lbl">Турбо-вызовов</div>
      </div>
      <div class="stat-box">
        <div class="stat-val">📜 ${stats.solvedCount?.written || 0}</div>
        <div class="stat-lbl">В журнале</div>
      </div>
      <div class="stat-box">
        <div class="stat-val">🔍 ${stats.hintsUsedTotal || 0}</div>
        <div class="stat-lbl">Подсказок</div>
      </div>
      <div class="stat-box">
        <div class="stat-val">📖 ${stats.examplesViewedTotal || 0}</div>
        <div class="stat-lbl">Примеров</div>
      </div>
    </div>

    <div class="section-block animate-fade-in">
      <h3 class="section-title">🏆 Достижения и награды</h3>
      <div class="achievements-grid">
        ${achievementsHtml}
      </div>
    </div>
  `;
}

// Вспомогательная функция санитизации
function escapeHtml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
