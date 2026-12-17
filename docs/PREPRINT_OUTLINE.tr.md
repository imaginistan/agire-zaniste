# Ön baskı taslağı (ana hatlar)

İngilizce metin: [PREPRINT_OUTLINE.md](PREPRINT_OUTLINE.md)

Çalışma başlığı: **A school without a server: a verifiable, offline-first commons for stateless languages** (Sunucusuz bir okul: devletsiz diller için doğrulanabilir, çevrimdışı öncelikli bir ortak alan)

Yazarlar: Esat Kaya ve Ahmet Argiş.

Bu yalnızca bir taslaktır. Bölümleri, her bölümde kurucuların ele alması gereken iki ila dört noktayı ve o bölümü destekleyen araştırma notlarındaki kaynakları listeler. **Makaleyi kurucuların kendileri, kendi sözleriyle yazması gerekir.** Bu taslaktan ya da araştırma notlarından makaleye metin yapıştırmayın. Başka bir kuruluşa ilişkin her iddia, kullanılmadan önce kaynağıyla karşılaştırılmalıdır. Notlar bir noktanın doğrulanamadığını söylüyorsa, makalede bunu söyleyin ya da o noktayı çıkarın.

Kaynak etiketi: N = araştırma notlarındaki bir dosya (dosya adıyla). URL'ler bu dosyalarda listelendiği gibidir; aksi belirtilmedikçe kontrol tarihi 2026-11-13.

## Özet

- Şunlar için birer paragraf: sorun, ne yapıldı, yeni olan ne, çözülmeyen ne.

## 1. Giriş: kendi dilinde okulu olmayan çocuklar

- Sorun: devletsiz ya da tehdit altındaki dilleri (önce Kurmancî, Soranî, Zazakî) öğrenen çocukların okulu yok, ya da okul kapatılabiliyor.
- Ana dille başlayan öğretimin önemli olduğu iddiası ve kanıtı.
- Akademi katmanının yanıtladığı daha geniş ihtiyaç: kurumları tanınmayan, birleştirilen, kapatılan ya da yerinden edilen öğrencilerin, öğrenmelerinin kendileriyle kalan bir kaydına ihtiyacı vardır.
- Katkının tek cümlesi ve makalenin yapısı.

Kaynaklar: GPE blogunda (2014) aktarıldığı şekliyle UNESCO'nun ilk dilde öğretim görüşü (N: gap_offline_edtech_evidence.md, "Mother-tongue-first evidence"); Türkiye'de 2013'ten itibaren açılan ve Ekim 2016'da kapatılan Kürtçe okullar (N: gap_community_school_movements.md 2. bölüm; orada anılan kaynaklar: The New Arab, Al-Monitor 2014).

## 2. İlgili çalışmalar: topluluk dil okulları ve çevrimdışı platformlar

- Topluluk dil okulu hareketleri ve tanınmanın ne kadar sürdüğü (kōhanga reo, ʻAha Pūnana Leo, Diwan, ikastolalar) ve 2016'da Türkiye'de kapatılan Kürt okulları karşı örneği.
- Çevrimdışı ve düşük bağlantılı eğitim platformları ve hangi kanıtın var olduğu (ve bunun ne kadarının uygulayıcıların kendisinden geldiği).
- Kürtçe dil teknolojisi ve açık veri ve bunların lisansları.

Kaynaklar: N: gap_community_school_movements.md (1, 2 ve 5. bölümler; Kohanga reo, Diwan, Ikastola Wikipedia sayfaları; Te Ara; ʻAha Pūnana Leo). N: gap_offline_edtech_evidence.md (Imagine Worldwide araştırma özeti üzerinden onebillion Malavi RKD'si; Education Next üzerinden Global Learning XPRIZE; War Child Can't Wait to Learn; Dünya Bankası blogu üzerinden OLPC Peru; Learning Equality üzerinden Kolibri; Wikipedia üzerinden Kiwix). N: gap_kurdish_language_tech.md ve similar_projects.md (Common Voice Kurmancî 75,7 saat, CC0, Mozilla Data Collective; KLPT, CC BY-SA 4.0; Meta MMS, ticari olmayan lisans; Kürtçe Vikipediler; Zarok TV; Vate).

