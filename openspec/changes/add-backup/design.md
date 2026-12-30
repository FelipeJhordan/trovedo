## Context

Os dados ficam em chaves do AsyncStorage com versão de esquema, e as fotos, em arquivos na pasta do app.

## Goals / Non-Goals

**Goals:** não perder dados; restaurar sem meio-termo.

**Non-Goals:** sincronizar aparelhos.

## Decisions

- Arquivo `.trovedo`: uma linha de JSON `{ app, version: 1, createdAt, data, settings, photos: [{ path, size }] }` seguida dos bytes de cada foto, na ordem. Gravado e lido uma foto por vez, sem biblioteca nova.
- Reaproveitar os validadores do repositório na leitura; o tamanho do arquivo tem de bater com o cabeçalho.
- Gravar fotos com nomes novos, depois cada coleção; em falha, devolver o conteúdo anterior das chaves; só então apagar fotos antigas.
- Limites: 2 GB por arquivo, 50 MB por foto, 10 MB de cabeçalho.

## Risks / Trade-offs

- [Muitas fotos consomem memória] → medir com 200 fotos antes de entregar.
- [Arquivo sem criptografia] → aviso na exportação.

## Medição (30/12/2026)

Emulador Android 13, Expo Go, fotos de 1,3 MB: restaurar 10 fotos (17 MB) funcionou; 20 (34 MB) e 30 (51 MB) falharam por falta de memória, sem alterar os dados. O formato JSON com base64 não atendia e foi trocado pelo descrito acima (no lugar do zip previsto).

Com o formato novo, 200 fotos (256 MB): exportar em 9 s, apagar os dados do app, restaurar o arquivo exportado em 16 s; as fotos saíram idênticas e não houve falta de memória.
