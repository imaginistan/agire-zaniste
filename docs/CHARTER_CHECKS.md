# Charter checks: code is law, as far as code can be

The Charter (`GOVERNANCE.md` §4) has eight commitments that no vote can change. Until now nothing
checked them. `npm run check:charter` does: it runs in `npm run ci` and as its own step in the CI
workflow, and it fails the build when the code breaks one of them in a way a machine can see.

It is a smoke alarm, not a judge. For every commitment the command prints two lines in plain
English: **checked** (what it looked at) and **cannot be checked by a machine** (what it cannot
see). Read both. A green run means "none of the traces we know how to look for were found", never
"the commitment is kept". People still keep the Charter: maintainers, language stewards and anyone
who reads a pull request.

If a check fails, do not weaken it. Fix the code, or raise it as a Charter question. If you
believe a check is wrong, change it in a pull request of its own, in the open.

## Where things live

| File | What it is |
|---|---|
| `scripts/check-charter.ts` | the command; prints the report and sets the exit code |
| `scripts/lib/charter.ts` | the pure rules (text in, findings out) |
| `scripts/lib/charter-run.ts` | reads the repository and applies the rules, commitment by commitment |
| `scripts/charter-deny.json` | packages, domains and code patterns that are not allowed; the licences that are |
| `scripts/charter-allow.json` | every place that may talk to a network or touch a cookie |
| `scripts/lib/__tests__/charter.test.ts` | Vitest: each rule fails on a file that breaks it, and the real repository passes |

## The eight commitments

### 1. Free for children, forever
**Checked.** No payment, subscription or in-app-purchase package in `package.json` or the lock
file (Stripe, PayPal, Paddle, Lemon Squeezy, RevenueCat, Mollie, Adyen and others on the list). No
source file imports one, names a payment domain or calls a browser payment API (`PaymentRequest`,
digital goods). The Content-Security-Policy does not allow a payment domain. No app route and no
interface message key is about price, pricing, subscription, premium, paywall, checkout, billing,
upgrade or purchase.
**Cannot.** A page that asks for money in plain words, a link to an outside shop, or a deployment
that adds its own fee. The list of names is a floor: a new payment company is not on it until
someone adds it.

### 2. No advertising, no sale of data
**Checked.** No advertising, analytics, session-replay or tracker package (Google Analytics and Tag
Manager, Facebook pixel, Segment, Mixpanel, Amplitude, Hotjar, Sentry, PostHog, Plausible, Matomo
and more). No source file or the service worker imports one, names an ad or tracker domain, or calls
a tracker global (`gtag`, `fbq`, `dataLayer`, `posthog`, …). The Content-Security-Policy, built the
way production builds it (`src/lib/security/headers.ts`), names none of them and allows no outside
script host.
**Cannot.** A sale or trade of data that happens outside the code: a host reading its logs, a
deployment adding a tracker at the server. Also a tracker nobody has listed yet.

### 3. Children's data never leaves the device
**Checked.**
- Every place in `src/`, `app/` and the service worker that can reach a network (`fetch(`,
  `XMLHttpRequest`, `sendBeacon`, `WebSocket`, `EventSource`, `new Request`, a `<form>` that
  submits, an HTTP library or an in-browser model loader) must be in `scripts/charter-allow.json`.
  An entry names the file, the number of call sites, a destination kind (this school's own files,
  the studio routes, the credentials sign route, the teacher's own AI, video hosts for Agirê TV, an
  issuer key lookup, server-side publishing, the service worker, the access gate) and a one-line
  justification. A call site that is not listed fails the build, and so does a different *number* of
  call sites in a listed file: that is how an extra call hidden in an allowed file is caught.
- A file that sends a request body and also reads learner storage (IndexedDB through `idb-keyval`,
  `src/lib/storage`, the progress and settings hooks) must say in the allow-list what the body may
  hold.
- No `document.cookie` anywhere. Cookie code only in the four access-gate files named in the
  allow-list; `Set-Cookie` is written in `app/api/unlock/route.ts` only.
- The diploma sign request (`src/credentials/sign-request.ts`) has exactly the fields `language`,
  `ageGroup` and `subjectId` (a salted SHA-256 of the name) and is a strict object: it refuses any
  extra field. This is a snapshot: changing it breaks the test on purpose.

