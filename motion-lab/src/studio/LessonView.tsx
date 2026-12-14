/* ============================================================
   Motion Lab — вид урока (основная колонка).
   Содержимое — из типизированных данных, демо — из реестра.
   Правое меню программы рендерится рядом (Studio), поэтому
   здесь только основной поток урока и завершение.
   ============================================================ */

import { Component, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import type { Lesson } from '../types/course';
import { lessonNeighbors, topicOf } from '../data/course';
import { useProgress } from '../progress/ProgressContext';
import { lessonStatus } from '../progress/adapters/localProgress';
import { Badge, Button, StatusBadge } from '../components/ui/Kit';
import { useToast } from '../components/ui/Toast';
import { DEMO_REGISTRY } from '../demos/registry';
import { fadeUp, staggerChildren } from '../motion/presets';

class DemoBoundary extends Component<{children:React.ReactNode},{failed:boolean}> {
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  render(){
    return this.state.failed?<div className="card card-pad"><p role="alert">Демонстрация не загрузилась. Материал урока доступен ниже.</p><Button onClick={()=>location.reload()}>Повторить загрузку</Button></div>:this.props.children;
  }
}

function Reveal({ open, children }: { open: boolean; children: React.ReactNode }) {
  return (
    <div className={`reveal${open ? ' is-open' : ''}`} aria-hidden={!open}>
      <div>{children}</div>
    </div>
  );
}

function ExplainBlock({ title, paragraphs }: { title: string; paragraphs: string[] }) {
  return (
    <div className="explain-block">
      <h3>
        <span className="explain-num" aria-hidden="true">{title === 'Что происходит' ? '1' : '2'}</span>
        {title}
      </h3>
      {paragraphs.map((p, i) => (
        <p key={i}>{p}</p>
      ))}
    </div>
  );
}

interface LessonViewProps {
  lesson: Lesson;
  /** Открыть другой урок (правое меню, prev/next) */
  onOpenLesson: (id: string) => void;
  /** Вернуться к странице уроков */
  onBack: () => void;
}

export function LessonView({ lesson, onOpenLesson, onBack }: LessonViewProps) {
  const { toast } = useToast();
  const { progress, ready, setLessonCompleted, markVisited, setTaskDone } = useProgress();
  const reduceMotion = useReducedMotion();

  const [hintOpen, setHintOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const copiedTimer = useRef<number | null>(null);

  const topic = topicOf(lesson.topicId);
  const { prev, next } = useMemo(() => lessonNeighbors(lesson), [lesson]);
  const status = lessonStatus(lesson, progress);
  const taskProgress = progress.tasks[lesson.id];
  const Demo = DEMO_REGISTRY[lesson.demoId];

  useEffect(() => { headingRef.current?.focus({ preventScroll: true }); }, [lesson.id]);

  // Фиксируем визит (после загрузки прогресса) и сбрасываем локальные раскрытия
  useEffect(() => {
    if (ready) markVisited(lesson.id);
    setHintOpen(false);
    setCopied(false);
    return () => {
      if (copiedTimer.current !== null) window.clearTimeout(copiedTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson.id, ready]);

  const copyAgentsPrompt = async () => {
    try {
      await navigator.clipboard.writeText(lesson.task.agentsPrompt);
      setCopied(true);
      if (copiedTimer.current !== null) window.clearTimeout(copiedTimer.current);
      copiedTimer.current = window.setTimeout(() => setCopied(false), 2200);
    } catch {
      toast('Не удалось скопировать. Выделите текст запроса и скопируйте вручную.', 'error');
    }
  };

  const handleComplete = () => {
    if (!ready) return;
    setLessonCompleted(lesson.id, true);
    toast('Урок завершён. Можно сверить результат или перейти дальше.', 'success');
  };

  const item = reduceMotion ? { hidden: { opacity: 0 }, visible: { opacity: 1 }, exit: { opacity: 0 } } : fadeUp;

  return (
    <motion.article
      className="lesson-flow"
      variants={reduceMotion ? staggerChildren(0, 0) : staggerChildren(0.07, 0.05)}
      initial="hidden"
      animate="visible"
      aria-label={lesson.title}
    >
      {/* Шапка урока */}
      <motion.header className="lesson-head" variants={item}>
        <div className="lesson-head-row">
          <Button variant="ghost" size="sm" onClick={onBack} className="lesson-back">
            ← Программа
          </Button>
          <div className="lesson-breadcrumb">
            <Badge tone="accent">{topic.title}</Badge>
            <Badge tone="outline">Урок {lesson.index} из 5</Badge>
            <StatusBadge status={status} />
          </div>
        </div>
        <p className="editorial-kicker">Урок {String(lesson.globalNumber).padStart(2, '0')} / Практикум PAIT Lab</p>
        <h1 className="lesson-title" ref={headingRef} tabIndex={-1}>{lesson.title}</h1>
        <p className="lesson-goal">
          <b>Цель: </b>
          {lesson.goal}
        </p>
      </motion.header>

      {/* Демонстрация */}
      <motion.section variants={item} className="editorial-demonstration" aria-labelledby="demo-heading">
        <header className="lesson-section-head">
          <p className="editorial-kicker">01 / Лаборатория</p>
          <h2 id="demo-heading">Демонстрация</h2>
        </header>
        {Demo ? <><DemoBoundary><Suspense fallback={<p className="demo-load" role="status">Загружаем демонстрацию…</p>}><Demo /></Suspense></DemoBoundary><p className="demo-instructions"><b>Как проверить</b><span>{lesson.demoGuide}</span></p></> : <div className="card card-pad">Демонстрация временно недоступна.</div>}
      </motion.section>

      {/* Параметры движения */}
      <motion.section variants={item} className="spec-strip-wrap" aria-label="Параметры движения">
        <header className="lesson-section-head">
          <p className="editorial-kicker">02 / Настройки</p>
          <h2>Параметры движения</h2>
        </header>
        <div className="spec-strip">
          {lesson.specs.map((s, i) => (
            <div key={i} className="spec-chip">
              <span className="micro muted">{s.label}</span>
              <b className="small">{s.value}</b>
              {s.note && <span className="micro muted">{s.note}</span>}
            </div>
          ))}
        </div>
      </motion.section>

      {/* Объяснение */}
      <motion.section variants={item} className="editorial-explanation" aria-labelledby="explanation-heading">
        <header className="lesson-section-head">
          <p className="editorial-kicker">03 / Принцип</p>
          <h2 id="explanation-heading">Разбор движения</h2>
        </header>
        <div className="card card-pad-lg explain-block-wrap">
          <ExplainBlock title="Что происходит" paragraphs={lesson.whatHappens} />
          <div className="explain-divider" />
          <ExplainBlock title="Почему это работает" paragraphs={lesson.whyItWorks} />
        </div>
        <div className="card card-pad-lg explain-block-wrap">
          <div className="explain-block">
            <h3>Где применить</h3>
            <p><b>{lesson.useCase.title}.</b> {lesson.useCase.example}</p>
            <p><b>На что обратить внимание. </b>{lesson.useCase.avoid}</p>
          </div>
        </div>
      </motion.section>

      {/* Сравнение */}
      {lesson.comparison && (
        <motion.section variants={item} aria-label="Сравнение хорошего и плохого варианта">
          <div className="compare-grid">
            <div className="compare-card is-bad">
              <h4><span aria-hidden="true">✕</span> {lesson.comparison.bad.title}</h4>
              <p className="small">{lesson.comparison.bad.text}</p>
            </div>
            <div className="compare-card is-good">
              <h4><span aria-hidden="true">✓</span> {lesson.comparison.good.title}</h4>
              <p className="small">{lesson.comparison.good.text}</p>
            </div>
          </div>
        </motion.section>
      )}

      {/* Домашнее задание в Figma */}
      <motion.section variants={item} className="task-panel" aria-label="Домашнее задание в Figma">
        <div className="task-head">
          <div className="stack gap-2">
            <div className="task-badges">
              <Badge tone="figma">Figma {lesson.task.tool === 'motion' ? 'Motion' : 'Prototype'}</Badge>
              <Badge tone={taskProgress?.done ? 'success' : 'outline'}>
                {taskProgress?.done ? '✓ Задание выполнено' : 'Практика'}
              </Badge>
            </div>
            <p className="editorial-kicker">04 / Практика</p>
            <h2>Домашнее задание</h2>
          </div>
          {taskProgress?.done && (
            <Button variant="secondary" size="sm" onClick={() => setTaskDone(lesson.id, false)}>
              Снять отметку
            </Button>
          )}
        </div>
        <div className="task-body">
          <div>
            <h3 className="spec-title">Что сделать</h3>
            <p className="task-goal">{lesson.task.goal}</p>
          </div>
          {lesson.task.toolNote && <p className="task-toolnote small muted">{lesson.task.toolNote}</p>}

          {/* Общая рекомендация ко всем заданиям курса */}
          <div className="task-interface-note">
            <b className="small">Лучше всего — на вашем интерфейсе</b>
            <p className="small">
              Для лучшей практики желательно использовать ваши текущие интерфейсы и экраны: так приёмы урока сразу
              встроятся в живой проект, а не останутся упражнением. Своего экрана под рукой нет — повторите пример из
              демо и перенесите принцип на свою задачу позже.
            </p>
          </div>

          <div>
            <p className="spec-title">Условия и ограничения</p>
            <ul className="stack gap-2 small task-list">
              {lesson.task.conditions.map((c, i) => (
                <li key={i}>
                  <span className="explain-num task-num" aria-hidden="true">{i + 1}</span>
                  <span>{c}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="spec-title">План работы</h3>
            <ol className="stack gap-2 small task-list task-steps">
              {lesson.task.steps.map((st, i) => (
                <li key={i}>
                  <span className="task-step-num" aria-hidden="true">{i + 1}</span>
                  <span>{st}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="task-actions">
            <Button variant="secondary" size="sm" onClick={() => setHintOpen((v) => !v)} aria-expanded={hintOpen}>
              {hintOpen ? 'Скрыть подсказку' : 'Показать подсказку'}
            </Button>
          </div>

          <Reveal open={hintOpen}>
            <div className="card card-pad note-card is-warning">
              <b className="small">Подсказка</b>
              <p className="small">{lesson.task.hint}</p>
            </div>
          </Reveal>

          {/* Быстрый путь: Figma Agents */}
          <div className="agent-card">
            <div className="agent-head">
              <div className="stack gap-2">
                <h3 className="small">Пример запроса для Figma Agents</h3>
                <span className="micro muted">
                  Если Figma Agent доступен в вашем файле, вставьте запрос как черновик. Затем вручную проверьте состояния и триггеры в Present.
                </span>
              </div>
              <Button variant="secondary" size="sm" onClick={copyAgentsPrompt} aria-label="Скопировать запрос для Figma Agents">
                {copied ? 'Скопировано ✓' : 'Копировать запрос'}
              </Button>
            </div>
            <p className="agent-note micro">
              Это примерный промт — его можно и нужно доработать: подставьте свой экран, размеры, длительности и
              формулировки под вашу задачу.
            </p>
            <pre className="agent-prompt">{lesson.task.agentsPrompt}</pre>
          </div>

          <div>
            <h3 className="spec-title">Критерии самопроверки</h3>
            <ul className="stack gap-2 small task-list">
              {lesson.task.criteria.map((c, i) => (
                <li key={i}>
                  <span className="task-diamond" aria-hidden="true">◆</span>
                  <span>{c}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="task-complete-row">
            {taskProgress?.done ? (
              <span className="badge badge-success">Задание отмечено выполненным</span>
            ) : (
              <Button onClick={() => setTaskDone(lesson.id, true)}>
                Отметить задание выполненным
              </Button>
            )}
          </div>
        </div>
      </motion.section>

      {/* Завершение урока */}
      <motion.section variants={item} className="complete-card" aria-label="Завершение урока">
        <div className="complete-text">
          {status === 'completed' ? (
            <>
              <b>Урок изучен</b>
              <p className="small muted">Можно перечитать материал или отменить отметку.</p>
            </>
          ) : (
            <>
              <b>Урок изучен?</b>
              <p className="small muted">Демо разобрано, домашнее задание понятно — завершите урок одним нажатием.</p>
            </>
          )}
        </div>
        {status === 'completed' ? (
          <Button variant="secondary" size="sm" onClick={() => setLessonCompleted(lesson.id, false)}>
            Отменить завершение
          </Button>
        ) : (
          <Button disabled={!ready} onClick={handleComplete}>Да, завершить урок</Button>
        )}
      </motion.section>

      {/* Навигация между уроками */}
      <motion.nav variants={item} className="lesson-nav-row" aria-label="Переход между уроками">
        {prev ? (
          <button type="button" className="lesson-nav-card is-prev" onClick={() => onOpenLesson(prev.id)}>
            <span className="micro muted">← Предыдущий · № {prev.globalNumber}</span>
            <span className="small">{prev.title}</span>
          </button>
        ) : (
          <span className="lesson-nav-spacer" />
        )}
        {next ? (
          <button type="button" className="lesson-nav-card is-next" onClick={() => onOpenLesson(next.id)}>
            <span className="micro muted">Следующий · № {next.globalNumber} →</span>
            <span className="small">{next.title}</span>
          </button>
        ) : (
          <button type="button" className="lesson-nav-card is-next" onClick={onBack}>
            <span className="micro muted">Курс пройден →</span>
            <span className="small">К странице уроков</span>
          </button>
        )}
      </motion.nav>

    </motion.article>
  );
}
