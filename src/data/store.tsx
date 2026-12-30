import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';

import { validatePurchase, validateSubscription } from '../domain/finance';
import { newId } from '../domain/id';
import { validateMemory } from '../domain/memories';
import { completeOccurrence } from '../domain/recurrence';
import {
  DEFAULT_SETTINGS,
  MAX_REMINDERS,
  parseSettings,
  planCancelReminders,
  planReminders,
} from '../domain/reminders';
import { validateTask } from '../domain/tasks';
import type {
  FieldErrors,
  Memory,
  MemoryInput,
  Purchase,
  PurchaseInput,
  Settings,
  Subscription,
  SubscriptionInput,
  Task,
  TaskInput,
} from '../domain/types';
import { exportBackup, restoreBackup, type PickedBackup } from './backup';
import { removePhoto } from './photos';
import {
  getPermission,
  remindersSupported,
  requestPermission,
  syncReminders,
  type ReminderPermission,
} from './reminders';
import { createRepository, READ_ERROR } from './repository';
import { loadSettings, storeSettings } from './settings';
import { useGoogleSync } from './useGoogleSync';

type SaveResult<I> = { ok: true } | { ok: false; errors: FieldErrors<I> };

interface State {
  status: 'loading' | 'ready' | 'error';
  errorMessage: string | null;
  memories: Memory[];
  tasks: Task[];
  purchases: Purchase[];
  subscriptions: Subscription[];
  settings: Settings;
}

interface Store extends State {
  google: Pick<ReturnType<typeof useGoogleSync>, 'status' | 'connect' | 'disconnect' | 'syncNow'>;
  permission: ReminderPermission;
  reminderError: string | null;
  saveSettings(next: Settings): Promise<void>;
  saveMemory(id: string, input: MemoryInput): Promise<SaveResult<MemoryInput>>;
  saveTask(id: string, input: TaskInput): Promise<SaveResult<TaskInput>>;
  deleteMemory(id: string): Promise<void>;
  deleteTask(id: string): Promise<void>;
  toggleFavorite(id: string): Promise<void>;
  toggleTask(id: string): Promise<void>;
  savePurchase(id: string, input: PurchaseInput): Promise<SaveResult<PurchaseInput>>;
  saveSubscription(id: string, input: SubscriptionInput): Promise<SaveResult<SubscriptionInput>>;
  deletePurchase(id: string): Promise<void>;
  deleteSubscription(id: string): Promise<void>;
  exportData(): Promise<void>;
  restoreData(backup: PickedBackup): Promise<void>;
}

