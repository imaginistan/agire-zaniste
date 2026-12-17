# The MCP server (`mcp/`)

A short design note. How to run and use it is in `mcp/README.md`.

## What and why

`agir-mcp` is a read-only [MCP](https://modelcontextprotocol.io) server. A parent or teacher who already uses an AI assistant can
ask it for lessons, books and films in Kurdish, Arabic or Persian, and get back a **learning path** (docs/DECISIONS.md #70) as a link
that opens in the app on their own device. It meets the adult where they already are (decision #70: the adult first) and adds no
account, no server-side state and no learner data (Charter).

It is a client of the **public content only**: `/content/languages.json`, `/content/index.json`, lesson, book and film files. It does
not import app code; the two programs agree through a shared vector file (`mcp/tests/vectors/path-files.json`) that the Rust tests and
`src/engine/__tests__/mcp-vectors.test.ts` both read.

## Shape

- `source/` is the one seam: `ContentSource` with `HttpSource` (reqwest + rustls, timeouts, size cap, small TTL cache, no redirect to
  another origin) and `DirSource` (a local `content/` folder).
- `model.rs` reads the public files leniently and checks ids against the app's patterns. `search.rs` is deterministic folded
  substring/word matching. `path.rs` holds the path rules and the link. `server.rs` has the six tools. `transport.rs` has stdio and
  stateless streamable HTTP (Host and Origin checks, body limit, request timeout).
- SDK: `rmcp` 3.12 (the official Rust SDK). Protocol: revision 2026-07-28 (no handshake, no sessions) and, for older clients, the
  classic `initialize` revisions, both served without a session.

## Findings about the app that the server depends on

1. **`/{locale}/path/open#p=` does not exist yet.** The link the server returns points there. In this branch `/{locale}/path/[id]` would
   take `open` as a path id. A small app change is needed: a page that reads `#p=` (base64url, UTF-8 JSON) on the device, validates it
   with `pathFromFile`, adds the path to the device's list and opens it. Until then the link does not work. The app side is a separate
   change and was not made here.
2. **There is no public list of books or films.** `content/index.json` lists lessons only. Over HTTP the server can search lessons and
   can check a book or film by id, but cannot search books and films. Fix on the app side: let `scripts/build-content-index.ts` also
   write `books` and `videos` summaries into the index (the server already reads them if present).
3. Zod 4 counts string length in code points, the app's editor in UTF-16 units. `validate_path` follows the file schema; `build_path`
   also stays within the editor's limits.

## Hosting options (no host has been chosen; nothing is deployed)

The server is stateless and public, so any of these works; the choice is about who runs it and what it costs.

| Option | Good | Costs / risks |
| --- | --- | --- |
| **Nobody hosts it; people run `agir-mcp stdio` locally** | Nothing to operate, no logs of anyone, no cost. | A parent must install a binary and edit assistant settings; not realistic for most. Needs released binaries. |
| **Small VM or container platform** (any provider) running `agir-mcp http` behind TLS | Simple, cheap, works with remote connectors; stateless, so it can scale to zero. | Someone operates it. Set `AGIR_MCP_HOST`, `AGIR_MCP_ALLOWED_HOSTS` and a TLS front; add rate limits at the proxy. |
| **Next to the app** (same provider as the PWA) | One place, one domain, one set of logs. | A Rust binary may not fit the app's platform; then it is a separate service anyway. Not evaluated. |
| **Serverless / edge functions** | No servers to look after. | Needs an adapter or a rewrite (the current code uses tokio and a native TLS stack). Not evaluated; probably the most work. |
| **A volunteer or partner organisation hosts it** | Spreads the load and the cost. | Trust and continuity; the base URL and logs are theirs. Must keep the Charter rules (no analytics, no learner data). |

Whatever is chosen: the host's own access logs hold IP addresses, so choose short retention (the program itself logs only tool name,
route, status and duration). Anyone can call a public endpoint, so rate-limit at the proxy. Set `AGIR_BASE_URL` to the real address of
the app so links point at it. No authentication is needed for public content; if one is ever added, do it in front of the program.

## Tested and not tested

Tested: unit tests, the full protocol over a duplex channel (initialize, tools/list, every tool), the HTTP transport on a real socket
(both protocol revisions, Origin and Host refusal, body limit, timeout), the HTTP source against a local server that serves `content/`.
Not tested: a real assistant, the live site, any deployment.
