## Context

Os dados ficam em chaves do AsyncStorage com versão de esquema, e as fotos, em arquivos na pasta do app.

## Goals / Non-Goals

**Goals:** não perder dados; restaurar sem meio-termo.

**Non-Goals:** sincronizar aparelhos.

## Decisions

- Um JSON `{ app: "trovedo", version: 1, createdAt, data, photos }`, com fotos em base64.
- Reaproveitar os validadores do repositório na leitura.
- Gravar fotos com nomes novos, depois os dados de uma vez (`multiSet`); em falha, restaurar as chaves anteriores; só então apagar fotos antigas.
- Limite de 200 MB por arquivo.

## Risks / Trade-offs

- [Muitas fotos consomem memória em base64] → medir com 200 fotos antes de entregar; se falhar, trocar por zip.
- [Arquivo sem criptografia] → aviso na exportação.
