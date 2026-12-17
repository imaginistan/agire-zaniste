# Lansman dosyası

İngilizce metin: [LAUNCH.md](LAUNCH.md)

Durum: kurucuların çalışma belgesi, 13 Kasım 2026'da hazırlandı. Diğer kurumlara ilişkin tüm bilgiler araştırma notlarından gelir (2026-11-13'te kontrol edildi) ve bu kaynakların güvenilirliği kadar güvenilirdir. Araştırmanın doğrulayamadığı her şey **doğrulanmadı** diye işaretlidir ve hafızadan doldurulmamıştır. Hiçbir şey bir sonuç vaadi değildir: hiçbir kurum bir şeyi kabul etmemiştir, ortaklık ya da destek yoktur.

İçindekiler: (a) duyurudan önce, (b) iletişim sırası, (c) yayın planı, (d) etkinlikler, (e) fon seçenekleri.

## (a) Kamuya duyurudan önce doğru olması gerekenler

Bir maddeyi ancak bir insan kontrol ettikten sonra işaretleyin. İşaretlerin yanına tarih ve isim yazın.

**Dil incelemesi**
- [ ] Kurmancî, Soranî, Zazakî, Arapça ve Farsça için `messages/<locale>.json` dosyalarının durumu dürüstçe yazılı (kim, ne zaman inceledi; ya da hâlâ taslak). Bkz. [TRANSLATING.md](TRANSLATING.md) ve [TRANSLATION_COVERAGE.md](TRANSLATION_COVERAGE.md).
- [ ] Çocuklara gösterilen her ders bir dil sorumlusu tarafından incelendi ya da açıkça `needsReview: true` ile işaretli (README'deki uyarıya bakın).
- [ ] Dil sorumlularının adları `content/languages.json` içinde kayıtlı (ya da boşluk açıkça belirtilmiş).

**Güvenlik ([DECISIONS.md](DECISIONS.md) 58. madde, "Security hardening after the November audit")**
- [ ] Her herkese açık kurulumda `STUDIO_CODE` ayarlı, en az 12 karakter. Ayarlı değilse stüdyo rotaları 503 döner ve stüdyo yalnızca cihazda çalışır.
- [ ] Yayıncı (issuer) yapılandırılmış: `ISSUER_PRIVATE_KEY` (`npm run keys:generate` ile üretilmiş, çevrimdışı yedeklenmiş), `NEXT_PUBLIC_ISSUER_URL` ve `NEXT_PUBLIC_ISSUER_NAME`; `/.well-known/issuer.json` doğru adı ve açık anahtarı gösteriyor ([ACCREDITATION.md](ACCREDITATION.md)).
- [ ] `config/trusted-issuers.ts` boş ya da yalnızca bir yöneticinin yayıncı profilini kontrol ettiği okulları içeriyor.
- [ ] Bir vekil sunucunun (proxy) arkasında `CLIENT_IP_HEADER` ya da `TRUSTED_PROXY_HOPS` ayarlı; aksi halde tüm istemciler rota başına tek bir hız sınırı kovasını paylaşır.
- [ ] Her kurulum aynı sürümü (diploma biçimi 2) çalıştırıyor; biçim 2 kurulumdan gelen bir bağlantı hâlâ biçim 1 çalıştıran kurulumda açılırsa isim uyuşmazlığı gösterir.
- [ ] Öğretmenin kendi yapay zekâsı ham bir yerel ağ adresindeyse `CSP_CONNECT_EXTRA` ayarlı; değilse ayarsız bırakın.
- [ ] Zenodo iş akışı için depo gizli anahtarları (`ZENODO_TOKEN`, isteğe bağlı `ZENODO_URL`, `ZENODO_CORE_DOI`) ayarlı ya da iş akışı bilerek sandbox'ta bırakılmış.
- [ ] `npm run ci` geçiyor ve depodaki `/release-check` prosedürü tamamlandı.
- [ ] [SECURITY.md](../SECURITY.md) bir sorunu bildirmenin gerçek bir yolunu veriyor.

**Tüzel kişilik kararı** (kurucular karar verir; kararı ve tarihi buraya yazın)
- [ ] Karar verildi: Belçika'da hemen bir VZW kurmak, sonra kurmak ya da şimdilik tüzel kişilik olmadan devam etmek. Notlardaki bilgiler: VZW için en az iki kurucu (gerçek ya da tüzel kişi), belirli faaliyetlere bağlı kâr amacı gütmeyen bir amaç, kâr dağıtımı yok, tüzük özel senetle (noter yalnızca uluslararası vzw için zorunlu), tüm kurucular imzalar ve ticaret mahkemesi kalemine teslim edilir; ardından UBO siciline kayıt gelir. Kontrol edilen sayfa maliyet ve süre vermiyor. Kaynak: VLAIO, "oprichten van een vennootschap/vzw" (2026-11-13'te kontrol edildi).
- [ ] Sonuç anlaşıldı: (e) bölümündeki bazı fon verenler yalnızca tüzel kişileri kabul eder (DOEN) ya da en az iki yıllık tüzel kişilik ister (Erasmus+ işbirliği ortaklıkları). Notlara göre NLnet, tüzel kişiliği olmayan bireyleri ve kolektifleri kabul ediyor.
- [ ] Bir Belçikalı hukukçu [GOVERNANCE.md](../GOVERNANCE.md) 5. bölümü ve topluluk yeniden lisanslama iznini inceledi; ya da duyuru bu incelemenin henüz beklediğini söylüyor (GOVERNANCE.md, o zamana kadar İngilizce metnin geçerli olduğunu belirtir).
- [ ] Depo sahibi netleşti: şimdilik kişisel bir hesapta; DECISIONS.md 39. maddedeki plan, onu bir GitHub kuruluşuna devretmek.

