/* ============================================================
   Motion Lab — страница уроков (единственная страница курса).
   Приветствие + прогресс + вся программа: 6 тем × 5 уроков.
   Клик по уроку открывает его рядом с меню программы.
   ============================================================ */

import { Badge } from '@astryxdesign/core/Badge';
import { Card } from '@astryxdesign/core/Card';
import { Icon } from '@astryxdesign/core/Icon';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Heading, Text } from '@astryxdesign/core/Text';
import type { Lesson } from '../types/course';
import { ALL_LESSONS, lessonsByTopic } from '../data/course';
import { TOPICS } from '../data/topics';
import { useProgress } from '../progress/ProgressContext';
import { nextLessonToContinue } from '../progress/adapters/localProgress';
import { Button } from '../components/ui/Kit';
import { CourseArt, CourseFacts } from './CourseArt';
interface CourseViewProps {
  onOpenLesson: (id: string) => void;
}


function LessonRow({ lesson, onOpen }: { lesson: Lesson; onOpen: (id: string) => void }) {
  const { progress } = useProgress();
  const isDone = !!progress.completedLessons[lesson.id];
  const visited = progress.lastLessonId === lesson.id || !!progress.tasks[lesson.id]?.done;
  const status = isDone ? 'Урок завершён' : visited ? 'Урок начат' : 'Урок не начат';

  return (
    <li>
      <button
        type="button"
        className={`lesson-row${isDone ? ' is-done' : ''}`}
        onClick={() => onOpen(lesson.id)}
      >
        <Text className="lesson-row-num" type="supporting" hasTabularNumbers aria-hidden="true">
          {String(lesson.globalNumber).padStart(2, '0')}
        </Text>
        <Text className="lesson-row-title" weight="medium">{lesson.title}</Text>
        <span className="visually-hidden">{status}</span>
        <Icon
          icon={isDone ? 'success' : visited ? 'clock' : 'chevronRight'}
          size="sm"
          color={isDone ? 'success' : 'secondary'}
          aria-hidden="true"
        />
      </button>
    </li>
  );
}

function TopicArtwork({ type }: { type: string }) {
  const shape = type === 'basics' ? <>
    <path d="M37 139H263M66 31v117m168-117v117" className="topic-guide" />
    <circle cx="78" cy="111" r="31" opacity=".22" /><circle cx="135" cy="78" r="39" opacity=".42" /><circle cx="204" cy="101" r="46"/>
  </> : type === 'curves' ? <>
    <path d="M49 142H254M55 150V35M55 55H244M210 37v108" className="topic-guide"/>
    <path d="M58 139 C 134 139 106 54 223 54" fill="none" stroke="currentColor" strokeWidth="8" strokeLinecap="round" />
    <circle cx="58" cy="139" r="8" /><circle cx="223" cy="54" r="8"/><circle cx="141" cy="86" r="10" className="topic-accent"/>
  </> : type === 'buttons' ? <>
    <rect x="63" y="52" width="172" height="67" rx="33.5" opacity=".28" transform="translate(-12 14)"/>
    <rect x="64" y="53" width="174" height="68" rx="34"/>
    <path d="m140 88 8 8 16-17" stroke="var(--cover-bg)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
    <path d="m226 99 6 50 12-15 24-3Z" className="topic-accent"/>
  </> : type === 'icons' ? <>
    <path d="M39 54h56m-56 17h56m-56 17h56" stroke="currentColor" strokeWidth="6" strokeLinecap="round" opacity=".27"/>
    <path d="M125 54H185M126 88h59m-56-33 53 33" stroke="currentColor" strokeWidth="4" strokeDasharray="3 6" opacity=".55"/>
    <path d="M217 46q24-18 40 4 15 23-19 48l-21 17-22-17q-32-25-18-48 18-21 40-4Z" transform="translate(6 10)" />
    <path d="M95 123h110m-60-8v16" className="topic-guide" />
  </> : type === 'blocks' ? <>
    <rect x="65" y="43" width="132" height="77" rx="9" opacity=".27"/>
    <rect x="86" y="55" width="132" height="77" rx="9" opacity=".55"/>
    <rect x="108" y="70" width="132" height="77" rx="9"/>
    <path d="M130 94h86m-86 10h52" stroke="var(--cover-bg)" strokeWidth="3" strokeLinecap="round"/>
  </> : <>
    <path d="M49 63h197M49 127h197" className="topic-guide"/>
    <rect x="81" y="52" width="106" height="77" rx="9" opacity=".38"/>
    <rect x="125" y="65" width="104" height="77" rx="9"/>
    <path d="M150 91h53m-53 12h34" stroke="var(--cover-bg)" strokeWidth="3" strokeLinecap="round"/>
    <path d="m237 54 25 0-9-9m9 9-9 9" stroke="currentColor" fill="none" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
  </>;
  return (
    <div className={'topic-visual cover-' + type} aria-hidden="true">
      <svg viewBox="0 0 300 180" role="presentation" fill="currentColor">{shape}</svg>
    </div>
  );
}

