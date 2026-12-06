# 🎬 cine-bot

Bot de Discord que pesquisa filmes no **IMDb**, deixa o usuário escolher o filme certo (com capa, título e ano) e cria o tópico no **fórum de filmes** seguindo um modelo predefinido.

## Como funciona

### 1. Configuração (administradores)
Quando o bot entra no servidor, ele manda uma mensagem de boas-vindas com o botão **⚙️ Configurar canais**. O mesmo painel abre com **`/configurar`**. Nele, o administrador escolhe três canais clicando nos menus:

| Canal | Para quê |
|---|---|
| 📚 **Fórum de filmes** *(obrigatório)* | Onde os tópicos dos filmes são criados |
| 🎬 **Chat de filmes** | Onde o bot anuncia cada filme novo, com um link para o tópico |
| 🛡️ **Log dos administradores** | Registro de quem publicou o quê, mudanças na configuração e erros |

O painel avisa se faltar alguma permissão do bot em algum desses canais. Cada servidor tem a sua própria configuração.

### 2. Publicando um filme
```
/filme titulo: o exorcista   [ano: 1973]
```
1. O bot pesquisa e mostra os resultados com **capa, título, título original e ano**, 5 por página, cada um com o botão **✅ Escolher**
2. Ao escolher, aparece uma **prévia** (gênero, direção, elenco, duração, classificação, nota do IMDb e sinopse) com o botão **📌 Publicar no fórum**
3. O bot cria o tópico no fórum seguindo o modelo, aplica as **tags de gênero**, anuncia no chat de filmes e registra tudo no log

As respostas da busca são *efêmeras*: só quem usou o comando vê e clica nelas.

Se o filme já tiver um tópico, o bot mostra o link em vez de duplicar. Quem tem a permissão **Gerenciar tópicos** pode publicar mesmo assim.

## Fontes de dados

O IMDb não tem uma API pública gratuita, e copiar dados do site viola os termos de uso deles. Por isso o bot combina duas APIs gratuitas:

| API | Usada para | Por quê |
|---|---|---|
| **[TMDB](https://www.themoviedb.org/settings/api)** | Busca, capas, elenco, sinopse em pt-BR, classificação indicativa do Brasil | Aceita títulos em **português** ("O Exorcista") e informa o **ID do IMDb** de cada filme |
| **[OMDb](https://www.omdbapi.com/apikey.aspx)** | Dados do **IMDb**: nota, votos, Metacritic, Rotten Tomatoes, prêmios | Consulta direta pelo ID do IMDb |

O ideal é configurar as duas. Só com a OMDb a busca funciona apenas com títulos em inglês. Só com o TMDB os posts saem sem a nota do IMDb.

## Instalação

### 1. Criar o bot no Discord
1. Em <https://discord.com/developers/applications>, crie uma aplicação, vá em **Bot** e copie o token
2. Em **OAuth2 > URL Generator**, marque os escopos `bot` e `applications.commands` e as permissões:
   View Channels, Send Messages, Send Messages in Threads, Create Public Threads, Embed Links, Read Message History
3. Abra a URL gerada para adicionar o bot ao servidor

### 2. Rodar
Requer Node.js 20 ou mais recente.

```bash
cp .env.example .env      # preencha o token, o ID da aplicação e as chaves do TMDB e da OMDb
npm install
npm run deploy            # registra os comandos (rode de novo se mudar os comandos)
npm start
```

> Durante o desenvolvimento, preencha `DISCORD_GUILD_ID` para os comandos aparecerem na hora no seu servidor de testes. Sem ele, os comandos valem para todos os servidores, mas podem levar até 1h para aparecer.

## Personalizando o modelo do post

| Arquivo | Uso |
|---|---|
| `templates/title.txt` | Título do tópico (máx. 100 caracteres) |
| `templates/post.md` | Primeira mensagem do tópico (Markdown do Discord, máx. 2000 caracteres) |

Use `{{campo}}` para inserir dados. Se **todos** os campos de uma linha estiverem vazios, a linha some do post. Se o texto passar de 2000 caracteres, a sinopse é encurtada.

Campos disponíveis:

`title`, `originalTitle`, `tagline`, `year`, `released`, `plot`, `genres`, `director`, `writer`, `actors`, `runtime`, `rated`, `country`, `language`, `awards`, `imdbRating`, `imdbVotes`, `imdbUrl`, `imdbId`, `metascore`, `rottenTomatoes`, `boxOffice`, `tmdbRating`, `tmdbUrl`, `poster`

O pôster vai num embed logo abaixo do texto.

### Tags por gênero
Crie no fórum tags com o nome dos gêneros (`Ação`, `Comédia`, `Terror`, `Ficção científica`...). O bot aplica até 5 tags que correspondam ao gênero, sem diferenciar acentos nem maiúsculas. Se o fórum exigir tag e nenhuma corresponder, o bot usa a tag `Filme` (ou, se ela não existir, a primeira tag).

## Estrutura

```
src/
  index.js               # cliente do Discord, roteamento das interações, boas-vindas
  deploy-commands.js     # registra os slash commands
  config.js              # leitura do .env
  commands/
    filme.js             # /filme: busca, escolha, prévia e publicação
    configurar.js        # /configurar: painel de canais e mensagem de boas-vindas
  ui/views.js            # telas da busca (capas e botões, Components V2)
  services/
    tmdb.js              # busca em português, capas, detalhes
    omdb.js              # notas e dados do IMDb
    movies.js            # junta TMDB e OMDb
    forum.js             # criação do tópico, tags e anúncio
    logger.js            # chat de log dos administradores
    template.js          # renderização do modelo
    store.js             # configuração por servidor e registro de posts (JSON em data/)
    sessions.js          # estado das buscas em andamento
templates/               # modelos do post
test/                    # testes (npm test)
```

## Hospedagem
O bot precisa ficar rodando o tempo todo. Algumas opções: um VPS com `pm2` ou `systemd`, Railway, Fly.io ou um Raspberry Pi. A configuração dos servidores e o registro de posts ficam em `data/`. Se a hospedagem tiver disco efêmero, monte um volume nessa pasta (ou aponte `DATA_DIR` para ele).

## Publicar no GitHub
```bash
git remote add origin https://github.com/<seu-usuario>/cine-bot.git
git push -u origin main
```
