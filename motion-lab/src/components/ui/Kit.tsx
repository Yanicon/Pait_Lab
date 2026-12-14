/* ============================================================
   Motion Lab — React-компоненты UI Kit
   ============================================================ */

import {
  Children,
  isValidElement,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
} from 'react';
import { Button as AstryxButton } from '@astryxdesign/core/Button';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Card as AstryxCard } from '@astryxdesign/core/Card';
import { Badge as AstryxBadge } from '@astryxdesign/core/Badge';
import { ProgressBar as AstryxProgressBar } from '@astryxdesign/core/ProgressBar';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Switch as AstryxSwitch } from '@astryxdesign/core/Switch';
import { VStack } from '@astryxdesign/core/Layout';

export function visibleText(content: ReactNode): string {
  return Children.toArray(content).map(child => {
    if (typeof child === 'string' || typeof child === 'number') return String(child);
    if (!isValidElement<{ children?: ReactNode; 'aria-hidden'?: boolean | string }>(child)
      || child.props['aria-hidden'] === true || child.props['aria-hidden'] === 'true') return '';
    return visibleText(child.props.children);
  }).join('').trim();
}

/* ---------- Кнопка ---------- */

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  children?: ReactNode;
}

export function Button({
  variant = 'primary', size = 'md', loading, className, children, disabled,
  title, 'aria-label': explicitLabel, ...rest
}: ButtonProps) {
  const sizeCls = size === 'md' ? '' : ` btn-${size}`;
  return (
    <AstryxButton
      {...rest}
      label={explicitLabel ?? visibleText(children)}
      variant={variant === 'danger' ? 'destructive' : variant}
      size={size}
      tooltip={title}
      className={`btn pait-button${sizeCls}${className ? ' ' + className : ''}`}
      isDisabled={disabled}
      isLoading={loading}
    >
      {children}
    </AstryxButton>
  );
}

/* ---------- Поле ввода ---------- */

export interface FieldProps extends Pick<InputHTMLAttributes<HTMLInputElement>,
  'id' | 'placeholder' | 'onChange' | 'onKeyDown' | 'autoFocus' | 'autoComplete' |
  'spellCheck' | 'maxLength' | 'name' | 'required' | 'disabled'> {
  ref?: React.Ref<HTMLInputElement>;
  label: string;
  value: string;
  error?: string | null;
  hint?: string | null;
  success?: string | null;
}

export function Field({
  ref, label, error, hint, success, autoFocus, spellCheck, name, required,
  disabled, maxLength, onChange, ...rest
}: FieldProps) {
  // Astryx omits maxLength from the convenience property list. The native
  // attribute still applies to its input, preserving existing type/paste UX.
  const nativeConstraint = { maxLength };
  return (
    <TextInput
      {...rest}
      {...nativeConstraint}
      ref={ref}
      label={label}
      description={hint ?? undefined}
      status={error ? { type: 'error', message: error } : success ? { type: 'success', message: success } : undefined}
      size="lg"
      width="100%"
      containerClassName="pait-field"
      controlClassName="pait-field-control"
      hasAutoFocus={autoFocus}
      hasSpellCheck={spellCheck === undefined ? undefined : spellCheck === true || spellCheck === "true"}
      htmlName={name}
      isRequired={required}
      isDisabled={disabled}
      onChange={(_, event) => onChange?.(event)}
    />
  );
}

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
    <AstryxCard
      className={`card pait-card${hover ? ' card-hover' : ''}${className ? ' ' + className : ''}`}
      padding={pad ? 6 : padLg ? 8 : 0}
      style={style}
    >
      {children}
    </AstryxCard>
  );
}

/* ---------- Бейдж ---------- */

const badgeVariants = {
  neutral: 'neutral', accent: 'neutral', success: 'success', warning: 'warning',
  error: 'error', outline: 'neutral', figma: 'purple',
} as const;

export function Badge({
  tone = 'neutral',
  children,
}: {
  tone?: keyof typeof badgeVariants;
  children: ReactNode;
}) {
  return <AstryxBadge variant={badgeVariants[tone]} label={children} className={`badge pait-badge badge-${tone}`} />;
}

/* ---------- Статус урока ---------- */

export function StatusBadge({ status }: { status: 'not-started' | 'in-progress' | 'completed' }) {
  if (status === 'completed') return <Badge tone="success">✓ Завершён</Badge>;
  if (status === 'in-progress') return <Badge tone="accent">В процессе</Badge>;
  return <Badge tone="outline">Не начат</Badge>;
}

/* ---------- Прогресс-бар ---------- */

export function ProgressBar({ value, max = 100, label }: { value: number; max?: number; label?: string }) {
  return <AstryxProgressBar
    className="pait-progress"
    value={Math.max(0, Math.min(value, max))}
    max={max > 0 ? max : 100}
    label={label ?? 'Прогресс'}
    isLabelHidden
  />;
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
  return <AstryxSwitch value={on} label={label} onChange={onChange} />;
}

/* ---------- Модальное окно ---------- */

export function Modal({ open, onClose, title, children }: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const onOpenChange = (next: boolean) => { if (!next) onClose(); };
  return (
    <Dialog isOpen={open} onOpenChange={onOpenChange} purpose="form" className="pait-dialog" width="32rem">
      <VStack gap={4}>
        <DialogHeader title={title} hasDivider className="pait-dialog-heading" endContent={
          <AstryxButton variant="ghost" label="Закрыть" onClick={onClose} className="pait-button" />
        } />
        {children}
      </VStack>
    </Dialog>
  );
}

/* ---------- Toast-уведомления ---------- */

export interface ToastItem {
  id: number;
  message: string;
  tone: 'success' | 'error' | 'info';
  leaving?: boolean;
}