## 3. Tasarım ilkeleri ve Şart (Charter)

- Hiçbir oylamanın değiştiremeyeceği ilkeler (çocuklar için ücretsiz, reklam ve veri satışı yok, çocuk verisi cihazdan çıkmaz, lisanslar yalnızca daha özgür olur, kurucular anılır, siyasetin üstünde, isimsiz öğretmenler, telif devri yok).
- Her birinin neden seçildiği ve her birinin teknik olarak neyi dışarıda bıraktığı.
- Projenin neden siyasi hareketler arasında taraf tutmadığı ve bunun bedeli.

Kaynaklar: deponun kendisi ([GOVERNANCE.md](../GOVERNANCE.md) 4. bölüm, [MANIFESTO.md](../MANIFESTO.md), [DECISIONS.md](DECISIONS.md)); [VALUES_NOTES.tr.md](VALUES_NOTES.tr.md).

## 4. Sistem: sunucusuz bir okul

- Uygulama mağazası gerektirmeden kurulan bir Progressive Web App; düz JSON dosyaları olarak dersler; çevrimdışı çalışma; ilerleme, isimler ve taslaklar yalnızca cihazın depolamasında.
- Hesap yok, analiz yok; öğretmen stüdyosu ve isteğe bağlı modeli; pull request ile yayın.
- İnternet olmadan telefonlar arası dağıtım; şeffaf duvar (bağlantıların okunabilir bir defteri).

Kaynaklar: depo ([README.md](../README.md), [ARCHITECTURE.md](ARCHITECTURE.md), [DECISIONS.md](DECISIONS.md) 37, 49, 51, 52, 58. maddeler). İhtiyacın bağlamı: okulun kullanılması hedeflenen yerlerde elektrik ve bağlantı (N: gap_offline_edtech_evidence.md, Kuzeydoğu Suriye bölümü: REACH/IMPACT Mayıs-Haziran 2026, netzpolitik.org 2026).

## 5. Kayıt defteri olmadan doğrulanabilir belgeler

- Ed25519 ile imzalanan Open Badges 3.0 belgeleri; merkezî sunucu olmadan doğrulama; yalnızca imzaya değil, yayıncıya dayanan güven (58. madde).
- İmzanın neyi kanıtladığı (kim verdi) ve neyi kanıtlamadığı (değeri ya da tanınması).
- Tanınma: Avrupa Konseyi'nin Mülteciler için Avrupa Yeterlilik Pasaportu'ndan kanıt ve Europass'ın izin gerektirmeyen öğrenmeler için verilen belgeleri "diğer belgeler" saymasını.

