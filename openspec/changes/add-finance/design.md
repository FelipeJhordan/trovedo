## Context

Os dados ficam em AsyncStorage e os lembretes de tarefas usam notificações locais, limitadas a 60 agendadas.

## Goals / Non-Goals

**Goals:** registrar rápido e não perder a data de cancelar.

**Non-Goals:** contabilidade, integração bancária, sincronização.

## Decisions

- Valores guardados em centavos inteiros.
- Chave própria no armazenamento, sem tocar nos dados atuais.
- Cobranças calculadas na hora do relatório, não gravadas; o valor atual vale para todo o período.
- CSV em UTF-8 com BOM e separador `;`, para abrir em planilhas em português.
- Barra: Início, Lembranças, **+**, Tarefas, Finanças; o **+** ganha "Nova compra" e "Nova assinatura".
- O agendamento atual cancela e recria tudo: avisos de cancelamento entram no mesmo plano, dividindo o limite de 60, os mais próximos primeiro.

## Risks / Trade-offs

- [Mudança de preço altera o passado no relatório] → aceito nesta versão.
- [Android pode atrasar o aviso] → antecedência em dias reduz o impacto.
- [CSV exportado sai do controle do app] → só é gerado quando a pessoa pede.
