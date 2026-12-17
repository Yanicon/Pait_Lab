import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { createChristmasAudio, isGameAudioGesture } from '../audio';
import { answer, begin, colorAt, LIMITS, moveGrid, type Board, type ColorSenseResult, type Run } from './engine';
import { GameButton } from '../kit';
import { QuickRules } from '../QuickRules';
import '../game-ui.css';
import './colorSense.css';

export type ColorSenseProps = {
  best: number; onFinish: (result: ColorSenseResult) => void; reducedMotion?: boolean;
  sound?: boolean; paused?: boolean;
};
type Feedback = { index: number; correct: boolean; until: number };
const now = () => performance.now();
const PRACTICE_GOAL = 10;
const BONUS = `+${LIMITS.correct / 1000} с`;
const PENALTY = `−${LIMITS.wrong / 1000} с`;

export default function ColorSense({ best, onFinish, reducedMotion, sound = true, paused = false }: ColorSenseProps) {
  const [practice,setPractice] = useState(false);
  const practiceRun=useRef(false);
  const [board, setBoard] = useState<Board | null>(null);
  const [result, setResult] = useState<ColorSenseResult | null>(null);
  const [time, setTime] = useState(LIMITS.start as number), [tally, setTally] = useState(0);
  const [status, setStatus] = useState(''), [feedback, setFeedback] = useState<Feedback | null>(null);
  const [focused, setFocused] = useState(0), [hidden, setHidden] = useState(document.hidden);
  const [displayBest, setDisplayBest] = useState(best);
  const active = useRef<Run | null>(null), feedbackRef = useRef<Feedback | null>(null);
  const frozen = useRef<number | null>(null), controls = useRef<HTMLDivElement>(null), title = useRef<HTMLHeadingElement>(null);
  const restartFocus = useRef(false), returnFocus = useRef(false);
  const onFinishRef = useRef(onFinish), audio = useRef<ReturnType<typeof createChristmasAudio> | null>(null);
  useEffect(() => { onFinishRef.current = onFinish; }, [onFinish]);
  useEffect(() => { setDisplayBest(b => Math.max(b, best)); }, [best]);
  useEffect(() => {
    const changed = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', changed);
    return () => { document.removeEventListener('visibilitychange', changed); audio.current?.close(); };
  }, []);
  const hold = paused || hidden;
  const running = board !== null && result === null;
  useLayoutEffect(() => {
    const t = now();
    if (hold) { frozen.current = t; return; }
    if (frozen.current !== null) {
      const elapsed = t - frozen.current;
      if (active.current) active.current = { ...active.current, deadline: active.current.deadline + elapsed };
      if (feedbackRef.current) feedbackRef.current = { ...feedbackRef.current, until: feedbackRef.current.until + elapsed };
      frozen.current = null;
    }
  }, [hold]);
  useEffect(() => { audio.current?.settings(sound, false, hold); }, [sound, hold]);
  useLayoutEffect(() => {
    if (result) title.current?.focus({ preventScroll: true });
    else if (board && (returnFocus.current || restartFocus.current)) {
      controls.current?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true });
      returnFocus.current = restartFocus.current = false;
    }
  }, [board, result]);

  function finish(r: Run) {
    if (active.current === null) return;
    active.current = null;
    feedbackRef.current = null;
    const final = { score:r.score, maxGrid:r.maxGrid, wrong:r.wrong };
    setResult(final); setTime(0); setFeedback(null);
    if (!practiceRun.current) setDisplayBest(b => Math.max(b, final.score));
    if (sound && final.score > 0) audio.current?.play('reward');
    if(!practiceRun.current)onFinishRef.current(final);
  }

  useEffect(() => {
    if (!running || hold) return;
    const id = window.setInterval(() => {
      const r = active.current, t = now();
      if (!r) return;
      if (!practiceRun.current && t >= r.deadline) { finish(r); return; }
      if(!practiceRun.current)setTime(r.deadline - t);
      if (feedbackRef.current && t >= feedbackRef.current.until) {
        const f = feedbackRef.current;
        feedbackRef.current = null;
        setFeedback(null);
        if (f.correct) { setBoard(r.board); setFocused(0); }
      }
    }, 40);
    return () => clearInterval(id);
  }, [running, hold, sound]);

  function armAudio({nativeEvent}:{nativeEvent:Event}) {
    if(!sound||hold||!isGameAudioGesture(nativeEvent))return;
    if(!audio.current){
      audio.current=createChristmasAudio();
      audio.current.settings(sound,false,false);
    }
    audio.current.gesture();
  }

  function start(training = false) {
    if (hold || active.current) return;
    if (sound) audio.current?.play('select');
    practiceRun.current=training;setPractice(training);
    const r = begin(now());
    if(training)r.deadline=Infinity;
    active.current = r; feedbackRef.current = null;
    restartFocus.current = true;
    setResult(null); setBoard(r.board); setTally(0); setTime(LIMITS.start);
    setFocused(0); setFeedback(null); setStatus('');
  }

  function pick(index: number) {
    const r = active.current;
    if (!r || hold || feedbackRef.current) return;
    const t = now(), next = answer(r, index, t);
    if (!next) { if (t >= r.deadline) finish(r); return; }
    const { run, correct } = next;
    active.current = run;
    if (sound) audio.current?.play(correct ? 'confirm' : 'error');
    if(!practiceRun.current)setTime(run.deadline - t); setTally(run.score);
    setStatus(practiceRun.current?(correct?'Верно':'Попробуй ещё'):(correct ? BONUS+' · верно' : PENALTY+' · промах'));
    if(practiceRun.current&&run.score>=PRACTICE_GOAL){finish(run);return;}
    if (t >= run.deadline) { finish(run); return; }
    const f = { index, correct, until: t + (reducedMotion ? 100 : 180) };
    returnFocus.current = correct && !!controls.current?.contains(document.activeElement);
    feedbackRef.current = f; setFeedback(f);
  }

  function keys(e: KeyboardEvent<HTMLButtonElement>, n: number, size: number) {
    if (!['ArrowRight','ArrowLeft','ArrowUp','ArrowDown','Home','End'].includes(e.key)) return;
    e.preventDefault();
    const target = moveGrid(n, size, e.key);
    setFocused(target);
    controls.current?.querySelectorAll('button')[target]?.focus({ preventScroll: true });
  }
  const whole = Math.max(0, Math.ceil(time / 1000));
  const recentBest = practice ? displayBest : Math.max(displayBest,tally);
  return <section className="x-csense" data-active={running} data-motion={!reducedMotion} data-practice={practice}
    onPointerUpCapture={armAudio} onClickCapture={armAudio} onKeyDownCapture={armAudio}>
    {!running ? <div className="x-csense-card play-dock play-surface">
      <p className="play-kicker">{result ? (practice?'Без рейтинга':'Итоги игры') : 'Краткие правила'}</p>
      <h2 tabIndex={result ? -1 : undefined} ref={title} className="x-csense-title">{result ? (practice?'Тренировка завершена':'Время вышло') : 'Найди другой оттенок'}</h2>
      {result ? <>
        <dl className="x-csense-results play-stats"><div><dt>Верно</dt><dd data-test="sense-result-score">{result.score}</dd></div><div><dt>Сетка</dt><dd>{result.maxGrid}×{result.maxGrid}</dd></div><div><dt>Промахи</dt><dd>{result.wrong}</dd></div></dl>
        <p>Точность <strong>{result.score + result.wrong ? Math.round(100 * result.score / (result.score + result.wrong)) : 0}%</strong> · рекорд <strong>{recentBest}</strong></p>
      </> : <>
        <QuickRules rules={[
          ['Цель', 'Оттенки сближаются с каждым раундом.'],
          ['Как играть', <>Коснись плитки или выбери её стрелками и нажми <kbd>Enter</kbd>.</>],
          ['Время', <>Старт: <b>{LIMITS.start / 1000} с</b>. Верно: <b>+{LIMITS.correct / 1000} с</b>. Промах: <b>−{LIMITS.wrong / 1000} с</b>.</>],
        ]}/>
        <p className="game-rule-note play-footnote"><span>Тренировка: {PRACTICE_GOAL} ответов с подсказкой, без рейтинга.</span><span className="game-rule-record">Рекорд: <b>{displayBest}</b></span></p>
      </>}
      <div className="cs-mode-actions play-actions">
        <GameButton primary className="x-csense-cta" disabled={hold} onClick={()=>start(false)}>{result&&!practice ? 'Играть ещё' : 'Начать игру'}</GameButton>
        <GameButton className="cs-practice" aria-label="Тренировка без таймера, с подсказкой и без рейтинга" disabled={hold} type="button" onClick={()=>start(true)}>Тренировка без таймера</GameButton>
      </div>
    </div> : <>
      <header className="x-csense-hud play-surface">
        <dl className="x-csense-scores">
          <div className="x-csense-timer" data-hot={!practice&&whole <= 5}><dt>{practice?'Цель':'Время'}</dt><dd>{practice?PRACTICE_GOAL:<span role="timer" aria-label="Осталось секунд">{whole}<small> с</small></span>}</dd></div>
          <div><dt>Уровень</dt><dd>{board.level}</dd></div>
          <div><dt>Верно</dt><dd>{tally}</dd></div>
          <div><dt>Рекорд</dt><dd>{recentBest}</dd></div>
        </dl>
      </header>
      <div className="x-csense-play">
        <div className="x-csense-board" ref={controls} style={{'--grid':board.size} as CSSProperties} role="group" aria-label={'Цветовая сетка ' + board.size + ' на ' + board.size} data-size={board.size}>
          {Array.from({ length:board.size ** 2 }, (_,i) => <button key={i} type="button" className="x-csense-tile"
            style={{ backgroundColor:colorAt(board,i) }} aria-label={'Плитка ' + (i + 1)+(practice&&i===board.odd?' · другая':'')}
            tabIndex={i === focused ? 0 : -1} aria-disabled={hold || !!feedback}
            data-verdict={feedback?.index === i ? (feedback.correct ? 'right' : 'wrong') : undefined}
            onFocus={() => setFocused(i)} onClick={() => pick(i)} onKeyDown={e => keys(e,i,board.size)}>{feedback?.index === i ? <span aria-hidden="true">{feedback.correct ? '✓' : '×'}</span> : practice&&i===board.odd?<span className="cs-practice-mark" aria-hidden="true">◈</span>:null}</button>)}
        </div>
      </div>
      <p className="x-csense-footer play-surface"><span>{practice?'Тренировка · без рейтинга':board.size+' × '+board.size+' · другой оттенок'}</span><span role="status">{hold ? 'Пауза' : feedback && !practice ? (feedback.correct ? BONUS+' · точно' : PENALTY+' · промах') : status}</span></p>
    </>}
  </section>;
}