Kaynaklar: [ACCREDITATION.md](ACCREDITATION.md), DECISIONS.md 58. madde. N: gap_nlnet_credentials_venues.md ("Credential and recognition bodies"; 15 Mayıs 2025 tarihli W3C VC Veri Modeli 2.0 Tavsiyesi; Europass QDR akreditasyon sayfası; 1EdTech Open Badges sayfası). Araştırma notlarında ayrıca: Avrupa Konseyi EQPR anketi 2025 (336 sahip; eğitime devam edenlerin yüzde 64'ü kabule yardım ettiğini söyledi; istihdam faydası ülkeye göre değişti); EBSI pilotu (ölçülmüş sonuç yayımlanmamış); Article 26 Backpack (UC Davis 2018); Mozilla Backpack'in 2018'de kapanması (Wikipedia: Open Badges).

## 6. Yönetişim: denetlenebilen bir şart

- Değişmez Şart, topluluk lisans oylaması, çifte çoğunluk, DCO ve CLA reddi.
- Kodun denetleyebileceği kurallar ile insan gerektiren kuralların nasıl ayrıldığı.
- Güvene ve elle incelemeye dayanan şartlarla karşılaştırma.

Kaynaklar: [GOVERNANCE.md](../GOVERNANCE.md), [CONTRIBUTING.md](../CONTRIBUTING.md). N: similar_projects.md ("Open credentials and charter-style governance precedents": 1 Ekim 2022'de onaylanan Debian Sosyal Sözleşmesi 1.2; Mastodon Sunucu Sözleşmesi). N: gap_community_school_movements.md (toplulukça denetlenen içerik olarak FirstVoices; Duolingo'nun 2021'de gönüllü katkı programını kapatması).

## 7. Yeni olan ne

Dikkatli olun. Araştırmada okunan kaynaklarda **bir şartın kurallarını sürekli entegrasyonda otomatik denetleyen bir emsal bulunamadı**. Tam olarak bunu söyleyin: okunan kaynaklarda emsal bulunamadı. Hiç emsal olmadığını söylemeyin.

- Araştırmanın okudukları: Debian Sosyal Sözleşmesi sayfası bir uygulama mekanizması tanımlamıyor; Mastodon Sözleşmesi sayfası elle inceleme ve listelenen sunucuların açık olup kayıt kabul ettiğine dair periyodik bir kontrol tanımlıyor; bu, değerlerle değil erişilebilirlikle ilgili. Araştırılmadı: ihlallerin ne sıklıkla uygulandığı, Wikimedia yönetişimi, Creative Commons, Software Freedom Conservancy.
- **Bunu iddia etmeden önce deponun gerçekte ne yaptığını kontrol edin.** Bu taslak yazıldığında CI iş akışı ([`.github/workflows/ci.yml`](../.github/workflows/ci.yml)) başlık, kredi ve içerik kontrollerini, tip denetimini, lint'i, testleri ve derlemeyi çalıştırıyor; Şart'ın kurallarını denetleyen bir adım içermiyor. Şart bugün yazılı kurallar ve incelemeyle korunuyor; bu otomatik bir denetim değildir. Makale makine tarafından denetlenen Şart uyumunu iddia ediyorsa, bu denetimler var olmalı ve tam olarak anlatılmalıdır; aksi halde yalnızca var olanı anlatın.
- Diğer olası katkılar, her biri kanıtın izin verdiği güçte ifade edilmek üzere: merkezî kayıt defteri olmayan ve yayıncıya dayalı güvenle çalışan bir diploma doğrulama tasarımı; öğrenci verisinin hiç cihazdan çıkmadığı bir okul; her dil topluluğunun kendi başına barındırabileceği bir içerik biçimi.

Kaynaklar: N: similar_projects.md (şartlar bölümü, Inferences ve Gaps ile).

## 8. Sınırlar: yazılımın çözemedikleri

- Tanınma: hukuki akreditasyon ve siyasi statüyü belge biçimi değil, kurumlar ve devletler belirler.
- Kayıtlar: okul resmî kayıtların yerini alamaz; öğrencinin kendi kanıtını saklayabilir.
- Elektrik, cihazlar ve ekipman; laboratuvarlar; maaşlar ve kadro bulma.
- Dilbilimsel emeğin kendisi; uzmanlık gerektiren üniversite kitapları; öğretmenler üzerindeki baskı; engelleme.
- Anadil konuşuru incelemesine bağımlılık: çeviriler ve dersler insanlar inceleyene kadar taslaktır.
- Çocuklarla neyin değerlendirilmediği ve çevrimdışı eğitim kanıtının yalnızca yazılımdan çok yapılandırılmış, gözetimli kullanım hakkında ne söylediği.
- Tanınma yıllar alır: araştırma notları Māori, Hawaii ve Bask okullarının 5 ila 40 yıl beklediğini söylüyor.

Kaynaklar: araştırma notları; N: problems_and_solutions.md ("What a software platform could and could not do", orada kaynaklı gerçek değil, yargı olarak işaretli); N: gap_offline_edtech_evidence.md; N: gap_community_school_movements.md 5. bölüm (tanınma yolları).

## 9. Sonuç ve sonraki adımlar

- Kurucuların bundan sonra yapacakları, dürüstçe sınırlanmış (anadil konuşurlarınca inceleme, öğretmenlerle pilotlar, lisans oylaması için bir hukukçunun incelemesi).
- Okuyuculardan hangi yardımın istendiği.

## Kaynakça ve uyarılar

- Yalnızca okunan ve doğrulanan kaynaklara atıf yapın. Hiçbir kurumu ortak ya da destekçi olarak tanımlamayın.
