// D:\CreativeTrainer\js\db.js
// Локальное хранилище данных: IndexedDB для журнала и сессий, localStorage для настроек

const DB_NAME = "CreativeTrainerDB";
const DB_VERSION = 1;
const STORE_JOURNAL = "journal";
const STORE_SESSIONS = "sessions";

const SETTINGS_KEY = "ct_user_settings";
const STATS_KEY = "ct_user_stats";

let dbInstance = null;

export async function initDB() {
  if (dbInstance) return dbInstance;

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;

      // Хранилище записей в Журнале
      if (!db.objectStoreNames.contains(STORE_JOURNAL)) {
        const journalStore = db.createObjectStore(STORE_JOURNAL, { keyPath: "id", autoIncrement: true });
        journalStore.createIndex("exerciseId", "exerciseId", { unique: false });
        journalStore.createIndex("category", "category", { unique: false });
        journalStore.createIndex("timestamp", "timestamp", { unique: false });
      }

      // Хранилище истории прохождения
      if (!db.objectStoreNames.contains(STORE_SESSIONS)) {
        const sessionStore = db.createObjectStore(STORE_SESSIONS, { keyPath: "id", autoIncrement: true });
        sessionStore.createIndex("timestamp", "timestamp", { unique: false });
        sessionStore.createIndex("level", "level", { unique: false });
      }
    };

    request.onsuccess = (event) => {
      dbInstance = event.target.result;
      resolve(dbInstance);
    };

    request.onerror = (event) => {
      console.error("IndexedDB error:", event.target.error);
      reject(event.target.error);
    };
  });
}

// Операции с Журналом изобретений
export async function saveJournalEntry(entry) {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_JOURNAL], "readwrite");
    const store = tx.objectStore(STORE_JOURNAL);
    const item = {
      ...entry,
      timestamp: entry.timestamp || Date.now()
    };
    const req = store.add(item);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getAllJournalEntries() {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_JOURNAL], "readonly");
    const store = tx.objectStore(STORE_JOURNAL);
    const req = store.getAll();
    req.onsuccess = () => {
      // Сортировка от свежих к старым
      const items = req.result || [];
      items.sort((a, b) => b.timestamp - a.timestamp);
      resolve(items);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function deleteJournalEntry(id) {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_JOURNAL], "readwrite");
    const store = tx.objectStore(STORE_JOURNAL);
    const req = store.delete(Number(id));
    req.onsuccess = () => resolve(true);
    req.onerror = () => reject(req.error);
  });
}

// Операции с сессиями выполнения
export async function recordSession(session) {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_SESSIONS], "readwrite");
    const store = tx.objectStore(STORE_SESSIONS);
    const item = {
      ...session,
      timestamp: session.timestamp || Date.now()
    };
    const req = store.add(item);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getAllSessions() {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_SESSIONS], "readonly");
    const store = tx.objectStore(STORE_SESSIONS);
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

function isCompletionAction(session) {
  return Boolean(session && session.exerciseId) &&
    (!session.action || session.action === "solved_written" || session.action === "solved_oral");
}

function isMatchingCompletionSession(session, exerciseId, level) {
  if (!isCompletionAction(session)) {
    return false;
  }
  return session.exerciseId === exerciseId && session.level === level;
}

export async function hasCompletedExerciseLevel(exerciseId, level) {
  const sessions = await getAllSessions();
  return sessions.some((s) => isMatchingCompletionSession(s, exerciseId, level));
}