**Cannot.** What a request really contains at run time. The scan sees that a call exists and where;
it does not follow a variable. A reviewer must read the allow-list entry and the diff and be sure
no learner data goes into an allowed call. It cannot see what a host logs (IP addresses), a browser
extension, or an operator who copies a child's device.

Adding to the allow-list is allowed and normal (a new feature may need a call), but the line is part
of the diff, so it is read by a person.

### 4. Licences only become more free
**Checked.** `LICENSE` is the AGPL version 3; `package.json` and `config/project.ts` say
AGPL-3.0-or-later for code and CC-BY-SA-4.0 for content. The lesson, book and lexicon schemas accept
only CC-BY-SA-4.0; the video schema accepts only free licences (CC-BY-SA-4.0, CC-BY-4.0, CC0-1.0).
Every production dependency, including the ones npm pulls in indirectly, declares a licence on the
allow-list of licences that can sit under the AGPL (`agplCompatibleLicences` in
`scripts/charter-deny.json`: MIT, ISC, BSD, Apache-2.0, MPL-2.0, LGPL, GPL-3.0 and a few others). The
licence is read from `node_modules/*/package.json`, so run `npm ci` first. SPDX expressions are
understood: `(MIT OR GPL-3.0-or-later)` passes, `(MIT AND Proprietary)` does not. Anything else
fails with the package name. Optional platform builds that are not installed on the machine are
skipped, and the count is printed.
**Cannot.** Whether a package's real licence text matches what it declares, whether a teacher's
lesson is really theirs to give, or whether a licence chosen later by the community vote
(`GOVERNANCE.md` §5) is at least as protective. If such a vote ever passes, this list is changed in
the same pull request.

### 5. The founders are always credited
**Checked.** `npm run check:headers` is run from here: every file in `src/`, `app/`, `config/` and
`scripts/` begins with the attribution header. `config/project.ts` still names Esat Kaya and Ahmet
Argiş as the default founders. `LICENSE-ADDITIONAL-TERMS.md` exists and names both.
**Cannot.** Whether the credit is shown where people can see it, or kept in somebody's fork. That
is for the licence and, in the end, for a court.

### 6. The core stays above politics
**Checked.** No flag emoji (country flags, black, white, red or triangular flags) in the text files
of `src/`, `app/`, `config/`, `content/`, `messages/` and `public/`.
**Cannot.** Nearly everything. Whether a picture, a word, a lesson or a list is political is a
judgement about meaning and context. There is **no list of party, organisation, movement or thinker
names** on purpose: inventing one would itself take a political position, and a name list is easy to
dodge. This commitment is carried by reviewers and language stewards. The machine only catches the
one thing that is a plain symbol.

### 7. Teachers may stay unnamed
**Checked.** The contributor schema requires only `name` (a display name that may be a pen name) and
has no e-mail, legal name, phone, address or account field. The attribution choices still include
`pseudonym` and `collective`, in the schema and in the publish form
(`src/components/studio/publish-section.tsx`). The publish route does not ask for an e-mail or a
legal name.
**Cannot.** Whether a teacher's own words or recording give them away, what a server logs, or whether
the platform that hosts the pull request wants an account. A teacher who must stay safe should read
the privacy notes in the studio.

### 8. No copyright assignment, ever
**Checked.** No file anywhere is named `CLA*`. No workflow or code mentions a contributor licence
agreement or a CLA service (documents that make the promise may say the words). The DCO workflow
(`.github/workflows/dco.yml`) exists and checks every commit for `Signed-off-by`; `DCO.txt` exists.
**Cannot.** What a maintainer asks a contributor in an e-mail or a chat, or terms a future
organisation sets outside this repository.

## Running it

```
npm run check:charter      # the report; exit code 1 on any failure
npm run test               # includes the rules' own tests (scripts/lib/__tests__/charter.test.ts)
```

A failure looks like this:

```
3. Children's data never leaves the device: FAILED
   FAIL: src/lib/new-thing.ts:12 has a network call (fetch call) and is not in scripts/charter-allow.json. …
```

## What this does not give you

It does not make the project trustworthy by itself. It makes the cheap betrayals loud: a tracker
slipped in by an update, a fetch added in a hurry, a licence swapped in a dependency. The rest is
what the Charter always said: people, in the open, who may not weaken it.
