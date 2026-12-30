// Puro: mapeamento entre Trovedo e Google Tasks e plano de sincronização.
import { completeOccurrence } from './recurrence.ts';
import type { Task } from './types.ts';

export interface RemoteTask {
  id: string;
  title?: string;
  notes?: string;
  /** RFC 3339; o Google guarda só a data */
  due?: string;
  status?: 'needsAction' | 'completed';
  deleted?: boolean;
}

/** Os únicos campos que os dois lados guardam. */
export interface Snapshot {
  title: string;
  notes: string;
  due: string | null;
  done: boolean;
}

export interface Link {
  googleId: string;
  /** último valor sincronizado */
  base: Snapshot;
}

export type Links = Record<string, Link>;

export interface RemoteBody {
  title?: string;
  notes?: string;
  due?: string | null;
  status?: 'needsAction' | 'completed';
  completed?: null;
}

export type SyncOp =
  | { type: 'link'; taskId: string; googleId: string; base: Snapshot }
  | { type: 'createLocal'; googleId: string; base: Snapshot }
  | { type: 'createRemote'; taskId: string; body: RemoteBody; base: Snapshot }
  | {
      type: 'sync';
      taskId: string;
      googleId: string;
      /** o que o Google tem agora: gravar depois da parte local e antes do envio */
      remoteBase: Snapshot;
      apply?: Partial<Snapshot>;
      /** concluir pela regra de recorrência, em vez de só marcar */
      complete?: boolean;
      push?: RemoteBody;
      base: Snapshot;
    }
  | { type: 'deleteLocal'; taskId: string }
  | { type: 'deleteRemote'; taskId: string; googleId: string }
  | { type: 'unlink'; taskId: string };

const FIELDS = ['title', 'notes', 'due', 'done'] as const;

export function fromRemote(remote: RemoteTask): Snapshot {
  return {
    title: (remote.title ?? '').trim().slice(0, 80),
    notes: (remote.notes ?? '').slice(0, 2000),
    // sem converter fuso: a data vem como meia-noite UTC
    due: remote.due ? remote.due.slice(0, 10) : null,
    done: remote.status === 'completed',
  };
}

const fromLocal = ({ title, notes, due, done }: Task): Snapshot => ({ title, notes, due, done });

export function toRemote(values: Partial<Snapshot>): RemoteBody {
  const body: RemoteBody = {};
  if (values.title !== undefined) body.title = values.title;
  if (values.notes !== undefined) body.notes = values.notes;
  if (values.due !== undefined) body.due = values.due && `${values.due}T00:00:00.000Z`;
  if (values.done === true) body.status = 'completed';
  if (values.done === false) {
    body.status = 'needsAction';
    body.completed = null;
  }
  return body;
}

/** Aplica o que veio do Google, mantendo o que só existe no Trovedo. */
export function applyRemote(task: Task, changes: Partial<Snapshot>): Task {
  const next = { ...task, ...changes };
  if (changes.due === undefined || changes.due === task.due) return next;
  // sem data não há horário nem repetição
  if (changes.due === null) return { ...next, dueTime: null, repeat: 'none', repeatDay: null };
  return { ...next, repeatDay: task.repeat === 'none' ? null : Number(changes.due.slice(8)) };
}

export function newTask(id: string, values: Snapshot, createdAt: number): Task {
  return { id, ...values, dueTime: null, priority: 'medium', repeat: 'none', repeatDay: null, createdAt };
}

function syncLinked(task: Task, link: Link, remote: RemoteTask | undefined, now: Date): SyncOp | null {
  const local = fromLocal(task);
  // Ausente da lista não é excluída: tratamos como sem mudança.
  const current = remote ? fromRemote(remote) : link.base;
  // título vazio no Google não apaga o local, que é obrigatório
  const remoteBase = current.title ? current : { ...current, title: link.base.title };

  const apply: Partial<Snapshot> = {};
  const push: Partial<Snapshot> = {};
  const base: Snapshot = { ...link.base };
  for (const field of FIELDS) {
    const remoteChanged = remoteBase[field] !== link.base[field];
    const value = remoteChanged ? remoteBase[field] : local[field];
    // no mesmo campo, vale o Google
    if (value !== local[field]) Object.assign(apply, { [field]: value });
    if (!remoteChanged && value !== link.base[field]) Object.assign(push, { [field]: value });
    Object.assign(base, { [field]: value });
  }

  let complete = false;
  const { done: remoteDone, ...rest } = apply;
  const updated = applyRemote(task, rest);
  // se o Google também tirou a data, deixou de ser série: conclui como tarefa comum
  if (remoteDone === true && updated.repeat !== 'none') {
    complete = true;
    delete apply.done;
    const [series] = completeOccurrence([updated], task.id, '', now);
    Object.assign(base, { due: series.due, done: false });
    Object.assign(push, { due: series.due, done: false });
  }

  const hasApply = Object.keys(apply).length > 0;
  const hasPush = Object.keys(push).length > 0;
  if (!hasApply && !hasPush && !complete && FIELDS.every((f) => base[f] === link.base[f])) return null;
  return {
    type: 'sync',
    taskId: task.id,
    googleId: link.googleId,
    remoteBase,
    ...(hasApply && { apply }),
    ...(complete && { complete }),
    ...(hasPush && { push: toRemote(push) }),
    base,
  };
}

const matchKey = (s: Snapshot) => JSON.stringify([s.title, s.due, s.done]);

/** Decide o que fazer; não grava nem chama a rede. */
export function planSync(
  tasks: Task[],
  remotes: RemoteTask[],
  links: Links,
  now: Date = new Date(),
): SyncOp[] {
  const ops: SyncOp[] = [];
  const remoteById = new Map(remotes.map((remote) => [remote.id, remote]));
  const taskIds = new Set(tasks.map((task) => task.id));
  const linkedRemotes = new Set(Object.values(links).map((link) => link.googleId));

  for (const [taskId, link] of Object.entries(links)) {
    if (taskIds.has(taskId)) continue;
    const remote = remoteById.get(link.googleId);
    ops.push(
      remote?.deleted
        ? { type: 'unlink', taskId }
        : { type: 'deleteRemote', taskId, googleId: link.googleId },
    );
  }

  // Sem vínculo dos dois lados: mesmo título, data e estado são a mesma tarefa.
  const unlinked = new Map<string, RemoteTask[]>();
  for (const remote of remotes) {
    if (remote.deleted || linkedRemotes.has(remote.id) || !fromRemote(remote).title) continue;
    const key = matchKey(fromRemote(remote));
    unlinked.set(key, [...(unlinked.get(key) ?? []), remote]);
  }

  for (const task of tasks) {
    const link = links[task.id];
    if (link) {
      const remote = remoteById.get(link.googleId);
      if (remote?.deleted) ops.push({ type: 'deleteLocal', taskId: task.id });
      else {
        const op = syncLinked(task, link, remote, now);
        if (op) ops.push(op);
      }
      continue;
    }
    const local = fromLocal(task);
    const match = unlinked.get(matchKey(local))?.shift();
    if (match) {
      // base = Google: notas diferentes sobem na próxima rodada
      ops.push({ type: 'link', taskId: task.id, googleId: match.id, base: fromRemote(match) });
    } else if (!task.done) {
      ops.push({ type: 'createRemote', taskId: task.id, body: toRemote(local), base: local });
    }
  }

  // Só pendentes entram; o histórico do Google fica lá.
  for (const remote of [...unlinked.values()].flat()) {
    const base = fromRemote(remote);
    if (!base.done) ops.push({ type: 'createLocal', googleId: remote.id, base });
  }
  return ops;
}
