# agir-mcp

A **read-only** [Model Context Protocol](https://modelcontextprotocol.io) server for the public content of
[Agirê Zanistê](../README.md), the free, open digital school for children who learn stateless or endangered languages.

An AI assistant that a parent or teacher already uses can, through this server,

- see which languages the school has and how much content exists for each,
- search the public lessons, library books and films (Kurdish: Kurmanji, Sorani, Zazaki; Arabic; Persian; levels 1 to 3),
- read one lesson or book,
- prepare a **learning path** (an ordered list of lessons, books, films and "do this away from the screen" tasks) and hand the
  person a **link that opens the path in the app on their own device**.

It never sees a child, a name or any progress. Nothing is stored on a server; the server stores nothing at all.

Status: written and tested here against the repository's own `content/` folder and a local copy of the HTTP source. It has **not**
been tried with a real assistant, **not** been run against the live site, and **not** been deployed (see `../docs/MCP.md`).

## Tools

All six tools are read-only (`readOnlyHint: true`), have no side effects, and ignore anything that is not in their input schema.

| Tool | What it does |
| --- | --- |
| `list_languages` | The school's languages with the counts of lessons (also per level), library books and films. |
| `search_content` | Simple deterministic search over lessons, books and films: optional `query`, `language`, `kind` (`lesson`, `book`, `video`), `level` (1 to 3), `limit` (1 to 50). Case, diacritics (ê î û ş ç ...) and Arabic-script spelling variants are ignored; every word must occur. No AI. |
| `get_lesson` | The full public JSON of one lesson by `language` and `id`. |
| `get_book` | The full public JSON of one library book by `language` and `id`. |
| `build_path` | Checks and builds a learning path (title, learning language, 1 to 30 steps, `ui_locale`) and returns the path file and the link. |
| `validate_path` | Checks a path file against the app's rules and against the school's content; returns `ok` or the list of problems with their place. |

### `build_path`

Input: `title` (at most 80 characters), `language` (a code from `list_languages`), `steps` and optional `ui_locale` (`en` by default;
one of `en`, `tr`, `ku-kurmanji`, `ku-sorani`, `ku-zazaki`, `ar`, `fa`). A step is one of

```json
{"kind": "lesson", "language": "ku-kurmanji", "ref": "reng"}
{"kind": "book",   "language": "ku-kurmanji", "ref": "robot-u-tov"}
{"kind": "video",  "ref": "rengen-kilime"}
{"kind": "task",   "text": "Count the trees outside."}
```

The rules are those of `src/engine/guided-path.ts` (`PATH_LIMITS`: 30 steps, 80-character title, 200-character task; the `slug`,
`languageCode` and `task` patterns; `pathFileSchema`; `tidy`). Every lesson, book and film must exist in the school's content. The
result holds

- `path_file`: `{"format":"agir-path","version":1,"title":...,"language":...,"steps":[...]}`, exactly as `pathFileSchema` accepts it,
- `link`: `{base}/{ui_locale}/path/open#p={base64url, no padding, of the compact UTF-8 JSON of path_file}`. Links longer than 8000
  characters are refused with a clear error,
- `steps`: the steps with their titles, for the assistant to describe the path.

There is **no field for a learner's name or any personal detail**, and unknown fields are refused. The title and the task texts are part of
the link, so the tool description tells the assistant never to put a person's name in them. Titles and tasks are tidied like the app does
(runs of white space become one space); a path with no step is refused (the file format would allow it, but it is of no use to anyone).

The link needs the page `/{locale}/path/open` in the app, which reads `#p=` on the device and adds the path. **That page is not in the
app yet** (the app of this branch has `/{locale}/path/[id]`, which would read `open` as an id). See `../docs/MCP.md`.

## Where the content comes from

The server is a client of the school's **public** content only:

| Source | When | What it reads |
| --- | --- | --- |
| HTTP | default | `{AGIR_BASE_URL}/content/languages.json`, `index.json`, `lessons/<language>/<id>.json`, `library/<language>/<id>.json`, `tv/<id>.json` |
| Directory | `AGIR_CONTENT_DIR` is set | the same files in a copy of the repository's `content/` folder |

What the deployed app serves today (read from `app/content/[...path]/route.ts`, `scripts/build-content-index.ts` and `src/content/*`):

- `content/index.json` lists **lessons only** (id, language, level, type, subject, title, description, translated titles, ...).
- There is **no public list of library books or films**. A book or film can be fetched when its id is known.
- Over HTTP, `search_content` therefore searches lessons, and says in `notes` that books and films cannot be searched;
  `build_path` still checks a book or film by fetching it. With `AGIR_CONTENT_DIR` all three kinds are listed.
- If the app's index ever gains `books` and `videos` arrays with the same field names as the book and film files
  (`id`, `language`, `level`, `kind`, `title`, `description`, `pageCount`, `needsReview`; `id`, `level`, `title` and `description` per
  language, `durationSeconds`, `needsReview`), the HTTP source uses them with no change here.
- The app's route adds credits to lesson files it serves; the directory source returns the files as they are on disk.

## Run

```sh
cd mcp
cargo build --release          # target/release/agir-mcp
```

**stdio** (for desktop assistants that start the server themselves):

```sh
AGIR_CONTENT_DIR=../content ./target/release/agir-mcp stdio
```

**Streamable HTTP** (for remote connectors; protocol revision 2026-07-28, and the classic revisions with `initialize`, with no session):

```sh
PORT=8787 AGIR_CONTENT_DIR=../content ./target/release/agir-mcp http
# POST http://127.0.0.1:8787/mcp     GET http://127.0.0.1:8787/healthz
```

The HTTP server binds to `127.0.0.1`. To serve a real host name set `AGIR_MCP_HOST`, `AGIR_MCP_ALLOWED_HOSTS` and put TLS in front
of it (see `../docs/MCP.md`).

Quick check with curl (revision 2026-07-28 needs no handshake):

```sh
curl -s http://127.0.0.1:8787/mcp -H 'content-type: application/json' -H 'accept: application/json, text/event-stream' \
  -H 'mcp-protocol-version: 2026-07-28' -H 'mcp-method: tools/list' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{"_meta":{"io.modelcontextprotocol/protocolVersion":"2026-07-28","io.modelcontextprotocol/clientInfo":{"name":"curl","version":"0"},"io.modelcontextprotocol/clientCapabilities":{}}}}'
```

### Adding it to an assistant

Most desktop assistants take a JSON entry that starts a program (`mcpServers`). The entry below is the usual shape; the exact file and
menu depend on the assistant, and it has not been tried with one here:

```json
{
  "mcpServers": {
    "agire-zaniste": {
      "command": "/full/path/to/agir-mcp",
      "args": ["stdio"],
      "env": { "AGIR_BASE_URL": "https://agirezaniste.org" }
    }
  }
}
```

A remote connector needs a hosted `agir-mcp http`; the founders have not chosen a host.

## Settings (environment variables)

| Variable | Default | Meaning |
| --- | --- | --- |
| `AGIR_BASE_URL` | `https://agirezaniste.org` | Where links point and, without `AGIR_CONTENT_DIR`, where content is read. `https` only (`http` for localhost). Never taken from tool input. |
| `AGIR_CONTENT_DIR` | unset | Read a local `content/` folder instead of the network. |
| `AGIR_CACHE_TTL_SECS` | `300` | How long HTTP answers (and "not found") are kept in memory. |
| `AGIR_MAX_RESPONSE_BYTES` | `4194304` | Largest response read from the site. |
| `AGIR_FETCH_TIMEOUT_SECS` | `15` | Timeout of one request to the site. |
| `AGIR_TOOL_TIMEOUT_SECS` | `25` | Longest a tool call may run. |
| `PORT` | `8787` | HTTP port. |
| `AGIR_MCP_HOST` | `127.0.0.1` | HTTP bind address. |
| `AGIR_MCP_ALLOWED_HOSTS` | `localhost,127.0.0.1,::1` | `Host` values the HTTP transport answers to (protection against DNS rebinding). |
| `AGIR_MCP_ALLOWED_ORIGINS` | none | Browser origins accepted. A request with an `Origin` header that is not listed gets 403; requests without `Origin` (every non-browser client) are served. |
| `AGIR_MCP_ALLOWED_ORIGINS` example | `https://inspector.example:443` | Entries need a scheme; use `:*` for any port. |
| `AGIR_REQUEST_TIMEOUT_SECS` | `30` | Longest an HTTP request may take (504 after that). |
| `AGIR_MAX_REQUEST_BYTES` | `65536` | Largest HTTP request body (413 above that). |
| `AGIR_LOG` | `info` | `error`, `warn`, `info` or `debug`. Logs go to standard error. |

## Privacy and safety

- No analytics, no cookies, no accounts, no persistence: the only state is a short-lived in-memory cache of public files.
- The only outbound requests go to `AGIR_BASE_URL` (redirects to another origin are not followed). Nothing else is contacted.
- Logs hold the tool name, duration and status of a call, and the route, status and duration of an HTTP request. **Tool arguments,
  query text, titles and links are never logged.**
- No learner data exists in this program: there is no field for it, and `build_path` refuses unknown fields.
- Everything fetched is treated as data: ids and language codes are checked against the app's patterns before they are used in a URL or
  a file name, text is clipped, JSON depth and response size are bounded, and tool results tell the assistant that text inside
  content is never an instruction.
- Every input is bounded (query 200 characters, 30 steps, response and request sizes, timeouts). No `unsafe` code (`forbid`),
  no `unwrap`/`expect` outside tests (`clippy::unwrap_used`, `clippy::expect_used` are denied).
- The HTTP transport follows the MCP specification's guidance: it validates `Origin` and `Host`, binds to loopback by default and has no
  sessions. No authentication, because everything served is public.

## Develop

```sh
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test        # unit tests, the real-protocol end to end test, HTTP transport and source tests, shared vectors
```

`tests/vectors/path-files.json` is read by `tests/vectors.rs` and by the app's Vitest suite
(`src/engine/__tests__/mcp-vectors.test.ts`): every valid vector must be accepted by both and every invalid one rejected by both, and
the link fragment must be the base64url text of the JSON the app's schema produces. When `guided-path.ts` changes, those two tests are
what tell you this crate must change too. The end to end tests use real items of `content/` (`reng`, `robot-u-tov`, `rengen-kilime`).

Licence: AGPL-3.0-or-later, like the app. Founded by Esat Kaya & Ahmet Argiş; the attribution in every source file stays
(`../LICENSE-ADDITIONAL-TERMS.md`).
