## 1. Pré-requisitos (dono)

- [ ] 1.1 Criar o projeto no Google Cloud, ativar a Tasks API e adicionar a própria conta como usuário de teste
- [ ] 1.2 Criar a chave de assinatura, gravar os segredos no GitHub e registrar o cliente Android com o SHA-1

## 2. Domínio e API

- [x] 2.1 `googleTasks.ts`: mapeamento e `planSync`, com testes dos cenários
- [x] 2.2 `googleTasksApi.ts`: paginação, erros e repetição, com testes

## 3. Integração

- [ ] 3.1 Módulo `google-auth` com `authorize` e `revoke`
- [ ] 3.2 `googleSync.ts`, vínculo e gatilhos no `store.tsx`
- [ ] 3.3 Seção nos Ajustes e limpeza do vínculo ao restaurar
- [ ] 3.4 Assinatura própria no workflow

## 4. Verificação

- [ ] 4.1 Conferir cada cenário com uma conta real num build instalado
- [ ] 4.2 Confirmar o acesso após 8 dias
