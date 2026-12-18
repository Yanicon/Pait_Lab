/* ============================================================
   Motion Lab — общие UI-компоненты демонстрационных сцен.
   Любое демо собирается из DemoStage + PlaybackBar + Param.
   ============================================================ */

import { Children, createContext, isValidElement, useContext, useLayoutEffect, useRef, useState, type ReactNode, type CSSProperties } from 'react';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { IconButton } from '@astryxdesign/core/IconButton';
import { ToggleButton } from '@astryxdesign/core/ToggleButton';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Badge, Button } from '../components/ui/Kit';
import { type Clock, usePrefersReducedMotion } from './useClock';
import { ms } from './motion';
import './lesson-stability.css';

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

export const ResetIcon = ({ size = 15 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
    <path d="M13.4 6.4A5.6 5.6 0 1 0 13.9 9" />
    <path d="M13.7 2.6v3.8h-3.8" strokeLinejoin="round" />
  </svg>
);

/* ---------- Сцена ---------- */

const DesktopSettings = createContext(false);

export function DemoCard({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [desktop, setDesktop] = useState(false);
  useLayoutEffect(() => {
    const node = root.current;
    if (!node) return;
    // Let the CSS container determine when there is room for the fixed-width sidebar.
    const sync = () => setDesktop(getComputedStyle(node).getPropertyValue('--demo-desktop').trim() === '1');
    sync();
    const watcher = new ResizeObserver(sync);
    watcher.observe(node);
    window.addEventListener('resize', sync);
    return () => {
      watcher.disconnect();
      window.removeEventListener('resize', sync);
    };
  }, []);

  const content = Children.toArray(children);
  const groups = content.filter(node =>
    isValidElement<{ className?: string }>(node) &&
    node.props.className?.split(/\s+/).includes('demo-controls'),
  );
  const frontControls = groups.some(node =>
    isValidElement<{ className?: string }>(node) &&
    node.props.className?.split(/\s+/).includes('t3-mode-preview-controls'),
  );
  const preview = <div className="demo-preview-panel">{content.filter(node => !groups.includes(node))}</div>;
  const settings = groups.length > 0 && (
    <div className="demo-settings-panel">
      <Heading level={3} className="demo-settings-heading">Настройки анимации</Heading>
      {groups}
    </div>
  );
  return (
    <DesktopSettings.Provider value={desktop}>
      <Card ref={root} className={`demo-card${frontControls ? ' has-front-controls' : ''}`}>
        {frontControls ? <>{settings}{preview}</> : <>{preview}{settings}</>}
      </Card>
    </DesktopSettings.Provider>
  );
}

export function ExtraSettings({ children }: { children: ReactNode }) {
  const desktop = useContext(DesktopSettings);
  const [expanded, setExpanded] = useState(false);
  const count = Children.toArray(children).length;
  if (!count) return null;
  const last = count % 10;
  const word = count % 100 >= 11 && count % 100 <= 14 ? 'параметров'
    : last === 1 ? 'параметр' : last >= 2 && last <= 4 ? 'параметра' : 'параметров';
  return (
    <details
      className="demo-extra-settings"
      open={desktop || expanded}
      onToggle={event => {
        if (!desktop) setExpanded(event.currentTarget.open);
      }}
    >
      <summary>
        <span>Дополнительные настройки</span>
        <span className="demo-extra-count" aria-hidden="true">{count} {word}</span>
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </summary>
      <div className="demo-extra-body">{children}</div>
    </details>
  );
}

export interface DemoStageProps {
  children: ReactNode;
  /** Подпись в левом верхнем углу сцены */
  caption?: string;
  /** Подсказка внизу сцены */
  hint?: string;
  /** Живой статус (t, прогресс, фаза) — всегда по центру снизу сцены */
  status?: ReactNode;
  statusAccessible?: boolean;
  tall?: boolean;
  short?: boolean;
  style?: CSSProperties;
  className?: string;
  /** aria-метка области демо */
  label?: string;
}

export function DemoStage({ children, caption, hint, status, statusAccessible=false, tall, short, style, className, label }: DemoStageProps) {
  return (
    <div className={`demo-block${className ? ` ${className}` : ''}`}>
      {caption && <Heading level={3} className="demo-caption">{caption}</Heading>}
      <div
        className="demo-stage"
        role="group"
        aria-label={label ?? 'Интерактивная демонстрация анимации'}
      >
        <div className={`demo-scene${tall ? ' is-tall' : ''}${short ? ' is-short' : ''}`} style={style}>
          {children}
        </div>
        {status != null && (
          <div className="stage-status" aria-hidden={statusAccessible ? undefined : true}><span>{status}</span></div>
        )}
      </div>
      {hint && <p className="demo-desc">{hint}</p>}
    </div>
  );
}

/* ---------- Панель управления воспроизведением ---------- */

export interface PlaybackBarProps {
  clock: Clock;
}

export function PlaybackBar({ clock }: PlaybackBarProps) {
  const reduced = usePrefersReducedMotion();
  return (
    <div className="demo-controls playback-bar" role="group" aria-label="Управление воспроизведением">
      <IconButton
        className="play-btn"
        label={clock.playing ? 'Пауза' : 'Воспроизвести'}
        icon={clock.playing ? <PauseIcon /> : <PlayIcon />}
        variant="primary"
        onClick={clock.toggle}
      />
      <input
        type="range"
        className="scrub"
        min={0}
        max={Math.round(clock.duration)}
        step={1}
        value={Math.round(clock.t)}
        aria-valuetext={`${Math.round(clock.t)} мс из ${Math.round(clock.duration)} мс`}
        onChange={(e) => clock.seek(Number(e.target.value))}
        aria-label="Перемотка по шкале времени"
        style={{ '--fill': `${clock.progress * 100}%` } as CSSProperties}
      />
      <span className="playback-time">
        {Math.round(clock.t)} / {ms(clock.duration)}
      </span>
      {reduced && <Badge>Без автозапуска</Badge>}
    </div>
  );
}

/* ---------- Параметрический контрол ---------- */

export interface ParamProps {
  label: string;
  /** Optional semantic override when a custom label describes duration. */
  kind?: 'duration';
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

export function Param({ label, kind, value, min, max, step = 1, unit = '', disabled, onChange, style, format }: ParamProps) {
  const display = format ? format(value) : `${Math.round(value * 100) / 100}${unit}`;
  // Заполненная часть трека — как у системного слайдера: глаз видит текущее значение
  const fill = max > min ? ((value - min) / (max - min)) * 100 : 0;
  const duration = kind === 'duration' || /длительность/iu.test(label);
  return (
    <label className={duration ? 'param param-duration' : 'param'} style={style}>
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
        style={{ '--fill': `${fill}%` } as CSSProperties}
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
  const group = useRef<HTMLDivElement>(null);
  const optionKey = JSON.stringify(options);
  useLayoutEffect(() => {
    const labels = Array.from(group.current?.querySelectorAll<HTMLSpanElement>(':scope > button[role="radio"] > span') ?? []);
    const range = document.createRange();
    const updateOverflow = () => {
      for (const label of labels) {
        const labelWidth = label.getBoundingClientRect().width;
        range.selectNodeContents(label);
        const overflow = labelWidth > 0 && range.getBoundingClientRect().width > labelWidth + 0.25;
        label.toggleAttribute('data-segment-label-overflow', overflow);
        const button = label.parentElement;
        if (overflow) button?.setAttribute('title', label.textContent ?? '');
        else button?.removeAttribute('title');
      }
    };
    const observer = new ResizeObserver(updateOverflow);
    labels.forEach(label => observer.observe(label));
    document.fonts.addEventListener('loadingdone', updateOverflow);
    updateOverflow();
    return () => {
      observer.disconnect();
      document.fonts.removeEventListener('loadingdone', updateOverflow);
    };
  }, [optionKey]);

  return (
    <SegmentedControl
      ref={group}
      className={`seg seg-${options.length}${options.length === 3 && options.some(o => o.label === 'Перебор') && options.some(o => o.label === 'Без анимации') ? ' seg-compact-comparison' : ''}`}
      label={ariaLabel ?? 'Выбор варианта'}
      layout="fill"
      value={value}
      onChange={(v) => onChange(v as T)}
    >
      {options.map((o) => (
        <SegmentedControlItem key={o.value} value={o.value} label={o.label} />
      ))}
    </SegmentedControl>
  );
}

/* ---------- Чип-переключатель сцены ---------- */

export function StageChip({ on, onClick, children, title, disabled }: { on: boolean; onClick: () => void; children: string; title?: string; disabled?: boolean }) {
  return <ToggleButton className="stage-chip" isPressed={on} label={children} onPressedChange={onClick} tooltip={title} isDisabled={disabled} />;
}

export function StageReset({ onClick, label = 'Сбросить' }: { onClick: () => void; label?: string }) {
  return (
    <Button variant="secondary" className="stage-reset" onClick={onClick}>
      <span className="demo-button-label"><ResetIcon /> {label}</span>
    </Button>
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
