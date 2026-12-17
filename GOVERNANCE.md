# Governance

Agirê Zanistê is a commons: the code is shared by everyone, the content belongs to the language communities that create it, and the project is stewarded by its founders together with the people who do the work. This document says who decides what, and how that can change.

## 1. Roles

### Founders and stewards
**Esat Kaya** and **Ahmet Argiş** founded the project and hold a permanent steward role together:
- guardian of the mission in `MANIFESTO.md` and of the founder attribution (`LICENSE-ADDITIONAL-TERMS.md`);
- guardian of the Charter (§4): they check that licence proposals respect it (§5.3) but hold no veto over the community vote;
- holds the project name and logo and decides who may use them (see §8);
- final say in disputes that the maintainers cannot resolve (§7);
- may name successors or a steering council; the role does not expire.

### Maintainers
People with merge rights on the main repository. They review code, keep CI green, cut releases and uphold this document. A new maintainer is proposed by an existing maintainer and accepted when no maintainer objects within 14 days (lazy consensus). Maintainers who are inactive for 12 months become emeritus.

### Language stewards
Each content language (`content/languages.json`, field `stewards`) has one or more **language stewards**: native speakers trusted by that community to judge spelling, meaning and age-appropriateness. Stewards:
- approve or request changes on every content pull request for their language — **no lesson is merged without at least one steward approval**;
- maintain the curriculum file and the CEFR mapping for their language;
- may create a *language council* with its own internal rules, as long as those rules do not conflict with this document.

A community adds a language by opening a pull request that adds the registry entry, the UI messages and at least one lesson, and names its first stewards. Maintainers merge it when the technical checks pass; the stewards decide about the content.

### Subject stewards
Lessons outside language learning (mathematics, physics, chemistry, biology, music, …) are also reviewed by a **subject steward**: a teacher of that subject who checks that the content is correct. A science lesson in Kurmanji needs both a Kurmanji language steward and a science subject steward.

### Contributors
Anyone who opens an issue or pull request. Teachers who publish through the studio are contributors; their name is recorded in the lesson's `contributor` field.

## 2. The core and its deployments

Agirê Zanistê is a **core**: the shared code, the lesson format and these rules. It belongs to no organisation. Institutions, associations and language communities run **deployments** of the core on their own servers, with their own diploma keys, and decide their own curricula within it.

- A deployment may be operated and funded by any organisation; that organisation does not thereby gain any say over the core.
- Supporters are thanked publicly by name; support never buys a seat in core decisions.
- The core takes no side between political movements. It stands for one thing: every child's right to learn in the language of their home.

## 3. Decisions

- **Day-to-day changes** (bug fixes, small features, content): pull request + review, merged by a maintainer (and a language steward for content).
- **Significant changes** (architecture, schema versions, licensing, governance, anything that affects every language): an RFC issue titled `RFC: …`, open for at least 14 days. Adopted by lazy consensus: if no maintainer or steward raises a blocking objection, it is accepted. A blocking objection must state what would resolve it.
- **Schema changes** must keep existing lessons valid or ship a migration script and bump `schemaVersion`.

## 4. The Charter — what no vote can change

These eight commitments are the ground the project stands on. They are **entrenched**: no vote, majority, RFC, founder decision, maintainer, deployment, sponsor or future organisation can remove or weaken them, and every other rule in this document is read in their light. A proposal that would break them is out of order and is not put to a vote (§5.3).

