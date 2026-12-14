import type { Lesson, LessonTask } from '../../types/course';

type Assignment = Omit<LessonTask, 'agentsPrompt'>;
type LessonSource = Omit<Lesson, 'task'> & { task: Assignment };

// Keep the Figma request and the manual assignment on the same source of truth.
function agentsPrompt(task: Assignment): string {
  return [
    `Работайте в Figma ${task.tool === 'motion' ? 'Motion' : 'Prototype'}. ${task.goal}`,
    'Параметры:',
    ...task.conditions.map(line => '• ' + line),
    'План:',
    ...task.steps.map((line, i) => `${i + 1}. ${line}`),
    'Проверка: ' + task.criteria.join(' '),
    'Перечислите созданные состояния. Отметьте, что требует ручной проверки.',
  ].join('\n');
}

export function defineLessons(lessons: LessonSource[]): Lesson[] {
  return lessons.map(({ task, ...lesson }) => ({
    ...lesson, task: { ...task, agentsPrompt: agentsPrompt(task) },
  }));
}
