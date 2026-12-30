import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  createRepository,
  READ_ERROR,
  STORAGE_KEYS,
  WRITE_ERROR,
} from '../src/data/repository.ts';
import type { Task } from '../src/domain/types.ts';

function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  const storage = {
    data,
    writes: 0,
    failRead: false,
    failWrite: false,
    async getItem(key: string) {
      if (storage.failRead) throw new Error('leitura');
      return data.get(key) ?? null;
    },
    async setItem(key: string, value: string) {
      if (storage.failWrite) throw new Error('gravação');
      storage.writes++;
      data.set(key, value);
    },
  };
  return storage;
}

const task = (id: string): Task => ({
  id,
  title: `Tarefa ${id}`,
  notes: '',
  due: null,
  dueTime: null,
  priority: 'medium',
  done: false,
  repeat: 'none',
  repeatDay: null,
  createdAt: 1,
});

test('falha de leitura rejeita e não grava', async () => {
  const storage = fakeStorage();
  storage.failRead = true;
  const repository = createRepository(storage);
  await assert.rejects(repository.read('tasks'), { message: READ_ERROR });
  await assert.rejects(repository.upsert('tasks', 'a', () => task('a')), { message: READ_ERROR });
  assert.equal(storage.writes, 0);
});

test('dado ilegível não é sobrescrito', async () => {
  const bad = [
    '{quebrado',
    '{"version":99,"items":[]}',
    '{"version":1,"items":[{"id":"x"}]}',
    'null',
  ];
  for (const raw of bad) {
    const storage = fakeStorage({ [STORAGE_KEYS.tasks]: raw });
    const repository = createRepository(storage);
    await assert.rejects(repository.upsert('tasks', 'a', () => task('a')), {
      message: READ_ERROR,
    });
    await assert.rejects(repository.remove('tasks', 'x'), { message: READ_ERROR });
    assert.equal(storage.data.get(STORAGE_KEYS.tasks), raw);
    assert.equal(storage.writes, 0);
  }
});

test('falha de gravação rejeita, preserva os dados e não trava a fila', async () => {
  const storage = fakeStorage();
  const repository = createRepository(storage);
  await repository.upsert('tasks', 'a', () => task('a'));
  storage.failWrite = true;
  await assert.rejects(repository.upsert('tasks', 'b', () => task('b')), {
    message: WRITE_ERROR,
  });
  storage.failWrite = false;
  assert.deepEqual(await repository.read('tasks'), [task('a')]);
  await repository.upsert('tasks', 'c', () => task('c'));
  assert.deepEqual(await repository.read('tasks'), [task('a'), task('c')]);
});

test('upsert repetido não duplica', async () => {
  const repository = createRepository(fakeStorage());
  await Promise.all([
    repository.upsert('tasks', 'a', () => task('a')),
    repository.upsert('tasks', 'a', () => task('a')),
  ]);
  assert.deepEqual(await repository.read('tasks'), [task('a')]);
});

test('gravações concorrentes não perdem atualização', async () => {
  const repository = createRepository(fakeStorage());
  await Promise.all(['a', 'b', 'c'].map((id) => repository.upsert('tasks', id, () => task(id))));
  await Promise.all([
    repository.patch('tasks', 'a', (t) => ({ ...t, done: true })),
    repository.remove('tasks', 'b'),
  ]);
  assert.deepEqual(await repository.read('tasks'), [{ ...task('a'), done: true }, task('c')]);
});

test('finanças: grava compra e não sobrescreve dado ilegível', async () => {
  const storage = fakeStorage({ [STORAGE_KEYS.subscriptions]: '{"version":1,"items":[{"id":"x"}]}' });
  const repository = createRepository(storage);
  const purchase = { id: 'p1', title: 'Fone', cents: 19990, date: '2027-01-05', createdAt: 1 };
  await repository.upsert('purchases', 'p1', () => purchase);
  assert.deepEqual(await repository.read('purchases'), [purchase]);
  await assert.rejects(repository.remove('subscriptions', 'x'), { message: READ_ERROR });
  assert.equal(storage.writes, 1);
});