// Согласованная проверка первого завершения и запись результата в одной readwrite-транзакции
export async function completeExerciseTransaction({ session, journalEntry = null }) {
  const db = await initDB();
  const storeNames = journalEntry ? [STORE_SESSIONS, STORE_JOURNAL] : [STORE_SESSIONS];

  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeNames, "readwrite");
    const sessionStore = tx.objectStore(STORE_SESSIONS);
    const journalStore = journalEntry ? tx.objectStore(STORE_JOURNAL) : null;

    let isRepeat = false;
    let sessionId = null;
    let journalId = null;
    let completedExerciseIds = [];

    tx.oncomplete = () => {
      resolve({
        isFirstCompletion: !isRepeat,
        isRepeat,
        sessionId,
        journalId,
        completedExerciseIds
      });
    };
    tx.onerror = () => reject(tx.error || new Error("IndexedDB transaction failed"));
    tx.onabort = () => reject(tx.error || new Error("IndexedDB transaction aborted"));

    const existingReq = sessionStore.getAll();
    existingReq.onsuccess = () => {
      const existingSessions = existingReq.result || [];
      isRepeat = existingSessions.some((s) =>
        isMatchingCompletionSession(s, session.exerciseId, session.level)
      );

      const completedIdSet = new Set();
      for (const s of existingSessions) {
        if (isCompletionAction(s)) {
          completedIdSet.add(s.exerciseId);
        }
      }
      if (isCompletionAction(session)) {
        completedIdSet.add(session.exerciseId);
      }
      completedExerciseIds = Array.from(completedIdSet);

      const now = Date.now();
      const sessionItem = {
        ...session,
        timestamp: session.timestamp || now
      };
      const sessionAddReq = sessionStore.add(sessionItem);
      sessionAddReq.onsuccess = () => {
        sessionId = sessionAddReq.result;
      };

      if (journalStore && journalEntry) {
        const journalItem = {
          ...journalEntry,
          timestamp: journalEntry.timestamp || now
        };
        const journalAddReq = journalStore.add(journalItem);
        journalAddReq.onsuccess = () => {
          journalId = journalAddReq.result;
        };
      }
    };
    existingReq.onerror = () => reject(existingReq.error);
  });
}

// Настройки (localStorage)
export function getSettings() {
  try {
    const saved = localStorage.getItem(SETTINGS_KEY);
    if (saved) return JSON.parse(saved);
  } catch (e) {
    console.error("Error reading settings", e);
  }
  return {
    level: "normal", // 'normal' | 'turbo' | 'turbo2'
    categoryFilter: "all",
    soundEnabled: true,
    lastExerciseId: null
  };
}

export function saveSettings(settings) {
  try {
    const current = getSettings();
    const updated = { ...current, ...settings };
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(updated));
    return updated;
  } catch (e) {
    console.error("Error saving settings", e);
    return null;
  }
}

// Статистика и геймификация (localStorage)
export function getStats() {
  try {
    const saved = localStorage.getItem(STATS_KEY);
    if (saved) return JSON.parse(saved);
  } catch (e) {
    console.error("Error reading stats", e);
  }
  return {
    xp: 0,
    streak: 0,
    lastActiveDate: null,
    solvedCount: {
      total: 0,
      normal: 0,
      turbo: 0,
      turbo2: 0,
      written: 0,
      oral: 0
    },
    hintsUsedTotal: 0,
    examplesViewedTotal: 0,
    unlockedAchievements: []
  };
}

export function saveStats(stats) {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
    return stats;
  } catch (e) {
    console.error("Error saving stats", e);
    return null;
  }
}

// Синхронизация агрегированной статистики с реальным массивом сессий
export function syncStatsWithSessions(stats, sessions = []) {
  if (!stats) return stats;

  const hintsTotal = sessions.reduce((sum, s) => sum + (Number(s.hintsUsed) || 0), 0);
  const examplesTotal = sessions.reduce((sum, s) => sum + (s.exampleViewed ? 1 : 0), 0);

  stats.hintsUsedTotal = hintsTotal;
  stats.examplesViewedTotal = examplesTotal;

  // Защита от дубликатов в достижениях
  if (Array.isArray(stats.unlockedAchievements)) {
    stats.unlockedAchievements = Array.from(new Set(stats.unlockedAchievements));
  } else {
    stats.unlockedAchievements = [];
  }

  return stats;
}

// Экспорт всех данных в JSON
export async function exportAllDataJSON() {
  const journal = await getAllJournalEntries();
  const sessions = await getAllSessions();
  const settings = getSettings();
  const stats = getStats();

  // Синхронизируем статистику с реальными сессиями перед экспортом
  syncStatsWithSessions(stats, sessions);
  saveStats(stats);

  const exportPayload = {
    app: "CreativeTrainer",
    version: 1,
    exportedAt: new Date().toISOString(),
    data: {
      journal,
      sessions,
      settings,
      stats
    }
  };

  return JSON.stringify(exportPayload, null, 2);
}

