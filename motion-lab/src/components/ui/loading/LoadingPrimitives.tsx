import type { ComponentProps, CSSProperties } from 'react';

// Loading UI registry adaptations: no Tailwind, utility dependency or duplicate
// live region. Text/eye motion lives in styles/page-loading.css. See LICENSE.md.
// https://www.loading-ui.com/r/text-dots.json
// https://www.loading-ui.com/r/wandering-eyes.json
type TextDotsProps = ComponentProps<'span'> & { dots?: number };

export function TextDots({ children, dots = 3, ...props }: TextDotsProps) {
  const count = Number.isFinite(dots) ? Math.max(1, Math.floor(dots)) : 3;
  return <span {...props}>
    {children}<span className="loading-ui-text-dots" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <span className="loading-ui-text-dots-mark" key={index}
          style={{ '--dot-index': index + 1 } as CSSProperties}>.</span>
      ))}
    </span>
  </span>;
}

type WanderingEyesProps = ComponentProps<'span'> & {
  eyeScale?: number; gapScale?: number; pupilScale?: number; blinkScale?: number; travelScale?: number;
};
const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

export function WanderingEyes({
  className, style, eyeScale = .62, gapScale = .09, pupilScale = .32,
  blinkScale = .375, travelScale = .3125, ...props
}: WanderingEyesProps) {
  const eyesStyle = {
    ...style,
    '--eye-size': `${(clamp(eyeScale, .28, .7) * 100).toFixed(2)}cqmin`,
    '--eye-gap': `${(clamp(gapScale, .04, .3) * 100).toFixed(2)}cqmin`,
    '--pupil-scale': clamp(pupilScale, .12, .45),
    '--blink-scale': clamp(blinkScale, .15, 1),
    '--travel-scale': clamp(travelScale, .08, .5),
  } as CSSProperties;
  return <span {...props} className={['loading-ui-wandering-eyes', className].filter(Boolean).join(' ')}
    style={eyesStyle} aria-hidden="true">
    <span className="loading-ui-eye-pair">
      <span className="loading-ui-eye"><span className="loading-ui-pupil"/></span>
      <span className="loading-ui-eye"><span className="loading-ui-pupil"/></span>
    </span>
  </span>;
}
