## Context

Projeto gerado com `create-expo-app` (Expo SDK 58, TypeScript). O `AGENTS.md` exige Expo Router, instalação via `npx @expo/agent-cli install`, consulta à documentação da versão e `typecheck` + `lint` antes de concluir.

## Goals / Non-Goals

**Goals:** cumprir os cenários das specs com poucas dependências, rodando no Expo Go.

**Non-Goals:** backend, autenticação, sincronização, notificações, biblioteca de UI.

## Decisions

- **Estrutura:** rotas em `src/app/`; componentes em `src/components/`; regras puras em `src/domain/`; persistência em `src/data/`.
- **Navegação:** abas do Expo Router; formulários como telas modais (`memory/[id]`, `task/[id]`).
- **Persistência:** AsyncStorage, uma chave por coleção, com versão de esquema. SQLite seria excesso para o volume esperado; a camada `src/data/` permite trocar depois.
- **Estado:** um contexto React como única fonte; grava antes de atualizar a tela.
- **Fotos:** `expo-image-picker` e cópia para o diretório de documentos com `expo-file-system`; o registro guarda só o caminho relativo.
- **Datas:** texto `AAAA-MM-DD` no fuso local; entrada `DD/MM/AAAA` com atalhos, sem biblioteca de calendário.
- **Layout:** grade própria de 2 colunas, espaçamento em múltiplos de 8.
- **Testes:** `node --test` sobre `src/domain/` e `src/data/` (armazenamento injetado). Telas verificadas no navegador (web) e, pela pessoa dona, no celular.
- **Contratos entre módulos:** `src/domain/` é puro; `src/data/store.tsx` expõe `useStore()` (salvar é upsert pelo id gerado ao abrir o formulário, o que impede duplicação); telas não acessam o armazenamento direto.
- **Dados ilegíveis:** uma coleção com item inválido ou versão desconhecida é recusada inteira, sem gravar.
- **Fotos órfãs:** falha ao apagar arquivo antigo é tolerada; a alteração do registro permanece.
- **Entrada de data:** somente `DD/MM/AAAA`; textos são aparados. Empates de ordem usam a criação (lembrança mais nova, tarefa mais antiga primeiro).

## Segurança

Não há servidor nem múltiplos usuários, logo não há autorização por tenant nem segredos. Entradas são validadas em `src/domain/` e os dados lidos são validados antes do uso. Nenhum conteúdo pessoal vai para log. Os dados ficam sem criptografia no aparelho.

## Risks / Trade-offs

- [Desinstalar o app apaga tudo] → documentar no README; backup fica para outra change.
- [Web usado só para verificação, fotos se comportam diferente] → validar fotos no celular.
- [SDK 58 recente pode não abrir no Expo Go instalado] → conferir com `npx @expo/agent-cli status`.
- [Nome "Trovedo": não encontrado em lojas, npm ou GitHub, mas o domínio .com está registrado] → checar registro de marca antes de publicar em loja.
- [`LICENSE` do template tem copyright da Expo] → remover; licença própria é decisão da pessoa dona.
