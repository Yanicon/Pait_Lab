/* ============================================================
   Motion Lab — вид урока (основная колонка).
   Содержимое — из типизированных данных, демо — из реестра.
   Левое меню программы рендерится рядом (Studio), поэтому
   здесь только основной поток урока и завершение.
   ============================================================ */

import { Component, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import '../styles/lesson.css';
import '../styles/lesson-details.css';
import { motion, useReducedMotion, type Variants } from 'framer-motion';
import type { Lesson } from '../types/course';
import { lessonNeighbors, topicOf } from '../data/course';
import { assignmentIntro, FINAL_ASSIGNMENT_NOTE } from '../data/lessons/defineLessons';
import { LESSON_STORIES } from '../data/lessons/stories';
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
    <div id="task-hint" className={`reveal${open ? ' is-open' : ''}`} aria-hidden={!open}>
      <div>{children}</div>
    </div>
  );
}

function ExplainBlock({ title, paragraphs }: { title: string; paragraphs: string[] }) {
  return (
    <div className="explain-block">
      <Heading level={3}>{title}</Heading>
      {paragraphs.map((p, i) => <p key={i}>{p}</p>)}
    </div>
  );
}

function SectionHeading({ title, id }: { title: string; id?: string }) {
  return <Heading className="lesson-section-head" level={2} id={id}>{title}</Heading>;
}


const GOOD_PARAMETERS_TITLE = 'Какие параметры настроены для хорошей анимации';

function DemoComparison({ comparison, animation }: { comparison: NonNullable<Lesson['comparison']>; animation: Variants }) {
  const variants = [
    { label: 'Хороший', text: comparison.good.text },
    { label: 'Перебор', text: comparison.bad.text },
    { label: 'Без анимации', text: comparison.instant ?? 'Итоговое состояние появляется сразу. Можно сравнить, помогает ли движение заметить изменение.' },
  ];
  return (
    <motion.section variants={animation} className="demo-comparison lesson-variants" aria-labelledby="demo-comparison-heading">
      <SectionHeading id="demo-comparison-heading" title="Чем отличаются варианты" />
      <dl className="demo-comparison-variants">
        {variants.map(({ label, text }, index) => (
          <Card className="lesson-variant-card" key={label}>
            <dt>{label}</dt>
            <dd className={index === 1 ? 'comparison-reason' : undefined}>{text}</dd>
          </Card>
        ))}
      </dl>
    </motion.section>
  );
}

interface LessonViewProps {
  lesson: Lesson;
  /** Открыть другой урок (меню программы, переходы между уроками) */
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
  const story = LESSON_STORIES[lesson.id];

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
          <Button variant="ghost" onClick={onBack} className="lesson-back">
            <span aria-hidden="true">←</span> Программа
          </Button>
          <StatusBadge status={status} />
        </div>
        <div className="lesson-breadcrumb">
          <Text type="supporting">{topic.title}</Text>
          <span aria-hidden="true">/</span>
          <Text type="supporting">Урок {lesson.index} из 5</Text>
        </div>
        <Heading level={1} className="lesson-title" ref={headingRef} tabIndex={-1}>{lesson.title}</Heading>
        <p className="lesson-goal">{lesson.goal}</p>
      </motion.header>

      {/* Демонстрация */}
      <motion.section variants={item} className="editorial-demonstration" data-demo-id={lesson.demoId} aria-labelledby="demo-heading">
        <Card className="lesson-demo-panel">
          <header className="lesson-demo-header">
            <SectionHeading id="demo-heading" title="Демонстрация" />
            {Demo && <p className="demo-instructions">{lesson.demoGuide}</p>}
          </header>
          {Demo ? (
            <DemoBoundary>
              <Suspense fallback={<p className="demo-load" role="status">Загружаем демонстрацию…</p>}>
                <Demo />
              </Suspense>
            </DemoBoundary>
          ) : <p className="muted">Демонстрация временно недоступна.</p>}
        </Card>
      </motion.section>

      {Demo && lesson.comparison && lesson.topicId !== 'curves' && (
        <DemoComparison comparison={lesson.comparison} animation={item} />
      )}

      {/* Сначала смысл движения и сравнение, затем цифры и настройка. */}
      <motion.section variants={item} className="editorial-explanation" aria-labelledby="explanation-heading">
        <SectionHeading id="explanation-heading" title="Разбор движения" />
        <Card className="explain-block-wrap lesson-story">
          <ExplainBlock title="Что происходит" paragraphs={[story.what]} />
          <div className="explain-divider" />
          <ExplainBlock title="Зачем это нужно" paragraphs={[story.purpose]} />
          <div className="explain-divider" />
          <ExplainBlock title="Почему это работает" paragraphs={[story.why]} />
          <div className="explain-divider" />
          <div className="explain-block">
            <Heading level={3}>Где применить</Heading>
            <p>{story.where}</p>
            <p><b>На что обратить внимание. </b>{lesson.useCase.avoid}</p>
          </div>
        </Card>

      </motion.section>

