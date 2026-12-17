# Contributing

Thank you for helping build a school for children who were denied one. There are three ways in.

## 1. Teachers: add a lesson without touching code

1. Open the app, go to **Settings → Teacher mode**, then open the studio bubble (or `/studio`).
2. Describe your lesson. With an AI provider configured the assistant builds it; without one, type one card per line as `word = meaning = 🍎` (first line = title).
3. Record your voice for each card with the record buttons.
4. Choose how you appear in the permanent record (real name, pen name or the teacher collective), tick the contribution statement and the permanence consent, and press **Approve and publish**. The studio signs off the contribution for you (see "Contribution statement" below). If the server has no GitHub token you get a `.zip` with instructions instead.
5. A language steward reviews the lesson; you may be asked to fix spelling or add a recording.

## 2. Language communities: add a language

Follow `docs/ADDING_A_LANGUAGE.md` — three steps: registry entry, UI messages, lessons folder. Name your first language stewards in the pull request.

## 3. Developers

```bash
npm install
npm run dev            # http://localhost:3000
npm run ci             # headers, content validation, typecheck, lint, tests, build
npm run test:e2e       # Playwright smoke tests (needs `npx playwright install chromium`,
                       # or E2E_BROWSER_PATH=/usr/bin/google-chrome to use an installed browser)
```

Rules that CI enforces:

- Every file in `src/`, `app/`, `config/` and `scripts/` starts with the attribution header (`npm run check:headers -- --fix`).
- `content/` must validate (`npm run validate:content`); regenerate the index after adding lessons (`npm run content:index`).
- No UI text in code — use `messages/*.json`.
- Game logic lives in `src/engine` (pure TypeScript, unit-tested), not in components.
- No learner data leaves the device. If your change sends anything to a server, say so in the PR and expect questions.

Commit messages follow `type(scope): summary` (`feat(studio): …`, `content(ku-sorani): …`, `fix(engine): …`). Pull requests use the template; content PRs use `.github/PULL_REQUEST_TEMPLATE/content.md`.

## How this project is built: AI assistance, stated plainly

Most of the code in this repository was written with AI coding assistants, and the commit history says so: those commits carry a `Co-Authored-By` line naming the model. The two founders decide what is built, set the rules it must obey (the Charter, the tests, the checks in CI) and accept or reject the result; the assistant is a tool, and nothing it writes is exempt from those checks.

The same applies to you. You may use AI tools for code, on three conditions: say so in the commit (a `Co-Authored-By` line is enough), run the full `npm run ci` yourself, and remember that the sign-off below is yours — you answer for what you submit, whoever typed it. Text in Kurmancî, Soranî, Zazakî or any other language of the school is different: machine-written wording is never published as it stands. It is marked for review and a speaker of the language checks it first.

## Contribution statement (DCO) — no copyright assignment, ever

Agirê Zanistê never asks anyone to sign a contributor licence agreement or to assign copyright (GOVERNANCE.md §4). You keep the copyright on what you contribute. Instead, every contribution carries two short statements:

1. **Developer Certificate of Origin 1.1** (`DCO.txt`): you made the contribution, or have the right to share it, under the project's licence, and you understand that the record is public and permanent.
2. **Community relicensing permission:** you also allow your contribution to be published under another licence **only if** that licence was chosen by a community vote held under GOVERNANCE.md §5 **and** respects the Charter (GOVERNANCE.md §4): a free licence at least as protective as AGPL-3.0-or-later (code) or CC BY-SA 4.0 (content), keeping the share-alike requirement. This permission can be used for nothing else, and it can never make the project closed, paid or non-share-alike.

Developers make both statements by adding a sign-off line to every commit (`git commit -s`):

```
Signed-off-by: Your Name <you@example.org>
```

A pen name is accepted as long as it is the name you are known by in the project; you do not have to reveal your legal identity. CI rejects pull requests with commits that are not signed off.

Teachers using the studio make the same statements by ticking the contribution box; the studio adds the sign-off to the commit with the name they chose (pen names and the teacher collective included) and their anonymous teacher id instead of an e-mail address.

## Licences

Code is released under AGPL-3.0-or-later with the additional attribution terms in `LICENSE-ADDITIONAL-TERMS.md`. Content is released under CC BY-SA 4.0 (or a later version). Both may only move to another licence through the community vote described above.
