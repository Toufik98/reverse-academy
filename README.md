# Reverse Academy

**Prototype.** You start from a broken program, read the error, repair it, then see why the repair works.

Try it: [guided tour in English](https://tferhat.com/projects/reverse-academy/en/visite), [en français](https://tferhat.com/projects/reverse-academy/fr/visite).

## What works today

- **A guided tour of three TypeScript repairs**, in English and in French, without an account.
- The code is compiled and run in the browser. No server receives it.
- An answer is judged on what the compiler says and on what the program prints, not on its text. `user.name` and `String(user.id)` are both accepted; the right expression left in a comment is not.
- The program then runs again with other people's data. An expected output written by hand fails there.
- Your code and your repairs stay in the browser's `localStorage`, under one key that the page can erase.

## What does not

- Five full paths are written in both languages, but no public page opens them yet.

  | Path | Mode | Level | Steps | Estimated time |
  |---|---|---|---|---|
  | TypeScript Error Detective | `fix-broken` | beginner | 16 | 50 min |
  | Python: Debug the Data Pipeline | `fix-broken` | intermediate | 14 | 50 min |
  | SQL: The Query Detective | `fix-broken` | intermediate | 14 | 45 min |
  | Rust Ownership: Why Does the Compiler Hate Me? | `fix-broken` | intermediate | 14 | 55 min |
  | Build a REST API, Backward | `problem-first` | intermediate | 16 | 60 min |

- There are no accounts, no saved progress on a server and no achievements. The API has code for them; the site does not use it.
- `/explore` and `/learn` lead to the tour, with or without a language in the address. The components and engine of the full paths (`lib/components/learning`, `lib/engine`) are in the repository, unused by any public page. Nothing there runs code: only the tour does.

## How the tour runs code

1. The first click on Run fetches the TypeScript compiler and its standard library declarations: about 0.8 MB with Brotli, 1.1 MB with gzip. Later runs fetch nothing.
2. The page creates an `<iframe sandbox="allow-scripts">`. Its origin is opaque, so it cannot read the cookies or the storage of the site. Its content security policy sets `connect-src 'none'`. That is not enough in Firefox, which lets a worker open an `EventSource` or load a font all the same. So before a program starts, its worker loses everything that browsers add to the JavaScript language: requests, workers, fonts, storage, timers.
3. Inside it, one Web Worker compiles and a new one runs each program. A program is stopped after 2 seconds or 10,000 printed characters. The compiler adds a look at the clock to every loop and function, because a browser lets a busy worker run on for up to 2 seconds after it is told to stop. Memory itself has no limit: a greedy program could still bring the tab down on a small device. The code is saved before each run, and on return the page says what happened and runs nothing.
4. Extra lines are compiled after the program to check the repair. For instance, a function that now accepts anything is refused.
5. If all is well, the same program runs once more with the names, addresses and numbers of its data replaced. The output must follow.

The code is in [`frontend/src/lib/visite`](frontend/src/lib/visite).

## Stack

| Part | Built with |
|---|---|
| Site | SvelteKit 2, Svelte 4, TypeScript, Tailwind CSS 4 |
| API | Rust, Axum 0.7, libSQL (a local SQLite file, or Turso) |
| Tests | Vitest, Playwright, axe-core, `cargo test` |
| Delivery | GitHub Actions, two Docker images |

The public pages work without the API. The site only relays `/api/health` to it. An admin area for editing paths exists under `/{en,fr}/admin`, with `npm run dev` only: the built site answers 404 there. It needs the API in development, with its admin token.

The API serves its account, progress, analytics, admin and Swagger routes only when `ENVIRONMENT` is `development`. Elsewhere it answers for its health, the paths and the list of achievements, all read-only. A learner's token opens that learner's data and nobody else's. The API runs no code and sends no e-mail.

## Run it

Node.js 20 or later:

```bash
cd frontend
npm ci
npm run dev        # http://localhost:5173
```

With the API, Rust 1.88 as in CI: copy `.env.example` to `.env`, fill it in, then run `./scripts/dev.sh`.

With Docker, `docker compose up --build` starts the site, the API and nginx. Only nginx publishes ports, 80 and 443, and it expects its certificates in `nginx/ssl/`.

## Test it

```bash
cd frontend
npm run check                       # types
npm run validate-content            # shape of the paths
npm test                            # unit tests
npx playwright install              # once
npx playwright test                 # builds the site, then tries it in browsers
```

`PLAYWRIGHT_BASE_URL` points the browser tests at a site that is already running. CI uses it on the built image, without the API, and pushes images only if they pass.

```bash
cd rust-api
cargo test
```

## Accessibility

The target is WCAG 2.1 AA. In CI, axe-core checks the home page, the account page, the "not found" pages and the three repairs, in light and dark. Each repair is checked before a run, after a compiler error, after a refused answer and once repaired. The tour can be done with the keyboard alone. No manual audit has been made.

## Layout

```
frontend/src/lib/visite    guided tour: exercises, compiler, sandbox, storage
frontend/src/routes        pages, in /en and /fr
frontend/src/content       the five full paths, in English and French
frontend/tests             unit and browser tests
rust-api                   API and its 11 SQL migrations
.github/workflows/ci.yml   checks, images, deployment
```

`PLAN.md` is the original plan. It describes much more than what exists.

## License

No license file: all rights reserved.
