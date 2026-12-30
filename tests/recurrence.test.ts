import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createRepository, STORAGE_KEYS } from '../src/data/repository.ts';
import { completeOccurrence, followingDue } from '../src/domain/recurrence.ts';
import { planReminders } from '../src/domain/reminders.ts';
import { validateTask } from '../src/domain/tasks.ts';
import type { Task } from '../src/domain/types.ts';

const task = (extra: Partial<Task> = {}): Task => ({
  id: 't1', title: 'Academia', notes: '', due: '2027-01-10', dueTime: '18:00', priority: 'medium',
  done: false, repeat: 'weekly', repeatDay: 10, createdAt: 1, ...extra,
});
const now = new Date(2027, 0, 10, 8, 0);

test('mensal no dia 31 não desloca a série', () => {
  assert.equal(followingDue('2027-01-31', 'monthly', 31), '2027-02-28');
  assert.equal(followingDue('2027-02-28', 'monthly', 31), '2027-03-31');
  assert.equal(followingDue('2028-02-29', 'yearly', 29), '2029-02-28');
});

test('concluir avança a série e guarda a ocorrência', () => {
  const [series, copy] = completeOccurrence([task()], 't1', 'c1', now);
  assert.equal(series.due, '2027-01-17');
  assert.equal(series.done, false);
  assert.deepEqual([copy.id, copy.due, copy.done, copy.repeat], ['c1', '2027-01-10', true, 'none']);
});

test('atrasada há várias ocorrências pula para o futuro e registra uma', () => {
  const list = completeOccurrence([task({ repeat: 'daily', due: '2027-01-05' })], 't1', 'c1', now);
  assert.equal(list.length, 2);
  assert.equal(list[0].due, '2027-01-11');
});

test('lembretes das próximas 4 ocorrências, com ids próprios', () => {
  const settings = { remindersEnabled: true, leadMinutes: 60 };
  const planned = planReminders([task({ due: '2026-12-27', repeatDay: 27 })], settings, now);
  assert.deepEqual(planned.map((p) => p.taskId), [
    't1:2027-01-10', 't1:2027-01-17', 't1:2027-01-24', 't1:2027-01-31',
  ]);
  assert.equal(planReminders([task({ repeat: 'none' })], settings, now).length, 1);
});

test('repetir exige prazo e tarefa antiga não repete', async () => {
  const invalid = validateTask({ title: 'x', notes: '', dueText: '', timeText: '', priority: 'low', repeat: 'daily' });
  assert.equal(invalid.ok, false);
  const { repeat: _repeat, repeatDay: _day, ...old } = task();
  const raw = JSON.stringify({ version: 1, items: [old] });
  const repository = createRepository({
    getItem: async (key) => (key === STORAGE_KEYS.tasks ? raw : null),
    setItem: async () => {},
  });
  const [loaded] = await repository.read('tasks');
  assert.deepEqual([loaded.repeat, loaded.repeatDay], ['none', null]);
});
