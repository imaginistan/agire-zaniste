# Security policy

## Reporting a vulnerability

Please do **not** open a public issue for security problems. Send a private report to the maintainers (GitHub private vulnerability reporting on the repository, or the contact listed in `GOVERNANCE.md`). You will get an acknowledgement within 7 days.

## What is in scope

- The web application under `app/` and `src/`
- The studio API routes (`/api/studio/*`), the signing route (`/api/credentials/sign`) and the content route (`/content/*`)
- The service worker (`public/sw.js`)
- The credential format and verification (`src/credentials/`)

## Design notes that matter for security

- **No learner data on the server.** Progress, names and drafts live only in the browser's IndexedDB. The signing route receives a module id and a salted hash of the learner's name; the salt stays on the device (diploma format 2), so the hash cannot be reversed with a name list. Scores are never sent.
- **Signing is not an oracle.** `/api/credentials/sign` accepts only `{ language, ageGroup, subjectId }` (strict schema; `ageGroup` is the wire name of the level, one of three fixed legacy values, see docs/DECISIONS.md #69) and writes the issuer and the achievement text itself from the curriculum. A signature attests that this school issued the diploma for a real module; it is not proof of assessment, because progress is device-only.
- **Verification trusts only known issuers.** `/verify` shows "valid" only for this deployment's own key or an issuer listed in `config/trusted-issuers.ts`, and shows the issuer name from that record. An intact signature from any other issuer is shown as "issuer unknown", never as valid.
- **Studio routes need a secret.** `/api/studio/generate` and `/api/studio/publish` work only for a request that passed the private gate (`ACCESS_CODE` cookie) or presents `STUDIO_CODE` (at least 12 characters, compared in constant time, wrong guesses rate-limited). Without either they answer 503 and the studio uses its offline paths.
- **Invite links.** `/unlock#<code>` opens the private gate for one tester: the code rides in the URL fragment (never sent to the server, so not in logs or referrers), the unlock page removes it from the address bar and posts it like a typed code. Whoever holds the link holds the code; withdraw it by removing that code from `ACCESS_CODE`.
- **Secrets** (`LLM_API_KEY`, `GITHUB_TOKEN`, `ISSUER_PRIVATE_KEY`, `STUDIO_CODE`, `ACCESS_CODE`) are read only in server-side code and are never sent to the client.
- **Model output is untrusted.** Everything the LLM returns is validated with Zod before it is shown or stored; a clarifying question is capped at 500 characters and the raw reply is never echoed.
- **Request bodies** are read through a byte-counting stream with a per-route limit; invalid JSON is a 400.
- **Content route** confines paths to the `content/` directory, serves an allow-list of MIME types with `nosniff`, and every `/content/*` file is served with `Content-Security-Policy: sandbox`.
- **Headers.** Every route sends a Content-Security-Policy (`frame-ancestors 'none'`, no remote scripts), `Referrer-Policy: no-referrer`, a `Permissions-Policy` that allows only the microphone, `nosniff`, and HSTS in production. See `src/lib/security/headers.ts` and docs/DECISIONS.md #56 for why `'unsafe-inline'` stays in `script-src`.
- **Agir packages** may only use allow-listed relative paths, and their media live under `/content/agir/<digest>/`, never at a path of the school's own content.
- **Rate limiting** is in-memory and per instance. The client address comes from `CLIENT_IP_HEADER`, the platform (Vercel), or `TRUSTED_PROXY_HOPS`; without any of them all clients share one larger bucket per route. Put a reverse proxy with rate limiting in front of multi-instance deployments.

## Supported versions

Only the latest release on the default branch receives security fixes.
