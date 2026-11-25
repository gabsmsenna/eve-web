# Eve

Painel pessoal em Next.js, TypeScript e shadcn/ui. A primeira versão local inclui Hoje, navegação semanal da Agenda e listas de Estudos e Leitura.

## Rodar localmente

Use Node.js 24 ou posterior e pnpm.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Abra `http://127.0.0.1:3001`. Tanto `pnpm dev` quanto `pnpm start` usam a porta 3001 por padrão, pois o Securo usa a 3000. Para usar outra porta, rode `pnpm dev --port 3015`. Para validar a compilação, rode `pnpm build`.

Para executar o teste de navegação no Chromium, rode `pnpm exec playwright install chromium` e depois `pnpm test:e2e` com o build já gerado. Se já tiver um Chromium instalado, use `EVE_CHROMIUM_PATH=/caminho/para/chromium pnpm test:e2e`.

## Dados e integrações

O servidor roda em loopback. Estudos e Leitura são gravados no armazenamento local do navegador, por endereço e porta. A versão atual é para uso local. Login e PostgreSQL ainda precisam ser integrados antes do uso hospedado com dados pessoais.

### Google Calendar

1. No Google Cloud, habilite a [Google Calendar API](https://console.cloud.google.com/apis/library/calendar-json.googleapis.com). Configure a tela de consentimento no Google Auth Platform e, se o app externo estiver em teste, adicione sua conta como usuária de teste.
2. Crie um cliente OAuth do tipo **Aplicativo da Web** e cadastre `http://127.0.0.1:3001/api/google-calendar/callback` como URI de redirecionamento autorizado. Se usar outra porta, ajuste a URI cadastrada e a origem no passo seguinte. [Configuração do OAuth para aplicações Web](https://developers.google.com/identity/protocols/oauth2/web-server)
3. Copie `.env.example` para `.env.local`. Preencha `GOOGLE_CALENDAR_CLIENT_ID` e `GOOGLE_CALENDAR_CLIENT_SECRET` com os valores do cliente Web. Em `EVE_GOOGLE_CALENDAR_ORIGIN`, use o mesmo endereço e a mesma porta cadastrados no Google, sem barra final.
4. Reinicie a Eve e abra `http://127.0.0.1:3001/agenda`, ou use o endereço exato de `EVE_GOOGLE_CALENDAR_ORIGIN`. Clique em **Conectar Google Calendar** no topo da Agenda. Se você abrir por outro endereço, como `localhost` em vez de `127.0.0.1`, a Agenda mostra um atalho para a origem configurada. A Agenda mostra os compromissos da data selecionada, e o Hoje destaca até três compromissos do dia.

A integração consulta o calendário principal com o escopo `calendar.events.readonly`. A autorização fica vinculada ao navegador por um cookie criptografado, e a Eve consulta a API no servidor. O botão **Desconectar Google Calendar** remove a conexão desse navegador e solicita a revogação ao Google. O Google pode revogar também autorizações de outros clientes OAuth do mesmo projeto. Se quiser manter a conexão da versão de terminal independente, use um projeto Google Cloud separado. Em apps externos no modo **Testing**, o token de renovação expira em sete dias. [Revogação e expiração de tokens](https://developers.google.com/identity/protocols/oauth2#expiration)

As referências visuais originais estão em `assets/eve/`. O banner web usa uma versão comprimida da ilustração da cidade e o avatar usa o sprite fornecido para a Eve.
