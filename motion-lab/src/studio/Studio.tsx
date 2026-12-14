/* ============================================================
   Motion Lab — студия: единственная страница приложения.

   Каркас: фиксированная шапка (логотип, прогресс, никнейм) и
   два вида в одном окне — «Программа» и «Урок». У открытого
   урока слева находится меню программы, которое заполняется по
   мере выполнения уроков. На мобильном меню превращается в
   выдвижную шторку.
   ============================================================ */

import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Avatar } from '@astryxdesign/core/Avatar';
import { Button as AstryxButton } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { DropdownMenu, DropdownMenuGroup, DropdownMenuItem } from '@astryxdesign/core/DropdownMenu';
import { Icon } from '@astryxdesign/core/Icon';
import { Heading, Text } from '@astryxdesign/core/Text';
import { useAuth } from '../auth/AuthContext';
import { ALL_LESSONS, getLesson } from '../data/course';
import { FIGMA_RESOURCES, type ResourceLink } from '../data/figmaResources';
import { useProgress } from '../progress/ProgressContext';
import { Button, Field, Modal } from '../components/ui/Kit';
import { useToast } from '../components/ui/Toast';
import { BrandLockup } from './Brand';
import { COURSE_URL, GAMES_URL, useAppHash, useGamesRoute } from '../games/winterRoutes';
import { CourseView } from './CourseView';
import { LessonView } from './LessonView';
import { OutlineMenu } from './OutlineMenu';
import '../styles/editorial-home.css';
import {
  viewVariants,
  viewVariantsReduced,
} from '../motion/presets';

const WinterGames = lazy(() => import('../games/WinterGames').then(module => ({ default: module.WinterGames })));

/* Витрины веб-анимации: куда смотреть, чтобы набирать глаз на движение */
const SHOWCASE_LINKS = [
  {
    name: 'Awwwards',
    url: 'https://www.awwwards.com',
    note: 'Сайты с наградами и разборы интерактивных проектов.',
  },
  {
    name: 'Godly',
    url: 'https://godly.website',
    note: 'Коллекция сайтов с необычной навигацией и анимацией.',
  },
  {
    name: 'Minimal Gallery',
    url: 'https://minimal.gallery',
    note: 'Минималистичные интерфейсы с деликатной анимацией.',
  },
  {
    name: 'Land-book',
    url: 'https://land-book.com',
    note: 'Лендинги, на которых можно изучать переходы между секциями.',
  },
  {
    name: 'The FWA',
    url: 'https://thefwa.com',
    note: 'Эксперименты с графикой и интерактивными форматами.',
  },
  {
    name: 'Codrops',
    url: 'https://tympanus.net/codrops',
    note: 'Интерактивные эффекты с примерами и исходным кодом.',
  },
];

function ResourceCards({ links }: { links: ResourceLink[] }) {
  return (
    <ul className="footer-links">
      {links.map(({ name, url, note }) => (
        <li key={url}>
          <a className="footer-link" href={url} target="_blank" rel="noopener noreferrer">
            <Card className="footer-link-body" padding={4}>
              <div className="footer-link-head">
                <Text className="footer-link-name" weight="semibold">{name}</Text>
                <Icon icon="externalLink" size="sm" color="secondary" aria-hidden="true" />
              </div>
              <Text as="p" className="footer-link-note" color="secondary">{note}</Text>
            </Card>
          </a>
        </li>
      ))}
    </ul>
  );
}