// Импорт всех данных из JSON
export async function importAllDataJSON(jsonString) {
  let parsed;
  try {
    parsed = JSON.parse(jsonString);
  } catch (err) {
    throw new Error("Неверный формат JSON-файла");
  }

  const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
  if (!isRecord(parsed) || parsed.app !== "CreativeTrainer" || !isRecord(parsed.data)) {
    throw new Error("Файл не является резервной копией CreativeTrainer");
  }

  const { journal, sessions, settings, stats } = parsed.data;

  const validateRecords = (records, label) => {
    if (!Array.isArray(records) || records.some((item) => !isRecord(item))) {
      throw new Error(`Повреждённая резервная копия: поле «${label}» должно быть массивом объектов`);
    }
  };

  // Проверяем весь импорт до очистки локальной базы.
  validateRecords(journal, "journal");
  validateRecords(sessions, "sessions");
  if (journal.some((item) => typeof item.title !== "string" || typeof item.userSolution !== "string" ||
      (item.components !== undefined && (!Array.isArray(item.components) || item.components.some((part) => typeof part !== "string"))) ||
      (item.criteriaChecked !== undefined && (!Array.isArray(item.criteriaChecked) || item.criteriaChecked.some((idx) => !Number.isInteger(idx)))) ||
      (item.totalCriteria !== undefined && !Number.isFinite(item.totalCriteria)))) {
    throw new Error("Повреждённая резервная копия: проверьте записи Журнала");
  }
  if (sessions.some((session) => typeof session.exerciseId !== "string" || typeof session.level !== "string")) {
    throw new Error("Повреждённая резервная копия: проверьте историю упражнений");
  }
  if (!isRecord(settings)) {
    throw new Error("Повреждённая резервная копия: поле «settings» должно быть объектом");
  }
  if ((settings.level !== undefined && !["normal", "turbo", "turbo2"].includes(settings.level)) ||
      (settings.soundEnabled !== undefined && typeof settings.soundEnabled !== "boolean") ||
      (settings.categoryFilter !== undefined && typeof settings.categoryFilter !== "string") ||
      (settings.lastExerciseId !== undefined && settings.lastExerciseId !== null && typeof settings.lastExerciseId !== "string")) {
    throw new Error("Повреждённая резервная копия: проверьте настройки игры");
  }
  const requiredSolvedCounts = ["total", "normal", "turbo", "turbo2", "written", "oral"];
  const optionalCounters = ["streak", "hintsUsedTotal", "examplesViewedTotal"];
  if (!isRecord(stats) || !Number.isFinite(stats.xp) || stats.xp < 0 || !isRecord(stats.solvedCount) ||
      requiredSolvedCounts.some((key) => !Number.isFinite(stats.solvedCount[key]) || stats.solvedCount[key] < 0) ||
      optionalCounters.some((key) => stats[key] !== undefined && (!Number.isFinite(stats[key]) || stats[key] < 0)) ||
      (stats.lastActiveDate !== undefined && stats.lastActiveDate !== null && typeof stats.lastActiveDate !== "string") ||
      (stats.unlockedAchievements !== undefined && (!Array.isArray(stats.unlockedAchievements) ||
        stats.unlockedAchievements.some((id) => typeof id !== "string")))) {
    throw new Error("Повреждённая резервная копия: проверьте статистику и счётчики прогресса");
  }

  // Очистка и восстановление IndexedDB
  const db = await initDB();
  await new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_JOURNAL, STORE_SESSIONS], "readwrite");
    tx.objectStore(STORE_JOURNAL).clear();
    tx.objectStore(STORE_SESSIONS).clear();

    const jStore = tx.objectStore(STORE_JOURNAL);
    for (const item of journal) {
      // Исключаем auto-increment id конфликт
      const { id, ...rest } = item;
      jStore.add(rest);
    }

    const sStore = tx.objectStore(STORE_SESSIONS);
    for (const sess of sessions) {
      const { id, ...rest } = sess;
      sStore.add(rest);
    }

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error("Импорт резервной копии прерван"));
  });

  if (settings) saveSettings(settings);

  if (stats) {
    // Синхронизируем показатели подсказок и примеров с восстановленным массивом сессий
    syncStatsWithSessions(stats, sessions);
    saveStats(stats);
  }

  return true;
}

// Полная очистка
export async function clearAllUserData() {
  const db = await initDB();
  await new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_JOURNAL, STORE_SESSIONS], "readwrite");
    tx.objectStore(STORE_JOURNAL).clear();
    tx.objectStore(STORE_SESSIONS).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  localStorage.removeItem(SETTINGS_KEY);
  localStorage.removeItem(STATS_KEY);
  return true;
}
