/* ============================================================
   Motion Lab — страница уроков (единственная страница курса).
   Приветствие + прогресс + вся программа: 6 тем × 5 уроков.
   Клик по уроку открывает его рядом с меню программы.
   ============================================================ */

import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import type { Lesson } from '../types/course';
import { ALL_LESSONS, lessonsByTopic } from '../data/course';
import { TOPICS } from '../data/topics';
import { useProgress } from '../progress/ProgressContext';
import { nextLessonToContinue } from '../progress/adapters/localProgress';
import { useAuth } from '../auth/AuthContext';
import { Button } from '../components/ui/Kit';
import {
  fadeUp,
  hoverPress,
  springSoft,
} from '../motion/presets';

interface CourseViewProps {
  onOpenLesson: (id: string) => void;
}

/** Строка одного урока в программе */
function LessonRow({
  lesson,
  index,
  onOpen,
}: {
  lesson: Lesson;
  index: number;
  onOpen: (id: string) => void;
}) {
  const { progress } = useProgress();
  const reduced = useReducedMotion();
  const isDone = !!progress.completedLessons[lesson.id];
  const task = progress.tasks[lesson.id];
  const visited =
    progress.lastLessonId === lesson.id || !!task?.done;

  return (
    <motion.li variants={fadeUp}>
      <motion.button
        type="button"
        className={`lesson-row${isDone ? ' is-done' : ''}`}
        onClick={() => onOpen(lesson.id)}
        whileHover={reduced ? undefined : { x: 3 }}
        whileTap={reduced ? undefined : hoverPress}
        transition={springSoft}
      >
        <span className="lesson-row-num" aria-hidden="true">
          {String(lesson.globalNumber).padStart(2, '0')}
        </span>
        <span className="lesson-row-main">
          <span className="lesson-row-title">{lesson.title}</span>
          <span className="lesson-row-goal">{lesson.goal}</span>
        </span>
        <span
          className={`row-dot${isDone ? ' is-done' : visited ? ' is-visited' : ''}`}
          aria-label={isDone ? 'Урок завершён' : visited ? 'Урок начат' : 'Урок не начат'}
        >
          {isDone && (
            <motion.svg
              viewBox="0 0 12 12"
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 520, damping: 24, mass: 0.9 }}
              aria-hidden="true"
            >
              <path
                d="M2.6 6.3 L5 8.7 L9.4 3.6"
                fill="none"
                stroke="#fff"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </motion.svg>
          )}
        </span>
        <span className="lesson-row-meta micro muted">урок {index + 1}/5</span>
      </motion.button>
    </motion.li>
  );
}

const THEMES: Record<string, string> = {
  basics: 'Position', curves: 'Easing', buttons: 'Feedback',
  icons: 'Morph', blocks: 'Stagger', transitions: 'Continuity',
};

export function EditorialArt({ variant = 'course' }: { variant?: 'course' | 'gate' }) {
  return (
    <figure className={'editorial-art editorial-art--' + variant} aria-label="Абстрактный этюд о движении">
      <img src={import.meta.env.BASE_URL + 'editorial/kinetic-study.svg'} alt="" width="1600" height="850" fetchPriority="high" />
      <span className="editorial-art-cross" aria-hidden="true">+</span>
      <figcaption className="editorial-art-caption">
        <span>PAIT LAB / KINETIC STUDIES</span>
        <span>FRAME 01 — 06</span>
      </figcaption>
    </figure>
  );
}

function TopicArtwork({ type, number }: { type: string; number: number }) {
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
  return <div className={'topic-visual editorial-cover cover-' + type} aria-hidden="true">
    <span className="topic-art-kicker">{String(number).padStart(2,'0')} / MOTION PRINCIPLES</span>
    <svg viewBox="0 0 300 180" role="presentation" fill="currentColor">{shape}</svg>
    <span className="topic-art-word">{THEMES[type]}</span>
  </div>;
}

