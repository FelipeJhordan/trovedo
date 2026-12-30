import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createRepository, STORAGE_KEYS, WRITE_ERROR } from '../src/data/repository.ts';
import { BACKUP_ERRORS, encodeHeader, parseHeader, readHeader, type Backup } from '../src/domain/backup.ts';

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
  photos: photo ? [{ path: photo, size: 3 }] : [],
});

const serialize = (value: Backup) => new TextDecoder().decode(encodeHeader(value)).trimEnd();
function reader(bytes: Uint8Array, step = 7) {
  let at = 0;
  // devolve pedaços pequenos, como um leitor de arquivo pode fazer
  return async (length: number) => bytes.slice(at, (at += Math.min(length, step)));
}

test('cabeçalho vai e volta e aponta o começo das fotos', async () => {
  const header = encodeHeader(backup());
  const file = new Uint8Array([...header, 1, 2, 3]);
  for (const step of [7, 65536]) {
    assert.deepEqual(await readHeader(reader(file, step), file.length), { backup: backup(), offset: header.length });
  }
});

test('recusa arquivo cortado, com sobra ou sem fim de linha', async () => {
  const header = encodeHeader(backup());
  for (const extra of [[1, 2], [1, 2, 3, 4]]) {
    const file = new Uint8Array([...header, ...extra]);
    await assert.rejects(readHeader(reader(file), file.length), { message: BACKUP_ERRORS.photo });
  }
  const cut = header.slice(0, 20);
  await assert.rejects(readHeader(reader(cut), cut.length), { message: BACKUP_ERRORS.unreadable });
});

test('tarefa de backup antigo volta sem repetição e a repetida é preservada', () => {
  const old = { id: 't1', title: 'x', notes: '', due: null, priority: 'low', done: false, createdAt: 1 };
  const weekly = { ...old, id: 't2', due: '2027-01-02', repeat: 'weekly', repeatDay: 2 };
  const file = serialize({ ...backup(), data: { ...backup().data, tasks: [old, weekly] as never } });
  const [first, second] = parseHeader(file).data.tasks;
  assert.deepEqual([first.repeat, first.repeatDay, second.repeat, second.repeatDay], ['none', null, 'weekly', 2]);
});

test('recusa estranho, mais novo, item inválido e foto fora da pasta', () => {
  assert.throws(() => parseHeader('oi'), { message: BACKUP_ERRORS.unreadable });
  assert.throws(() => parseHeader('{"app":"outro","version":1}'), { message: BACKUP_ERRORS.unreadable });
  assert.throws(() => parseHeader('{"app":"trovedo","version":2}'), { message: BACKUP_ERRORS.newer });
  const broken = backup();
  broken.data.purchases[0].cents = -1;
  assert.throws(() => parseHeader(serialize(broken)), { message: BACKUP_ERRORS.unreadable });
  for (const path of ['photos/../x', '../x', 'photos/a/b.jpg']) {
    assert.throws(() => parseHeader(serialize(backup(path))), { message: BACKUP_ERRORS.photo }, path);
  }
  assert.throws(() => parseHeader(serialize({ ...backup(), photos: [] })), { message: BACKUP_ERRORS.photo });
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
