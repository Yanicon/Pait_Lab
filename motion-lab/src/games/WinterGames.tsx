/* ============================================================
   PAIT Lab — Зимние игры. Оверлей-хаб с тремя мини-играми
   в духе Yeti Sports, переосмысленными в фирменном минимализме:
   плоские фигуры, чернила и снег, один красный акцент.
   Управление: клик / пробел; Esc — назад или выход.
   ============================================================ */

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { loadBest } from './engine';
import { PenguinThrow } from './PenguinThrow';
import { OrcaSlap } from './OrcaSlap';
import { SealBounce } from './SealBounce';

type GameId = 'penguin' | 'orca' | 'seal';

/* ---------- Мини-заставки игр (SVG) ---------- */

function PenguinArt() {
  return (
    <svg viewBox="0 0 120 72" aria-hidden="true">
      <rect width="120" height="72" fill="#dceaff" />
      <path d="M0 58 Q30 46 60 56 T120 52 V72 H0 Z" fill="#fffdfa" />
      <path d="M20 58 L26 30 L32 58 Z" fill="#df397b" />
      <ellipse cx="78" cy="46" rx="11" ry="13" fill="#22234f" />
      <ellipse cx="78" cy="50" rx="6.5" ry="7.5" fill="#fffdfa" /><path d="M68 40 Q68 27 78 27 Q88 27 88 40Z" fill="#df397b"/><circle cx="78" cy="25" r="3" fill="#ffe29a"/><path d="M68 48H88V52H68Z M84 51H88V60H84Z" fill="#39c9b3"/>
      <path d="M80 42 L90 44.5 L80 47 Z" fill="#df397b" />
      <circle cx="75.5" cy="41.5" r="1.8" fill="#fffdfa" />
      <circle cx="80.5" cy="41.5" r="1.8" fill="#fffdfa" />
      <path d="M14 12 L20 4 L26 12" stroke="#22234f" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    </svg>
  );
}

function OrcaArt() {
  return (
    <svg viewBox="0 0 120 72" aria-hidden="true">
      <rect width="120" height="72" fill="#dceaff" />
      <rect y="52" width="120" height="20" fill="#80b7e5" />
      <path d="M38 58 Q36 24 60 18 Q84 24 82 58 Z" fill="#22234f" />
      <path d="M56 20 Q58 8 50 6 Q58 10 60 20 Z" fill="#22234f" />
      <ellipse cx="70" cy="36" rx="7" ry="5" fill="#fffdfa" transform="rotate(-18 70 36)" />
      <circle cx="47" cy="30" r="1.8" fill="#fffdfa" />
      <circle cx="92" cy="28" r="14" fill="#fffdfa" stroke="#22234f" strokeWidth="2" />
      <circle cx="92" cy="28" r="8" fill="#a8e7e1" stroke="#22234f" strokeWidth="2" />
      <circle cx="92" cy="28" r="3.5" fill="#df397b" stroke="#22234f" strokeWidth="1.5" />
    </svg>
  );
}

function SealArt() {
  return (
    <svg viewBox="0 0 120 72" aria-hidden="true">
      <rect width="120" height="72" fill="#dceaff" />
      <rect x="0" y="20" width="52" height="8" fill="#a8e7e1" stroke="#22234f" strokeWidth="1.5" />
      <rect x="68" y="34" width="52" height="8" fill="#a8e7e1" stroke="#22234f" strokeWidth="1.5" />
      <circle cx="52" cy="16" r="10" fill="#7665c9" />
      <circle cx="56" cy="14" r="6" fill="#d2c8ff" />
      <circle cx="58" cy="13" r="1.4" fill="#22234f" />
      <path d="M56 60 Q64 34 76 24" stroke="#df397b" strokeWidth="2.5" fill="none" strokeDasharray="4 4" strokeLinecap="round" />
      <ellipse cx="60" cy="62" rx="11" ry="8" fill="#22234f" />
      <ellipse cx="60" cy="64" rx="6.5" ry="4.5" fill="#fffdfa" />
    </svg>
  );
}

function SnowIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <g stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none">
        <path d="M12 2v20M4.2 6.5l15.6 11M19.8 6.5l-15.6 11" />
        <path d="M12 5.5l2.5-2M12 5.5L9.5 3.5M12 18.5l2.5 2M12 18.5l-2.5 2" />
      </g>
    </svg>
  );
}

/* ---------- Каталог игр ---------- */

