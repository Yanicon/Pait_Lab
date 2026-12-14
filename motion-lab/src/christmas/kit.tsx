import { forwardRef, useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { visibleText } from '../components/ui/Kit';
import { GAMES_URL } from '../games/winterRoutes';
export const christmasArt = (name: string) => import.meta.env.BASE_URL + 'christmas/art/' + name + '.webp';
type GameButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  primary?: boolean;
  subtle?: boolean;
  icon?: ReactNode;
  iconOnly?: boolean;
  endContent?: ReactNode;
};

// Keep native disabled and refs for the game keyboard loops and form actions.
// Astryx otherwise exposes a focusable aria-disabled control by design.
export const GameButton = forwardRef<HTMLButtonElement, GameButtonProps>(function GameButton(
  { children, primary, subtle, icon, iconOnly, endContent, className = '', ...props }, ref,
) {
  const label = props['aria-label'] ?? visibleText(children);
  return <Button
    {...props}
    ref={ref}
    type={props.type ?? 'button'}
    label={label}
    variant={primary ? 'primary' : subtle ? 'ghost' : 'secondary'}
    size="lg"
    icon={icon}
    isIconOnly={iconOnly}
    endContent={endContent}
    isDisabled={props.disabled}
    className={['x-button', primary && 'x-primary', className].filter(Boolean).join(' ')}
  >{children}</Button>;
});

export function Panel({ title, kicker, children, className = '' }: { title?: string; kicker?: string; children: ReactNode; className?: string }) {
  return <section className={'x-panel ' + className}>{kicker && <p className="x-kicker">{kicker}</p>}{title && <h2>{title}</h2>}{children}</section>;
}
export function Meter({ label, value, max, tone = 'normal', valueLabel }: { label: string; value: number; max: number; tone?: 'normal' | 'warn' | 'success'; valueLabel?: string }) {
  return <div className="x-meter" data-tone={tone}><span>{label}</span><b>{valueLabel ?? value + ' / ' + max}</b><progress aria-label={label} value={value} max={max} /></div>;
}
export function Stars({ count, max = 3 }: { count: number; max?: number }) {
  return <span className="x-stars" role="img" aria-label={count + ' из ' + max + ' звёзд'}><span aria-hidden="true">{Array.from({ length: max }, (_, i) => <svg key={i} data-earned={i < count} viewBox="0 0 24 24"><path d="M12 2.5l2.8 6.1 6.7.7-5 4.5 1.4 6.7-5.9-3.4-5.9 3.4 1.4-6.7-5-4.5 6.7-.7z"/></svg>)}</span></span>;
}
export function GameArt({ name, className, alt = '', eager = false }: { name: string; className?: string; alt?: string; eager?: boolean }) {
  return <img draggable={false} src={christmasArt(name)} className={className} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" />;
}
export function GameDialog({ title, onClose, onBack, children, className = '', scrollContent = false }: {
  title: string; onClose: () => void; onBack?: () => void; children: ReactNode; className?: string; scrollContent?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const content = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = ref.current; if (!node) return;
    const active = document.activeElement;
    node.showModal();
    return () => { if (node.open) node.close(); if (active instanceof HTMLElement && active.isConnected) active.focus({ preventScroll: true }); };
  }, []);
  useEffect(() => {
    if (ref.current?.open) {
      const scroller = scrollContent ? content.current : ref.current;
      if (scroller) scroller.scrollTop = 0;
      heading.current?.focus({ preventScroll: true });
    }
  }, [title, scrollContent]);
  return <dialog className={'x-dialog ' + className} ref={ref} aria-label={title}
    onCancel={e => { e.preventDefault(); onClose(); }}>
    <header>
      {onBack && <GameButton className="x-imm-menu-back" subtle iconOnly aria-label="Назад в меню" onClick={onBack}
        icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M20 12H4M11 5l-7 7 7 7"/>
        </svg>} />}
      <h2 ref={heading} tabIndex={-1}>{title}</h2>
      <GameButton subtle iconOnly aria-label="Закрыть окно" onClick={onClose}
        icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M6 6l12 12M6 18 18 6"/>
        </svg>} />
    </header>
    {scrollContent ? (
      <div className="x-dialog-content" role="region" aria-label="Содержимое" ref={content} tabIndex={0}>{children}</div>
    ) : children}
  </dialog>;
}
export function ResultPanel({ title, stars, children, retry, next }: { title: string; stars: number; children: ReactNode; retry: () => void; next?: () => void }) {
  return <Panel className="x-result" kicker="ИТОГ ПОПЫТКИ" title={title}><Stars count={stars}/>{children}<div className="x-actions"><GameButton primary onClick={next ?? retry}>{next ? 'Следующий этап' : 'Попробовать ещё раз'}</GameButton>{next && <GameButton onClick={retry}>Повторить</GameButton>}<a className="x-button" href={GAMES_URL}>На карту</a></div></Panel>;
}
