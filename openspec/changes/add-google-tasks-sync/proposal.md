## Why

Tarefas criadas no Google (Gemini, Gmail, Calendar, app Tarefas) não aparecem no Trovedo.

## What Changes

- Conectar uma conta Google no Android, com o escopo `https://www.googleapis.com/auth/tasks`.
- Sincronizar nos dois sentidos a lista padrão do Google Tasks com as tarefas do Trovedo, sem servidor.
- Sincronizar ao abrir o app, ao voltar a ele, após alterações e pelo botão "Sincronizar agora".
- Assinar o APK com chave própria, exigência para registrar o app no Google com segurança.

Fora do escopo: sincronização com o app fechado, outras listas, subtarefas, iOS e web.

## Capabilities

### New Capabilities
- `google-tasks-sync`: conexão da conta e sincronização de tarefas.

### Modified Capabilities

## Impact

Novo módulo nativo (deixa de rodar essa função no Expo Go), telas de Ajustes, restauração de backup e workflow do APK. A troca da chave de assinatura obriga a desinstalar o app uma vez: exportar o backup antes.
