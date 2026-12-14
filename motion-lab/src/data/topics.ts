/* ============================================================
   Motion Lab — темы курса (6 направлений × 5 уроков)
   ============================================================ */

import type { Topic } from '../types/course';

export const TOPICS: Topic[] = [
  {
    id: 'basics',
    title: 'Анимация и её основы',
    short: 'Основы',
    description: 'Что такое движение в интерфейсе: свойства, ключевые кадры, длительность, расстояние и их сочетание.',
    preview: 'ball',
    gradient: 'linear-gradient(135deg, #0071e3, #64c8ff)',
  },
  {
    id: 'curves',
    title: 'Кривые и скорость',
    short: 'Кривые',
    description: 'Постоянная скорость, разгон, торможение и перелёт. Как выбрать кривую для входа, ухода и перемещения.',
    preview: 'curve',
    gradient: 'linear-gradient(135deg, #34a1ff, #64c8ff)',
  },
  {
    id: 'buttons',
    title: 'Кнопки и интерактивность',
    short: 'Кнопки',
    description: 'Наведение, нажатие, фокус и ожидание. Как показать результат действия и защититься от повторной отправки.',
    preview: 'button',
    gradient: 'linear-gradient(135deg, #23a55a, #6ee7a0)',
  },
  {
    id: 'icons',
    title: 'Иконки и состояния',
    short: 'Иконки',
    description: 'Преобразование формы, прорисовка контура и заливка. Как согласовать движение иконок в одном наборе.',
    preview: 'icon',
    gradient: 'linear-gradient(135deg, #d97a08, #ffb340)',
  },
  {
    id: 'blocks',
    title: 'Блоки и композиция',
    short: 'Блоки',
    description: 'Появление карточек и списков, расстановка акцентов, раскрытие ответов и перестройка сетки.',
    preview: 'blocks',
    gradient: 'linear-gradient(135deg, #e5484d, #ff8fa0)',
  },
  {
    id: 'transitions',
    title: 'Переходы и маршруты',
    short: 'Переходы',
    description: 'Общий элемент, модальные окна и переходы между уровнями. Как сохранить смысл при ограничении движения.',
    preview: 'screens',
    gradient: 'linear-gradient(135deg, #2997ff, #c1c0ff)',
  },
];

export const getTopic = (id: string): Topic | undefined => TOPICS.find((t) => t.id === id);
