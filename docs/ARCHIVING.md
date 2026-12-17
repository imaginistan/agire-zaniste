# Archiving lessons on Zenodo

Each reviewed lesson gets its own DOI on Zenodo (operated by CERN), credited the way the teacher chose in the studio: real name, pen name, or the teacher collective.

## One-time setup (founders)
1. Create an account on https://sandbox.zenodo.org (test) and later on https://zenodo.org (real).
2. Create the community `agire-zaniste` on each (Communities → New community). The founders are its curators; curators accept or reject records.
3. Applications → Personal access tokens → New token with scopes `deposit:write` and `deposit:actions`.
4. In the GitHub repository: Settings → Secrets and variables → Actions:
   - `ZENODO_TOKEN` — the token
   - `ZENODO_URL` — leave empty for the sandbox; `https://zenodo.org` when going live
   - `ZENODO_CORE_DOI` — the DOI of the archived core release (after the first GitHub release is archived)

## How it runs
- A steward reviews a lesson PR, sets `"needsReview": false`, and merges.
- `.github/workflows/zenodo.yml` deposits the changed lessons (JSON plus recordings) and commits `content/zenodo-records.json`.
- Improving a lesson: raise its `version`; the next merge publishes a new version under the same concept DOI.
- Preview without touching Zenodo: `npx tsx scripts/zenodo-deposit.ts --all --dry-run`.

## What is permanent
Zenodo records cannot be deleted by us once published; only new versions can be added. That is why the studio asks every teacher for explicit consent and offers the pen name and collective options.
