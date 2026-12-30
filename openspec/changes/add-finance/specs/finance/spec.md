## Purpose

Registro local de compras e assinaturas, com relatório exportável e aviso para cancelar a tempo.

## ADDED Requirements

### Requirement: Registro de compra
O sistema SHALL permitir criar, editar e excluir uma compra com descrição (obrigatória, até 80 caracteres), valor em reais maior que zero e data (padrão: hoje).

#### Scenario: Compra válida
- **WHEN** a pessoa informa "Fone", "199,90" e salva
- **THEN** a compra aparece na lista com R$ 199,90

#### Scenario: Valor inválido
- **WHEN** o valor está vazio, é zero, negativo, não numérico, tem mais de duas casas ou passa de R$ 9.999.999,99
- **THEN** o sistema não salva e mostra o motivo junto ao campo

#### Scenario: Toque repetido
- **WHEN** a pessoa toca em salvar duas vezes seguidas
- **THEN** apenas um registro é criado

#### Scenario: Exclusão
- **WHEN** a pessoa toca em excluir
- **THEN** o sistema pede confirmação antes de remover

### Requirement: Registro de assinatura
O sistema SHALL permitir criar, editar, encerrar e excluir uma assinatura com nome, valor, ciclo (mensal ou anual) e data de início.

#### Scenario: Encerrar
- **WHEN** a pessoa marca a assinatura como cancelada em uma data
- **THEN** ela sai das ativas, continua no histórico e não gera mais cobranças nem avisos

### Requirement: Totais
O sistema SHALL mostrar o total gasto no mês atual e o custo mensal das assinaturas ativas, somando a anual dividida por 12.

#### Scenario: Cálculo exato
- **WHEN** há compras de R$ 0,10 e R$ 0,20 no mês
- **THEN** o total é R$ 0,30

### Requirement: Relatório
O sistema SHALL gerar, para um período escolhido, um CSV com data, tipo, descrição e valor de cada compra e cobrança de assinatura, mais o total.

#### Scenario: Período com registros
- **WHEN** a pessoa escolhe um mês e toca em exportar
- **THEN** o aparelho oferece compartilhar ou salvar o arquivo

#### Scenario: Cobrança em mês curto
- **WHEN** a assinatura mensal começou no dia 31 e o mês não tem dia 31
- **THEN** a cobrança entra no último dia do mês

#### Scenario: Período vazio
- **WHEN** não há registros no período
- **THEN** o sistema informa isso e não gera arquivo

#### Scenario: Texto com separadores ou fórmula
- **WHEN** a descrição contém separador, aspas, quebra de linha ou começa com =, +, - ou @
- **THEN** o arquivo mantém as colunas e a planilha não a executa como fórmula

### Requirement: Aviso de cancelamento
O sistema SHALL permitir definir numa assinatura a data limite para cancelar e avisar 1, 3 (padrão) ou 7 dias antes, às 09:00.

#### Scenario: Aviso agendado
- **WHEN** a pessoa define o limite 20/01/2027 com 3 dias de antecedência
- **THEN** o aviso é agendado para 17/01/2027 às 09:00

#### Scenario: Antecedência já passou
- **WHEN** o horário do aviso já passou mas a data limite não
- **THEN** o app avisa na tela que o prazo está próximo e não agenda no passado

#### Scenario: Data alterada ou assinatura encerrada
- **WHEN** a data muda, o aviso é removido, ou a assinatura é encerrada ou excluída
- **THEN** o aviso anterior não é entregue

#### Scenario: Permissão negada
- **WHEN** a pessoa nega notificações
- **THEN** a assinatura é salva e o app informa que não poderá avisar

### Requirement: Dados financeiros locais
O sistema SHALL guardar os dados apenas no aparelho e MUST NOT pedir número de cartão ou conta, nem registrar valores em logs.

#### Scenario: Falha de leitura
- **WHEN** os dados financeiros estão ilegíveis
- **THEN** o sistema avisa e não grava por cima deles
