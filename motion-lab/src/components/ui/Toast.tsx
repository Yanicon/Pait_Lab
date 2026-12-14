/* ============================================================
   Motion Lab — Toast-контекст (уведомления)
   ============================================================ */

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { type ToastItem } from '../ui/Kit';

interface ToastContextValue {
  toast: (message: string, tone?: ToastItem['tone']) => void;
  clear:()=>void;
}

const ToastContext = createContext<ToastContextValue>({ toast: () => {},clear:()=>{} });

export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const idRef = useRef(0);
  const clear=useCallback(()=>setItems([]),[]);

  const toast = useCallback((message: string, tone: ToastItem['tone'] = 'info') => {
    const id = ++idRef.current;
    setItems((prev) => [...prev.slice(-3), { id, message, tone }]);
    window.setTimeout(() => {
      setItems((prev) => prev.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    }, 3400);
    window.setTimeout(() => {
      setItems((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const dotColor: Record<ToastItem['tone'], string> = {
    success: 'var(--success)',
    error: 'var(--error)',
    info: 'var(--color-text-info, var(--ui-focus))',
  };

  return (
    <ToastContext.Provider value={{ toast,clear }}>
      {children}
      <div className="toast-viewport" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`toast${t.leaving ? ' is-leaving' : ''}`}>
            <span className="toast-dot" style={{ background: dotColor[t.tone] }} aria-hidden="true" />
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
