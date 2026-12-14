/* ============================================================
   Motion Lab — студия: единственная страница приложения.

   Каркас: фиксированная шапка (логотип, прогресс, никнейм) и
   два вида в одном окне — «Программа» и «Урок». У открытого
   урока справа живёт меню программы, которое заполняется по
   мере выполнения уроков. На мобильном меню превращается в
   выдвижную шторку.
   ============================================================ */

import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useAuth } from '../auth/AuthContext';
import { ALL_LESSONS, getLesson } from '../data/course';
import { useProgress } from '../progress/ProgressContext';
import { Button, Field, Modal } from '../components/ui/Kit';
import { useToast } from '../components/ui/Toast';
import { BrandLockup } from './Brand';
import { COURSE_URL, GAMES_URL, useAppHash, useGamesRoute } from '../games/winterRoutes';
import { CourseView } from './CourseView';
import { LessonView } from './LessonView';
import { OutlineMenu } from './OutlineMenu';
import '../styles/awwwards.css';
import {
  hoverPress,
  springSoft,
  viewVariants,
  viewVariantsReduced,
} from '../motion/presets';

const WinterGames = lazy(() => import('../games/WinterGames').then(module => ({ default: module.WinterGames })));

function initialsOf(name: string): string {
  return (
    name
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('') || '?'
  );
}

/* Витрины веб-анимации: куда смотреть, чтобы набирать глаз на движение */
const SHOWCASE_LINKS = [
  {
    name: 'Awwwards',
    url: 'https://www.awwwards.com',
    note: 'Главная витрина мира: сайт дня, недели и месяца с живыми кейсами',
  },
  {
    name: 'Godly',
    url: 'https://godly.website',
    note: 'Коллекция поразительной веб-анимации и необычных решений',
  },
  {
    name: 'Minimal Gallery',
    url: 'https://minimal.gallery',
    note: 'Минимализм и точная микродинамика — движение ровно в меру',
  },
  {
    name: 'Land-book',
    url: 'https://land-book.com',
    note: 'Галерея лендингов: удобно изучать секции, переходы и появления',
  },
  {
    name: 'The FWA',
    url: 'https://thefwa.com',
    note: 'Одна из старейших витрин цифровых кейсов и экспериментов',
  },
  {
    name: 'Codrops',
    url: 'https://tympanus.net/codrops',
    note: 'Разборы интерактивных эффектов с живыми демо и кодом',
  },
];

