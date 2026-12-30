import assert from 'node:assert/strict';
import { test } from 'node:test';

import { addDaysISO, formatDateBR, parseDateBR, todayISO } from '../src/domain/dates.ts';
import { newId } from '../src/domain/id.ts';
import { searchMemories, sortMemories, validateMemory } from '../src/domain/memories.ts';
import { summarize } from '../src/domain/summary.ts';
import { filterTasks, isOverdue, sortTasks, validateTask } from '../src/domain/tasks.ts';
import type { Memory, MemoryInput, Task, TaskInput } from '../src/domain/types.ts';

const memory = (over: Partial<Memory> = {}): Memory => ({
  id: 'm', title: 'Lembrança', description: '', date: '2026-01-01',
  photo: null, favorite: false, createdAt: 0, ...over,
});
const task = (over: Partial<Task> = {}): Task => ({
  id: 't', title: 'Tarefa', notes: '', due: null,
  dueTime: null,
  priority: 'medium', done: false, repeat: 'none', repeatDay: null, createdAt: 0, ...over,
});
const memoryInput = (over: Partial<MemoryInput> = {}): MemoryInput => ({
  title: 'Praia', description: '', dateText: '', photo: null, favorite: false, ...over,
});
const taskInput = (over: Partial<TaskInput> = {}): TaskInput => ({
  title: 'Pagar conta', notes: '', dueText: '', timeText: '', repeat: 'none', priority: 'medium', ...over,
});
const ids = (list: { id: string }[]) => list.map((item) => item.id);

