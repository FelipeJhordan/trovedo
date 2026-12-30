import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createRepository, STORAGE_KEYS, WRITE_ERROR } from '../src/data/repository.ts';
import { BACKUP_ERRORS, parseBackup, serializeBackup, type Backup } from '../src/domain/backup.ts';

const memory = (photo: string | null) => ({
  id: 'm1', title: 'Praia', description: '', date: '2027-01-02', photo, favorite: false, createdAt: 1,
});
const backup = (photo: string | null = 'photos/a.jpg'): Backup => ({
  createdAt: 5,
  data: {
    memories: [memory(photo)], tasks: [], subscriptions: [],
    purchases: [{ id: 'p1', title: 'Fone', cents: 100, date: '2027-01-02', createdAt: 1 }],
  },
  settings: { remindersEnabled: false, leadMinutes: 30 },
  photos: photo ? { [photo]: 'aGVsbG8=' } : {},
});

test('backup vai e volta igual', () => {
  assert.deepEqual(parseBackup(serializeBackup(backup())), backup());
});

test('tarefa de backup antigo volta sem repetição e a repetida é preservada', () => {
  const old = { id: 't1', title: 'x', notes: '', due: null, priority: 'low', done: false, createdAt: 1 };
  const weekly = { ...old, id: 't2', due: '2027-01-02', repeat: 'weekly', repeatDay: 2 };
  const file = serializeBackup({ ...backup(), data: { ...backup().data, tasks: [old, weekly] as never } });
  const [first, second] = parseBackup(file).data.tasks;
  assert.deepEqual([first.repeat, first.repeatDay, second.repeat, second.repeatDay], ['none', null, 'weekly', 2]);
});

test('recusa estranho, mais novo, item inválido e foto fora da pasta', () => {
  assert.throws(() => parseBackup('oi'), { message: BACKUP_ERRORS.unreadable });
  assert.throws(() => parseBackup('{"app":"outro","version":1}'), { message: BACKUP_ERRORS.unreadable });
  assert.throws(() => parseBackup('{"app":"trovedo","version":2}'), { message: BACKUP_ERRORS.newer });
  const broken = backup();
  broken.data.purchases[0].cents = -1;
  assert.throws(() => parseBackup(serializeBackup(broken)), { message: BACKUP_ERRORS.unreadable });
  for (const path of ['photos/../x', '../x', 'photos/a/b.jpg']) {
    assert.throws(() => parseBackup(serializeBackup(backup(path))), { message: BACKUP_ERRORS.photo }, path);
  }
  assert.throws(() => parseBackup(serializeBackup({ ...backup(), photos: {} })), { message: BACKUP_ERRORS.photo });
});

test('falha no meio da restauração mantém os dados anteriores', async () => {
  const old = '{"version":1,"items":[]}';
  const data = new Map([[STORAGE_KEYS.memories, old]]);
  let failing = true;
  const repository = createRepository({
    getItem: async (key) => data.get(key) ?? null,
    setItem: async (key, value) => {
      if (failing && key === STORAGE_KEYS.purchases) {
        failing = false;
        throw new Error('cheio');
      }
      data.set(key, value);
    },
  });
  await assert.rejects(repository.replaceAll(backup(null).data), { message: WRITE_ERROR });
  assert.equal(data.get(STORAGE_KEYS.memories), old);
  assert.deepEqual(await repository.read('tasks'), []);
  await repository.replaceAll(backup(null).data);
  assert.equal((await repository.read('purchases')).length, 1);
});
