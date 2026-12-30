## Purpose

Manter as tarefas do Trovedo e a lista padrão do Google Tasks em sincronia.

## ADDED Requirements

### Requirement: Conexão da conta
O sistema SHALL pedir somente o escopo de tarefas, permitir desconectar e não gravar tokens no aparelho.

#### Scenario: Consentimento recusado
- **WHEN** a pessoa cancela a tela do Google
- **THEN** nada é sincronizado e as tarefas locais não mudam

#### Scenario: Acesso expirado ou revogado
- **WHEN** o token não pode ser renovado sem interação
- **THEN** os Ajustes mostram "Reconectar" e as alterações ficam para depois

#### Scenario: Desconectar
- **WHEN** a pessoa desconecta
- **THEN** o vínculo é apagado e as tarefas continuam nos dois lados

### Requirement: Sincronização nos dois sentidos
O sistema SHALL criar, atualizar, concluir e excluir a tarefa correspondente do outro lado.

#### Scenario: Criada no Google
- **WHEN** existe uma tarefa pendente nova na lista padrão
- **THEN** ela aparece no Trovedo com prioridade média

#### Scenario: Criada no Trovedo
- **WHEN** existe uma tarefa pendente sem vínculo
- **THEN** ela é criada na lista padrão

#### Scenario: Excluída no Google
- **WHEN** o Google informa a tarefa vinculada como excluída
- **THEN** ela é excluída do Trovedo

#### Scenario: Conflito no mesmo campo
- **WHEN** o mesmo campo mudou dos dois lados desde a última sincronização
- **THEN** vale o valor do Google

### Requirement: Mapeamento sem perda
O sistema SHALL enviar ao Google somente campos alterados no Trovedo e preservar horário, prioridade e repetição, que o Google Tasks não guarda.

#### Scenario: Texto maior que o limite local
- **WHEN** o título do Google tem mais de 80 caracteres e não é editado no Trovedo
- **THEN** o título completo permanece no Google

#### Scenario: Tarefa recorrente concluída
- **WHEN** uma tarefa recorrente é concluída em qualquer dos lados
- **THEN** a tarefa vinculada volta a pendente com a próxima data e a cópia de histórico não é enviada

#### Scenario: Série perde a data no Google
- **WHEN** uma tarefa recorrente é concluída e fica sem data no Google
- **THEN** ela é concluída no Trovedo e deixa de repetir

### Requirement: Sem duplicação
O sistema SHALL vincular, em vez de criar, tarefas sem vínculo com mesmo título, data e estado.

#### Scenario: Resposta perdida
- **WHEN** a criação chega ao Google mas a resposta se perde
- **THEN** a próxima sincronização vincula as duas sem criar outra

#### Scenario: Restauração de backup
- **WHEN** um backup é restaurado
- **THEN** o vínculo é refeito do zero e nenhuma tarefa do Google é excluída

### Requirement: Falhas
O sistema SHALL repetir com espera exponencial falhas de rede, limite de taxa e erro do servidor, e registrar somente operação, código e contagens.

#### Scenario: Limite de taxa
- **WHEN** o Google responde 429
- **THEN** o sistema espera e tenta de novo, no máximo 5 vezes

#### Scenario: Sem rede
- **WHEN** não há conexão
- **THEN** o app continua funcionando e sincroniza na próxima oportunidade
