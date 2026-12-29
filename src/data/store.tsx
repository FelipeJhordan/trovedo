import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, use, useEffect, useMemo, useState, type ReactNode } from 'react';

import { validateMemory } from '../domain/memories';
import { validateTask } from '../domain/tasks';
import type { FieldErrors, Memory, MemoryInput, Task, TaskInput } from '../domain/types';
import { removePhoto } from './photos';
import { createRepository, READ_ERROR } from './repository';

type SaveResult<I> = { ok: true } | { ok: false; errors: FieldErrors<I> };

interface State {
  status: 'loading' | 'ready' | 'error';
  errorMessage: string | null;
  memories: Memory[];
  tasks: Task[];
}

interface Store extends State {
  saveMemory(id: string, input: MemoryInput): Promise<SaveResult<MemoryInput>>;
  saveTask(id: string, input: TaskInput): Promise<SaveResult<TaskInput>>;
  deleteMemory(id: string): Promise<void>;
  deleteTask(id: string): Promise<void>;
  toggleFavorite(id: string): Promise<void>;
  toggleTask(id: string): Promise<void>;
}

const repository = createRepository(AsyncStorage);
const StoreContext = createContext<Store | null>(null);

// A alteração já foi gravada: falhar ao apagar o arquivo antigo só deixa um órfão.
async function discardPhoto(photo: string) {
  try {
    await removePhoto(photo);
  } catch {
    console.warn('Não foi possível apagar um arquivo de foto sem uso.');
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({
    status: 'loading',
    errorMessage: null,
    memories: [],
    tasks: [],
  });

  useEffect(() => {
    let active = true;
    Promise.all([repository.read('memories'), repository.read('tasks')]).then(
      ([memories, tasks]) => {
        if (active) setState({ status: 'ready', errorMessage: null, memories, tasks });
      },
      () => {
        if (active) setState((s) => ({ ...s, status: 'error', errorMessage: READ_ERROR }));
      },
    );
    return () => {
      active = false;
    };
  }, []);

  const { status } = state;
  const actions = useMemo(() => {
    const assertReady = () => {
      if (status !== 'ready') {
        throw new Error(status === 'error' ? READ_ERROR : 'Os dados ainda estão carregando.');
      }
    };
    const setMemories = (memories: Memory[]) => setState((s) => ({ ...s, memories }));
    const setTasks = (tasks: Task[]) => setState((s) => ({ ...s, tasks }));

    return {
      async saveMemory(id: string, input: MemoryInput): Promise<SaveResult<MemoryInput>> {
        assertReady();
        const result = validateMemory(input);
        if (!result.ok) return { ok: false, errors: result.errors };
        const { list, previous } = await repository.upsert('memories', id, (existing) => ({
          ...result.value,
          id,
          createdAt: existing?.createdAt ?? Date.now(),
        }));
        setMemories(list);
        if (previous?.photo && previous.photo !== result.value.photo) {
          await discardPhoto(previous.photo);
        }
        return { ok: true };
      },
      async saveTask(id: string, input: TaskInput): Promise<SaveResult<TaskInput>> {
        assertReady();
        const result = validateTask(input);
        if (!result.ok) return { ok: false, errors: result.errors };
        const { list } = await repository.upsert('tasks', id, (existing) => ({
          ...result.value,
          id,
          done: existing?.done ?? false,
          createdAt: existing?.createdAt ?? Date.now(),
        }));
        setTasks(list);
        return { ok: true };
      },
      async deleteMemory(id: string) {
        assertReady();
        const { list, previous } = await repository.remove('memories', id);
        setMemories(list);
        if (previous?.photo) await discardPhoto(previous.photo);
      },
      async deleteTask(id: string) {
        assertReady();
        setTasks((await repository.remove('tasks', id)).list);
      },
      async toggleFavorite(id: string) {
        assertReady();
        setMemories(
          await repository.patch('memories', id, (m) => ({ ...m, favorite: !m.favorite })),
        );
      },
      async toggleTask(id: string) {
        assertReady();
        setTasks(await repository.patch('tasks', id, (t) => ({ ...t, done: !t.done })));
      },
    };
  }, [status]);

  const value = useMemo(() => ({ ...state, ...actions }), [state, actions]);

  return <StoreContext value={value}>{children}</StoreContext>;
}

export function useStore(): Store {
  const store = use(StoreContext);
  if (!store) throw new Error('useStore precisa estar dentro de StoreProvider.');
  return store;
}
