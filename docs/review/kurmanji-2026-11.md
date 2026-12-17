# Kurmanji interface text for review (November 2026)

These interface strings were still in English in `messages/ku-kurmanji.json` and were translated so that Kurmanji, one of the three complete languages, has every screen in Kurmanji. With them the learning record (`/record`) and the translator's workbench (`/translate`) are now offered in Kurmanji.

They are a first draft, written in the Latin (Hawar) alphabet and reusing the words the file already used: *ders* (lesson), *ast* (level), *mîheng* (settings), *cîhaz* (device), *tomar bike* (save), *navê pênûsê* (pen name), *şopa tiliyê* (fingerprint), *mifte* (key), *rexnegir* (reviewer), *kargeh* (workshop), *kolektîfa mamosteyan* (the teacher collective). New terms chosen here: *tomara hînbûnê* (learning record), *tomara zindî* (living record), *qeyd* (an entry in the record), *şahid* (witness), *kopiya yedek* (backup), *maseya wergêr* (translator's workbench), *wergêr* (translator), *hevok* (sentence), *beş* (part), *lîsteya têgehan* (glossary), *reşnivîs* (draft), *pejirandin* (approve), *xwendevanê duyem* (second reader), *alîkar* (helper).

A native speaker please read every line, correct what is unnatural and change the terms above everywhere at once if a better word exists. The file keeps `_meta.needsReview` until that is done. Placeholders in braces (`{count}`) and marks such as `“…”` must stay exactly as they are.

Kept the same as English on purpose (listed in `_meta.sameAsEnglish`): names (Agirê TV, Çira), weights in kg, licence codes (CC BY, CC BY-SA), and strings made only of placeholders and symbols.

394 strings.

| Key | English | Kurmanji (draft) |
|---|---|---|
| `verify.titleRecord` | Verify a record | Tomarekê kontrol bike |
| `lab.planet.mars` | Mars | Merîx |
| `record.title` | My record | Tomara min a hînbûnê |
| `record.subtitle` | Living record: a record made of what you did, growing with you. | Tomara zindî: tomareke ji tiştên ku te kirine, bi te re mezin dibe. |
| `record.intro` | Everything here stays on this device. Nothing is shared until you choose entries and share them yourself. | Her tiştê li vir li ser vê cîhazê dimîne. Heta ku tu bi xwe qeydan hilnebijêrî û parve nekî, tiştek nayê parvekirin. |
| `record.linkHint` | Living record: what you did, kept on this device, shared only when you choose. | Tomara zindî: tiştên ku te kirine, li ser vê cîhazê têne parastin û tenê dema tu bixwazî têne parvekirin. |
| `record.collecting` | Bringing your record up to date… | Tomara te tê nûkirin… |
| `record.keyMissing` | This record belongs to a key that is not on this device. Import your key on the Academy's record page to keep adding to it. | Ev tomar aîdî mifteyekê ye ku li ser vê cîhazê tune. Ji bo ku tu lê zêde bikî, mifteya xwe di rûpela tomarê ya Akademiyê de bîne hundir. |
| `record.empty.title` | Your record is still empty | Tomara te hîn vala ye |
| `record.empty.body` | When you finish a lesson, make a poster, a film or a game, record your voice or write a lesson, it appears here by itself. Nothing is made up and nothing is counted. | Dema tu dersekê biqedînî, posterekê, fîlmekê an lîstikekê çêkî, dengê xwe tomar bikî an dersekê binivîsî, ew bi xwe li vir xuya dibe. Tiştek nayê çêkirin û tiştek nayê jimartin. |
| `record.filter.label` | Show | Nîşan bide |
| `record.filter.all` | All | Hemû |
| `record.filter.none` | Nothing of this kind yet. | Hîn tiştek ji vî rengî tune. |
| `record.kind.learned` | Learned | Hîn bû |
| `record.kind.made` | Made | Çêkir |
| `record.kind.shared` | Shared | Parve kir |
| `record.kind.taught` | Taught | Fêr kir |
| `record.kind.developed` | Developed | Pêş xist |
| `record.entry.choose` | Share this | Vê parve bike |
| `record.entry.details` | Details | Hûrgilî |
| `record.entry.selfSigned` | Signed by you | Ji aliyê te ve hatiye îmzekirin |
| `record.entry.witnessed` | Witnesses: {count} | Şahid: {count} |
| `record.entry.revised` | Updated since it was first recorded; the earlier versions stay in your history. | Piştî tomara yekem hatiye nûkirin; guhertoyên berê di dîroka te de dimînin. |
| `record.entry.withdrawn` | Withdrawn: it stays in your history and can no longer be shared. | Hatiye vekişandin: di dîroka te de dimîne û êdî nayê parvekirin. |
| `record.entry.outcomes` | Evidence of | Belgeya |
| `record.entry.evidence` | The work | Berhem |
| `record.entry.fingerprint` | Fingerprint of the work | Şopa tiliyê ya berhemê |
| `record.entry.onDevice` | The work itself stays on this device; only its fingerprint travels. | Berhem bi xwe li ser vê cîhazê dimîne; tenê şopa wê ya tiliyê diçe. |
| `record.entry.media.json` | saved work | karê tomarkirî |
| `record.entry.media.text` | text | nivîs |
| `record.entry.media.audio` | recording | tomara dengî |
| `record.entry.media.image` | picture | wêne |
| `record.entry.media.video` | video | vîdyo |
| `record.entry.signatures` | Signatures | Îmze |
| `record.entry.ownSignature` | Your signature | Îmzeya te |
| `record.entry.askWitness` | Ask someone who saw it to sign | Ji yekî ku ew dîtiye bixwaze ku îmze bike |
| `record.entry.askWitnessHint` | This saves a file. Hand it to a teacher, a friend or a reviewer: they open it on this page on their own device and sign that they saw the work. | Ev pelekê tomar dike. Wê bide mamosteyekî, hevalekî an rexnegirekî: ew wê li ser cîhaza xwe di vê rûpelê de vedike û îmze dike ku berhem dîtiye. |
| `record.entry.addWitness` | Add a witness signature | Îmzeya şahidekî lê zêde bike |
| `record.entry.withdraw` | Withdraw | Vekişîne |
| `record.entry.withdrawConfirm` | Withdraw this entry? It stays in your history but can no longer be shared. | Vê qeydê vekişînî? Ew di dîroka te de dimîne lê êdî nayê parvekirin. |
| `record.role.teacher` | Teacher | Mamoste |
| `record.role.peer` | Peer | Heval |
| `record.role.reviewer` | Reviewer | Rexnegir |
| `record.witnessResult.added` | The witness signature was added. | Îmzeya şahid hat zêdekirin. |
| `record.witnessResult.same` | This witness signature is already in your record. | Ev îmzeya şahid jixwe di tomara te de heye. |
| `record.witnessResult.not-ours` | That signature is for someone else's entry, or for an entry that is not in this record. | Ew îmze ji bo qeyda kesekî din e, an ji bo qeydeke ku ne di vê tomarê de ye. |
| `record.witnessResult.invalid` | That file is not a witness signature, or it was changed. | Ew pel ne îmzeya şahid e, an hatiye guhertin. |
| `record.witnessResult.self` | Your own signature cannot witness your own work. | Îmzeya te bi xwe nikare ji bo karê te bibe şahid. |
| `record.source.lesson` | Lesson {id} | Ders {id} |
| `record.source.module` | Module | Modul |
| `record.source.diploma` | Diploma | Dîploma |
| `record.source.garden` | Words grown in the {language} garden | Peyvên ku di baxçeyê {language} de şîn bûn |
| `record.source.poster` | Poster poem | Helbesta posterê |
| `record.source.film` | Film | Fîlm |
| `record.source.game` | Game | Lîstik |
| `record.source.studioLesson` | Lesson written in the studio | Dersa ku di atolyeyê de hat nivîsîn |
| `record.source.contribution` | Contribution to the school | Beşdarî ji bo dibistanê |
| `record.source.narration` | Recording | Tomara dengî |
| `record.source.radio` | Voice for the radio | Deng ji bo radyoyê |
| `record.source.videoTrack` | Voice track for video {video} ({language}) | Şopa dengî ji bo vîdyoya {video} ({language}) |
| `record.source.bookNarration` | Reading of {book} | Xwendina {book} |
| `record.source.academy` | Academy work | Karê Akademiyê |
| `record.outcome.garden` | Remembers words over time and brings them to flower | Peyvan bi demê re tîne bîra xwe û wan dide gulvedanê |
| `record.outcome.poster` | Arranges grown words into a poem on a poster | Peyvên şînbûyî li ser posterekê dike helbest |
| `record.outcome.film` | Tells a story with moving pictures and voices | Bi wêneyên tevgerî û dengan çîrokekê vedibêje |
| `record.outcome.game` | Builds a game from rules: when, if, do | Ji qaîdeyan lîstikekê ava dike: kengî, eger, bike |
| `record.outcome.studio-lesson` | Writes a lesson for other learners | Ji bo hînbûyerên din dersekê dinivîse |
| `record.outcome.narration` | Records a voice for others to listen to | Dengekî tomar dike ku yên din guhdarî bikin |
| `record.outcome.contribution-lesson-new` | Writes a new lesson for the school | Ji bo dibistanê dersek nû dinivîse |
| `record.outcome.contribution-lesson-edit` | Improves a lesson of the school | Dersek a dibistanê baştir dike |
| `record.outcome.contribution-translation` | Translates helper texts for other learners | Ji bo hînbûyerên din nivîsên alîkariyê werdigerîne |
| `record.outcome.contribution-lexicon` | Proposes words for the shared word list | Ji bo lîsteya peyvan a hevpar peyvan pêşniyar dike |
| `record.outcome.contribution-recording` | Records the words of a lesson | Peyvên dersekê tomar dike |
| `record.outcome.contribution-curriculum` | Orders lessons into a learning path | Dersan dike rêyeke hînbûnê |
| `record.outcome.contribution-game` | Gives a game to the school | Lîstikekê dide dibistanê |
| `record.outcome.contribution-wish` | Describes what the school should do better | Dibêje ku dibistan divê çi baştir bike |
| `record.outcome.contribution-book-new` | Brings a book into one of the school's languages | Pirtûkekê tîne yek ji zimanên dibistanê |
| `record.select.none` | To share, tick the entries you choose. Nothing is ticked until you tick it. | Ji bo parvekirinê, qeydên ku tu hildibijêrî nîşan bike. Heta ku tu nîşan nekî, tiştek nayê nîşankirin. |
| `record.select.count` | Chosen to share: {count} | Ji bo parvekirinê hatine hilbijartin: {count} |
| `record.select.holder` | Name or pen-name on what you share (optional) | Nav an navê pênûsê li ser tiştê ku tu parve dikî (ne mecbûrî) |
| `record.select.holderHint` | Leave it empty or use a pen-name. Nothing else about you is included. | Vala bihêle an navê pênûsê bi kar bîne. Tiştekî din li ser te nayê nivîsîn. |
| `record.select.clear` | Clear the choice | Hilbijartinê paqij bike |
| `record.share.link` | Make a check link | Girêdaneke kontrolê çêke |
| `record.share.file` | Save as a signed file | Wek pelekî îmzekirî tomar bike |
| `record.share.print` | Print view | Dîtina çapê |
| `record.share.tooLarge` | This choice is too large for a link. Save it as a file instead: the file is checked the same way on the verify page. | Ev hilbijartin ji bo girêdanekê pir mezin e. Li şûna wê wek pel tomar bike: pel di rûpela kontrolê de bi heman awayî tê kontrolkirin. |
| `record.share.linkReady` | The link is ready. It carries the chosen entries themselves; no server keeps them. | Girêdan amade ye. Qeydên hilbijartî bi xwe di nav de ne; tu pêşkêşkar wan naparêze. |
| `record.share.copy` | Copy the link | Girêdanê kopî bike |
| `record.share.copied` | Copied. | Hat kopîkirin. |
| `record.share.open` | Open the check | Kontrolê veke |
| `record.share.saved` | The file was saved. | Pel hat tomarkirin. |
| `record.print.title` | Record of works | Tomara berheman |
| `record.print.keptBy` | Kept by | Parastî ji aliyê |
| `record.print.noName` | No name given | Nav nehatiye dayîn |
| `record.print.years` | Years | Sal |
| `record.print.key` | Signing key | Mifteya îmzeyê |
| `record.print.witnessed` | Witnesses: {count} | Şahid: {count} |
| `record.print.selfSigned` | Signed by the person only | Tenê ji aliyê kesê bi xwe ve hatiye îmzekirin |
| `record.print.scan` | Scan to check the signatures | Ji bo kontrolkirina îmzeyan bixwîne |
| `record.print.fingerprint` | Fingerprint of the file (SHA-256) | Şopa tiliyê ya pelê (SHA-256) |
| `record.print.fileOnly` | Too long for a code: ask for the file and check it on the verify page; its fingerprint must match this one. | Ji bo kodekê pir dirêj e: pelê bixwaze û di rûpela kontrolê de kontrol bike; divê şopa wê ya tiliyê bi vê re li hev were. |
| `record.print.notCredential` | This is a record kept by the person who did the work. It is not a diploma, a degree or a qualification, and it claims no recognition. | Ev tomareke ku kesê ku kar kiriye diparêze ye. Ne dîploma, ne bawername û ne jî jêhatîbûnek e, û tu naskirinê îddîa nake. |
| `record.print.print` | Print | Çap bike |
| `record.print.close` | Close the print view | Dîtina çapê bigire |
| `record.witness.title` | Witness someone's work | Ji bo karê kesekî bibe şahid |
| `record.witness.hint` | Did someone ask you to sign that you saw their work? Open their file here. You sign with your own key that you saw it, not what it is worth. | Gelo yekî ji te xwest ku tu îmze bikî ku te karê wî dîtiye? Pelê wî li vir veke. Tu bi mifteya xwe îmze dikî ku te ew dîtiye, ne ku ew çiqas hêja ye. |
| `record.witness.open` | Open a request | Daxwazekê veke |
| `record.witness.notRequest` | That file is not a witness request. | Ew pel ne daxwaza şahidiyê ye. |
| `record.witness.badSignature` | The entry in that file was changed after it was signed. Do not sign it. | Qeyda di wî pelî de piştî îmzekirinê hatiye guhertin. Îmze neke. |
| `record.witness.evidenceMatches` | The attached work matches its fingerprint. | Berhema pêvekirî bi şopa xwe ya tiliyê re li hev tê. |
| `record.witness.evidenceMismatch` | The attached work does not match its fingerprint. | Berhema pêvekirî bi şopa xwe ya tiliyê re li hev nayê. |
| `record.witness.role` | You saw it as | Te ew bi vê rolê dît |
| `record.witness.penName` | Your pen-name (optional) | Navê te yê pênûsê (ne mecbûrî) |
| `record.witness.sign` | I saw this work: sign | Min ev berhem dît: îmze bike |
| `record.witness.ownWork` | This is your own work: nobody witnesses their own work. | Ev karê te bi xwe ye: kes ji bo karê xwe nabe şahid. |
| `record.witness.signed` | Signed. Hand the saved file back to the person. | Hat îmzekirin. Pelê tomarkirî vegerîne kesê xwedî. |
| `record.backup.title` | Keep a copy | Kopiyekê biparêze |
| `record.backup.hint` | Your record lives on this device only. Save a backup now and then and keep it somewhere safe. Your key is on the Academy's record page; keep it too. | Tomara te tenê li ser vê cîhazê dijî. Car caran kopiyeke yedek tomar bike û li cihekî ewle biparêze. Mifteya te di rûpela tomarê ya Akademiyê de ye; wê jî biparêze. |
| `record.backup.export` | Save a backup | Kopiyeke yedek tomar bike |
| `record.backup.import` | Restore from a backup | Ji kopiyeke yedek vegerîne |
| `record.backup.saved` | The backup was saved. | Kopiya yedek hat tomarkirin. |
| `record.backup.restored` | Restored. | Hat vegerandin. |
| `record.backup.conflict` | That backup belongs to another key or another history. Nothing was changed. | Ew kopiya yedek aîdî mifteyeke din an dîrokeke din e. Tiştek nehat guhertin. |
| `record.backup.keyPage` | Key and Academy record | Mifte û tomara Akademiyê |
| `record.verify.title` | Living record | Tomara zindî |
| `record.verify.self-signed` | Signed by the person who did the work; nobody else co-signed it. Not issued by a school. | Ji aliyê kesê ku kar kiriye ve hatiye îmzekirin; kesekî din bi hev re îmze nekiriye. Ne ji aliyê dibistanekê ve hatiye dayîn. |
| `record.verify.witnessed` | Signed by the person who did the work and co-signed by witnesses with {count} different keys. Not issued by a school. | Ji aliyê kesê ku kar kiriye ve hatiye îmzekirin û şahidan bi {count} mifteyên cuda jî îmze kirine. Ne ji aliyê dibistanekê ve hatiye dayîn. |
| `record.verify.tampered` | Changed after it was signed: what it shows does not match the signatures. | Piştî îmzekirinê hatiye guhertin: tiştê ku nîşan dide bi îmzeyan re li hev nayê. |
| `record.verify.invalid` | This is not a living record, or it is damaged. | Ev ne tomareke zindî ye, an xera bûye. |
| `record.verify.keptBy` | Kept by | Parastî ji aliyê |
| `record.verify.key` | Signing key | Mifteya îmzeyê |
| `record.verify.shared` | Shared on | Dîroka parvekirinê |
| `record.verify.entries` | Entries | Qeyd |
| `record.verify.entryWitnessed` | Witnesses: {count} | Şahid: {count} |
| `record.verify.entrySelf` | Signed by the person only | Tenê ji aliyê kesê bi xwe ve hatiye îmzekirin |
| `record.verify.entryBroken` | This entry does not hold. | Ev qeyd rast dernakeve. |
| `record.verify.attachmentMatches` | The attached work matches its fingerprint. | Berhema pêvekirî bi şopa xwe ya tiliyê re li hev tê. |
| `record.verify.attachmentMismatch` | The attached work does not match its fingerprint. | Berhema pêvekirî bi şopa xwe ya tiliyê re li hev nayê. |
| `record.verify.revisesShown` | Updates an earlier entry shown here. | Qeydeke berê ya ku li vir xuya dibe nû dike. |
| `record.verify.revises` | Updates an earlier entry that was not shared. | Qeydeke berê ya ku nehatiye parvekirin nû dike. |
| `record.verify.openFile` | Open a record or credential file | Pelekî tomarê an jêhatîbûnê veke |
| `formula.label` | Formula | Formul |
| `translate.title` | Translator's workbench | Maseya wergêr |
| `translate.subtitle` | Translate a book, a lesson or any open text into a language of the school. A helper may draft; you are the translator. | Pirtûkekê, dersekê an her nivîseke vekirî wergerîne zimanekî dibistanê. Alîkarek dikare reşnivîsê amade bike; wergêr tu yî. |
| `translate.open` | Translator's workbench | Maseya wergêr |
| `translate.openHint` | Translate a book or an open text into your language | Pirtûkekê an nivîseke vekirî wergerîne zimanê xwe |
| `translate.intro` | You translate; the workbench helps. It cuts the text into sentences, keeps your work on this device, points at places that may be wrong, and remembers your words. Everything works without a helper. | Tu werdigerînî; mase alîkariyê dike. Nivîsê dike hevok, karê te li ser vê cîhazê diparêze, cihên ku dibe şaş bin nîşan dide û peyvên te tîne bîra xwe. Her tişt bêyî alîkar jî dixebite. |
| `translate.untitled` | Untitled translation | Wergera bênav |
| `translate.loading` | Opening the translation… | Werger tê vekirin… |
| `translate.missing` | This translation is not on this device. | Ev werger ne li ser vê cîhazê ye. |
| `translate.back` | All translations | Hemû werger |
| `translate.penName` | Your pen name (optional) | Navê te yê pênûsê (ne mecbûrî) |
| `translate.penNameHint` | Shown as the translator. Leave it empty and the work is credited to the teacher collective. | Wek wergêr tê nîşandan. Vala bihêle û kar bi navê kolektîfa mamosteyan tê nivîsîn. |
| `translate.start.mine` | Translations on this device | Wergerên li ser vê cîhazê |
| `translate.start.none` | No translation yet. | Hîn werger tune. |
| `translate.start.open` | Open | Veke |
| `translate.start.delete` | Delete this translation | Vê wergerê jê bibe |
| `translate.start.deleteConfirm` | Yes, delete it from this device | Erê, ji vê cîhazê jê bibe |
| `translate.start.new` | A new translation | Wergereke nû |
| `translate.start.begin` | Start translating | Dest bi wergerê bike |
| `translate.start.saveFailed` | The translation could not be kept on this device. Is the storage full? | Werger li ser vê cîhazê nehat parastin. Gelo cih tije ye? |
| `translate.source.paste` | Paste a text | Nivîsekê bixe vir |
| `translate.source.library` | From the library | Ji pirtûkxaneyê |
| `translate.source.file` | Open a file | Pelekî veke |
| `translate.source.pasteLabel` | The text to translate | Nivîsa ku were wergerandin |
| `translate.source.markdown` | This text uses Markdown (headings with #, lists with -) | Ev nivîs Markdown bi kar tîne (sernivîs bi #, lîste bi -) |
| `translate.source.libraryLabel` | A book or a lesson of the school | Pirtûkek an dersek a dibistanê |
| `translate.source.choose` | Choose… | Hilbijêre… |
| `translate.source.books` | Books | Pirtûk |
| `translate.source.lessons` | Lessons | Ders |
| `translate.source.fileLabel` | A file on this device | Pelek li ser vê cîhazê |
| `translate.source.fileHint` | Plain text (.txt), Markdown (.md), or a book, lesson or message file of the school (.json). | Nivîsa sade (.txt), Markdown (.md), an pelekî pirtûk, ders an peyamên dibistanê (.json). |
| `translate.source.segments` | {count} sentences in {parts} parts. | {count} hevok di {parts} beşan de. |
| `translate.source.problem.empty` | There is no text to translate. | Nivîseke ku were wergerandin tune. |
| `translate.source.problem.too-large` | This file is too large for the workbench. | Ev pel ji bo maseyê pir mezin e. |
| `translate.source.problem.too-many-segments` | This text has too many sentences for one translation. Split it into several. | Di vê nivîsê de ji bo wergerekê pir hevok hene. Wê bike çend beş. |
| `translate.source.problem.segment-too-long` | One paragraph is far too long to be a sentence. Add line breaks between paragraphs. | Paragrafek ji bo hevokekê pir zêde dirêj e. Di navbera paragrafan de rêzên nû deyne. |
| `translate.source.problem.not-a-source` | This file cannot be read as a text, a book, a lesson or a message file. | Ev pel wek nivîs, pirtûk, ders an pelê peyaman nayê xwendin. |
| `translate.source.problem.control-characters` | The text holds invisible control characters. Copy it again as plain text. | Di nivîsê de nîşanên kontrolê yên nexuya hene. Wê dîsa wek nivîsa sade kopî bike. |
| `translate.source.problem.project-file` | This is a translation project file. Open it below, under “Open a translation file”. | Ev pelê projeya wergerê ye. Wê li jêr, di bin “Pelekî wergerê veke” de veke. |
| `translate.meta.title` | Title of the source | Sernavê çavkaniyê |
| `translate.meta.author` | Author of the source | Nivîskarê çavkaniyê |
| `translate.meta.url` | Where the source can be found (web address, optional) | Çavkanî li ku tê dîtin (navnîşana malperê, ne mecbûrî) |
| `translate.meta.urlBad` | A web address starts with https:// or http:// | Navnîşana malperê bi https:// an http:// dest pê dike |
| `translate.meta.from` | Translate from | Ji vî zimanî wergerîne |
| `translate.meta.to` | Translate into | Wergerîne vî zimanî |
| `translate.meta.otherLanguage` | Another language… | Zimanekî din… |
| `translate.meta.otherName` | Name of the language | Navê zimên |
| `translate.meta.otherCode` | Language code (optional) | Koda zimên (ne mecbûrî) |
| `translate.meta.otherCodeHint` | For example fr, de or es. It lets the workbench use what it knows about the language. | Bo nimûne fr, de an es. Bi vê yekê mase dikare tiştên ku derbarê zimên de dizane bi kar bîne. |
| `translate.meta.direction` | Writing direction | Rêya nivîsînê |
| `translate.meta.dir.ltr` | Left to right | Ji çepê ber bi rastê |
| `translate.meta.dir.rtl` | Right to left | Ji rastê ber bi çepê |
| `translate.meta.sameLanguage` | The source and the translation are in the same language. | Çavkanî û werger bi heman zimanî ne. |
| `translate.licence.label` | Licence of the source | Lîsansa çavkaniyê |
| `translate.licence.hint` | Look at the source's page or its first pages. The licence decides whether a translation may be shared. | Li rûpela çavkaniyê an rûpelên wê yên pêşîn binêre. Lîsans biryar dide ka werger dikare were parvekirin an na. |
| `translate.licence.choose` | Choose the licence… | Lîsansê hilbijêre… |
| `translate.licence.result` | Your translation will be shared under CC BY-SA 4.0, with the source's author credited. | Wergera te dê bi CC BY-SA 4.0 were parvekirin, bi navê nivîskarê çavkaniyê. |
| `translate.licence.name.public-domain` | Public domain | Milkê giştî |
| `translate.licence.name.CC0-1.0` | CC0 1.0 (no rights reserved) | CC0 1.0 (tu maf nehatine parastin) |
| `translate.licence.name.CC-BY-NC` | CC BY-NC (non-commercial) | CC BY-NC (ne bazirganî) |
| `translate.licence.name.CC-BY-NC-SA` | CC BY-NC-SA (non-commercial) | CC BY-NC-SA (ne bazirganî) |
| `translate.licence.name.CC-BY-ND` | CC BY-ND (no derivatives) | CC BY-ND (bê guhertin) |
| `translate.licence.name.CC-BY-NC-ND` | CC BY-NC-ND (non-commercial, no derivatives) | CC BY-NC-ND (ne bazirganî, bê guhertin) |
| `translate.licence.name.all-rights-reserved` | All rights reserved | Hemû maf parastî ne |
| `translate.licence.name.unknown` | I do not know | Ez nizanim |
| `translate.licence.name.AGPL-3.0-or-later` | AGPL 3.0 or later (the school's own interface) | AGPL 3.0 an nûtir (navrûya dibistanê bi xwe) |
| `translate.licence.refused.non-commercial` | This source cannot be used. A non-commercial licence forbids what the school's licence allows (CC BY-SA lets anyone reuse the work, also commercially), so a translation of it cannot be shared here. Look for an edition under CC BY, CC BY-SA, CC0 or in the public domain. | Ev çavkanî nayê bikaranîn. Lîsansa ne bazirganî tiştê ku lîsansa dibistanê destûr dide qedexe dike (CC BY-SA dihêle ku her kes karê ji nû ve bi kar bîne, bi awayê bazirganî jî), ji ber vê yekê wergera wê li vir nayê parvekirin. Li çapeke bi CC BY, CC BY-SA, CC0 an di milkê giştî de bigere. |
| `translate.licence.refused.no-derivatives` | This source cannot be used. “No derivatives” means nobody may share a changed version, and a translation is a changed version. | Ev çavkanî nayê bikaranîn. “Bê guhertin” tê wê wateyê ku kes nikare guhertoyeke guhertî parve bike, û werger guhertoyeke guhertî ye. |
| `translate.licence.refused.reserved` | This source cannot be used. Its author keeps all rights, so a translation may only be shared with their written permission and under a free licence. | Ev çavkanî nayê bikaranîn. Nivîskarê wê hemû maf parastine, ji ber vê yekê werger tenê bi destûra wî ya nivîskî û bi lîsanseke azad dikare were parvekirin. |
| `translate.licence.refused.unknown` | First find out the licence. A text without a known free licence cannot be shared, even translated: the author's rights still hold. | Pêşî lîsansê bibîne. Nivîseke bê lîsanseke azad a naskirî nayê parvekirin, wergerandî jî: mafên nivîskar hîn derbasdar in. |
| `translate.licence.refused.interface-only` | This licence is only for the school's own interface messages. | Ev lîsans tenê ji bo peyamên navrûya dibistanê bi xwe ye. |
| `translate.licence.refused.not-a-licence` | This is not one of the licences the workbench knows. | Ev ne yek ji lîsansên ku mase nas dike ye. |
| `translate.credit.collective` | the teacher collective | kolektîfa mamosteyan |
| `translate.credit.translatedBy` | Translated by {name}. | Wergêr: {name}. |
| `translate.credit.from` | Translated from “{title}” by {author} ({language}). | Ji “{title}” ya {author} ({language}) hatiye wergerandin. |
| `translate.credit.unknownAuthor` | an unnamed author | nivîskarekî bênav |
| `translate.credit.url` | Source: {url} | Çavkanî: {url} |
| `translate.credit.licence` | Source licence: {licence}. This translation: CC BY-SA 4.0. | Lîsansa çavkaniyê: {licence}. Ev werger: CC BY-SA 4.0. |
| `translate.file.title` | Open a translation file | Pelekî wergerê veke |
| `translate.file.hint` | A file saved from the workbench: read a translation as the second reader, or carry your own work to this device. | Pelekî ku ji maseyê hatiye tomarkirin: wergerekê wek xwendevanê duyem bixwîne, an karê xwe bîne vê cîhazê. |
| `translate.file.broken` | This file cannot be opened: {detail} | Ev pel nayê vekirin: {detail} |
| `translate.file.by` | translated by {name} | wergêr: {name} |
| `translate.file.asReader` | Read it as the second reader | Wek xwendevanê duyem bixwîne |
| `translate.file.asMine` | Keep a copy as my own translation | Kopiyekê wek wergera xwe biparêze |
| `translate.reader.penName` | Your pen name as second reader (optional) | Navê te yê pênûsê wek xwendevanê duyem (ne mecbûrî) |
| `translate.reader.badge` | second reader | xwendevanê duyem |
| `translate.reader.mode` | you read as the second reader ({name}) | tu wek xwendevanê duyem dixwînî ({name}) |
| `translate.reader.anonymous` | a reader | xwendevanek |
| `translate.reader.agree` | I agree with this sentence | Ez bi vê hevokê re razî me |
| `translate.reader.agreed` | You agreed with this sentence. | Tu bi vê hevokê re razî bûyî. |
| `translate.reader.notApproved` | The translator has not approved this sentence yet. | Wergêr hîn ev hevok nepejirandiye. |
| `translate.reader.comment` | A comment for the translator | Şîroveyek ji bo wergêr |
| `translate.reader.addComment` | Add the comment | Şîroveyê lê zêde bike |
| `translate.reader.missing` | not translated yet | hîn nehatiye wergerandin |
| `translate.reader.legend` | Grey: not translated yet. Dotted: written but not approved yet. | Gewr: hîn nehatiye wergerandin. Xalxalî: hatiye nivîsîn lê hîn nehatiye pejirandin. |
| `translate.tabs.label` | Parts of the workbench | Beşên maseyê |
| `translate.tabs.translate` | Translate | Wergerîne |
| `translate.tabs.read` | Read | Bixwîne |
| `translate.tabs.glossary` | Glossary | Lîsteya têgehan |
| `translate.tabs.helper` | Helper | Alîkar |
| `translate.tabs.finish` | Save and finish | Tomar bike û biqedîne |
| `translate.progress.approved` | {done} of {total} sentences approved | {done} ji {total} hevokan hatine pejirandin |
| `translate.progress.reviewed` | {count} agreed by a second reader | {count} ji aliyê xwendevanê duyem ve hatine erêkirin |
| `translate.nav.previousPart` | Previous part | Beşa berê |
| `translate.nav.nextPart` | Next part | Beşa din |
| `translate.nav.part` | Part | Beş |
| `translate.nav.partN` | Part {n} | Beşa {n} |
| `translate.nav.partOf` | Part {n} of {total} | Beşa {n} ji {total} |
| `translate.nav.nextUnfinished` | Next unfinished | Ya neqedandî ya din |
| `translate.nav.nextDoubtful` | Next doubtful | Ya bi guman a din |
| `translate.nav.next` | Next sentence | Hevoka din |
| `translate.nav.allDone` | Every sentence is approved. | Hemû hevok hatine pejirandin. |
| `translate.nav.noDoubts` | No sentence shows a doubt now. That does not prove there is no mistake. | Niha tu hevok gumanê nîşan nade. Ev nayê wê wateyê ku tu şaşî tune. |
| `translate.keys.hint` | Keys: Ctrl+Enter approves and goes on · Alt+↓ / Alt+↑ next or previous sentence · Alt+Shift+↓ next doubtful | Bişkok: Ctrl+Enter dipejirîne û didomîne · Alt+↓ / Alt+↑ hevoka din an ya berê · Alt+Shift+↓ ya bi guman a din |
| `translate.keys.reader` | Keys: Alt+↓ / Alt+↑ next or previous sentence | Bişkok: Alt+↓ / Alt+↑ hevoka din an ya berê |
| `translate.segment.number` | Sentence {n} of {total} | Hevoka {n} ji {total} |
| `translate.segment.yourText` | Your translation | Wergera te |
| `translate.segment.empty` | not translated yet | hîn nehatiye wergerandin |
| `translate.segment.approve` | Approve | Bipejirîne |
| `translate.segment.unapprove` | Change it again | Dîsa biguherîne |
| `translate.segment.undo` | Undo | Vegerîne |
| `translate.segment.doubts` | {count} doubtful places | {count} cihên bi guman |
| `translate.status.empty` | empty | vala |
| `translate.status.drafted` | draft | reşnivîs |
| `translate.status.edited` | edited | guhertî |
| `translate.status.approved` | approved | pejirandî |
| `translate.status.reviewed` | agreed by a second reader | ji aliyê xwendevanê duyem ve hatiye erêkirin |
| `translate.flags.title` | Places that may be wrong | Cihên ku dibe şaş bin |
| `translate.flags.helperSays` | The helper thinks: | Alîkar wisa difikire: |
| `translate.flags.fix` | Fix | Rast bike |
| `translate.flags.fixWith` | Fix: add “{text}” | Rast bike: “{text}” lê zêde bike |
| `translate.flags.right` | It is right | Rast e |
| `translate.flags.wordRight` | This word is right | Ev peyv rast e |
| `translate.flags.wordsRight` | These words are right | Ev peyv rast in |
| `translate.flag.number-missing` | The number {number} is in the source but not in your text. | Hejmara {number} di çavkaniyê de heye lê di nivîsa te de tune. |
| `translate.flag.number-extra` | Your text has the number {number}; the source does not. | Di nivîsa te de hejmara {number} heye; di çavkaniyê de tune. |
| `translate.flag.unit-missing` | The source has “{unit}”; your text does not. | Di çavkaniyê de “{unit}” heye; di nivîsa te de tune. |
| `translate.flag.name-missing` | The name “{name}” is in the source but not in your text. | Navê “{name}” di çavkaniyê de heye lê di nivîsa te de tune. |
| `translate.flag.term-missing` | Your glossary says “{source}” is “{target}”, and that word is not in your text. | Lîsteya te ya têgehan dibêje “{source}” “{target}” e, û ew peyv di nivîsa te de tune. |
| `translate.flag.lexicon-word` | The school's dictionary has “{word}” for “{source}”, and that word is not in your text. Maybe you chose another word on purpose. | Ferhenga dibistanê ji bo “{source}” “{word}” dide, û ew peyv di nivîsa te de tune. Dibe ku te bi zanebûn peyveke din hilbijartibe. |
| `translate.flag.unknown-words` | The word list does not know {count} of the {total} words: {words}. Check the spelling; the list can be incomplete. | Lîsteya peyvan {count} ji {total} peyvan nas nake: {words}. Rastnivîsê kontrol bike; dibe ku lîste ne temam be. |
| `translate.flag.length-short` | Your text is much shorter than the source ({percent}% of its length). Is something missing? | Nivîsa te ji çavkaniyê pir kurttir e (%{percent} ji dirêjahiya wê). Gelo tiştek kêm e? |
| `translate.flag.length-long` | Your text is much longer than the source ({percent}% of its length). Is something added or doubled? | Nivîsa te ji çavkaniyê pir dirêjtir e (%{percent} ji dirêjahiya wê). Gelo tiştek hatiye zêdekirin an du car hatiye nivîsîn? |
| `translate.flag.same-as-source` | Your text is the same as the source. | Nivîsa te wek çavkaniyê ye. |
| `translate.flag.untranslated` | These words look like {language} and may be left untranslated: {words}. | Ev peyv dişibin {language} û dibe ku nehatibin wergerandin: {words}. |
| `translate.flag.sentence-count` | The source has {source} sentences here, your text has {target}. | Li vir di çavkaniyê de {source} hevok hene, di nivîsa te de {target}. |
| `translate.flag.repeated` | Something is written twice: “{text}”. | Tiştek du car hatiye nivîsîn: “{text}”. |
| `translate.flag.end-mark` | The source ends with “{source}”, your text with “{target}”. | Çavkanî bi “{source}” diqede, nivîsa te bi “{target}”. |
| `translate.flag.brackets` | The brackets in your text do not match the source. | Kevanên di nivîsa te de bi yên çavkaniyê re li hev nayên. |
| `translate.flag.quotes` | The quotation marks in your text do not match the source. | Nîşanên jêgirtinê di nivîsa te de bi yên çavkaniyê re li hev nayên. |
| `translate.flag.foreign-letters` | These letters do not belong to the language of your text; they look like {language}: {letters}. | Ev tîp ne yên zimanê nivîsa te ne; dişibin {language}: {letters}. |
| `translate.flag.missing-letters` | A text this long nearly always has one of {letters}. Was it typed on another keyboard? | Nivîseke bi vê dirêjahiyê hema her tim yek ji {letters} tê de heye. Gelo li ser klavyeyeke din hatiye nivîsîn? |
| `translate.flag.same-translation` | Sentence {n} has the same translation, but its source is different. | Wergera hevoka {n} jî heman e, lê çavkaniya wê cuda ye. |
| `translate.flag.markup-missing` | “{token}” is in the source and must stay in your text. | “{token}” di çavkaniyê de heye û divê di nivîsa te de bimîne. |
| `translate.flag.markup-extra` | “{token}” is in your text but not in the source. | “{token}” di nivîsa te de heye lê di çavkaniyê de tune. |
| `translate.flag.source-changed` | The source sentence changed after you translated it. Read it again. | Hevoka çavkaniyê piştî ku te ew wergerand hate guhertin. Dîsa bixwîne. |
| `translate.flag.back-translation` | Translated back, your text says: “{back}”. It shares only {percent}% of its words with the source. | Dema paşve tê wergerandin, nivîsa te dibêje: “{back}”. Tenê %{percent} ji peyvên wê bi çavkaniyê re hevpar in. |
| `translate.script.Latn` | Latin letters | Tîpên latînî |
| `translate.script.Arab` | Arabic letters | Tîpên erebî |
| `translate.memory.title` | From your translation memory | Ji bîra te ya wergerê |
| `translate.memory.exact` | the same sentence: | heman hevok: |
| `translate.memory.close` | {percent}% alike: | %{percent} dişibe: |
| `translate.memory.use` | Use it | Bi kar bîne |
| `translate.glossary.title` | Glossary | Lîsteya têgehan |
| `translate.glossary.hint` | Words you fixed once. They are offered in every sentence that has them and checked in your text. | Peyvên ku te carekê rast kirine. Di her hevokê de ku tê de hebin têne pêşniyarkirin û di nivîsa te de têne kontrolkirin. |
| `translate.glossary.empty` | No word pair yet. | Hîn cotek peyvan tune. |
| `translate.spelling.credit` | Spelling hints come from the word list {name} by {author}, made by volunteers and shared under {licence} ({url}). It can be wrong or incomplete: a word it does not know may still be right. | Şîretên rastnivîsê ji lîsteya peyvan {name} ya {author} tên, ku ji aliyê dilxwazan ve hatiye çêkirin û bi {licence} ({url}) tê parvekirin. Dibe ku şaş an ne temam be: peyveke ku nas nake dîsa jî dikare rast be. |
| `translate.spelling.failed` | The spelling word list could not be loaded. Only the small built-in list is used. | Lîsteya peyvan a rastnivîsê nehat barkirin. Tenê lîsteya biçûk a navxweyî tê bikaranîn. |
| `translate.words.title` | Words I use | Peyvên ku ez bi kar tînim |
| `translate.words.hint` | Words you said are right. They are not reported as unknown in this project, and they are saved in the project file. | Peyvên ku te got rast in. Di vê projeyê de wek nenas nayên nîşandan û di pelê projeyê de têne tomarkirin. |
| `translate.words.remove` | Remove “{word}” from the list | “{word}” ji lîsteyê rake |
| `translate.glossary.inSentence` | Glossary: | Lîsteya têgehan: |
| `translate.glossary.source` | Word in the source | Peyva di çavkaniyê de |
| `translate.glossary.target` | Your word | Peyva te |
| `translate.glossary.note` | Note (optional) | Not (ne mecbûrî) |
| `translate.glossary.add` | Add | Lê zêde bike |
| `translate.glossary.remove` | Remove “{term}” | “{term}” rake |
| `translate.glossary.export` | Save as a table (TSV) | Wek tabloyekê tomar bike (TSV) |
| `translate.glossary.import` | Add from a table (TSV) | Ji tabloyekê lê zêde bike (TSV) |
| `translate.glossary.imported` | {added} pairs added, {skipped} lines skipped. | {added} cot hatin zêdekirin, {skipped} rêz hatin derbaskirin. |
| `translate.helper.title` | Helper | Alîkar |
| `translate.helper.warning` | The helper's draft can be wrong: published evaluations show machine translation is still weak for Kurdish varieties. You are the translator and you decide every sentence; nothing is approved or shared without you. | Reşnivîsa alîkar dikare şaş be: nirxandinên weşandî nîşan didin ku wergera makîneyê ji bo zaravayên kurdî hîn qels e. Wergêr tu yî û tu li ser her hevokê biryarê didî; bêyî te tiştek nayê pejirandin an parvekirin. |
| `translate.helper.none` | The helper uses your own AI (a model on your computer or in this browser). It is not set up on this device. Everything here works without it. | Alîkar zekaya te ya xwe bi kar tîne (modeleke li ser komputera te an di vê gerokê de). Li ser vê cîhazê nehatiye sazkirin. Her tiştê li vir bêyî wê jî dixebite. |
| `translate.helper.settings` | Set up your own AI in Settings (teacher mode) | Zekaya xwe di Mîhengan de saz bike (moda mamoste) |
| `translate.helper.switch` | Use the helper in this translation | Di vê wergerê de alîkar bi kar bîne |
| `translate.helper.draft` | Draft the empty sentences | Ji bo hevokên vala reşnivîsê amade bike |
| `translate.helper.check` | Check my sentences (translate back, list doubts) | Hevokên min kontrol bike (paşve wergerîne, gumanan rêz bike) |
| `translate.helper.queue` | Helper work: {done} of {total} parts done, {waiting} waiting, {failed} failed. | Karê alîkar: {done} ji {total} beşan qediyan, {waiting} li bendê ne, {failed} bi ser neketin. |
| `translate.helper.paused` | Paused. | Hat rawestandin. |
| `translate.helper.pause` | Pause | Bisekine |
| `translate.helper.resume` | Go on | Bidomîne |
| `translate.helper.retry` | Try again | Dîsa biceribîne |
| `translate.helper.retryAll` | Try all failed parts again | Hemû beşên ku bi ser neketin dîsa biceribîne |
| `translate.helper.clear` | Empty the list | Lîsteyê vala bike |
| `translate.helper.failed` | {count} sentences failed: {reason} | {count} hevok bi ser neketin: {reason} |
| `translate.helper.dropped` | {count} answers from the helper were not shown because they were malformed or pointed at words that are not there. | {count} bersivên alîkar nehatin nîşandan, ji ber ku xera bûn an nîşanî peyvên ku tune ne didan. |
| `translate.finish.title` | Save and finish | Tomar bike û biqedîne |
| `translate.finish.fileTitle` | The translation file | Pelê wergerê |
| `translate.finish.fileHint` | Save the whole translation as one file: to keep it safe, to carry it to another device, or to give it to a second reader. When the reader sends it back, bring it in here. | Hemû wergerê wek pelekî tomar bike: da ku ewle bimîne, da ku bibî cîhazeke din, an da ku bidî xwendevanekî duyem. Dema xwendevan wê vegerîne, wê li vir bîne hundir. |
| `translate.finish.fileHintReader` | When you have read it, save the file and send it back to the translator. | Dema te ew xwend, pelê tomar bike û ji wergêr re vegerîne. |
| `translate.finish.saveProject` | Save the translation file | Pelê wergerê tomar bike |
| `translate.finish.saveForTranslator` | Save the file for the translator | Pelê ji bo wergêr tomar bike |
| `translate.finish.savedProject` | The translation file is saved. | Pelê wergerê hat tomarkirin. |
| `translate.finish.savedForTranslator` | Saved. Send this file back to the translator. | Hat tomarkirin. Vî pelî ji wergêr re vegerîne. |
| `translate.finish.merge` | Bring in a second reader's file | Pelê xwendevanê duyem bîne hundir |
| `translate.finish.merged` | {reviewed} sentences agreed and {comments} comments brought in. | {reviewed} hevokên erêkirî û {comments} şîrove hatin hundir. |
| `translate.finish.exportTitle` | The finished translation | Wergera qedandî |
| `translate.finish.exportHint` | Only approved sentences leave the workbench. Every file names you (or the teacher collective) and the source. | Tenê hevokên pejirandî ji maseyê derdikevin. Her pel navê te (an kolektîfa mamosteyan) û çavkaniyê dinivîse. |
| `translate.finish.unfinished` | {count} sentences are not approved yet. | {count} hevok hîn nehatine pejirandin. |
| `translate.finish.licence` | The source's licence does not allow sharing a translation. | Lîsansa çavkaniyê destûr nade ku werger were parvekirin. |
| `translate.finish.format` | This translation cannot be saved in that form. | Ev werger bi vî awayî nayê tomarkirin. |
| `translate.finish.id` | Short name of the new book or lesson (letters a–z, digits, hyphens) | Navê kurt ê pirtûk an dersa nû (tîpên a–z, hejmar, xêzik) |
| `translate.finish.idBad` | Use a–z, 0–9 and hyphens, and a name the school does not have yet. | a–z, 0–9 û xêzikan bi kar bîne, û navekî ku dibistan hîn nîne. |
| `translate.finish.as.text` | Save as text | Wek nivîs tomar bike |
| `translate.finish.as.markdown` | Save as Markdown | Wek Markdown tomar bike |
| `translate.finish.as.book` | Save as a library book | Wek pirtûkeke pirtûkxaneyê tomar bike |
| `translate.finish.as.lesson` | Save as a lesson | Wek ders tomar bike |
| `translate.finish.as.messages` | Save as a message file | Wek pelê peyaman tomar bike |
| `translate.finish.saved` | Saved as {file}. | Wek {file} hat tomarkirin. |
| `translate.finish.proposeHint` | Offer the translation to the school: it is kept with your other changes in the workshop, where you can give it to another teacher or send it to the school. People review it before anything is published. | Wergerê pêşkêşî dibistanê bike: ew bi guhertinên te yên din re di kargehê de tê parastin, ku tu dikarî wê bidî mamosteyekî din an bişînî dibistanê. Berî ku tiştek were weşandin, mirov wê kontrol dikin. |
| `translate.finish.propose` | Keep it as a proposal for the school | Wek pêşniyarekê ji bo dibistanê biparêze |
| `translate.finish.kept` | Kept with your changes. | Bi guhertinên te re hat parastin. |
| `translate.finish.toMyChanges` | See it in the workshop | Di kargehê de bibîne |
| `contrib.kind.book-new` | New library book | Pirtûka nû ya pirtûkxaneyê |
| `contrib.describe.bookNew` | A new library book “{title}” with {pages} pages ({language}) | Pirtûkeke nû ya pirtûkxaneyê “{title}” bi {pages} rûpelan ({language}) |
| `contrib.describe.bookFrom` | Where it comes from: {from} | Ji ku tê: {from} |
| `contrib.preview.bookPages` | {count} pages | {count} rûpel |
| `settings.ai.preset.openrouter` | OpenRouter (my own account) | OpenRouter (hesabê min ê xwe) |
| `settings.ai.preset.openrouterHint` | A service that hosts open models. You open the account and pay it yourself. | Xizmetek ku modelên vekirî dihewîne. Tu hesab bi xwe vedikî û bi xwe pere didî. |
| `settings.ai.preset.other` | Another address | Navnîşaneke din |
| `settings.ai.preset.otherHint` | Any OpenAI-compatible address you type in. | Her navnîşana li gorî OpenAI ku tu dinivîsî. |
| `settings.ai.or.address` | Address (fixed for this choice) | Navnîşan (ji bo vê bijardeyê sabît e) |
| `settings.ai.or.connect` | Connect your OpenRouter account | Hesabê xwe yê OpenRouter girê bide |
| `settings.ai.or.disconnect` | Disconnect | Girêdanê qut bike |
| `settings.ai.or.working` | Finishing the connection… | Girêdan tê temamkirin… |
| `settings.ai.or.connected` | Your OpenRouter account is connected. The key is kept on this device only. | Hesabê te yê OpenRouter girêdayî ye. Mifte tenê li ser vê cîhazê tê parastin. |
| `settings.ai.or.notConnected` | No account is connected yet. Connect one, or paste a key you made yourself on OpenRouter. | Hîn tu hesab girêdayî nîne. Yekî girê bide, an mifteyeke ku te bi xwe li ser OpenRouter çêkiriye bixe vir. |
| `settings.ai.or.disconnected` | Disconnected. The key was removed from this device. You can also cancel it in your OpenRouter account. | Girêdan hat qutkirin. Mifte ji vê cîhazê hat rakirin. Tu dikarî wê di hesabê xwe yê OpenRouter de jî betal bikî. |
| `settings.ai.or.models` | Models this service offers ({count}) | Modelên ku ev xizmet pêşkêş dike ({count}) |
| `settings.ai.or.filter` | Filter the list | Lîsteyê parzûn bike |
| `settings.ai.or.noModels` | The service listed no models. | Xizmetê tu model rêz nekir. |
| `settings.ai.or.noticeTitle` | Please read this once | Ji kerema xwe carekê vê bixwîne |
| `settings.ai.or.notice.account` | This is your own account with OpenRouter. You pay OpenRouter yourself; the school pays nothing and receives nothing. | Ev hesabê te bi xwe yê li OpenRouter e. Tu bi xwe pere didî OpenRouter; dibistan tiştekî nade û tiştekî nastîne. |
| `settings.ai.or.notice.path` | The text you translate is sent from your browser straight to OpenRouter (and the company that runs the model), not through the school's server. | Nivîsa ku tu werdigerînî rasterast ji geroka te diçe OpenRouter (û şirketa ku modelê dixebitîne), ne di pêşkêşkara dibistanê re. |
| `settings.ai.or.notice.private` | Do not send private texts. | Nivîsên taybet neşîne. |
| `settings.ai.or.notice.key` | The key stays on this device. You can remove it here with "Disconnect", and cancel it in your OpenRouter account. | Mifte li ser vê cîhazê dimîne. Tu dikarî wê li vir bi "Girêdanê qut bike" rakî, û di hesabê xwe yê OpenRouter de betal bikî. |
| `settings.ai.or.notice.quality` | Drafts can be wrong; how good the models are for Kurdish varieties is unproven. The translator decides. | Reşnivîs dikarin şaş bin; çiqas baş bûna modelan ji bo zaravayên kurdî nehatiye îspatkirin. Wergêr biryarê dide. |
| `settings.ai.or.manualKey` | You can also paste a key by hand below. | Tu dikarî li jêr mifteyekê bi dest jî bixî. |
| `error.connectExchange` | OpenRouter did not give a key ({status}). Start the connection again. | OpenRouter mifte neda ({status}). Girêdanê ji nû ve dest pê bike. |
| `error.connectReturn` | The return from OpenRouter could not be trusted, so nothing was saved. Start the connection again. | Vegera ji OpenRouter ne ewle bû, ji ber vê yekê tiştek nehat tomarkirin. Girêdanê ji nû ve dest pê bike. |
| `error.connectTeacherOnly` | Connecting an account works only in teacher mode. | Girêdana hesabekî tenê di moda mamoste de dixebite. |
| `wall.outside.openrouter` | OpenRouter, your own account (the translation helper's text and your key list) | OpenRouter, hesabê te bi xwe (nivîsa alîkarê wergerê û lîsteya mifteyên te) |
| `settings.ai.or.pick` | Now pick a model from the list. Nothing is chosen for you. | Niha ji lîsteyê modelekê hilbijêre. Tiştek ji bo te nayê hilbijartin. |

## Added after main gained the credits pages (attribution, credits, public-domain fields)

88 strings. Licence names are given a Kurmanji description where no official Kurmanji name is known to us; please check them against the licences' own translations.

| Key | English | Kurmanji (draft) |
|---|---|---|
| `attribution.heading` | Where this comes from | Ev ji ku tê |
| `attribution.intro` | Parts of this were made by other people and shared under free licences. Their names, the source and the licence stay with it in every copy, printed or passed on. | Hin beşên vê ji aliyê kesên din ve hatine çêkirin û bi lîsansên azad hatine parvekirin. Navên wan, çavkanî û lîsans di her kopiyê de, çapkirî an dest bi dest, pê re dimînin. |
| `attribution.work` | Work | Berhem |
| `attribution.kind.image` | Picture | Wêne |
| `attribution.kind.audio` | Sound | Deng |
| `attribution.kind.video` | Video | Vîdyo |
| `attribution.kind.data` | Data | Dane |
| `attribution.kind.text` | Text | Nivîs |
| `attribution.kind.font` | Typeface | Curetîp |
| `attribution.role.author` | Author | Nivîskar |
| `attribution.role.illustrator` | Illustrator | Wênesaz |
| `attribution.role.translator` | Translator | Wergêr |
| `attribution.role.adapter` | Adapted by | Adaptekirin |
| `attribution.role.editor` | Editor | Edîtor |
| `attribution.role.designer` | Designer | Sêwiraner |
| `attribution.role.photographer` | Photographer | Wênegir |
| `attribution.role.narrator` | Narrator | Vegêr |
| `attribution.role.compiler` | Compiled by | Berhevkirin |
| `attribution.role.publisher` | Publisher | Weşanger |
| `attribution.role.contributors` | Authors | Nivîskar |
| `attribution.source` | Source | Çavkanî |
| `attribution.sourceLink` | source | çavkanî |
| `attribution.internal` | {name}, this school's own library | {name}, pirtûkxaneya vê dibistanê bi xwe |
| `attribution.authorsList` | List of authors | Lîsteya nivîskaran |
| `attribution.licenceLabel` | Licence | Lîsans |
| `attribution.licence.public-domain` | Public domain | Milkê giştî |
| `attribution.licence.CC0-1.0` | CC0 1.0 (public domain dedication) | CC0 1.0 (diyarî milkê giştî) |
| `attribution.licence.CC-BY-4.0` | Creative Commons Attribution 4.0 (CC BY 4.0) | Creative Commons Navdêrî 4.0 (CC BY 4.0) |
| `attribution.licence.CC-BY-3.0` | Creative Commons Attribution 3.0 (CC BY 3.0) | Creative Commons Navdêrî 3.0 (CC BY 3.0) |
| `attribution.licence.CC-BY-SA-4.0` | Creative Commons Attribution-ShareAlike 4.0 (CC BY-SA 4.0) | Creative Commons Navdêrî-Wekhevparvekirin 4.0 (CC BY-SA 4.0) |
| `attribution.licence.CC-BY-SA-3.0` | Creative Commons Attribution-ShareAlike 3.0 (CC BY-SA 3.0) | Creative Commons Navdêrî-Wekhevparvekirin 3.0 (CC BY-SA 3.0) |
| `attribution.licence.OFL-1.1` | SIL Open Font License 1.1 | Lîsansa SIL Open Font 1.1 |
| `attribution.licence.MIT` | MIT License | Lîsansa MIT |
| `attribution.licence.ISC` | ISC License | Lîsansa ISC |
| `attribution.licence.Apache-2.0` | Apache License 2.0 | Lîsansa Apache 2.0 |
| `attribution.licence.BSD-2-Clause` | BSD 2-Clause License | Lîsansa BSD ya 2 xalî |
| `attribution.licence.BSD-3-Clause` | BSD 3-Clause License | Lîsansa BSD ya 3 xalî |
| `attribution.licence.Unlicense` | The Unlicense | The Unlicense (bê lîsans) |
| `attribution.pd.authorDied` | Public domain in the EU: the author died in {year}, more than 70 years ago. | Li Yekîtiya Ewropayê milkê giştî: nivîskar di sala {year} de, ji 70 salan zêdetir berê, mir. |
| `attribution.pd.anonymous` | Public domain in the EU: published without an author's name in {year}, more than 70 years ago. | Li Yekîtiya Ewropayê milkê giştî: di sala {year} de, ji 70 salan zêdetir berê, bê navê nivîskar hatiye weşandin. |
| `attribution.pd.statement` | Public domain: its source dedicates it to the public domain. | Milkê giştî: çavkaniya wê wê diyarî milkê giştî dike. |
| `attribution.changesLabel` | Changes | Guhertin |
| `attribution.change.unchanged` | unchanged | neguhertî |
| `attribution.change.translated` | translated | wergerandî |
| `attribution.change.adapted` | adapted | adaptekirî |
| `attribution.change.cropped` | cropped | birrî |
| `attribution.change.excerpted` | excerpted | jêgirtî |
| `attribution.marksRemoved` | The source's own name and licence text were taken out of this copy, as the source asks. | Navê çavkaniyê û nivîsa wê ya lîsansê ji vê kopiyê hatin derxistin, wek ku çavkanî dixwaze. |
| `attribution.retrieved` | Taken from the source on | Ji çavkaniyê hatiye girtin di |
| `attribution.notices` | Notice from the source, word for word | Nîşeya çavkaniyê, peyv bi peyv |
| `attribution.thisVersion` | This version is shared under {licence}, by {name}. | Ev guherto bi {licence} tê parvekirin, ji aliyê {name} ve. |
| `attribution.problem.heading` | Not accepted: the credits are incomplete or the licence is not allowed. | Nehat pejirandin: nasname ne temam in an lîsans nayê destûrdan. |
| `attribution.problem.licence` | Its licence is not one this school can use (only public domain, CC0, CC BY and CC BY-SA). | Lîsansa wê ne yek ji yên ku ev dibistan dikare bi kar bîne ye (tenê milkê giştî, CC0, CC BY û CC BY-SA). |
| `attribution.problem.file-only-licence` | This licence is for typefaces and code only, not for books, pictures or sounds. | Ev lîsans tenê ji bo curetîp û kodê ye, ne ji bo pirtûk, wêne an dengan. |
| `attribution.problem.creators-required` | The licence asks for the authors to be named, and no name is given. | Lîsans dixwaze ku navên nivîskaran werin dayîn, û tu nav nehatiye dayîn. |
| `attribution.problem.source-url-required` | The licence asks for the source's address, and none is given. | Lîsans navnîşana çavkaniyê dixwaze, û tu navnîşan nehatiye dayîn. |
| `attribution.problem.share-alike` | A changed share-alike work must be shared under CC BY-SA. | Berhemeke wekhevparvekirî ya guhertî divê bi CC BY-SA were parvekirin. |
| `attribution.problem.pd-basis-required` | It is marked public domain without saying why (the author's death year, or the source's public-domain statement). | Wek milkê giştî hatiye nîşankirin bêyî ku sedem were gotin (sala mirina nivîskar, an daxuyaniya milkê giştî ya çavkaniyê). |
| `attribution.problem.pd-too-recent` | It is marked public domain, but in the EU it is still protected: its author died less than 70 years ago. | Wek milkê giştî hatiye nîşankirin, lê li Yekîtiya Ewropayê hîn parastî ye: nivîskarê wê kêmtirî 70 salan berê mir. |
| `attribution.problem.pd-creator-required` | It is marked public domain because of the author's death, but the author is not named. | Ji ber mirina nivîskar wek milkê giştî hatiye nîşankirin, lê navê nivîskar nehatiye dayîn. |
| `attribution.problem.basis-without-pd` | A public-domain reason is given for a work that is not marked public domain. | Ji bo berhemeke ku ne wek milkê giştî hatiye nîşankirin sedemeke milkê giştî hatiye dayîn. |
| `attribution.problem.unchanged-alone` | It is marked both unchanged and changed. | Hem wek neguhertî hem jî wek guhertî hatiye nîşankirin. |
| `attribution.problem.history-required` | An encyclopedia article needs the address of its list of authors. | Gotareke ansîklopediyê navnîşana lîsteya nivîskarên xwe dixwaze. |
| `attribution.problem.marks-removed-required` | The source's own name and licence text must be removed from the copy, and this must be recorded. | Navê çavkaniyê û nivîsa wê ya lîsansê divê ji kopiyê werin derxistin, û ev divê were tomarkirin. |
| `attribution.problem.us-only-public-domain` | The source's public-domain statement is for the USA only; the author's death year is needed. | Daxuyaniya milkê giştî ya çavkaniyê tenê ji bo DYA ye; sala mirina nivîskar pêwîst e. |
| `attribution.problem.notice-required` | The source asks for its credit line to be kept word for word, and it is missing. | Çavkanî dixwaze ku rêza wê ya nasnameyê peyv bi peyv were parastin, û ew tune ye. |
| `attribution.problem.duplicate-part` | The same part is credited twice. | Heman beş du caran hatiye nasandin. |
| `attribution.problem.other` | The credits could not be read. | Nasname nehatin xwendin. |
| `credits.title` | Credits | Nasname |
| `credits.subtitle` | Everything in this school that comes from elsewhere: who made it, where it comes from and under which licence. A rights holder or a careful teacher can check it here. | Her tiştê di vê dibistanê de ku ji derve tê: kê çêkiriye, ji ku tê û bi kîjan lîsansê. Xwediyê mafan an mamosteyekî baldar dikare li vir kontrol bike. |
| `credits.counts` | {works} works and parts from {sources} sources, under {licences} licences | {works} berhem û beş ji {sources} çavkaniyan, bi {licences} lîsansan |
| `credits.empty` | Nothing from elsewhere is in the school yet. | Hîn tiştek ji derve di dibistanê de tune. |
| `credits.groupCount` | {count} items | {count} tişt |
| `credits.usedIn` | Used in | Tê bikaranîn di |
| `credits.use.book` | Book | Pirtûk |
| `credits.use.lesson` | Lesson | Ders |
| `credits.use.video` | Video | Vîdyo |
| `credits.use.file` | Part of the app itself | Beşek ji sepanê bi xwe |
| `credits.own` | Everything else was made by this school's teachers and is shared under {licence}. | Her tiştê din ji aliyê mamosteyên vê dibistanê ve hatiye çêkirin û bi {licence} tê parvekirin. |
| `credits.limits` | These records say what the people who added each work declared. The app shows and keeps them; it cannot prove a licence is true. If something here is yours and the record is wrong, tell the school through its source code page. | Ev tomar dibêjin ku kesên ku her berhem lê zêde kirine çi daxuyand. Sepan wan nîşan dide û diparêze; nikare îspat bike ku lîsansek rast e. Eger tiştek li vir yê te be û tomar şaş be, bi rûpela koda çavkaniyê ji dibistanê re bibêje. |
| `credits.link` | Credits: what comes from elsewhere | Nasname: tiştên ku ji derve tên |
| `translate.meta.pd.legend` | Why is the source in the public domain? | Çima çavkanî milkê giştî ye? |
| `translate.meta.pd.died` | Its author died in the year | Nivîskarê wê di vê salê de mir |
| `translate.meta.pd.statement` | Its source dedicates it to the public domain (address of that statement): | Çavkaniya wê wê diyarî milkê giştî dike (navnîşana wê daxuyaniyê): |
| `translate.meta.pd.hint` | The school is published from Belgium, where a work is free 70 years after its author's death. A US “public domain” note is not enough. | Dibistan ji Belçîkayê tê weşandin, li wir berhemek 70 sal piştî mirina nivîskarê xwe azad dibe. Nîşeyeke “milkê giştî” ya DYA ne bes e. |
| `translate.meta.notice` | Credit line the source asks for | Rêza nasnameyê ya ku çavkanî dixwaze |
| `translate.meta.noticeHint` | Copy it word for word if the source asks for one (for example Book Dash or StoryWeaver). It stays with every copy. | Eger çavkanî rêzekê bixwaze, wê peyv bi peyv kopî bike (bo nimûne Book Dash an StoryWeaver). Ew bi her kopiyê re dimîne. |
| `translate.meta.needs` | Before you start: | Berî ku tu dest pê bikî: |

## The language entrance, the profile sheet and the level certificate

New words for the language entrance and the profile sheet, and the lines that said *dîploma* and now say *belgeya astê* (level certificate): the interface calls the learner's own record *tomara hînbûnê* and the printable certificate of a level *belgeya astê*.

| Key | English | Kurmanji (draft) |
|---|---|---|
| `kok.ent.choose` | Choose your language | Zimanê xwe hilbijêre |
| `kok.lang.complete` | complete | temam |
| `kok.lang.growing` | growing | mezin dibe |
| `kok.profile.title` | Your profile | Profîla te |
| `kok.profile.penName` | Your name or pen name | Navê te an navê te yê pênûsê |
| `kok.profile.penNameHint` | Kept on this device only. No account needed. | Tenê li ser vê cîhazê dimîne. Hesab ne pêwîst e. |
| `kok.profile.record` | My learning record | Tomara min a hînbûnê |
| `kok.profile.recordHint` | What you did, kept on this device | Tiştên ku te kirine, li ser vê cîhazê |
| `kok.profile.settingsHint` | Language, sound, motion and your own AI | Ziman, deng, tevger û zekaya te ya xwe |
| `kok.profile.charterHint` | What the school promises | Sozên dibistanê |
| `record.certificate` | Printable level certificate | Belgeya astê ya çapkirinê |
| `record.certificateHint` | When every lesson of a level is finished, print a certificate anyone can check. | Dema hemû dersên astekê qediyan, belgeyeke ku her kes dikare kontrol bike çap bike. |
| `diploma.title` | Level certificate and report card | Belgeya astê û karname |
| `diploma.subtitle` | Finish every lesson of a level to earn a verifiable level certificate. | Hemû dersên astekê biqedîne û belgeyeke astê ya pejirandî bistîne. |
| `diploma.notComplete` | Finish all lessons in this module to earn the level certificate. | Ji bo belgeya astê hemû dersên vê modulê biqedîne. |
| `diploma.generate` | Create the level certificate | Belgeya astê çêke |
| `diploma.unsigned` | Local certificate: not signed by a server. The QR code still verifies the contents. | Belgeya herêmî: ji aliyê pêşkêşkarekî ve nehatiye îmzekirin. Koda QR dîsa jî naverokê piştrast dike. |
| `diploma.working` | Preparing your level certificate… | Belgeya te ya astê tê amadekirin… |
| `verify.title` | Verify a level certificate | Belgeya astê bipejirîne |
| `verify.unsigned` | Contents verified. This certificate was issued locally and carries no issuer signature. | Naverok hat piştrastkirin. Ev belge li herêmê hatiye dayîn û îmzeya saziyê tune. |
| `verify.noData` | No certificate data found. Scan a certificate's QR code or paste its link. | Agahiyên belgeyê nehatin dîtin. Koda QR ya belgeyê bixwîne an girêdana wê bixe vir. |
| `verify.pasteLink` | Paste a certificate link | Girêdana belgeyê bixe vir |
| `verify.foreignIssuer` | Signature intact, but this school does not know the issuer. It cannot confirm who issued this certificate. | Îmze saxlem e, lê ev dibistan dayînerê nas nake. Nayê piştrastkirin ku kê ev belge daye. |
| `wall.sent.sign` | Certificate signature (a fingerprint, never the name) | Îmzeya belgeyê (şopa tiliyê, tu carî nav na) |
| `wall.limits` | What the wall cannot see: the very first opening before the app is installed, a forced reload, and live channels (WebSocket). Other addresses are open only in teacher mode and on the certificate check page. | Tiştên ku dîwar nabîne: vekirina yekem berî sazkirinê, nûkirina bi zorê û kanalên zindî (WebSocket). Navnîşanên din tenê di moda mamoste û rûpela kontrola belgeyê de vekirî ne. |
| `record.source.diploma` | Level certificate | Belgeya astê |
| `lessons.diplomaReady` | A level certificate is ready for you! | Belgeyeke astê ji bo te amade ye! |