      <motion.section variants={item} className="spec-strip-wrap" aria-labelledby="good-parameters-heading">
        <SectionHeading id="good-parameters-heading" title={GOOD_PARAMETERS_TITLE} />
        <div className="spec-strip">
          {lesson.specs.map((s, i) => (
            <Card key={i} className="spec-chip">
              <span className="micro muted">{s.label}</span>
              <b className="small">{s.value}</b>
              {s.note && <span className="micro muted">{s.note}</span>}
            </Card>
          ))}
        </div>
        <details className="lesson-technical">
          <summary>Технические детали</summary>
          <div className="explain-block">
            {[...lesson.whatHappens, ...lesson.whyItWorks].map((paragraph, i) => <p key={i}>{paragraph}</p>)}
          </div>
        </details>
      </motion.section>

      {/* Домашнее задание в Figma */}
      <motion.section variants={item} className="task-panel" aria-label="Домашнее задание в Figma">
        <SectionHeading title="Домашнее задание" />
        <Card className="task-sheet">
          <div className="task-head">
            <Badge tone="figma">Figma {lesson.task.tool === 'motion' ? 'Motion' : 'Prototype'}</Badge>
            {taskProgress?.done && (
              <>
                <Badge tone="success">Задание выполнено</Badge>
                <Button variant="secondary" size="sm" onClick={() => setTaskDone(lesson.id, false)}>
                  Снять отметку
                </Button>
              </>
            )}
          </div>
          <div className="task-body">
            <div>
              <Heading level={3} className="spec-title">Что сделать</Heading>
              <p className="task-goal">{lesson.task.goal}</p>
            </div>
            {lesson.task.toolNote && <p className="task-toolnote small muted">{lesson.task.toolNote}</p>}

            <Card variant="muted" className="task-interface-note project-bridge">
              <div className="project-bridge-head">
                <Heading level={4}>Сквозное задание</Heading>
                <span className="small muted">Шаг {lesson.globalNumber} из 30</span>
              </div>
              <p className="small">{assignmentIntro(lesson.globalNumber)}</p>
              <dl className="project-bridge-states">
                <div>
                  <dt>Что уже должно быть</dt>
                  <dd>{lesson.task.prerequisite}</dd>
                </div>
                <div>
                  <dt>Что получится</dt>
                  <dd>{lesson.task.artifact}</dd>
                </div>
              </dl>
              {prev && (
                <button type="button" className="project-bridge-link" onClick={() => onOpenLesson(prev.id)}>
                  Вернуться к шагу {prev.globalNumber}
                </button>
              )}
            </Card>

            <div>
              <Heading level={3} className="spec-title">Условия и ограничения</Heading>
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
              <Heading level={3} className="spec-title">План работы</Heading>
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
              <Button variant="secondary" size="sm" onClick={() => setHintOpen((v) => !v)} aria-expanded={hintOpen} aria-controls="task-hint">
                {hintOpen ? 'Скрыть подсказку' : 'Показать подсказку'}
              </Button>
              <Reveal open={hintOpen}>
                <Card variant="muted" className="note-card">
                  <b>Подсказка</b>
                  <p>{lesson.task.hint}</p>
                </Card>
              </Reveal>
            </div>

            {/* Черновик запроса для Figma Agents */}
            <Card className="agent-card" variant="muted">
              <div className="agent-head">
                <div className="stack gap-2">
                  <Heading level={3}>Пример запроса для Figma Agents</Heading>
                  <span className="small muted">
                    Если агент доступен в вашем файле, используйте запрос как черновик. Проверьте состояния, триггеры и переходы в Present.
                  </span>
                </div>
              </div>
              <p className="agent-note micro">
                {prev
                  ? 'Проверьте прежние переходы после правок.'
                  : 'Для макета используйте только вымышленные данные.'}
              </p>
              <details key={lesson.id} className="agent-details">
                <summary>Показать текст запроса</summary>
                <Card className="agent-request-card">
                  <div className="agent-request-actions">
                    <Button variant="secondary" size="sm" onClick={copyAgentsPrompt}>
                      {copied ? 'Скопировано ✓' : 'Копировать запрос'}
                    </Button>
                    <span className="lesson-inline-status" role="status">{copied && 'Запрос скопирован'}</span>
                  </div>
                  <pre className="agent-prompt">{lesson.task.agentsPrompt}</pre>
                </Card>
              </details>
            </Card>

            <div>
              <Heading level={3} className="spec-title">Критерии самопроверки</Heading>
              <ul className="stack gap-2 small task-list">
                {lesson.task.criteria.map((c, i) => (
                  <li key={i}>
                    <span className="task-diamond" aria-hidden="true">◆</span>
                    <span>{c}</span>
                  </li>
                ))}
              </ul>
            </div>

            {!next && <p className="task-share-note">{FINAL_ASSIGNMENT_NOTE}</p>}
            <div className="task-complete-row">
              {taskProgress?.done ? (
                <Badge tone="success">Задание отмечено выполненным</Badge>
              ) : (
                <Button onClick={() => setTaskDone(lesson.id, true)}>
                  Отметить задание выполненным
                </Button>
              )}
            </div>
          </div>
        </Card>
      </motion.section>

      {/* Завершение урока */}
      <motion.section variants={item} className="complete-card" aria-label="Завершение урока">
        <div className="complete-text">
          {status === 'completed' ? (
            <>
              <Heading level={2}>Урок изучен</Heading>
              <p className="small muted">Можно перечитать материал или отменить отметку.</p>
            </>
          ) : (
            <>
              <Heading level={2}>Урок изучен?</Heading>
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
          <span className="lesson-nav-spacer" aria-hidden="true" />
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
