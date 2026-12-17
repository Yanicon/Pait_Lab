/* ============================================================
   Motion Lab — типы курса
   ============================================================ */

export type TopicId = 'basics' | 'curves' | 'buttons' | 'icons' | 'blocks' | 'transitions';

export type LessonStatus = 'not-started' | 'in-progress' | 'completed';

export interface MotionSpec {
  label: string;
  value: string;
  note?: string;
}

export type FigmaTool = 'prototype' | 'motion';

export interface LessonTask {
  /** Что уже должно быть в сквозном прототипе до начала задания. */
  prerequisite: string;
  /** Проверяемый результат, которым заканчивается этот шаг. */
  artifact: string;
  /** Конкретный результат, который нужно спроектировать в Figma */
  goal: string;
  /** Основной инструмент Figma: Smart-Animate прототип или таймлайн Figma Motion */
  tool: FigmaTool;
  /** Пояснение к выбору инструмента */
  toolNote?: string;
  /** Исходные условия и ограничения */
  conditions: string[];
  /** Пошаговый план работы в Figma */
  steps: string[];
  /** Критерии самопроверки (3–4) */
  criteria: string[];
  /** Подсказка */
  hint: string;
  /** Готовый запрос для Figma Agents — быстрый путь вместо ручной сборки */
  agentsPrompt: string;
}

export interface LessonComparison {
  bad: { title: string; text: string };
  good: { title: string; text: string };
  /** Что сохраняется или теряется, когда движение отключено. */
  instant?: string;
}

export interface Lesson {
  id: string;
  topicId: TopicId;
  /** Номер внутри темы: 1..5 */
  index: number;
  /** Сквозной номер: 1..30 */
  globalNumber: number;
  title: string;
  /** Краткая цель обучения */
  goal: string;
  /** Идентификатор демо-компонента в реестре demos/registry.ts */
  demoId: string;
  /** Короткая инструкция по контролам именно этой демонстрации. */
  demoGuide: string;
  /** Практический сценарий и граница применимости. */
  useCase: { title: string; example: string; avoid: string };
  /** «Что происходит» — абзацы */
  whatHappens: string[];
  /** «Почему это работает» — абзацы */
  whyItWorks: string[];
  /** Параметры движения эталонного примера */
  specs: MotionSpec[];
  /** Сравнение хорошего и плохого варианта (когда полезно) */
  comparison?: LessonComparison;
  task: LessonTask;
}

export type TopicPreviewKind = 'ball' | 'curve' | 'button' | 'icon' | 'blocks' | 'screens';

export interface Topic {
  id: TopicId;
  title: string;
  short: string;
  description: string;
  preview: TopicPreviewKind;
  gradient: string;
}

/* ---------- Прогресс ---------- */

export interface TaskProgress {
  done: boolean;
  completedAt?: number;
}

export interface UserProgress {
  completedLessons: Record<string, boolean>;
  tasks: Record<string, TaskProgress>;
  lastLessonId: string | null;
  updatedAt: number;
}

export interface AppUser {
  id: string;
  /** Никнейм — единственный способ входа в демо-режиме */
  name: string;
  createdAt: number;
}

export const emptyProgress = (): UserProgress => ({
  completedLessons: {},
  tasks: {},
  lastLessonId: null,
  updatedAt: Date.now(),
});
