## Context

O Trovedo é local: telas → `store.tsx` → `repository.ts` (AsyncStorage). Não há servidor nem identificador remoto. `Task` tem `due`, `dueTime`, `priority`, `repeat`.

Limites da API (documentação consultada em 30/12/2026):
- `due` guarda só a data; o horário é descartado e não pode ser lido.
- Não há campo de prioridade nem de recorrência.
- Título até 1024 caracteres, notas até 8192.
- `tasks.list` pagina em até 100; concluídas pelos apps do Google exigem `showHidden`.
- A referência não traz webhook; a sincronização é por consulta.
- Cota de cortesia: 50.000 consultas por dia.

## Goals / Non-Goals

**Goals:** duas vias, sem servidor, sem segredo no app. **Non-Goals:** segundo plano, várias listas, subtarefas.

## Decisions

### Autenticação
`AuthorizationClient` do Android em um módulo Expo local (`modules/google-auth`), com `authorize()` e `revoke()`. O Google Play Services guarda a concessão e devolve um token de acesso (1 h) sem interação; o app não vê refresh token nem usa client secret, e o token fica só em memória.
Alternativas: fluxo por navegador com esquema próprio (bloqueado por padrão para clientes Android novos); `@react-native-google-signin` gratuito (usa SDK legado); servidor com refresh token (custo e dados fora do aparelho).

### Configuração
| Item | Onde | Observação |
|---|---|---|
| `CLIENT_ID` | Console do Google, cliente Android | Identificado por pacote `app.trovedo.mobile` + SHA-1; o código não precisa dele |
| `CLIENT_SECRET` | Não existe | Não pode ir num APK |
| `REDIRECT_URI` | Não usado | A resposta volta pelo Play Services |

No CI: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` como segredos do GitHub.

### Mapeamento
| Trovedo | Google | Regra |
|---|---|---|
| `title` | `title` | Entrada cortada em 80 |
| `notes` | `notes` | Entrada cortada em 2000 |
| `due` | `due` = `AAAA-MM-DDT00:00:00.000Z` | Ler os 10 primeiros caracteres, sem converter fuso |
| `dueTime` | — | Local; apagado se a data for removida |
| `done` | `status` = `completed` / `needsAction` | |
| `priority` | — | Local; entrada = média |
| `repeat`, `repeatDay` | — | Local; a série usa uma única tarefa remota |

### Estado de vínculo
Chave própria `trovedo:google-tasks`, fora do backup: `{ links: { [taskId]: { googleId, base: { title, notes, due, done } } } }`. `base` é o último valor sincronizado: comparar com ele mostra quem mudou, sem alterar o tipo `Task`. Vínculo sem tarefa local significa exclusão local. Tarefa concluída sem vínculo não sobe, o que cobre as cópias de histórico. O vínculo é gravado após cada operação remota, para uma falha no meio não repetir o que já foi feito.

### Ciclo
1. Listar tudo de `@default` (`showCompleted`, `showHidden`, `showDeleted`, 100 por página). Lista completa em vez de `updatedMin`: simples e suficiente para uso pessoal.
2. Função pura `planSync(locais, remotas, vínculos)` devolve as operações.
3. Aplicar: locais pela fila do repositório; remotas em série.
Uma sincronização por vez; pedidos durante ela viram uma única repetição. Importação inicial traz só pendentes.

### Erros
401: autorizar de novo uma vez. 429, 403 de limite, 5xx e rede: 1, 2, 4, 8, 16 s com variação aleatória, respeitando `Retry-After`. `insert` sem resposta ou com 5xx não é repetido na hora: o pareamento da próxima rodada resolve. 404 ao alterar: desfaz o vínculo. Demais 4xx: pula o item e segue. Log sem título, notas ou token.

### Arquivos
| Arquivo | Ação |
|---|---|
| `src/domain/googleTasks.ts` | novo: mapeamento e `planSync` |
| `src/data/googleTasksApi.ts` | novo: REST com repetição; `fetch` e token injetados |
| `src/data/googleSync.ts` | novo: orquestra e guarda o vínculo |
| `src/data/googleAuth.ts` | novo; o módulo é nulo fora do Android |
| `modules/google-auth/` | novo: módulo Kotlin |
| `src/components/GoogleSyncSection.tsx` | novo |
| `src/app/settings.tsx`, `src/data/store.tsx` | alterar |
| `src/data/useGoogleSync.ts` | novo: gatilhos, estado da tela e vínculo apagado ao restaurar |
| `.github/workflows/android-check.yml` | compila o módulo no PR |
| `.github/workflows/apk-release.yml`, `app.json` | chave própria e módulo |
| `tests/googleTasks.test.ts`, `tests/googleTasksApi.test.ts` | novos |

### Exemplos de teste
```ts
test('horário local sobrevive à mudança de data no Google', () => {
  const task = { ...base, due: '2027-01-05', dueTime: '14:30' };
  const merged = applyRemote(task, { due: '2027-01-08' });
  assert.deepEqual([merged.due, merged.dueTime], ['2027-01-08', '14:30']);
});

test('resposta perdida não duplica', () => {
  const plan = planSync([local('Pagar luz', '2027-01-05')], [remote('g1', 'Pagar luz', '2027-01-05')], {});
  assert.deepEqual(plan.map((op) => op.type), ['link']);
});

test('429 é repetido com espera crescente', async () => {
  const waits: number[] = [];
  const api = createApi({ fetch: replies(429, 429, 200), token: async () => 't', sleep: async (ms) => { waits.push(ms); }, random: () => 0 });
  await api.list();
  assert.deepEqual(waits, [1000, 2000]);
});
```

## Risks / Trade-offs

- [Chave de depuração é pública: outro app poderia se passar pelo Trovedo] → chave própria antes de registrar o cliente.
- [Troca de chave impede atualizar por cima] → exportar backup, desinstalar, instalar, restaurar.
- [Projeto OAuth em "Testing": refresh token expira em 7 dias; efeito sobre o `AuthorizationClient` não verificado] → medir por 8 dias; publicar o projeto se pedir consentimento de novo.
- [Exclusão no Google apaga no Trovedo] → só com `deleted: true`, nunca por ausência na lista.
- [Classificação do escopo para verificação não confirmada] → conferir no Console; uso pessoal com usuário de teste.

## Open Questions

- Excluir deve propagar nos dois sentidos? O plano assume que sim.
