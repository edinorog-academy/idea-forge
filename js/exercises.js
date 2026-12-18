// D:\CreativeTrainer\js\exercises.js
// Управление выборкой, фильтрацией и адаптацией упражнений под уровни сложности

import { CATEGORIES, EXERCISES } from "../data/exercises.js";

export function getCategories() {
  return CATEGORIES;
}

export function getAllExercises(categoryFilter = "all") {
  if (!categoryFilter || categoryFilter === "all") {
    return EXERCISES;
  }
  return EXERCISES.filter((ex) => ex.category === categoryFilter);
}

export function getExerciseById(id) {
  return EXERCISES.find((ex) => ex.id === id) || EXERCISES[0];
}

export function getRandomExercise(categoryFilter = "all", excludeId = null) {
  const pool = getAllExercises(categoryFilter);
  if (pool.length === 0) return EXERCISES[0];
  if (pool.length === 1) return pool[0];

  const available = excludeId ? pool.filter((ex) => ex.id !== excludeId) : pool;
  const list = available.length > 0 ? available : pool;

  const randomIndex = Math.floor(Math.random() * list.length);
  return list[randomIndex];
}

// Извлечение контента под выбранный уровень сложности
export function getExerciseDataForLevel(exercise, level = "normal") {
  const safeLevel = ["normal", "turbo", "turbo2"].includes(level) ? level : "normal";
  const levelData = exercise.levels[safeLevel] || exercise.levels.normal;
  const categoryInfo = CATEGORIES[exercise.category] || {
    name: "Творческое мышление",
    icon: "💡"
  };

  return {
    id: exercise.id,
    categoryKey: exercise.category,
    categoryName: categoryInfo.name,
    categoryIcon: categoryInfo.icon,
    title: exercise.title,
    components: exercise.components || [],
    level: safeLevel,
    task: levelData.task,
    modifier: levelData.modifier || null,
    systemChallenge: levelData.system_challenge || null,
    hints: levelData.hints || [],
    criteria: levelData.criteria || [],
    example: levelData.example || null
  };
}
