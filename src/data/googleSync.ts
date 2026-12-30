// Puro (sem React/Expo): API, repositório e armazenamento do vínculo são injetados.
import { applyRemote, newTask, planSync, type Links, type SyncOp } from '../domain/googleTasks.ts';
import { completeOccurrence } from '../domain/recurrence.ts';
import type { Task } from '../domain/types.ts';
import { GoogleApiError, type createApi } from './googleTasksApi.ts';
import type { createRepository, KeyValueStorage } from './repository.ts';

const STATE_KEY = 'trovedo:google-tasks';

export interface SyncState {
  connected: boolean;
  links: Links;
}

export interface SyncResult {
  /** tarefas do Trovedo mudaram: a tela precisa reler */
  changedLocal: boolean;
  /** itens que o Google recusou; os demais foram sincronizados */
  failed: number;
}

export function createSyncState(storage: KeyValueStorage) {
  return {
    async load(): Promise<SyncState> {
      const raw = await storage.getItem(STATE_KEY);
      try {
        const data = raw === null ? null : (JSON.parse(raw) as Partial<SyncState>);
        return { connected: data?.connected === true, links: data?.links ?? {} };
      } catch {
        // o pareamento por título e data refaz o vínculo
        console.warn('Vínculo com o Google ilegível; será refeito.');
        return { connected: false, links: {} };
      }
    },
    save: (state: SyncState) => storage.setItem(STATE_KEY, JSON.stringify(state)),
  };
}

export interface SyncDeps {
  api: ReturnType<typeof createApi>;
  repository: ReturnType<typeof createRepository>;
  state: ReturnType<typeof createSyncState>;
  newId(): string;
  now?(): Date;
}

/** Mudou enquanto a sincronização rodava: fica para a próxima, sem sobrescrever. */
const sameTask = (a: Task, b: Task) =>
  a.title === b.title && a.notes === b.notes && a.due === b.due && a.done === b.done;

export async function syncTasks({ api, repository, state, newId, now = () => new Date() }: SyncDeps): Promise<SyncResult> {
  const saved = await state.load();
  const { links } = saved;
  const remotes = await api.list();
  const tasks = await repository.read('tasks');
  const planned = new Map(tasks.map((task) => [task.id, task]));
  const moment = now();
  const result: SyncResult = { changedLocal: false, failed: 0 };
  // gravado após cada passo: uma falha no meio não repete o que já foi feito
  const persist = () => state.save(saved);

  async function run(op: SyncOp) {
    switch (op.type) {
      case 'unlink':
        delete links[op.taskId];
        break;
      case 'link':
        links[op.taskId] = { googleId: op.googleId, base: op.base };
        break;
      case 'deleteRemote':
        await api.remove(op.googleId);
        delete links[op.taskId];
        break;
      case 'deleteLocal':
        await repository.remove('tasks', op.taskId);
        delete links[op.taskId];
        result.changedLocal = true;
        break;
      case 'createLocal': {
        const id = newId();
        await repository.upsert('tasks', id, () => newTask(id, op.base, moment.getTime()));
        links[id] = { googleId: op.googleId, base: op.base };
        result.changedLocal = true;
        break;
      }
      case 'createRemote': {
        const created = await api.insert(op.body);
        links[op.taskId] = { googleId: created.id, base: op.base };
        break;
      }
      case 'sync': {
        const { apply, complete, push } = op;
        if (apply || complete) {
          let stale = false;
          await repository.update('tasks', (list) => {
            const current = list.find((task) => task.id === op.taskId);
            const before = planned.get(op.taskId);
            if (!current || !before || !sameTask(current, before)) {
              stale = true;
              return list;
            }
            const changed = applyRemote(current, apply ?? {});
            const next = list.map((task) => (task.id === op.taskId ? changed : task));
            return complete ? completeOccurrence(next, op.taskId, newId(), moment) : next;
          });
          if (stale) return;
          result.changedLocal = true;
        }
        links[op.taskId] = { googleId: op.googleId, base: op.remoteBase };
        await persist();
        if (push) await api.patch(op.googleId, push);
        links[op.taskId] = { googleId: op.googleId, base: op.base };
        break;
      }
    }
    await persist();
  }

  for (const op of planSync(tasks, remotes, links, moment)) {
    try {
      await run(op);
    } catch (error) {
      if (!(error instanceof GoogleApiError)) throw error;
      if (error.kind === 'not-found' && 'taskId' in op) {
        delete links[op.taskId];
        await persist();
      } else if (error.kind === 'rejected') result.failed += 1;
      else throw error;
    }
  }
  return result;
}

/** Uma execução por vez; pedidos feitos durante ela viram uma única repetição. */
export function coalesce(job: () => Promise<void>): () => Promise<void> {
  let current: Promise<void> | null = null;
  let again = false;
  return function request() {
    if (current) {
      again = true;
      return current;
    }
    current = (async () => {
      try {
        do {
          again = false;
          await job();
        } while (again);
      } finally {
        current = null;
      }
    })();
    return current;
  };
}
