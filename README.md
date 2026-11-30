# Eve

Painel pessoal em React 19, Vite, TypeScript e shadcn/ui, com uma API NestJS. A primeira versão local inclui Hoje, navegação semanal da Agenda e listas de Estudos e Leitura.

## Cadernos de estudo e Obsidian

Defina `EVE_OBSIDIAN_VAULT_PATH` em `.env.local` com o caminho absoluto do vault e reinicie a API. Use aspas quando o caminho tiver espaços, como em `EVE_OBSIDIAN_VAULT_PATH="/home/usuario/Documents/Second Brain"`. A API precisa de acesso de leitura e escrita ao diretório.

Em **Estudos**, crie um caderno e vincule materiais do Eve, links externos e notas do vault. A Eve salva novas notas e edições diretamente em Markdown. Ao detectar uma alteração feita após a abertura da nota, mantém o rascunho na tela e mostra a versão do vault para comparação. Use **Religar nota** quando um arquivo vinculado mudar de lugar e **Abrir no Obsidian** em um dispositivo com o vault registrado no aplicativo.

O PostgreSQL guarda os cadernos, os vínculos e a última abertura. Para fazer backup do conteúdo das notas, inclua também o diretório do vault.

## Rodar localmente

Use Node.js 24 ou posterior e pnpm. Instale as dependências com `pnpm install --frozen-lockfile` no diretório raiz.

No diretório raiz, inicie o PostgreSQL com `docker compose up -d --wait postgres`. O banco fica em `127.0.0.1:5434` e usa um volume Docker persistente. A API cria as tabelas ao iniciar. Para usar outra instância PostgreSQL, defina `EVE_DATABASE_URL` em `.env.local`.

Em dois terminais, no diretório raiz:

| Serviço | Comando | Endereço |
|---|---|---|
| API NestJS | `pnpm dev:api` | `http://127.0.0.1:3002` |
| Frontend Vite | `pnpm dev` | `http://127.0.0.1:3001` |

Abra `http://127.0.0.1:3001`. O Vite encaminha `/api/` ao NestJS com o host original. Para mudar a porta da API, ajuste `EVE_API_PORT` em `.env.local` e reinicie os dois serviços. Para mudar a porta do frontend, execute `pnpm dev --port 3015` e, se usar Google Calendar, ajuste também a origem do OAuth.

Rode `pnpm typecheck` para checar os dois projetos e `pnpm build` para compilar ambos. Para executar os builds localmente, rode `pnpm start:api` e `pnpm start` em terminais separados. O build web fica em `dist/`, e o build da API em `api/dist/`. Em um servidor de arquivos estáticos, as rotas da interface devem servir `index.html`, e `/api/` deve ser encaminhado ao NestJS com o host original.

Para rodar os testes, inicie o banco separado e instale o Chromium:

```sh
EVE_POSTGRES_DB=eve_test EVE_POSTGRES_PORT=5435 docker compose -p eve-web-test up -d --wait postgres
pnpm exec playwright install chromium
pnpm build
pnpm test:e2e
```

Os testes limpam os registros do banco `eve_test` entre cenários de persistência e iniciam a web na porta 3017 e a API na 3018 com respostas simuladas do Google. Use `EVE_TEST_DATABASE_URL` para apontar para outro banco dedicado chamado `eve_test`, e `EVE_TEST_WEB_PORT` ou `EVE_TEST_API_PORT` se as portas estiverem ocupadas. Se já tiver um Chromium instalado, defina `EVE_CHROMIUM_PATH`.

## Dados e integrações

Hábitos, Estudos, Leitura e capas enviadas são gravados no PostgreSQL e ficam disponíveis em qualquer navegador que acesse a mesma instância do Eve. Ao abrir a versão nova no endereço e na porta em que usava a versão anterior, o Eve importa os dados do navegador e remove as cópias locais após a confirmação do servidor. Abra o Eve em cada origem ou perfil em que tenha dados antigos. Quando um registro com o mesmo ID já existe no banco, a importação preserva a versão do servidor.

O tema e a autorização do Google Calendar são preferências e credenciais do navegador. A aplicação continua voltada a um único usuário em loopback. Uma instalação hospedada com dados pessoais precisa de autenticação.

### Google Calendar

1. No Google Cloud, habilite a [Google Calendar API](https://console.cloud.google.com/apis/library/calendar-json.googleapis.com). Configure a tela de consentimento no Google Auth Platform e, se o app externo estiver em teste, adicione sua conta como usuária de teste.
2. Crie um cliente OAuth do tipo **Aplicativo da Web** e cadastre `http://127.0.0.1:3001/api/google-calendar/callback` como URI de redirecionamento autorizado. Se usar outra porta, ajuste a URI cadastrada e a origem no passo seguinte. [Configuração do OAuth para aplicações Web](https://developers.google.com/identity/protocols/oauth2/web-server)
3. Se ainda não tiver `.env.local`, copie `.env.example`. Preencha `GOOGLE_CALENDAR_CLIENT_ID` e `GOOGLE_CALENDAR_CLIENT_SECRET` com os valores do cliente Web. Em `EVE_GOOGLE_CALENDAR_ORIGIN`, use o mesmo endereço e a mesma porta cadastrados no Google, sem barra final.
4. Reinicie a API e abra `http://127.0.0.1:3001/configuracoes`, ou use a origem exata de `EVE_GOOGLE_CALENDAR_ORIGIN`. Em **Integrações**, clique em **Conectar Google Calendar**. Se você abrir por outro endereço, como `localhost` em vez de `127.0.0.1`, Configurações mostra um atalho para a origem cadastrada. A Agenda mostra os compromissos da data selecionada, e o Hoje destaca até três compromissos do dia.

A integração consulta o calendário principal com o escopo `calendar.events.readonly`. A autorização fica vinculada ao navegador por um cookie criptografado, e o NestJS renova a autorização, consulta o Google e devolve os eventos à interface. Em **Configurações → Integrações**, o botão **Desconectar Google Calendar** remove a conexão desse navegador e solicita a revogação ao Google. O Google pode revogar também autorizações de outros clientes OAuth do mesmo projeto. Se quiser manter a conexão da versão de terminal independente, use um projeto Google Cloud separado. Em apps externos no modo **Testing**, o token de renovação expira em sete dias. [Revogação e expiração de tokens](https://developers.google.com/identity/protocols/oauth2#expiration)

As referências visuais originais estão em `assets/eve/`. O banner web usa uma versão comprimida da ilustração da cidade e o avatar usa o sprite fornecido para a Eve.
