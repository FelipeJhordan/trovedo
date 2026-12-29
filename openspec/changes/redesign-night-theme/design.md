## Context

As cores vêm de `src/components/theme.ts`; a barra é a de `expo-router/js-tabs`; `app.json` fixa `userInterfaceStyle: light`. Referência visual: `mockup.html`, opção A.

## Goals / Non-Goals

**Goals:** visual da opção A com o mínimo de código novo.

**Non-Goals:** alternar temas; a barra de progresso do mockup (não representa nenhum dado).

## Decisions

Tokens (contraste medido sobre `surface`):

| Token | Valor | Uso |
|---|---|---|
| bg | `#0B0C10` | fundo |
| surface | `#171920` | cards e inputs |
| surfaceRaised | `#1E212A` | barra |
| text | `#F4F5F7` | texto (16,1:1) |
| muted | `#8B909C` | apoio (5,5:1) |
| primary / onPrimary | `#C6F432` / `#0B0C10` | ação e destaque (15,3:1) |
| danger | `#FCA5A5` | erro e atraso (9,3:1) |
| border | `#6B7280` | contorno de inputs (3,6:1) |

- Raios: 20 em cards, 16 em itens, pílula na barra.
- Fonte do sistema. Ícones Lucide (`lucide-react-native`, sobre `react-native-svg`), traço 1,75, no lugar de `Ionicons`.
- Barra: `tabBar` próprio nas abas; o botão central abre um diálogo de escolha, sem rota nova.
- `userInterfaceStyle: dark` com `expo-system-ui`, para teclado e diálogos do sistema acompanharem.
- Totais e favoritas continuam em `summarize`; só deixam de aparecer na Início.

- Animações com o `Animated` do React Native, sem dependência nova; `AccessibilityInfo` informa a redução de movimento.

## Risks / Trade-offs

- [Barra flutuante cobrir conteúdo] → reservar no `Screen` a altura da barra e a área segura.
- [`app.json` pode não valer no Expo Go] → conferir no emulador e, depois, em build próprio.
- [Lima cansa em áreas grandes] → usar só no destaque, na ação e no estado ativo.
