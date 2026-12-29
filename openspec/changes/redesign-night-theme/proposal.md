## Why

O visual atual parece padrão e pouco moderno. A direção escolhida foi "A, noite elétrica": fundo quase preto, destaque lima e a próxima tarefa em evidência.

## What Changes

- Tema escuro único em todas as telas.
- Início reorganizado: frase do dia, destaque da próxima tarefa, lista do dia e lembranças recentes.
- Barra de abas flutuante com botão de criar no centro.
- **BREAKING** (visual): saem da tela Início os quatro totais e os botões "Nova tarefa", "Nova lembrança" e "Ajustes".

Fora do escopo: tema claro, fontes ou bibliotecas de ícones novas, animações, mudanças nos dados ou nos lembretes.

## Capabilities

### New Capabilities
- `visual-theme`: aparência, contraste e navegação flutuante.

### Modified Capabilities
- `home-overview`: conteúdo e atalhos da tela Início.

## Impact

`theme.ts`, componentes, telas e `app.json`. Sem dependências novas.

Depende de `add-task-reminders` (tela Ajustes, horário). `home-overview` ainda está em `add-memories-and-tasks`, que precisa ser arquivada antes desta, com ordem do dono.
