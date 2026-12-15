/* ============================================================
   Motion Lab — адаптер входа (ДЕМО-РЕЖИМ).

   Вход выполняется ТОЛЬКО по никнейму: без почты и пароля.
   Сессия и прогресс запоминаются в кеше браузера (localStorage),
   поэтому при перезагрузке страницы и повторном визите вход
   выполняется автоматически.

   Прогресс привязан к никнейму: один и тот же никнейм на этом
   устройстве получает тот же профиль. Данные никуда не
   отправляются; любой, у кого есть доступ к браузеру, может их
   увидеть или очистить — это осознанный компромисс демо-режима.
   ============================================================ */

import type { AppUser } from '../../types/course';
import { storage } from '../../storage';

/* ---------- Ключи localStorage ---------- */

/** Текущая сессия (никнейм-профиль) */
export const LS_SESSION = 'motionlab.session.v1';
/** Последний введённый никнейм — для предзаполнения поля входа */
export const LS_LAST_NICKNAME = 'motionlab.last-nickname.v1';
/** Прогресс, привязанный к никнейму: prefix + userId */
export const LS_PROGRESS_PREFIX = 'motionlab.progress.v1.';

/* ---------- Валидация никнейма ---------- */

const NICK_RE = /^[\p{L}\p{N}][\p{L}\p{N} _.-]{0,22}[\p{L}\p{N}]$/u;

export function validateNickname(raw: string): string | null {
  const v = raw.trim().replace(/\s+/g, ' ');
  if (!v) return 'Введите никнейм';
  if (v.length < 2) return 'Никнейм — минимум 2 символа';
  if (v.length > 24) return 'Никнейм — не длиннее 24 символов';
  if (!NICK_RE.test(v)) {
    return 'Разрешены буквы, цифры, пробел, точка, дефис и подчёркивание';
  }
  return null;
}

/* ---------- Адаптер ---------- */

export interface AuthAdapter {
  readonly mode: 'demo-local';
  /** Сессия из кеша, если пользователь уже входил ранее */
  getSession(): AppUser | null;
  /** Вход по никнейму (создаёт или восстанавливает профиль) */
  signIn(nickname: string): AppUser;
  /** Переименование текущего профиля */
  rename(nickname: string): AppUser;
  /** Выход: сессия забывается, прогресс остаётся в кеше */
  signOut(): void;
  /** Последний никнейм для предзаполнения поля */
  lastNickname(): string;
}

/** Стабильный id профиля по никнейму: один ник = один прогресс */
export function profileIdForNickname(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-');
  return slug.length ? slug : 'user';
}

function readUser(raw: string | null): AppUser | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as AppUser;
    if (!parsed || typeof parsed.id !== 'string' || typeof parsed.name !== 'string' || validateNickname(parsed.name) || parsed.id !== profileIdForNickname(parsed.name)) return null;
    return { id: parsed.id, name: parsed.name, createdAt: parsed.createdAt ?? Date.now() };
  } catch {
    return null;
  }
}

class LocalAuthAdapter implements AuthAdapter {
  readonly mode = 'demo-local' as const;

  getSession(): AppUser | null {
    return readUser(storage.getItem(LS_SESSION));
  }

  signIn(nickname: string): AppUser {
    const error = validateNickname(nickname);
    if (error) throw new Error(error);
    const name = nickname.trim().replace(/\s+/g, ' ');
    const existing = this.getSession();
    // Тот же никнейм → тот же профиль и тот же прогресс
    if (existing && existing.id === profileIdForNickname(name)) {
      return existing;
    }
    const user: AppUser = { id: profileIdForNickname(name), name, createdAt: Date.now() };
    storage.setItem(LS_SESSION, JSON.stringify(user));
    storage.setItem(LS_LAST_NICKNAME, JSON.stringify(name));
    return user;
  }

  rename(nickname: string): AppUser {
    const current = this.getSession();
    if (!current) throw new Error('Нет активной сессии');
    const error = validateNickname(nickname);
    if (error) throw new Error(error);
    const name = nickname.trim().replace(/\s+/g, ' ');
    const user: AppUser = { id: profileIdForNickname(name), name, createdAt: current.createdAt };
    storage.setItem(LS_SESSION, JSON.stringify(user));
    storage.setItem(LS_LAST_NICKNAME, JSON.stringify(name));
    return user;
  }

  signOut(): void {
    storage.removeItem(LS_SESSION);
  }

  lastNickname(): string {
    try {
      const raw = storage.getItem(LS_LAST_NICKNAME);
      const value: unknown = raw ? JSON.parse(raw) : '';
      return typeof value === 'string' ? value : '';
    } catch {
      return '';
    }
  }
}

export const authAdapter: AuthAdapter = new LocalAuthAdapter();
