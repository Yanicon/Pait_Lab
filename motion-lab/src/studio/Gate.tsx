/* ============================================================
   Motion Lab — экран входа.
   Один шаг: никнейм. Без пароля и почты — сессия запоминается
   в кеше браузера, и все следующие визиты начинаются сразу
   со страницы уроков.
   ============================================================ */

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useReducedMotion } from 'framer-motion';
import { Card } from '@astryxdesign/core/Card';
import { Heading, Text } from '@astryxdesign/core/Text';
import { useAuth } from '../auth/AuthContext';
import { validateNickname, authAdapter, profileIdForNickname } from '../auth/adapters/localAuth';
import { Button, Field } from '../components/ui/Kit';
import { BrandLockup } from './Brand';
import { CourseArt, CourseFacts } from './CourseArt';
import { parseGamesRoute, useAppHash } from '../games/winterRoutes';
import { mapMusicForProfile } from '../christmas/mapMusicIntro';
import { cancelMapSoundtrack, startMapSoundtrack } from '../christmas/mapMusic';
import { armSantaRoomAudio, cancelArmedSantaRoomAudio } from '../christmas/santa/roomAudio';
import '../styles/editorial-home.css';

export function Gate() {
  const { signIn } = useAuth();
  const reduceMotion = useReducedMotion();
  const destination = parseGamesRoute(useAppHash());
  const gamesDestination = destination !== null;
  const [nickname, setNickname] = useState(() => authAdapter.lastNickname());
  const [error, setError] = useState<string | null>(null);
  const [entering, setEntering] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const timer = useRef<number | null>(null);
  useEffect(()=>{document.title='Вход · PAIT Lab';},[]);
  useEffect(() => () => { if (timer.current !== null) window.clearTimeout(timer.current); }, []);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (entering) return;
    const problem = validateNickname(nickname);
    if (problem) {
      setError(problem);
      inputRef.current?.focus();
      return;
    }
    setError(null);
    if (e.nativeEvent.isTrusted && destination?.screen === 'catalog' && mapMusicForProfile(profileIdForNickname(nickname))) startMapSoundtrack();
    if(e.nativeEvent.isTrusted && destination?.screen==='game' && destination.game==='santa')
      armSantaRoomAudio(profileIdForNickname(nickname));
    setEntering(true);
    // Состояние отправки не задерживает переход при уменьшенном движении.
    timer.current = window.setTimeout(() => {
      timer.current = null;
      try { signIn(nickname); } catch (err) {
        cancelMapSoundtrack();
        cancelArmedSantaRoomAudio(profileIdForNickname(nickname));
        setError(err instanceof Error ? err.message : 'Не удалось войти');
        setEntering(false);
      }
    }, reduceMotion ? 0 : 180);
  };

  return (
    <div className="gate editorial-site">
      <header className="gate-bar">
        <div className="shell-rail gate-bar-inner">
          <BrandLockup />
          <Text type="supporting" className="gate-context">Практикум для дизайнеров</Text>
        </div>
      </header>
      <main className="shell-rail gate-main">
        <Card className="gate-panel" padding={0}>
          <div className="gate-card">
            <div className="hero-intro">
              <CourseFacts />
              <Heading level={1} type="display-2" weight="semibold" className="gate-title">Движение в интерфейсах</Heading>
              <Text as="p" color="secondary" className="gate-lead">
                От появления формы входа до переходов между разделами. Соберите весь путь в одном файле Figma.
              </Text>
            </div>
            <form className="gate-form" onSubmit={handleSubmit} noValidate>
              <Field
                ref={inputRef}
                label="Как вас называть?"
                placeholder="Например, Анна"
                value={nickname}
                error={error}
                hint="От 2 до 24 символов. Пароль не нужен."
                maxLength={24}
                autoComplete="off"
                spellCheck={false}
                onChange={(e) => {
                  setNickname(e.target.value);
                  if (error) setError(null);
                }}
              />
              <Button type="submit" size="lg" loading={entering} className="gate-btn">
                {entering ? 'Входим…' : 'Начать учиться'}
              </Button>
            </form>
          </div>
          <CourseArt stillOnly={gamesDestination} />
        </Card>
      </main>
      <footer className="shell-rail gate-footer">
        <Text type="supporting">Прогресс сохраняется в этом браузере для каждого никнейма отдельно.</Text>
      </footer>
    </div>
  );
}