export function Studio() {
  const { user, signOut, rename } = useAuth();
  const { progress } = useProgress();
  const { toast,clear } = useToast();
  const reduceMotion = useReducedMotion();

  const hash = useAppHash();
  const openLessonId = /^#\/lesson\/([a-z0-9-]+)\/?$/.exec(hash)?.[1];
  const courseHref = (id: string) => '#/lesson/' + id;
  const [renameOpen, setRenameOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false); // мобильная шторка с программой
  const [nickname, setNickname] = useState('');
  const [nicknameError, setNicknameError] = useState<string | null>(null);
  const drawerRef = useRef<HTMLDialogElement>(null);
  const drawerTriggerRef = useRef<HTMLButtonElement>(null);
  // Astryx Button forwards its ref to the anchor when href is present.
  const gamesLinkRef = useRef<HTMLButtonElement>(null);
  const wasInGames = useRef(false);
  const pendingCourseFocus = useRef(false);
  const gamesRoute = useGamesRoute();
  const inGames = gamesRoute !== null;
  useLayoutEffect(() => {
    if (inGames) {
      clear();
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

  // При открытии формы начинаем с активного профиля.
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
      <Suspense fallback={<p className="game-loading" role="status">Загружаем новогодний мир…</p>}>
        <WinterGames route={gamesRoute} />
      </Suspense>
    </main>;
  }

  return (
    <div className="studio editorial-site">
      {/* Фиксированная шапка */}
      <header className="topbar">
        <div className="shell-rail topbar-inner">
          <button type="button" className="topbar-logo" onClick={backToCourse} aria-label="PAIT Lab — к странице уроков">
            <BrandLockup />
          </button>

          <div className="topbar-side">
            <Text className="topbar-progress" type="supporting" hasTabularNumbers>
              <span className="topbar-progress-label">Пройдено </span>
              {doneTotal} из {ALL_LESSONS.length}
              <span className="visually-hidden"> уроков</span>
            </Text>
            <AstryxButton ref={gamesLinkRef} className="winter-button pait-button" href={GAMES_URL}
              variant="secondary" size="lg" label="Праздничная карта">
              <span className="winter-content">
                <svg className="winter-button-flake" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                  <g stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none">
                    <path d="M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17" />
                    <path d="m9 4 3 2 3-2M9 20l3-2 3 2M4 10l3-1.5V5m13 5-3-1.5V5M4 14l3 1.5V19m13-5-3 1.5V19" />
                  </g>
                </svg>
                <span className="winter-label">Праздничная карта</span>
              </span>
            </AstryxButton>
            <DropdownMenu
              alignment="end"
              menuWidth={232}
              renderTrigger={trigger => (
                <button type="button" className="user-chip" aria-label={`Профиль: ${user?.name}`} {...trigger}>
                  <Avatar name={user?.name} size={28} tooltip={false} aria-hidden="true" />
                  <Text className="user-chip-name" weight="medium" maxLines={1} hasTruncateTooltip={false}>
                    {user?.name}
                  </Text>
                  <Icon icon="chevronDown" size="sm" className="user-chip-caret" aria-hidden="true" />
                </button>
              )}
            >
              <DropdownMenuGroup title={<Text display="block" type="supporting" className="user-menu-name">{user?.name}</Text>}>
                <DropdownMenuItem className="user-menu-item" label="Сменить профиль" onClick={() => setRenameOpen(true)} />
                <DropdownMenuItem className="user-menu-item" label="Выйти" onClick={() => {
                  signOut();
                  toast('Вы вышли. Прогресс сохранён в этом браузере.', 'info');
                }} />
              </DropdownMenuGroup>
            </DropdownMenu>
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
              <Icon icon="menu" size="sm" color="inherit" aria-hidden="true" /> Содержание курса
            </button>
          </div>
        )}
      </header>

      {/* Основное содержимое: программа или урок */}
      <main className="shell-rail studio-main" id="main-content">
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
        <div className="shell-rail footer-showcase">
          <div className="footer-showcase-head">
            <Heading level={2} className="footer-showcase-title">Полезные ссылки</Heading>
            <Text color="secondary" className="footer-showcase-note">Ссылки откроются в новой вкладке.</Text>
          </div>
          {FIGMA_RESOURCES.map(({ title, links }) => (
            <section key={title} className="footer-resource-group" aria-label={title}>
              <Heading level={3}>{title}</Heading>
              <ResourceCards links={links} />
            </section>
          ))}
          <section className="footer-resource-group" aria-label="Где искать вдохновение">
            <Heading level={3}>Где искать вдохновение</Heading>
            <ResourceCards links={SHOWCASE_LINKS} />
          </section>
          <div className="footer-inner">
            <Text type="supporting">PAIT Lab · Анимация в интерфейсах</Text>
            <Text type="supporting">Прогресс сохраняется в этом браузере.</Text>
          </div>
        </div>
      </footer>

      {/* Переключение локального профиля */}
      <Modal open={renameOpen} onClose={() => setRenameOpen(false)} title="Сменить профиль">
        <form onSubmit={event => { event.preventDefault(); submitRename(); }}>
          <Field
            label="Никнейм профиля"
            value={nickname}
            error={nicknameError}
            hint="Введите прежний никнейм, чтобы вернуться к своему прогрессу, или новый, чтобы начать с нуля."
            maxLength={24}
            autoFocus
            onChange={(e) => {
              setNickname(e.target.value);
              if (nicknameError) setNicknameError(null);
            }}
          />
          <div className="profile-actions">
            <Button variant="ghost" onClick={() => setRenameOpen(false)}>Отмена</Button>
            <Button type="submit">Открыть профиль</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
