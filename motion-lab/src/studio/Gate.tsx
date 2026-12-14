/* ============================================================
   Motion Lab — экран входа.
   Один шаг: никнейм. Без пароля и почты — сессия запоминается
   в кеше браузера, и все следующие визиты начинаются сразу
   с страницы уроков.
   ============================================================ */

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { useAuth } from '../auth/AuthContext';
import { validateNickname, authAdapter } from '../auth/adapters/localAuth';
import { Button, Field } from '../components/ui/Kit';
import { BrandLockup } from './Brand';
import { EditorialArt } from './CourseView';
import '../styles/awwwards.css';
import { fadeScale, fadeUp, springPop, staggerChildren } from '../motion/presets';

export function Gate() {
  const { signIn } = useAuth();
  const reduceMotion = useReducedMotion();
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
    setEntering(true);
    // Короткая пауза — визуальное подтверждение входа (spring-галочка)
    timer.current = window.setTimeout(() => {
      timer.current = null;
      try { signIn(nickname); } catch (err) {
        setError(err instanceof Error ? err.message : 'Не удалось войти');
        setEntering(false);
      }
    }, reduceMotion ? 0 : 480);
  };

  const item = reduceMotion ? fadeScale : fadeUp;

  return (
    <div className="gate editorial-site editorial-gate">
      <header className="editorial-gate-bar">
        <BrandLockup />
        <span>Практикум для продуктовых дизайнеров</span>
      </header>
      <main className="editorial-gate-main">
      <motion.div
        className="gate-card"
        variants={staggerChildren(0.09, 0.1)}
        initial="hidden"
        animate="visible"
      >
        <motion.p className="editorial-kicker" variants={item}>PAIT Lab / Курс 01</motion.p>
        <motion.h1 className="gate-title" variants={item}>
          Движение —<br />это навык.
        </motion.h1>
        <motion.p className="gate-lead" variants={item}>
          Живые демонстрации, разбор принципов и практика в Figma.
          Войдите под никнеймом, чтобы начать или продолжить курс.
        </motion.p>

        <motion.form className="gate-form" variants={item} onSubmit={handleSubmit} noValidate>
          <Field
            ref={inputRef}
            label="Как вас называть?"
            placeholder="Например, Анна или motion_fan"
            value={nickname}
            error={error}
            hint="Никнейм запомнится в этом браузере — пароль не нужен"
            maxLength={24}
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => {
              setNickname(e.target.value);
              if (error) setError(null);
            }}
          />

          <motion.span
            className="gate-submit"
            animate={entering ? { scale: 0.96 } : { scale: 1 }}
            transition={springPop}
          >
            <Button type="submit" size="lg" loading={entering} className="gate-btn">
              {entering ? 'Запоминаем…' : 'Начать учиться'}
            </Button>
          </motion.span>
        </motion.form>

        <motion.ul className="gate-points" variants={staggerChildren(0.08, 0.5)} initial="hidden" animate="visible">
          <motion.li variants={item}>6 тем / 30 уроков</motion.li>
          <motion.li variants={item}>Практика в Figma</motion.li>
        </motion.ul>
      </motion.div>

      <EditorialArt variant="gate" />
      </main>
      <footer className="editorial-gate-footer">
        <span>PAIT LAB / MOTION STUDIES</span>
        <p className="gate-footnote">Прогресс сохраняется в этом браузере.</p>
      </footer>
    </div>
  );
}
