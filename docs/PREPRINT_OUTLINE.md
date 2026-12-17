# Preprint outline

Turkish version: [PREPRINT_OUTLINE.tr.md](PREPRINT_OUTLINE.tr.md)

Working title: **A school without a server: a verifiable, offline-first commons for stateless languages**

Authors: Esat Kaya and Ahmet Argiş.

This is an outline only. It lists the sections, two to four points the founders should cover in each, and the sources from the research notes that support the section. **The founders must write the paper themselves, in their own words.** Do not paste text from this outline or from the research notes into the paper. Every claim about another organisation must be checked against its source before it is used. Where the notes say a point could not be verified, say so in the paper or leave it out.

Source labels: N = a file in the research notes (file name given). URLs are as listed in those files; dates checked 2026-11-13 unless stated.

## Abstract

- One paragraph each on: the problem, what was built, what is new, what is not solved.

## 1. Introduction: children without a school in their language

- The problem: children who learn stateless or endangered languages (Kurmancî, Soranî, Zazakî first) with no school, or a school that can be closed.
- The claim that mother-tongue-first teaching matters, with evidence.
- The wider need the Academy layer answers: learners whose institutions are unrecognised, merged, closed or displaced need a record of their learning that stays with them.
- The contribution in one sentence, and the structure of the paper.

Sources: UNESCO position on first-language teaching, as reported in the GPE blog (2014) (N: gap_offline_edtech_evidence.md, "Mother-tongue-first evidence"); Kurdish-language education in Turkey, 2013 schools closed in October 2016 (N: gap_community_school_movements.md section 2; sources cited there: The New Arab, Al-Monitor 2014).

## 2. Related work: community language schools and offline platforms

- Community language-school movements and how long recognition took (kōhanga reo, ʻAha Pūnana Leo, Diwan, ikastolas), and the counter-example of the Kurdish schools closed in Turkey in 2016.
- Offline and low-connectivity education platforms and what evidence exists (and how much of it comes from the implementers themselves).
- Kurdish language technology and open data, and their licences.

