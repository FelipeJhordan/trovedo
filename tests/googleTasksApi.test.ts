import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createApi, GoogleApiError } from '../src/data/googleTasksApi.ts';

type Reply = number | 'offline' | Response;

function setup(...replies: Reply[]) {
  const calls: { url: string; init: RequestInit }[] = [];
  const waits: number[] = [];
  const logs: string[] = [];
  const tokens: boolean[] = [];
  const api = createApi({
    fetch: async (url, init) => {
      calls.push({ url: String(url), init: init! });
      const reply = replies.shift() ?? 200;
      if (reply === 'offline') throw new TypeError('Network request failed');
      if (typeof reply !== 'number') return reply;
      return new Response(reply === 204 ? null : '{}', { status: reply });
    },
    token: async (refresh = false) => {
      tokens.push(refresh);
      return refresh ? 'novo' : 'antigo';
    },
    sleep: async (ms) => void waits.push(ms),
    random: () => 0,
    log: (message) => logs.push(message),
  });
  return { api, calls, waits, logs, tokens };
}

const failsWith = (kind: GoogleApiError['kind']) => (error: unknown) =>
  error instanceof GoogleApiError && error.kind === kind;

test('lista todas as páginas, com concluídas, ocultas e excluídas', async () => {
  const page = (body: object) => new Response(JSON.stringify(body));
  const { api, calls } = setup(page({ items: [{ id: 'a' }], nextPageToken: 'p2' }), page({ items: [{ id: 'b' }] }));
  assert.deepEqual((await api.list()).map((t) => t.id), ['a', 'b']);
  assert.match(calls[0].url, /@default.*showCompleted=true&showHidden=true&showDeleted=true$/);
  assert.match(calls[1].url, /pageToken=p2/);
});

test('429 é repetido com espera crescente', async () => {
  const { api, waits } = setup(429, 429, 200);
  await api.list();
  assert.deepEqual(waits, [1000, 2000]);
});

test('desiste depois de 5 repetições', async () => {
  const { api, calls, waits } = setup(503, 503, 503, 503, 503, 503);
  await assert.rejects(api.list(), failsWith('unavailable'));
  assert.equal(calls.length, 6);
  assert.deepEqual(waits, [1000, 2000, 4000, 8000, 16000]);
});

test('Retry-After maior que a espera é respeitado', async () => {
  const { api, waits } = setup(new Response('', { status: 429, headers: { 'Retry-After': '7' } }), 200);
  await api.list();
  assert.deepEqual(waits, [7000]);
});

test('403 de limite é repetido; 403 de permissão não', async () => {
  const limit = new Response('{"reason":"userRateLimitExceeded"}', { status: 403 });
  const ok = setup(limit, 200);
  await ok.api.list();
  assert.equal(ok.calls.length, 2);
  const denied = setup(403);
  await assert.rejects(denied.api.list(), failsWith('rejected'));
  assert.equal(denied.calls.length, 1);
});

test('401 renova o token uma vez', async () => {
  const { api, calls, tokens } = setup(401, 200);
  await api.list();
  assert.deepEqual(tokens, [false, true]);
  assert.equal((calls[1].init.headers as Record<string, string>).Authorization, 'Bearer novo');
  await assert.rejects(setup(401, 401).api.list(), failsWith('auth'));
});

test('criação sem resposta ou com erro do servidor não é repetida', async () => {
  for (const reply of ['offline', 500] as const) {
    const { api, calls } = setup(reply);
    await assert.rejects(api.insert({ title: 'x' }), GoogleApiError);
    assert.equal(calls.length, 1);
  }
  const limited = setup(429, 200);
  await limited.api.insert({ title: 'x' });
  assert.equal(limited.calls.length, 2);
});

test('sem rede em leitura: repete e informa', async () => {
  const { api } = setup('offline', 'offline', 'offline', 'offline', 'offline', 'offline');
  await assert.rejects(api.list(), failsWith('network'));
});

test('excluir o que já não existe é sucesso; alterar não', async () => {
  await setup(404).api.remove('g1');
  await setup(204).api.remove('g1');
  await assert.rejects(setup(404).api.patch('g1', {}), failsWith('not-found'));
});

test('log não leva conteúdo nem token', async () => {
  const { api, logs } = setup(400);
  await assert.rejects(api.patch('g1', { title: 'segredo' }), failsWith('rejected'));
  assert.equal(logs.length, 1);
  assert.doesNotMatch(logs.join(), /segredo|antigo|g1/);
});
