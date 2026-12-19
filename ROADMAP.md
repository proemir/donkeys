# donkeys: yol haritası

Web tabanlı, sıra tabanlı, Worms/Wildones tarzı 2D oyun. Bu dosya sıradaki işleri ve verilmesi gereken kararları listeler. Teknoloji seçimleri her adımda birlikte yapılır, aşağıdaki seçenekler öneridir, karar değildir.

## Şu an (çalışıyor)

- Canvas + React + Vite + TypeScript istemcisi, Socket.IO sunucusu, ortak `packages/shared` oyun mantığı.
- Tek başına (tarayıcıda bota karşı) ve çevrimiçi mod. Aynı `World` sınıfı ikisinde de çalışır.
- Sıra tabanlı oyun, yıkılabilir arazi, can, çarpışma, patlama savurması.
- Skiller: 1 silah, 2 uzak zıplama, 3 kazma, 4 kamehameha, 5 parçalanan mermi.

Yerelde çalıştırma: `npm run dev` (istemci, 5173) ve `npm run dev:server` (sunucu, 3001).

## 1. Deploy: başka yerlerden oynanabilsin (ilk adım)

Hedef: arkadaşlar bir linke tıklayıp oynayabilsin.

Parçalar:

- **İstemci** statik dosyadır (`npm run build` → `apps/web/dist`). Herhangi bir statik barındırmada çalışır.
- **Sunucu** kalıcı bir WebSocket bağlantısı ve sürekli çalışan 60 Hz oyun döngüsü ister. Sunucusuz (serverless) platformlar uygun değildir, uzun ömürlü bir süreç gerekir.
- Sunucuda tek bir oda/dünya var, durum bellekte tutulur. Veritabanı gerekmez.

Yapılacaklar:

- [ ] Barındırma seçimi (karar bekliyor). Sunucu için adaylar: Fly.io, Railway, Render, küçük bir VPS. İstemci için adaylar: GitHub Pages, Cloudflare Pages, Vercel, ya da sunucuyla aynı yerde. Maliyet ve "kullanılmayınca uyusun" davranışı karar kriteri.
- [ ] Sunucu portu ve CORS'u ortam değişkenlerinden okusun (şu an `PORT` ve `CORS_ORIGIN` var, doğru değerlerle denenmeli).
- [ ] İstemcide sunucu adresi varsayılanı derleme zamanında ayarlanabilsin (`VITE_SERVER_URL`), menüdeki adres kutusu hâlâ elle değiştirebilsin.
- [ ] HTTPS sayfa için `wss://` gerekir: sunucu TLS'li adreste olmalı (karma içerik engeli).
- [ ] Sunucu için Dockerfile ya da platformun derleme komutu (`tsx` ile doğrudan çalışıyor, ayrı derleme yok).
- [ ] Sağlık kontrolü zaten var (`/health`), platform ayarına bağla.
- [ ] Deploy'u otomatikleştir (main'e push'ta CI): `npm run build`, `npm run lint`, `npm run typecheck`.
- [ ] Gerçek cihazda iki ayrı bağlantıdan oyna ve notları buraya yaz.

Bitti sayılması için: herkese açık bir linkten iki kişi aynı maçta oynayabiliyor.

## 2. Çevrimiçi oyun kalitesi

Şu an istemci sunucudan gelen durumu olduğu gibi çiziyor. Ağ gecikmesi olan kişide hareket sıçrar.

