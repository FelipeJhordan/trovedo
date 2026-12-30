import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { newId } from '../domain/id';
import type { Task } from '../domain/types';
import { accessToken, connectGoogle, googleAvailable, revokeGoogle } from './googleAuth';
import { coalesce, createSyncState, syncTasks } from './googleSync';
import { createApi, GoogleApiError } from './googleTasksApi';
import type { createRepository } from './repository';

const DEBOUNCE_MS = 3000;

const state = createSyncState(AsyncStorage);
const api = createApi({ fetch: (url, init) => fetch(url, init), token: accessToken });

export interface GoogleStatus {
  available: boolean;
  connected: boolean;
  busy: boolean;
  needsReconnect: boolean;
  message: string | null;
}

function describe(error: unknown): string {
  if (error instanceof GoogleApiError) {
    if (error.kind === 'auth') return 'O acesso ao Google expirou.';
    if (error.kind === 'network') return 'Sem conexão. A sincronização fica para depois.';
    return 'O Google não respondeu. A sincronização fica para depois.';
  }
  return 'Não foi possível sincronizar.';
}

export function useGoogleSync(
  ready: boolean,
  tasks: Task[],
  repository: ReturnType<typeof createRepository>,
  onTasks: (tasks: Task[]) => void,
) {
  const [status, setStatus] = useState<GoogleStatus>({
    available: googleAvailable,
    connected: false,
    busy: false,
    needsReconnect: false,
    message: null,
  });
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  // sincronizar, desconectar e restaurar nunca correm ao mesmo tempo
  const exclusive = useCallback(<T,>(job: () => Promise<T>): Promise<T> => {
    const result = queue.current.then(job, job);
    queue.current = result.catch(() => {});
    return result;
  }, []);

  const sync = useMemo(
    () =>
      coalesce(() =>
        exclusive(async () => {
          const { connected } = await state.load();
          setStatus((s) => ({ ...s, connected }));
          if (!connected) return;
          setStatus((s) => ({ ...s, busy: true }));
          try {
            const { changedLocal, failed } = await syncTasks({ api, repository, state, newId });
            if (changedLocal) onTasks(await repository.read('tasks'));
            const message = failed ? `Sincronizado; o Google recusou ${failed} item(ns).` : 'Sincronizado.';
            setStatus((s) => ({ ...s, busy: false, needsReconnect: false, message }));
          } catch (error) {
            // parte pode ter sido aplicada antes da falha
            await repository.read('tasks').then(onTasks, () => {});
            const needsReconnect = error instanceof GoogleApiError && error.kind === 'auth';
            setStatus((s) => ({ ...s, busy: false, needsReconnect, message: describe(error) }));
          }
        }),
      ),
    [exclusive, repository, onTasks],
  );

  const syncNow = useCallback(() => {
    if (!googleAvailable) return;
    sync().catch(() => console.warn('Não foi possível sincronizar com o Google.'));
  }, [sync]);

  // ao abrir e, com um respiro, depois de cada alteração
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(syncNow, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [ready, tasks, syncNow]);

  useEffect(() => {
    if (!ready) return;
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') syncNow();
    });
    return () => subscription.remove();
  }, [ready, syncNow]);

  const connect = useCallback(async () => {
    if (!(await connectGoogle())) return;
    await exclusive(async () => state.save({ ...(await state.load()), connected: true }));
    setStatus((s) => ({ ...s, connected: true, needsReconnect: false, message: null }));
    syncNow();
  }, [exclusive, syncNow]);

  const disconnect = useCallback(
    () =>
      exclusive(async () => {
        const revoked = await revokeGoogle();
        await state.save({ connected: false, links: {} });
        const message = revoked ? null : 'Desconectado. Remova o acesso também na sua Conta Google.';
        setStatus((s) => ({ ...s, connected: false, needsReconnect: false, message }));
      }),
    [exclusive],
  );

  /** Restauração: o vínculo é apagado antes, para nada ser excluído no Google. */
  const replacingData = useCallback(
    (replace: () => Promise<void>) =>
      exclusive(async () => {
        await state.save({ ...(await state.load()), links: {} });
        await replace();
      }),
    [exclusive],
  );

  return { status, connect, disconnect, syncNow, replacingData };
}
