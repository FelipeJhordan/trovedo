import { sortMemories } from './memories.ts';
import { filterTasks, isOverdue } from './tasks.ts';
import type { Memory, Task } from './types.ts';

export function summarize(memories: Memory[], tasks: Task[], today: string) {
  const pending = filterTasks(tasks, 'pending');
  return {
    pending: pending.length,
    overdue: pending.filter((task) => isOverdue(task, today)).length,
    memories: memories.length,
    favorites: memories.filter((memory) => memory.favorite).length,
    nextTasks: pending.slice(0, 3),
    recentMemories: sortMemories(memories).slice(0, 4),
  };
}
