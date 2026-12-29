## MODIFIED Requirements

### Requirement: Resumo em grade
A tela Início SHALL mostrar a data, a quantidade de tarefas pendentes para hoje (incluindo atrasadas), um destaque com a primeira da ordenação de pendentes, até 3 pendentes seguintes, até 2 lembranças recentes em grade de duas colunas e o acesso aos Ajustes no topo.

#### Scenario: Primeiro uso
- **WHEN** não há nenhum registro
- **THEN** há um convite para criar o primeiro item pelo botão de criar

#### Scenario: Atualização imediata
- **WHEN** a tarefa em destaque é concluída
- **THEN** a quantidade e o destaque se atualizam sem reiniciar o app

#### Scenario: Nada para hoje
- **WHEN** não há tarefa atrasada nem com prazo hoje
- **THEN** a tela informa que o dia está livre e mantém as próximas tarefas visíveis

#### Scenario: Aviso de lembretes
- **WHEN** os lembretes não podem ser agendados
- **THEN** o aviso continua visível na tela Início
