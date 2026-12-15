import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { createChristmasAudio, isGameAudioGesture } from '../audio'
import { hexToHsv, hsvToHex, judge, normalizeHex, palette, ROUND_COUNT, ROUND_MS, type ColorRound, type HSV } from './color'
import { GameButton } from '../kit'
import { QuickRules } from '../QuickRules'
import '../game-ui.css'
import './gessr.css'

type Props = {
  best:number
  onFinish:(result:{score:number; rounds:ColorRound[]})=>void
  sound?:boolean
  paused?:boolean
}
type Phase='ready'|'pick'|'compare'|'summary'
const fmt = (n:number) => new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2}).format(n)
const START_COLOR:HSV=[0,0,50]
const clamp=(v:number)=>Math.min(100,Math.max(0,v))

function HistoryArrow({back=false}:{back?:boolean}) {
  return <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor"
    strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={back?'M13 8H3m0 0 4-4M3 8l4 4':'M3 8h10m0 0L9 4m4 4-4 4'}/>
  </svg>
}

function Samples({round}:{round:ColorRound}) {
  return <div className="cg-samples">
    {[[round.target,'Загаданный цвет'],[round.guess,'Твой ответ']].map(([color,label]) =>
      <div key={label} className="cg-sample">
        <span className="cg-patch" style={color ? {background:color} : undefined}/>
        <span className="cg-sample-label">{label}<b>{color ?? 'Пропуск'}</b></span>
      </div>
    )}
  </div>
}

