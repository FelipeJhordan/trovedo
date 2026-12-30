## Why

Guardar lembranças e acompanhar tarefas costuma exigir dois apps. O Trovedo (trove + to-do) junta os dois em um app de celular simples, que funciona sem conta e sem internet.

## What Changes

- App novo em Expo/React Native para Android e iOS, com interface em português.
- Lembranças: criar, ver, editar, excluir, favoritar e buscar, com foto opcional.
- Tarefas: criar, ver, editar, excluir, concluir, filtrar, com prazo e prioridade.
- Início com resumo em grade e atalhos de criação.
- Dados guardados apenas no aparelho.

Fora do escopo: conta e login, sincronização na nuvem, notificações e lembretes agendados, compartilhamento, tema escuro e publicação nas lojas.

## Capabilities

### New Capabilities
- `memories`: registro e consulta de lembranças.
- `tasks`: gestão de tarefas com prazo e prioridade.
- `home-overview`: navegação e resumo inicial em grade.

### Modified Capabilities

## Impact

Projeto novo. Sem API, servidor ou banco remoto. Dependências apenas do ecossistema Expo (roteamento, armazenamento local, seletor de imagens, arquivos).