interface GameDef {
  id: GameId;
  name: string;
  origin: string;
  note: string;
  bestKey: string;
  fmt: (v: number) => string;
  art: React.ReactNode;
}

const GAMES: GameDef[] = [
  {
    id: 'penguin',
    name: 'Penguin Dash',
    origin: 'по мотивам Yeti Sports · Pingu Throw',
    note: 'Йети замахивается — клик запускает замах, второй клик бьёт. Пингвин летит и катится по снегу: дальность в метрах.',
    bestKey: 'penguin',
    fmt: (v) => `${v.toFixed(1)} м`,
    art: <PenguinArt />,
  },
  {
    id: 'orca',
    name: 'Orca Splash',
    origin: 'по мотивам Yeti Sports · Orca Slap',
    note: 'Красный луч курсирует к мишени-медведю: клик в нужный момент — и касатка выбивает пингвина. 5 бросков за раунд.',
    bestKey: 'orca',
    fmt: (v) => `${v} очк.`,
    art: <OrcaArt />,
  },
  {
    id: 'seal',
    name: 'Seal Bounce',
    origin: 'по мотивам Yeti Sports · Seal Bounce',
    note: 'Поймайте шкалу мощности и подбросьте тюленя через ледяные ярусы: каждый тюлень на карнизе подхватывает выше.',
    bestKey: 'seal',
    fmt: (v) => `${v.toFixed(1)} м`,
    art: <SealArt />,
  },
];

interface Props {
  open: boolean;
  onClose: () => void;
}

export function WinterGames({ open, onClose }: Props) {
  const [game, setGame] = useState<GameId | null>(null);
  const [bestTick, setBestTick] = useState(0); // обновление рекордов на карточках

  // Esc: из игры — в хаб, из хаба — закрыть оверлей
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (game) setGame(null);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, game, onClose]);

  // при закрытии сбрасываем выбранную игру
  useEffect(() => {
    if (!open) setGame(null);
  }, [open]);

  const current = GAMES.find((g) => g.id === game) ?? null;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="winter-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <motion.div
            className="winter-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Зимние игры PAIT Lab"
            initial={{ opacity: 0, y: 26, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.985 }}
            transition={{ type: 'spring', stiffness: 320, damping: 30 }}
          >
            <header className="winter-head">
              <div className="winter-head-title">
                <span className="winter-badge">
                  <SnowIcon />
                </span>
                <div>
                  <span className="winter-kicker">PAIT LAB / WINTER FEST ’27</span>
                  <h2 className="winter-title">
                    {current ? current.name : 'Снежный фест'}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                className="winter-close"
                onClick={() => (game ? setGame(null) : onClose())}
                aria-label={game ? 'Вернуться к списку игр' : 'Закрыть зимние игры'}
              >
                {game ? '← Игры' : '✕'}
              </button>
            </header>

            {current ? (
              <div className="winter-game">
                <div className="winter-game-meta">
                  <span className="winter-origin">{current.origin}</span>
                  <span className="winter-best">
                    Рекорд: {current.fmt(loadBest(current.bestKey))}
                  </span>
                </div>
                <GameView id={current.id} />
                <p className="winter-hint">
                  Клик по полю или Tab → пробел / Enter · Esc — назад · локальные рекорды
                </p>
              </div>
            ) : (
              <div className="winter-grid" key={bestTick}>
                {GAMES.map((g, i) => (
                  <motion.button
                    key={g.id}
                    type="button"
                    className="winter-card"
                    onClick={() => {
                      setGame(g.id);
                      setBestTick((v) => v + 1);
                    }}
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.05 + i * 0.06, duration: 0.28 }}
                  >
                    <span className="winter-card-art" data-game={g.id}><span className="winter-card-index">0{i + 1} / WINTER CLUB</span>{g.art}</span>
                    <span className="winter-card-name">{g.name}</span>
                    <span className="winter-card-origin">{g.origin}</span>
                    <span className="winter-card-note">{g.note}</span>
                    <span className="winter-card-best">
                      Рекорд: {g.fmt(loadBest(g.bestKey))}
                      <span className="winter-card-play">Играть ↗</span>
                    </span>
                  </motion.button>
                ))}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function GameView({ id }: { id: GameId }) {
  if (id === 'penguin') return <PenguinThrow />;
  if (id === 'orca') return <OrcaSlap />;
  return <SealBounce />;
}
