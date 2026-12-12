/* ============================================================
   Motion Lab — адаптер хранения прогресса (ДЕМО-РЕЖИМ).

   Прогресс привязан к пользователю и хранится локально в
   браузере. Слой изолирован за интерфейсом ProgressAdapter,
   чтобы позже заменить его на Supabase без изменения UI.
   ============================================================ */

import { storage } from '../../storage';
import { LS_PROGRESS_PREFIX } from '../../auth/adapters/localAuth';
import { emptyProgress, type AppUser, type UserProgress } from '../../types/course';

export interface ProgressAdapter {
  readonly mode: 'demo-local' | 'supabase';
  load(userId: string): Promise<UserProgress>;
  save(userId: string, progress: UserProgress): Promise<void>;
  clear(userId: string): Promise<void>;
}

class LocalProgressAdapter implements ProgressAdapter {
  readonly mode = 'demo-local' as const;
  private cache = new Map<string, UserProgress>();

  async load(userId: string): Promise<UserProgress> {
    const cached = this.cache.get(userId);
    if (cached) return cached;
    try {
      const raw = storage.getItem(LS_PROGRESS_PREFIX + userId);
      if (!raw) return emptyProgress();
      const parsed: unknown = JSON.parse(raw);
      const merged = emptyProgress();
      if (!parsed || typeof parsed !== 'object') return merged;
      const obj = parsed as Record<string, unknown>;
      const validId = (id: string) => /^(basics|curves|buttons|icons|blocks|transitions)-[1-5]$/.test(id);
      if (obj.completedLessons && typeof obj.completedLessons === 'object' && !Array.isArray(obj.completedLessons)) {
        for (const [id, value] of Object.entries(obj.completedLessons)) {
          if (validId(id) && typeof value === 'boolean') merged.completedLessons[id] = value;
        }
      }
      if (obj.tasks && typeof obj.tasks === 'object' && !Array.isArray(obj.tasks)) {
        for (const [id, value] of Object.entries(obj.tasks)) {
          if (!validId(id) || !value || typeof value !== 'object') continue;
          const task = value as Record<string, unknown>;
          if (typeof task.done === 'boolean') merged.tasks[id] = { done: task.done, completedAt: typeof task.completedAt === 'number' && Number.isFinite(task.completedAt) ? task.completedAt : undefined };
        }
      }
      if (typeof obj.lastLessonId === 'string' && validId(obj.lastLessonId)) merged.lastLessonId = obj.lastLessonId;
      if (typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt)) merged.updatedAt = obj.updatedAt;
      this.cache.set(userId, merged);
      return merged;
    } catch {
      return emptyProgress();
    }
  }

  async save(userId: string, progress: UserProgress): Promise<void> {
    const stamped: UserProgress = { ...progress, updatedAt: Date.now() };
    this.cache.set(userId, stamped);
    storage.setItem(LS_PROGRESS_PREFIX + userId, JSON.stringify(stamped));
  }

  async clear(userId: string): Promise<void> {
    this.cache.delete(userId);
    storage.removeItem(LS_PROGRESS_PREFIX + userId);
  }
}

export const progressAdapter: ProgressAdapter = new LocalProgressAdapter();

/* ---------- Вычисление статусов ---------- */

import type { Lesson } from '../../types/course';

export function lessonStatus(lesson: Lesson, progress: UserProgress): 'not-started' | 'in-progress' | 'completed' {
  if (progress.completedLessons[lesson.id]) return 'completed';
  if (progress.tasks[lesson.id]?.done) return 'in-progress';
  if (progress.lastLessonId === lesson.id) return 'in-progress';
  return 'not-started';
}

export function topicProgress(lessons: Lesson[], progress: UserProgress): { done: number; total: number } {
  const total = lessons.length;
  const done = lessons.filter((l) => progress.completedLessons[l.id]).length;
  return { done, total };
}

export function overallProgress(lessons: Lesson[], progress: UserProgress): { done: number; total: number; percent: number } {
  const total = lessons.length;
  const done = lessons.filter((l) => progress.completedLessons[l.id]).length;
  return { done, total, percent: total ? Math.round((done / total) * 100) : 0 };
}

export function nextIncompleteTask(lessons: Lesson[], progress: UserProgress): Lesson | null {
  return lessons.find((l) => !progress.tasks[l.id]?.done) ?? null;
}

export function lastOpenedLesson(lessons: Lesson[], progress: UserProgress): Lesson | null {
  if (!progress.lastLessonId) return null;
  return lessons.find((l) => l.id === progress.lastLessonId) ?? null;
}

export function nextLessonToContinue(lessons: Lesson[], progress: UserProgress): Lesson | null {
  const last = lastOpenedLesson(lessons, progress);
  if (last && !progress.completedLessons[last.id]) return last;
  const firstIncomplete = lessons.find((l) => !progress.completedLessons[l.id]);
  if (firstIncomplete) return firstIncomplete;
  return lessons[0] ?? null;
}

export type { AppUser };