Sources: N: gap_community_school_movements.md (sections 1, 2, 5; Wikipedia pages on Kohanga reo, Diwan, Ikastola; Te Ara; ʻAha Pūnana Leo). N: gap_offline_edtech_evidence.md (onebillion Malawi RCT via Imagine Worldwide research brief; Global Learning XPRIZE via Education Next; War Child Can't Wait to Learn; OLPC Peru via World Bank blog; Kolibri via Learning Equality; Kiwix via Wikipedia). N: gap_kurdish_language_tech.md and similar_projects.md (Common Voice Kurmancî 75.7 hours, CC0, Mozilla Data Collective; KLPT, CC BY-SA 4.0; Meta MMS, non-commercial licence; Kurdish Wikipedias; Zarok TV; Vate).

## 3. Design principles and the Charter

- The principles that no vote can change (free for children, no advertising or sale of data, children's data never leaves the device, licences only become more free, founders credited, above politics, anonymous teachers, no copyright assignment).
- Why each was chosen, and what each rules out technically.
- Why the project takes no side between political movements, and what that costs.

Sources: the repository itself ([GOVERNANCE.md](../GOVERNANCE.md) section 4, [MANIFESTO.md](../MANIFESTO.md), [DECISIONS.md](DECISIONS.md)); [VALUES_NOTES.md](VALUES_NOTES.md).

## 4. System: a school without a server

- Progressive Web App that installs without an app store; lessons as plain JSON files; offline operation; progress, names and drafts only in the device's storage.
- No accounts, no analytics; the teacher studio and its optional model; publishing through a pull request.
- Distribution between phones without internet; the transparent wall (a readable ledger of connections).

Sources: the repository ([README.md](../README.md), [ARCHITECTURE.md](ARCHITECTURE.md), [DECISIONS.md](DECISIONS.md) entries 37, 49, 51, 52, 58). Context for the need: electricity and connectivity where the school is meant to be used (N: gap_offline_edtech_evidence.md, section on north-east Syria: REACH/IMPACT May-June 2026, netzpolitik.org 2026).

## 5. Verifiable credentials without a registry

- Open Badges 3.0 credentials signed with Ed25519; verification with no central server; trust by issuer, not by signature alone (entry 58).
- What a signature proves (who issued it) and does not prove (its value or recognition).
- Recognition: the evidence from the Council of Europe's European Qualifications Passport for Refugees, and Europass treating credentials for learning that needs no permission as "other credentials".

Sources: [ACCREDITATION.md](ACCREDITATION.md), DECISIONS.md entry 58. N: gap_nlnet_credentials_venues.md ("Credential and recognition bodies"; W3C VC Data Model 2.0, Recommendation of 15 May 2025; Europass QDR accreditation page; 1EdTech Open Badges page). Also in the research notes: Council of Europe EQPR survey 2025 (336 holders; 64 percent of those continuing education said it helped acceptance; employment benefit varied by country); EBSI pilot (no measured results published); Article 26 Backpack (UC Davis 2018); Mozilla Backpack closed in 2018 (Wikipedia: Open Badges).

## 6. Governance: a charter that can be checked

- The entrenched Charter, the community licence vote, the double majority, the DCO and the refusal of a CLA.
- How rules that the code can check are separated from rules that need people.
- Comparison with charters that rely on trust and curation.

Sources: [GOVERNANCE.md](../GOVERNANCE.md), [CONTRIBUTING.md](../CONTRIBUTING.md). N: similar_projects.md ("Open credentials and charter-style governance precedents": Debian Social Contract 1.2, ratified 1 Oct 2022; Mastodon Server Covenant). N: gap_community_school_movements.md (FirstVoices, as community-controlled content; Duolingo ending its volunteer contributor programme in 2021).

## 7. What is new

Be careful. The sources read for the research found **no precedent for automatically checking a charter's rules in continuous integration**. Say exactly that: no precedent was found in the sources read. Do not say that none exists.

- What the research read: the Debian Social Contract page describes no enforcement mechanism; the Mastodon Covenant page describes manual review and a periodic check that listed servers are up and accepting sign-ups, which is about availability, not values. Not researched: how often violations were enforced, Wikimedia governance, Creative Commons, the Software Freedom Conservancy.
- **Before claiming this, check what the repository actually does.** At the time this outline was written, the CI workflow ([`.github/workflows/ci.yml`](../.github/workflows/ci.yml)) runs header, credits and content checks, type checking, lint, tests and the build; it does not contain a step that checks the Charter's rules. The Charter is protected today by written rules and review, which are not an automated check. If the paper claims machine-checked charter compliance, the checks must exist and be described exactly; otherwise describe only what exists.
- Other candidate contributions, each to be stated at the strength the evidence allows: a diploma-verification design with no central registry and issuer-based trust; a school whose learner data never leaves the device; a content format that any language community can host itself.

Sources: N: similar_projects.md (section on charters, with its Inferences and Gaps).

## 8. Limits: what software cannot solve

- Recognition: legal accreditation and political status are decided by institutions and states, not by a credential format.
- Records: the school cannot replace official registers; it can keep a student's own evidence.
- Electricity, devices and equipment; laboratories; salaries and staff recruitment.
- Linguistic work itself; specialist university-level books; pressure on teachers; blocking.
- The dependence on native-speaker review: the translations and lessons are drafts until people review them.
- What has not been evaluated with children, and what the offline-education evidence says about structured, supervised use rather than software alone.
- Recognition takes years: the research notes say that Māori, Hawaiian and Basque schools waited 5 to 40 years.

Sources: the research notes; N: problems_and_solutions.md ("What a software platform could and could not do", marked there as a judgement, not cited fact); N: gap_offline_edtech_evidence.md; N: gap_community_school_movements.md section 5 (recognition paths).

## 9. Conclusion and next steps

- What the founders will do next, honestly scoped (reviews by native speakers, pilots with teachers, a lawyer's review of the licence vote).
- What help they are asking for from readers.

## References and cautions

- Cite only what was read and verified. Do not describe any institution as a partner or endorser.
