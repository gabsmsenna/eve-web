# Produto Eve

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React 19, Vite, TypeScript, Tailwind CSS e shadcn/ui na web. NestJS e Node.js na API. PostgreSQL persiste Hábitos, Estudos e Leitura no servidor.

## Usuário e propósito

A Eve é o painel pessoal privado de um único usuário. Reúne compromissos, finanças, estudos, leituras e hábitos para ajudar a organizar o dia e retomar atividades em andamento. A tela Hoje reúne os destaques dos módulos disponíveis e leva às páginas em que cada atividade é gerenciada.

## Módulos e navegação

| Seção | Rota inicial proposta | Função |
|---|---|---|
| Hoje | `/` | Ver próximos compromissos, prioridades e atividades que pedem ação hoje. |
| Agenda | `/agenda` | Consultar compromissos por dia e semana. |
| Finanças | `/financas` | Consultar receitas, despesas e categorias por período com dados do Securo. |
| Estudos | `/estudos` | Organizar materiais e notas do Obsidian em cadernos, editar as notas no vault e definir a próxima ação de estudo. |
| Leitura | `/leitura` | Gerenciar a fila de leitura, os livros em andamento e o histórico de leituras concluídas. |
| Hábitos | `/habitos` | Definir frequência, registrar realizações e consultar o histórico. |
| Configurações | `/configuracoes` | Gerenciar integrações, incluindo a conexão de leitura com o Google Calendar. |

Cada módulo tem uma entrada de navegação e pode ganhar subpáginas de detalhe à medida que os fluxos exigirem. Estudos e Leitura podem compartilhar cadastro de materiais e componentes de interface. Cada seção mantém seus próprios estados e ações.

## Entregas

A primeira entrega inclui Hoje, Agenda com Google Calendar em leitura e a biblioteca pessoal com pontos de entrada em Estudos e Leitura. Finanças via Securo, Hábitos e a interface conversacional fazem parte da evolução. A integração com Samsung Health está em espera.

## Identidade e contexto de uso

O painel é responsivo, em português do Brasil, com temas claro e escuro desde a primeira versão. As imagens em `assets/eve/` são referências da personagem e da paleta da interface.
