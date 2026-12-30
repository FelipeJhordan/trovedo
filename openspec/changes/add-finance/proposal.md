## Why

A pessoa quer registrar compras e assinaturas, extrair um relatório e ser avisada para cancelar uma assinatura antes de uma data.

## What Changes

- Aba Finanças com compras e assinaturas.
- Totais do mês e das assinaturas ativas.
- Relatório do período em CSV, pelo compartilhamento do aparelho.
- Aviso de cancelamento antes da data escolhida.

Fora do escopo: banco, cartão ou Open Finance, outras moedas, orçamento, gráficos, PDF, cancelar a assinatura pelo app.

## Capabilities

### New Capabilities
- `finance`: registro de gastos, relatório e aviso de cancelamento.

### Modified Capabilities
- `home-overview`: a navegação ganha a aba Finanças.

## Impact

Nova tela, formulário, dados locais e notificações. Dependências para gerar e compartilhar o arquivo (`expo-sharing`). Parte da barra de abas de `redesign-night-theme`.
