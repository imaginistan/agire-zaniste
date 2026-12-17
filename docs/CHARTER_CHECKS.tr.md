# Anayasa denetimleri: kod kanundur, kodun yettiği kadarıyla

Anayasa'nın (`GOVERNANCE.md` §4) hiçbir oylamayla değiştirilemeyen sekiz maddesi var. Şimdiye kadar
bunları otomatik olarak denetleyen bir şey yoktu. `npm run check:charter` bunu yapar: `npm run ci`
içinde ve CI iş akışında ayrı bir adım olarak çalışır; kod bir maddeyi, bir makinenin görebileceği
biçimde çiğnerse derlemeyi başarısız kılar.

Bu bir duman alarmıdır, hakim değil. Komut her madde için sade bir dille iki satır yazar: **checked**
(neye baktı) ve **cannot be checked by a machine** (neyi göremez). İkisini de okuyun. Yeşil sonuç
"aradığımız izlerin hiçbiri bulunmadı" demektir, "madde korunuyor" demek değil. Anayasa'yı yine
insanlar korur: bakımcılar, dil sorumluları ve bir değişiklik önerisini okuyan herkes.

Bir denetim başarısız olursa onu gevşetmeyin. Kodu düzeltin ya da bunu bir Anayasa sorusu olarak
açın. Bir denetimin yanlış olduğunu düşünüyorsanız, onu açıkta, ayrı bir değişiklik önerisiyle
değiştirin.

## Dosyalar

| Dosya | Ne işe yarar |
|---|---|
| `scripts/check-charter.ts` | komut; raporu yazar, çıkış kodunu belirler |
| `scripts/lib/charter.ts` | saf kurallar (metin girer, bulgu çıkar) |
| `scripts/lib/charter-run.ts` | depoyu okur, kuralları madde madde uygular |
| `scripts/charter-deny.json` | yasak paketler, alan adları, kod kalıpları; izin verilen lisanslar |
| `scripts/charter-allow.json` | ağa çıkabilen ya da çerezle ilgilenebilen her yer |
| `scripts/lib/__tests__/charter.test.ts` | Vitest: her kural, onu çiğneyen bir dosyada başarısız olur; gerçek depo geçer |

## Sekiz madde

### 1. Çocuklar için sonsuza dek ücretsiz
**Bakılan.** `package.json` ve kilit dosyasında ödeme, abonelik ya da uygulama içi satın alma paketi
yok (Stripe, PayPal, Paddle, Lemon Squeezy, RevenueCat, Mollie, Adyen ve listedeki diğerleri).
Hiçbir kaynak dosya bunlardan birini içe aktarmaz, bir ödeme alan adı yazmaz, tarayıcının ödeme
arayüzlerini çağırmaz. İçerik Güvenlik Politikası (CSP) bir ödeme alan adına izin vermez. Hiçbir uygulama
yolu ve hiçbir arayüz ileti anahtarı fiyat, abonelik, premium, ödeme duvarı, ödeme, faturalama,
yükseltme ya da satın alma ile ilgili değildir.
**Bakılamayan.** Düz sözlerle para isteyen bir sayfa, dışarıdaki bir mağazaya bağlantı ya da kendi
ücretini ekleyen bir kurulum. İsim listesi bir tabandır: yeni bir ödeme şirketi, biri ekleyene kadar
listede yoktur.

### 2. Reklam yok, veri satışı yok
**Bakılan.** Reklam, analiz, oturum kaydı ya da izleyici paketi yok (Google Analytics ve Tag Manager,
Facebook pikseli, Segment, Mixpanel, Amplitude, Hotjar, Sentry, PostHog, Plausible, Matomo ve
dahası). Hiçbir kaynak dosya ya da servis çalışanı bunlardan birini içe aktarmaz, bir reklam ya da
izleyici alan adı yazmaz, bir izleyici çağrısı yapmaz (`gtag`, `fbq`, `dataLayer`, `posthog`…). CSP,
üretimde kurulduğu gibi (`src/lib/security/headers.ts`), bunların hiçbirini içermez ve dışarıdan
betik yüklemeye izin vermez.
**Bakılamayan.** Kodun dışında olan bir veri satışı ya da takası: kayıtlarını okuyan bir sunucu, sunucu
tarafında izleyici ekleyen bir kurulum. Ayrıca henüz listeye girmemiş bir izleyici.

