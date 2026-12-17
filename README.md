# Agirê Zanistê

> Open digital school and gamified AI education platform for stateless and endangered languages — started for Kurdish children (ages 3–15), open to every language community that wants to join with its own network.
>
> **Founded by Esat Kaya & Ahmet Argiş.** This attribution is part of the licence and must be preserved in every copy (AGPLv3 §7(b), see [LICENSE-ADDITIONAL-TERMS.md](LICENSE-ADDITIONAL-TERMS.md)).

[🇹🇷 Türkçe](#türkçe) · [🇬🇧 English](#english) · [Kurmancî](#kurmancî)

---

## Türkçe

**Ne bu?** Anadilinde eğitim hakkından mahrum bırakılmış çocuklar için, uygulama mağazası gerektirmeden her telefona kurulan (PWA), çevrimdışı çalışan, açık kaynaklı bir dijital okul. Kod ile içerik birbirinden ayrıdır: dersler `content/` altında düz JSON dosyalarıdır; her dil topluluğu platformu kendi sunucusunda çalıştırabilir ve kendi diplomasını verebilir.

**Üç modül**

| Modül | Ne yapar |
| --- | --- |
| 🎮 Çocuk oyun motoru | 3–6 / 7–10 / 11–15 yaş; resimli-sesli kelime kartları, hikâyeler, mantık bulmacaları; yıldız ve ilerleme cihazda kalır |
| 🧑‍🏫 Öğretmen stüdyosu | Dersi anlat → JSON ders → canlı önizleme → kendi sesini kaydet → "Onayla ve yayınla" ile otomatik GitHub pull request |
| 🎓 Diploma | Bir yaş grubunun tüm dersleri bitince Open Badges 3.0 uyumlu, QR ile doğrulanan, yazdırılabilir diploma + karne |

**Çalıştırma**

```bash
npm install
npm run dev        # http://localhost:3000
```

İsteğe bağlı servisler için `.env.example` dosyasını `.env.local` olarak kopyalayın (yapay zekâ sağlayıcısı, GitHub yayın anahtarı, diploma imza anahtarı). Hiçbiri olmadan da her şey çalışır: stüdyo yapılandırılmış girişle, yayın `.zip` ile, diploma imzasız yerel olarak.

**Agirê Zanistê** (Bilginin Ateşi) adı ve kurucu bilgisi `config/project.ts` dosyasında tek yerden tanımlıdır. Kurucular: **Esat Kaya** ve **Ahmet Argiş**.

⚠️ **Örnek dersler** (`content/lessons/**`) anadil konuşurları tarafından henüz incelenmemiştir (`needsReview: true`). Kurmancî, Soranî ve Zazakî arayüz çevirileri de incelenmelidir (`messages/*.json`).

---

## English

**What it is.** An open-source, offline-capable digital school for children whose mother tongue has no school. It installs on any phone or tablet as a Progressive Web App — no app stores. Code and curriculum are decoupled: lessons are plain JSON files under `content/`, so any language community can run its own deployment, add its own lessons and issue its own diplomas.

**Modules**

| Module | What it does |
| --- | --- |
| 🎮 Children's game engine | Age groups 3–6 / 7–10 / 11–15; picture-and-sound vocabulary cards, page-by-page stories, logic puzzles; stars and progress stay on the device |
| 🧑‍🏫 Teacher studio | Describe a lesson → validated JSON lesson → live playable preview → record your own voice per card → "Approve and publish" opens a GitHub pull request in your name |
| 🎓 Diplomas | Finish every lesson of a level → Open Badges 3.0 credential, Ed25519-signed, QR-verifiable, printable diploma and report card |

**Run it**

```bash
npm install
npm run dev        # http://localhost:3000
npm run ci         # headers, content validation, typecheck, lint, tests, build
npm run test:e2e   # Playwright smoke tests in a real browser (play a lesson, offline mode, studio, diploma + verify)
```

**Optional services** (`.env.example` → `.env.local`):

| Variable | Purpose | Without it |
| --- | --- | --- |
| `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL`, `LLM_PROVIDER` | AI lesson assistant (any OpenAI-compatible endpoint incl. Ollama, or `anthropic`) | Studio uses structured input (`word = meaning = emoji`) |
| `GITHUB_TOKEN` (+ `NEXT_PUBLIC_REPO_OWNER`, `NEXT_PUBLIC_REPO_NAME`) | Automatic pull requests from the studio | Teachers download a `.zip` with instructions |
| `ISSUER_PRIVATE_KEY` (`npm run keys:generate`) | Ed25519-signed diplomas, public key at `/.well-known/issuer.json` | Local, unsigned diplomas (still content-verifiable) |
| `NEXT_PUBLIC_PROJECT_NAME`, `NEXT_PUBLIC_FOUNDER_NAME`, `NEXT_PUBLIC_ISSUER_URL`, … | Identity of this deployment | Placeholders |

**Project layout**

```
app/                 Next.js App Router (routes, API, manifest)
src/engine/          Pure TypeScript game engine (state machine, scoring, progress) — unit-tested
src/components/      UI: games/, studio/, diploma/, pwa/, ui/
src/content/         Zod schemas + typed registry (languages, lesson index)
src/credentials/     Open Badges 3.0 builder, Ed25519 signing, QR payloads, verification
src/lib/             llm/ (provider-agnostic), github/ (Octokit PR), audio/ (player, recorder), storage/ (IndexedDB)
src/i18n/            UI locales (ku-kurmanji, ku-sorani, ku-zazaki, tr, en) — independent from content languages
content/             languages.json, lessons/<language>/*.json, curriculum/, audio/, assets/, schema/
messages/            UI translations
scripts/             validate-content, build-content-index, export-json-schema, check-headers, rename-project, generate-issuer-keys
docs/                ARCHITECTURE, DECISIONS, ADDING_A_LANGUAGE, ACCREDITATION, SELF_HOSTING, REGISTRATION
```

**Adding a language** takes three steps — see [docs/ADDING_A_LANGUAGE.md](docs/ADDING_A_LANGUAGE.md). **Self-hosting**: [docs/SELF_HOSTING.md](docs/SELF_HOSTING.md). **Accrediting diplomas**: [docs/ACCREDITATION.md](docs/ACCREDITATION.md). **Zenodo DOI / Software Heritage**: [docs/REGISTRATION.md](docs/REGISTRATION.md).

⚠️ The seed lessons and the Kurdish UI translations were drafted without native-speaker review (`needsReview: true`). Please review before use with children.

**Licences.** Code: [AGPL-3.0-or-later](LICENSE) + [additional attribution terms](LICENSE-ADDITIONAL-TERMS.md). Content: CC BY-SA 4.0. Governance and the Charter no vote can change: [GOVERNANCE.md](GOVERNANCE.md) (Turkish: [docs/tr/ANAYASA.md](docs/tr/ANAYASA.md)). Contributions use the [DCO](DCO.txt), never a CLA ([CONTRIBUTING.md](CONTRIBUTING.md)). Cite with [CITATION.cff](CITATION.cff).

---

## Kurmancî

> Ev beş ji aliyê axêverekî zikmakî ve were nirxandin.

**Ev çi ye?** Dibistaneke dîjîtal a çavkanî-vekirî ji bo zarokên ku bi zimanê xwe yê zikmakî nikarin bixwînin. Li ser her telefonê wek PWA tê sazkirin, bê dikana sepanan, û offline jî dixebite. Ders dosyayên JSON ên sade ne di bin `content/` de; her civata ziman dikare platformê li ser servera xwe bixebitîne, dersên xwe lê zêde bike û dîplomayên xwe bide.

- 🎮 **Lîstik û ders** ji bo 3–6, 7–10 û 11–15 salî
- 🧑‍🏫 **Stûdyoya mamoste**: dersê vebêje, dengê xwe tomar bike, bi yek tikandinê biweşîne
- 🎓 **Dîploma** bi koda QR tê pejirandin

Damezrîner: **Esat Kaya & Ahmet Argiş**.
