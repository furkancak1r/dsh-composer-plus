# IntentEngine preview / IntentEngine önizlemesi

[English](#english) · [Türkçe](#türkçe)

## English

This experimental branch adds a read-only IntentEngine preview to **Settings → Composer Plus**, in the Advisor model section. It is independent of the Advisor model switch, does not replace that model, and does nothing until you click the preview button. It sends only the selected issue, phase and goal to a separately running local IntentEngine. The panel displays a suggested action or says that the engine abstained or was unavailable. The opt-in is independent of the Advisor model and uses separate authenticated status and preview routes. It never sends a chat message, edits a draft, executes an action, grants approval, stores experiences, or reads your chats or files. There is no Tether support.

### Set up an isolated copy

1. Use the separate IntentEngine project, with Python 3.11+ and NumPy 1.26–2.x. In that checkout, activate its Python environment and bootstrap its bundled local reference model:

   ```sh
   python3 -m intentengine bootstrap
   ```

2. Use the same privately supplied `INTENTENGINE_TOKEN` for both processes. It must be a URL-safe bearer value (minimum 32 characters); `secrets.token_urlsafe(32)` is suitable for generating a fresh one. Pass it through your private launcher or process environment, never through a browser field, Git, or a command-line argument. The IntentEngine process does not need the Composer Plus opt-in variable. Start the test service explicitly in the IntentEngine checkout:

   ```sh
   python3 -m intentengine serve --port 8765
   ```

   With IntentEngine v0.2.0 or later, use `python3 -m intentengine --backend auto serve --port 8765` to select the local backend automatically. The plain command above also works on v0.1.0.

3. On the **test Composer Plus Host process**, supply these environment variables, in addition to the same `INTENTENGINE_TOKEN`:

   ```sh
   export COMPOSER_PLUS_INTENTENGINE=1
   export COMPOSER_PLUS_INTENTENGINE_PORT=8765
   ```

   The port is optional and defaults to 8765. If occupied, choose a free port and set the same number on the engine command and the Host. The target is always `127.0.0.1` on the Host's machine; a remote browser's localhost is not the target. Do not proxy the service. Without opt-in and usable local configuration the preview is not available. The plugin does not start, stop, install or configure the engine.

4. In the test UI, choose a known case such as `test` / `start` / `fix` and click the IntentEngine preview button. A returned action is advice only. Repeat with `unknown` / `start` / `fix` to exercise the no-recommendation path. The actual decision depends on the loaded model. A timeout, stopped service, token mismatch or unexpected response should not interfere with the rest of Composer Plus. Remove the opt-in variable from the test process's launch configuration to disable the preview.

### Developer checks

Use Node.js 22+ from this branch's Composer Plus checkout and run `npm test`. The suite uses temporary homes. To verify the UI manually, use a throwaway dsh profile and synthetic input only. Also try the opt-in-disabled case, an unused port and the abstention case. Do not change the live Composer Plus installation or stop an existing engine/proxy to make the demo work. For a real isolated Chromium check with both projects, set `INTENTENGINE_ROOT` to the standalone Python checkout containing NumPy, set `PLAYWRIGHT` to its Node module path, and run `node test/browser-intent-engine.mjs /path/to/dsh/lib/bin.js`. You can pass more than one binary. No keys, settings or services from the real dsh home are used. This branch does not create a release or publish anything to npm.

The isolated browser check was run on Linux with dsh 0.2.0-rc.2 and 0.2.1-rc.2, Chromium and the bundled IntentEngine reference MLP. Both a known recommendation and unknown-task abstention passed. This is not a live or MacBook test. The screenshot is from synthetic data in that temporary environment.

## Türkçe

Bu deneysel dal, **Ayarlar → Composer Plus** içinde Advisor model bölümüne salt okunur bir IntentEngine önizlemesi ekler. Advisor model anahtarına bağlı değildir ve onun yerine geçmez. Önizleme düğmesine basmadığınız sürece çalışmaz. Ayrı çalışan yerel IntentEngine’e yalnızca seçtiğiniz sorun türü, aşama ve hedef gönderilir. Panel bir eylem önerir, motorun çekimser kaldığını söyler veya erişilemediğini gösterir. Sohbete mesaj göndermez, taslağa yazmaz, eylem çalıştırmaz, onay vermez, deneyim kaydetmez ve sohbetlerinizi ya da dosyalarınızı okumaz. Tether ile çalışmaz.

### İzole kopyayı hazırlama

1. Python 3.11+ ve NumPy 1.26–2.x bulunan bağımsız IntentEngine projesini açın. O projenin Python ortamını etkinleştirip paketle birlikte gelen yerel referans modeli hazırlayın:

   ```sh
   python3 -m intentengine bootstrap
   ```

2. İki sürece de aynı `INTENTENGINE_TOKEN` değerini özel olarak verin. En az 32 karakterlik, URL güvenli bir bearer değeri gerekir; yeni bir anahtar üretmek için `secrets.token_urlsafe(32)` uygundur. Anahtarı yalnızca özel başlatıcı veya süreç ortamı üzerinden aktarın. Tarayıcı alanına, Git'e veya komut satırı argümanına koymayın. IntentEngine sürecine Composer Plus etkinleştirme değişkeni gerekmez. IntentEngine proje klasöründe test servisini açıkça başlatın:

   ```sh
   python3 -m intentengine serve --port 8765
   ```

   IntentEngine v0.2.0 ve sonrasında yerel altyapıyı otomatik seçmek için `python3 -m intentengine --backend auto serve --port 8765` kullanabilirsiniz. Yukarıdaki yalın komut v0.1.0’da da çalışır.

3. Aynı `INTENTENGINE_TOKEN` değerine ek olarak **test Composer Plus Host sürecine** aşağıdaki ortam değişkenlerini verin:

   ```sh
   export COMPOSER_PLUS_INTENTENGINE=1
   export COMPOSER_PLUS_INTENTENGINE_PORT=8765
   ```

   Port isteğe bağlıdır ve varsayılanı 8765’tir. Kullanımdaysa boş bir port seçin ve iki süreçte de aynı sayıyı kullanın. Hedef her zaman Host’un çalıştığı makinenin `127.0.0.1` adresidir; uzak tarayıcının yerel adresi değildir. Servisi proxy arkasından paylaşmayın. Etkinleştirme ve geçerli yerel yapılandırma yoksa önizleme kullanılamaz. Eklenti motoru başlatmaz, durdurmaz, kurmaz veya yapılandırmaz.

4. Test arayüzünde `test` / `start` / `fix` gibi bilinen bir durum seçip IntentEngine önizleme düğmesine basın. Dönen eylem yalnızca öneridir. `unknown` / `start` / `fix` ile motorun öneri vermediği durumu deneyin. Gerçek öneri yüklü modele bağlıdır. Zaman aşımı, kapalı servis, anahtar uyuşmazlığı veya beklenmeyen yanıt Composer Plus’ın diğer işlevlerini etkilememelidir. Kapatmak için test sürecinin başlatma yapılandırmasından etkinleştirme değişkenini kaldırın.

### Geliştirici kontrolleri

Composer Plus’ın bu daldaki checkout’unda Node.js 22+ ile `npm test` çalıştırın. Testler geçici ev dizinleri kullanır. Arayüzü elle doğrularken geçici bir dsh profili ve yalnızca yapay girdi kullanın. Etkinleştirme kapalıyken, boş portta ve motor çekimser kaldığında da kontrol edin. Demoyu çalıştırmak için canlı Composer Plus kurulumunu değiştirmeyin veya mevcut motoru/proxy’yi durdurmayın. Bu bölüm doğrulama talimatıdır; belirli bir kurulum veya dsh sürümünde testin geçtiğini ileri sürmez. Bu dal için sürüm veya npm yayını yapılmaz.

İzole doğrulama Linux’ta dsh 0.2.0-rc.2 ve 0.2.1-rc.2, Chromium ve paketli referans MLP ile yapıldı. Bilinen görevde kısa öneri ve bilinmeyende çekimserlik iki sürümde de geçti. Bu, canlı sistem veya MacBook testi değildir. Ekran görüntüsü geçici ortamdaki sentetik verilerden alındı.
