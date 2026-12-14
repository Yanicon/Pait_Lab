/* ============================================================
   Motion Lab — общие UI-компоненты демонстрационных сцен.
   Любое демо собирается из DemoStage + PlaybackBar + Param.
   ============================================================ */

import { type ReactNode, type CSSProperties } from 'react';
import { type Clock, usePrefersReducedMotion } from './useClock';
import { sec } from './motion';

/* ---------- Иконки воспроизведения ---------- */

export const PlayIcon = ({ size = 16 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
    <path d="M4.5 2.6c0-.8.9-1.3 1.6-.9l7 4.6c.6.4.6 1.3 0 1.7l-7 4.6c-.7.5-1.6 0-1.6-.9V2.6z" />
  </svg>
);

export const PauseIcon = ({ size = 16 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
    <rect x="3" y="2.5" width="3.6" height="11" rx="1.2" />
    <rect x="9.4" y="2.5" width="3.6" height="11" rx="1.2" />
  </svg>
);

export const ReplayIcon = ({ size = 16 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
    <path d="M2.6 8a5.4 5.4 0 1 0 1.6-3.8" />
    <path d="M2.4 1.8v2.8h2.8" strokeLinejoin="round" />
  </svg>
);

export const ResetIcon = ({ size = 15 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
    <path d="M13.4 6.4A5.6 5.6 0 1 0 13.9 9" />
    <path d="M13.7 2.6v3.8h-3.8" strokeLinejoin="round" />
  </svg>
);

/* ---------- Сцена ---------- */

export interface DemoStageProps {
  children: ReactNode;
  /** Подпись в левом верхнем углу сцены */
  caption?: string;
  /** Подсказка внизу сцены */
  hint?: string;
  /** Живой статус (t, прогресс, фаза) — всегда по центру снизу сцены */
  status?: ReactNode;
  tall?: boolean;
  short?: boolean;
  style?: CSSProperties;
  className?: string;
  /** aria-метка области демо */
  label?: string;
}

export function DemoStage({ children, caption, hint, status, tall, short, style, className, label }: DemoStageProps) {
  return (
    <div className={`demo-block${className ? ` ${className}` : ''}`}>
      {caption && <p className="demo-caption">{caption}</p>}
      <div
        className={`demo-stage${tall ? ' is-tall' : ''}${short ? ' is-short' : ''}`}
        style={style}
        role="group"
        aria-label={label ?? 'Интерактивная демонстрация анимации'}
      >
        {children}
        {/* Живой статус демо: постоянный слот снизу по центру —
            не смещается и не прыгает при обновлении значений */}
        {status != null && (
          <div className="stage-status" aria-hidden="true">
            <span>{status}</span>
          </div>
        )}
      </div>
      {hint && <p className="demo-desc">{hint}</p>}
    </div>
  );
}

/* ---------- Панель управления воспроизведением ---------- */

export interface PlaybackBarProps {
  clock: Clock;
  /** Скрыть скраббер (для простых демо) */
  noScrub?: boolean;
  extra?: ReactNode;
}

export function PlaybackBar({ clock, noScrub, extra }: PlaybackBarProps) {
  const reduced = usePrefersReducedMotion();
  return (
    <div className="demo-controls" role="group" aria-label="Управление воспроизведением">
      <button
        type="button"
        className="play-btn"
        onClick={clock.toggle}
        aria-label={clock.playing ? 'Пауза' : 'Воспроизвести'}
      >
        {clock.playing ? <PauseIcon /> : <PlayIcon />}
      </button>
      <button
        type="button"
        className="stage-chip"
        onClick={clock.replay}
        style={{ background: 'var(--surface-3)', color: 'var(--text-secondary)', borderColor: 'var(--border)' }}
        aria-label="Повторить с начала"
      >
        <ReplayIcon size={13} /> С начала
      </button>
      {!noScrub && (
        <input
          type="range"
          className="scrub"
          min={0}
          max={Math.round(clock.duration)}
          step={1}
          value={Math.round(clock.t)}
          aria-valuetext={`${Math.round(clock.t)} мс из ${Math.round(clock.duration)} мс`}
          onChange={(e) => { clock.pause(); clock.seek(Number(e.target.value)); }}
          aria-label="Перемотка по таймлайну"
          style={{
            background: `linear-gradient(to right, var(--accent) ${clock.progress * 100}%, var(--surface-3) ${clock.progress * 100}%)`,
          }}
        />
      )}
      <span className="micro muted playback-time" style={{ fontVariantNumeric: 'tabular-nums', minWidth: 76 }}>
        {(clock.t / 1000).toFixed(2)} / {sec(clock.duration)}
      </span>
      {reduced && <span className="badge badge-warning" title="Включён режим уменьшения движения">Reduced motion</span>}
      {extra}
    </div>
  );
}

/* ---------- Параметрический контрол ---------- */

export interface ParamProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  disabled?: boolean;
  onChange: (v: number) => void;
  style?: CSSProperties;
  format?: (v: number) => string;
}

export function Param({ label, value, min, max, step = 1, unit = '', disabled, onChange, style, format }: ParamProps) {
  const display = format ? format(value) : `${Math.round(value * 100) / 100}${unit}`;
  // Заполненная часть трека — как у системного слайдера: глаз видит текущее значение
  const fill = max > min ? ((value - min) / (max - min)) * 100 : 0;
  return (
    <label className="param" style={style}>
      <span className="param-head">
        <span>{label}</span>
        <b>{display}</b>
      </span>
      <input
        type="range"
        className="range"
        disabled={disabled}
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        aria-valuetext={display}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{
          background: `linear-gradient(to right, var(--accent) 0%, var(--accent) ${fill}%, var(--range-track) ${fill}%, var(--range-track) 100%)`,
        }}
      />
    </label>
  );
}

/* ---------- Сегментированный контрол сцены ---------- */

export interface SegmentedProps<T extends string> {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  ariaLabel?: string;
}

export function Segmented<T extends string>({ options, value, onChange, ariaLabel }: SegmentedProps<T>) {
  return (
    <div className="seg" role="group" aria-label={ariaLabel ?? 'Выбор варианта'}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          className={o.value === value ? 'is-active' : ''}
          onClick={() => onChange(o.value)}
          aria-pressed={o.value === value}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ---------- Чип-переключатель сцены ---------- */

export function StageChip({ on, onClick, children, title }: { on: boolean; onClick: () => void; children: ReactNode; title?: string }) {
  return (
    <button
      type="button"
      className={`stage-chip${on ? ' is-on' : ''}`}
      onClick={onClick}
      aria-pressed={on}
      title={title}
    >
      {children}
    </button>
  );
}

/* ---------- Кнопка Reset сцены ---------- */

export function StageReset({ onClick, label = 'Сбросить' }: { onClick: () => void; label?: string }) {
  return (
    <button type="button" className="stage-chip" onClick={onClick} style={{ marginLeft: 'auto' }}>
      <ResetIcon size={13} /> {label}
    </button>
  );
}

/* ---------- Движущийся объект-заготовка ---------- */

export function Ball({ size = 48, color = 'var(--stage-accent)', glow = false, square = true }: { size?: number; color?: string; glow?: boolean; square?: boolean }) {
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: square ? '1px' : '50%',
        background: color,
        boxShadow: glow ? '0 0 24px rgba(255, 59, 0, 0.45)' : undefined,
        flexShrink: 0,
      }}
    />
  );
}
