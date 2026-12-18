// D:\CreativeTrainer\js\gamification.js
// Логика начисления опыта (XP), уровней, серий дней и достижений

import { getStats, saveStats } from "./db.js";

export const RANKS = [
  { level: 1, minXp: 0, title: "Наблюдатель", icon: "🌱" },
  { level: 2, minXp: 150, title: "Искатель связей", icon: "🔍" },
  { level: 3, minXp: 400, title: "Экспериментатор", icon: "⚡" },
  { level: 4, minXp: 800, title: "Инженер-новатор", icon: "⚙️" },
  { level: 5, minXp: 1400, title: "Архитектор решений", icon: "💡" },
  { level: 6, minXp: 2200, title: "Изобретатель систем", icon: "🚀" },
  { level: 7, minXp: 3200, title: "Мастер ТРИЗ", icon: "🧠" },
  { level: 8, minXp: 4500, title: "Главный Конструктор", icon: "👑" }
];

export const ACHIEVEMENTS = [
  {
    id: "first_blood",
    title: "Первая искра",
    desc: "Решите своё первое изобретательское упражнение",
    unlockedDesc: "Первое изобретательское упражнение успешно решено",
    icon: "✨"
  },
  {
    id: "first_patent",
    title: "Первый патент",
    desc: "Запишите собственную идею в личный Журнал",
    unlockedDesc: "Авторская идея успешно зафиксирована в Журнале",
    icon: "📜"
  },
  {
    id: "turbo_spark",
    title: "Турбо-инженер",
    desc: "Успешно преодолейте упражнение уровня Турбо",
    unlockedDesc: "Упражнение уровня Турбо успешно преодолено",
    icon: "⚡"
  },
  {
    id: "turbo2_legend",
    title: "Укротитель хаоса",
    desc: "Справитесь со сложнейшим системным вызовом Турбо2",
    unlockedDesc: "Системный вызов Турбо2 успешно решён",
    icon: "🔥"
  },
  {
    id: "deep_thinker",
    title: "Глубокая проработка",
    desc: "Запишите развёрнутое решение объёмом не менее 30 слов",
    unlockedDesc: "Развёрнутое решение объёмом не менее 30 слов сохранено в Журнале",
    icon: "✍️"
  },
  {
    id: "polymath",
    title: "Эрудит",
    desc: "Решите задачи как минимум из 3 разных направлений",
    unlockedDesc: "Освоены задачи из 3 разных направлений мышления",
    icon: "🌐"
  }
];

export function calculateRank(xp) {
  let currentRank = RANKS[0];
  let nextRank = RANKS[1];

  for (let i = RANKS.length - 1; i >= 0; i--) {
    if (xp >= RANKS[i].minXp) {
      currentRank = RANKS[i];
      nextRank = RANKS[i + 1] || null;
      break;
    }
  }

  const prevXp = currentRank.minXp;
  const targetXp = nextRank ? nextRank.minXp : currentRank.minXp * 1.5;
  const progressPercent = nextRank
    ? Math.min(100, Math.round(((xp - prevXp) / (targetXp - prevXp)) * 100))
    : 100;

  return {
    ...currentRank,
    nextRank,
    progressPercent,
    targetXp
  };
}

// Обновление серии дней активности (Streak)
export function updateStreak(stats) {
  const now = new Date();
  const today = getLocalDateKey(now);
  const lastActive = stats.lastActiveDate;

  if (!lastActive) {
    stats.streak = 1;
  } else if (lastActive === today) {
    // Уже был активен сегодня, стрик не меняется
  } else {
    const yesterdayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    const yesterday = getLocalDateKey(yesterdayDate);
    const legacyUtcYesterday = yesterdayDate.toISOString().slice(0, 10);
    if (lastActive === yesterday || lastActive === legacyUtcYesterday) {
      stats.streak = (Number.isFinite(stats.streak) ? stats.streak : 0) + 1;
    } else {
      // Пропустил день, стрик сбрасывается на 1
      stats.streak = 1;
    }
  }
  stats.lastActiveDate = today;
}

function getLocalDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const WRITTEN_XP_BY_LEVEL = {
  normal: 100,
  turbo: 150,
  turbo2: 250
};

// Начисление наград за решение
export function awardCompletion({
  level,
  isWritten,
  isRepeat = false,
  wordCount = 0,
  category,
  uniqueCategories = [],
  hintsUsed = 0,
  exampleViewed = false
}) {
  const stats = getStats();
  const unlockedNow = [];

  // 1. Опыт: 100% за первое письменное, 50% за первое устное, 0 за повтор (exerciseId, level)
  const fullWrittenXp = WRITTEN_XP_BY_LEVEL[level] ?? WRITTEN_XP_BY_LEVEL.normal;
  const xpGained = isRepeat ? 0 : isWritten ? fullWrittenXp : Math.round(fullWrittenXp * 0.5);

  if (!isRepeat) {
    stats.xp += xpGained;
    stats.solvedCount.total += 1;
    stats.solvedCount[level] = (stats.solvedCount[level] || 0) + 1;

    if (isWritten) {
      stats.solvedCount.written += 1;
    } else {
      stats.solvedCount.oral += 1;
    }

    updateStreak(stats);

    // Гарантируем корректный массив достижений
    if (!Array.isArray(stats.unlockedAchievements)) {
      stats.unlockedAchievements = [];
    }

    // 2. Проверка достижений только при первом завершении пары (exerciseId, level)
    const checkAchievement = (id) => {
      if (!stats.unlockedAchievements.includes(id)) {
        stats.unlockedAchievements.push(id);
        const ach = ACHIEVEMENTS.find((a) => a.id === id);
        if (ach) unlockedNow.push(ach);
      }
    };

    // 'first_blood'
    if (stats.solvedCount.total >= 1) checkAchievement("first_blood");

    // 'first_patent'
    if (isWritten) checkAchievement("first_patent");

    // 'turbo_spark'
    if (level === "turbo") checkAchievement("turbo_spark");

    // 'turbo2_legend'
    if (level === "turbo2") checkAchievement("turbo2_legend");

    // 'deep_thinker'
    if (isWritten && wordCount >= 30) checkAchievement("deep_thinker");

    // 'polymath'
    if (uniqueCategories.length >= 3) checkAchievement("polymath");
  }

  // Учёт подсказок и примеров для согласованности с sessions при экспорте/импорте
  stats.hintsUsedTotal = (stats.hintsUsedTotal || 0) + (Number(hintsUsed) || 0);
  if (exampleViewed) {
    stats.examplesViewedTotal = (stats.examplesViewedTotal || 0) + 1;
  }

  saveStats(stats);

  return {
    xpGained,
    isRepeat,
    unlockedNow,
    newStats: stats,
    rankInfo: calculateRank(stats.xp)
  };
}
