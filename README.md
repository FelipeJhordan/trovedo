# Trovedo

App de celular (Expo / React Native) que junta lembranças e tarefas. Funciona sem conta e sem internet, com interface em português.

- Lembranças: criar, editar, excluir, favoritar e buscar, com foto opcional.
- Tarefas: criar, editar, excluir, concluir e filtrar, com prazo e prioridade.
- Início: resumo em grade e atalhos de criação.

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
- Não há notificações nem lembretes.