- [ ] İstemci tarafı tahmin ve diğer oyuncular için yumuşatma (interpolasyon).
- [ ] Durum mesajlarını seyrelt / küçült (şu an her tick tam durum gidiyor).
- [ ] Bağlantı kopunca yeniden bağlanma, aynı ismi geri alma.
- [ ] Çok oyunculu (2'den fazla) dengeyi dene: sıra sırası, bekleme süreleri.
- [ ] Hile önlemi: sunucu zaten girdileri doğruluyor, atış hız sınırı ve mesaj hız sınırı ekle.

## 3. Odalar ve oyuncu deneyimi

Şu an tek bir oda var, herkes aynı maça düşer.

- [ ] Oda oluştur / koda göre katıl.
- [ ] Oyuncu listesi, skor tablosu, kaç round kazandığı.
- [ ] Bot zorluğu ayarı (şu an hareketsiz hedefe ~%94 isabet, çok sert).
- [ ] Oyuncuya özel renk / karakter görünümü.

## 4. Oyun dengesi ve eksikler

- [ ] Kendi mermine bağışıklık seçeneği (şimdi kendi mermin seni vurabilir).
- [ ] Savrulma ve kamehameha dengesi: ekran altına düşürerek öldürme çok kolay olabilir, oynayarak ayarla.
- [ ] Dar kuyularda karakter sıkışması (kazma sonrası) için çıkış çözümü.
- [ ] Kamehamehayı ekran dışına atınca hak harcanmasın (kazmadaki gibi kontrol).
- [ ] Skill sayısı arttıkça kontrolleri sadeleştir (şimdi 1-5 tuşları + fare).
- [ ] Ses efektleri ve basit müzik.
- [ ] Mobil / dokunmatik kontrol (ileride Android ihtimali var).

## 4b. Harita editörü (map creator) ve veritabanı

Oyuncular kendi haritalarını çizip kaydedebilsin, maçlarda rastgele harita yerine seçilebilsin. Haritalar bir veritabanında tutulur. (Şu an harita her roundda `seed` ile rastgele üretiliyor, kayıt yok.)

Fikir ve sorular:

- [ ] Editör sayfası: arazi şeklini fırçayla çizme/silme (piksel maskesi 1280×720), başlangıç noktaları, önizleme ve "dene" butonu.
- [ ] Harita formatı: seed yerine kayıtlı maske (sıkıştırılmış bit dizisi ya da yüksekliklerden oluşan dizi + oyulmuş bölgeler). Sunucu ve istemci aynı haritayı aynı şekilde kurmalı (şimdi `MapInfo{seed, craters}`; kayıtlı harita için başlangıç şekli tanımı gerekir).
- [ ] Veritabanı seçimi (karar bekliyor): SQLite / Postgres / bir barındırılan servis (Supabase, Turso vb.). Hesaplar yoksa harita sahipliği nasıl olacak (isimsiz paylaşım, link ile)?
- [ ] Sunucuya API: harita kaydet, listele, getir. Boyut ve içerik doğrulaması (sunucu kötü niyetli girdiye dayanıklı olmalı).
- [ ] Maç kurarken harita seçimi (rastgele ya da kayıtlı), oda sistemiyle birlikte (bölüm 3).
- [ ] Haritaya ad, kullanım sayısı, beğeni; başlangıç için sadece liste.

Bu madde deploy ve oda sisteminden sonra gelir: veritabanı ve API barındırma kararına bağlı.

## 5. Altyapı ve kalite

- [ ] Test altyapısı: şu an testler geçici betikler. Ortak oyun mantığı için kalıcı birim testleri (`packages/shared`).
- [ ] Çalışan CI (lint + typecheck + test + build).
- [ ] İstemci için typecheck/lint betiklerini kökte topla (`npm run typecheck` şu an sadece sunucuyu kontrol ediyor).
- [ ] README: nasıl çalıştırılır, nasıl deploy edilir, mimari özeti.

## Kararlar (açık)

| Konu | Seçenekler | Durum |
|---|---|---|
| Sunucu barındırma | Fly.io / Railway / Render / VPS | bekliyor |
| İstemci barındırma | GitHub Pages / Cloudflare Pages / Vercel / sunucuyla aynı | bekliyor |
| Alan adı | ücretsiz alt alan adı / satın alınan alan adı | bekliyor |
| Oda sistemi | tek oda / kodlu odalar | sonraki adım |
| Harita veritabanı | SQLite / Postgres / barındırılan servis | bekliyor |
| Harita sahipliği | hesapsız (link) / hesaplı | bekliyor |

## Bilinen sınırlar

- Sunucu bellekte çalışır, yeniden başlayınca maç sıfırlanır.
- Tarayıcı görselleri otomatik test edilmedi, kullanıcı el ile deniyor.
- Tek sunucu süreci tek dünyayı simüle eder, ölçeklenme hedeflenmedi.