### 3. Çocukların verisi cihazdan çıkmaz
**Bakılan.**
- `src/`, `app/` ve servis çalışanında ağa ulaşabilen her yer (`fetch(`, `XMLHttpRequest`,
  `sendBeacon`, `WebSocket`, `EventSource`, `new Request`, gönderen bir `<form>`, bir HTTP kütüphanesi ya
  da tarayıcıda model yükleyici) `scripts/charter-allow.json` içinde olmalıdır. Bir kayıt dosyayı,
  çağrı sayısını, hedef türünü (bu okulun kendi dosyaları, stüdyo yolları, kimlik bilgisi imzalama yolu,
  öğretmenin kendi yapay zekâsı, Agirê TV için video sunucuları, yayıncı anahtarı sorgusu, sunucu tarafı
  yayımlama, servis çalışanı, erişim kapısı) ve tek satırlık bir gerekçeyi adlandırır. Listede olmayan
  bir çağrı yeri derlemeyi bozar; listedeki bir dosyada çağrı *sayısı* değişirse de bozar: izin verilen
  bir dosyaya saklanmış fazladan çağrı böyle yakalanır.
- İstek gövdesi gönderen ve aynı zamanda öğrenci depolamasını okuyan (`idb-keyval` ile IndexedDB,
  `src/lib/storage`, ilerleme ve ayar kancaları) bir dosya, izin listesinde gövdenin neleri içerebileceğini
  söylemelidir.
- Hiçbir yerde `document.cookie` yok. Çerez kodu yalnızca izin listesindeki dört erişim kapısı
  dosyasında; `Set-Cookie` yalnızca `app/api/unlock/route.ts` içinde yazılır.
- Diploma imza isteği (`src/credentials/sign-request.ts`) tam olarak `language`, `ageGroup` ve
  `subjectId` (adın tuzlu SHA-256 özeti) alanlarına sahiptir ve katı bir nesnedir: fazladan alanı
  reddeder. Bu bir anlık görüntüdür: değiştirmek testi bilerek bozar.

**Bakılamayan.** Bir isteğin çalışma anında gerçekte neyi taşıdığı. Tarama bir çağrının var olduğunu ve
nerede olduğunu görür; bir değişkeni izlemez. Bir gözden geçiren, izin listesi kaydını ve değişikliği
okuyup izin verilen hiçbir çağrıya öğrenci verisi girmediğinden emin olmalıdır. Bir sunucunun neyi
kaydettiğini (IP adresleri), bir tarayıcı eklentisini ya da bir çocuğun cihazını kopyalayan birini de
göremez.

İzin listesine eklemek serbesttir ve olağandır (yeni bir özellik çağrı isteyebilir), ama satır
değişikliğin parçasıdır, yani bir insan tarafından okunur.

### 4. Lisanslar yalnızca daha özgür olur
**Bakılan.** `LICENSE` AGPL sürüm 3'tür; `package.json` ve `config/project.ts` kod için
AGPL-3.0-or-later, içerik için CC-BY-SA-4.0 der. Ders, kitap ve sözlük şemaları yalnızca
CC-BY-SA-4.0 kabul eder; video şeması yalnızca özgür lisansları (CC-BY-SA-4.0, CC-BY-4.0, CC0-1.0).
Dolaylı olarak gelenler dahil her üretim bağımlılığı, AGPL altında durabilen lisansların izin
listesinden bir lisans bildirir (`scripts/charter-deny.json` içinde `agplCompatibleLicences`: MIT, ISC,
BSD, Apache-2.0, MPL-2.0, LGPL, GPL-3.0 ve birkaç tane daha). Lisans `node_modules/*/package.json`
dosyasından okunur; önce `npm ci` çalıştırın. SPDX ifadeleri anlaşılır: `(MIT OR GPL-3.0-or-later)`
geçer, `(MIT AND Proprietary)` geçmez. Başka her şey paket adıyla başarısız olur. Bu makinede kurulu
olmayan isteğe bağlı platform sürümleri atlanır ve sayısı yazılır.
**Bakılamayan.** Bir paketin gerçek lisans metninin bildirdiğiyle uyuşup uyuşmadığı, bir öğretmenin
dersinin gerçekten onun verebileceği bir şey olup olmadığı, ya da topluluk oylamasıyla sonradan
seçilecek bir lisansın (`GOVERNANCE.md` §5) en az bu kadar koruyucu olup olmadığı. Böyle bir oylama
geçerse bu liste aynı değişiklik önerisinde değiştirilir.

