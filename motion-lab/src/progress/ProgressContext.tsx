/* ============================================================
   Motion Lab — контекст прогресса обучения.
   Все изменения сохраняются через ProgressAdapter и восстанавливаются
   при перезагрузке страницы и повторном визите.
   ============================================================ */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { progressAdapter } from './adapters/localProgress';
import { emptyProgress, type UserProgress } from '../types/course';
import { useAuth } from '../auth/AuthContext';

interface ProgressContextValue {
  progress: UserProgress;
  ready: boolean;
  setLessonCompleted: (lessonId: string, completed: boolean) => void;
  markVisited: (lessonId: string) => void;
  setTaskDone: (lessonId: string, done: boolean) => void;
  resetProgress: () => void;
}

const ProgressContext = createContext<ProgressContextValue>({
  progress: emptyProgress(),
  ready: false,
  setLessonCompleted: () => {},
  markVisited: () => {},
  setTaskDone: () => {},
  resetProgress: () => {},
});

export const useProgress = () => useContext(ProgressContext);

export function ProgressProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [progress, setProgress] = useState<UserProgress>(emptyProgress());
  const [ready, setReady] = useState(false);
  // Защита от гонки: пока загруженный прогресс не готов, записи запрещены,
  // чтобы markVisited при монтировании страницы не перезаписал localStorage пустотой
  const loadedUser = useRef<string | null>(null);
  const progressRef = useRef<UserProgress>(emptyProgress());

  // Загрузка прогресса пользователя (при входе и перезагрузке)
  useEffect(() => {
    if (!user) {
      loadedUser.current = null;
      progressRef.current = emptyProgress();
      setProgress(progressRef.current);
      setReady(false);
      return;
    }
    loadedUser.current = null;
    setReady(false);
    let alive = true;
    progressAdapter.load(user.id).then((p) => {
      if (alive) {
        progressRef.current = p;
        loadedUser.current = user.id;
        setProgress(p);
        setReady(true);
      }
    });
    return () => {
      alive = false;
    };
  }, [user]);

  const persist = useCallback(
    (update: (previous: UserProgress) => UserProgress) => {
      if (!user || loadedUser.current !== user.id) return;
      const next = update(progressRef.current);
      if (next === progressRef.current) return;
      progressRef.current = next;
      setProgress(next);
      void progressAdapter.save(user.id, next);
    },
    [user]
  );

  const setLessonCompleted = useCallback(
    (lessonId: string, completed: boolean) => {
      persist(previous => ({
        ...previous,
        completedLessons: { ...previous.completedLessons, [lessonId]: completed },
        lastLessonId: lessonId,
      }));
    },
    [persist]
  );

  const markVisited = useCallback(
    (lessonId: string) => {
      persist(previous => previous.lastLessonId === lessonId ? previous : { ...previous, lastLessonId: lessonId });
    },
    [persist]
  );

  const setTaskDone = useCallback(
    (lessonId: string, done: boolean) => {
      persist(previous => ({
        ...previous,
        tasks: {
          ...previous.tasks,
          [lessonId]: { done, completedAt: done ? Date.now() : undefined },
        },
      }));
    },
    [persist]
  );

  const resetProgress = useCallback(() => {
    if (!user || loadedUser.current !== user.id) return;
    persist(() => emptyProgress());
    void progressAdapter.clear(user.id);
  }, [persist, user]);

  const value = useMemo(
    () => ({ progress: loadedUser.current === user?.id ? progress : emptyProgress(), ready: ready && loadedUser.current === user?.id, setLessonCompleted, markVisited, setTaskDone, resetProgress }),
    [progress, ready, user?.id, setLessonCompleted, markVisited, setTaskDone, resetProgress]
  );

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}
