# Registering the software (Zenodo DOI, Software Heritage)

The repository already contains the metadata both services read: `CITATION.cff`, `.zenodo.json` and `codemeta.json`. Fill in the real project name, founder and repository first (`npm run rename-project -- "Name" slug --founder "Founder" --owner github-owner`) and add an ORCID to `CITATION.cff` if you have one.

## Zenodo (CERN) — DOI for each release

1. Sign in at https://zenodo.org with GitHub.
2. Under *GitHub* in your Zenodo account, switch the repository **on**.
3. Create a GitHub release (tag `v0.1.0`, …). Zenodo archives it automatically and mints a DOI; the first release also gets a *concept DOI* that always points to the latest version.
4. Put the concept DOI badge into `README.md` and the `doi` field into `CITATION.cff`.

`.zenodo.json` controls the title, description, creators, licence and keywords of the record.

## Software Heritage (UNESCO) — permanent archive

1. Go to https://archive.softwareheritage.org/save/ and submit the repository URL ("Save code now"). The archive crawls public repositories regularly afterwards.
2. Software Heritage reads `codemeta.json` for metadata.
3. For a citable permanent identifier use the SWHID shown on the archived repository page, e.g. `swh:1:dir:…`, and add it to `CITATION.cff` under `identifiers`.

## Keep them in sync

`CITATION.cff`, `.zenodo.json` and `codemeta.json` carry the same version and date; bump all three with every release (a release checklist is in `.claude/skills/release-check/SKILL.md`).
