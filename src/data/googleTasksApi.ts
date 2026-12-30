// Puro (sem React/Expo): rede, token e espera são injetados.
import type { RemoteBody, RemoteTask } from '../domain/googleTasks.ts';

const BASE_URL = 'https://tasks.googleapis.com/tasks/v1/lists/@default/tasks';
const MAX_RETRIES = 5;
const TIMEOUT_MS = 15_000;

export type GoogleErrorKind = 'auth' | 'not-found' | 'network' | 'unavailable' | 'rejected';

export class GoogleApiError extends Error {
  kind: GoogleErrorKind;
  status: number | null;

  constructor(kind: GoogleErrorKind, operation: string, status: number | null = null) {
    super(`Google Tasks: ${operation} falhou (${status ?? kind})`);
    this.kind = kind;
    this.status = status;
  }
}

export interface ApiDeps {
  fetch: typeof fetch;
  /** `refresh` descarta o token em memória e pede outro sem interação */
  token(refresh?: boolean): Promise<string>;
  sleep?(ms: number): Promise<void>;
  random?(): number;
  /** recebe só operação, código e tentativa: nunca título, notas ou token */
  log?(message: string): void;
}

interface Request {
  operation: string;
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  path?: string;
  body?: RemoteBody;
}

async function isRateLimit(response: Response): Promise<boolean> {
  if (response.status === 429) return true;
  if (response.status !== 403) return false;
  try {
    return /rateLimitExceeded/i.test(await response.text());
  } catch {
    return false;
  }
}

export function createApi({
  fetch: request,
  token,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  random = Math.random,
  log = (message) => console.warn(message),
}: ApiDeps) {
  async function call({ operation, method, path = '', body }: Request): Promise<unknown> {
    // Repetir um insert que talvez tenha chegado criaria outra tarefa.
    const repeatable = method !== 'POST';
    let retries = 0;
    let refreshed = false;
    let access = await token();

    for (;;) {
      let response: Response | null = null;
      const abort = new AbortController();
      const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
      try {
        response = await request(BASE_URL + path, {
          method,
          signal: abort.signal,
          headers: {
            Authorization: `Bearer ${access}`,
            ...(body && { 'Content-Type': 'application/json' }),
          },
          ...(body && { body: JSON.stringify(body) }),
        });
        if (response.ok) return response.status === 204 ? null : await response.json();
      } catch {
        response = null;
      } finally {
        clearTimeout(timer);
      }

      const status = response?.status ?? null;
      log(`Google Tasks: ${operation} ${status ?? 'sem resposta'} (tentativa ${retries + 1})`);

      if (status === 401) {
        if (refreshed) throw new GoogleApiError('auth', operation, status);
        refreshed = true;
        access = await token(true);
        continue;
      }
      if (status === 404) throw new GoogleApiError('not-found', operation, status);

      const limited = response !== null && (await isRateLimit(response));
      const transient = status === null || status >= 500;
      if (!limited && !transient) throw new GoogleApiError('rejected', operation, status);
      const kind = status === null ? 'network' : 'unavailable';
      if ((transient && !repeatable) || retries === MAX_RETRIES) {
        throw new GoogleApiError(kind, operation, status);
      }

      const retryAfter = Number(response?.headers.get('Retry-After')) * 1000 || 0;
      await sleep(Math.max(1000 * 2 ** retries + Math.floor(random() * 500), retryAfter));
      retries += 1;
    }
  }

  return {
    /** Todas as tarefas da lista padrão, inclusive concluídas, ocultas e excluídas. */
    async list(): Promise<RemoteTask[]> {
      const tasks: RemoteTask[] = [];
      let page: string | undefined;
      do {
        const query = new URLSearchParams({
          maxResults: '100',
          showCompleted: 'true',
          showHidden: 'true',
          showDeleted: 'true',
          ...(page && { pageToken: page }),
        });
        const data = (await call({ operation: 'listar', method: 'GET', path: `?${query}` })) as {
          items?: RemoteTask[];
          nextPageToken?: string;
        };
        tasks.push(...(data.items ?? []));
        page = data.nextPageToken;
      } while (page);
      return tasks;
    },
    async insert(body: RemoteBody): Promise<RemoteTask> {
      return (await call({ operation: 'criar', method: 'POST', body })) as RemoteTask;
    },
    async patch(id: string, body: RemoteBody): Promise<RemoteTask> {
      const path = `/${encodeURIComponent(id)}`;
      return (await call({ operation: 'atualizar', method: 'PATCH', path, body })) as RemoteTask;
    },
    /** Já não existir conta como excluída. */
    async remove(id: string): Promise<void> {
      try {
        await call({ operation: 'excluir', method: 'DELETE', path: `/${encodeURIComponent(id)}` });
      } catch (error) {
        if (!(error instanceof GoogleApiError && error.kind === 'not-found')) throw error;
      }
    },
  };
}
