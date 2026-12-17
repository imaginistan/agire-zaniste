# Launch dossier

Turkish version: [LAUNCH.tr.md](LAUNCH.tr.md)

Status: working document of the founders, prepared 13 November 2026. All facts about other organisations come from the research notes, checked on 2026-11-13, and are only as good as those sources. Where the research could not confirm something, it is marked **not verified** and is not filled in from memory. Nothing here is a promise of an outcome: no organisation has agreed to anything, and no partnership or endorsement exists.

Contents: (a) before the announcement, (b) order of contacts, (c) publication plan, (d) venues, (e) funding options.

## (a) What must be true before the public announcement

Tick each item only when a person has checked it. Keep dates and names next to the ticks.

**Language review**
- [ ] For each of Kurmancî, Soranî, Zazakî, Arabic and Persian: the status of `messages/<locale>.json` is stated honestly (reviewed by whom and when, or still a draft). See [TRANSLATING.md](TRANSLATING.md) and [TRANSLATION_COVERAGE.md](TRANSLATION_COVERAGE.md).
- [ ] Every lesson shown to children has been reviewed by a language steward, or is clearly marked `needsReview: true` (see the warning in the README).
- [ ] The names of the language stewards are recorded in `content/languages.json` (or the gap is stated openly).

**Security (from entry 58 of [DECISIONS.md](DECISIONS.md), "Security hardening after the November audit")**
- [ ] `STUDIO_CODE` is set on every public deployment, at least 12 characters. Without it the studio routes answer 503 and the studio works on the device only.
- [ ] The issuer is configured: `ISSUER_PRIVATE_KEY` (made with `npm run keys:generate`, backed up offline), `NEXT_PUBLIC_ISSUER_URL` and `NEXT_PUBLIC_ISSUER_NAME`; `/.well-known/issuer.json` shows the right name and public key (see [ACCREDITATION.md](ACCREDITATION.md)).
- [ ] `config/trusted-issuers.ts` is empty or lists only schools whose issuer profile a maintainer has checked.
- [ ] Behind a proxy, `CLIENT_IP_HEADER` or `TRUSTED_PROXY_HOPS` is set; otherwise all clients share one rate-limit bucket per route.
- [ ] Every deployment runs the same release (diploma format 2); a link from a format 2 deployment opened on one that still runs format 1 shows a name mismatch.
- [ ] If the teacher's own AI sits on a raw LAN address, `CSP_CONNECT_EXTRA` is set; otherwise leave it unset.
- [ ] Repository secrets for the Zenodo workflow (`ZENODO_TOKEN`, optionally `ZENODO_URL`, `ZENODO_CORE_DOI`) are set, or the workflow is knowingly left on the sandbox.
- [ ] `npm run ci` passes and the `/release-check` procedure in the repository is done.
- [ ] [SECURITY.md](../SECURITY.md) names a real way to report a problem.

**Legal entity decision** (the founders decide; record the decision and the date here)
- [ ] Decision taken: found a Belgian VZW now, later, or stay without a legal entity for now. Facts from the notes: a VZW needs at least two founders (natural or legal persons), a non-profit aim tied to specific activities, no distribution of profit, statutes by private deed (a notary is only mandatory for an international vzw), signed by all founders and filed with the clerk of the enterprise court; registration in the UBO register follows. The page checked does not state costs or timeline. Source: VLAIO, "oprichten van een vennootschap/vzw" (checked 2026-11-13).
- [ ] Consequence understood: some funders in section (e) accept only legal entities (DOEN) or need a legal entity at least two years old (Erasmus+ cooperation partnerships). NLnet accepts individuals and collectives without a legal entity, per the notes.
- [ ] A Belgian lawyer has reviewed [GOVERNANCE.md](../GOVERNANCE.md) section 5 and the community relicensing permission, or the announcement says that this review is still pending (GOVERNANCE.md states that the English text is authoritative until then).
- [ ] The repository owner is settled: it lives under a personal account for now; the plan in entry 39 of DECISIONS.md is to transfer it to a GitHub organisation.

**A human-written English summary**
- [ ] A short English summary of the project exists, written by the founders (or by a human translator working from their text). The same summary can be used for the announcement, the preprint abstract and applications.
- [ ] The summary says plainly what is not yet reviewed (translations, lessons).

**Neutrality check**
- [ ] The announcement makes no claim of partnership, endorsement or affiliation with any institution, state or movement that has not agreed to it in writing.

## (b) Order of contacts

### The founders' decisions (recorded 13 November 2026)

