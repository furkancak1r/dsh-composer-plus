# IntentEngine preview / IntentEngine önizlemesi

[English](#english) · [Türkçe](#türkçe)

## English

This branch adds an **optional, recommendation-only** preview in **Settings → Composer Plus → Advisor model**. It is independent of the paid Advisor switch. Opening Settings checks local Host configuration only. No prompt, project, account, file, chat or environment value is copied into a model request. A button click sends the selected issue, phase, goal and optional synthetic constraint, not real workspace telemetry. There is no execution, approval, delegation, experience logging, Tether endpoint or automatic fallback.

### Upgrade from the original preview

Use the standalone IntentEngine **0.6.0** (IE001–IE100), Python 3.11+ and NumPy 1.26–2.x. Older listeners that cannot advertise the scoped recommendation-only protocol 1.1, correlation and explanation schema v1 are deliberately not supported. Do not put the operator secret in Composer Plus. Use two **different**, privately generated secrets, for instance two independent results from `secrets.token_urlsafe(32)`. Supply them through your private launcher, never as command arguments, browser inputs or tracked files.

1. In the separate **engine** environment supply both `INTENTENGINE_TOKEN` (operator) and `INTENTENGINE_PREVIEW_TOKEN` (read-only preview). In the engine checkout or installed environment:

   ```sh
   python3 -m intentengine integration-check
   python3 -m intentengine bootstrap
   python3 -m intentengine serve --port 8765
   ```

   The first check uses a disposable loopback listener, not your configured service. The second prepares the bundled reference. Start the service yourself, on an unused port, without a native advisor.

2. In a separate **Host** environment supply **only** the same `INTENTENGINE_PREVIEW_TOKEN`. Remove any inherited `INTENTENGINE_TOKEN`; its presence disables the panel. Enable this branch before starting a disposable dsh Host:

   ```sh
   export COMPOSER_PLUS_INTENTENGINE=1
   export COMPOSER_PLUS_INTENTENGINE_PORT=8765
   ```

   Only IPv4 `127.0.0.1` on the Host is used. The port defaults to 8765. For a preflight, use the matching engine CLI with just the preview credential:

   ```sh
   python3 -m intentengine preview-ready --port 8765
   python3 -m intentengine preview-check --port 8765
   ```

   Optionally pin a trusted model and/or policy in the Host with `COMPOSER_PLUS_INTENTENGINE_MODEL_SHA256` and `COMPOSER_PLUS_INTENTENGINE_POLICY_SHA256` (64 lowercase hex characters, corresponding to `model_version` and `policy_sha256`). The CLI results let you compare them with a trusted deployment. Pinning a digest from an untrusted server is not independent verification. With or without pins, a change between status and explanation invalidates the response. Without pins, a new click may use a different model.

3. In the preview choose `test / start / fix` and click **Preview next action**. Try **Approval pending**, **Dependency not ready**, **Low budget** or **Context nearly full** under **Constraint**. These are synthetic inputs, not actions. Rule-based suggestions have no model confidence. An unknown task, terminal phase, insufficient confidence or policy restriction can yield no action. The loaded model and policy determine the result. Disable the preview by removing the opt-in variable from the Host launcher. The plugin does not install, manage, restart or stop any service.

### Compatibility boundary

| Engine changes | What this branch consumes |
|---|---|
| IE001–010 | Authenticated local requests, strict lengths, a single 2.5-second deadline, bounded errors and no automatic retries, including on HTTP 429. |
| IE011–030 | The standalone self-test and request contract. One explanation is the only decision. Installation, training, quarantine and storage remain outside the plugin. |
| IE031–050 | Separate confidence and estimated success, conservative abstention and approval markers. No model promotion, native advisor, backup or execution paths. |
| IE051–073 | Preview scope only, one fresh correlation ID per call, model and policy identity, known action vocabulary, explanation labels, blockers and authority limits. |
| IE074–095 | The server owns calibration, support checks, model integrity, registry and runtime budgets. The panel never requests assisted inference. |
| IE096–100 | Readiness, isolated contract and preview checks; compare the projected result with the current model and policy. Wheel verification and shell completion stay local to the engine. |

Each click performs `GET /v1/capabilities` then `GET /v1/model/status` before sending one guarded `POST /v1/explain`. The Host follows no advertised URL and disallows redirects, broad credentials, incompatible schemas, duplicate JSON keys, oversized replies and actions outside the synthetic request’s mask. Payload limits are 1 KiB in and 8 KiB per engine response. Status and output are not cached. Only one preview is allowed at a time; a quota or busy result is not retried. A fault never becomes an approval or a model turn.

### Developer verification

Run `npm test` with Node 22+; the runner creates temporary homes. For an isolated live check use the test harness with `INTENTENGINE_ROOT` pointing to the standalone checkout (or an empty directory if using a wheel), `PYTHON3` pointing at its Python, and `PLAYWRIGHT` pointing at the local Playwright module:

```sh
node test/browser-intent-engine.mjs /path/to/dsh/lib/bin.js /path/to/another/dsh/lib/bin.js
```

The harness creates new credentials, a disposable engine home and synthetic workspaces. It verifies a real model suggestion, unknown-task abstention, four constraint cases and a terminal phase. On Linux, both dsh 0.2.0-rc.2 and 0.2.1-rc.2 passed with the installed 0.6.0 wheel and Chromium. An offline cross-check compared 14 issues × 9 phases × 8 goals × 5 constraint settings × 3 policy profiles: all 15,120 Host projections matched the reference action or abstention and applicable estimates. This is protocol coverage, **not** an accuracy benchmark or a live installation. No release or npm publish is involved. Replay that offline matrix with an explicitly installed IntentEngine wheel:

```sh
node test/intent-engine-matrix.mjs /absolute/path/to/engine-venv/bin/python
```

The command uses a fresh temporary home with no inherited credentials. It compares
the SDK's validated projection with the Host's suggestion or abstention for
each synthetic case, with no listener, user files, service, or network. It is
separate from public CI, which does not need the private standalone engine.

## Türkçe

Bu dalda **Ayarlar → Composer Plus → Danışman modeli** bölümünde isteğe bağlı ve yalnızca öneri veren bir önizleme bulunur. Ücretli danışman özelliğinden bağımsızdır. Ayarları açmak yalnızca Host yapılandırmasını denetler. Düğmeye bastığınızda sorun, aşama, hedef ve varsa seçtiğiniz örnek kısıt gönderilir. Gerçek proje durumu, dosyalar, sohbet, hesap veya komut içeriği gönderilmez. Önizleme eylem çalıştırmaz, onay vermez, iş devretmez, deneyim kaydetmez ve Tether üzerinden açılmaz.

### Eski önizlemeden geçiş

Bağımsız IntentEngine **0.6.0** (IE001–IE100), Python 3.11+ ve NumPy 1.26–2.x kullanın. Dar yetkili 1.1 protokolünü, istek kimliğini ve v1 açıklama şemasını bildirmeyen eski sunucular kabul edilmez. `secrets.token_urlsafe(32)` ile iki ayrı değer üretilebilir. Bu değerleri komut satırı argümanlarına, tarayıcıya veya Git’e koymayın; özel başlatıcıdan verin.

1. **Motor** sürecine birbirinden farklı `INTENTENGINE_TOKEN` (yönetici) ve `INTENTENGINE_PREVIEW_TOKEN` (önizleme) verin. Boş bir portla, yerel danışman açmadan motoru başlatın:

   ```sh
   python3 -m intentengine integration-check
   python3 -m intentengine bootstrap
   python3 -m intentengine serve --port 8765
   ```

   İlk komut geçici bağlantıyla bağımsız sınama yapar; çalışan servise bağlanmaz. İkincisi paketteki referansı hazırlar.

2. **Composer Plus Host** sürecine yalnız aynı `INTENTENGINE_PREVIEW_TOKEN` değerini verin. `INTENTENGINE_TOKEN` bu süreçte de tanımlıysa panel kapalı kalır. Test Host’unu başlatmadan önce:

   ```sh
   export COMPOSER_PLUS_INTENTENGINE=1
   export COMPOSER_PLUS_INTENTENGINE_PORT=8765
   ```

   Host yalnız kendi makinesindeki `127.0.0.1` adresine bağlanır. Varsayılan port 8765’tir. Önizleme anahtarıyla çalışan servisi sınamak için motorun kendi ortamında:

   ```sh
   python3 -m intentengine preview-ready --port 8765
   python3 -m intentengine preview-check --port 8765
   ```

   İsterseniz güvenilir `model_version` ve `policy_sha256` değerlerini Host’ta sırasıyla `COMPOSER_PLUS_INTENTENGINE_MODEL_SHA256` ve `COMPOSER_PLUS_INTENTENGINE_POLICY_SHA256` olarak sabitleyin (64 küçük onaltılık karakter). Güvenilmeyen bir servisin kendi bildirdiği özet tek başına kimlik kanıtı değildir. Sabitleme olmasa da aynı tıklamada durum ile açıklamanın model ve politika kimlikleri uyuşmalıdır. İki tıklama arasında model değişebilir.

3. `test / start / fix` seçip **Sonraki eylemi önizle** düğmesine basın. **Kısıt** alanında onay, bağımlılık, düşük bütçe veya dolmak üzere olan bağlam örneklerini deneyin. Kurala dayalı sonuçlarda model güveni gösterilmez. Bilinmeyen görev, son aşama, yetersiz güven veya izin kısıtı nedeniyle öneri gelmeyebilir. Etkinleştirme değişkenini Host başlatıcısından kaldırarak kapatabilirsiniz. Eklenti hiçbir servisi kurmaz, başlatmaz veya durdurmaz.

### Sınırlar ve sınama

İlk 100 değişiklikten önizlemeyle ilgili sözleşme, yetki, kimlik ve açıklama kontrolleri kullanılır. Eğitim, deneyim verisi, kayıt defteri, yedekleme, yerel danışman ve model yükseltme işlevleri motorda kalır. Her tıklamada önce `/v1/capabilities` ve `/v1/model/status` okunur, ardından yalnızca bir kez `/v1/explain` çağrılır. Her isteğin kimliği ayrıdır. Toplam süre 2,5 saniye; girdi 1 KiB, her motor yanıtı en fazla 8 KiB. Bilinmeyen alanlar kullanıcıya aktarılmaz. Yinelenen JSON anahtarı, uyumsuz şema, geniş yetki veya izin dışı eylem reddedilir. Otomatik yeniden deneme ve yönlendirme yoktur.

`npm test` geçici kullanıcı dizinleriyle çalışır. [Tarayıcı sınaması](#developer-verification) Linux’ta gerçek v0.6.0 wheel, Chromium, dsh 0.2.0-rc.2 ve 0.2.1-rc.2 ile geçti. İki sürümde öneri, bilinmeyen görev, dört kısıt ve son aşama sınandı. Ayrıca üç politika profilindeki 15.120 sentetik seçim birleşiminde Host’un eylem, çekimserlik ve ilgili tahminleri referansla eşleşti. Bu **doğruluk ölçümü değildir**. [Çevrimdışı matrisi yeniden çalıştırmak için](#developer-verification) kurulu motorun Python yolunu verin; komut gerçek yapılandırmayı veya anahtarları kullanmaz. Canlı kuruluma, ana dala veya npm sürümüne dokunulmaz.
