# discord-movie-forum-bot

[![CI](https://github.com/IgorFmatheus/discord-movie-forum-bot/actions/workflows/publish.yml/badge.svg)](https://github.com/IgorFmatheus/discord-movie-forum-bot/actions/workflows/publish.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
![discord.js](https://img.shields.io/badge/discord.js-v14-5865f2?logo=discord&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-ghcr.io-2496ed?logo=docker&logoColor=white)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)

A Discord bot that turns a movie forum into a catalog. Someone runs `/movie title: the exorcist`, picks the right movie from a list with posters, and the bot publishes a forum thread from a fixed template with IMDb ratings, cast, plot and genre tags.

It runs in production on my friends' server as **Meepo-filmes**. Each server chooses whether the bot speaks **Brazilian Portuguese or English**. The code is in English.

**Search and publish:** `/movie`, pick the right movie from the results, preview it and publish.

![Searching a movie, picking it from the results and publishing it](docs/screenshots/search.gif)

**The forum thread it creates:**

![Forum thread created from the template, with IMDb ratings](docs/screenshots/thread.png)

**Setup:** the welcome message and the `/setup` panel.

![Welcome message and /setup panel](docs/screenshots/setup.gif)

## Features

- **Visual search:** results show poster, title, original title and year, 5 per page, each with a one-click **Pick** button. They use Discord's Components V2.
- **Searches in any language:** "O Exorcista" finds *The Exorcist* (1973) and its remakes. You choose the right one.
- **Two languages, per server:** Portuguese (Brazil) or English, chosen in `/setup`. The language covers every message, the movie data (titles, plot, genres, release date, local age rating) and the post template. Slash command descriptions follow each user's Discord language.
- **Preview before publishing:** genre, director, cast, runtime, age rating, IMDb rating and plot.
- **Templated posts:** the thread title and body come from editable files in `templates/<language>/`. Lines whose fields are empty disappear on their own.
- **Genre tags:** forum tags are matched to the movie's genres, ignoring accents and case.
- **No duplicates:** if a movie already has a thread, the bot links to it. Moderators can publish it again anyway.
- **Per-server setup with `/setup`:** select menus for the movie forum, the announcement channel, the admin log channel, the role allowed to use the bot and the language. The panel warns when the bot is missing permissions.
- **Admin log:** who published what, configuration changes and errors.

## Architecture & decisions

```mermaid
flowchart LR
    U([Discord user]) -- "/movie, /setup, clicks" --> B[MovieForumBot<br/>routing and errors]
    B --> MC[MovieCommand]
    B --> SC[SetupCommand]
    MC --> MS[MovieService]
    MS --> TMDB[(TMDB API<br/>search, posters, localized data)]
    MS --> OMDB[(OMDb API<br/>IMDb ratings)]
    MC --> FP[ForumPublisher] --> TR[TemplateRenderer] --> T[/"templates/"/]
    MC & SC --> R[Repositories] --> JS[(JsonStore<br/>data/*.json)]
    MC & SC --> GL[GuildLogger] --> LOG["#admin-log"]
    FP --> F["#movie-forum"]
```

**How it is organized:**
- **Layers:** `commands` (Discord interaction flow), `ui` (message layouts), `services` (business logic and external APIs), `repositories` (persistence) and `core` (client, routing, errors).
- **Composition:** dependencies are passed through constructors and wired in a single place, `src/index.ts`. That is why every service can be tested with fakes and no mocking library.

### Decisions and trade-offs

| Decision | Why | Trade-off / what I would change at scale |
|---|---|---|
| **JSON file store** (`JsonStore<T>`) for guild settings and published posts | The bot is a single instance with a few writes per day. There is nothing to run or migrate, and the data fits in a Docker volume. Writes go through a queue, so concurrent updates are not lost. | It does not support more than one process. To scale horizontally (sharding, several replicas), I would replace it with **Postgres**. The repositories are the only code that touches `JsonStore`, so the change stays contained. |
| **In-memory search sessions** with a 15-minute TTL | A search is short-lived and personal, so keeping it in memory is the simplest option and needs no cleanup. | A restart drops searches in progress, and a second replica would not see the first one's sessions. With multiple instances, I would move the sessions to **Redis**, using its TTL. |
| **TMDB for search + OMDb for IMDb data**, instead of scraping IMDb | IMDb has no free public API, and scraping breaks its terms of use. TMDB searches titles in any language and returns the IMDb ID, and OMDb uses that ID to fetch IMDb ratings. | Two API keys and two network calls per movie. OMDb failures are tolerated: the post is published without the rating. Each source sits behind a `MovieProvider` interface, so adding or replacing one touches a single class. |
| **Slash commands + buttons**, no message reading | The bot only needs the `Guilds` intent, with no privileged intents and no access to message content. | Every interaction must answer within Discord's 3-second window, so slow API calls defer the reply first. |
| **Typed i18n catalog** (`src/i18n/`): one `Messages` object per language, plus templates per language | Every user-facing text is in a typed interface, so a missing translation fails the build (and a test compares the keys). The guild's language is resolved once per interaction and passed down. | Plain objects instead of an i18n library: no pluralization rules or ICU syntax. That is fine for two languages; with many languages or translators involved, I would move to a library such as i18next with JSON catalogs. |
| **Access control in the bot** (an allowed role in `/setup`) | Bots cannot edit per-command permissions in *Server Settings → Integrations*: that API requires a human admin's OAuth token. | To also hide the command from other members, an admin must set the same role in the Integrations screen once. Admins with *Manage Server* always pass, so nobody can lock themselves out. |
| **Templates as plain files** with `{{field}}` placeholders | Changing the post layout requires no code change or redeploy of logic. | It has no loops or conditionals beyond "drop the line if every field is empty". That is enough for one post format, but a real template engine would be needed for more. |
| **Docker image on GHCR, published by GitHub Actions** | Every push to `main` is type-checked and tested, then shipped as an immutable `sha-` tag. The VPS only pulls images, so no toolchain is needed there. | Deploys are a manual "redeploy" in the Docker Manager. A webhook or Watchtower could automate them, at the cost of less control over when updates happen. |

## Getting started

### 1. Create the Discord application
1. At <https://discord.com/developers/applications>, create an application, open **Bot** and copy the token.
2. In **OAuth2 → URL Generator**, select the `bot` and `applications.commands` scopes. Then select these permissions: View Channels, Send Messages, Send Messages in Threads, Create Public Threads, Embed Links and Read Message History.
3. Open the generated URL to add the bot to your server.

### 2. Get the API keys (free)
- **TMDB:** <https://www.themoviedb.org/settings/api>. Either the API key or the Read Access Token works.
- **OMDb:** <https://www.omdbapi.com/apikey.aspx>

Both are recommended. With OMDb only, search works with English titles only. With TMDB only, posts have no IMDb rating.

### 3. Run locally
Requires Node.js 20+.

```bash
cp .env.example .env      # fill in the token, application ID and API keys
npm install
npm run deploy            # registers /movie and /setup
npm run dev               # runs the TypeScript sources and restarts on save
```

| Script | What it does |
|---|---|
| `npm run dev` | Runs `src/index.ts` with [tsx](https://tsx.is) in watch mode |
| `npm run build` / `npm start` | Compiles to `dist/` / runs the compiled build |
| `npm run deploy` | Registers the slash commands with Discord |
| `npm run typecheck` | Type-checks the sources and tests |
| `npm test` | Runs the tests (`node:test`) |

> Set `DISCORD_GUILD_ID` during development: commands registered on a single server update instantly. Global commands can take a while to appear.

## Usage

**Setup (admins):** when the bot joins a server, it posts a welcome message with a button that opens the setup panel. `/setup` opens the same panel. Choose:

| Setting | Purpose |
|---|---|
| Movie forum *(required)* | Where movie threads are created |
| Movie channel | Where each new movie is announced, with a link to its thread |
| Admin log | Who published what, configuration changes and errors |
| Allowed role | Who may use `/movie`. Unset means everyone. Admins always can |
| Language | Português (Brasil) or English: messages, movie data and posts |

**Publishing a movie:**
```
/movie title: o exorcista   [year: 1973]
```
The flow is: search, pick, preview, publish. The search replies are ephemeral, so only the person who ran the command sees them.

## Customizing the post

| File | Used for |
|---|---|
| `templates/<language>/title.txt` | Thread title (max. 100 characters) |
| `templates/<language>/post.md` | First message of the thread (Discord Markdown, max. 2000 characters; the plot is shortened to fit) |

`<language>` is `pt-BR` or `en`, matching the language chosen in `/setup`.

Available fields: `title`, `originalTitle`, `tagline`, `year`, `released`, `plot`, `genres`, `director`, `writer`, `actors`, `runtime`, `rated`, `country`, `language`, `awards`, `imdbRating`, `imdbVotes`, `imdbUrl`, `imdbId`, `metascore`, `rottenTomatoes`, `boxOffice`, `tmdbRating`, `tmdbUrl` and `poster`.

**Genre tags:** create forum tags named after genres in the bot's language (`Ação`, `Terror`… or `Action`, `Horror`…). The bot applies up to 5 matching tags. If the forum requires a tag and none matches, it uses `Filme` or `Movie`, or the first tag when neither exists.

## Deployment (Docker)

Every push to `main` runs [`.github/workflows/publish.yml`](.github/workflows/publish.yml): type-check, then tests, then a Docker build pushed to GHCR. Each image gets two tags:
- `ghcr.io/igorfmatheus/discord-movie-forum-bot:latest`
- `ghcr.io/igorfmatheus/discord-movie-forum-bot:sha-<commit>`, fixed per commit, for rollbacks

Pull requests only run the checks.

On the server, [`docker-compose.yml`](docker-compose.yml) runs the image with:
- a read-only filesystem, all capabilities dropped and no exposed ports, since the bot only makes outbound connections;
- a named volume for `data/`.

I deploy it with the Hostinger VPS **Docker Manager**: create a Compose project from that file, then set these variables:

| Variable | Required | Notes |
|---|---|---|
| `DISCORD_TOKEN` | yes | Bot token |
| `DISCORD_CLIENT_ID` | yes | Application ID |
| `TMDB_API_KEY` | recommended | Search in any language and posters |
| `OMDB_API_KEY` | recommended | IMDb ratings |
| `DISCORD_GUILD_ID` | no | Leave empty in production |
| `IMAGE_TAG` | no | Defaults to `latest`. Set `sha-<commit>` to pin a version |
| `REGISTER_COMMANDS_ON_START` | no | Defaults to `true`: registers the slash commands on boot |
| `DEFAULT_LOCALE` | no | `en` (default) or `pt-BR`: language of servers that have not chosen one in `/setup` |

To update, push to `main`, wait for the workflow, then redeploy the project.

The GHCR package must be **public** for the server to pull it without credentials. Check this under *Package settings*.

To try the image locally:
```bash
docker build -t movie-forum-bot .
docker run --rm --env-file .env -v movie-forum-bot-data:/app/data movie-forum-bot
```

## Project structure

```
src/
  index.ts                  # composition root: wires dependencies and starts the bot
  deploy-commands.ts        # registers slash commands (npm run deploy)
  config/AppConfig.ts       # environment variables, validated
  core/
    MovieForumBot.ts        # Discord client, interaction routing, error handling
    CustomId.ts             # "prefix:action:args" ids for buttons and menus
    errors.ts               # UserFacingError: messages safe to show to users
  commands/                 # SlashCommand base class, /movie, /setup, definitions
  services/
    providers/              # HttpJsonClient base, TmdbProvider, OmdbProvider
    MovieService.ts         # combines the providers (search + IMDb enrichment)
    ForumPublisher.ts       # creates the thread, applies tags, announces
    TemplateRenderer.ts     # renders templates/<language>/
    AccessPolicy.ts         # who may use the bot
    GuildLogger.ts          # admin log channel
    SessionManager.ts       # in-memory multi-step interaction state
  repositories/             # GuildSettingsRepository, PostRepository
  infra/JsonStore.ts        # generic JSON file store
  i18n/                     # Messages interface + pt-BR and en catalogs
  ui/                       # message layouts: MovieSearchView, SetupPanelView
  types/                    # Movie, SearchResult, MovieProvider, GuildSettings…
templates/                  # post templates, one folder per language
test/                       # node:test + tsx
```

**Extending:**
- **New movie source:** extend `HttpJsonClient`, implement `MovieProvider` (`search`, `getDetails`) and pass it to `MovieService` in `src/index.ts`.
- **New command:** add its definition to `commands/definitions.ts`, extend `SlashCommand` and register it with `bot.register(...)`. For buttons, set `componentPrefix` and override `handleComponent`.

## License

[MIT](LICENSE)