1. The founders have decided to present the project **first to KNK (Kurdistan National Congress) and to Kurdish institutes**.
2. The founders have decided to leave the **NLnet application to last**.

These are the founders' decisions. They are recorded here as given.

Two things the reader should know, stated neutrally:

- **Where the research differs.** The research notes recommend a different order (below), whose phase 1 includes a short email to NLnet and requesting the security token early, because NLnet's next deadline is 3 January 2027, 12:00 CET. Presenting to Kurdish institutions first and NLnet last changes that sequence, and the 3 January 2027 round may then not be reachable. The notes say a token must be requested by email before applying. Nothing in the research says whether a later round would be available.
- **KNK was not researched.** The notes contain no verified information about KNK (no contact route, no stance, no date). The research notes list "political umbrella organisations such as KNK" among the things they did not research, and add this note, repeated here: an early, visible relationship with such organisations may affect the project's "above politics" position (Charter commitment 6), and funders with links to Europe or the Middle East may look more closely; the form of any such relationship should be weighed deliberately before funding applications. Whether and how that matters is for the founders to judge.

### The recommended order in the research notes, in three phases

This is the order the research notes recommend, reproduced as written. Date checked for every entry: 2026-11-13. Only what the notes verified is given.

**Phase 1: now to December 2026, build your own ground**

- *Belgian VZW.* What it is: the first legal form considered; see section (a). Ask/do: found it (needs at least two founders). The research notes say it is a precondition for funders that fund only legal entities, such as DOEN, and for Erasmus+. Route: VLAIO page above.
- *NLnet Foundation* (open-source funder, Netherlands). **The founders' last priority.** What it is: funds technical development, first grants EUR 5,000 to 50,000, open licences required. What the notes suggest: a short email asking which fund fits (the Commons Fund is closed; open options listed are Restack, CodeSupply and "Other / open call"). Route: online proposal form at https://nlnet.nl/propose/; the security token is requested by email to token-request@nlnet.nl from the address you will use. A general NLnet contact address for questions was not verified in the notes. Deadline: 3 January 2027, 12:00 CET (the notes also record that their own pages are inconsistent about dates, and that the form said submission was "currently not possible" for Restack and CodeSupply when checked). Fact about this funder: its Generative AI policy 2.0 (20 October 2026) requires proposals to be written by humans in their own words and the funded work to be made by humans.

**Phase 2: with the publication, nearby Kurdish institutions**

