/* ============================================================
   Motion Lab — Тема 1: Анимация и её основы. Демо-компоненты.
   Все демо построены на useClock: rAF-время управляет стилями,
   поэтому play/pause/replay/scrubber работают предсказуемо.
   ============================================================ */

import { useMemo, useState } from 'react';
import { useClock } from './useClock';
import { DemoStage, PlaybackBar, Param, Segmented, StageChip, Ball } from './ui';
import { clamp01, itemProgress, easeInOut, easeOut } from './motion';



/* ---------- 1.1 Motion — это изменение во времени ---------- */

export function DemoT1Motion() {
  const [duration, setDuration] = useState(500);
  const [propsOn, setPropsOn] = useState({ pos: true, scale: true, opacity: true, color: true });
  const clock = useClock(duration * 2, { autoplay: true, loop: true });

  // Пинг-понг: 0..1..0
  const raw = clock.progress;
  const p = raw < 0.5 ? raw * 2 : 2 - raw * 2;
  const e = easeInOut(p);



  return (
    <div className="demo-card">
      <DemoStage
        caption="Один объект · четыре свойства"
        tall
        hint="Отключайте свойства под сценой. Ползунок задаёт время движения в одну сторону."
        status={`t = ${(clock.t / 1000).toFixed(2)} с · прогресс ${(e * 100).toFixed(0)}%`}
      >
        <div style={{ position: 'relative', width: '100%', height: '100%', display: 'flex', alignItems: 'center' }}>
          <div
            className="stage-box"
            style={{
              position: 'absolute',
              left: propsOn.pos ? `${8 + e * 74}%` : '45%',
              top: '50%',
              transform: `translate(-50%, -50%) scale(${propsOn.scale ? 0.6 + e * 0.55 : 1})`,
              opacity: propsOn.opacity ? 0.25 + e * 0.75 : 1,
            }}
          >
            <Ball size={54} color={propsOn.color ? mixColor(e) : '#ff3b00'} />
          </div>
        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры демо">
        <PlaybackBar clock={clock} noScrub />
        <StageChip on={propsOn.pos} onClick={() => setPropsOn((s) => ({ ...s, pos: !s.pos }))}>Позиция</StageChip>
        <StageChip on={propsOn.scale} onClick={() => setPropsOn((s) => ({ ...s, scale: !s.scale }))}>Масштаб</StageChip>
        <StageChip on={propsOn.opacity} onClick={() => setPropsOn((s) => ({ ...s, opacity: !s.opacity }))}>Прозрачность</StageChip>
        <StageChip on={propsOn.color} onClick={() => setPropsOn((s) => ({ ...s, color: !s.color }))}>Цвет</StageChip>
        <Param label="Длительность" value={duration} min={150} max={2500} step={50} onChange={setDuration} format={(v) => `${Math.round(v)} мс`} />
      </div>
    </div>
  );
}

