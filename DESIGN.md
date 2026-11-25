---
name: Eve
description: Painel pessoal com superfícies azuladas e destaques em rosa nos dois temas.
colors:
  background: "#f4f7fc"
  background-dark: "#101827"
  foreground: "#19263a"
  foreground-dark: "#edf3fc"
  card: "#ffffff"
  card-dark: "#172336"
  muted: "#e8eef7"
  muted-dark: "#203047"
  muted-foreground: "#51637d"
  muted-foreground-dark: "#a9b9cf"
  primary: "#9d2d5e"
  primary-dark: "#f3a5c5"
  primary-foreground: "#ffffff"
  primary-foreground-dark: "#2b1424"
  accent: "#f7deeb"
  accent-dark: "#432a42"
  accent-foreground: "#87264f"
  accent-foreground-dark: "#f6b9d6"
  border: "#d2ddea"
  border-dark: "#304059"
  input: "#74869f"
  input-dark: "#8296b0"
  destructive: "#a82d40"
  destructive-dark: "#ff9ca8"
  banner-background: "#172638"
  banner-date: "#d1e3f2"
typography:
  display:
    fontFamily: "Geist, Arial, sans-serif"
    fontSize: "3rem"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Geist, Arial, sans-serif"
    fontSize: "2rem"
    fontWeight: 600
    lineHeight: 1.5
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Geist, Arial, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.5556
    letterSpacing: "-0.025em"
  body:
    fontFamily: "Geist, Arial, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.4286
  control:
    fontFamily: "Geist, Arial, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.4286
  label:
    fontFamily: "Geist, Arial, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.3333
rounded:
  sm: "6px"
  md: "8px"
  lg: "10px"
  xl: "14px"
  full: "9999px"
spacing:
  1: "4px"
  2: "8px"
  3: "12px"
  4: "16px"
  5: "20px"
  6: "24px"
  7: "28px"
  8: "32px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    typography: "{typography.control}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "36px"
  button-outline:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    typography: "{typography.control}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "36px"
  button-theme:
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
    height: "40px"
  input-text:
    backgroundColor: "transparent"
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
    padding: "4px 12px"
    height: "36px"
  nav-item-active:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.accent-foreground}"
    typography: "{typography.control}"
    rounded: "{rounded.lg}"
    padding: "0 12px"
    height: "44px"
  filter-active:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.accent-foreground}"
    typography: "{typography.control}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "36px"
  section-card:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.xl}"
    padding: "24px"
  calendar-day:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.accent-foreground}"
    rounded: "{rounded.lg}"
    padding: "8px 4px"
  library-dialog:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.lg}"
    padding: "24px"
  eve-avatar:
    backgroundColor: "{colors.muted}"
    rounded: "{rounded.full}"
    size: "48px"
---

# Sistema visual da Eve

## Overview

**Creative North Star: "A cidade da Eve"**

A ilustração urbana estabelece a base azul e o recorte ciano. A flor rosa e o cabelo da versão chibi dão cor às ações principais. No tema escuro, a interface usa azul ardósia. No claro, usa o branco frio da referência chibi com superfícies azuladas e acentos mais escuros. A hierarquia de informação e o significado de cada cor valem nos dois temas.

A arte panorâmica abre a tela Hoje. O retrato chibi identifica a Eve na mensagem que aparece enquanto a biblioteca está sem itens em andamento. As áreas de agenda e biblioteca usam painéis planos, divisórias e rótulos diretos para facilitar a leitura.

**Key Characteristics:**

- Superfícies frias com dois níveis principais, fundo e cartão.
- Rosa para ações principais, seleção, links contextuais e foco nos dois temas.
- Ilustração urbana concentrada no banner de Hoje e retrato circular na assinatura da Eve.

## Colors

A implementação define os papéis semânticos em [app/globals.css](app/globals.css). O tema padrão segue o sistema. A escolha manual entre claro, escuro e sistema é persistida no navegador.

### Primary

- O rosa de `primary` preenche as ações de adicionar e salvar, a marca «e» e o ponto que marca hoje na faixa semanal. O texto em rosa preenchido usa `primary-foreground`, que no tema claro tem o mesmo valor de `card`.

### Secondary

- `accent` preenche seções, datas e filtros selecionados. `accent-foreground` colore os textos e ícones dessas seleções, os links contextuais, o anel de foco e a série do gráfico de hábitos.
- `destructive` identifica erros e exclusão. A confirmação preenchida usa texto branco no tema claro e o valor de `background` no escuro.

### Neutral

