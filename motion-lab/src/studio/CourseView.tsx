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
import { CourseArt, CourseFacts, TopicArtwork } from './CourseArt';
interface CourseViewProps {
  onOpenLesson: (id: string) => void;
  onCoverReady: () => void;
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

export function CourseView({ onOpenLesson, onCoverReady }: CourseViewProps) {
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
          <div className="hero-intro">
            <CourseFacts />
            <Heading level={1} type="display-1" weight="semibold" className="hero-title" id="course-title" tabIndex={-1}>
              Движение в интерфейсах
            </Heading>
            <Text as="p" type="large" weight="normal" color="secondary" className="hero-lead">
              Соберите в Figma один интерактивный прототип: от появления формы входа до переходов между разделами приложения.
            </Text>
          </div>
          <div className="hero-action">
            <Text as="p" color="secondary" type="supporting">30 связанных заданий в Figma</Text>
            {continueLesson && (
              <Button size="lg" className="course-primary" onClick={() => onOpenLesson(continueLesson.id)}>
                {cta}
              </Button>
            )}
          </div>
        </div>
        <CourseArt onReady={onCoverReady} />
      </Card>

      <section className="program" id="program" tabIndex={-1} aria-labelledby="program-title">
        <div className="program-head">
          <div className="program-heading-copy">
            <Heading level={2} id="program-title">Программа курса</Heading>
            <Text as="p" color="secondary">С каждым уроком добавляйте новый шаг к своему прототипу.</Text>
          </div>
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
