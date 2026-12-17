import { Component, useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { GamesRoute } from '../../games/winterRoutes';
import { TextDots, WanderingEyes } from './loading/LoadingPrimitives';
import { mapLoaderRemaining } from './loading/mapLoadTiming';

const COPY = {
  home: ['Проверяем', 'дизайнерское чутьё', 'Если заметили кривой отступ, вы уже прошли проверку.'],
  map: ['Сверяем', 'координаты ёлки', 'Включаем огни и выпускаем поезд.'],
  game: ['Проверяем', 'допуск к игре', 'Чувство цвета и чувство юмора зачтены.'],
  santa: ['Разжигаем', 'камин Санты', 'Молоко и печенье уже на столе.'],
} as const;
type LoadingScene = keyof typeof COPY;

export const loadingScene = (route: GamesRoute | null): LoadingScene =>
  !route ? 'home' : route.screen === 'catalog' ? 'map' : route.game === 'santa' ? 'santa' : 'game';

export function PageLoading({ scene }: { scene: LoadingScene }) {
  return scene === 'map' ? <PendingMapLoading/> : <LoadingOverlay scene={scene}/>;
}

function PendingMapLoading() {
  const [visible, setVisible] = useState(() => mapLoaderRemaining() === 0);
  useEffect(() => {
    if (visible) return;
    const timer = window.setTimeout(() => setVisible(true), mapLoaderRemaining());
    return () => window.clearTimeout(timer);
  }, [visible]);
  return visible ? <LoadingOverlay scene="map"/> : null;
}

function LoadingOverlay({ scene }: { scene: LoadingScene }) {
  const [start, emphasis, subtitle] = COPY[scene];
  // Keep the viewport, not a transformed route container, as the containing
  // block. React events can still reach the game's trusted-gesture handlers.
  return createPortal(
    <div className="pait-page-loading" data-page-loading={scene} role="status">
      <div className="pait-loading-content">
        <p className="pait-loading-title">{start}{' '}
          <TextDots className="pait-loading-emphasis"><strong>{emphasis}</strong></TextDots>
        </p>
        <p className="pait-loading-subtitle">{subtitle}</p>
        <WanderingEyes />
      </div>
    </div>,
    document.body,
  );
}

export class RouteLoadingBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return <div className="pait-page-loading" data-page-load-error>
      <div className="pait-loading-content">
        <p className="pait-loading-title" role="alert">Не удалось открыть страницу</p>
        <p className="pait-loading-subtitle">Ваш прогресс сохранён. Попробуйте загрузить страницу ещё раз.</p>
        <button className="pait-loading-retry" type="button" onClick={() => location.reload()}>Повторить загрузку</button>
      </div>
    </div>;
  }
}
