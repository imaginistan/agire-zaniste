# Agirê Zanistê — Proje Anayasası (Türkçe okuma metni)

> Bu metin `GOVERNANCE.md` (§4 ve §5) ile `CONTRIBUTING.md` belgelerinin Türkçe karşılığıdır. Belçikalı bir hukukçu §5'i ve topluluk lisans iznini inceleyene kadar İngilizce metin esastır.

## Hiçbir oylamanın değiştiremeyeceği çekirdek (Şart)

Bu sekiz madde projenin üzerinde durduğu zemindir. Hiçbir oylama, çoğunluk, kurucu kararı, yönetici, kurulum, bağışçı ya da gelecekte kurulacak bir dernek bunları kaldıramaz ya da zayıflatamaz. Bunları çiğneyen bir öneri oylamaya bile konmaz.

1. **Çocuklar için sonsuza kadar ücretsiz.** Öğrenmek çocuklara ve ailelere hiçbir şeye mal olmaz. Ücret, ödeme duvarı, abonelik ya da "premium" seviye yoktur, olmayacaktır.
2. **Reklam yok, veri satışı yok.** Platform reklam göstermez; kimse hakkında veri satmaz, kiralamaz, takas etmez.
3. **Çocukların verisi cihazdan çıkmaz.** Öğrenci hesabı, takip, çocuklar üzerinde analiz, sunucuda öğrenci verisi yoktur. İlerleme yalnızca çocuğun cihazında durur.
4. **Lisanslar yalnızca daha özgür olabilir.** Kod AGPL-3.0 veya sonraki sürümleri, içerik CC BY-SA 4.0 veya sonraki sürümleri altında kalır; ya da §5'teki oylamayla en az bu kadar koruyucu başka bir özgür lisansa geçer. Paylaşım zorunluluğu hiçbir zaman kaldırılamaz; proje hiçbir zaman kapalı, tescilli ya da paylaşımsız olamaz.
5. **Kurucular her zaman anılır.** Esat Kaya ve Ahmet Argiş'in kurucu olarak anılması her kopyada ve türev çalışmada korunur.
6. **Çekirdek siyaset üstü kalır.** Çekirdekte bayrak, parti sembolü ya da siyasi tutum yoktur; yalnızca her çocuğun evinin dilinde öğrenme hakkını savunur. Her kurulum kendi kararını kendisi verir.
7. **Öğretmenler isimsiz kalabilir.** Öğretmenler her zaman takma adla ya da isimsiz öğretmen kolektifi olarak yayınlayabilir; gerçek kimliklerini açıklamaya asla zorlanmazlar.
8. **Telif devri asla istenmez.** Katkıcılar telif haklarını korur. Proje hiçbir zaman CLA ya da telif devri istemez; katkılar yalnızca DCO beyanı ve topluluk lisans izniyle gelir.

## Lisans değiştirme: topluluk oylaması

Şart'ın 4. maddesi içinde topluluk, kodu ya da içeriği daha yeni veya daha iyi bir özgür lisansa taşıyabilir. Örneğin AGPL ya da CC BY-SA'nın gelecekteki bir sürümüne, ya da bugünkü lisansların öngörmediği bir zarara karşı koruyan bir lisansa. **Topluluk özgürlüğü güçlendirmek için oy verebilir, zayıflatmak için asla.**

- **Öneri:** Herkes "RFC: Lisans — …" başlıklı bir öneri açabilir: önerilen lisansın tam metni, neyi kapsadığı ve gerekçesi. Oylamadan önce en az **üç ay** tartışmaya açık kalır.
- **Kim oy verir:** İlk kabul edilen katkısının üzerinden en az **bir yıl** geçmiş ve en az **üç kabul edilmiş katkısı** olan herkes. Bir kişi, bir oy. Takma adla oy verilebilir; öğretmenler gizli öğretmen kimlikleriyle katılır. Birden fazla kimlikle oy kullanmak o oyları geçersiz kılar ve davranış kuralı ihlalidir.
- **Topluluklar:** Her seçmen katkılarının dil topluluğuna, yalnızca kod yazanlar "çekirdek topluluğuna" aittir. En az beş seçmeni olan topluluk sayılır.
- **Koruyucu kontrol:** Oylamadan önce kurucular (ya da atadıkları halefler veya kurul) önerinin Şart'a uyduğunu yazılı olarak onaylar. Bir öneriyi **yalnızca** Şart'ı çiğniyorsa reddedebilir ve gerekçesini herkese açık yazmak zorundadırlar. Şart'a uyan önerilerde veto hakları yoktur; oylamada herkes gibi tek oyları vardır.
- **Oylama:** **30 gün** açık kalır, açık kaynak bir katılım aracıyla (örneğin Decidim ya da Loomio) yapılır, sonuçlar eksiksiz yayınlanır.
- **Katılım eşiği:** Seçmenlerin en az **%30**'u katılmalıdır.
- **Çifte çoğunluk:** Öneri ancak (1) verilen oyların en az **üçte ikisi** kabul ederse **ve** (2) sayılan toplulukların **çoğunluğunda** basit çoğunlukla kabul edilirse geçer. Böylece en büyük topluluk tek başına karar veremez; küçük bir grup da herkesin istediği bir değişikliği tek başına engelleyemez.

## Katkı beyanı (DCO): telif devri yok

Katkı yapan herkes iki kısa beyanda bulunur:

1. **DCO 1.1:** "Bu katkıyı ben yaptım ya da paylaşma hakkım var; kaydın herkese açık ve kalıcı olduğunu biliyorum."
2. **Topluluk lisans izni:** "Katkım, yalnızca yukarıdaki oylamayla seçilmiş ve Şart'a uyan, en az bu kadar özgür bir lisansa geçebilir. Bu izin başka hiçbir amaçla kullanılamaz."

Yazılımcılar bunu her kayıtta `Signed-off-by:` satırıyla, öğretmenler stüdyodaki onay kutusuyla yapar. Takma ad geçerlidir.
