import type { Lesson, LessonTask } from '../../types/course';

type Assignment = Omit<LessonTask, 'agentsPrompt'>;
type LessonSource = Omit<Lesson, 'task'> & { task: Assignment };

// Keep the Figma request and the manual assignment on the same source of truth.
function agentsPrompt(task: Assignment, step: number): string {
  return [
    `Проект «Полка», шаг ${step} из 30. Figma Design, вкладка Prototype. Экраны 390 × 844 px.`,
    `Исходное состояние: ${task.prerequisite}.`,
    step === 1
      ? 'Работайте в новом файле. Используйте только вымышленные данные.'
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
    'Укажите, какие состояния удалось создать. Для недоступных действий дайте точные ручные шаги. Отдельно укажите, что проверить в Present.',
  ].join('\n');
}

export function defineLessons(lessons: LessonSource[]): Lesson[] {
  return lessons.map(({ task, ...lesson }) => ({
    ...lesson, task: { ...task, agentsPrompt: agentsPrompt(task, lesson.globalNumber) },
  }));
}
