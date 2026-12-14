import type { Lesson, LessonTask } from '../../types/course';

type Assignment = Omit<LessonTask, 'agentsPrompt'>;
type LessonSource = Omit<Lesson, 'task'> & { task: Assignment };

export function assignmentIntro(step: number): string {
  return step === 1
    ? 'Создайте файл Figma Design, в котором будете собирать анимацию. Этот файл будет сквозным для всех уроков.'
    : 'Дополняйте анимацию из прошлого урока.';
}

export const FINAL_ASSIGNMENT_NOTE =
  'После всех уроков вы можете поделиться получившейся анимацией с коллегами в чате Pait.';

// Keep the Figma request and the manual assignment on the same source of truth.
function agentsPrompt(task: Assignment, step: number): string {
  return [
    assignmentIntro(step),
    `Шаг ${step} из 30. Figma Design, вкладка Prototype. Экраны 390 × 844 px.`,
    `Исходное состояние: ${task.prerequisite}.`,
    step === 1
      ? 'Используйте только вымышленные данные.'
      : 'Продолжайте в том же файле. Сохраните предыдущие связи, если задание не требует их изменить.',
    task.goal,
    ...(task.toolNote ? [task.toolNote] : []),
    'Параметры:',
    ...task.conditions.map(line => '• ' + line),
    'План:',
    ...task.steps.map((line, i) => `${i + 1}. ${line}`),
    `Подсказка: ${task.hint}`,
    `Результат: ${task.artifact}.`,
    'Проверка: ' + task.criteria.join(' '),
    ...(step === 30 ? [FINAL_ASSIGNMENT_NOTE] : []),
    'Укажите, какие состояния удалось создать. Для недоступных действий дайте точные ручные шаги. Отдельно укажите, что проверить в Present.',
  ].join('\n');
}

export function defineLessons(lessons: LessonSource[]): Lesson[] {
  return lessons.map(({ task, ...lesson }) => ({
    ...lesson, task: { ...task, agentsPrompt: agentsPrompt(task, lesson.globalNumber) },
  }));
}
