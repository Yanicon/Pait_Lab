/* ============================================================
   PAIT Lab: общий каркас курса, уроков и полезных ссылок.

   Каркас: фиксированная шапка (логотип, прогресс, никнейм) и
   учебные маршруты. У открытого
   урока слева находится меню программы, которое заполняется по
   мере выполнения уроков. На мобильном меню превращается в
   выдвижную шторку.
   ============================================================ */

import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Avatar } from '@astryxdesign/core/Avatar';
import { Button as AstryxButton } from '@astryxdesign/core/Button';
import { DropdownMenu, DropdownMenuGroup, DropdownMenuItem } from '@astryxdesign/core/DropdownMenu';
import { Icon } from '@astryxdesign/core/Icon';
import { Text } from '@astryxdesign/core/Text';
import { useAuth } from '../auth/AuthContext';
import { ALL_LESSONS, getLesson } from '../data/course';
import { useProgress } from '../progress/ProgressContext';
import { Button, Field, Modal } from '../components/ui/Kit';
import { useToast } from '../components/ui/Toast';
import { loadingScene, PageLoading, RouteLoadingBoundary } from '../components/ui/PageLoading';
import { BrandLockup } from './Brand';
import { isMapEntryClick, mapMusicForProfile } from '../christmas/mapMusicIntro';
import { startMapSoundtrack } from '../christmas/mapMusic';
import { COURSE_URL, GAMES_URL, useAppHash, useGamesRoute } from '../games/winterRoutes';
import { CourseView } from './CourseView';
import { useCourseCoverReady } from './CourseArt';
import { LessonView } from './LessonView';
import { OutlineMenu } from './OutlineMenu';
import { ResourcesView } from './ResourcesView';
import '../styles/editorial-home.css';
import '../styles/studio-navigation.css';
import {
  viewVariants,
  viewVariantsReduced,
} from '../motion/presets';

const WinterGames = lazy(() => import('../games/WinterGames').then(module => ({ default: module.WinterGames })));

const RESOURCES_URL = '#/resources';

