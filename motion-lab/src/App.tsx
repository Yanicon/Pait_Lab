/* ============================================================
   Motion Lab — корневой компонент.

   Два состояния всего приложения:
   - Gate  — вход по никнейму (когда сессии нет);
   - Studio — единственная страница с уроками (сессия в кеше).

   Готовим Studio сразу после входа, не откладывая импорт ради анимации.
   ============================================================ */

import { AuthProvider, useAuth } from './auth/AuthContext';
import { ProgressProvider } from './progress/ProgressContext';
import { ToastProvider } from './components/ui/Toast';
import { Gate } from './studio/Gate';
import { bindMapSoundtrack } from './christmas/mapMusic';
import { lazy, Suspense } from 'react';
import { loadingScene, PageLoading, RouteLoadingBoundary } from './components/ui/PageLoading';
import { parseGamesRoute, useAppHash } from './games/winterRoutes';

const Studio = lazy(() => import('./studio/Studio').then(({ Studio }) => ({ default: Studio })));

function Root() {
  const { user } = useAuth();
  const hash = useAppHash();
  return user ? <RouteLoadingBoundary>
    <Suspense fallback={<PageLoading scene={loadingScene(parseGamesRoute(hash))}/>}>
      <Studio/>
    </Suspense>
  </RouteLoadingBoundary> : <Gate/>;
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