### 5. Kurucular her zaman anılır
**Bakılan.** `npm run check:headers` buradan çalıştırılır: `src/`, `app/`, `config/` ve `scripts/`
içindeki her dosya künye başlığıyla başlar. `config/project.ts` hâlâ Esat Kaya ve Ahmet Argiş'i
varsayılan kurucular olarak adlandırır. `LICENSE-ADDITIONAL-TERMS.md` vardır ve ikisini de anar.
**Bakılamayan.** Anmanın insanların görebileceği bir yerde gösterilip gösterilmediği ya da bir çatalda
korunup korunmadığı. Bu lisansın, sonunda da bir mahkemenin işidir.

### 6. Çekirdek siyasetin üstünde kalır
**Bakılan.** `src/`, `app/`, `config/`, `content/`, `messages/` ve `public/` metin dosyalarında bayrak
emojisi yok (ülke bayrakları, siyah, beyaz, kırmızı ya da üçgen bayraklar).
**Bakılamayan.** Hemen her şey. Bir resmin, sözcüğün, dersin ya da listenin siyasi olup olmadığı,
anlam ve bağlam üzerine bir yargıdır. **Parti, kuruluş, hareket ya da düşünür adı listesi yoktur**, bilerek:
böyle bir liste uydurmak başlı başına siyasi bir tutum almak olurdu, üstelik bir isim listesi kolayca
atlatılır. Bu madde gözden geçirenler ve dil sorumlularınca taşınır. Makine yalnızca düz bir simge olan
tek şeyi yakalar.

### 7. Öğretmenler adsız kalabilir
**Bakılan.** Katkıda bulunan şeması yalnızca `name` ister (takma ad olabilen bir görünen ad); e-posta,
yasal ad, telefon, adres ya da hesap alanı yoktur. Katkı gösterimi seçenekleri hâlâ `pseudonym` ve
`collective` içerir, hem şemada hem yayımlama formunda (`src/components/studio/publish-section.tsx`).
Yayımlama yolu e-posta ya da yasal ad istemez.
**Bakılamayan.** Öğretmenin kendi sözlerinin ya da kaydının onu ele verip vermediği, bir sunucunun
neyi kaydettiği ya da değişiklik önerisini barındıran platformun hesap isteyip istemediği. Güvende
kalması gereken bir öğretmen stüdyodaki gizlilik notlarını okumalıdır.

### 8. Telif devri asla yok
**Bakılan.** Hiçbir dosyanın adı `CLA*` değildir. Hiçbir iş akışı ya da kod bir katkıcı lisans
sözleşmesinden ya da bir CLA hizmetinden söz etmez (sözü veren belgeler bu sözcükleri yazabilir). DCO
iş akışı (`.github/workflows/dco.yml`) vardır ve her işlemede `Signed-off-by` satırını arar;
`DCO.txt` vardır.
**Bakılamayan.** Bir bakımcının bir katkıcıdan e-postayla ya da sohbette ne istediği, ya da gelecekteki
bir kuruluşun bu deponun dışında koyacağı koşullar.

## Çalıştırma

```
npm run check:charter      # rapor; herhangi bir başarısızlıkta çıkış kodu 1
npm run test               # kuralların kendi testlerini de içerir (scripts/lib/__tests__/charter.test.ts)
```

## Bunun vermediği şey

Projeyi kendi başına güvenilir yapmaz. Ucuz ihanetleri gürültülü yapar: bir güncellemeyle sızan
izleyici, aceleyle eklenmiş bir fetch, bir bağımlılıkta değişen lisans. Gerisi Anayasa'nın hep
söylediği şeydir: onu zayıflatamayacak olan, açıkta çalışan insanlar.
