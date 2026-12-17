# AI education programme

The programme lives in [`content/tracks/ai.json`](../content/tracks/ai.json) and is shown at `/<locale>/ai`. This file summarises it for teachers, reviewers and translators. The design decisions are in [DECISIONS.md §46](DECISIONS.md).

**Status:** draft (`needsReview`). Texts are machine-assisted drafts waiting for teachers and linguists; Zazaki needs a native speaker first.

**Framework:** the units follow the four dimensions and three levels of UNESCO's [AI competency framework for students (2024)](https://unesdoc.unesco.org/ark:/48223/pf0000391105). The dimensions are human-centred mindset, ethics of AI, AI techniques and applications, and AI system design. The levels are understand, apply and create. The mapping below is ours.

## Levels and units

| Level | Ages | Stage | Length | Units (dimensions) |
|---|---|---|---|---|
| 1 Machines and patterns | 3–6 | Understand | 4 weeks, 1 × 20–25 min | What is a machine? (human, techniques) · Spot the pattern (techniques) · Commands for a robot (techniques, design) · Machines that help (human, ethics) |
| 2 Algorithms and data | 7–10 | Apply | 6 weeks, 1 × 35–40 min | Step by step (techniques) · If… then… (techniques, design) · What is data? (techniques, human) · Teach the machine (techniques, ethics) |
| 3 AI and society | 11–15 | Create | 8 weeks, 1 × 45 min (project 90 min) | How does AI "think"? (techniques, human) · Bias and fairness (ethics, human) · Privacy and safety (ethics, human) · Create: my own project (design, human, ethics) |

Each level covers all four dimensions.

## Lessons per unit

| Unit | Kurmanji | Sorani | Zazaki | Studio |
|---|---|---|---|---|
| 1.1 | zindi-an-makine | zindu-yan-amer | ciwiyayi-yan-makine | |
| 1.2 | rengan-kom-bike | rengekan-kombikewe | rengan-kom-ke | |
| 1.3 | | | | game: robot-to-apple |
| 1.4 | makine-alikar | amer-yarmeti-dedat | makineyi-ardim-kene | |
| 2.1 | algoritma-gav-bi-gav | algorithm-hengaw | algoritma-gam-bi-gam | |
| 2.2 | eger-we-deme | eger-ewa | eke-o-wext | game: collect-apples |
| 2.3 | dane-bijmere | data-bijmere | dane-bihumare | |
| 2.4 | makineye-hin-bike | amer-fer-bike | makineyi-bimusne | |
| 3.1 | zekaya-cekiri-cawa-difikire | ziriki-destkird-chon-debiret | zekaya-virasteyi-seni-fikiriyena | |
| 3.2 | aligiri-u-dadperweri | layengiri-u-dadperweri | aligiri-u-heqperweri | |
| 3.3 | nepeni-u-ewlehi | nheni-u-selameti | nimitiye-u-ewlehi | |
| 3.4 | | | | game or media studio project |

## One session

1. **Unplugged warm-up** (about a third of the time). Use the activity on the unit card, with objects, bodies or paper.
2. **App lesson.** Each child or pair plays the unit's lesson in their dialect. With one device, play it together and let the children vote.
3. **Studio activity**, if the unit has one.
4. **Circle talk.** Ask the unit's check question. Watch and listen; do not grade. A unit is done when most children can do the check.

## Safety

- No unit needs an account, an internet connection after the first visit, or an online AI.
- If a teacher shows a real AI tool, it runs on the teacher's own device. Never enter a child's name, face or voice.
- Talk about AI as a tool made by people, not as a person or a friend.

## Contributing

- To change a unit, edit `content/tracks/ai.json`. Run `npm run validate:content` to check that every lesson and template exists.
- To add a language, add its lesson ids to each unit's `lessons` and its texts to the text maps. English stays as the fallback.
