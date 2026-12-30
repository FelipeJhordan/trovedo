import assert from 'node:assert/strict';
import { test } from 'node:test';

import { coalesce, createSyncState, syncTasks } from '../src/data/googleSync.ts';
import { createApi, GoogleApiError } from '../src/data/googleTasksApi.ts';
import { createRepository, type KeyValueStorage } from '../src/data/repository.ts';
import type { RemoteBody, RemoteTask } from '../src/domain/googleTasks.ts';
import type { Task } from '../src/domain/types.ts';

const memory = (): KeyValueStorage => {
  const data = new Map<string, string>();
  return {
    getItem: async (key) => data.get(key) ?? null,
    setItem: async (key, value) => void data.set(key, value),
  };
};

/** Google em memória, com falhas programáveis. */
function fakeGoogle(initial: RemoteTask[] = []) {
  const items = new Map(initial.map((item) => [item.id, item]));
  const failures: Partial<Record<'insert' | 'patch', GoogleApiError>> = {};
  let next = 1;
  const api: ReturnType<typeof createApi> = {
    list: async () => [...items.values()].map((item) => ({ ...item })),
    insert: async (body: RemoteBody) => {
      const item = { ...body, id: `n${next++}` } as RemoteTask;
      items.set(item.id, item);
      if (failures.insert) throw failures.insert;
      return item;
    },
    patch: async (id, body) => {
      if (failures.patch) throw failures.patch;
      const item = { ...items.get(id), ...body } as RemoteTask;
      items.set(id, item);
      return item;
    },
    remove: async (id) => void items.delete(id),
  };
  return { api, items, failures };
}

const task = (extra: Partial<Task> = {}): Task => ({
  id: 't1', title: 'Pagar luz', notes: '', due: '2027-01-05', dueTime: '14:30', priority: 'high',
  done: false, repeat: 'none', repeatDay: null, createdAt: 1, ...extra,
});
const remote: RemoteTask = { id: 'g1', title: 'Comprar pão', status: 'needsAction' };

async function setup(tasks: Task[] = [], remotes: RemoteTask[] = []) {
  const storage = memory();
  const repository = createRepository(storage);
  for (const item of tasks) await repository.upsert('tasks', item.id, () => item);
  const google = fakeGoogle(remotes);
  const state = createSyncState(storage);
  let id = 0;
  const sync = () =>
    syncTasks({ api: google.api, repository, state, newId: () => `l${id++}`, now: () => new Date(2027, 0, 5, 8) });
  return { repository, google, state, sync, tasks: () => repository.read('tasks') };
}

test('cria dos dois lados e a segunda rodada não faz nada', async () => {
  const s = await setup([task()], [remote]);
  assert.equal((await s.sync()).changedLocal, true);
  assert.deepEqual((await s.tasks()).map((t) => t.title), ['Pagar luz', 'Comprar pão']);
  assert.equal(s.google.items.size, 2);
  assert.equal((await s.sync()).changedLocal, false);
  assert.equal(s.google.items.size, 2);
});

test('resposta perdida no insert não duplica', async () => {
  const s = await setup([task()]);
  s.google.failures.insert = new GoogleApiError('network', 'criar');
  await assert.rejects(s.sync(), GoogleApiError);
  delete s.google.failures.insert;
  await s.sync();
  assert.equal(s.google.items.size, 1);
  assert.equal((await s.tasks()).length, 1);
});

test('excluir no Trovedo exclui no Google', async () => {
  const s = await setup([task()]);
  await s.sync();
  await s.repository.remove('tasks', 't1');
  await s.sync();
  assert.equal(s.google.items.size, 0);
});

test('recorrente concluída no Google: falha no envio não avança duas vezes', async () => {
  const s = await setup([task({ repeat: 'weekly', repeatDay: 5 })]);
  await s.sync();
  Object.assign(s.google.items.get('n1')!, { status: 'completed' });
  s.google.failures.patch = new GoogleApiError('unavailable', 'atualizar', 503);
  await assert.rejects(s.sync(), GoogleApiError);
  delete s.google.failures.patch;
  await s.sync();
  const [series, copy, ...rest] = await s.tasks();
  assert.deepEqual([series.due, series.done, copy.done, rest.length], ['2027-01-12', false, true, 0]);
  assert.equal(s.google.items.get('n1')?.status, 'needsAction');
  assert.equal(s.google.items.get('n1')?.due, '2027-01-12T00:00:00.000Z');
});

test('item recusado não interrompe os outros', async () => {
  const s = await setup([], [remote]);
  await s.sync();
  await s.repository.upsert('tasks', 'l0', (t) => ({ ...t!, notes: 'x' }));
  await s.repository.upsert('tasks', 't2', () => task({ id: 't2' }));
  s.google.failures.patch = new GoogleApiError('rejected', 'atualizar', 400);
  assert.equal((await s.sync()).failed, 1);
  assert.equal(s.google.items.size, 2);
});

test('alteração feita durante a sincronização não é sobrescrita', async () => {
  const s = await setup([task()]);
  await s.sync();
  Object.assign(s.google.items.get('n1')!, { title: 'Do Google' });
  const list = s.google.api.list;
  s.google.api.list = async () => {
    const data = await list();
    // a edição chega depois de o plano ler as tarefas
    const read = s.repository.read;
    s.repository.read = async (name) => {
      const before = await read(name);
      s.repository.read = read;
      await s.repository.upsert('tasks', 't1', (t) => ({ ...t!, title: 'Editada agora' }));
      return before;
    };
    return data;
  };
  await s.sync();
  assert.equal((await s.tasks())[0].title, 'Editada agora');
});

test('restaurar: sem vínculo, nada é excluído no Google', async () => {
  const s = await setup([task()]);
  await s.sync();
  await s.state.save({ connected: true, links: {} });
  await s.repository.remove('tasks', 't1');
  await s.sync();
  assert.equal(s.google.items.size, 1);
  assert.equal((await s.tasks()).length, 1);
});

test('pedidos simultâneos viram uma única repetição', async () => {
  let runs = 0;
  const request = coalesce(async () => void (runs += 1));
  await Promise.all([request(), request(), request()]);
  assert.equal(runs, 2);
});