1. **Free for children, forever.** Learning in Agirê Zanistê costs children and families nothing. There is no fee, paywall, subscription or "premium" tier for learning, now or later.
2. **No advertising, no sale of data.** The platform never shows advertising and never sells, rents or trades data about anyone.
3. **Children's data never leaves the device.** No learner accounts, no tracking, no analytics on children, no server-side storage of learner data. Progress lives on the child's device only.
4. **Licences only become more free.** Code stays under AGPL-3.0-or-later and content under CC BY-SA 4.0 or later, or moves to another free licence that is at least as protective, chosen under §5. The share-alike (copyleft) requirement can never be removed; the project can never become closed, proprietary or non-share-alike.
5. **The founders are always credited.** The attribution to Esat Kaya and Ahmet Argiş as founders is preserved in every copy and derivative work (`LICENSE-ADDITIONAL-TERMS.md`).
6. **The core stays above politics.** The core carries no flags, party symbols or political positions; it stands only for every child's right to learn in the language of their home. Each deployment decides for itself.
7. **Teachers may stay unnamed.** Teachers can always publish under a pen name or as the anonymous teacher collective, and are never required to reveal their legal identity.
8. **No copyright assignment, ever.** Contributors keep their copyright. The project never asks for a contributor licence agreement (CLA) or a copyright transfer; contributions carry only the Developer Certificate of Origin and the community relicensing permission (`CONTRIBUTING.md`).

## 5. Changing a licence: the community vote

Within the Charter (§4.4) the community may move code or content to a newer or better free licence — for example a future version of AGPL or CC BY-SA, or a licence that protects against a harm today's licences do not foresee. Contributors gave advance permission for this, limited to the procedure below (`CONTRIBUTING.md`). The community can vote to strengthen freedom; it can never vote to weaken it.

### 5.1 Proposal
Anyone may open an RFC titled `RFC: Licence — …` with the full text of the proposed licence, which parts of the project it covers, and why. The RFC stays open for discussion for **at least three months** before any vote.

### 5.2 Who may vote
A **voter** is a person whose first accepted contribution (lesson, recording, translation or code) is at least **one year** old and who has at least **three accepted contributions**. One person, one vote. Voters may vote under a pen name; teachers identify with their anonymous teacher id, developers with their account. Creating several identities to vote more than once voids those votes and is a conduct violation.

Each voter belongs to the **language community** of their contributions (the community of most of them if mixed); contributors of code only form the **core community**. A community counts in §5.4 when it has at least five voters.

### 5.3 Guardian check
Before a vote, the founders — or the successors or council they named (§1) — confirm in writing that the proposal respects the Charter. They may refuse a proposal **only** because it breaks the Charter and must give their reasons publicly. They have no veto over proposals that respect it, and when it comes to the vote, they vote like any other voter.

### 5.4 Vote and adoption
- The vote is open for **30 days**, held with an open-source participation tool (for example Decidim or Loomio), and its results are published in full.
- **Quorum:** at least **30 %** of all voters take part.
- **Double majority:** the proposal is adopted only if
  1. at least **two thirds** of all votes cast approve it, **and**
  2. it is approved by a simple majority of voters in a **majority of the counted communities** (§5.2).

  So the largest community cannot decide alone, and no small group can block a change the whole community wants.
- An adopted licence applies to contributions made under the community relicensing permission. Contributions made before that permission existed move only with their authors' consent.

## 6. Other principles

Changing these requires an RFC, the agreement of the founders and a two-thirds majority of active maintainers and language stewards:

1. Any language community may run its own deployment and issue its own diplomas.
2. Every lesson is reviewed by a language steward (and a subject steward where it applies) before it is merged.

## 7. Conflicts

Disagreements are first discussed in the issue or RFC. If no agreement is reached in 30 days, the maintainers vote; a tie or a dispute about this document itself goes to the founders, whose joint decision is final for that matter. Conduct problems are handled under `CODE_OF_CONDUCT.md`.

## 8. Name, logo and deployments

Deployments that run unmodified releases, or modifications that follow `LICENSE-ADDITIONAL-TERMS.md`, may call themselves "Agirê Zanistê — <community>". Forks that change the mission must use another name (AGPLv3 §7(e)). Institutions that issue accredited diplomas on their own deployment are listed in `docs/ACCREDITATION.md` once a maintainer has checked their issuer profile.

## 9. Changing this document

By RFC (§3), with the agreement of the founders. The Charter (§4) and the voting rules that protect it (§5) cannot be weakened by this or any other procedure; §5 may only be changed to make the vote harder to capture or more inclusive of small language communities.

Until a Belgian lawyer has reviewed §5 and the community relicensing permission, this English text is authoritative; translations (for example `docs/tr/ANAYASA.md`) help people read it.