export function Studio() {
  const { user, signOut, rename } = useAuth();
  const { progress } = useProgress();
  const { toast,clear } = useToast();
  const reduceMotion = useReducedMotion();

  const hash = useAppHash();
  const openLessonId = /^#\/lesson\/([a-z0-9-]+)\/?$/.exec(hash)?.[1];
  const courseHref = (id: string) => '#/lesson/' + id;
  const [menuOpen, setMenuOpen] = useState(false); // выпадающее меню пользователя
  const [renameOpen, setRenameOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false); // мобильная шторка с программой
  const [nickname, setNickname] = useState('');
  const [nicknameError, setNicknameError] = useState<string | null>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const drawerRef = useRef<HTMLDialogElement>(null);
  const drawerTriggerRef = useRef<HTMLButtonElement>(null);
  const gamesLinkRef = useRef<HTMLAnchorElement>(null);
  const wasInGames = useRef(false);
  const pendingCourseFocus = useRef(false);
  const gamesRoute = useGamesRoute();
  const inGames = gamesRoute !== null;
  useLayoutEffect(() => {
    if (inGames) {
      clear();
      setMenuOpen(false);
      setDrawerOpen(false);
      setRenameOpen(false);
    } else if (wasInGames.current) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      gamesLinkRef.current?.focus({ preventScroll: true });
    }
    wasInGames.current = inGames;
  }, [inGames,clear]);

  const lesson = openLessonId ? getLesson(openLessonId) : undefined;
  useEffect(()=>{if(!inGames)document.title=lesson?lesson.title+' · PAIT Lab':'PAIT Lab — анимация в интерфейсах';},[inGames,lesson]);
  useLayoutEffect(() => {
    if (!inGames) {
      setDrawerOpen(false);
      window.scrollTo({ top: 0, left: 0, behavior:'instant' });
      if (!lesson && hash.startsWith('#/lesson/')) {
        history.replaceState(null,'',COURSE_URL);
        window.dispatchEvent(new Event('hashchange'));
      }
    }
  }, [hash, inGames, lesson]);
  const doneTotal = ALL_LESSONS.filter((l) => progress.completedLessons[l.id]).length;
  const view = reduceMotion ? viewVariantsReduced : viewVariants;

  const openLesson = (id: string) => {
    if (window.location.hash !== courseHref(id)) window.location.hash = courseHref(id);
    setDrawerOpen(false);
    window.scrollTo({ top: 0 });
  };

  const backToCourse = () => {
    if (lesson) pendingCourseFocus.current = true;
    if (window.location.hash) window.location.hash = COURSE_URL;
    setDrawerOpen(false);
    window.scrollTo({ top: 0 });
  };

  const focusReturnedCourse = () => {
    if (!pendingCourseFocus.current) return;
    document.getElementById('course-title')?.focus({ preventScroll: true });
    pendingCourseFocus.current = false;
  };

  // Клавиатурная навигация и возврат фокуса меню профиля.
  useEffect(() => {
    if (!menuOpen) return;
    const trigger = userMenuRef.current?.querySelector<HTMLButtonElement>('.user-chip');
    const items = Array.from(userMenuRef.current?.querySelectorAll<HTMLButtonElement>('[role=menuitem]') ?? []);
    items[0]?.focus({ preventScroll:true });
    const onDown = (e: MouseEvent) => {
      if (!userMenuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        trigger?.focus();
      } else if (['ArrowDown','ArrowUp','Home','End'].includes(e.key) && items.length) {
        e.preventDefault();
        const current = items.indexOf(document.activeElement as HTMLButtonElement);
        const index = e.key==='Home'?0:e.key==='End'?items.length-1:
          (current + (e.key==='ArrowDown'?1:-1) + items.length) % items.length;
        items[index]?.focus();
      } else if (e.key==='Tab') {
        setMenuOpen(false);
        trigger?.focus();
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  // Native modal focus handling keeps the rest of the page out of Tab order.
  useLayoutEffect(() => {
    if (!drawerOpen) return;
    const dialog = drawerRef.current;
    const trigger = drawerTriggerRef.current;
    if (!dialog) return;
    const prevOverflow = document.body.style.overflowY;
    document.body.style.overflowY = 'hidden';
    dialog.showModal();
    dialog.querySelector<HTMLButtonElement>('.outline-close')?.focus({ preventScroll: true });
    const desktop = window.matchMedia('(min-width: 1025px)');
    const onResize = () => { if (desktop.matches) setDrawerOpen(false); };
    desktop.addEventListener('change', onResize);
    return () => {
      desktop.removeEventListener('change', onResize);
      if (dialog.open) dialog.close();
      document.body.style.overflowY = prevOverflow;
      trigger?.focus({ preventScroll: true });
    };
  }, [drawerOpen]);

  // При смене никнейма шторку и меню закрываем
  useEffect(() => {
    if (!renameOpen) return;
    setNickname(user?.name ?? '');
    setNicknameError(null);
  }, [renameOpen, user?.name]);

  const submitRename = () => {
    try {
      rename(nickname);
      setRenameOpen(false);
      toast('Открыт профиль: ' + nickname.trim(), 'success');
    } catch (err) {
      setNicknameError(err instanceof Error ? err.message : 'Не удалось сохранить');
    }
  };

  if (gamesRoute) {
    return <main className="game-host" id="main-content">
      <Suspense fallback={<p className="editorial-game-loading" role="status">Загружаем новогодний мир…</p>}>
        <WinterGames route={gamesRoute} />
      </Suspense>
    </main>;
  }

  return (
    <div className="studio editorial-site">
      {/* Фиксированная шапка */}
      <header className="topbar">
        <div className="topbar-inner">
          <button type="button" className="topbar-logo" onClick={backToCourse} aria-label="PAIT Lab — к странице уроков">
            <BrandLockup />
          </button>

          <div className="topbar-side">
            <span className="topbar-progress" title="Прогресс курса">
              <span className="topbar-progress-num">
                <b>{String(doneTotal).padStart(2, '0')}</b>/{ALL_LESSONS.length}
              </span>
              <span className="topbar-track" aria-hidden="true">
                <motion.span
                  className="topbar-fill"
                  initial={false}
                  animate={{ width: `${(doneTotal / ALL_LESSONS.length) * 100}%` }}
                  transition={springSoft}
                />
              </span>
            </span>

            {/* Зимние игры — новогодняя кнопка рядом с профилем */}
            <a ref={gamesLinkRef} className="winter-button" href={GAMES_URL}
              aria-label="Зимние игры">

              <svg
                className="winter-button-flake"
                viewBox="0 0 24 24"
                width="16"
                height="16"
                aria-hidden="true"
              >
                <g stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none">
                  <path d="M12 2v20M4.2 6.5l15.6 11M19.8 6.5l-15.6 11" />
                  <path d="M12 5.5l2.5-2M12 5.5L9.5 3.5M12 18.5l2.5 2M12 18.5l-2.5 2" />
                </g>
              </svg>
              <span>Зимние игры</span>
            </a>

            <div className="user-zone" ref={userMenuRef}>
              <motion.button
                type="button"
                className="user-chip"
                id="course-profile-trigger"
                onClick={() => setMenuOpen((v) => !v)}
                aria-label={user?.name ? 'Профиль: ' + user.name : 'Профиль'}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                onKeyDown={e=>{if(e.key==='ArrowDown'){e.preventDefault();setMenuOpen(true);}}}
                whileTap={reduceMotion ? undefined : hoverPress}
                transition={springSoft}
              >
                <span className="avatar" aria-hidden="true">{initialsOf(user?.name ?? '')}</span>
                <span className="user-chip-name">{user?.name}</span>
                <span className={`user-chip-caret${menuOpen ? ' is-open' : ''}`} aria-hidden="true">▾</span>
              </motion.button>

              <AnimatePresence>
                {menuOpen && (
                  <motion.div
                    className="user-menu"
                    role="menu"
                    aria-labelledby="course-profile-trigger"
                    initial={{ opacity: 0, y: -6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -4, scale: 0.98 }}
                    transition={springSoft}
                  >
                    <p className="user-menu-name micro muted" aria-hidden="true">{user?.name}</p>
                    <button
                      type="button"
                      role="menuitem"
                      tabIndex={-1}
                      className="user-menu-item"
                      onClick={() => {
                        setMenuOpen(false);
                        setRenameOpen(true);
                      }}
                    >
                      Сменить профиль
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      tabIndex={-1}
                      className="user-menu-item is-danger"
                      onClick={() => {
                        setMenuOpen(false);
                        signOut();
                        toast('Вы вышли — сессия забыта, прогресс остался', 'info');
                      }}
                    >
                      Выйти
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
        {lesson && (
          <div className="mobile-course-bar">
            <button
              ref={drawerTriggerRef}
              type="button"
              className="drawer-fab"
              aria-haspopup="dialog"
              aria-expanded={drawerOpen}
              aria-controls={drawerOpen ? 'mobile-course-dialog' : undefined}
              onClick={() => setDrawerOpen(true)}
            >
              <span aria-hidden="true">☰</span> Содержание курса
            </button>
          </div>
        )}
      </header>

      {/* Основное содержимое: программа или урок */}
      <main className="studio-main" id="main-content">
        <AnimatePresence mode="wait" initial={false}>
          {lesson ? (
            <motion.div key="lesson" className="lesson-grid" variants={view} initial="hidden" animate="visible" exit="exit">
              {/* ЛЕВОЕ меню программы: колонка слева, контент — справа */}
              <div className="lesson-aside lesson-aside-desktop">
                <OutlineMenu activeId={lesson.id} onOpen={openLesson} />
              </div>

              <LessonView key={lesson.id} lesson={lesson} onOpenLesson={openLesson} onBack={backToCourse} />
            </motion.div>
          ) : (
            <motion.div key="course" variants={view} initial="hidden" animate="visible" exit="exit" onAnimationComplete={focusReturnedCourse}>
              <CourseView onOpenLesson={openLesson} />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {lesson && drawerOpen && (
        <dialog
          ref={drawerRef}
          id="mobile-course-dialog"
          className="lesson-aside drawer-dialog is-open"
          aria-label="Содержание курса"
          onCancel={(event) => {
            event.preventDefault();
            setDrawerOpen(false);
          }}
          onClick={(event) => {
            if (event.target !== event.currentTarget) return;
            const rect = event.currentTarget.getBoundingClientRect();
            if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) {
              setDrawerOpen(false);
            }
          }}
        >
          <OutlineMenu activeId={lesson.id} onOpen={openLesson} onClose={() => setDrawerOpen(false)} />
        </dialog>
      )}

      <footer className="footer" id="inspiration">
        <div className="footer-showcase">
          <div className="footer-showcase-head">
            <div><p className="editorial-kicker">02 / Источники</p><h2 className="footer-showcase-title">Где искать вдохновение</h2></div>
            <span className="footer-showcase-note">
              Откроются в новой вкладке — смотрите, как движутся живые сайты
            </span>
          </div>
          <ul className="footer-links">
            {SHOWCASE_LINKS.map((s) => (
              <li key={s.url}>
                <a className="footer-link" href={s.url} target="_blank" rel="noopener noreferrer">
                  <span className="footer-link-name">
                    {s.name}
                    <svg
                      className="footer-link-arrow"
                      width="10"
                      height="10"
                      viewBox="0 0 10 10"
                      aria-hidden="true"
                    >
                      <path
                        d="M1.5 8.5L8.5 1.5M8.5 1.5H3M8.5 1.5V7"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        fill="none"
                      />
                    </svg>
                  </span>
                  <span className="footer-link-note">{s.note}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
        <div className="footer-inner">
          <span>PAIT Lab — интерактивная платформа по анимации в интерфейсах</span>
          <span>6 тем · 30 уроков · прогресс хранится в вашем браузере</span>
        </div>
      </footer>

      {/* Смена никнейма */}
      <Modal open={renameOpen} onClose={() => setRenameOpen(false)} title="Сменить профиль">
        <form onSubmit={event=>{event.preventDefault();submitRename();}}>
        <Field
          label="Никнейм профиля"
          value={nickname}
          error={nicknameError}
          hint="У каждого ника свой прогресс в этом браузере. Чтобы вернуться к прежнему прогрессу, введите прежний ник."
          maxLength={24}
          autoFocus
          onChange={(e) => {
            setNickname(e.target.value);
            if (nicknameError) setNicknameError(null);
          }}
        />
        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          <Button variant="ghost" onClick={() => setRenameOpen(false)}>Отмена</Button>
          <Button type="submit">Открыть профиль</Button>
        </div>
        </form>
      </Modal>
    </div>
  );
}
