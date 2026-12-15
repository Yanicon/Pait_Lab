/* ============================================================
   Motion Lab — корневой компонент.

   Два состояния всего приложения:
   - Gate  — вход по никнейму (когда сессии нет);
   - Studio — единственная страница с уроками (сессия в кеше).

   Переключение анимируется через AnimatePresence; при reduced
   motion остаётся только затухание.
   ============================================================ */

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AuthProvider, useAuth } from './auth/AuthContext';
import { ProgressProvider } from './progress/ProgressContext';
import { ToastProvider } from './components/ui/Toast';
import { Gate } from './studio/Gate';
import { bindMapSoundtrack } from './christmas/mapMusic';
import { lazy, Suspense } from 'react';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';

const Studio = lazy(() => import('./studio/Studio').then(({ Studio }) => ({ default: Studio })));

function Root() {
  const { user } = useAuth();
  const reduceMotion = useReducedMotion();

  return (
    <AnimatePresence mode="wait" initial={false}>
      {user ? (
        <motion.div
          key="studio"
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.985 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.32, ease: [0.4, 0, 0.2, 1] }}
          style={{ minHeight: 'inherit', display: 'flex', flexDirection: 'column', flex: 1 }}
        >
          <Suspense fallback={<div className="studio-loading" role="status">
            <ProgressBar isIndeterminate label="Открываем PAIT Lab" />
          </div>}>
            <Studio />
          </Suspense>
        </motion.div>
      ) : (
        <motion.div
          key="gate"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.99 }}
          transition={{ duration: 0.3 }}
          style={{ minHeight: 'inherit', display: 'flex', flexDirection: 'column', flex: 1 }}
        >
          <Gate />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ProgressProvider>
        <ToastProvider>
          <audio ref={bindMapSoundtrack} hidden preload="none" data-town-music />
          <Root />
        </ToastProvider>
      </ProgressProvider>
    </AuthProvider>
  );
}