- *Kurdish Institute of Brussels (Koerdisch Instituut).* What it is: founded 1978, cultural and social development for the Kurdish community in Belgium; says it is recognised by the Flemish and Walloon culture ministries and the Brussels region; offers adult courses (French, Dutch, Kurdish), a library, children's summer projects, translation services and publications. What the research notes suggest asking: a letter of support, introductions to Kurdish community networks in Belgium, help finding volunteer teachers. Route: contact page https://www.kurdishinstitute.be/en/contact-us/ (phone +32 2 230 34 02, Bonneelsstraat 16, 1210 Sint-Joost-ten-Node). The contact page lists institutional email addresses; the notes warn that one of them is an older skynet.be address and that it should be checked whether it is still read. Write through the contact page or phone first.
- *Fondation-Institut kurde de Paris.* What it is: a public-interest foundation with the largest Kurdish library in the Western world, a digital library, the magazine Kurmancî, Études kurdes and Studia Kurdica, and Radio Kurd1. What the research notes suggest asking: content review, announcement through its newsletter and radio, and permission for open-licence reuse of library resources. Route: the "Write to the Kurdish Institute of Paris" option and phone +33 1 48 24 64 64 (https://www.institutkurde.org/en/institute/adress.php). No email address was found on the page opened. No partnership route is described by the institute.
- *Vate (Zazakî publisher) and Zarok TV (children's channel).* The research notes say to ask them for permission and cooperation rather than copy content: Vate's standard Zazakî orthography guide and dictionaries are "all rights reserved"; no open licence was found for Zarok TV content. Contact routes: **not verified** (not in the notes).

**Phase 3: the first months, open-education and language communities**

- *Learning Equality (Kolibri).* What it is: an offline learning platform; content creators align material to curricula in Kolibri Studio and administrators import channels for offline use. What to ask: whether the lessons can be published as a Kolibri channel, and how that relates to the project's own format. Route: learningequality.org/r/contact-us (the contact page itself did not load when checked; licensing rules for contributed content are not stated).
- *Wikitongues* (non-profit, New York). What it is: a language archive and a language revitalisation programme (grants, training, toolkit, fellows). What to ask: partnership and distribution, submitting material to the archive, applying to the revitalisation programme. Route: hello@wikitongues.org (organisational address from its site).
- *ELDP, Endangered Languages Documentation Programme (SOAS).* What it is: documentation, rapid and legacy-material grants; individuals of any nationality can apply; funded collections are openly accessible. What to ask: whether documentation work such as Zazakî recordings could be funded. Deadlines and eligibility for Kurdish were not stated on the page. The notes call it better suited to documentation than to a school platform.
- *Mozilla Common Voice.* The research notes suggest contributing Kurdish recordings. The notes verify only the Kurmancî dataset (March 2026 release, 75.7 validated hours from 690 speakers, CC0) via the Mozilla Data Collective; the Common Voice languages page did not load, and the current status for Soranî and Zazakî is **not verified**.
- *Scholars at Risk.* What it is: arranges temporary positions for threatened scholars and monitors attacks on higher education. The research notes say to approach it as an advocacy and connection network, not as a funder. Route: its Contact Us page, or phone +1 212 998 2179. It lists a 2027 Global Congress with no date.
- *Centre for Kurdish Studies, University of Exeter.* What it is: founded 2006; Kurmanji and Sorani taught when resources allow. What to ask: academic advice on the design and governance model. Route: its Contact page https://www.exeter.ac.uk/research/centres/kurdish/contact/ (not opened by the research; the About page gives no email).
- *Kurdish Studies (journal).* See section (c). Route: submissions through registration on https://www.kurdishstudies.net/; editor@kurdishstudies.net.

### Not yet verified (the research could not confirm these)

- KNK (Kurdistan National Congress) and any other political umbrella organisation: nothing researched; no contact route, no position.
- Kurdish Institute of Stockholm, NavBel and other Belgian or European Kurdish federations; Vate Working Group; Zarok TV's current status and contact; Kurdish publishers and children's media; Kurdish NLP groups.
- Other university centres: INALCO, Uppsala, LSE, Göttingen, Kraków, Mardin Artuklu, Bingöl, Muş Alparslan, UKH, Soran, Koya, KU Leuven, VUB/ULB, Ghent. The notes add that Turkish public universities carry political-legal sensitivity for Kurdish-language work, which needs separate checking.
- A general NLnet question address; the NLnet FAQ and payment terms; which funds will be open for the 3 January 2027 round beyond the open call.
- Wikimedia, Mozilla Foundation and Internet Society grants; Common Voice status for Soranî and Zazakî.
- Credential bodies: 1EdTech Open Badges certification cost, European Digital Credentials issuer registration, NARIC-Vlaanderen, UNESCO Qualifications Passport, UNHCR 15by30, Kiron, University of the People.
- Foundations not opened: Porticus, Open Society, Oak, LEGO Foundation, Jacobs, Dubai Cares, Vitol, Robert Bosch Stiftung, Creative Europe, CERV; Flemish government and local (Lier, Antwerp province, Brussels) funds; Epos (Flemish Erasmus+ agency); the Digital Belgium Skills Fund.
- Media for a public launch (technology and open-source outlets, Kurdish media in Kurmancî, Soranî and Zazakî, education-in-emergencies newsletters): not searched.

## (c) Publication plan

1. **Preprint on Zenodo first.** The repository already has the metadata Zenodo reads (`CITATION.cff`, `.zenodo.json`, `codemeta.json`) and a described procedure ([REGISTRATION.md](REGISTRATION.md)): sign in at zenodo.org with GitHub, switch the repository on, create a GitHub release, and Zenodo archives it and mints a DOI (the first release also gets a concept DOI that always points to the latest version). The software release therefore gets its own citable DOI; put the concept DOI into `CITATION.cff` and the README. The workflow `.github/workflows/zenodo.yml` already deposits reviewed lessons with their own DOIs and links them to the core software DOI. For the paper itself, the founders upload the PDF to Zenodo as a separate record, listing the software DOI as related work. That upload step is a Zenodo function that the repository's tooling does not cover and the research notes did not check; confirm it on zenodo.org before relying on it. The outline is in [PREPRINT_OUTLINE.md](PREPRINT_OUTLINE.md). A preprint on Zenodo is a public, citable version, not a peer-reviewed publication; say so in the text.
2. **Then a submission to the peer-reviewed journal Kurdish Studies** (https://www.kurdishstudies.net/). What the notes verified: it is peer-reviewed and interdisciplinary; submissions are made by registering on its site; the editor contact is editor@kurdishstudies.net; no call for papers was listed. **Not yet checked:** fees (article processing charges), length limits, scope fit for a software and governance paper, its policy on preprints, and review time. Read the journal's author guidelines and its policies before writing for it.
3. **Authors.** The founders, Esat Kaya and Ahmet Argiş, are the authors and write the text in their own words.
4. **Suggestion: invite a Kurdish-studies academic as co-author** (for example someone at a Kurdish-studies centre such as Exeter's, which the notes verified as existing; no one has been contacted and no academic is named here). A co-author who knows the field can check how the paper reads to that audience. This is a suggestion, not a decision.

## (d) Venues

Only what the notes verified.

- **FOSDEM 2027**, Brussels, 30 and 31 January 2027, ULB Solbosch campus (https://fosdem.org/2027/, checked 2026-11-13). The accepted developer rooms (devrooms) were announced on 21 October 2026, so the devroom route appears closed (an inference in the notes). The FOSDEM Junior call and accepted stands were posted on 8 November 2026. The home page mentions no education devroom and no talk deadlines. **The lightning-talk deadline and the stand application rules are not verified**; the notes say the Key Dates page was not opened. Check it directly.
- **Scholars at Risk** lists a 2027 Global Congress, with no date given in the notes.
- **Institut kurde de Paris** runs an events agenda (conferences, colloquia); no dates were checked.
- **Not verified, no dates or deadlines known:** OE Global 2027, OER27, MozFest, RightsCon 2027, LREC-COLING / SIGUL, Language Documentation and Conservation conference, Kurdish studies conferences, journals such as IRRODL and Open Praxis.

## (e) Funding options

All rows come from the notes, checked 2026-11-13. "Fit" is the notes' judgement, not a prediction of success.

| Option | What it is | Fit | Obstacles |
|---|---|---|---|
| NLnet (open call), the founders' last priority | First grants EUR 5,000 to 50,000 for technical development; open licences; individuals and collectives may apply | The notes call it the single most actionable item; the project's AGPL-3.0 and CC BY-SA 4.0 licences fit; a European dimension is needed for EU-supported funds | Deadline 3 Jan 2027, 12:00 CET; token must be requested first; Commons Fund closed, education not an explicit scope; its Generative AI policy 2.0 (20 Oct 2026) requires human-written proposals and human-made funded work; text must be in English |
| Erasmus+ KA210 small-scale partnerships | Lump sums of EUR 30,000 or 60,000 | Possible only with a partner | At least two organisations from two different countries; needs a legal entity; deadline 5 March (year for the 2027 call not confirmed); the Dutch 2026 call received requests of EUR 7.2 million for a EUR 2.25 million budget; Flemish agency page not opened |
| Erasmus+ KA2 cooperation partnerships | Larger partnerships | Weak for now | At least three organisations from three countries; applicant legally established at least two years; the research notes infers the earliest realistic year for a new VZW is 2029 |
| Open Technology Fund | Internet freedom and related programmes (Labs for UX and outreach) | Partial: only if framed as internet freedom; the project is education | Deadlines and eligibility not on the page; US-government funded, which the notes say should be weighed politically |
| Sovereign Tech Fund | Open digital base technologies | Poor | User-facing applications currently not sought; project cost must exceed EUR 50,000 |
| Prototype Fund (Germany) | Independent developers in Germany | Poor unless a founder or collaborator lives in Germany | German residency appears expected; last class window closed 30 Nov 2025 |
| King Baudouin Foundation | Themed calls; education is one pillar | General enquiry is realistic | No open call matching the project at the time of checking; contact info@kbs-frb.be |
| Stichting DOEN | Year-round applications from legal entities | Partial, under inclusive society or power of imagination | Legal entity needed first; excludes "regular education" and equipment purchases; about four months' processing; pre-check by email advised |
| Bernard van Leer Foundation | Early childhood | Partial (ages 3 to 15 vs early childhood) | Does not accept unsolicited proposals |
| Education Cannot Wait | Multilateral education-in-emergencies fund | Only as sub-partner of a grantee | No open calls listed; eligibility not described |
| ELDP (SOAS) | Documentation, rapid and legacy-material grants | Possible for documentation (for example Zazakî recordings) | Education scope unconfirmed; deadlines and Kurdish eligibility not stated |
| Wikitongues revitalisation programme | Grants, training, toolkit, fellows | Possible | Fit for school software and Kurdish not confirmed |

Funders not checked (not verified): Wikimedia, Mozilla Foundation, Internet Society Foundation, Creative Europe, CERV, Porticus, Open Society, Oak, LEGO Foundation, Jacobs, Dubai Cares, Vitol, Robert Bosch Stiftung, Flemish and local government funds.
