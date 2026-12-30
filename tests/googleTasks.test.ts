import assert from 'node:assert/strict';
import { test } from 'node:test';

import { applyRemote, fromRemote, planSync, toRemote, type Links, type RemoteTask, type Snapshot } from '../src/domain/googleTasks.ts';
import type { Task } from '../src/domain/types.ts';

const now = new Date(2027, 0, 5, 8, 0);
const task = (extra: Partial<Task> = {}): Task => ({
  id: 't1', title: 'Pagar luz', notes: '', due: '2027-01-05', dueTime: '14:30', priority: 'high',
  done: false, repeat: 'none', repeatDay: null, createdAt: 1, ...extra,
});
const remote = (extra: Partial<RemoteTask> = {}): RemoteTask => ({
  id: 'g1', title: 'Pagar luz', due: '2027-01-05T00:00:00.000Z', status: 'needsAction', ...extra,
});
const base = (extra: Partial<Snapshot> = {}): Snapshot => ({
  title: 'Pagar luz', notes: '', due: '2027-01-05', done: false, ...extra,
});
const links = (extra: Partial<Snapshot> = {}): Links => ({ t1: { googleId: 'g1', base: base(extra) } });
const only = (ops: ReturnType<typeof planSync>) => {
  assert.equal(ops.length, 1);
  return ops[0] as Extract<(typeof ops)[number], { type: 'sync' }>;
};

test('nada mudou: nenhuma operação', () => {
  assert.deepEqual(planSync([task()], [remote()], links(), now), []);
});

test('criada no Google entra; concluída, excluída ou sem título não', () => {
  const ops = planSync([], [remote(), remote({ id: 'g2', status: 'completed' }), remote({ id: 'g3', deleted: true }), remote({ id: 'g4', title: ' ' })], {}, now);
  assert.deepEqual(ops, [{ type: 'createLocal', googleId: 'g1', base: base() }]);
});

test('criada no Trovedo sobe; histórico concluído não', () => {
  const ops = planSync([task(), task({ id: 't2', done: true })], [], {}, now);
  assert.deepEqual(ops, [{ type: 'createRemote', taskId: 't1', body: toRemote(base()), base: base() }]);
});

test('resposta perdida não duplica', () => {
  assert.deepEqual(planSync([task()], [remote()], {}, now).map((op) => op.type), ['link']);
});

test('duas tarefas iguais são pareadas uma a uma', () => {
  const ops = planSync([task(), task({ id: 't2' })], [remote(), remote({ id: 'g2' })], {}, now);
  assert.deepEqual(ops.map((op) => op.type === 'link' && op.googleId), ['g1', 'g2']);
});

test('envia só o campo alterado no Trovedo', () => {
  const op = only(planSync([task({ notes: 'boleto' })], [remote()], links(), now));
  assert.deepEqual(op.push, { notes: 'boleto' });
  assert.equal(op.apply, undefined);
});

test('título longo do Google não é sobrescrito', () => {
  const title = 'x'.repeat(200);
  const op = only(planSync([task({ title: title.slice(0, 80), notes: 'n' })], [remote({ title })], links({ title: title.slice(0, 80) }), now));
  assert.deepEqual(op.push, { notes: 'n' });
});

test('conflito no mesmo campo: vale o Google', () => {
  const op = only(planSync([task({ title: 'Local' })], [remote({ title: 'Google' })], links(), now));
  assert.deepEqual(op.apply, { title: 'Google' });
  assert.equal(op.push, undefined);
});

test('campos diferentes mudados são combinados', () => {
  const op = only(planSync([task({ notes: 'local' })], [remote({ title: 'Google' })], links(), now));
  assert.deepEqual([op.apply, op.push], [{ title: 'Google' }, { notes: 'local' }]);
  assert.deepEqual(op.remoteBase, base({ title: 'Google' }));
  assert.deepEqual(op.base, base({ title: 'Google', notes: 'local' }));
});

test('data do Google preserva horário e prioridade; remover a data apaga o horário', () => {
  const moved = applyRemote(task(), { due: '2027-01-08' });
  assert.deepEqual([moved.due, moved.dueTime, moved.priority], ['2027-01-08', '14:30', 'high']);
  const cleared = applyRemote(task({ repeat: 'weekly', repeatDay: 5 }), { due: null });
  assert.deepEqual([cleared.dueTime, cleared.repeat, cleared.repeatDay], [null, 'none', null]);
});

test('data é lida sem converter fuso', () => {
  assert.equal(fromRemote(remote({ due: '2027-01-01T00:00:00.000Z' })).due, '2027-01-01');
});

test('excluída no Google sai do Trovedo; ausente da lista não', () => {
  assert.deepEqual(planSync([task()], [remote({ deleted: true })], links(), now), [{ type: 'deleteLocal', taskId: 't1' }]);
  assert.deepEqual(planSync([task()], [], links(), now), []);
});

test('excluída no Trovedo sai do Google; excluída nos dois só perde o vínculo', () => {
  assert.deepEqual(planSync([], [remote()], links(), now), [{ type: 'deleteRemote', taskId: 't1', googleId: 'g1' }]);
  assert.deepEqual(planSync([], [remote({ deleted: true })], links(), now), [{ type: 'unlink', taskId: 't1' }]);
});

test('recorrente concluída no Google avança e volta a pendente', () => {
  const op = only(planSync([task({ repeat: 'weekly', repeatDay: 5 })], [remote({ status: 'completed' })], links(), now));
  assert.equal(op.complete, true);
  assert.equal(op.apply, undefined);
  assert.deepEqual(op.push, { due: '2027-01-12T00:00:00.000Z', status: 'needsAction', completed: null });
  assert.deepEqual(op.remoteBase, base({ done: true }));
});

test('recorrente concluída: se o envio falhar, a série não avança de novo', () => {
  const advanced = task({ repeat: 'weekly', repeatDay: 12, due: '2027-01-12' });
  const op = only(planSync([advanced], [remote({ status: 'completed' })], links({ done: true }), now));
  assert.equal(op.complete, undefined);
  assert.equal(op.apply, undefined);
  assert.deepEqual(op.push, { due: '2027-01-12T00:00:00.000Z', status: 'needsAction', completed: null });
});

test('recorrente concluída no Trovedo envia a próxima data', () => {
  const series = task({ repeat: 'weekly', repeatDay: 12, due: '2027-01-12' });
  const copy = task({ id: 'c1', done: true });
  const op = only(planSync([series, copy], [remote()], links(), now));
  assert.deepEqual(op.push, { due: '2027-01-12T00:00:00.000Z' });
});

test('recorrente que perdeu a data no Google é concluída como tarefa comum', () => {
  const op = only(planSync([task({ repeat: 'weekly', repeatDay: 5 })], [remote({ status: 'completed', due: undefined })], links(), now));
  assert.equal(op.complete, undefined);
  assert.equal(op.push, undefined);
  assert.deepEqual(op.apply, { due: null, done: true });
});