export function CourseView({ onOpenLesson }: CourseViewProps) {
  const { progress } = useProgress();
  const doneTotal = ALL_LESSONS.filter((l) => progress.completedLessons[l.id]).length;
  const courseComplete = doneTotal === ALL_LESSONS.length;
  const continueLesson = nextLessonToContinue(ALL_LESSONS, progress);
  const cta = courseComplete ? 'Повторить курс' :
    !progress.lastLessonId && doneTotal === 0 ? 'Начать первый урок' : 'Продолжить обучение';
  const topics = TOPICS.map((topic, index) => {
    const lessons = lessonsByTopic(topic.id);
    return { topic, index, lessons, done: lessons.filter(l => progress.completedLessons[l.id]).length, total: lessons.length };
  });

  return (
    <div className="course">
      <Card className="hero" role="region" aria-label="Обзор курса" padding={0}>
        <div className="hero-copy">
          <CourseFacts />
          <Heading level={1} type="display-1" weight="semibold" className="hero-title" id="course-title" tabIndex={-1}>
            Движение в интерфейсах
          </Heading>
          <Text as="p" type="large" weight="normal" color="secondary" className="hero-lead">
            Изучайте анимацию на живых примерах, повторяйте её в Figma и переносите в свои проекты.
          </Text>
          {continueLesson && (
            <Button size="lg" className="course-primary" onClick={() => onOpenLesson(continueLesson.id)}>
              {cta}
            </Button>
          )}
        </div>
        <CourseArt />
      </Card>

      <section className="program" id="program" tabIndex={-1} aria-labelledby="program-title">
        <div className="program-head">
          <Heading level={2} id="program-title">Программа курса</Heading>
          <ProgressBar className="course-progress" label="Ваш прогресс" value={doneTotal} max={ALL_LESSONS.length}
            hasValueLabel formatValueLabel={(value, max) => `${value} из ${max}`} />
        </div>
        <div className="program-list">
          {topics.map(({ topic, index, lessons, done, total }) => (
            <Card key={topic.id} role="article" className="topic" aria-label={topic.title} padding={4}>
              <TopicArtwork type={topic.id} />
              <header className="topic-head">
                <div className="topic-meta">
                  <Text type="supporting">Тема {index + 1}</Text>
                  <Badge label={`${done} из ${total}`} variant={done === total ? 'success' : 'neutral'}
                    aria-label={`Завершено уроков: ${done} из ${total}`} />
                </div>
                <Heading level={3} className="topic-title">{topic.title}</Heading>
                <Text as="p" color="secondary" className="topic-desc">{topic.description}</Text>
              </header>
              <ol className="topic-lessons">
                {lessons.map(l => <LessonRow key={l.id} lesson={l} onOpen={onOpenLesson} />)}
              </ol>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
