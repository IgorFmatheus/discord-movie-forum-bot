# 🎬 cine-bot

Bot de Discord que pesquisa filmes no **IMDb** e cria posts em um **canal de fórum** seguindo um modelo predefinido.

- `/filme buscar titulo:<texto> [ano]`: pesquisa no IMDb, mostra os resultados num menu e uma prévia com o botão **Publicar no fórum**
- `/filme postar filme:<título | ID | link do IMDb> [forcar]`: cria o post direto (com autocomplete enquanto você digita)
- Aplica as **tags do fórum** de acordo com o gênero do filme (ex.: tag `Terror` para filmes *Horror*)
- Evita **tópicos duplicados** (registro em `data/posts.json`). Use `forcar` para postar mesmo assim
- O texto do post vem de um **modelo editável** em [`templates/`](templates)

## Como o bot obtém os dados do IMDb

O IMDb não tem uma API pública gratuita. As opções mais comuns são:

| Opção | Prós | Contras |
|---|---|---|
| **[OMDb API](https://www.omdbapi.com/)** ✅ *(usada aqui)* | Dados do IMDb (nota, votos, ID `tt…`), chave gratuita, 1.000 req/dia | Sinopse só em inglês |
| [TMDB API](https://developer.themoviedb.org/) | Gratuita, textos em **pt-BR**, traz o ID do IMDb | Nota é do TMDB, não do IMDb |
| [IMDb Datasets](https://developer.imdb.com/non-commercial-datasets/) | Oficial, arquivos TSV completos | Sem sinopse/pôster; precisa importar num banco |
| Scraping do site | — | Viola os termos de uso do IMDb e quebra com facilidade |

A integração fica isolada em `src/services/omdb.js`. Para trocar de fonte (TMDB, por exemplo), basta outra classe com os métodos `search`, `getById` e `resolve` que devolva o mesmo formato de objeto.

## Configuração

### 1. Criar o bot no Discord
1. Em <https://discord.com/developers/applications>, crie uma aplicação, vá em **Bot** e copie o token
2. Em **OAuth2 > URL Generator**, marque os escopos `bot` e `applications.commands` e as permissões:
   - View Channels, Send Messages, Send Messages in Threads, Create Public Threads, Embed Links, Read Message History
3. Abra a URL gerada para adicionar o bot ao servidor
4. No Discord, ative o **Modo desenvolvedor** (Configurações > Avançado) e copie com o botão direito o ID do servidor e o ID do canal de fórum

### 2. Chave da OMDb
Peça uma chave gratuita em <https://www.omdbapi.com/apikey.aspx> (ela chega por e-mail e precisa ser ativada).

### 3. Rodar
Requer Node.js 20 ou mais recente.

```bash
cp .env.example .env      # preencha os valores
npm install
npm run deploy            # registra os slash commands (rode de novo se mudar os comandos)
npm start
```

Por padrão, só quem tem a permissão **Gerenciar tópicos** vê o comando `/filme`. Para mudar isso, vá em *Configurações do servidor > Integrações > cine-bot*.

## Personalizando o modelo do post

| Arquivo | Uso |
|---|---|
| `templates/title.txt` | Título do tópico (máx. 100 caracteres) |
| `templates/post.md` | Primeira mensagem do tópico (Markdown do Discord, máx. 2000 caracteres) |

Use `{{campo}}` para inserir dados. Se **todos** os campos de uma linha estiverem vazios ou `N/A`, a linha some do post. Se o texto passar de 2000 caracteres, a sinopse é encurtada.

Campos disponíveis:

`title`, `year`, `plot`, `genres`, `director`, `writer`, `actors`, `runtime`, `rated`, `released`, `country`, `language`, `awards`, `imdbRating`, `imdbVotes`, `imdbUrl`, `imdbId`, `metascore`, `rottenTomatoes`, `boxOffice`, `poster`

O pôster vai num embed logo abaixo do texto.

### Tags por gênero
Crie no fórum tags com o nome dos gêneros em português (`Ação`, `Comédia`, `Terror`, `Ficção Científica`...). O bot aplica até 5 tags que correspondam ao gênero, sem diferenciar acentos nem maiúsculas. A tradução fica em `GENRES_PT`, dentro de `src/services/omdb.js`. Se o fórum exigir tag e nenhuma corresponder, o bot usa a tag `Filme` (ou, se ela não existir, a primeira tag).

## Estrutura

```
src/
  index.js              # cliente do Discord e roteamento das interações
  deploy-commands.js    # registra os slash commands
  config.js             # leitura do .env
  commands/filme.js     # /filme buscar | postar, menu, botões e autocomplete
  services/omdb.js      # cliente da OMDb (dados do IMDb)
  services/forum.js     # criação de tópicos, tags e embed
  services/template.js  # renderização do modelo
  services/store.js     # registro de posts (anti-duplicata)
templates/              # modelos do post
test/                   # testes (npm test)
```

## Hospedagem
O bot precisa ficar rodando o tempo todo. Algumas opções: um VPS com `pm2` ou `systemd`, Railway, Fly.io ou um Raspberry Pi. Se a hospedagem tiver disco efêmero, monte um volume em `data/` para não perder o registro de duplicatas.

## Publicar no GitHub
```bash
git remote add origin https://github.com/<seu-usuario>/cine-bot.git
git push -u origin main
```