export function Studio() {
  const { user, signOut, rename } = useAuth();
  const { progress } = useProgress();
  const { toast,clear } = useToast();
  const reduceMotion = useReducedMotion();
  const [coverReady, markCoverReady] = useCourseCoverReady();

  const hash = useAppHash();
  const openLessonId = /^#\/lesson\/([a-z0-9-]+)\/?$/.exec(hash)?.[1];
  const inResources = hash === RESOURCES_URL || hash === RESOURCES_URL + '/';
  const courseHref = (id: string) => '#/lesson/' + id;
  const [renameOpen, setRenameOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false); // мобильная шторка с программой
  const [nickname, setNickname] = useState('');
  const [nicknameError, setNicknameError] = useState<string | null>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const topbarRef = useRef<HTMLElement>(null);
  const drawerRef = useRef<HTMLDialogElement>(null);
  const drawerTriggerRef = useRef<HTMLButtonElement>(null);
  // Astryx Button forwards its ref to the anchor when href is present.
  const gamesLinkRef = useRef<HTMLButtonElement>(null);
  const wasInGames = useRef(false);
  const pendingCourseFocus = useRef(false);
  const previousPage = useRef<'lesson' | 'resources' | 'course' | 'games' | null>(null);
  const gamesRoute = useGamesRoute();
  const inGames = gamesRoute !== null;
  useLayoutEffect(() => {
    if (inGames) {
      clear();
      setDrawerOpen(false);
      setRenameOpen(false);
      setProfileMenuOpen(false);
    } else if (wasInGames.current) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      gamesLinkRef.current?.focus({ preventScroll: true });
    }
    wasInGames.current = inGames;
  }, [inGames,clear]);

  const lesson = openLessonId ? getLesson(openLessonId) : undefined;
  const currentPage = inGames ? 'games' : inResources ? 'resources' : lesson ? 'lesson' : 'course';
  const homeLoading = currentPage === 'course' && !coverReady;
  useLayoutEffect(() => {
    // All hash routes share one document. Browser history can otherwise restore
    // old scroll coordinates after the new route already focused its heading.
    const previous = history.scrollRestoration;
    history.scrollRestoration = 'manual';
    return () => { history.scrollRestoration = previous; };
  }, []);
  useEffect(() => {
    if (inGames) return;
    document.title = inResources
      ? 'Полезные ссылки · PAIT Lab'
      : lesson ? lesson.title + ' · PAIT Lab' : 'PAIT Lab — анимация в интерфейсах';
  }, [inGames, inResources, lesson]);
  useLayoutEffect(() => {
    pendingCourseFocus.current = currentPage === 'course' &&
      (previousPage.current === 'lesson' || previousPage.current === 'resources');
    previousPage.current = currentPage;
  }, [currentPage]);
  useLayoutEffect(() => {
    const topbar = topbarRef.current;
    const shell = shellRef.current;
    if (!topbar || !shell) return;
    // The nav can wrap, and lessons also have a mobile drawer button.
    // Use the real header height so keyboard focus never lands beneath it.
    const updateHeight = () => shell.style.setProperty('--studio-header-height', topbar.offsetHeight + 'px');
    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(topbar);
    return () => observer.disconnect();
  }, [inGames]);
  useLayoutEffect(() => {
    const header = topbarRef.current;
    const trigger = header?.querySelector<HTMLButtonElement>('.user-chip');
    const menuId = trigger?.getAttribute('aria-controls');
    const layer = menuId ? document.getElementById(menuId)?.closest<HTMLElement>('[popover]') : null;
    if (!profileMenuOpen || !header || !trigger || !layer) return;

    // Astryx positions its popover with CSS anchor(); engines that cannot
    // resolve it honor only the opposite insets and put it in a corner.
    const place = () => {
      const button = trigger.getBoundingClientRect();
      const viewport = document.documentElement;
      const gutter = 8;
      const gap = 4;
      const width = Math.min(layer.offsetWidth, viewport.clientWidth - gutter * 2);
      const height = layer.offsetHeight;
      const x = Math.max(gutter, Math.min(button.right - width, viewport.clientWidth - width - gutter));
      const below = button.bottom + gap;
      const above = button.top - gap - height;
      const y = below + height <= viewport.clientHeight - gutter || above < gutter ? below : above;
      layer.style.setProperty('--profile-layer-x', x + 'px');
      layer.style.setProperty('--profile-layer-y', y + 'px');
    };
    layer.setAttribute('data-profile-layer', '');
    place();
    const observer = new ResizeObserver(place);
    observer.observe(header);
    observer.observe(layer);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place);
      layer.removeAttribute('data-profile-layer');
      layer.style.removeProperty('--profile-layer-x');
      layer.style.removeProperty('--profile-layer-y');
    };
  }, [profileMenuOpen, inGames]);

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
      <RouteLoadingBoundary>
        <Suspense fallback={<PageLoading scene={loadingScene(gamesRoute)}/>}>
          <WinterGames route={gamesRoute} />
        </Suspense>
      </RouteLoadingBoundary>
    </main>;
  }

  return (
    <div ref={shellRef} className="studio editorial-site" inert={homeLoading}>
      {homeLoading && <PageLoading scene="home"/>}
      {/* Фиксированная шапка */}
      <header ref={topbarRef} className="topbar">
        <div className="shell-rail topbar-inner">
          <button type="button" className="topbar-logo" onClick={backToCourse} aria-label="PAIT Lab — к странице уроков">
            <BrandLockup />
          </button>

          <nav className="studio-nav" aria-label="Разделы PAIT Lab">
            <a className="studio-nav-link" href={COURSE_URL}
              aria-current={inResources ? undefined : lesson ? 'location' : 'page'}>Уроки</a>
            <a className="studio-nav-link" href={RESOURCES_URL}
              aria-current={inResources ? 'page' : undefined}>Полезные ссылки</a>
          </nav>

          <div className="topbar-side">
            <Text className="topbar-progress" type="supporting" hasTabularNumbers>
              <span className="topbar-progress-label">Пройдено </span>
              {doneTotal} из {ALL_LESSONS.length}
              <span className="visually-hidden"> уроков</span>
            </Text>
            <AstryxButton ref={gamesLinkRef} className="winter-button pait-button" href={GAMES_URL}
              variant="secondary" size="lg" label="Праздничная карта"
              onClick={e=>{if(user && isMapEntryClick(e.nativeEvent) && mapMusicForProfile(user.id))startMapSoundtrack();}}>
              <span className="winter-glimmer" aria-hidden="true" />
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
              className="user-menu"
              onOpenChange={setProfileMenuOpen}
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
              <DropdownMenuGroup className="user-menu-group" title={<Text display="block" type="supporting" className="user-menu-name">{user?.name}</Text>}>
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
          {inResources ? (
            <motion.div key="resources" variants={view} initial="hidden" animate="visible" exit="exit">
              <ResourcesView />
            </motion.div>
          ) : lesson ? (
            <motion.div key="lesson" className="lesson-grid" variants={view} initial="hidden" animate="visible" exit="exit">
              {/* ЛЕВОЕ меню программы: колонка слева, контент — справа */}
              <div className="lesson-aside lesson-aside-desktop">
                <OutlineMenu activeId={lesson.id} onOpen={openLesson} />
              </div>

              <LessonView key={lesson.id} lesson={lesson} onOpenLesson={openLesson} onBack={backToCourse} />
            </motion.div>
          ) : (
            <motion.div key="course" variants={view} initial="hidden" animate="visible" exit="exit" onAnimationComplete={focusReturnedCourse}>
              <CourseView onOpenLesson={openLesson} onCoverReady={markCoverReady} />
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

      <footer className="footer studio-footer">
        <div className="shell-rail footer-inner">
          <Text type="supporting">PAIT Lab · Анимация в интерфейсах</Text>
          <Text type="supporting">Прогресс сохраняется в этом браузере.</Text>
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
