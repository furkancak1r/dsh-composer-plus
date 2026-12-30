# Tether

DeepSeek Harness için resmi olmayan uzaktan kumanda; DeepSeek ile bağlantısı yoktur.

Tether, [dsh-composer-plus](../README.md) eklentisinin bir parçasıdır. Mac tarafı ayrı bir eklenti değildir: dsh-composer-plus kuruluyken **Ayarlar → Composer Plus → Mobile connect (iPhone)** anahtarını açın. Anahtar varsayılan olarak kapalıdır, çünkü bu Mac'te bir ağ portu açar.

Mac'te çalışan DeepSeek Harness'ı (DSH) aynı yerel ağdaki ya da Tailscale ile bağlı iPhone'dan kontrol etmek için native SwiftUI iOS uygulaması (iOS 18+) ve küçük bir Mac gateway'i. Yeni bağımlılık yok: gateway yalnızca Node stdlib, iOS yalnızca Apple framework'leri.

## Mimari

```
iPhone (SwiftUI)  ──HTTPS/WSS, sertifika pin'li, Bearer token──▶  gateway/server.mjs (Mac, :19390, yalnızca LAN alt ağı ve tailnet)
                                                                   │  loopback HTTP + DSH'nin kendi auth URL'si
                                                                   ▼
                                                   DSH host (127.0.0.1)  ◀── dsh-composer-plus Host yarısı (index.js) gateway'i çalıştırır
Mac tarayıcısı ──▶ http://127.0.0.1:19391/  (admin: QR, eşleme onayı, cihaz iptali)
```

