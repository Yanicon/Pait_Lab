import type { ReactNode } from 'react';
import './quick-rules.css';

export type QuickRule = readonly [label: string, detail: ReactNode];

export function QuickRules({ rules }: { rules: readonly QuickRule[] }) {
  return <dl className="game-quick-rules" aria-label="Краткие правила">
    {rules.map(([label, detail]) => <Rule key={label} label={label}>{detail}</Rule>)}
  </dl>;
}

function Rule({ label, children }: { label: string, children: ReactNode }) {
  return <><dt>{label}</dt><dd>{children}</dd></>;
}
