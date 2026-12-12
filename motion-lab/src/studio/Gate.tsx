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
import { fadeScale, fadeUp, springPop, staggerChildren } from '../motion/presets';

export function Gate() {
  const { signIn } = useAuth();
  const reduceMotion = useReducedMotion();
  const [nickname, setNickname] = useState(() => authAdapter.lastNickname());
  const [error, setError] = useState<string | null>(null);
  const [entering, setEntering] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const timer = useRef<number | null>(null);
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
    <div className="gate">
      <motion.div
        className="gate-card"
        variants={staggerChildren(0.09, 0.1)}
        initial="hidden"
        animate="visible"
      >
        <motion.div className="gate-logo" variants={item}>
          <BrandLockup plate={44} />
        </motion.div>

        <motion.h1 className="gate-title" variants={item}>
          Движение — это&nbsp;<b>навык</b>
        </motion.h1>
        <motion.p className="gate-lead" variants={item}>
          Мини-платформа для изучения анимации в интерфейсах: живые демо,
          разбор принципов и практика в Figma. Входите под своим никнеймом —
          и продолжайте с того места, где остановились.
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
            autoFocus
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
          <motion.li variants={item}>Вход без пароля — по никнейму</motion.li>
          <motion.li variants={item}>Прогресс сохраняется в кеше браузера</motion.li>
          <motion.li variants={item}>6 тем · 30 уроков · всё на одной странице</motion.li>
        </motion.ul>
      </motion.div>

      <p className="gate-footnote">Демо-режим: данные хранятся локально на этом устройстве.</p>
    </div>
  );
}