function mixColor(t: number): string {
  const from = [138, 136, 255];
  const to = [100, 210, 255];
  const c = from.map((v, i) => Math.round(v + (to[i] - v) * t));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

/* ---------- 1.2 Keyframes и состояния ---------- */

export function DemoT1Keyframes() {
  const [bPos, setBPos] = useState(50);
  const [trail, setTrail] = useState(true);
  const duration = 1200;
  const clock = useClock(duration, { autoplay: true, loop: true });

  const t = clock.progress;
  // Три ключа: 0% A(x=6%), 50% B(x=bPos%), 100% C(x=88%)
  const half = clamp01(t / 0.5);
  const e1 = easeInOut(half);
  const e2 = easeInOut(clamp01((t - 0.5) / 0.5));
  const scale = t < 0.5 ? 1 - 0.22 * e1 : 0.78 + 0.22 * e2;
  const xPct = t < 0.5 ? 6 + (bPos - 6) * e1 : bPos + (88 - bPos) * e2;

  const trailPoints = useMemo(() => {
    const pts: number[] = [];
    for (let i = 0; i <= 20; i++) {
      const tt = i / 20;
      const h = clamp01(tt / 0.5);
      const xx = tt < 0.5 ? 6 + (bPos - 6) * easeInOut(h) : bPos + (88 - bPos) * easeInOut(clamp01((tt - 0.5) / 0.5));
      pts.push(xx);
    }
    return pts;
  }, [bPos]);

  return (
    <div className="demo-card">
      <DemoStage caption="A → B → C" tall hint="Три ключевых состояния; между ними — интерполяция">
        <div style={{ position: 'relative', width: '100%', height: '100%' }}>
          {/* Траектория */}
          {trail && (
            <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
              {trailPoints.map((xx, i) => (
                <span key={i} className="trail-dot" style={{ left: `${xx}%`, top: '46%' }} />
              ))}
            </div>
          )}
          {/* Ключевые маркеры */}
          {[
            { label: 'A', x: 6 },
            { label: 'B', x: bPos },
            { label: 'C', x: 88 },
          ].map((k) => (
            <div
              key={k.label}
              style={{
                position: 'absolute',
                left: `${k.x}%`,
                top: '46%',
                transform: 'translate(-50%, 34px)',
                textAlign: 'center',
              }}
            >
              <span style={{ display: 'block', width: 10, height: 10, borderRadius: 3, background: 'rgba(255,255,255,0.3)', margin: '0 auto 6px' }} />
              <span className="stage-readout">{k.label}</span>
            </div>
          ))}
          <div
            className="stage-box"
            style={{ position: 'absolute', left: `${xPct}%`, top: '46%', transform: 'translate(-50%, -50%) scale(' + scale + ')' }}
          >
            <Ball size={44} />
          </div>
          {/* Шкала времени с маркером */}
          <div style={{ position: 'absolute', left: '6%', right: '12%', bottom: 36 }}>
            <div style={{ height: 3, borderRadius: 3, background: 'rgba(255,255,255,0.15)', position: 'relative' }}>
              <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${t * 100}%`, background: '#ff3b00', borderRadius: 3 }} />
              <span style={{ position: 'absolute', left: `${t * 100}%`, top: '50%', transform: 'translate(-50%,-50%)', width: 11, height: 11, borderRadius: '50%', background: '#fff' }} />
              {[50].map((p) => (
                <span key={p} style={{ position: 'absolute', left: `${p}%`, top: -4, width: 1.5, height: 11, background: 'rgba(255,255,255,0.35)' }} />
              ))}
            </div>
            <span className="stage-readout">шкала времени · ключи на 0%, 50%, 100%</span>
          </div>
        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры демо">
        <PlaybackBar clock={clock} />
        <Param label="Позиция точки B" value={bPos} min={20} max={80} step={1} onChange={setBPos} format={(v) => `${Math.round(v)}%`} />
        <StageChip on={trail} onClick={() => setTrail((v) => !v)}>Показать траекторию</StageChip>
      </div>
    </div>
  );
}

/* ---------- 1.3 Duration и delay ---------- */

export function DemoT1Duration() {
  const [delay, setDelay] = useState(0);
  const duration = delay + 900 + 700; // Общая пауза, самый длинный проход и время на сравнение
  const clock = useClock(duration, { autoplay: true, loop: true });

  const variants = [
    { label: '150 мс', dur: 150 },
    { label: '400 мс', dur: 400 },
    { label: '900 мс', dur: 900 },
  ];

  return (
    <div className="demo-card">
      <DemoStage caption="Одно движение · три длительности" tall hint="Обратите внимание на разный «вес» движения">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 26, width: 'min(560px, 86%)' }}>
          {variants.map((v) => {
            const p = itemProgress(clock.t, delay, v.dur, easeOut);
            return (
              <div key={v.label} style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <div style={{ flex: 1, position: 'relative', height: 46 }}>
                  <div style={{ position: 'absolute', left: 0, right: 0, top: 21, height: 2, background: 'rgba(255,255,255,0.12)' }} />
                  <div
                    className="stage-box"
                    style={{
                      position: 'absolute',
                      left: `${p * 100}%`,
                      top: 0,
                      transform: 'translate(-50%, 0)',
                      transition: 'none',
                    }}
                  >
                    <Ball size={38} />
                  </div>
                  <span className="stage-readout" style={{ position: 'absolute', right: 0, top: -20 }}>{v.label}</span>
                </div>
              </div>
            );
          })}

        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры демо">
        <PlaybackBar clock={clock} />
        <Param label="Задержка (delay)" value={delay} min={0} max={1200} step={20} onChange={setDelay} format={(v) => `${Math.round(v)} мс`} />
      </div>
    </div>
  );
}

/* ---------- 1.4 Расстояние и масштаб движения ---------- */

export function DemoT1Distance() {
  const [distance, setDistance] = useState(120);
  const [duration, setDuration] = useState(360);
  const clock = useClock(duration, { autoplay: false, loop: false });

  const t = clock.t;
  const p = easeOut(clamp01(t / duration));

  return (
    <div className="demo-card">
      <DemoStage caption="Две дистанции за одно время" tall hint="Слева всегда 12 px. Измените путь справа и повторите появление.">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '5%', width: 'min(440px, 94%)' }}>
          {[
            { label: '12 px', dist: 12 },
            { label: `${Math.round(distance)} px`, dist: distance },
          ].map((c, i) => (
            <div key={i} style={{ textAlign: 'center' }}>
              <div style={{ position: 'relative', width: '100%', height: 150, overflow: 'hidden' }}>
                <div style={{ position: 'absolute', inset: 'auto 0 0', height: 1, background: 'rgba(255,255,255,0.2)' }} />
                <div
                  className="stage-box"
                  style={{
                    position: 'absolute',
                    left: '50%',
                    bottom: 20,
                    transform: `translate(-50%, ${(1 - p) * c.dist}px)`,
                    opacity: 0.15 + p * 0.85,
                  }}
                >
                  <div className="stage-card" style={{ width: 'min(170px, 96%)', height: 92, display: 'flex', flexDirection: 'column', gap: 8, justifyContent: 'center' }}>
                    <span style={{ width: '70%', height: 8, borderRadius: 4, background: 'rgba(41,151,255,0.6)' }} />
                    <span style={{ width: '52%', height: 6, borderRadius: 3, background: 'rgba(255,255,255,0.25)' }} />
                    <span style={{ width: '62%', height: 6, borderRadius: 3, background: 'rgba(255,255,255,0.25)' }} />
                  </div>
                </div>
              </div>
              <span className="stage-readout">{c.label}</span>
            </div>
          ))}
        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры демо">
        <button type="button" className="play-btn" onClick={() => clock.replay()} aria-label="Повторить появление">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M4.5 2.6c0-.8.9-1.3 1.6-.9l7 4.6c.6.4.6 1.3 0 1.7l-7 4.6c-.7.5-1.6 0-1.6-.9V2.6z" /></svg>
        </button>
        <span className="micro muted playback-time" style={{ fontVariantNumeric: 'tabular-nums', minWidth: 64 }}>
          {(t / 1000).toFixed(2)} с
        </span>
        <Param label="Дистанция правой карточки" value={distance} min={40} max={240} step={4} onChange={(v) => { setDistance(v); clock.replay(); }} format={(v) => `${Math.round(v)} px`} />
        <Param label="Длительность" value={duration} min={150} max={1500} step={10} onChange={(v) => { setDuration(v); clock.replay(); }} format={(v) => `${Math.round(v)} мс`} />
      </div>
    </div>
  );
}

/* ---------- 1.5 Комбинирование свойств ---------- */

export function DemoT1Combine() {
  const [mode, setMode] = useState<'balanced' | 'overdone'>('balanced');
  const [propsOn, setPropsOn] = useState({ pos: true, opacity: true, scale: true });
  const [duration, setDuration] = useState(420);
  const clock = useClock(duration * 2, { autoplay: true, loop: true });

  const raw = clock.progress;
  const ping = raw < 0.5 ? raw * 2 : 2 - raw * 2; // появление → исчезновение
  const e = easeOut(ping);
  const isOver = mode === 'overdone';

  const dist = propsOn.pos ? (isOver ? 90 : 16) * (1 - e) : 0;
  const scale = propsOn.scale ? (isOver ? 0.7 : 0.96) + (isOver ? 0.3 : 0.04) * e : 1;
  const opacity = propsOn.opacity ? e : 1;
  const rotate = isOver ? (1 - e) * 14 : 0;

  return (
    <div className="demo-card">
      <DemoStage caption={isOver ? 'Перебор: всё сразу и сильно' : 'Доминанта + поддержка'} tall hint={isOver ? 'Поворот, сильное увеличение и длинный путь' : 'Ползунок задаёт длительность входа. На выход уходит столько же времени.'}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%' }}>
          <div
            className="stage-box"
            style={{
              transform: `translateY(${dist}px) scale(${scale}) rotate(${rotate}deg)`,
              opacity,
              width: 'min(280px, 90%)',
              borderRadius: 0,
              background: 'linear-gradient(150deg, rgba(41,151,255,0.28), rgba(29,109,233,0.14))',
              border: '1px solid rgba(41,151,255,0.5)',
              padding: '20px 22px',
              color: 'var(--stage-text)',
            }}
          >
            <div style={{ fontWeight: 700, fontSize: '1rem', marginBottom: 6 }}>Панель настроек</div>
            <div style={{ width: '80%', height: 8, borderRadius: 4, background: 'rgba(255,255,255,0.2)', marginBottom: 8 }} />
            <div style={{ width: '62%', height: 8, borderRadius: 4, background: 'rgba(255,255,255,0.2)' }} />
          </div>
        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры демо">
        <PlaybackBar clock={clock} noScrub />
        <Segmented
          ariaLabel="Режим демо"
          options={[
            { value: 'balanced', label: 'Мера' },
            { value: 'overdone', label: 'Перебор' },
          ]}
          value={mode}
          onChange={setMode}
        />
        <StageChip on={propsOn.pos} onClick={() => setPropsOn((s) => ({ ...s, pos: !s.pos }))}>Позиция</StageChip>
        <StageChip on={propsOn.opacity} onClick={() => setPropsOn((s) => ({ ...s, opacity: !s.opacity }))}>Прозрачность</StageChip>
        <StageChip on={propsOn.scale} onClick={() => setPropsOn((s) => ({ ...s, scale: !s.scale }))}>Масштаб</StageChip>
        <Param label="Длительность" value={duration} min={300} max={1800} step={20} onChange={setDuration} format={(v) => `${Math.round(v)} мс`} />
      </div>
    </div>
  );
}
