# Accreditation: issuing recognised diplomas

A school, institute or association can run its own deployment of Agirê Zanistê and issue diplomas in its own name. The diplomas are Open Badges 3.0 credentials (W3C Verifiable Credentials), signed with Ed25519 and verifiable by anyone who scans the QR code.

## 1. Become an issuer

1. Deploy the app (see `docs/SELF_HOSTING.md`) at a stable URL, e.g. `https://school.example.org`.
2. Generate a key pair: `npm run keys:generate`. Put `ISSUER_PRIVATE_KEY` in `.env.local` and keep it secret; back it up offline.
3. Set `NEXT_PUBLIC_ISSUER_URL=https://school.example.org` and `NEXT_PUBLIC_ISSUER_NAME="Name of your institution"`.
4. Check `https://school.example.org/.well-known/issuer.json`: it must show your name and a `publicKey`.

From now on every diploma issued on your deployment carries your issuer profile and signature, and `https://school.example.org/verify` verifies them.

## 2. Own the curriculum

The curriculum file `content/curriculum/<language>.json` defines which lessons form each level's module and the CEFR level it corresponds to. The shipped mapping is marked `"provisional": true`. An accrediting institution should:

- review the lessons with its language stewards;
- set the `cefr.targetCode` it is prepared to vouch for and change `provisional` to `false`;
- optionally add a `targetUrl` to its own published curriculum description in `src/credentials/credential.ts` (`alignment`).

## 3. What the credential contains

- `issuer`: your profile URL, name and the founder attribution (`ext:foundedBy`).
- `credentialSubject.id`: a salted SHA-256 fingerprint of the learner's name. Neither the name nor the salt is stored in the credential or sent to the server (format 2, `ext:format: 2`); the salt travels only in the QR payload.
- `credentialSubject.achievement`: module name, criteria (the lessons of the module), CEFR alignment and the lesson list (`ext:lessons`, ids and titles). The server writes all of it from the curriculum; per-lesson stars and scores stay on the device and appear only on the printed report card.
- `proof`: `Ed25519Signature2020` over the canonical JSON of the credential.

The printed diploma shows the learner's name, the curriculum, the credential id, the issuer and the QR code. The QR payload is `/verify#c=<deflate+base64url of { v: 2, credential, learnerName, salt }>`.

## 4. Verification by third parties

Anyone can verify without contacting you except to fetch your public key: scan the QR → `/verify` recomputes the name fingerprint, checks that it matches the credential and checks the signature. A deployment shows "valid" only for its own issuer (key read from its own `/.well-known/issuer.json`) and for issuers listed in `config/trusted-issuers.ts` with their public key; to have another school's `/verify` accept your diplomas, ask it to add your issuer id, name and public key there. Any other issuer is shown as "signature intact, issuer unknown". Exporting the credential as JSON ("Download Open Badge") lets wallets and other OB3 tools import it.

## 5. Listing

Institutions that issue accredited diplomas may be listed here by pull request once a maintainer has checked the issuer profile:

| Institution | Languages | Issuer URL |
| --- | --- | --- |
| _(none yet)_ | | |
