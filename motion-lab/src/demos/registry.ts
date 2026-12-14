/* ============================================================
   Motion Lab — реестр демонстраций.
   Каждая запись урока (data/lessons/*) ссылается на demoId;
   реестр связывает его с компонентом демо и человекочитаемым
   названием.
   ============================================================ */

import { lazy, type ComponentType } from 'react';
const theme1=()=>import('./theme1');
const theme2=()=>import('./theme2');
const theme3=()=>import('./theme3');
const theme4=()=>import('./theme4');
const theme5=()=>import('./theme5');
const theme6=()=>import('./theme6');

export const DEMO_REGISTRY: Record<string, ComponentType> = {
  // Тема 1
  't1-motion': lazy(()=>theme1().then(m=>({default:m.DemoT1Motion}))),
  't1-keyframes': lazy(()=>theme1().then(m=>({default:m.DemoT1Keyframes}))),
  't1-duration': lazy(()=>theme1().then(m=>({default:m.DemoT1Duration}))),
  't1-distance': lazy(()=>theme1().then(m=>({default:m.DemoT1Distance}))),
  't1-combine': lazy(()=>theme1().then(m=>({default:m.DemoT1Combine}))),
  // Тема 2
  't2-linear': lazy(()=>theme2().then(m=>({default:m.DemoT2Linear}))),
  't2-ease-in': lazy(()=>theme2().then(m=>({default:m.DemoT2EaseIn}))),
  't2-ease-out': lazy(()=>theme2().then(m=>({default:m.DemoT2EaseOut}))),
  't2-ease-in-out': lazy(()=>theme2().then(m=>({default:m.DemoT2EaseInOut}))),
  't2-spring': lazy(()=>theme2().then(m=>({default:m.DemoT2Spring}))),
  // Тема 3
  't3-hover': lazy(()=>theme3().then(m=>({default:m.DemoT3HoverPress}))),
  't3-feedback': lazy(()=>theme3().then(m=>({default:m.DemoT3Feedback}))),
  't3-loading': lazy(()=>theme3().then(m=>({default:m.DemoT3Loading}))),
  't3-success': lazy(()=>theme3().then(m=>({default:m.DemoT3SuccessError}))),
  't3-micro': lazy(()=>theme3().then(m=>({default:m.DemoT3Micro}))),
  // Тема 4
  't4-morph': lazy(()=>theme4().then(m=>({default:m.DemoT4Morph}))),
  't4-stroke': lazy(()=>theme4().then(m=>({default:m.DemoT4Stroke}))),
  't4-heart': lazy(()=>theme4().then(m=>({default:m.DemoT4Heart}))),
  't4-fill': lazy(()=>theme4().then(m=>({default:m.DemoT4OutlineFilled}))),
  't4-system': lazy(()=>theme4().then(m=>({default:m.DemoT4System}))),
  // Тема 5
  't5-appear': lazy(()=>theme5().then(m=>({default:m.DemoT5CardAppear}))),
  't5-stagger': lazy(()=>theme5().then(m=>({default:m.DemoT5Stagger}))),
  't5-hierarchy': lazy(()=>theme5().then(m=>({default:m.DemoT5Hierarchy}))),
  't5-accordion': lazy(()=>theme5().then(m=>({default:m.DemoT5Accordion}))),
  't5-reorder': lazy(()=>theme5().then(m=>({default:m.DemoT5Reorder}))),
  // Тема 6
  't6-screens': lazy(()=>theme6().then(m=>({default:m.DemoT6Screens}))),
  't6-shared': lazy(()=>theme6().then(m=>({default:m.DemoT6SharedElement}))),
  't6-modal': lazy(()=>theme6().then(m=>({default:m.DemoT6Modal}))),
  't6-nav': lazy(()=>theme6().then(m=>({default:m.DemoT6Nav}))),
  't6-reduced': lazy(()=>theme6().then(m=>({default:m.DemoT6ReducedMotion}))),
};

const TITLES: Record<string, string> = {
  't1-motion': '«Один объект — четыре свойства»: интерактивный объект с переключателями свойств',
  't1-keyframes': '«A → B → C»: движение по трём ключевым кадрам с маркерами и траекторией',
  't1-duration': '«Одно движение — три длительности»: 150/400/900 мс с настраиваемым delay',
  't1-distance': '«12 px против чрезмерного»: сравнение короткого входа и перелёта',
  't1-combine': '«Доминанта + поддержка»: панель из position + opacity + scale и режим «перебор»',
  't2-linear': 'График кривой linear: маркер на прямой, линия цели и живой статус прогресса',
  't2-ease-in': 'График ease-in: маркер вязнет на старте и срывается к финишу',
  't2-ease-out': 'График ease-out: быстрый старт и длинное торможение к цели',
  't2-ease-in-out': 'График ease-in-out: симметричная S-кривая старта и финиша',
  't2-spring': 'График Ease Out Back: перелёт цели и возврат с настраиваемой амплитудой',
  't3-hover': 'Живая кнопка с инспектором состояний idle / hover / active',
  't3-feedback': 'Контраст кнопки с волной, пульсом и без отклика',
  't3-loading': 'Кнопка в состоянии loading: блокировка, спиннер и возврат в обычное состояние',
  't3-success': 'Кнопка с результатом операции: success и error без опоры только на цвет',
  't3-micro': 'Микроинтеракция «лайк»: триггер, последовательность свойств и результат',
  't4-morph': 'SVG-морфинг menu → close: линии превращаются в крестик',
  't4-stroke': 'Прорисовка контура SVG-иконки через stroke-dashoffset',
  't4-heart': 'Иконка как feedback: сердце с всплеском и переключение состояния',
  't4-fill': 'Переход контур → заполненная версия без резкого скачка',
  't4-system': 'Три иконки с единым motion-языком против хаотичного набора',
  't5-appear': 'Появление карточки: opacity + translate с настройкой дистанции',
  't5-stagger': 'Последовательное появление списка с настройкой ритма stagger',
  't5-hierarchy': 'Staging: движение направляет взгляд на главное действие',
  't5-accordion': 'Раскрывающийся блок с корректной высотой, aria и анимацией',
  't5-reorder': 'Перестройка композиции: плавная перегруппировка плиток (FLIP)',
  't6-screens': 'Переход список → детали в мини-экране с сохранением контекста',
  't6-shared': 'Общий элемент: карточка раскрывается в экран деталей и возвращается в список',
  't6-modal': 'Рабочая модалка: открытие, закрытие по ESC и overlay, корректная обратная анимация',
  't6-nav': 'Навигация вперёд/назад с согласованными направлениями движения',
  't6-reduced': 'Один переход в трёх режимах: полное движение, сокращённое, без движения',
};

export function demoTitle(demoId: string): string {
  return TITLES[demoId] ?? 'Интерактивная демонстрация';
}
