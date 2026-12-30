import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createRepository, READ_ERROR, STORAGE_KEYS } from '../src/data/repository.ts';
import {
  DEFAULT_SETTINGS,
  LEAD_OPTIONS,
  parseSettings,
  parseTime,
  planReminders,
} from '../src/domain/reminders.ts';
import { validateTask } from '../src/domain/tasks.ts';
import type { Task, TaskInput } from '../src/domain/types.ts';

const task = (over: Partial<Task> = {}): Task => ({
  id: 't', title: 'Pagar conta', notes: '', due: '2027-01-05', dueTime: '15:00',
  priority: 'medium', done: false, repeat: 'none', repeatDay: null, createdAt: 0, ...over,
});
const input = (over: Partial<TaskInput> = {}): TaskInput => ({
  title: 'Pagar conta', notes: '', dueText: '05/01/2027', timeText: '', repeat: 'none', priority: 'medium', ...over,
});
const now = new Date(2027, 0, 1, 12, 0);

test('parseTime aceita HH:MM de 24 h e rejeita o resto', () => {
  assert.equal(parseTime(' 00:00 '), '00:00');
  assert.equal(parseTime('23:59'), '23:59');
  for (const bad of ['25:00', '24:00', '12:60', '9:00', '0900', '', 'ab:cd']) {
    assert.equal(parseTime(bad), null, bad);
  }
});

test('validateTask: horário opcional, inválido e sem data', () => {
  const empty = validateTask(input());
  assert.ok(empty.ok);
  assert.equal(empty.value.dueTime, null);
  const timed = validateTask(input({ timeText: ' 15:00 ' }));
  assert.ok(timed.ok);
  assert.equal(timed.value.dueTime, '15:00');
  for (const bad of [input({ timeText: '25:00' }), input({ dueText: '', timeText: '15:00' })]) {
    const result = validateTask(bad);
    assert.ok(!result.ok);
    assert.ok(result.errors.timeText);
  }
});

test('preferências ausentes ou inválidas valem o padrão', () => {
  assert.deepEqual(DEFAULT_SETTINGS, { remindersEnabled: true, leadMinutes: 60 });
  for (const raw of [null, undefined, 'x', 1, [], {}, { remindersEnabled: 'não', leadMinutes: 7 }]) {
    assert.deepEqual(parseSettings(raw), DEFAULT_SETTINGS);
  }
  for (const leadMinutes of LEAD_OPTIONS) {
    const saved = { remindersEnabled: false, leadMinutes };
    assert.deepEqual(parseSettings(saved), saved);
  }
});

test('antecedência padrão: prazo às 15:00 avisa às 14:00', () => {
  assert.deepEqual(planReminders([task()], DEFAULT_SETTINGS, now), [
    {
      taskId: 't',
      title: 'Pagar conta',
      body: 'Prazo: 05/01/2027 às 15:00',
      date: new Date(2027, 0, 5, 14, 0),
    },
  ]);
});

test('sem horário o prazo é às 09:00, e um dia antes volta a data', () => {
  const [planned] = planReminders(
    [task({ dueTime: null })],
    { remindersEnabled: true, leadMinutes: 1440 },
    now,
  );
  assert.deepEqual(planned.date, new Date(2027, 0, 4, 9, 0));
  assert.equal(planned.body, 'Prazo: 05/01/2027');
});

test('sem aviso: concluída, sem prazo, momento passado ou lembretes desligados', () => {
  const skipped = [task({ done: true }), task({ due: null, dueTime: null })];
  assert.deepEqual(planReminders(skipped, DEFAULT_SETTINGS, now), []);
  const late = new Date(2027, 0, 5, 14, 0);
  assert.deepEqual(planReminders([task()], DEFAULT_SETTINGS, late), []);
  assert.deepEqual(planReminders([task()], { remindersEnabled: false, leadMinutes: 60 }, now), []);
});

test('mais próximos primeiro, no máximo 60', () => {
  const list = Array.from({ length: 70 }, (_, i) =>
    task({ id: `t${i}`, due: '2027-02-01', dueTime: `${String(10 + Math.floor((69 - i) / 60)).padStart(2, '0')}:${String((69 - i) % 60).padStart(2, '0')}` }),
  );
  const planned = planReminders(list, DEFAULT_SETTINGS, now);
  assert.equal(planned.length, 60);
  assert.equal(planned[0].taskId, 't69');
  assert.equal(planned[59].taskId, 't10');
});

const stored = (item: object) =>
  createRepository({
    async getItem(key: string) {
      return key === STORAGE_KEYS.tasks ? JSON.stringify({ version: 1, items: [item] }) : null;
    },
    async setItem() {},
  });

test('tarefa antiga sem dueTime é lida com null, sem perda de dados', async () => {
  const { dueTime: _, ...old } = task();
  assert.deepEqual(await stored(old).read('tasks'), [{ ...old, dueTime: null }]);
  assert.deepEqual(await stored(task()).read('tasks'), [task()]);
});

test('dueTime inválido recusa a coleção', async () => {
  for (const dueTime of ['25:00', 900, ' 09:00']) {
    await assert.rejects(stored({ ...task(), dueTime }).read('tasks'), { message: READ_ERROR });
  }
});
