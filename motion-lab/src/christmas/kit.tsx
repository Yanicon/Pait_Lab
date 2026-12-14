import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { GAMES_URL } from '../games/winterRoutes';
export const christmasArt = (name: string) => import.meta.env.BASE_URL + 'christmas/art/' + name + '.webp';
export function GameButton({ children, primary, className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { primary?: boolean }) {
  return <button type="button" className={'x-button ' + (primary ? 'x-primary ' : '') + className} {...props}>{children}</button>;
}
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
export function GameDialog({ title, onClose, children, className = '' }: { title: string; onClose: () => void; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const node = ref.current; if (!node) return;
    const active = document.activeElement;
    node.showModal();
    return () => { if (node.open) node.close(); if (active instanceof HTMLElement && active.isConnected) active.focus({ preventScroll: true }); };
  }, []);
  useEffect(()=>{if(ref.current?.open)heading.current?.focus({preventScroll:true});},[title]);
  return <dialog className={'x-dialog '+className} ref={ref} aria-label={title} onCancel={e => { e.preventDefault(); onClose(); }}><header><h2 ref={heading} tabIndex={-1}>{title}</h2><GameButton aria-label="Закрыть окно" onClick={onClose}>Закрыть</GameButton></header>{children}</dialog>;
}
export function ResultPanel({ title, stars, children, retry, next }: { title: string; stars: number; children: ReactNode; retry: () => void; next?: () => void }) {
  return <Panel className="x-result" kicker="ИТОГ ПОПЫТКИ" title={title}><Stars count={stars}/>{children}<div className="x-actions"><GameButton primary onClick={next ?? retry}>{next ? 'Следующий этап' : 'Попробовать ещё раз'}</GameButton>{next && <GameButton onClick={retry}>Повторить</GameButton>}<a className="x-button" href={GAMES_URL}>На карту</a></div></Panel>;
}