const repository = createRepository(AsyncStorage);
const REMINDER_ERROR = 'Não foi possível criar o aviso. Seus dados continuam salvos.';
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
    purchases: [],
    subscriptions: [],
    settings: DEFAULT_SETTINGS,
  });
  const [permission, setPermission] = useState<ReminderPermission>('undetermined');
  const [reminderError, setReminderError] = useState<string | null>(null);
  const latest = useRef({
    tasks: state.tasks,
    subscriptions: state.subscriptions,
    settings: state.settings,
  });
  const reminderQueue = useRef<Promise<void>>(Promise.resolve());

  // Pedidos de permissão e sincronizações em fila; a falha vira aviso na tela, não erro de salvamento.
  const enqueueReminders = useCallback((job: () => Promise<void>) => {
    if (!remindersSupported) return;
    reminderQueue.current = reminderQueue.current.then(job).catch(() => {
      console.warn('Não foi possível atualizar os avisos de lembrete.');
      setReminderError(REMINDER_ERROR);
    });
  }, []);

  const reconcile = useCallback(
    (canAsk: boolean) => {
      enqueueReminders(async () => {
        const plan = () => {
          const { tasks, subscriptions, settings } = latest.current;
          const now = new Date();
          // os dois tipos dividem o limite do sistema, os mais próximos primeiro
          return [...planReminders(tasks, settings, now), ...planCancelReminders(subscriptions, now)]
            .sort((a, b) => a.date.getTime() - b.date.getTime())
            .slice(0, MAX_REMINDERS);
        };
        let current = await getPermission();
        if (canAsk && current === 'undetermined' && plan().length > 0) {
          current = await requestPermission();
        }
        setPermission(current);
        await syncReminders(current === 'granted' ? plan() : []);
        setReminderError(null);
      });
    },
    [enqueueReminders],
  );

  useEffect(() => {
    let active = true;
    Promise.all([
      repository.read('memories'),
      repository.read('tasks'),
      repository.read('purchases'),
      repository.read('subscriptions'),
      loadSettings(),
    ]).then(
      ([memories, tasks, purchases, subscriptions, settings]) => {
        if (active) {
          setState({
            status: 'ready',
            errorMessage: null,
            memories,
            tasks,
            purchases,
            subscriptions,
            settings,
          });
        }
      },
      () => {
        if (active) setState((s) => ({ ...s, status: 'error', errorMessage: READ_ERROR }));
      },
    );
    return () => {
      active = false;
    };
  }, []);

  const { status, tasks, subscriptions, settings } = state;

  useEffect(() => {
    if (status !== 'ready') return;
    latest.current = { tasks, subscriptions, settings };
    reconcile(true);
  }, [status, tasks, subscriptions, settings, reconcile]);

  // Ao voltar ao app a permissão pode ter mudado nos ajustes do sistema; aqui nunca se pede.
  useEffect(() => {
    if (status !== 'ready') return;
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') reconcile(false);
    });
    return () => subscription.remove();
  }, [status, reconcile]);

  const applySynced = useCallback((synced: Task[]) => setState((s) => ({ ...s, tasks: synced })), []);
  const { replacingData, status: googleStatus, connect, disconnect, syncNow } = useGoogleSync(
    status === 'ready',
    tasks,
    repository,
    applySynced,
  );
  const google = useMemo(
    () => ({ status: googleStatus, connect, disconnect, syncNow }),
    [googleStatus, connect, disconnect, syncNow],
  );

  const actions = useMemo(() => {
    const assertReady = () => {
      if (status !== 'ready') {
        throw new Error(status === 'error' ? READ_ERROR : 'Os dados ainda estão carregando.');
      }
    };
    const setMemories = (memories: Memory[]) => setState((s) => ({ ...s, memories }));
    const setTasks = (tasks: Task[]) => setState((s) => ({ ...s, tasks }));

    return {
      async exportData() {
        assertReady();
        await exportBackup(repository);
      },
      async restoreData(backup: PickedBackup) {
        assertReady();
        await replacingData(() => restoreBackup(repository, backup));
        const [memories, tasks, purchases, subscriptions, settings] = await Promise.all([
          repository.read('memories'),
          repository.read('tasks'),
          repository.read('purchases'),
          repository.read('subscriptions'),
          loadSettings(),
        ]);
        // a mudança de estado reagenda os lembretes
        setState((s) => ({ ...s, memories, tasks, purchases, subscriptions, settings }));
      },
      async saveSettings(next: Settings) {
        assertReady();
        const value = parseSettings(next);
        await storeSettings(value);
        // Enfileirado antes da sincronização disparada pela mudança de estado.
        if (value.remindersEnabled && !latest.current.settings.remindersEnabled) {
          enqueueReminders(async () => {
            if ((await getPermission()) !== 'granted') setPermission(await requestPermission());
          });
        }
        setState((s) => ({ ...s, settings: value }));
      },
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
          // mesma data: mantém o dia de referência (ex.: 31 mostrado como 28/02)
          repeatDay:
            existing?.due === result.value.due && existing.repeat === result.value.repeat
              ? existing.repeatDay
              : result.value.repeatDay,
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
        const copyId = newId();
        setTasks(
          await repository.update('tasks', (list) => {
            const task = list.find((item) => item.id === id);
            if (!task) return list;
            if (!task.done && task.repeat !== 'none') return completeOccurrence(list, id, copyId);
            return list.map((item) => (item.id === id ? { ...item, done: !item.done } : item));
          }),
        );
      },
      async savePurchase(id: string, input: PurchaseInput): Promise<SaveResult<PurchaseInput>> {
        assertReady();
        const result = validatePurchase(input);
        if (!result.ok) return { ok: false, errors: result.errors };
        const { list } = await repository.upsert('purchases', id, (existing) => ({
          ...result.value,
          id,
          createdAt: existing?.createdAt ?? Date.now(),
        }));
        setState((s) => ({ ...s, purchases: list }));
        return { ok: true };
      },
      async saveSubscription(
        id: string,
        input: SubscriptionInput,
      ): Promise<SaveResult<SubscriptionInput>> {
        assertReady();
        const result = validateSubscription(input);
        if (!result.ok) return { ok: false, errors: result.errors };
        const { list } = await repository.upsert('subscriptions', id, (existing) => ({
          ...result.value,
          id,
          createdAt: existing?.createdAt ?? Date.now(),
        }));
        setState((s) => ({ ...s, subscriptions: list }));
        return { ok: true };
      },
      async deletePurchase(id: string) {
        assertReady();
        const { list } = await repository.remove('purchases', id);
        setState((s) => ({ ...s, purchases: list }));
      },
      async deleteSubscription(id: string) {
        assertReady();
        const { list } = await repository.remove('subscriptions', id);
        setState((s) => ({ ...s, subscriptions: list }));
      },
    };
  }, [status, enqueueReminders, replacingData]);

  const value = useMemo(
    () => ({ ...state, permission, reminderError, google, ...actions }),
    [state, permission, reminderError, google, actions],
  );

  return <StoreContext value={value}>{children}</StoreContext>;
}

export function useStore(): Store {
  const store = use(StoreContext);
  if (!store) throw new Error('useStore precisa estar dentro de StoreProvider.');
  return store;
}