- **dsh-composer-plus (`../index.js`)**: Mobile connect açıkken gateway'i DSH'nin kendi sürecinde çalıştırır. DSH'nin kimlik doğrulamalı loopback URL'sini gateway'e bellekten verir (diske token yazılmaz). Anahtar kapanınca, eklenti kaldırılınca veya DSH kapanınca gateway durur.
- **server.mjs**: telefonlara tek kapı. `POST /pair`, `GET /me`, `POST /api/<method>` (allowlist), WSS `/api/remote.mux` (allowlist'li stream'ler) ve DSH `$events` akışını (onay / soru istekleri) telefonlara dağıtır. Bonjour `_dshmobile._tcp` (TXT `fp=`).
- **ios/**: Oturumlar, Damon ve Ayarlar sekmeleri (sohbet, Oturumlar yığınında açılır); QR / yapıştır / Bonjour ile eşleme; otomatik yeniden bağlanma; sınırsız sayıda Mac.

## Composer Plus özellikleri

Composer Plus'ın her özelliğinin Tether'deki yeri [FEATURES.md](FEATURES.md) dosyasındadır. Eklentiye yeni bir özellik eklenince bu tabloya da satır eklenmelidir; yoksa `npm test` hata verir (`test/tether-parity.test.mjs`).

Son eklenenler:

- **Damon kartlarında görüntüler** (2026-11-27; her asistan satırı ve 50 MB 2026-12-07): bir yanıttaki Markdown görüntüsü resim olarak görünür. Telefon Mac'ten dosya yolu istemez: sohbeti, yanıtı ve görüntünün sırasını söyler. Mac yanıtı kendisi okur ve yalnız sohbet klasörünün içindeki png, jpg, jpeg, webp ya da gif dosyasını verir (Gizli ya da gizli klasör, `.env` ve anahtar dosyaları, SVG ve 50 MB'tan büyük dosya yok). Mac görüntüyü vermezse ya da görüntü yüklenirken alternatif metni gösterir. Resme dokununca tam ekran açılır. Mac'in Composer Plus sürümünde `reply-image` rotası yoksa yalnız alternatif metin görünür.
- **Damon yanıt kartları: okundu, Öncekileri yükle ve Sohbeti göster** (2026-11-26; sohbet geçişi 2026-12-07): Damon sohbetinde yeni bir kart **Yeni** etiketi ve solda mavi bir çizgiyle görünür; en yeni okunmamış kartın gölgesi vardır. Varsayılan kart modunda sohbet kartların arkasında kalır: kendi gönderdiğiniz mesajlar ve tur satırları görünmez (Mac'teki varsayılan). Üst çubuktaki **…** menüsündeki **Sohbeti göster** sohbetin tamamını geri getirir; seçim iPhone'da saklanır. Bölünmüş bir yanıtın her konu kartı ayrı okunur. Karta ya da düğmelerinden birine dokununca kart okundu sayılır. Sohbetin üstündeki satır okunmamış kart sayısını ve **Tümünü okundu say** düğmesini gösterir. Sohbeti ilk açtığınızda eski yanıtlar okundu sayılır. Telefon kendi okundu işaretlerini her Mac için ayrı tutar; Mac'te okuduğunuz kart telefonda yeni kalır. Sohbet önce en yeni 8 yanıtın kartlarını ve her okunmamış kartı gösterir. **Öncekileri yükle** her dokunuşta 8 eski yanıt ekler, yüklü geçmiş bitince DSH'den sonraki sayfayı yükler. Ekrandaki bir tur bütün görünür, bu yüzden bir sayfada 8'den fazla yanıt olabilir. Seçenek düğmeleri görünürken yanıttaki numaralı liste gizlenir; eski bir kartta seçenekler düz liste olarak kalır. Bu değişikliği görmek için iPhone'a yeni derleme kurulmalıdır.
- **Durum paneli (Damon)**: Damon sohbetinde başlık menüsü → **Durum**, Mac'te sohbetin sağında duran **Durum** panelini açar. Sohbet ekranında kart yoktur: mesajlar ve mesaj alanı bütün ekranı kullanır, onay bloğunun **Onayla** düğmesi her sohbette olduğu gibi yanıtın altındadır. Mac'teki kartlar (Onay, Sorun, Senden, Sürüyor, Bugün bitti) telefonda yoktur. Yapılacaklar iki grupta görünür: önce sizin yapacaklarınız, sonra Damon'ın yapacakları. Sizden bekleyen bir maddede bekleme süresi ve nedeni yazar; 24 saatten uzun bekleyen madde **Gecikti** olarak işaretlenir. **Görevler** bölümünde çalışan ve bekleyen görevler, altında **Geçmiş** grubunda bugün biten görevler vardır. AIProxy kesintisinden sonra devam eden görevlerde "Kesintiden sonra devam etti" satırı çıkar. Bugünün özeti yalnız Mac'in de gösterdiği özetse görünür: **Özet getir** ile, sohbette sizin isteğinizle ya da sabah özetiyle yazılan özet (arka plan haberi turunda yazılan özet görünmez). Son 24 saatte değişen projeler de görünür; projeye dokununca sohbetleri, maddeleri ve git dalı açılır. Görev ya da sohbete dokununca o sohbet açılır. Panel Mac'teki web panelinin verisini okur (aynı kural ve tek test tablosu: `test/fixtures/status-panel.json`). Panel yalnız gösterir: madde eklemek, kaldırmak ya da özet istemek için Damon'a sohbette yazın.
- **Türkçe arayüz**: Tether'in bütün metinleri tek tabloda durur (`ios/Resources/Localizable.xcstrings`, her anahtar için İngilizce ve Türkçe). Dil, Mac'teki Composer Plus dilini izler (gateway'in `/me` yanıtındaki `lang`): Türkçeyse Türkçe, başka bir dilse İngilizce. Eski bir Mac dil bildirmezse telefonun dili kullanılır. Composer Plus web arayüzündeki özelliklerde aynı Türkçe sözcükler kullanılır.
- **Onayla düğmesi**: asistan (ya da başka bir sohbet) onay cümlesini `onay` kod bloğunda yazınca, Mac'teki gibi bloğun altında ince mavi çerçeveli bir kart çıkar: cümlenin tamamı düz gri yazıyla, altında tek satırlık **Onayla** düğmesi (Mac'in Composer Plus dili İngilizceyse **Approve**). Kurallar Mac'le aynıdır (tek tablo: `test/fixtures/approval-blocks.json`): yalnız en yeni blok, en çok 500 karakter, Auto review'un durdurma listesinden bloğun hiçbir yerinde sözcük yok (örneğin "Stop butonu" ya da "iptal ekranı" da düğme almaz), "canlı değil" gibi ifadeler çıkarıldıktan sonra deploy, canlı ya da yayın geçen blokta deploy kapısının bekletme sözcüğü yok (örneğin "bekleyin"), "CANLI DEPLOY" bloğunda yalnız katı satır. Mac'te düğmesiz kalan blok telefonda da kod bloğu olarak kalır. Dokununca cümlenin tamamı bir kez sorulur; onaylarsanız cümle aynen sizin mesajınız olarak gider. Düğme yalnız sohbet boştayken ve yazı alanı boşken görünür; sizin yeni mesajınız düğmeyi kaldırır.
- **Damon**: ikinci sekmenin, başlığın ve ayar bölümünün adı Mac'teki gibi Damon'dır. Damon sohbetinde boş yazı alanı "Damon’a sorun" der, yazı alanının altındaki satır da klasör adı (Assistant) yerine Damon yazar.
- **Damon sekmesi**: Damon, eski **Agents** sekmesinin yerindedir (ikinci sekme). Tether her açılışta ve her eşleşmeden sonra bu sekmeyle açılır. Sekme Mac'teki tek asistan sohbetini açar; Mac'te sohbet yoksa Mac onu oluşturur. Damon sohbetinde **Geri** düğmesi yoktur. **Ana menü** için sol kenardan sağa kaydırın (eski ☰ düğmesi kaldırıldı); Oturumlar listesinden diğer sohbetlere ve Ayarlar'a ulaşırsınız. Yanındaki Mac düğmesi Mac'ler arasında geçer ve Damon'da kalır: tam iki Mac eşliyse (ör. Ev ve İş) bir dokunuş öteki Mac'in Damon sohbetini açar, düğmede iki Mac'in adı yazar. Daha çok Mac varsa dokunuş Mac listesini açar. Öteki Mac bağlanırken bir bekleme göstergesi görünür. Mac bağlı değilse Damon sekmesi **Bağlı değil** ekranını ve **Yeniden dene** düğmesini gösterir; Mac bağlanınca Damon sohbeti kendiliğinden açılır. Asistan sizi bekliyorsa ya da yeni bir yanıt varsa sekmede bir işaret görünür. Mac'te Asistan kapalıysa orta sekme **Hızlı sohbet** olur: mesaj alanı ve **Yeni sohbet başlat**; Mac'in varsayılan çalışma alanında sohbet açar. **Agents** sekmesi kaldırıldı. Model, izin, ajan ön ayarı, plan ve **İstemi iyileştir** tek bir model çipindedir; çip **Model ve araçlar** sayfasını açar. Hedef ve diğer sohbet işlemleri üst çubuktaki **…** menüsündedir. Alt ajan listesi, alt ajana mesaj ve alt ajanı durdurma telefonda artık yoktur; bunları Mac'te yapın. Bu değişikliği görmek için iPhone'a yeni derleme kurulmalıdır.
- **Next waiting chat**: başka bir sohbet sizi beklerken Oturumlar'ın sağ üstünde bir nokta ve bir sayı görünür. Sayı, bekleyen sohbetlerin sayısıdır. Nokta sıradaki sohbetin rengindedir: soru, onay ya da plan bekliyorsa turuncu, bitmiş ama açılmamışsa yeşil. Dokununca o sohbet açılır. Turuncu sohbetler önce gelir. Her grupta en uzun bekleyen önce gelir. Aynı öğe sohbet başlığı menüsünde de vardır.
- **Seçenek düğmeleri**: boşta olan bir sohbetin son cevabı bir seçenek listesiyle bitiyorsa ("Options" başlığı altında 1'den başlayan bir liste), cevabın altında her seçenek için bir düğme çıkar. "(recommended)" yazan seçenek işaretlidir. Dokununca "Option N: …" sizin mesajınız olarak gider. Düğmeler yalnız yazı alanı boşken görünür. Geri alınan bir cevapta ve kopya sohbetin (fork) ana sohbetten gelen cevabında düğme çıkmaz.
- **Mark all as read**: Oturumlar'da proje başlığının yanındaki **…** düğmesine dokunun. Projenin bütün yeşil noktaları telefonda ve Mac'in okunmamış listesinde gider. Aynı menüde **Copy path** da vardır.
- **Copy message link**: bir mesajı basılı tutun. Bağlantı sohbeti ve mesajı gösterir. Mesajınızdaki bağlantının altında **Open message** düğmesi çıkar. Dokununca o sohbet açılır ve mesaj 2 sn işaretlenir.
- **Kuyruktaki mesajı düzenleme**: kuyruk satırının menüsü → **Edit**. Metni değiştirin, görselleri ve dosyaları kaldırın ya da **Add photo or file** ile yenilerini ekleyin. Mesaj kuyruktaki yerini korur. Görsel ya da dosya içeren bir mesaj için Mac'teki Composer Plus'ın güncel olması gerekir.
- **Redo**: geri almadan sonra yazı alanının üstünde **Redo** çıkar. Geri alınan tur yeni bir sohbette geri gelir; istenirse dosyalar da geri gelir. Eski sohbet olduğu gibi kalır.
- **Changes → Mode → This chat** ve **Hide whitespace**: sohbetin dosya araçlarının yazdığı dosyalar ve yalnız boşluk değişikliklerini gizleme. **Mode** menüsünde beş görünüm vardır. **Hide whitespace** satırının yazısına dokunmak da anahtarı değiştirir.

## Mac'i beklerken

Tether, Mac'ten yanıt beklediği her an bunu gösterir. Bekleme hata gibi ya da donmuş bir ekran gibi görünmez.

- **Açılış**: Mac'e bağlanırken **Connecting to your Mac…** ve dönen halka görünür. **Can't reach your Mac** ve **Retry** yalnız bağlantı gerçekten kurulamazsa çıkar (yaklaşık 10 sn sonra).
- **Arka plandan dönüş**: çalışan bir bağlantı koptuysa Tether sessizce yeniden bağlanır ve **Connecting…** gösterir. Çevrimdışı ekranı çıkmaz.
- **Mesaj gönderme**: mesaj hemen sohbette, soluk renkte ve altında **Sending…** ile görünür. Mac'teki kopyası gelince normal mesaja döner. Gönderme başarısız olursa mesaj kalkar ve yazı alanına geri gelir.
- **Sohbet açma**: sohbetin mesajları gelene kadar **Loading the chat…** görünür.
- **Diğer işlemler** (yeni sohbet, sabitleme, arşivleme, ad değiştirme, silme, hedef, kuyruk, durdurma, model ya da izin seçimi, onaylar ve sorular): yanıt 0,4 sn'den uzun sürerse ekranın üstünde **Waiting for your Mac…** görünür. Ekran bu sırada kullanılabilir kalır.
- Başka bir Wi‑Fi'dan bağlanırken her istek önce Mac'in ev adresini deniyor ve 5 sn bekliyordu. Artık son yanıt veren adres (örneğin Tailscale) önce denenir.

## Mesaja fotoğraf ekleme

Yazı alanının solundaki **+** düğmesine dokunun:

- **Camera**: yeni bir fotoğraf çeker (iPhone'da kamera varsa görünür).
- **Photos**: fotoğraf arşivinden en çok 4 görsel seçer.
- **Paste image**: panodaki görseli ekler (panoda görsel varsa görünür).
- **Files**: başka türde bir dosya ekler.

Görseller gönderilmeden önce yazı alanının üstünde küçük resim olarak görünür. Küçük resme dokunmak onu büyütür, ✕ onu kaldırır. Tether görseli en uzun kenarı 1600 piksel olan bir JPEG'e küçültür ve mesajla birlikte Mac'teki sohbete gönderir. Model görseli mesajın eki olarak görür.

## Sohbet ekranı: düşünme ve araç adımları

Sohbet, DSH masaüstündeki gibi kısa görünür. Ayrıntılar akordiyon gibi kapalıdır; dokununca açılır.

- Düşünme ve araç çağrıları tek satıra toplanır. Satırda işin türü yazar, örneğin "Read files and searched code". En çok yapılan üç tür yazılır.
- Çalışan adım ne yaptığını gösterir, örneğin "Running commands · npm test". Yanında dönen halka vardır.
- Biten tur "Completed in 1m 5s" satırına katlanır. Altında yalnız son cevap görünür. Satıra dokununca turun bütün adımları açılır.
- Hata veren ya da durdurulan tur ("Failed", "Stopped") katlanmaz.
- Bir sohbeti açınca bütün biten turlar kapalı başlar.
- Açık bir adım grubunun başlığı, grup ekrandayken ekranın üstünde kalır. Uzun bir düşünme metninin ortasındayken başlığa dokunun: grup kapanır ve başlık ekranda kalır.
- Sohbet son mesajı izler: gönderdiğiniz mesaj, gelen yanıt ve klavye açılınca son mesaj yazma alanının hemen üstünde görünür. Yukarı kaydırınca izleme durur ve okuduğunuz yer kaymaz. ↓ düğmesi ya da sona kadar kaydırmak izlemeyi yeniden başlatır.

## Oturum listesindeki işaretler

İşaretler DSH masaüstündeki kenar çubuğuyla aynıdır:

- Gri, dönen halka: sohbet çalışıyor. Sohbetin bir alt ajanı çalışırken de halka görünür.
- Yeşil nokta: sohbet bitti ve siz henüz açmadınız. Sohbeti Mac'te ya da iPhone'da açınca nokta gider. Liste yenilenmeden de güncellenir.
- Turuncu el: sohbet sizden onay ya da yanıt bekliyor.

Sistemde "azaltılmış hareket" açıksa halka dönmez.

## Kurulum

1. DSH'ye dsh-composer-plus eklentisini kur: Ayarlar → Eklentiler → **Eklenti ekle** → `dsh-composer-plus`.
2. **Ayarlar → Composer Plus → Mobile connect (iPhone)** anahtarını aç. Gateway hemen başlar ve DSH yeniden açıldığında da başlar. `openssl` ilk açılışta self-signed sertifika üretir. Veriler `$DSH_HOME/storages/dsh-composer-plus/mobile/` klasöründedir (cihazlar, sertifika, QR). Ortam değişkenleri: `DSH_MOBILE_IFACE` (varsayılan `en0`), `DSH_MOBILE_PORT` (19390), `DSH_MOBILE_ADMIN_PORT` (19391), `DSH_MOBILE_DIR`.
3. DSH'de sol alttaki **Mobile connect** düğmesine bas ya da Mac'te `http://127.0.0.1:19391/` adresini aç. QR, cihazlar ve Tailscale durumu görünür.
4. iOS: `ios/DSHMobile.xcodeproj` aç, gerçek cihaz için Signing Team seç, çalıştır. Xcode'da Apple hesabı yoksa uygulama, Mac'teki kayıtlı geliştirici sertifikasıyla elle imzalanır ve `xcrun devicectl device install app` ile kurulur. Adımlar [AGENTS.md](AGENTS.md) dosyasının "Signing for the iPhone" bölümündedir.
5. QR kodunu iPhone **Kamera** uygulamasıyla okut ve **Tether'de Aç**'a dokun, ya da Tether'de **Scan code**'a dokun. Telefonda **Connect**'e, Mac'te **Approve**'a bas. Kamera yalnız Tether kuruluysa çalışır: QR bir `tether://pair?…` bağlantısıdır. Bağlantı tek başına eşleştirmez: Tether önce sorar.
6. Proje dosyası `ios/project.yml`'den üretilir: değişiklikten sonra `cd ios && xcodegen generate`.

Eski `dsh-mobile-bridge` eklentisini kullandıysan, `cordis.patch.yml` içindeki kaydını sil. Eski `~/.dsh-mobile` klasörü artık okunmaz: telefonu yeni QR koduyla bir kez daha eşleştir.

## Eşleşme adımları

- Telefon: kod okundu → Mac'e bağlanılıyor → "Mac'te Approve'a basın" (geri sayım, **Cancel**) → bağlandı (titreşim) ya da nedenini söyleyen hata ve **Try again**.
- Mac sayfası: bekleyen istek QR'ın yerine geçer (iPhone adı, IP, kalan süre, **Approve** / **Deny**). İstek biterse sayfa nedenini 60 sn gösterir: bağlandı, reddedildi, iPhone vazgeçti, süre doldu. Biten isteğe **Approve** → 409 ve açık bir cümle.
- Eşleşme isteği kendi sabitlenmiş URLSession'ını kullanır. Eskiden başka bir (ya da eski sertifikalı) Mac'in yeniden bağlanma döngüsü ortak oturumu yeniliyor ve bekleyen isteği iptal ediyordu: Mac'teki Approve kartı kayboluyordu.
- Aynı adres ve aynı Mac adıyla (ya da adsız eski kayıtla) yeni bir sertifika eşleşince eski kayıt silinir; kullanıcının verdiği ad yenisine geçer.

## Birden fazla Mac

Telefon istediğiniz kadar Mac'e eşleşebilir. Sınır yoktur.

1. Her Mac'te dsh-composer-plus kurulu olsun ve **Mobile connect** açık olsun.
2. Tether'de sol üstteki Mac adına dokunun, **Add a Mac…** seçin. O Mac'in QR kodunu tarayın, **Connect**'e dokunun ve Mac'te **Approve**'a basın.
3. Sol üstteki Mac adından Mac'ler arasında geçin. Tam iki Mac eşliyse Mac adına bir dokunuş öteki Mac'e geçer (menü açılmaz, ok yerine ⇄ simgesi görünür); **Add a Mac…** o zaman Ayarlar → **Macs** bölümündedir. Ayarlar → **Macs** bölümünde bir Mac'i yeniden adlandırabilir (yalnız bu iPhone'da) ya da eşleşmesini kaldırabilirsiniz.

### Mac'e kendi adınızı verin (takma ad)

Uygulama her yerde (sol üstteki Mac adı, Ayarlar, eşleşme ekranı) Mac'in bilgisayar adı yerine sizin verdiğiniz adı gösterir.

1. Eşleşme bitince Tether **Name this Mac** kutusunu açar. Kutuda Mac'in kendi adı yazılıdır. İstediğiniz adı yazıp **Save**'e dokunun. Adı değiştirmek istemiyorsanız **Cancel**'a dokunun.
2. Adı sonra değiştirmek için sol üstteki Mac adını basılı tutun, ya da Ayarlar → **Macs** → satırdaki kaleme dokunun. Mac adına kısa dokunmak, Mac'ler arasında geçiş menüsünü açar (tam iki Mac varsa doğrudan öteki Mac'e geçer).
3. Kutuyu boş bırakıp kaydederseniz Mac'in kendi adı geri gelir.

- Ad yalnız bu iPhone'da saklanır. Mac'e ve başka telefonlara gitmez.
- Ayarlar'da sizin adınızın altında Mac'in kendi adı ve adresi görünür.
- Mac yeni sertifika yaparsa ve yeniden eşleşirseniz sizin adınız korunur. Eşleşme ekranı da bu adı gösterir.

- Her Mac kendi sertifika parmak izini, token'ını ve adreslerini (LAN, Tailscale) ayrı saklar. Bir Mac'in token'ı başka bir Mac'e hiç gönderilmez.
- Aynı anda yalnız ekrandaki Mac'e bağlanılır. Geçişte eski Mac'in bağlantısı kapanır, ekran temizlenir ve yeni Mac'e bağlanılır. Geç gelen eski yanıtlar yok sayılır.
- Okunmamış noktaları, son görülen liste ve taslaklar Mac'e göre ayrı tutulur.
- Bildirim ayarları da Mac'e göre ayrıdır. Ayarlar → **Notifications** bölümü ekrandaki Mac'in (Macs listesinde onay işaretli olan) **Send notifications** anahtarını ve **Only between these hours** aralığını gösterir. Bölümün altında hangi Mac'in ayarı olduğu yazar. Ayarlar yalnız bu iPhone'da saklanır.
- Yeni eşleşen her Mac'te bildirimler kapalı başlar. Eski sürümdeki tek bildirim ayarı, güncellemeden sonraki ilk açılışta o an eşleşmiş tüm Mac'lere aynen kopyalanır. Bir Mac'in eşleşmesini kaldırmak onun bildirim ayarını da siler.
- Gateway, Mac'in adını (`scutil --get ComputerName`) QR koduna, `/pair` ve `/me` yanıtlarına ve Bonjour ilanına ekler. Eski bir gateway ad göndermezse telefon Mac'in adresini gösterir.
- Eski sürümle eşleşmiş iPhone'un eşleşmesi ilk açılışta listeye taşınır; yeniden eşleşme gerekmez.
- Sınır: ekrandaki Mac dışındaki Mac'lerden onay ve soru bildirimi gelmez. Onları görmek için o Mac'e geçin.

## Uzaktan erişim (Tailscale)

1. Mac'e ve iPhone'a [Tailscale](https://tailscale.com/download) kur, ikisinde de aynı hesapla giriş yap.
2. Mobile connect anahtarını kapatıp aç ya da DSH'yi yeniden başlat. Admin sayfası "Away from home: Tailscale is on (100.x.y.z)." satırında Tailscale adresini gösterir.
3. Önceden eşleşmiş telefonun bir kez evde (aynı Wi‑Fi'de) bağlanması yeterli, Tailscale adresini kendisi öğrenir. Yeni QR da olur.
4. Bitti: Wi‑Fi dışındayken uygulama Tailscale üzerinden bağlanır, Ayarlar'da "Route" hangi yolun kullanıldığını gösterir.

### Tailscale kestirmesi (Shortcut)

Tether, iPhone'da Tailscale'i açmak için **Tether Tailscale** adlı bir kestirme kullanır. iOS, uygulamaların kullanıcının kestirmelerini görmesine izin vermez. Bu yüzden Tether, kestirmenin eklendiğini bilemez. Kestirmeyi Tether'den bir kez çalıştırmak gerekir:

1. Ayarlar → **Tailscale** → **Add the Tailscale shortcut** ile kestirmeyi ekleyin. Kestirmenin adı tam olarak `Tether Tailscale` olmalı.
2. **Check the shortcut**'a dokunun. Kestirmeler uygulaması kestirmeyi çalıştırır ve Tether'e geri döner.
3. Satır **Ready** gösterir. Bundan sonra "Run the shortcut when the Mac is unreachable" anahtarı açılabilir.

- Kestirme çalışmazsa satır **Didn't run** gösterir. Altında Kestirmeler uygulamasının verdiği neden yazar, örneğin kestirme bulunamadı.
- Satırda **Not checked yet** yazıyorsa kestirme henüz Tether'den çalıştırılmamıştır. Kestirmenin eksik olduğu anlamına gelmez.

Gateway asla public internete açılmaz: yalnızca yerel ağdan ve tailnet'ten (100.64.0.0/10, fd7a:115c:a1e0::/48) gelen bağlantıları kabul eder, gerisi TLS kurulmadan kesilir. Sertifika sabitleme ve token aynen geçerli.

## Güvenlik değerlendirmesi

- **TLS + pinning**: telefon yalnızca QR'daki SHA-256 parmak izine eşit sertifikayı kabul eder (CA zinciri yok sayılır, başka sertifika = bağlantı kesilir, istek gönderilmeden). MITM testi her iki tarafta var.
- **Eşleme**: QR'daki 128-bit rastgele tek kullanımlık kod, 5 dk geçerli, tekrar kullanılamaz; ayrıca Mac'te elle onay (120 sn). Admin arayüzü yalnızca `127.0.0.1`.
- **Token**: 256-bit rastgele, iOS Keychain'de (`ThisDeviceOnly`); Mac yalnızca SHA-256 hash'ini saklar (`devices.json`, 0600). 30 gün TTL. Karşılaştırma sabit zamanlı.
- **Eşlenmiş iPhone'lar ve iptal**: Mobile connect panelindeki **Paired iPhones** listesi her iPhone'u adı, eşleşme tarihi ve son bağlantı zamanıyla gösterir. **Remove** tek tıkla (onay sorusu olmadan) o cihazın token'ını siler; açık soketleri anında kapanır ve cihaz yeniden eşleşmeden bağlanamaz. Son bağlantı zamanı bellekte hemen, `devices.json` dosyasında en çok dakikada bir güncellenir.
- **Tailscale only**: paneldeki bu seçenek açıkken gateway yerel ağdan (Wi‑Fi, kablo) gelen her bağlantıyı TCP seviyesinde reddeder, açık LAN bağlantılarını da hemen kapatır; yalnızca tailnet adreslerinden gelen bağlantıyı kabul eder. Bonjour ilanı da durur: Mac'in adı, portu ve sertifika parmak izi yerel ağa duyurulmaz, Mac Tether'in "Macs on this Wi‑Fi" listesinde görünmez (eşlenmiş telefon tailnet adresiyle bağlanır). Ayar `settings.json` dosyasında saklanır (0600) ve yeniden başlatmada korunur. Paylaşılan Wi‑Fi (kafe, ofis) için.
- **Erişim günlüğü**: gateway her bağlantı denemesini zaman, IP adresi, cihaz adı ve sonuçla (kabul ya da ret, nedeniyle: ağ dışı, Tailscale only, TLS, hatalı ya da silinmiş anahtar, hatalı eşleşme kodu, hız sınırı, eşleşme reddi/zaman aşımı/iptal) kaydeder. Aynı deneme bir dakika içinde tekrarlanırsa tek satırın sayacı artar. En yeni 200 kayıt `access.json` dosyasında (0600) tutulur; panel en yeni 50 kaydı ve son 24 saatteki ret sayısını gösterir. Günlükte token ya da eşleşme kodu yoktur.
- **Uygulama kilidi**: Tether **Settings → Privacy → Lock with Face ID** açıkken uygulama açılırken ve arka plandan dönerken Face ID, Touch ID ya da cihaz parolası ister. Kilit ekranı ayrı bir pencerede durur; açık bir onay sayfasını ve klavyeyi de örter. Face ID penceresinde Vazgeç'e basmak yeni bir istek açmaz: **Unlock** düğmesi yeniden ister. Cihazda parola yoksa kilit kendini kapatır (kullanıcı dışarıda kalmaz). Kilit, iOS kilit ekranındaki bildirim önizlemelerini gizlemez.
- **Yalnızca LAN ve tailnet**: gateway, seçili arayüzün IPv4 alt ağı ve tailnet dışındaki bağlantıları TCP seviyesinde düşürür; ağ değişince yeniden bağlanır ve eski bağlantıları kapatır. iOS tarafı yalnızca özel/link-local IPv4 adreslere ve Tailscale adreslerine (100.64.0.0/10, `*.ts.net`) bağlanır.
- **Rate limit / brute force**: IP başına 10 sn'de 300 istek; 60 sn'de 10 hatalı auth → IP bloke.
- **RPC allowlist**: yalnızca `server.mjs` içindeki `RPC` / `STREAMS` / `EVENTS` kümeleri geçer; diğerleri 403, hatalı WS frame'i soketi kapatır. Host'un ev dizini gibi bilgiler event akışından düşürülür.
- **Onaylar**: telefon yalnızca "bir kez izin ver" / "reddet" diyebilir; yanıt yoksa veya "Mac'te karar ver" seçilirse karar DSH masaüstüne kalır (ilk yanıt kazanır).
- **Sorular** (`ask_user_question`): eşlenmiş bir telefon varsa gateway soruyu Tether kapalıyken de telefon için tutar; Tether açılınca soru kartı gelir. Soru masaüstünde de görünür (ilk yanıt kazanır) ve zaman aşımı yoktur. Eşlenmiş telefon yoksa soru yalnız masaüstündedir.
- Telemetri ve üçüncü taraf servis yok. Tek internet çıkışı isteğe bağlı push'tur (aşağıda): Mac yalnız Apple'ın APNs sunucusuna bağlanır.

## Push bildirimleri (Tether kapalıyken)

Mac'te bir APNs anahtarı varsa gateway, Tether'ın dört bildirimini (Turn finished, Approval needed, DSH has a question, DSH error) Apple'ın push hizmetiyle (APNs) gönderir. Bildirimler Tether kapalıyken ve telefon kilitliyken de gelir. Mac uyanık ve dsh açık olmalıdır. Anahtar yoksa her şey eskisi gibidir: bildirim yalnız Tether açıkken gelir.

Kurulum (bir kez, Mac'te):

1. Apple Developer → Keys: APNs anahtarı oluşturun (Sandbox, topic `com.furkancakir.dshmobile`) ve `.p8` dosyasını indirin.
2. `~/.dsh/storages/dsh-composer-plus/mobile/apns.json` dosyasını yazın (yalnız sahibi okuyabilsin: `chmod 600`):
   `{ "keyFile": "/…/AuthKey_XXXXXXXXXX.p8", "keyId": "XXXXXXXXXX", "teamId": "9LYL5R6LS4", "topic": "com.furkancakir.dshmobile" }`
3. Mobile connect'i kapatıp açın (ya da dsh'yi yeniden başlatın). Mac sayfasındaki cihaz listesinde her iPhone'un altında "Notifications while Tether is closed: on" yazar. "off" yazıyorsa nedeni de oradadır: iPhone'un gönderdiği iOS hatası ("The iPhone says: …") ya da Apple'ın reddettiği son push'un nedeni ("Last push failed: …"). Apple yanıt vermediyse "Last push: no answer from Apple" yazar.

- Uygulama `aps-environment` yetkisiyle ve push açık bir App ID profiliyle imzalanmalıdır. Joker (`*`) App ID'li profil push vermez.
- Telefon, ekrandaki Mac'in **Send notifications** anahtarını, **Only between these hours** aralığını, kendi saat dilimini ve cihaz token'ını `POST /push` ile o Mac'e gönderir. Ayar Mac'e göre ayrıdır. Saat aralığını Mac, telefonun saat diliminde uygular. Eşleşmeyi kaldırmak push'u kapatır.
- Push açıkken gateway onay isteklerini hemen "Mac'te karar ver"e düşürmez. Bildirime dokunup Tether'ı açınca istek telefonda görünür. Masaüstü de aynı anda yanıtlayabilir (ilk yanıt kazanır, onay 10 dk sonra masaüstüne kalır). Sorular push olmadan da telefonu bekler (yukarıda **Sorular**).
- Her bildirimin alt başlığı Mac'in adı ve sohbetin projesidir (`Studio Mac · recipe-box`; dal klasörü `.worktrees/<ad>` deponun adını verir). Mac'e Tether'da bir ad verdiyseniz (örneğin `ev`) o ad görünür, yoksa Mac'in kendi adı. Gövdede önce sohbet başlığı (Damon sohbetinde yok, başlığı proje adıyla aynı), sonra ayrıntı vardır: Turn finished'da AI'ın son yanıtı, onayda araç adı, soruda soru, hatada hata metni. Ayrıntı düz metindir: Markdown işaretleri olmadan (kalın, bağlantı, kod işaretleri, `[!DETAILS]` gibi kutu işaretleri, kod blokları) söz söyleyen ilk satır. Kod içindeki metin ve `mcp__aiproxy__bash` gibi araç adları olduğu gibi kalır. Yalnız `onay` bloğu olan yanıt "Onay bekliyor" olarak görünür. Başlıklar Mac'teki Composer Plus diline göre Türkçe ya da İngilizcedir. Push en çok 600 karakter taşır. Normal biten ve yanıtı boş ya da yalnız `[quiet]` olan bir tur Turn finished bildirimi vermez (ne Mac'in push'u ne Tether'ın yerel bildirimi). Durdurulan ya da token sınırında kesilen tur ile onay, soru ve hata bildirimleri yine gelir. Hata veren tur yalnız DSH hatası bildirimini verir, ikinci bir Turn finished gelmez.
- **Notifications only from Damon** (Bildirimler yalnız Damon'dan): Mac'te Damon sohbeti varsa Ayarlar → Notifications altında görünür ve her Mac için varsayılan olarak açıktır. Açıkken yalnız Damon sohbetinin ve alt ajanlarının bildirimleri gelir (yanıtlar, onaylar, sorular, hatalar). Dal sohbetlerinin, görevlerin ve otomasyonların bittiğini Damon zaten bildirir; böylece bir olay tek bildirim verir. Son metni `[quiet]` ile başlayan ya da biten Damon turu hiç bildirim vermez, ilk kısmı da gelmez. `[quiet]` ile başlayıp gerçek bir yanıtla (kartla) biten tur o yanıtla bildirim verir. Haber, zamanlama, alt ajan ya da gizli not (Özet al, Devam) ile başlayan bir Damon turu sürerken yazdığınız mesajın yanıtı ise gelir. Sizin başlattığınız tur aynı `[quiet]` kuralına uyar. Damon'un alt ajanının DSH hatası bildirim vermez (Damon onu bildirir), onayları ve soruları gelir. Damon'un dalı (Branch, Redo) başka bir sohbet sayılır. Durdurulan turun yarım kalan metni bildirime girmez. Ayar telefonda Mac başına tutulur ve `POST /push` ile Mac'e gider. Bu alanı göndermeyen eski Tether da yalnız Damon bildirimlerini alır.
- **Reminders** (Hatırlatmalar): Mac'te Damon sohbeti varsa Ayarlar → Notifications altında görünür ve her Mac için varsayılan olarak açıktır. Damon'dan istediğiniz bir hatırlatmanın zamanı gelince bildirim "Hatırlatma" başlığıyla gelir: yanıt başlığın altındadır, ses Tether'ın kendi sesidir (`Resources/reminder.caf`), Bildirim Merkezi'nde ayrı bir gruptadır ve `reminder` kategorisi sayesinde önizlemeleri gizleyen kilit ekranında da başlık görünür. Hatırlatma sayılan yalnız dsh'nin zamanlanmış gönderimidir ve istemi "Hatırlatma" ile başlar (Damon'un istemi her hatırlatmayı böyle başlatır, başka zamanlanmış görevi başlatmaz). Sabah özeti gibi otomasyonlar ve ayar kapalıyken hatırlatmalar her zamanki bildirimi verir. Uygulama simgesi aynı kalır ve bildirim "Zamana Duyarlı" değildir: ikisi de Apple Developer portalında ayrı bir yetki ister. Ayar `POST /push` ile Mac'e `reminders` olarak gider. Bu alanı göndermeyen eski Tether hatırlatma bildirimini alır, ama kategoriyi kaydetmediği için kilit ekranında başlık görünmeyebilir.
- Bildirimde Mac adı, proje adı, sohbet başlığı ve AI yanıtının metni Apple'ın sunucusundan geçer ve kilit ekranında görünür. Gizlemek için iOS Ayarlar → Bildirimler → Tether → Önizlemeleri Göster → Kilit Açıkken.
- Push varken Tether aynı bildirimi yerelde ikinci kez göstermez.
- **Push history** (push geçmişi): Mac sayfasında her iPhone'un altındaki bu kapalı liste, o iPhone'a yapılan en yeni 50 push denemesini gösterir. Her satırda zaman, bildirim türü ve sonuç vardır: "Accepted by Apple" (Apple kabul etti, iPhone'un gösterdiğini kanıtlamaz), "Failed" (Apple'ın durum kodu ve nedeni) ya da "Unknown" (Apple yanıt vermedi). Sonraki başarılı push ve yeniden başlatma eski kayıtları silmez. Kayıtlar `pushes.json` dosyasındadır (0600); bildirim metni, cihaz token'ı ve anahtar yazılmaz. Eşleşmeyi kaldırmak o iPhone'un geçmişini de siler. Ayarlar yüzünden hiç gönderilmeyen bildirim (kapalı, saat aralığı dışında, yalnız Damon'dan) listede yoktur.
- Tether her bağlantıda iOS'tan cihaz token'ını yeniden ister ve ayarları Mac'e yeniden gönderir. İlk deneme başarısız olduysa (ağ yok, push yetkisi olmayan bir kurulum) bir sonraki açılış yeniden dener. iOS token vermezse Tether Ayarlar → Notifications altında nedeni turuncu yazar ve nedeni Mac sayfasına da gönderir.

## Bilinen sınırlamalar

Kodda `shortcut:` yorumlarıyla işaretli:

- Bağlam penceresi doluluğu gösterilmez (DSH model kataloğunda limit yok); yalnızca token sayıları.
- APNs anahtarı yoksa bildirimler yalnızca iOS soketi canlı tuttuğu sürece (arka plana geçtikten sonra birkaç saniye) gelir. Anahtarla da Mac uykudaysa ya da dsh kapalıysa bildirim gelmez.
- Push yalnız ekrandaki Mac'ten değil, push'u açtığınız her Mac'ten gelir: her Mac kendi ayarını tutar.
- Sohbet önce yalnız son mesajları gösterir. Daha eski mesajlar için sohbetin başındaki **Önceki mesajları yükle** (İngilizcede **Load earlier messages**) düğmesine dokunun.
- Yanıtlanmayan telefon onayları 10 dk sonra DSH masaüstüne düşer (sabit süre). Soruların süresi yoktur.
- Rate limit sayaçları bellekte; tek ev ağı için yeterli.
- Arayüz yalnız Türkçe ve İngilizcedir. Mac'in Composer Plus dili Türkçe dışında bir dilse Tether İngilizce gösterir.
- iOS'un kendi metinleri (izin pencereleri, Paylaş sayfası, Face ID uyarısı) telefonun dilindedir.
- **Tailscale only** açıkken de Mac'in bir Wi‑Fi/Ethernet IPv4 adresi olmalı (gateway yalnızca onunla başlar). Mac'te Tailscale kapalıysa hiçbir iPhone bağlanamaz; panel bunu uyarır.
- Erişim günlüğü yalnız en yeni 200 denemeyi tutar; çok sayıda farklı IP'den gelen deneme eski kayıtları siler.

## Desteklenmeyenler

Tailscale dışında internet üzerinden erişim (relay, açık port), aynı anda birden fazla Mac'e bağlı kalma, dosya gezgini / terminal, App Store / TestFlight sürümü (push yalnız geliştirme imzasıyla, Sandbox), ses girişi, iPad'e özel düzen.

## Ajanla iPhone testi (agent-device)

Uygulamayı iPhone'da veya iOS simülatöründe açan, kullanan ya da kontrol eden ajanlar [agent-device](https://github.com/callstack/agent-device) kullanır. Derleme, kurulum ve kullanım adımları ile kurallar [AGENTS.md](AGENTS.md) dosyasındadır.

Bir kez kurun (Node.js 22.12 veya üstü gerekir):

```sh
npm install -g agent-device@latest
agent-device doctor
```

Gerçek iPhone için:

- iPhone eşleşmiş ve güvenilir olmalı, Geliştirici Modu açık olmalı.
- agent-device, iPhone'a kendi runner uygulamasını kurar. Bu uygulamayı imzalamak için `AGENT_DEVICE_IOS_TEAM_ID` ve `AGENT_DEVICE_IOS_BUNDLE_ID` değişkenlerini ayarlayın. Değerler AGENTS.md dosyasındadır.

## Testler

- Gateway: depo kökünde `npm test` (`test/tether-gateway.test.mjs`: subnet, tailnet, eşleme + hash'li saklama, yetkisiz erişim, kod tekrarı/süre/ret, MITM, allowlist, iptal + replay, LAN-only, ağ değişimi, event yönlendirme, eşzamanlılık, brute force, token yenileme) ve `test/mobile-connect.test.mjs` (anahtar, gateway yaşam döngüsü, Ayarlar satırı, kenar çubuğu düğmesi).
- Gerçek DSH ile eklenti içinden uçtan uca: `PLAYWRIGHT=/path/to/playwright node test/browser-mobile-connect.mjs /path/to/dsh/lib/bin.js` (varsayılan kapalı, anahtarı açma, QR'lı açılır pencere, sahte iPhone eşleme + `session/list`, allowlist 403, kapatınca portların kapanması). Mac'in Wi-Fi adresi gerekir.
- iOS: `cd ios && xcodebuild -project DSHMobile.xcodeproj -scheme DSHMobile -destination 'platform=iOS Simulator,name=iPhone 17 Pro' test CODE_SIGNING_ALLOWED=NO` → **47/47 geçti** (Xcode 27.1, 27.10.2026). Dört paket: `CoreTests` (sertifika pin'i ve MITM reddi, LAN ve tailnet adresleri, QR ve eşleşme bağlantısı, Markdown, birden fazla Mac, yeni sohbet isteği, dallanan (fork) sohbet, eski geçmişi yükleme, Composer Plus kuralları, mesaj bağlantısı, okunmamış noktalar, Redo, Changes sorgusu), `UserTextTests` (mesajdaki bağlantı), `BranchTreeTests` (dal listesi ve dalın commit'leri; Changes → Tree 27.10.2026'dan beri önce dalları listeler: bu sürümden önceki bir Tether, yeni Host ile dalları boş gösterir, iPhone'a yeni derleme kurulmalı) ve `AppLockTests` (Face ID kilidi). Simülatör yoksa paket Mac Catalyst hedefiyle (`-target arm64-apple-ios17.0-macabi`) derlenip çalıştırılabilir.
- Gerçek cihaz (iPhone 13, iOS 27.2, 27.10.2026): imzasız derleme, kayıtlı sertifikayla elle imza ([AGENTS.md](AGENTS.md), "Signing for the iPhone"), `xcrun devicectl device install app` ile kurulum **başarılı**; eşleşmeler korunur. agent-device ile telefonda dokunma testi için Mac'te `DevToolsSecurity` açık olmalıdır.
- Canlı DSH uçtan uca (`test/tether-e2e.mjs`, elle çalıştırılır; birleşmeden önceki sonuç) → **14/14 geçti**, gerçek DSH 0.2.0-rc.2 ve gerçek LAN adresi (192.168.1.44) üzerinde: yanlış pin reddi, eşleme + onay, kod tekrarı reddi, upstream bağlantısı, session/list·create·rename, goals/get, agentPresets/list, session/modelCatalog, allowlist dışı yöntem 403, WSS session/follow snapshot, iptal sonrası 401. Ayrıca `dns-sd -L` ile Bonjour yayını (fp TXT kaydıyla) ve `lsof` ile yalnızca `192.168.1.44:19390` + `127.0.0.1:19391` dinlendiği doğrulandı.

`test/tether-e2e.mjs`, Mobile connect anahtarı açık ve model hesabı olan bir DSH'ye bağlanır, gerçek bir model turu da dener. Kendi profilin yerine geçici bir `DSH_HOME` kullan.

