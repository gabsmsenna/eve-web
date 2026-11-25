# Eve

Painel pessoal em React 19, Vite, TypeScript e shadcn/ui, com uma API NestJS. A primeira versão local inclui Hoje, navegação semanal da Agenda e listas de Estudos e Leitura.

## Rodar localmente

Use Node.js 24 ou posterior e pnpm. Instale as dependências com `pnpm install --frozen-lockfile` no diretório raiz.

Em dois terminais, no diretório raiz:

| Serviço | Comando | Endereço |
|---|---|---|
| API NestJS | `pnpm dev:api` | `http://127.0.0.1:3002` |
| Frontend Vite | `pnpm dev` | `http://127.0.0.1:3001` |

Abra `http://127.0.0.1:3001`. O Vite encaminha `/api/` ao NestJS com o host original. Para mudar a porta da API, ajuste `EVE_API_PORT` em `.env.local` e reinicie os dois serviços. Para mudar a porta do frontend, execute `pnpm dev --port 3015` e, se usar Google Calendar, ajuste também a origem do OAuth.

Rode `pnpm typecheck` para checar os dois projetos e `pnpm build` para compilar ambos. Para executar os builds localmente, rode `pnpm start:api` e `pnpm start` em terminais separados. O build web fica em `dist/`, e o build da API em `api/dist/`. Em um servidor de arquivos estáticos, as rotas da interface devem servir `index.html`, e `/api/` deve ser encaminhado ao NestJS com o host original.

Para rodar os testes, execute `pnpm exec playwright install chromium` e, com os builds prontos, `pnpm test:e2e`. Os testes iniciam a web na porta 3017 e a API na 3018 com respostas simuladas do Google. Se já tiver um Chromium instalado, use `EVE_CHROMIUM_PATH=/caminho/para/chromium pnpm test:e2e`.

## Dados e integrações

Os dois serviços rodam em loopback. Estudos e Leitura são gravados no armazenamento local do navegador, por endereço e porta. A versão atual é para uso local. Login e PostgreSQL ainda precisam ser integrados antes do uso hospedado com dados pessoais.

### Google Calendar

1. No Google Cloud, habilite a [Google Calendar API](https://console.cloud.google.com/apis/library/calendar-json.googleapis.com). Configure a tela de consentimento no Google Auth Platform e, se o app externo estiver em teste, adicione sua conta como usuária de teste.
2. Crie um cliente OAuth do tipo **Aplicativo da Web** e cadastre `http://127.0.0.1:3001/api/google-calendar/callback` como URI de redirecionamento autorizado. Se usar outra porta, ajuste a URI cadastrada e a origem no passo seguinte. [Configuração do OAuth para aplicações Web](https://developers.google.com/identity/protocols/oauth2/web-server)
3. Copie `.env.example` para `.env.local`. Preencha `GOOGLE_CALENDAR_CLIENT_ID` e `GOOGLE_CALENDAR_CLIENT_SECRET` com os valores do cliente Web. Em `EVE_GOOGLE_CALENDAR_ORIGIN`, use o mesmo endereço e a mesma porta cadastrados no Google, sem barra final.
4. Reinicie a API e abra `http://127.0.0.1:3001/configuracoes`, ou use a origem exata de `EVE_GOOGLE_CALENDAR_ORIGIN`. Em **Integrações**, clique em **Conectar Google Calendar**. Se você abrir por outro endereço, como `localhost` em vez de `127.0.0.1`, Configurações mostra um atalho para a origem cadastrada. A Agenda mostra os compromissos da data selecionada, e o Hoje destaca até três compromissos do dia.

A integração consulta o calendário principal com o escopo `calendar.events.readonly`. A autorização fica vinculada ao navegador por um cookie criptografado, e o NestJS renova a autorização, consulta o Google e devolve os eventos à interface. Em **Configurações → Integrações**, o botão **Desconectar Google Calendar** remove a conexão desse navegador e solicita a revogação ao Google. O Google pode revogar também autorizações de outros clientes OAuth do mesmo projeto. Se quiser manter a conexão da versão de terminal independente, use um projeto Google Cloud separado. Em apps externos no modo **Testing**, o token de renovação expira em sete dias. [Revogação e expiração de tokens](https://developers.google.com/identity/protocols/oauth2#expiration)

As referências visuais originais estão em `assets/eve/`. O banner web usa uma versão comprimida da ilustração da cidade e o avatar usa o sprite fornecido para a Eve.
