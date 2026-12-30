# Trovedo

App de celular (Expo / React Native) que junta lembranças e tarefas. Funciona sem conta e sem internet, com interface em português.

- Lembranças: criar, editar, excluir, favoritar e buscar, com foto opcional.
- Tarefas: criar, editar, excluir, concluir e filtrar, com prazo e prioridade.
- Início: resumo em grade e atalhos de criação.
- Lembretes: aviso local antes do prazo da tarefa, no celular.

## Lembretes

- A tarefa com prazo aceita um horário opcional (HH:MM). Sem horário, o prazo conta como 09:00.
- Em **Início > Ajustes** dá para ligar ou desligar os lembretes e escolher a antecedência: 5 min, 15 min, 30 min, 1 h (padrão), 2 h ou 1 dia.
- O app pede permissão de notificação quando há um aviso a agendar ou quando você liga os lembretes. Se negar, libere nos ajustes do celular.
- O texto do aviso traz o título da tarefa, que pode aparecer na tela bloqueada.

## Como rodar

É preciso ter o Node.js instalado.

```bash
npm install
npx expo start
```

- **Celular:** abra o Expo Go e leia o QR code mostrado no terminal. O Expo Go precisa ser compatível com o SDK 58.
- **Web:** pressione `w` no terminal (ou rode `npm run web`). A web serve para verificação; valide as fotos no celular.

## Testes

```bash
npm test
```

## Limites conhecidos

- Os dados ficam só no aparelho, **sem criptografia**.
- Não há backup nem sincronização: desinstalar o app apaga tudo.
- Lembretes não funcionam na web, só no celular.
- No Android o aviso pode **atrasar**: o app não usa a permissão de alarme exato. A economia de bateria de alguns fabricantes também pode atrasar ou bloquear o aviso.
- São agendados no máximo os 60 avisos mais próximos; os demais entram quando o app é aberto ou uma tarefa muda.

## Finanças

Registro local de compras e assinaturas (em reais), relatório mensal em CSV e aviso para cancelar uma assinatura 1, 3 ou 7 dias antes da data limite.

## Tarefas recorrentes

Diária, semanal, mensal ou anual. Concluir guarda a ocorrência e leva a tarefa para a próxima data.

## Backup

Em Ajustes, exporte tudo (com fotos) para um arquivo e restaure depois. O arquivo não tem senha; o limite é de 200 MB.