test('todayISO usa o fuso local', () => {
  assert.equal(todayISO(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
  assert.equal(todayISO(new Date(2026, 11, 31, 0, 0)), '2026-12-31');
});

test('addDaysISO atravessa mês, ano e bissexto', () => {
  assert.equal(addDaysISO('2026-12-29', 1), '2026-12-30');
  assert.equal(addDaysISO('2026-12-29', 7), '2027-01-05');
  assert.equal(addDaysISO('2028-02-28', 1), '2028-02-29');
  assert.equal(addDaysISO('2027-03-01', -1), '2027-02-28');
});

test('parseDateBR aceita datas reais e rejeita inexistentes', () => {
  assert.equal(parseDateBR(' 29/02/2028 '), '2028-02-29');
  for (const bad of ['31/02/2027', '29/02/2027', '00/01/2027', '01/13/2027', '1/1/2027', '2027-01-01', '01/01/0000', 'abc', '']) {
    assert.equal(parseDateBR(bad), null, bad);
  }
});

test('formatDateBR', () => {
  assert.equal(formatDateBR('2027-01-05'), '05/01/2027');
});

test('lembrança válida: apara textos e data vazia vira hoje', () => {
  const before = todayISO();
  const result = validateMemory(memoryInput({ title: '  Praia  ', favorite: true }));
  assert.ok(result.ok);
  assert.equal(result.value.title, 'Praia');
  assert.ok([before, todayISO()].includes(result.value.date));
  assert.equal(result.value.favorite, true);
});

test('lembrança: título vazio, data inexistente e limites', () => {
  const invalid = validateMemory(memoryInput({ title: '   ', dateText: '31/02/2027' }));
  assert.ok(!invalid.ok);
  assert.ok(invalid.errors.title);
  assert.ok(invalid.errors.dateText);

  assert.ok(validateMemory(memoryInput({ title: 'a'.repeat(80), description: 'b'.repeat(2000) })).ok);
  const long = validateMemory(memoryInput({ title: 'a'.repeat(81), description: 'b'.repeat(2001) }));
  assert.ok(!long.ok);
  assert.ok(long.errors.title);
  assert.ok(long.errors.description);
});

test('lembranças ordenadas da mais recente para a mais antiga, sem mutar', () => {
  const list = [
    memory({ id: 'a', date: '2025-01-01' }),
    memory({ id: 'b', date: '2026-05-01', createdAt: 1 }),
    memory({ id: 'c', date: '2026-05-01', createdAt: 2 }),
  ];
  assert.deepEqual(ids(sortMemories(list)), ['c', 'b', 'a']);
  assert.deepEqual(ids(list), ['a', 'b', 'c']);
});

test('busca sem acento nem caixa, em título e descrição, com favoritas', () => {
  const list = [
    memory({ id: 'ana', title: 'Aniversário da Ana' }),
    memory({ id: 'viagem', title: 'Viagem', description: 'ANIVERSARIO de casamento', favorite: true }),
    memory({ id: 'outra', title: 'Outra' }),
  ];
  assert.deepEqual(ids(searchMemories(list, 'aniversario', false)).sort(), ['ana', 'viagem']);
  assert.deepEqual(ids(searchMemories(list, 'aniversário', true)), ['viagem']);
  assert.equal(searchMemories(list, '  ', false).length, 3);
});

test('tarefa válida com e sem prazo', () => {
  const none = validateTask(taskInput());
  assert.ok(none.ok);
  assert.equal(none.value.due, null);
  const dated = validateTask(taskInput({ dueText: '05/01/2027', priority: 'high' }));
  assert.ok(dated.ok);
  assert.equal(dated.value.due, '2027-01-05');
  assert.equal(dated.value.priority, 'high');
});

test('tarefa: entrada inválida e limites', () => {
  const invalid = validateTask(taskInput({ title: ' ', dueText: '31/02/2027', notes: 'n'.repeat(2001) }));
  assert.ok(!invalid.ok);
  assert.ok(invalid.errors.title);
  assert.ok(invalid.errors.dueText);
  assert.ok(invalid.errors.notes);
  assert.ok(validateTask(taskInput({ title: 'a'.repeat(80), notes: 'n'.repeat(2000) })).ok);
  assert.ok(!validateTask(taskInput({ title: 'a'.repeat(81) })).ok);
});

test('ordenação por prazo, sem prazo por último, depois prioridade', () => {
  const list = [
    task({ id: 'semPrazoAlta', priority: 'high' }),
    task({ id: 'depois', due: '2027-02-01', priority: 'high' }),
    task({ id: 'baixa', due: '2027-01-01', priority: 'low' }),
    task({ id: 'alta', due: '2027-01-01', priority: 'high' }),
    task({ id: 'media', due: '2027-01-01' }),
    task({ id: 'semPrazoBaixa', priority: 'low' }),
  ];
  assert.deepEqual(ids(sortTasks(list)), ['alta', 'media', 'baixa', 'depois', 'semPrazoAlta', 'semPrazoBaixa']);
  assert.equal(list[0].id, 'semPrazoAlta');
});

test('filtros: concluída sai das pendentes e fica por último em todas', () => {
  const list = [task({ id: 'feita', done: true, due: '2026-01-01' }), task({ id: 'aberta' })];
  assert.deepEqual(ids(filterTasks(list, 'pending')), ['aberta']);
  assert.deepEqual(ids(filterTasks(list, 'done')), ['feita']);
  assert.deepEqual(ids(filterTasks(list, 'all')), ['aberta', 'feita']);
});

test('atraso: só pendente com prazo anterior a hoje', () => {
  const today = '2026-12-29';
  assert.equal(isOverdue(task({ due: '2026-12-28' }), today), true);
  assert.equal(isOverdue(task({ due: today }), today), false);
  assert.equal(isOverdue(task({ due: '2026-12-28', done: true }), today), false);
  assert.equal(isOverdue(task(), today), false);
});

test('resumo vazio e com limites', () => {
  assert.deepEqual(summarize([], [], '2026-12-29'), {
    pending: 0, overdue: 0, memories: 0, favorites: 0, dueToday: 0, nextTasks: [], recentMemories: [],
  });
  const memories = [1, 2, 3, 4, 5].map((n) =>
    memory({ id: `m${n}`, date: `2026-01-0${n}`, favorite: n <= 2 }),
  );
  const tasks = [1, 2, 3, 4, 5].map((n) => task({ id: `t${n}`, due: `2026-12-${26 + n}` }));
  tasks.push(task({ id: 'feita', done: true }));
  const result = summarize(memories, tasks, '2026-12-29');
  assert.equal(result.pending, 5);
  assert.equal(result.dueToday, 3);
  assert.equal(result.overdue, 2);
  assert.equal(result.memories, 5);
  assert.equal(result.favorites, 2);
  assert.deepEqual(ids(result.nextTasks), ['t1', 't2', 't3', 't4']);
  assert.deepEqual(ids(result.recentMemories), ['m5', 'm4']);
});

test('newId gera valores distintos', () => {
  assert.equal(new Set(Array.from({ length: 1000 }, newId)).size, 1000);
});
