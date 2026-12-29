## Purpose

Aparência escura e consistente do app, legível e com navegação ao alcance do polegar.

## ADDED Requirements

### Requirement: Tema escuro
O sistema SHALL usar o tema escuro em todas as telas, inclusive formulários, cabeçalhos e barra de status, independentemente do tema do aparelho.

#### Scenario: Aparelho em modo claro
- **WHEN** o aparelho está em modo claro
- **THEN** o app continua escuro, sem telas ou cabeçalhos claros

### Requirement: Contraste legível
Textos SHALL ter contraste mínimo de 4,5:1 com o fundo, e estado algum SHALL ser indicado apenas por cor.

#### Scenario: Tarefa atrasada
- **WHEN** há uma tarefa atrasada
- **THEN** ela mostra o texto "Atrasada" além da cor

### Requirement: Barra flutuante com criação
O sistema SHALL oferecer uma barra flutuante com as três abas e um botão central de criar, com alvos de toque de pelo menos 48 px e sem cobrir conteúdo.

#### Scenario: Criar pelo botão central
- **WHEN** a pessoa toca no botão de criar
- **THEN** pode escolher entre nova tarefa e nova lembrança, ou cancelar

#### Scenario: Fim da lista
- **WHEN** a pessoa rola até o último item
- **THEN** ele fica inteiro acima da barra

#### Scenario: Teclado aberto
- **WHEN** o teclado está visível
- **THEN** a barra não aparece sobre os campos
