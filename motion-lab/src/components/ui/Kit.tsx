/* ============================================================
   Motion Lab — React-компоненты UI Kit
   ============================================================ */

import {
  forwardRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react';

/* ---------- Кнопка ---------- */

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  children?: ReactNode;
}

export function Button({ variant = 'primary', size = 'md', loading, className, children, disabled, ...rest }: ButtonProps) {
  const sizeCls = size === 'md' ? '' : `btn-${size}`;
  return (
    <button
      type="button"
      className={`btn btn-${variant}${sizeCls ? ' ' + sizeCls : ''}${className ? ' ' + className : ''}`}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading && <span className="btn-spinner" aria-hidden="true" />}
      {children}
    </button>
  );
}

/* ---------- Поле ввода ---------- */

export interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string | null;
  hint?: string | null;
  success?: string | null;
}

export const Field = forwardRef<HTMLInputElement, FieldProps>(function Field(
  { label, error, hint, success, id, ...rest },
  ref
) {
  const inputId = id ?? `f-${label.replace(/\s+/g, '-').toLowerCase()}`;
  const msg = error ? (
    <span className="field-message is-error" role="alert">{error}</span>
  ) : success ? (
    <span className="field-message is-success">{success}</span>
  ) : hint ? (
    <span className="field-message is-hint">{hint}</span>
  ) : (
    <span className="field-message" />
  );
  return (
    <div className={`field${error ? ' field-error' : ''}`}>
      <label className="field-label" htmlFor={inputId}>{label}</label>
      <input ref={ref} id={inputId} className="field-input" aria-invalid={!!error || undefined} {...rest} />
      {msg}
    </div>
  );
});

/* ---------- Карточка ---------- */

export function Card({
  children,
  hover,
  pad = true,
  padLg,
  className,
  style,
}: {
  children: ReactNode;
  hover?: boolean;
  pad?: boolean;
  padLg?: boolean;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <div
      className={`card${hover ? ' card-hover' : ''}${pad ? ' card-pad' : padLg ? ' card-pad-lg' : ''}${className ? ' ' + className : ''}`}
      style={style}
    >
      {children}
    </div>
  );
}

/* ---------- Бейдж ---------- */

export function Badge({
  tone = 'neutral',
  children,
  title,
}: {
  tone?: 'neutral' | 'accent' | 'success' | 'warning' | 'error' | 'outline' | 'figma';
  children: ReactNode;
  title?: string;
}) {
  return (
    <span className={`badge badge-${tone}`} title={title}>
      {children}
    </span>
  );
}

/* ---------- Статус урока ---------- */

export function StatusBadge({ status }: { status: 'not-started' | 'in-progress' | 'completed' }) {
  if (status === 'completed') return <Badge tone="success">✓ Завершён</Badge>;
  if (status === 'in-progress') return <Badge tone="accent">В процессе</Badge>;
  return <Badge tone="outline">Не начат</Badge>;
}

/* ---------- Прогресс-бар ---------- */

export function ProgressBar({ value, max = 100, label }: { value: number; max?: number; label?: string }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div
      className="progress-track"
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label ?? 'Прогресс'}
    >
      <div className="progress-fill" style={{ width: `${pct}%` }} />
    </div>
  );
}

/* ---------- Кольцо прогресса ---------- */

export function ProgressRing({
  value,
  max = 100,
  size = 92,
  stroke = 9,
  children,
}: {
  value: number;
  max?: number;
  size?: number;
  stroke?: number;
  children?: ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = max > 0 ? Math.min(1, value / max) : 0;
  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <svg className="progress-ring" width={size} height={size} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--surface-3)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="url(#ringGrad)"
          strokeWidth={stroke}
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          style={{ transition: 'stroke-dashoffset var(--t-slow) var(--ease-standard)' }}
        />
        <defs>
          <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#0071e3" />
            <stop offset="100%" stopColor="#64c8ff" />
          </linearGradient>
        </defs>
      </svg>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {children}
      </div>
    </div>
  );
}

/* ---------- Переключатель ---------- */

export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      className={`switch${on ? ' is-on' : ''}`}
      onClick={() => onChange(!on)}
      aria-label={label}
    />
  );
}

/* ---------- Модальное окно ---------- */

export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const [closing, setClosing] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    document.addEventListener('keydown', onKey);
    panelRef.current?.querySelector<HTMLElement>('button, input, a')?.focus();
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handleClose = () => {
    if (closing) return;
    setClosing(true);
    window.setTimeout(() => {
      setClosing(false);
      onClose();
    }, 280);
  };

  if (!open && !closing) return null;

  return (
    <div
      className={`modal-overlay${closing ? ' modal-closing' : ''}`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className={`modal-panel${closing ? ' modal-closing' : ''}`} ref={panelRef}>
        <div className="stack gap-4">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <h3 style={{ fontSize: 'var(--fs-h3)' }}>{title}</h3>
            <button type="button" className="btn btn-ghost btn-sm" onClick={handleClose} aria-label="Закрыть">
              Закрыть
            </button>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}

/* ---------- Toast-уведомления ---------- */

export interface ToastItem {
  id: number;
  message: string;
  tone: 'success' | 'error' | 'info';
  leaving?: boolean;
}