- `background` cobre a área de trabalho. `card` dá superfície aos painéis, à navegação lateral e ao cabeçalho móvel. `muted` aparece em superfícies discretas, como o círculo da assinatura da Eve. No CSS, `secondary` compartilha esse tom e `popover` coincide com `card` no claro e com `muted` no escuro.
- `foreground` serve ao conteúdo principal. `muted-foreground` serve a metadados, orientações e status secundários. `border` separa superfícies e linhas. `input` oferece um contorno mais visível nos campos.
- O banner mantém a mesma base azul e o mesmo texto claro nos dois temas. O título usa o valor de `foreground-dark` e a data usa `banner-date`.

## Typography

Geist Sans atende a interface inteira. O título de Hoje usa 48 px. Os títulos de Agenda, Estudos e Leitura usam 32 px. Os títulos dos painéis principais usam 18 px. Todos usam peso 600 e espaçamento entre letras ligeiramente reduzido.

Texto auxiliar, botões e links de navegação usam 14 px. Dias da semana e rótulos de estado usam 12 px. A data do banner passa de 14 para 16 px a partir de 640 px. Os campos de texto usam 16 px em telas menores e 14 px a partir de 768 px. A faixa semanal usa algarismos tabulares nos números dos dias. Os rótulos seguem a capitalização natural do português.

## Layout

O conteúdo ocupa até 82 rem, com margens internas de 20 px em telas estreitas, 32 px a partir de 640 px e 48 px a partir de 1024 px. A partir de 768 px a barra lateral de 13,5 rem permanece visível durante a rolagem. Abaixo disso, o cabeçalho compacto abre um painel de navegação pela esquerda com os mesmos destinos e o seletor de tema.

Em Hoje, banner, painéis e nota seguem essa ordem. Abaixo de 1024 px, agenda e retomada ficam em uma coluna. A partir de 1024 px, formam duas colunas na proporção de 1,2 para 1, com 20 px entre elas. A faixa semanal mantém os sete dias lado a lado e reduz o espaço entre eles em telas estreitas. As linhas de biblioteca compartilham um painel e são separadas por divisórias.

## Elevation & Depth

Fundo, cartões e navegação se distinguem pela cor e pelas bordas finas. Botões contornados e campos usam uma sombra curta. Diálogos e o menu móvel usam uma sombra mais difusa e uma sobreposição preta a 50%.

O foco geral usa contorno de 2 px com afastamento de 3 px. Botões e campos do shadcn/ui usam um anel de 3 px com o tom de foco a 50%. A luz mais intensa vem do banner ilustrado.

## Shapes

Cartões e banner têm cantos de 14 px. Itens da navegação, células do calendário, marca e diálogos usam 10 px. Botões e campos usam 8 px. O retrato da Eve e o ponto que marca hoje são circulares.

## Components

### Botões e filtros

O botão primário preenchido conduz a adição e o salvamento. A variante contornada atende edição, retorno e navegação de datas. O seletor de tema usa três botões de ícone com nomes acessíveis e destaca a opção ativa com `accent` e `accent-foreground`. Os filtros de estado usam botões contornados que mantêm o rótulo visível quando selecionados. A seleção usa `aria-pressed`.

### Campos e diálogos

Título e próxima ação usam campos com contorno semântico. O estado usa seleção nativa com rótulo visível. O diálogo concentra adição, edição e confirmação de exclusão. As mensagens de falha aparecem em tom destrutivo com semântica de alerta.

### Navegação e cartões

A navegação combina ícone e rótulo. A rota atual usa `accent` e `accent-foreground` com `aria-current`. O cartão contém título e conteúdo, com divisórias internas quando há linhas ou status. Em Hoje, os painéis usam 20 px de preenchimento, ampliados para 24 px a partir de 640 px.

### Hoje e Agenda

O banner usa [a arte urbana](public/eve-city.webp), com degradê azul sob título e data. Tem altura mínima de 210 px em telas estreitas e 264 px a partir de 640 px. O recorte muda em telas estreitas para manter a Eve visível.

O dia selecionado usa `accent` e `accent-foreground` com `aria-current="date"`. O ponto rosa marca a data de hoje, inclusive ao selecionar outro dia. A Agenda exibe o estado desconectado do Google Calendar com texto explícito.

A [assinatura da Eve](public/eve.png) usa retrato estático de 48 px, nome e mensagem breve abaixo de uma divisória quando nenhum item está em andamento.

## Do's and Don'ts

- Usar os tokens semânticos nas classes dos componentes e manter as cores do tema centralizadas na folha global.
- Identificar status, seleção e ações com texto, ícone ou semântica acessível junto da cor.
- Verificar os dois temas com teclado, zoom e larguras de celular e desktop. Usar contraste mínimo de 4,5:1 para texto comum e 3:1 quando a borda ou o indicador identifica um controle ou seu estado.