export default function ColorGessr({best,onFinish,sound=true,paused=false}:Props) {
  const [practice,setPractice]=useState(false)
  const practiceRun=useRef(false)
  const [phase,setPhase]=useState<Phase>('ready')
  const [targets,setTargets]=useState<string[]>([])
  const [rounds,setRounds]=useState<ColorRound[]>([])
  const [hsv,setHSV]=useState<HSV>(START_COLOR)
  const [hex,setHex]=useState<string|null>(null)
  const [activePanel,setActivePanel]=useState<'palette'|'sliders'>('palette')
  const [ms,setMS]=useState(ROUND_MS)
  const [history,setHistory]=useState(0)
  const [hidden,setHidden]=useState(document.hidden)
  const isPaused=paused||hidden
  const clock=useRef(ROUND_MS)
  const locked=useRef(false)
  const soundboard=useRef<ReturnType<typeof createChristmasAudio> | null>(null)
  const heading=useRef<HTMLHeadingElement|null>(null)
  const pick=useRef<HTMLButtonElement|null>(null)
  const cb=useRef(onFinish)
  cb.current=onFinish
  const resultRound=rounds.at(-1)
  const target=targets[rounds.length]
  const score=rounds.reduce((sum,r)=>sum+r.score,0)
  const guess=hsvToHex(hsv)
  const normalized=hex===null?guess:normalizeHex(hex)
  const selected=normalized ?? guess
  const isInvalid=normalized===null
  useEffect(()=>{
    const update=()=>setHidden(document.hidden)
    document.addEventListener('visibilitychange',update)
    return ()=>document.removeEventListener('visibilitychange',update)
  },[])
  useEffect(()=>()=>soundboard.current?.close(),[])
  useEffect(()=>soundboard.current?.settings(sound,false,isPaused),[sound,isPaused])
  useEffect(()=>{
    if(phase==='pick') pick.current?.focus({preventScroll:true})
    if(phase==='compare'||phase==='summary') heading.current?.focus({preventScroll:true})
  },[phase])
  function play(cue:'confirm'|'error'|'final') {if(sound) soundboard.current?.play(cue)}
  function resetPicker() {
    locked.current=false;clock.current=ROUND_MS;setMS(ROUND_MS);setHex(null);setHSV(START_COLOR);setActivePanel('palette')
  }
  function armAudio({nativeEvent}:{nativeEvent:Event}) {
    if(!sound||isPaused||!isGameAudioGesture(nativeEvent))return
    if(!soundboard.current){
      soundboard.current=createChristmasAudio()
      soundboard.current.settings(sound,false,false)
    }
    soundboard.current.gesture()
  }
  function start(training=false) {
    if(isPaused)return
    practiceRun.current=training;setPractice(training)
    play('confirm')
    setRounds([]);setHistory(0);setTargets(palette());resetPicker();setPhase('pick')
  }
  function finishRound(guessValue:string|null) {
    if(!target||locked.current||phase!=='pick') return
    locked.current=true
    const round=judge(target,guessValue)
    play(guessValue?'confirm':'error')
    const updated=[...rounds,round]
    if(updated.length===ROUND_COUNT&&!practiceRun.current)cb.current({score:score+round.score,rounds:updated})
    setRounds(updated);setPhase('compare')
  }
  function advance() {
    if(phase!=='compare') return
    if(rounds.length>=ROUND_COUNT){setPhase('summary');play('final');return}
    resetPicker();setPhase('pick')
  }
  const finishRef=useRef(finishRound);finishRef.current=finishRound
  const advanceRef=useRef(advance);advanceRef.current=advance
  useEffect(()=>{
    if(phase!=='pick'||isPaused||practice)return
    const until=performance.now()+clock.current
    const interval=window.setInterval(()=>{
      clock.current=Math.max(0,until-performance.now())
      setMS(clock.current)
      if(!clock.current){window.clearInterval(interval);finishRef.current(null)}
    },80)
    return ()=>{clock.current=Math.max(0,until-performance.now());window.clearInterval(interval)}
  },[phase,rounds.length,isPaused,practice])
  useEffect(()=>{
    if(phase!=='compare'||resultRound?.guess||isPaused)return
    const timer=window.setTimeout(()=>advanceRef.current(),4200)
    return ()=>window.clearTimeout(timer)
  },[phase,resultRound,isPaused])
  function setColor(next:HSV){setHSV(next);setHex(null)}
  function fieldPointer(e:PointerEvent<HTMLButtonElement>){
    const bounds=e.currentTarget.getBoundingClientRect()
    setColor([hsv[0],clamp(100*(e.clientX-bounds.left)/bounds.width),clamp(100*(1-(e.clientY-bounds.top)/bounds.height))])
  }
  function fieldKeys(e:KeyboardEvent<HTMLButtonElement>){
    const step=e.shiftKey?10:1
    const d:Record<string,[number,number]>={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,step],ArrowDown:[0,-step]}
    if(!d[e.key])return
    e.preventDefault();setColor([hsv[0],clamp(hsv[1]+d[e.key][0]),clamp(hsv[2]+d[e.key][1])])
  }
  return <section className="cg-root" data-phase={phase} data-practice={practice}
    onPointerUpCapture={armAudio} onClickCapture={armAudio} onKeyDownCapture={armAudio}>
    {(phase==='pick'||phase==='compare')&&<div className="cg-head play-surface">
      <div className="cg-counter">
        <span>Раунд <b>{Math.min(ROUND_COUNT,rounds.length+(phase==='pick'?1:0))} / {ROUND_COUNT}</b></span>
        <span className={!practice&&ms<=10000&&phase==='pick'?'cg-urgent':''}>{practice?'Без таймера':<>Время <b>{String(Math.ceil(ms/1000)).padStart(2,'0')} с</b></>}</span>
        <span>Очки <b>{fmt(score)}</b></span>
      </div>
    </div>}

    {phase==='pick'&&<div className="cg-target">
      <span>Образец</span><div className="cg-target-color" style={{background:target}} role="img" aria-label="Загаданный цвет"/>
    </div>}

    <div className={'cg-dock play-dock play-surface'+(phase==='pick'?' cg-dock-pick':'')} aria-label="Пульт обсерватории">
      {phase==='ready'&&<>
        <p className="play-kicker">Краткие правила</p>
        <h2>Поймай цвет на глаз</h2>
        <QuickRules rules={[
          ['Цель', 'Повтори цвет образца как можно точнее.'],
          ['Как играть', 'Палитра, ползунки или HEX. Затем нажми «Подтвердить».'],
          ['Счёт', <><b>{ROUND_COUNT} раундов</b> по <b>{ROUND_MS / 1000} с</b>. Чем точнее цвет, тем больше очков. Максимум: <b>15 000</b>.</>],
        ]}/>
        <p className="cg-footer game-rule-note play-footnote"><span>Тренировка не влияет на рейтинг.</span><span className="game-rule-record">Рекорд: <b>{fmt(best)} / 15 000</b></span></p>
        <div className="play-actions">
          <GameButton className="cg-primary" primary disabled={isPaused} onClick={()=>start()}>Начать наблюдение</GameButton>
          <GameButton className="cg-practice" disabled={isPaused} onClick={()=>start(true)}>Тренировка без таймера</GameButton>
        </div>
      </>}
      {phase==='pick'&&<>
        <div className="cg-pick-head">
          <div className="cg-switch" role="group" aria-label="Способ подбора">
            <GameButton ref={pick} aria-pressed={activePanel==='palette'} onClick={()=>setActivePanel('palette')}>Палитра</GameButton>
            <GameButton aria-pressed={activePanel==='sliders'} onClick={()=>setActivePanel('sliders')}>Ползунки</GameButton>
          </div>
          <div className="cg-guess" style={{background:selected}} role="img" aria-label={'Предпросмотр ответа '+selected}/>
        </div>
        <div className="cg-pick-body">
          {activePanel==='palette'? <button type="button" className="cg-color-field" style={{'--cg-hue':hsv[0]} as CSSProperties}
            aria-label={`Насыщенность ${Math.round(hsv[1])} процентов, яркость ${Math.round(hsv[2])} процентов. Меняй стрелками.`}
            onKeyDown={fieldKeys} onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);fieldPointer(e)}} onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))fieldPointer(e)}}>
              <span className="cg-thumb" style={{left:hsv[1]+'%',top:100-hsv[2]+'%'}}/>
            </button>:<div className="cg-sliders">
              <label>Насыщенность <input aria-label="Насыщенность" type="range" min="0" max="100" step="0.1" value={hsv[1]} onChange={e=>setColor([hsv[0],Number(e.target.value),hsv[2]])}/><output>{Math.round(hsv[1])}%</output></label>
              <label>Яркость <input aria-label="Яркость" type="range" min="0" max="100" step="0.1" value={hsv[2]} onChange={e=>setColor([hsv[0],hsv[1],Number(e.target.value)])}/><output>{Math.round(hsv[2])}%</output></label>
            </div>}
          <label className="cg-hue">Тон <input aria-label="Цветовой тон" type="range" min="0" max="359.9" step="0.1" value={hsv[0]} onChange={e=>setColor([Number(e.target.value),hsv[1],hsv[2]])}/><output>{Math.round(hsv[0])}°</output></label>
        </div>
        <form className="cg-footer" onSubmit={e=>{e.preventDefault();if(!isPaused&&normalized)finishRound(normalized)}}>
          <label className="cg-hex">HEX <input aria-label="HEX" autoComplete="off" autoCapitalize="characters" spellCheck={false} aria-invalid={isInvalid} aria-describedby={isInvalid?'cg-hex-error':undefined} value={hex??guess} onChange={e=>{const code=e.target.value;setHex(code);const v=normalizeHex(code);if(v)setHSV(hexToHsv(v))}}/></label>
          <GameButton type="submit" primary className="cg-primary" disabled={isInvalid||isPaused}>Подтвердить</GameButton>
        </form>
        {isInvalid&&<p id="cg-hex-error" className="cg-hex-error" role="status">Введи 3 или 6 символов: цифры 0–9 или буквы A–F.</p>}
      </>}
      {phase==='compare'&&resultRound&&<>
        <h2 tabIndex={-1} ref={heading}>{resultRound.guess?'Сверка образцов':'Время вышло'}</h2>
        <Samples round={resultRound}/>
        <div className="cg-footer"><span className="cg-scoreline"><b>+{fmt(resultRound.score)}</b> очков{resultRound.deltaE!==null&&<> · <abbr title="Перцептивное различие CIEDE2000">ΔE</abbr> {fmt(resultRound.deltaE)}</>}</span>
          <GameButton primary className="cg-primary" onClick={advance}>{rounds.length===ROUND_COUNT?'Итоги':'Далее →'}</GameButton>
        </div>
      </>}
      {phase==='summary'&&<>
        <h2 tabIndex={-1} ref={heading}>{fmt(score)} <small>/ 15 000</small></h2>
        <p className="cg-stats">Точность <b>{fmt(score/150)}%</b> · Среднее <b>{fmt(score/ROUND_COUNT)}</b><br/>Лучший <b>{fmt(Math.max(...rounds.map(r=>r.score)))}</b> · Худший <b>{fmt(Math.min(...rounds.map(r=>r.score)))}</b></p>
        <nav className="cg-history" aria-label="История раундов">
          <GameButton iconOnly icon={<HistoryArrow back/>} aria-label="Предыдущий раунд" disabled={history===0} onClick={()=>setHistory(i=>i-1)}/>
          <span aria-live="polite">Раунд {history+1} / {ROUND_COUNT} · {fmt(rounds[history].score)} очков</span>
          <GameButton iconOnly icon={<HistoryArrow/>} aria-label="Следующий раунд" disabled={history+1>=ROUND_COUNT} onClick={()=>setHistory(i=>i+1)}/>
        </nav>
        <Samples round={rounds[history]}/>
        <div className="cg-footer"><span>{practice?'Без рейтинга':<>Рекорд <b>{fmt(Math.max(best,score))}</b></>}</span><GameButton primary className="cg-primary" onClick={()=>start(practice)}>Играть снова</GameButton></div>
      </>}
    </div>
  </section>
}