**İnsan eliyle yazılmış İngilizce özet**
- [ ] Projenin kısa bir İngilizce özeti var; kurucular yazdı (ya da kurucuların metninden çalışan insan bir çevirmen). Aynı özet duyuruda, ön baskı özetinde ve başvurularda kullanılabilir.
- [ ] Özet, neyin henüz incelenmediğini (çeviriler, dersler) açıkça söylüyor.

**Tarafsızlık kontrolü**
- [ ] Duyuru, yazılı onayı olmayan hiçbir kurumla, devletle ya da hareketle ortaklık, destek ya da bağlantı iddiasında bulunmuyor.

## (b) İletişim sırası

### Kurucuların kararları (13 Kasım 2026'da kaydedildi)

1. Kurucular projeyi **önce KNK'ya (Kürdistan Ulusal Kongresi) ve Kürt enstitülerine** sunmaya karar verdi.
2. Kurucular **NLnet başvurusunu en sona** bırakmaya karar verdi.

Bunlar kurucuların kararlarıdır ve verildiği gibi kaydedilmiştir.

Okuyucunun bilmesi gereken iki şey, tarafsız biçimde:

- **Araştırmanın farklı söylediği yer.** Araştırma notları farklı bir sıra öneriyor (aşağıda): birinci aşamasında NLnet'e kısa bir e-posta ve güvenlik anahtarının erkenden istenmesi var, çünkü NLnet'in bir sonraki son başvuru tarihi 3 Ocak 2027, saat 12:00 (CET). Önce Kürt kurumlarına, en son NLnet'e gitmek bu sırayı değiştirir ve 3 Ocak 2027 turuna yetişmek mümkün olmayabilir. Notlar, başvurudan önce e-postayla bir anahtar istenmesi gerektiğini söylüyor. Araştırma, daha sonraki bir turun olup olmayacağı hakkında bir şey söylemiyor.
- **KNK araştırılmadı.** Notlarda KNK hakkında doğrulanmış hiçbir bilgi yok (iletişim yolu, tutum ya da tarih yok). Araştırma notları "KNK gibi siyasi çatı örgütlerini" araştırılmayan alanlar arasında sayıyor ve burada tekrarlanan şu notu ekliyor: bu tür kuruluşlarla erken ve görünür bir ilişki, projenin "siyasetin üstünde" konumunu (Şart'ın 6. maddesi) etkileyebilir ve Avrupa ya da Orta Doğu bağlantılı fon verenler daha yakından bakabilir; böyle bir ilişkinin biçimi fon başvurularından önce bilinçli olarak tartılmalıdır. Bunun önemli olup olmadığına ve nasıl olduğuna kurucular karar verir.

### Araştırma notlarının önerdiği sıra, üç aşamada

Bu, araştırma notlarının önerdiği sıradır, yazıldığı gibi aktarılmıştır. Her kayıt için kontrol tarihi: 2026-11-13. Yalnızca notların doğruladığı bilgiler verilmiştir.

**Birinci aşama: şimdi ile Aralık 2026 arası, kendi zemininizi kurmak**

- *Belçika VZW'si.* Nedir: düşünülen ilk tüzel biçim; (a) bölümüne bakın. Yapılacak: kurmak (en az iki kurucu gerekir). Araştırma notlarına göre bu, yalnızca tüzel kişilere fon veren kaynakların (DOEN gibi) ve Erasmus+'ın ön koşuludur. Yol: yukarıdaki VLAIO sayfası.
- *NLnet Vakfı* (açık kaynak fon veren, Hollanda). **Kurucuların son önceliği.** Nedir: teknik geliştirmeyi fonlar, ilk hibeler 5.000 ile 50.000 avro, açık lisans şart. Notların önerdiği: hangi fonun uygun olduğunu soran kısa bir e-posta (Commons Fund kapalı; açık görünenler Restack, CodeSupply ve "Diğer / açık çağrı"). Yol: https://nlnet.nl/propose/ adresindeki çevrimiçi başvuru formu; güvenlik anahtarı, kullanacağınız adresten token-request@nlnet.nl adresine e-posta ile istenir. Soru göndermek için genel bir NLnet adresi notlarda doğrulanmadı. Son tarih: 3 Ocak 2027, 12:00 CET (notlar, kendi sayfalarının tarihler konusunda tutarsız olduğunu ve formun Restack ve CodeSupply için kontrol sırasında "şu anda mümkün değil" dediğini de kaydediyor). Bu fon verene ilişkin olgu: Üretken Yapay Zekâ Politikası 2.0 (20 Ekim 2026) başvuruların insanlar tarafından kendi sözleriyle yazılmasını ve fonlanan işin insanlar tarafından yapılmasını şart koşuyor.

**İkinci aşama: yayınla birlikte, yakındaki Kürt kurumları**

- *Brüksel Kürt Enstitüsü (Koerdisch Instituut).* Nedir: 1978'de kuruldu, Belçika'daki Kürt topluluğunun kültürel ve toplumsal gelişimi için çalışıyor; Flaman ve Valon kültür bakanlıkları ile Brüksel bölgesi tarafından tanındığını söylüyor; yetişkinlere kurslar (Fransızca, Felemenkçe, Kürtçe), kütüphane, çocuk yaz projeleri, çeviri hizmetleri ve yayınlar sunuyor. Araştırma notlarına göre istenebilecekler: destek mektubu, Belçika'daki Kürt topluluk ağlarına tanıştırma, gönüllü öğretmen bulmada yardım. Yol: iletişim sayfası https://www.kurdishinstitute.be/en/contact-us/ (telefon +32 2 230 34 02, Bonneelsstraat 16, 1210 Sint-Joost-ten-Node). İletişim sayfası kurumsal e-posta adresleri veriyor; notlar bunlardan birinin eski bir skynet.be adresi olduğunu ve hâlâ okunup okunmadığının kontrol edilmesi gerektiğini söylüyor. Önce iletişim sayfası ya da telefonla yazın.
- *Fondation-Institut kurde de Paris.* Nedir: Batı'nın en büyük Kürt kütüphanesine, dijital bir kütüphaneye, Kurmancî dergisine, Études kurdes ve Studia Kurdica yayınlarına ve Radio Kurd1'e sahip kamu yararına bir vakıf. Araştırma notlarına göre istenebilecekler: içerik incelemesi, bülten ve radyo üzerinden duyuru, kütüphane kaynaklarının açık lisanslı kullanımı için izin. Yol: "Write to the Kurdish Institute of Paris" seçeneği ve telefon +33 1 48 24 64 64 (https://www.institutkurde.org/en/institute/adress.php). Açılan sayfada e-posta adresi bulunmadı. Enstitü bir ortaklık yolu tanımlamıyor.
- *Vate (Zazakî yayınevi) ve Zarok TV (çocuk kanalı).* Araştırma notları içeriği kopyalamak yerine ikisinden izin ve işbirliği istemeyi öneriyor: Vate'nin standart Zazakî yazım kılavuzu ve sözlükleri "tüm hakları saklıdır"; Zarok TV içeriği için açık lisans bulunamadı. İletişim yolları: **doğrulanmadı** (notlarda yok).

**Üçüncü aşama: ilk aylar, açık eğitim ve dil toplulukları**

- *Learning Equality (Kolibri).* Nedir: çevrimdışı bir öğrenme platformu; içerik üreticileri materyali Kolibri Studio'da müfredata hizalar, yöneticiler kanalları çevrimdışı kullanım için içe aktarır. Sorulacak: derslerin bir Kolibri kanalı olarak yayımlanıp yayımlanamayacağı ve bunun projenin kendi biçimiyle ilişkisi. Yol: learningequality.org/r/contact-us (iletişim sayfası kontrol sırasında açılmadı; katkı yapılan içerik için lisans kuralları belirtilmemiş).
- *Wikitongues* (New York'ta kâr amacı gütmeyen kuruluş). Nedir: bir dil arşivi ve bir dil canlandırma programı (hibeler, eğitim, araç seti, fellow programı). Sorulacak: ortaklık ve dağıtım, arşive materyal gönderme, canlandırma programına başvuru. Yol: hello@wikitongues.org (sitesindeki kurumsal adres).
- *ELDP, Tehdit Altındaki Diller Belgeleme Programı (SOAS).* Nedir: belgeleme, hızlı ve miras materyal hibeleri; her uyruktan bireyler başvurabilir; fonlanan koleksiyonlar serbestçe erişilebilir. Sorulacak: Zazakî kayıtları gibi belgeleme işlerinin fonlanıp fonlanamayacağı. Son tarihler ve Kürtçe için uygunluk sayfada belirtilmemiş. Notlar onu bir okul platformundan çok belgelemeye uygun buluyor.
- *Mozilla Common Voice.* Araştırma notları Kürtçe kayıt katkısı yapılmasını öneriyor. Notlar yalnızca Kurmancî veri setini doğruluyor (Mart 2026 sürümü, 690 konuşmacıdan 75,7 saat doğrulanmış ses, CC0; Mozilla Data Collective üzerinden); Common Voice diller sayfası açılmadı ve Soranî ile Zazakî için güncel durum **doğrulanmadı**.
- *Scholars at Risk.* Nedir: tehdit altındaki akademisyenler için geçici pozisyonlar ayarlar ve yükseköğretime yönelik saldırıları izler. Araştırma notları ona fon kaynağı olarak değil, bir savunuculuk ve bağlantı ağı olarak yaklaşılmasını söylüyor. Yol: Contact Us sayfası ya da telefon +1 212 998 2179. 2027 Küresel Kongresi'ni tarihsiz olarak listeliyor.
- *Exeter Üniversitesi Kürt Çalışmaları Merkezi.* Nedir: 2006'da kuruldu; Kurmanji ve Sorani, kaynak olduğunda öğretiliyor. Sorulacak: tasarım ve yönetişim modeli hakkında akademik görüş. Yol: Contact sayfası https://www.exeter.ac.uk/research/centres/kurdish/contact/ (araştırma tarafından açılmadı; About sayfası e-posta vermiyor).
- *Kurdish Studies (dergi).* (c) bölümüne bakın. Yol: https://www.kurdishstudies.net/ sitesine kayıt olarak başvuru; editor@kurdishstudies.net.

### Henüz doğrulanmadı (araştırma bunları doğrulayamadı)

- KNK (Kürdistan Ulusal Kongresi) ve diğer siyasi çatı örgütleri: hiçbir şey araştırılmadı; iletişim yolu ve tutum yok.
- Stockholm Kürt Enstitüsü, NavBel ve diğer Belçika ya da Avrupa Kürt federasyonları; Vate Working Group; Zarok TV'nin güncel durumu ve iletişimi; Kürt yayınevleri ve çocuk medyası; Kürtçe NLP grupları.
- Diğer üniversite merkezleri: INALCO, Uppsala, LSE, Göttingen, Krakow, Mardin Artuklu, Bingöl, Muş Alparslan, UKH, Soran, Koya, KU Leuven, VUB/ULB, Gent. Notlar, Türkiye'deki devlet üniversitelerinin Kürtçe çalışmalar açısından siyasi-hukuki hassasiyet taşıdığını ve ayrıca kontrol edilmesi gerektiğini ekliyor.
- Genel bir NLnet soru adresi; NLnet SSS sayfası ve ödeme koşulları; 3 Ocak 2027 turunda açık çağrı dışında hangi fonların açık olacağı.
- Wikimedia, Mozilla Foundation ve Internet Society fonları; Soranî ve Zazakî için Common Voice durumu.
- Belge kurumları: 1EdTech Open Badges sertifikasyon maliyeti, Avrupa Dijital Belgeleri yayıncı kaydı, NARIC-Vlaanderen, UNESCO Yeterlilik Pasaportu, UNHCR 15by30, Kiron, University of the People.
- Açılmayan vakıflar: Porticus, Open Society, Oak, LEGO Foundation, Jacobs, Dubai Cares, Vitol, Robert Bosch Stiftung, Creative Europe, CERV; Flaman hükümeti ve yerel (Lier, Antwerpen eyaleti, Brüksel) fonlar; Epos (Flaman Erasmus+ ajansı); Digital Belgium Skills Fund.
- Kamuya açık lansman için medya (teknoloji ve açık kaynak yayınları, Kurmancî, Soranî ve Zazakî Kürt medyası, acil durumlarda eğitim bültenleri): aranmadı.

## (c) Yayın planı

1. **Önce Zenodo'da ön baskı.** Depoda Zenodo'nun okuduğu üstveri (`CITATION.cff`, `.zenodo.json`, `codemeta.json`) ve tarif edilmiş bir yöntem var ([REGISTRATION.md](REGISTRATION.md)): zenodo.org'a GitHub ile giriş, deponun açılması, bir GitHub sürümü (release) oluşturma; Zenodo onu arşivler ve bir DOI üretir (ilk sürüm ayrıca her zaman son sürüme işaret eden bir kavram DOI'si alır). Yazılım sürümü böylece kendi atıf yapılabilir DOI'sini alır; kavram DOI'sini `CITATION.cff` ve README'ye koyun. `.github/workflows/zenodo.yml` iş akışı, incelenmiş dersleri kendi DOI'leriyle zaten depoluyor ve çekirdek yazılım DOI'sine bağlıyor. Makalenin kendisi için kurucular PDF'i Zenodo'ya ayrı bir kayıt olarak yükler ve yazılım DOI'sini ilgili çalışma olarak ekler. Bu yükleme adımı Zenodo'nun bir işlevidir; deponun araçları bunu kapsamıyor ve araştırma notları bunu kontrol etmedi; güvenmeden önce zenodo.org'da doğrulayın. Taslak [PREPRINT_OUTLINE.md](PREPRINT_OUTLINE.md) içinde. Zenodo'daki ön baskı kamuya açık, atıf yapılabilir bir sürümdür; hakemli bir yayın değildir; metinde bunu söyleyin.
2. **Ardından hakemli Kurdish Studies dergisine başvuru** (https://www.kurdishstudies.net/). Notların doğruladıkları: hakemli ve disiplinlerarası; başvurular sitesine kayıt olarak yapılıyor; editör iletişimi editor@kurdishstudies.net; listelenmiş bir makale çağrısı yok. **Henüz kontrol edilmedi:** ücretler (makale işleme ücreti), uzunluk sınırları, bir yazılım ve yönetişim makalesi için kapsam uyumu, ön baskılar hakkındaki politikası ve inceleme süresi. Dergi için yazmadan önce yazar yönergelerini ve politikalarını okuyun.
3. **Yazarlar.** Yazarlar kurucular Esat Kaya ve Ahmet Argiş'tir; metni kendi sözleriyle yazarlar.
4. **Öneri: bir Kürt çalışmaları akademisyenini ortak yazar olarak davet etmek** (örneğin notların varlığını doğruladığı Exeter'dekine benzer bir Kürt çalışmaları merkezinden biri; kimseyle iletişime geçilmedi ve burada bir akademisyen adı verilmedi). Alanı bilen bir ortak yazar, makalenin o kitleye nasıl okunduğunu kontrol edebilir. Bu bir öneridir, karar değildir.

## (d) Etkinlikler

Yalnızca notların doğruladıkları.

- **FOSDEM 2027**, Brüksel, 30 ve 31 Ocak 2027, ULB Solbosch kampüsü (https://fosdem.org/2027/, 2026-11-13'te kontrol edildi). Kabul edilen geliştirici odaları (devroom) 21 Ekim 2026'da duyuruldu; bu yüzden devroom yolu kapanmış görünüyor (notlardaki bir çıkarım). FOSDEM Junior çağrısı ve kabul edilen standlar 8 Kasım 2026'da yayımlandı. Ana sayfa bir eğitim odasından ve konuşma son tarihlerinden söz etmiyor. **Kısa konuşma (lightning talk) son tarihi ve stand başvuru kuralları doğrulanmadı**; notlar Key Dates sayfasının açılmadığını söylüyor. Doğrudan kontrol edin.
- **Scholars at Risk** 2027 Küresel Kongresi'ni listeliyor; notlarda tarih verilmemiş.
- **Institut kurde de Paris** bir etkinlik takvimi (konferanslar, kolokyumlar) yayımlıyor; tarihler kontrol edilmedi.
- **Doğrulanmadı, tarih ya da son başvuru bilinmiyor:** OE Global 2027, OER27, MozFest, RightsCon 2027, LREC-COLING / SIGUL, Language Documentation and Conservation konferansı, Kürt çalışmaları konferansları, IRRODL ve Open Praxis gibi dergiler.

## (e) Fon seçenekleri

Tüm satırlar notlardan gelir, 2026-11-13'te kontrol edildi. "Uyum" notların değerlendirmesidir, başarı tahmini değildir.

| Seçenek | Nedir | Uyum | Engeller |
|---|---|---|---|
| NLnet (açık çağrı), kurucuların son önceliği | Teknik geliştirme için ilk hibeler 5.000 ile 50.000 avro; açık lisans; bireyler ve kolektifler başvurabilir | Notlar bunu tek en uygulanabilir madde olarak görüyor; projenin AGPL-3.0 ve CC BY-SA 4.0 lisansları uyuyor; AB destekli fonlar için Avrupa boyutu gerekir | Son tarih 3 Oca 2027, 12:00 CET; önce anahtar istenmeli; Commons Fund kapalı, eğitim açık bir kapsam değil; Üretken Yapay Zekâ Politikası 2.0 (20 Eki 2026) insan eliyle yazılmış başvuru ve insan eliyle yapılan fonlu iş şart koşuyor; metin İngilizce olmalı |
| Erasmus+ KA210 küçük ölçekli ortaklıklar | 30.000 ya da 60.000 avro götürü | Yalnızca bir ortakla mümkün | İki farklı ülkeden en az iki kuruluş; tüzel kişilik gerekir; son tarih 5 Mart (2027 çağrısı için yıl doğrulanmadı); Hollanda 2026 çağrısında 2,25 milyon avroluk bütçeye 7,2 milyon avroluk talep geldi; Flaman ajans sayfası açılmadı |
| Erasmus+ KA2 işbirliği ortaklıkları | Daha büyük ortaklıklar | Şimdilik zayıf | Üç ülkeden en az üç kuruluş; başvuran en az iki yıllık tüzel kişi; araştırma notları, yeni bir VZW için en erken gerçekçi yılın 2029 olduğunu çıkarıyor |
| Open Technology Fund | İnternet özgürlüğü ve ilgili programlar (UX ve erişim için Labs) | Kısmi: yalnızca internet özgürlüğü olarak çerçevelenirse; proje eğitim | Son tarihler ve uygunluk sayfada yok; ABD hükümeti fonlu, notlar bunun siyasi olarak tartılmasını söylüyor |
| Sovereign Tech Fund | Açık dijital temel teknolojiler | Zayıf | Kullanıcıya dönük uygulamalar şu an aranmıyor; proje maliyeti 50.000 avroyu aşmalı |
| Prototype Fund (Almanya) | Almanya'daki bağımsız geliştiriciler | Bir kurucu ya da ortak Almanya'da yaşamıyorsa zayıf | Almanya'da ikamet bekleniyor görünüyor; son sınıf başvuru penceresi 30 Kas 2025'te kapandı |
| Kral Baudouin Vakfı | Tematik çağrılar; eğitim bir alan | Genel bir soru gerçekçi | Kontrol sırasında projeye uyan açık çağrı yok; iletişim info@kbs-frb.be |
| Stichting DOEN | Tüzel kişilerden yıl boyu başvuru | Kısmi, kapsayıcı toplum ya da hayal gücünün gücü altında | Önce tüzel kişilik gerekir; "olağan eğitimi" ve ekipman alımını hariç tutar; yaklaşık dört ay işlem süresi; e-postayla ön kontrol önerilir |
| Bernard van Leer Vakfı | Erken çocukluk | Kısmi (3-15 yaş ve erken çocukluk) | Talep edilmemiş başvuru kabul etmiyor |
| Education Cannot Wait | Acil durumlarda eğitim için çok taraflı fon | Yalnızca bir hibe alıcısının alt ortağı olarak | Açık çağrı listelenmemiş; uygunluk tanımlanmamış |
| ELDP (SOAS) | Belgeleme, hızlı ve miras materyal hibeleri | Belgeleme için mümkün (örneğin Zazakî kayıtları) | Eğitim kapsamı doğrulanmadı; son tarihler ve Kürtçe için uygunluk belirtilmemiş |
| Wikitongues canlandırma programı | Hibeler, eğitim, araç seti, fellow | Mümkün | Okul yazılımı ve Kürtçe için uyum doğrulanmadı |

Kontrol edilmeyen fon verenler (doğrulanmadı): Wikimedia, Mozilla Foundation, Internet Society Foundation, Creative Europe, CERV, Porticus, Open Society, Oak, LEGO Foundation, Jacobs, Dubai Cares, Vitol, Robert Bosch Stiftung, Flaman ve yerel yönetim fonları.