const folded = (value: string) => value.toLocaleLowerCase('ru').replace(/ё/g, 'е').trim();
export function CourseView({ onOpenLesson }: CourseViewProps) {
  const { user } = useAuth();
  const { progress } = useProgress();
  const reduce = useReducedMotion();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<string | null>(null);
  const doneTotal = ALL_LESSONS.filter((l) => progress.completedLessons[l.id]).length;
  const pct = Math.round((doneTotal / ALL_LESSONS.length) * 100);
  const continueLesson = nextLessonToContinue(ALL_LESSONS, progress);
  const words = folded(query).split(/\s+/).filter(Boolean);
  const topics = TOPICS.flatMap((topic, index) => {
    if (filter && topic.id !== filter) return [];
    const all = lessonsByTopic(topic.id);
    const lessons = all.filter(lesson => words.every(word =>
      folded([topic.title, topic.description, lesson.title, lesson.goal, lesson.index].join(' ')).includes(word)));
    return lessons.length ? [{ topic, index, lessons, done: all.filter(l => progress.completedLessons[l.id]).length, total: all.length }] : [];
  });
  const resultCount = topics.reduce((sum, item) => sum + item.lessons.length, 0);

  return (
    <div className="course">
      <section className="hero editorial-hero" aria-label="Обзор курса">
        <div className="editorial-hero-line">
          <span>Практикум для дизайнеров</span>
          <span>01 — 06 / 30 уроков</span>
        </div>
        <h1 className="hero-title">Движение<br />в интерфейсах.</h1>
        <div className="editorial-hero-intro">
          <p className="hero-lead">Изучайте анимацию на живых примерах, повторяйте её в Figma и переносите в свои проекты.</p>
          {continueLesson && <Button size="lg" className="editorial-primary" onClick={() => onOpenLesson(continueLesson.id)}>
            {doneTotal === 0 ? 'Начать первый урок' : 'Продолжить обучение'} <span aria-hidden="true">↗</span>
          </Button>}
        </div>
        <EditorialArt />
        <div className="editorial-hero-line editorial-art-line">
          <span>STUDY 01 <b>Кинетическая композиция</b></span>
          <span>Позиция · скорость · кривая</span>
        </div>
      </section>

      <section className="program" id="program" tabIndex={-1} aria-labelledby="program-title">
        <div className="program-head">
          <div>
            <p className="editorial-kicker">01 / Программа</p>
            <h2 id="program-title">Коллекция уроков</h2>
          </div>
          <div className="editorial-progress">
            <div className="editorial-progress-copy">
              <span>{user?.name ? 'Прогресс · ' + user.name : 'Ваш прогресс'}</span>
              <strong>{String(doneTotal).padStart(2,'0')}<span>/{ALL_LESSONS.length}</span></strong>
            </div>
            <progress aria-label="Общий прогресс курса" value={pct} max={100} />
          </div>
        </div>
        <div className="editorial-program-controls">
          <label className="editorial-search">
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 5 5"/></svg>
            <span className="visually-hidden">Поиск по урокам</span>
            <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Найти урок" />
          </label>
          <div className="editorial-filters" role="group" aria-label="Фильтр по темам">
            {[{ id: null, short: 'Все темы' }, ...TOPICS].map(topic => (
              <button key={topic.id ?? 'all'} type="button" aria-pressed={filter === topic.id}
                onClick={() => setFilter(topic.id)}>{topic.short}</button>
            ))}
          </div>
        </div>
        <p className="editorial-results" role="status">{resultCount > 0 ? 'Уроков в подборке: ' + resultCount : 'Ничего не найдено.'}</p>
        <div className="program-list editorial-topic-grid">
          {topics.map(({ topic, index, lessons, done, total }) => (
            <article key={topic.id} className="topic" aria-label={topic.title}>
              <TopicArtwork type={topic.id} number={index + 1} />
              <header className="topic-head">
                <div className="topic-info">
                  <p className="topic-eyebrow micro">Тема {String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')} уроков</p>
                  <h3 className="topic-title">{topic.title}</h3>
                  <p className="topic-desc small">{topic.description}</p>
                </div>
                <span className="editorial-topic-count" aria-label={`Завершено уроков: ${done} из ${total}`}>{done}/{total}</span>
              </header>
              <ol className="topic-lessons">
                {lessons.map(l => <LessonRow key={l.id} lesson={l} index={l.index - 1} onOpen={onOpenLesson} />)}
              </ol>
            </article>
          ))}
        </div>
        {resultCount === 0 && <Button variant="secondary" onClick={() => {setQuery(''); setFilter(null);}}>Сбросить фильтры</Button>}
      </section>
      {reduce && <span className="visually-hidden">Декоративное движение отключено.</span>}
    </div>
  );
}
