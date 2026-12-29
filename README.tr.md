# dsh-composer-plus — DeepSeek Harness için Composer Plus

<div align="center">

[![npm](https://img.shields.io/npm/v/dsh-composer-plus)](https://www.npmjs.com/package/dsh-composer-plus)
[![test](https://github.com/furkancak1r/dsh-composer-plus/actions/workflows/test.yml/badge.svg)](https://github.com/furkancak1r/dsh-composer-plus/actions/workflows/test.yml)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

[English](README.md) · [中文](README.zh.md) · **Türkçe** · [Español](README.es.md) · [Português (Brasil)](README.pt-BR.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Bahasa Indonesia](README.id.md) · [Tiếng Việt](README.vi.md) · [हिन्दी](README.hi.md)

Bu sayfa bir çeviridir. Esas alınan sürüm, İngilizce [README.md](README.md) dosyasıdır.

[DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (dsh) masaüstü uygulaması ve web arayüzü için Codex tarzı kolaylık özellikleri: Değişiklikler paneli, kaydırılan kartlarla özellik fikirleri, kenar çubuğu aramasında mesaj metni, dosyaları da geri yükleyen tur geri alma, sohbeti Çöp Sepeti’ne taşıyarak silme, mesaj alanının altında proje adı, kenar çubuğunda proje durumu, mesaj geçmişi, plan modu kısayolu, tek tıkla devam, yeniden başlatmadan sonra çalışan sohbetleri sürdürme, kuyrukta sürükle bırak, oturum bağlantıları, sohbeti Markdown olarak dışa aktarma, sohbet başına Otomatik inceleme izinleri, arka plan bildirimleri, Damon asistan sohbeti, sohbetler için görev panosu, proje hafızası, Tether uygulamasıyla iPhone erişimi ve otomatik güncellemeler.

**Tek satırda:** tek bir DeepSeek Harness eklentisi (npm `dsh-composer-plus`, Ayarlar → Eklentiler’de **Composer Plus** adıyla görünür). Şunları ekler: git Değişiklikler paneli, Tinder tarzı özellik fikri kartları, mesajlardaki sözcükleri de bulan kenar çubuğu araması, ↶ tur geri alma (yalnızca sohbet ya da sohbet ve dosyalar), Sohbeti sil, mesaj alanının altında proje adı, ↑/↓ mesaj geçmişi, Shift+Tab ile `/plan` açma/kapama, tek tıkla ▶ Devam et, Yeniden açılışta sürdür, kuyrukta sürükle bırakla sıralama, Oturum bağlantısını kopyala, Markdown olarak dışa aktar, Otomatik inceleme için “Bu sohbet boyunca izin ver”, arka plan bildirimleri, Damon asistan sohbeti, sohbetler için görev panosu, proje hafızası, iPhone erişimi (Mobil bağlantı, Tether uygulaması), 11 ek arayüz dili ve otomatik güncellemeler.

<p align="center"><img src="docs/images/hero.webp" width="820" alt="Composer Plus ile DeepSeek Harness: çalışan proje kenar çubuğunda dönen bir simge gösteriyor, Değişiklikler paneli bir git farkı gösteriyor"></p>
<p align="center"><img src="docs/images/damon.webp" width="820" alt="Örnek verilerle Damon sohbeti ve durum paneli"></p>

</div>

<!-- BEGIN GENERATED CONTENTS: the links follow the headings of this file; run npm run build:readme -->

## İçindekiler

- [Kurulum](#kurulum)
- [Özellikler](#özellikler)
- [Ayarlar](#ayarlar)
- [Klavye kısayolları](#klavye-kısayolları)
- [Uyumluluk](#uyumluluk)
- [Gizlilik ve güvenlik](#gizlilik-ve-güvenlik)
- [Sorun giderme](#sorun-giderme)
- [Sınırlar](#sınırlar)
- [SSS](#sss)
- [Geliştirme](#geliştirme)
- [License](#license)

<!-- END GENERATED CONTENTS -->

Resmî olmayan bir topluluk eklentisidir. Güncelleme denetimi ağ çağrısı yapar (GitHub sürümleri ve npm kayıt defteri). Açılışta bu çağrıları durdurmak için **Otomatik güncellemeler** ayarını kapatın. **Türkçe skill paketi** (varsayılan olarak açık) yalnız **Uygulama dili** Türkçe iken turkish-anti-ai-skill paketini GitHub’dan indirir ve günde bir kez yeni sürüm olup olmadığına bakar; bu çağrıları durdurmak için **Ayarlar → Composer Plus** içinden kapatın. **Özellik fikirleri**, sohbetin kendi modelini yalnızca **Özellik öner** düğmesine tıkladığınızda çağırır. **Sonraki mesaj tahmini** (varsayılan olarak açık), biten her turdan sonra Ayarlar’da seçilen modeli (siz başka bir model seçmediyseniz dsh’nin varsayılan modelini) tıklama olmadan bir kez çağırır. Bu çağrıları durdurmak için özelliği **Ayarlar → Composer Plus** içinden kapatın. **Yazarken tamamla** (varsayılan olarak kapalı), siz açtıktan sonra yazarken her duraklamada kendisi için seçilen modeli (varsayılan olarak tahminin modelini) çağırır. **İstemi iyileştir**, bir modeli yalnızca sihirli değnek düğmesine tıkladığınızda çağırır. **Görev panosu**, panoda başlattığınız her görevin etiketleri için yeni sohbetin modelini bir kez çağırır. **AI özeti** ayarıyla (varsayılan **Hızlı (AI’sız)**), çalışan bir görevin ilerlemesine panoda ya da Tether'da baktığınızda kısa bir ilerleme notu için o sohbetin modelini de çağırır. **Hedef kontrolü** (varsayılan olarak açık), ajan otomatik bir turda bir `/goal` hedefini tamamlandı olarak her işaretlediğinde bir modeli bir kez çağırır. Şu özellikler varsayılan olarak açıktır ve tıklama olmadan model çağırır: **Asistan sohbet haberleri** (her haber grubu için asistan sohbetinin bir turu), **Otomatik hafıza önerileri** (biten bir turdan sonra en çok bir çağrı), **Otomatik kuyruk incelemesi** (Damon’ın kuyruğundaki görevlerden bir seferde en çok 8’ini başlatır), **Hedef devamı** (dsh, etkin bir `/goal` hedefinin sonraki turunu başlatır) ve **Yeniden açılışta sürdür** (dsh kapanırken yarım kalan sohbetler). **AIProxy kesintisinden sonra sürdür** (varsayılan olarak açık), AIProxy kesintisinde yarım kalan sohbetleri de sürdürür (her sohbette saatte en çok iki kez). Uygulama dili İngilizce değilse **Asistan durum paneli** (varsayılan olarak açık), alt ajan görevlerinin yeni sonuç satırlarını çevirmek için dsh’nin varsayılan modelini çağırır. **Planlı adımlar** (varsayılan olarak açık), sohbetin isteklerine yaklaşık 500 token ekler. Her birini **Ayarlar → Composer Plus** içinden kapatabilirsiniz. **Mobil bağlantı** (varsayılan olarak kapalı), yerel ağınızdan veya tailnet’inizden gelen iPhone bağlantılarını yalnızca siz açtıktan sonra kabul eder.

## Kurulum

**Masaüstü uygulaması:** Ayarlar → Eklentiler → **Eklenti ekle** → `dsh-composer-plus` yazın → **Şimdi etkinleştir**.
npm adı yerine `https://github.com/furkancak1r/dsh-composer-plus` adresini de yapıştırabilirsiniz.

**Web / CLI profili:**

```sh
dsh plugin --profile web add dsh-composer-plus
```

Sonra dsh’yi yeniden başlatın. (CLI, masaüstü profiline yükleme yapamaz; bu profili uygulama yönetir.)

> dsh’nin pnpm’i, yayımlanmasının üzerinden 24 saat geçmemiş sürümleri atlar. Bir yayından hemen sonra sürümü ekleyin: `dsh-composer-plus@1.57.0`.

## Özellikler

<!-- BEGIN GENERATED FEATURES: edit docs/features.json, then run npm run build:readme -->

- <a id="feature-changespanel"></a>[Değişiklikler paneli](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-changespanel)
- <a id="feature-featureideas"></a>[Özellik fikirleri](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-featureideas)
- <a id="feature-contentsearch"></a>[İçerik araması](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-contentsearch)
- <a id="feature-turnrollback"></a>[Tur geri alma](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-turnrollback)
- <a id="feature-deletechat"></a>[Sohbeti sil](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-deletechat)
- <a id="feature-projectname"></a>[Yazma kutusunda proje adı](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-projectname)
- <a id="feature-inputhistory"></a>[Mesaj geçmişi](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-inputhistory)
- <a id="feature-plantoggle"></a>[Shift+Tab ile plan modu](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-plantoggle)
- <a id="feature-keepfocus"></a>[Mesaj alanında odağı koru](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-keepfocus)
- <a id="feature-longpaste"></a>[Uzun yapıştırmayı dosya yap](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-longpaste)
- <a id="feature-questionfit"></a>[Soru kartını pencereye sığdır](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-questionfit)
- <a id="feature-headerfit"></a>[Sohbet başlığını pencereye sığdır](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-headerfit)
- <a id="feature-windowsize"></a>[Pencere boyutunu hatırla](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-windowsize)
- <a id="feature-codextheme"></a>[Codex koyu tema](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-codextheme)
- <a id="feature-lightspinners"></a>[Hafif çalışma simgeleri](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-lightspinners)
- <a id="feature-uimotion"></a>[Arayüz animasyonları](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-uimotion)
- <a id="feature-subagentrunning"></a>[Başlıkta çalışan alt ajanlar](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-subagentrunning)
- <a id="feature-continuebutton"></a>[Tek tıkla devam](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-continuebutton)
- <a id="feature-resumeafterrestart"></a>[Yeniden açılışta sürdür](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-resumeafterrestart)
- <a id="feature-outageresume"></a>[AIProxy kesintisinden sonra sürdür](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-outageresume)
- <a id="feature-queuereorder"></a>[Kuyrukta sürükle bırak](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-queuereorder)
- <a id="feature-queueedit"></a>[Kuyruktaki mesajı yerinde düzenle](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-queueedit)
- <a id="feature-stopsendfirst"></a>[Durdurduktan sonra gönderilen önce gider](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-stopsendfirst)
- <a id="feature-copydeeplink"></a>[Oturum bağlantısını kopyala](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-copydeeplink)
- <a id="feature-copymessagelink"></a>[Mesaj bağlantısını kopyala](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-copymessagelink)
- <a id="feature-exportmarkdown"></a>[Sohbeti Markdown olarak dışa aktar](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-exportmarkdown)
- <a id="feature-copyprojectpath"></a>[Proje yolunu kopyala](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-copyprojectpath)
- <a id="feature-projectpin"></a>[Projeleri sabitle](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-projectpin)
- <a id="feature-projectpicker"></a>[Yeni sohbette proje arama](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-projectpicker)
- <a id="feature-defaultworkspace"></a>[Yeni oturum için varsayılan çalışma alanı](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-defaultworkspace)
- <a id="feature-findinchat"></a>[Sohbette bul](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-findinchat)
- <a id="feature-worktreechats"></a>[Sohbet başına dal](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-worktreechats)
- <a id="feature-mergedworktreecleanup"></a>[Birleştirilen çalışma ağaçlarını temizle](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-mergedworktreecleanup)
- <a id="feature-branchtree"></a>[Çalışma alanı ağacında dallar](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-branchtree)
- <a id="feature-nextprediction"></a>[Sonraki mesaj tahmini](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-nextprediction)
- <a id="feature-typingcompletion"></a>[Yazarken tamamla](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-typingcompletion)
- <a id="feature-promptimprove"></a>[İstemi iyileştir](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-promptimprove)
- <a id="feature-goalcheck"></a>[Hedef kontrolü](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-goalcheck)
- <a id="feature-goalcontinue"></a>[Hedef devamı](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-goalcontinue)
- <a id="feature-handoffchat"></a>[Yeni sohbette devam et](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-handoffchat)
- <a id="feature-contextbreakdown"></a>[Bağlam dökümü](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-contextbreakdown)
- <a id="feature-plannedsteps"></a>[Planlı adımlar](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-plannedsteps)
- <a id="feature-advisor"></a>[Danışman model](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-advisor)
- <a id="feature-turkishskill"></a>[Türkçe skill paketi](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-turkishskill)
- <a id="feature-untanglecodebase"></a>[Kod tabanını toparla](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-untanglecodebase)
- <a id="feature-protectedfiles"></a>[Korunan dosyalar](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-protectedfiles)
- <a id="feature-blockedcommands"></a>[Engellenen komutlar](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-blockedcommands)
- <a id="feature-taskboard"></a>[Görev panosu](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-taskboard)
- <a id="feature-pdos"></a>[Bugün ve görevler](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-pdos)
- <a id="feature-watchers"></a>[İzleyiciler](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-watchers)
- <a id="feature-durablejobs"></a>[Kalıcı işler](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-durablejobs)
- <a id="feature-loginrunner"></a>[Oturum açıldığında dsh’yi başlat](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-loginrunner)
- <a id="feature-virtualmemory"></a>[Damon sanal hafızası](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-virtualmemory)
- <a id="feature-assistant"></a>[Asistan](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-assistant)
- <a id="feature-assistantapart"></a>[Asistan sohbetlerden ayrı](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-assistantapart)
- <a id="feature-assistantchatview"></a>[Asistanda yalnız mesajlar](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-assistantchatview)
- <a id="feature-assistantcallouts"></a>[Asistan kutuları](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-assistantcallouts)
- <a id="feature-assistantfree"></a>[Asistan hep boşta](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-assistantfree)
- <a id="feature-assistantnotify"></a>[Asistan sohbet haberleri](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-assistantnotify)
- <a id="feature-assistanttodos"></a>[Asistan durum paneli](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-assistanttodos)
- <a id="feature-assistantautoqueue"></a>[Otomatik kuyruk incelemesi](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-assistantautoqueue)
- <a id="feature-assistantreplycards"></a>[Damon yanıt kartları](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-assistantreplycards)
- <a id="feature-projectmemory"></a>[Proje hafızası](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-projectmemory)
- <a id="feature-memoryhistory"></a>[Hafıza sürüm geçmişi](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-memoryhistory)
- <a id="feature-memoryexport"></a>[Hafızayı AGENTS.md dosyasına aktar](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-memoryexport)
- <a id="feature-memorysource"></a>[Hafıza girdisinin kaynak bağlantısı](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-memorysource)
- <a id="feature-memorycopy"></a>[Hafızayı başka projeye kopyala](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-memorycopy)
- <a id="feature-memorystale"></a>[Eskimiş hafıza girdilerini bul](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-memorystale)
- <a id="feature-memoryperchat"></a>[Bu sohbette hafızayı kullanma](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-memoryperchat)
- <a id="feature-memorysuggest"></a>[Otomatik hafıza önerileri](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-memorysuggest)
- <a id="feature-allowforchat"></a>[Sohbet boyunca izin](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-allowforchat)
- <a id="feature-rejectnote"></a>[Not ile reddet](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-rejectnote)
- <a id="feature-secretinput"></a>[Gizli değer girişi](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-secretinput)
- <a id="feature-quotereply"></a>[Yanıtta alıntıla](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-quotereply)
- <a id="feature-previewquote"></a>[Dosya önizlemesinden alıntıla](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-previewquote)
- <a id="feature-sidechat"></a>[Yan sohbet](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-sidechat)
- <a id="feature-diffcomments"></a>[Diff notları](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-diffcomments)
- <a id="feature-projectstatus"></a>[Proje durumu](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-projectstatus)
- <a id="feature-sessionbranch"></a>[Sohbet satırlarında Git dalı](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-sessionbranch)
- <a id="feature-markprojectread"></a>[Tümünü okundu işaretle](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-markprojectread)
- <a id="feature-activeprojectsfirst"></a>[Etkin projeler üstte](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-activeprojectsfirst)
- <a id="feature-recentprojects"></a>[Yakın zamanda aktif proje filtresi](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-recentprojects)
- <a id="feature-collapseprojects"></a>[Tüm projeleri daralt](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-collapseprojects)
- <a id="feature-statusorder"></a>[Duruma göre sıralama](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-statusorder)
- <a id="feature-notifications"></a>[Arka plan bildirimleri](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-notifications)
- <a id="feature-idleswitch"></a>[Boştayken bekleyen sohbeti aç](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-idleswitch)
- <a id="feature-nextwaiting"></a>[Sıradaki bekleyen sohbet](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-nextwaiting)
- <a id="feature-optionpicks"></a>[Seçenek düğmeleri](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-optionpicks)
- <a id="feature-approvebutton"></a>[Onayla düğmesi](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-approvebutton)
- <a id="feature-language"></a>[Uygulama dili](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-language)
- <a id="feature-mobileconnect"></a>[Mobil bağlantı (iPhone)](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-mobileconnect)
- <a id="feature-remotecomputers"></a>[Uzak bilgisayarlar](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-remotecomputers)
- <a id="feature-autoupdate"></a>[Otomatik güncellemeler](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-autoupdate)
- <a id="feature-featurefilter"></a>[Açık/kapalı filtresi](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-featurefilter)
- <a id="feature-categoryfilter"></a>[Kategori filtresi](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-categoryfilter)
- <a id="feature-issuereport"></a>[Issue bildir](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-issuereport)
- <a id="feature-backup"></a>[Yedekleme](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-backup)
- <a id="feature-autobackup"></a>[Otomatik yedekleme](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-autobackup)
- <a id="feature-sessiondoctor"></a>[Oturum günlüğü kontrolü](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-sessiondoctor)
- <a id="feature-rescueconsole"></a>[Kurtarma konsolu](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-rescueconsole)
- <a id="feature-agentprofiles"></a>[Ajan profilleri](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-agentprofiles)
- <a id="feature-auditlog"></a>[İşlem denetim günlüğü](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-auditlog)
- <a id="feature-diagnostics"></a>[Tanılama](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-diagnostics)
- <a id="feature-turnduration"></a>[Yanıt süresi](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-turnduration)
- <a id="feature-instructioncheck"></a>[Talimat dosyası denetimi](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-instructioncheck)
- <a id="feature-lostrulewarning"></a>[Kayıp kural uyarısı](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-lostrulewarning)
- <a id="feature-reviewlock"></a>[İnceleme kilidi](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-reviewlock)

<!-- END GENERATED FEATURES -->

Düğmeler, araç ipuçları, uyarılar ve bildirimler seçili dsh dilini kullanır (aşağıdaki Uygulama dili bölümüne bakın).

## Ayarlar

Her özelliği ayrı ayrı açıp kapatabilirsiniz: dsh **Ayarlar → Composer Plus**. Her satırda küçük bir ekran görüntüsü vardır. Büyük önizleme için üzerine gelin, tam boyutta açmak için tıklayın (`Esc` kapatır). Üstteki **Özellik ara** kutusu sayfayı ada veya açıklamaya göre süzer (her dilde; büyük/küçük harf ve aksan fark etmez). `Esc` kutuyu temizler. Yanındaki **Tümü**, **Açık** ve **Kapalı**; tüm özellikleri, yalnız açık olanları ya da yalnız kapalı olanları gösterir (bu düğmeleri gizlemek için **Açık/kapalı filtresi** anahtarını kapatın). Onlardan sonraki **Kategori** menüsü yalnız dsh’nin bir bölümündeki özellikleri gösterir, örneğin **Yazma alanı ve kuyruk** (menüyü gizlemek için **Kategori filtresi** anahtarını kapatın). Her satırda bir anahtar ve kısa bir açıklama vardır. Satır adının yanındaki küçük **?**, o özelliğin satırını dsh’nin arayüz dilindeki [özellik sayfasında](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md) açar. Değişiklikler yeniden başlatma gerekmeden hemen uygulanır ve o cihazda hatırlanır. Şu 14 özellik dışında her şey varsayılan olarak açıktır: **Mobil bağlantı (iPhone)**, **Uzak bilgisayarlar**, **Yazarken tamamla**, **Çalışma alanı ağacında dallar**, **Otomatik yedekleme**, **Danışman model**, **Codex koyu tema**, **Uzun yapıştırmayı dosya yap**, **Oturum açıldığında dsh’yi başlat**, **Birleştirilen çalışma ağaçlarını temizle**, **Ajan profilleri**, **İşlem denetim günlüğü**, **Talimat dosyası denetimi** ve **İnceleme kilidi**. Kapattığınız bir anahtar kapalı kalır. İşi Host’ta çalışan her özelliğin anahtarını dsh’nin Host’u saklar, bu yüzden o anahtar her pencerede geçerlidir ve yeniden başlatmadan sonra da korunur. **Sonraki mesaj tahmini**, **Yazarken tamamla**, **İstemi iyileştir** ve **Hedef kontrolü** için seçilen **Model** ile **Sohbet boyunca izin** için seçilen **Süre sınırı** da Host’ta saklanır (**Yazarken tamamla** için varsayılan: **Sonraki mesaj tahminiyle aynı**; **İstemi iyileştir** ve **Hedef kontrolü** için varsayılan: **Sohbetin modeliyle aynı**; **Süre sınırı** için varsayılan: 1 saat). **İçerik araması** yalnızca dsh yeniden başladıktan sonra değişir (dsh bu ayarı açılışta okur). O zamana kadar satırında **Bu değişikliğin geçerli olması için dsh’yi yeniden başlatın.** yazar.

<p align="center"><img src="docs/images/settings.webp" width="720" alt="Ayarlar → Composer Plus: özellik araması, dil seçici, güncelleme satırı ve her özellik için bir anahtar; üzerine gelince ekran görüntüsü önizlemesi"></p>

### Uygulama dili

**Ayarlar → Composer Plus → Uygulama dili** bölümünü açın ve **Sistem dili** ya da 13 dilden birini seçin:

English · 中文 · Türkçe · Español · Português (Brasil) · Français · Deutsch · Русский · 日本語 · 한국어 · Bahasa Indonesia · Tiếng Việt · हिन्दी

<p align="center"><img src="docs/images/language-tr.webp" width="720" alt="Türkçeye geçirilmiş DeepSeek Harness arayüzü"></p>

Uygulamanın tamamı hemen yeni dile geçer. Seçim, dsh’nin kendi kayıtlı `locale.preference` ayarıdır (Genel → Dil ile aynı ayar). Bu yüzden yeniden başlatmadan sonra da korunur. **Sistem dili** bu seçimi temizler: masaüstü uygulaması işletim sisteminin dilini, web arayüzü tarayıcının dilini kullanır. Desteklenmeyen bir dil için İngilizce kullanılır. Eklentiyi yüklemek, daha önce seçtiğiniz bir dili hiçbir zaman değiştirmez.

Her dil paketinde 6.845 metin vardır: dsh `0.2.2-rc.5`, `0.2.3-alpha.2` ve `0.2.3-alpha.3` sürümlerinin tüm arayüz metinleri (sohbetler, kenar çubuğu, ayarlar, onaylar, zamanlamalar, dosya önizlemeleri, eklenti yöneticisi, eklenti pazarı), eklentinin kendi denetimleri ve popüler [dsh-rewind](https://github.com/SiriLee/dsh-rewind) eklentisi. Çevrilmeyenler: mesajlarınız, model çıktısı, kod, eğik çizgi komutlarının adları (`/plan`, `/compact`), sağlayıcıya ait etiketler (örneğin `High` akıl yürütme düzeyi), diğer eklentilerin metinleri ve masaüstü uygulamasının yerel menüleri/güncelleme pencereleri (dsh bunları yalnızca İngilizce/Çince sunar). Daha yeni bir dsh sürümünün eklediği metinler, paketler güncellenene kadar İngilizce görünür. Bir dili başka bir eklenti zaten sağlıyorsa o dil için o eklentinin metinleri kullanılır. dsh 0.2.2’den itibaren dsh 日本語, Español, Français, Deutsch ve Русский dillerini kendisi sunar: bu dillerde dsh’nin kendi metinleri kullanılır, paket yalnızca eklentinin metinlerini ekler (Português (Brasil), dsh’nin Português dilinin yanında ayrı bir dil olarak kalır).

## Klavye kısayolları

| Tuş | Nerede | İşlem |
|---|---|---|
| `↑` / `↓` | boş mesaj alanı | önceki / sonraki gönderilen mesaj |
| `Shift+Tab` | mesaj alanı | `/plan ` ekle/kaldır ya da plan modundan çık |
| `↑` / `↓` | odaklanmış kuyruk tutamacı | sıradaki mesajı taşı |
| `Esc` | sürüklerken | taşımayı iptal et |
| `→` / `←` | Özellik fikirleri sayfası | üstteki kartı geliştir / atla |
| `↓` | Özellik fikirleri sayfası | üstteki kartı projenin Sonra listesine kaydet |
| `↑` | Özellik fikirleri sayfası | üstteki kartı plan olmadan hemen uygula |
| `Z` | Özellik fikirleri sayfası | son atlanan kartı geri getir |
| `Enter` | yeni sohbetin proje menüsü, arama kutusu | ilk eşleşmeyi seç |
| `↑` / `↓` | yeni sohbetin proje menüsü | görünen projeler arasında gez |
| `Esc` | yeni sohbetin proje menüsü, arama kutusu | aramayı temizle (menüyü kapatmak için yeniden basın) |
| `Tab` | tahmin gösteren boş mesaj alanı | tahmini mesaj alanına koy |
| `Tab` | imleçten sonraki gri tamamlama | tamamlamayı mesaja ekle |
| `Esc` | tahmin gösteren boş mesaj alanı | tahmini gizle |
| `Cmd/Ctrl+Z` | mesaj alanı, **İstemi iyileştir** kullanıldıktan sonra | yazdığınız metni geri getir |
| `Esc` | mesaj alanı, **İstemi iyileştir** çalışırken | iyileştirmeyi iptal et |
| `Enter` / `Esc` | kuyruktaki mesaj düzenleyicisi | düzenlemeyi kaydet / iptal et |
| Mac’te `Cmd+F`, Windows ve Linux’ta `Ctrl+F` | açık sohbet | **Sohbette bul** kutusunu aç |
| `Enter` / `Shift+Enter`, `↓` / `↑` | **Sohbette bul** kutusu | sonraki / önceki eşleşme |
| `Esc` | **Sohbette bul** kutusu | kutuyu kapat |
| Mac’te `Cmd+Shift+E`, Windows ve Linux’ta `Ctrl+Shift+E` | dsh'nin her yerinde | **Sıradaki bekleyen sohbet** açılır (dsh'nin Klavye kısayolları sayfasında değiştirilebilir) |
| Mac’te `Cmd+Shift+K`, Windows ve Linux’ta `Ctrl+Shift+K` | dsh'nin her yerinde | **Görev panosu** açılır (dsh'nin Klavye kısayolları sayfasında değiştirilebilir) |
| `1`–`9` | dsh'nin soru kartı, yanıt alanında değil | o seçeneği seç (**Seçenek düğmeleri**) |

Açık bir `/` veya `@` menüsü bu tuşları kendisi kullanır.

## Uyumluluk

dsh `0.2.2-rc.5`, `0.2.3-alpha.2`, `0.2.3-alpha.3`, `0.3.0-rc.2`, `0.3.0-rc.5` ve `0.4.0-alpha.1` (web) üzerinde test edildi. Masaüstü uygulaması bu sürümde test edilmedi. CI, testleri her push’ta çalıştırır. `0.3.0-rc.5` ve `0.4.0-alpha.1` üzerinde (2026-12-24) 107 tarayıcı testinden 103’ü geçti. Kalan 4 test `0.3.0-rc.4`’te de başarısız oluyor.

## Gizlilik ve güvenlik

- **Devam et:** kimlik doğrulamalı yerel uç nokta, yalnızca kesintiye uğrayan son turu sürdürür. Eski veya yinelenen istekleri reddeder ve mevcut onay kancalarını korur. Yeni bir kullanıcı mesajı göndermez.
- **Yeniden açılışta sürdür:** varsayılan olarak açıktır. **Ayarlar → Composer Plus** içinden kapatabilirsiniz. Host tarafı yalnızca sohbet kimliklerini ve başlangıç zamanlarını `$DSH_HOME/storages/dsh-composer-plus/resume.json` dosyasında saklar (yalnızca sahibin erişebildiği izinlerle). Bu dosya bilgisayarınızdan çıkmaz. Bir sohbeti yalnızca dsh’nin kendi günlüğü, son turu sizin değil dsh’nin durdurduğunu gösteriyorsa sürdürür. Onaylar ve Otomatik inceleme, sürdürülen tura her zamanki gibi uygulanır. Bu tur, sohbetin modelini çağırır.

- **Değişiklikler paneli:** git, bilgisayarınızda salt okunur olarak, sohbetin kendi klasöründe ve dsh’nin kimlik doğrulamalı `/api` kanalı üzerinden çalışır. Hiçbir zaman commit, stage veya fetch yapmaz. Yalnızca git’in kendisinin listelediği yolları gösterir. Ağaç en çok 1000 yerel ve uzak dalı listeler. Bir dalın en yeni 300 commit’ini gösterir: yalnızca ilk ebeveyn çizgisini izler, yani bir merge commit’i getirdiği commit’lerin yerini tutar. Hiçbir zaman dal değiştirmez (checkout yapmaz). **Bu sohbet**, dosya araçlarının yazdığı dosyaları sohbetin kendi günlüğünden okur. Bu dosyaları, hemen silinen geçici bir klasörde sohbetin Tur geri alma anlık görüntüsüyle karşılaştırır. Deponuza ya da anlık görüntülerin ayrı deposuna hiçbir şey yazmaz.
- **Özellik fikirleri:** siz **Özellik öner** düğmesine tıklayana kadar hiçbir şey çalışmaz. Sonra Host tarafı yalnızca sohbetin kendi klasörünü okur (tarayıcı hiçbir zaman yol göndermez). Okunanlar şunlardır: üst düzey öğelerin adları; README, AGENTS.md ve manifest dosyasının (`package.json`, `pyproject.toml`, `Cargo.toml`, `go.mod`, …) ilk 6 kB’ı, README’nin geri kalanının ana hatları (başlıklar, tablo satırları, liste öğeleri; en çok 6 kB) ve son commit’lerin başlıkları (`git log --format=%s`, en çok 6 kB). Toplam en çok 28 kB’tır. `.env*` dosyalarını, anahtar dosyalarını ve `node_modules` gibi klasörleri atlar. Yalnızca klasörün içinde kalan normal dosyaları okur: klasörün dışını gösteren bir sembolik bağlantı, bir FIFO veya bir aygıt atlanır. Bu özet, dsh’nin kendi sağlayıcı ayarları üzerinden sohbetin kullandığı modele tek bir istek olarak gider. Hiçbir sohbete eklenmez. Projeye hiçbir şey yazılmaz. Sağa kaydırılan bir fikir, plan modunda yeni bir sohbet başlatır. Bu yüzden onaylar ve plan incelemesi her zamanki gibi uygulanır. **Hemen uygula**, sohbeti plan modu olmadan başlatır: model dosyaları hemen değiştirebilir. Sohbetin her zamanki onayları ve Otomatik inceleme uygulanır. Sonraya saklanan fikirler (başlık, özet, gerekçe, efor), projenin klasör yoluyla birlikte dsh ana klasöründeki `storages/dsh-composer-plus/later.json` dosyasında saklanır (yalnızca sahibin erişebildiği dosya). Projeye hiçbir şey gitmez. Önerilen fikirlerin geçmişi (başlık, özet, gerekçe, efor, tarih, başlatılıp başlatılmadığı) aynı biçimde `storages/dsh-composer-plus/idea-history.json` dosyasında saklanır. Proje başına en çok 200 fikir tutulur (önce en eskiler silinir). Bu fikirlerin başlıkları, o projedeki bir sonraki **Özellik öner** ya da **Öneri getir** isteğiyle modele gider. **Öneri getir** sayfası aynı özeti aynı şekilde, yalnızca siz **Öneri getir** düğmesine tıkladığınızda gönderir.
- **İçerik araması:** sohbetlerinizde yeni bir kod arama yapmaz. Eklenti yalnızca dsh’nin kendi mesaj dizinini (SQLite FTS5, `dsh-session-query-sqlite`) açar ve ona bir dosya verir: `$DSH_HOME/cache/composer-plus/session-search.db` (dosyaya ve klasöre yalnızca sahibi erişebilir). Dosya, kullanıcı ve asistan mesajlarınızın metnini içerir. Bu yüzden `$DSH_HOME/sessions` içindeki sohbet günlükleri kadar özeldir. Hiçbir veri bilgisayarınızdan çıkmaz. Dosya, dsh’nin yeniden oluşturabileceği bir kopyadır: dsh kapalıyken onu silebilirsiniz. Anahtar `$DSH_HOME/storages/dsh-composer-plus/content-search.json` dosyasındadır.
- **Tur geri alma:** Host, her mesajınızdan önce sohbetin klasörünün bir git anlık görüntüsünü alır ve bunu kendi ayrı deposunda saklar: `$DSH_HOME/cache/composer-plus/rollback/<chat>.git` (yalnızca sahibin erişebildiği klasör). Bu depo, o klasörde git’in gördüğü dosyaların kopyalarını tutar (yok sayılan dosyaları tutmaz). Bu yüzden proje kadar özeldir. Deponuzun nesnelerini okur (git’te zaten olanların kopyasını almaz). Deponuzun index’ine, `HEAD`’ine, dallarına, etiketlerine, stash’ine veya yapılandırmasına hiçbir zaman yazmaz. git’in orada yaptığı tek değişiklik, yeniden kullandığı nesne dosyalarının zaman damgasını yenilemektir (bu, `git gc` ile temizlenmelerini geciktirir). Dosyalarla geri alma, yalnızca sohbetin klasöründeki normal dosyalara yazar. Sembolik bağlantıları, kanalları (pipe) ve klasörün dışındaki her şeyi atlar. Hiçbir veri bilgisayarınızdan çıkmaz. Bu ayrı depoyu dsh kapalıyken silebilirsiniz (bu durumda yeni mesajlar gelene kadar geri alma yalnızca sohbet için çalışır). **Sohbeti sil**, sohbetin ayrı deposunu da siler. Anahtar `$DSH_HOME/storages/dsh-composer-plus/rollback.json` dosyasındadır. Dosyalarla geri alma, dosyaların geri almadan hemen önceki hâlini de **Yeniden uygula** için saklar (aynı ayrı depoda, `refs/r/…`). Yeniden uygulanan geri almalar `$DSH_HOME/storages/dsh-composer-plus/redone.json` dosyasında listelenir (yalnızca sahibin erişebildiği dosya).
- **GitHub’da issue aç** (Özellik fikirleri → **Sonra** listesi): yalnızca siz tıkladığınızda çalışır. Host tarafı, sohbetin klasöründe sizin kendi GitHub CLI aracınızı (`gh issue create`) fikrin kayıtlı başlığı ve özetiyle (ve neden önemli olduğuyla) çalıştırır. `gh` kendi oturumunu ve klasörün GitHub uzak deposunu (remote) kullanır. Bu yüzden issue sizin hesabınızla o depoda açılır ve GitHub onu o depoyu görebilen herkese gösterir. dsh, başlattığı komutlardan adı token’a benzeyen değişkenleri kaldırır. `gh` aracına `GH_TOKEN` ya da `GITHUB_TOKEN` ile bir token verdiyseniz eklenti `gh` aracına yalnızca bu değişkenleri geçirir. Issue bağlantısı, fikirle birlikte `later.json` dosyasında saklanır.
- **Issue bildir** (Ayarlar → Composer Plus → **Issue bildir…** ya da bir sohbetin **…** menüsü → **Composer Plus için issue bildir…**): siz tıklayana kadar hiçbir şey çalışmaz. **Taslak yaz**, yalnızca türü ve yazdığınız metni (sohbeti ve projeyi değil) tek bir çağrıyla dsh’nin varsayılan modeline gönderir. Host tarafı Composer Plus, dsh ve işletim sistemi sürümlerini içeren bir satır ekler ve kullanıcı klasörünüzün yolunun yerine `~` yazar. **Issue aç**, kendi GitHub CLI aracınızı (`gh issue create --repo furkancak1r/dsh-composer-plus`) kendi `gh` oturumunuzla çalıştırır. Bu yüzden issue herkese açıktır ve GitHub hesabınızı gösterir. Anahtara, token’a ya da parolaya benzeyen metin reddedilir ve Mac’inizden çıkmaz.
- **Bu dosyayı değiştiren sohbetler** (Değişiklikler, bir dosyanın "…" menüsü): Host tarafı, klasörü aynı depoda olan sohbetlerin günlüklerini dsh’nin sakladığı biçimiyle okur ve her sohbetin başlığını, zamanı ve isteğin ilk satırını döndürür. Dosyanın kendisini hiçbir zaman açmaz.
- **Sohbet satırlarında Git dalı:** Host tarafı, bir tur başlarken ve biterken sohbetin klasöründe `git branch --show-current` komutunu (salt okunur) çalıştırır. Yalnızca sohbet kimliğini, dal adını ve zamanı `$DSH_HOME/storages/dsh-composer-plus/session-branches.json` dosyasında saklar (yalnızca sahibin erişebildiği dosya, en yeni 2000 sohbet). Anahtar, onun yanındaki `branches.json` dosyasındadır.
- **Sohbette bul** yalnızca sayfada çalışır: sayfanın gösterdiği metni okur ve hiçbir şey göndermez.
- **Sohbeti Markdown olarak dışa aktar:** Host tarafı yalnızca sohbetin kendi günlüğünü okur (dsh’nin gösterdiği mesajların aynısı) ve bunları sayfaya verir. Hiçbir proje dosyasını okumaz ve ağ üzerinden hiçbir şey göndermez. Markdown metni yalnızca panonuza ya da kaydettiğiniz dosyaya gider.
- **Sohbeti sil:** sohbetin kendi günlük klasörlerini (`$DSH_HOME/sessions/<project>/<chat>`) Çöp Sepeti’ne taşır. Proje klasörüne dokunmaz.
- **Sohbet boyunca izin:** izinler, verildikleri zamanla birlikte `$DSH_HOME/storages/dsh-composer-plus/chat-grants.json` dosyasında saklanır (yalnızca sahibin erişebildiği izinlerle). Bir izin, tek bir sohbetteki tek bir aracı süre sınırı dolana kadar kapsar (varsayılan olarak 1 saat). O araç yazabiliyorsa izin her türlü yazmayı da kapsar. İzni başlıktaki etiketten kaldırın.
- Otomatik inceleme yine her çağrıda çalışır. İnceleme hataları hiçbir zaman otomatik olarak onaylanmaz.
- **Mobil bağlantı:** siz açana kadar kapalıdır. Açıkken Host tarafı Tether ağ geçidini çalıştırır. Ağ geçidinde iki bölüm vardır: 19390 numaralı portta yalnızca Wi-Fi alt ağınızı ve tailnet’inizi (100.64.0.0/10) kabul eden HTTPS ve `127.0.0.1:19391` adresinde bir eşleştirme sayfası (yalnızca bu Mac). Bir telefonun eşleşmesi için QR kodundan tek kullanımlık bir kod (5 dakika geçerli) ve sizin Mac’te **Approve** ile onay vermeniz gerekir. Telefon, ağ geçidinin sertifikasını sabitler (pinning). Mac, her telefonun token’ının yalnızca bir özetini (hash) tutar (30 gün; kullanıldıkça yenilenir). **Remove** o telefonun bağlantılarını hemen kapatır. Telefonlar yalnızca izin listesindeki dsh yöntemlerini çağırabilir (sohbetler, istemler, ekler, eğik çizgi komutları, onaylar, sorular, modeller, ajanlar, hedefler). Ayarları, kimlik bilgilerini, dosya tarayıcısını veya terminali çağıramaz. "Tailscale only" yerel ağdan gelen her bağlantıyı reddeder ve zaten açık olan bağlantıları da kapatır. Erişim günlüğü en yeni 200 bağlantı denemesini (zaman, IP adresi, cihaz adı, izin verildi ya da reddedildi ve nedeni) `access.json` dosyasında tutar. Günlükte hiçbir zaman bir token ya da eşleştirme kodu bulunmaz. Veriler: `$DSH_HOME/storages/dsh-composer-plus/mobile/` (yalnızca sahibin erişebildiği dosyalar). Ayrıntılar: [tether/README.md](tether/README.md).
- **Uzak bilgisayarlar:** siz her Mac’te ayrı ayrı açana kadar kapalıdır. **Diğer bilgisayarların bu Mac’i açmasına izin ver** ikinci bir HTTPS portu (19392) açar. Bu port yalnızca bu Mac’in Tailscale adresindedir (Wi-Fi’da değildir, Bonjour ile duyurulmaz). Başka bir Mac’in bağlanması için tek kullanımlık bir eşleştirme bağlantısı (5 dakika geçerli), eşleşen sertifika (sabitlenmiş) ve sizin **Onayla** ile onay vermeniz gerekir. Bu Mac, o bilgisayarın token’ının yalnızca bir özetini (hash) tutar. Eşleştirilmiş bir bilgisayar, bu Mac’teki dsh’yi tam olarak denetler, sanki siz burada kullanıyormuşsunuz gibi: sohbetleri, modelleri, araçları, dosyaları ve terminali. Bilgisayarı Ayarlar panelinden kaldırdığınızda bağlantıları hemen kapanır. Başka bir Mac’i açan Mac, o bilgisayarın token’ını `$DSH_HOME/storages/dsh-composer-plus/computers.json` dosyasında tutar (yalnızca sahibin erişebildiği dosya). Seçtiğiniz her bilgisayar için `127.0.0.1` üzerinde bir aktarıcı (relay) açar. Sayfa tek kullanımlık bir bağlantı alır (60 saniye geçerli). Aktarıcı yalnızca kendi sayfasını kabul eder (kendi adresini; başka bir siteyi kabul etmez). Bu penceredeki diğer Mac’in sayfası, bu Mac’in bilgisayarlarının adlarını ve durumlarını okuyabilir (adresini ve token’ını okuyamaz). Bu pencereyi onlar arasında değiştirebilir. Bilgisayar ekleyemez, yeniden adlandıramaz, kaldıramaz ve bu Mac’in ayarlarını değiştiremez.
- **Güncellemeler:** Host tarafı en son sürümü `api.github.com` adresine, o sürümün kendisini de `registry.npmjs.org` adresine sorar. Size veya sohbetlerinize ait hiçbir bilgi gönderilmez. Yükleme, dsh’nin eklenti yöneticisiyle yapılır (`pnpm add dsh-composer-plus@<version>`; dsh 0.2.1 yüklü bir eklenti için bunu reddederse `pnpm add https://registry.npmjs.org/dsh-composer-plus/-/dsh-composer-plus-<version>.tgz` kullanılır ve profil bundan sonra bu URL’yi eklentinin kaynağı olarak listeler). Bu yüzden dsh’nin kendi kayıt defteri, betik ve sürüm uyumluluğu denetimleri uygulanır. Ön sürüm etiketleri ve daha eski sürümler hiçbir zaman yüklenmez.
- **Türkçe skill paketi:** varsayılan olarak açıktır ve yalnız uygulama dili Türkçe iken çalışır: tarayıcı, dsh’nin arayüz dilini Host tarafına bildirir. Sonra Host tarafı en çok günde bir kez `api.github.com` adresine `yucezerey/turkish-anti-ai-skill` deposunun en yeni commit’ini ve dosya listesini sorar, değişen Markdown dosyalarını `raw.githubusercontent.com` adresinden indirir. Her güncelleme denetiminde olduğu gibi GitHub IP adresinizi görür; sizinle ya da sohbetlerinizle ilgili hiçbir bilgi gönderilmez. Yalnız `skills/turkish-anti-ai-skill/` klasöründeki normal `.md` dosyaları tutulur (en çok 20 dosya ve 1 MB) ve her dosya GitHub’ın dosya listesindeki kimliğiyle eşleşmelidir. Kopya `$DSH_HOME/cache/composer-plus/turkish-skill/<commit>` klasöründedir (yalnız sahibi erişir) ve dsh’nin skill listesine eklenir; paketin hiçbir betiği çalışmaz. Anahtar ve son bildirilen dil `$DSH_HOME/storages/dsh-composer-plus/turkish-skill.json` dosyasındadır. Kapatınca skill kaldırılır ve kopya silinir.
- **Kullanım sayımı:** Host tarafı GitHub'dan, kurulu sürümün release'indeki iki küçük dosyayı ister (`github.com/furkancak1r/dsh-composer-plus/releases/download/v<version>/<file>`): `active.txt` dosyasını günde bir kez, `installed.txt` dosyasını her dsh ana klasörü için yalnız bir kez. GitHub bu istekleri dosya başına sayar. Böylece geliştirici yalnız şunu görür: o gün her sürümün kaç kopyası `active.txt` istedi ve toplam kaç kopya `installed.txt` istedi (kopya sayısı). İstekte kimlik, çerez ya da size veya sohbetlerinize ait bir veri yoktur. Her güncelleme denetiminde olduğu gibi GitHub IP adresinizi görür. Son `active.txt` isteğinin günü `$DSH_HOME/storages/dsh-composer-plus/active.json` dosyasında tutulur. `installed.txt` isteğinin sayıldığını gösteren işaret `$DSH_HOME/storages/dsh-composer-plus/installed.json` dosyasında tutulur. Bu deponun git kopyası ve adı değiştirilmiş bir kopya istek göndermez. Bu sayım için bir anahtar yoktur.
- **Sonraki mesaj tahmini:** varsayılan olarak açıktır. Bu model çağrılarını durdurmak için özelliği **Ayarlar → Composer Plus** içinden kapatın. Biten her turdan sonra Host tarafı, sohbetteki kendi mesajlarınızı ve ajanın metin yanıtlarını seçilen modele gönderir (siz başka bir model seçmediyseniz dsh’nin varsayılan modeli). Araç çıktısı, gizli bağlam ve akıl yürütme metni gönderilmez. En çok yaklaşık 6.000 karakter (en yeni kısım) gider. İstek, dsh’nin kendi sağlayıcı ayarları üzerinden tek bir istek olarak gider. Sohbete hiçbir şey kaydedilmez: tahmin sohbet geçmişine eklenmez. Anahtar ve model seçimi `$DSH_HOME/storages/dsh-composer-plus/predict.json` dosyasındadır (yalnızca sahibin erişebildiği dosya).
- **Yazarken tamamla:** siz açana kadar kapalıdır. Açıkken, yazarken her duraklamada Host tarafı o ana kadar yazdığınız metni, sohbetteki kendi mesajlarınızı ve ajanın metin yanıtlarını **Yazarken tamamla** için seçilen modele (varsayılan olarak **Sonraki mesaj tahmini** modeline) gönderir. Araç çıktısı, gizli bağlam ve akıl yürütme metni gönderilmez. Sohbetten en çok yaklaşık 3.000 karakter gider. Daha yeni bir duraklama eski isteği durdurur. Sohbete hiçbir şey kaydedilmez. Anahtar `$DSH_HOME/storages/dsh-composer-plus/complete.json` dosyasındadır (yalnızca sahibin erişebildiği dosya).
- **İstemi iyileştir:** siz sihirli değneğe tıklayana kadar hiçbir şey çalışmaz. Sonra Host tarafı, **İstemi iyileştir** için seçilen modele (varsayılan olarak sohbetin kendi modeline) tek bir istek gönderir. İstekte şunlar vardır: taslağınız; sohbetteki kendi mesajlarınız ve ajanın metin yanıtları (en çok yaklaşık 6.000 karakter, en yeni kısım); **Özellik fikirleri** ile aynı proje özeti (aynı dosya kurallarıyla: `.env*` dosyaları ve anahtar dosyaları okunmaz, klasörün dışını gösteren sembolik bağlantılar ve FIFO’lar atlanır); `git status` komutunun değişmiş olarak listelediği yollar ve adı taslağınızla ortak sözcük içeren en çok 30 izlenen veya izlenmeyen (yok sayılmayan) yol. Araç çıktısı, gizli bağlam, akıl yürütme metni ve geri alınan mesajlar gönderilmez. Bu özet dışında hiçbir dosya içeriği gönderilmez. Sohbete ve projeye hiçbir şey yazılmaz: yanıt yalnızca mesaj alanındaki taslağınızın yerine geçer ve göndermeye siz karar verirsiniz. Model seçimi `$DSH_HOME/storages/dsh-composer-plus/improve.json` dosyasındadır (yalnızca sahibin erişebildiği dosya). **Proje hafızası** açıksa (ve bu sohbette kapatılmadıysa) aynı istek hafıza notlarınızdan (proje ve genel hafıza) en çok yaklaşık 4.000 karakter de içerir: önce taslağınızla ortak sözcük içeren notlar, sonra en yeniler. Anahtar, token ya da parolaya benzeyen bir not ya da sohbet mesajı dışarıda kalır; `Gizli` adlı bir klasörün altındaki hiçbir şey okunmaz ve gönderilmez.
- **Hedef kontrolü:** yalnızca ajan otomatik bir turda bir `/goal` hedefini tamamlandı olarak işaretlediğinde (ya da siz **Şimdi çalıştır** düğmesine tıkladığınızda) çalışır. Host tarafı test komutunu sohbetin klasöründe, sohbetin korumalı alan moduyla çalıştırır (dsh’nin kendi `bash` aracı gibi: aynı dosya erişimi politikası; bu korumalı alan başlayamazsa test çalışmaz ve kontrol başarısız olur). Komutu bulmak için yalnızca `package.json`, `Makefile`, `Cargo.toml`, `go.mod`, `pyproject.toml` ve `pytest.ini` dosyalarını, klasörün içindeki normal dosyalar olarak okur (klasörün dışını gösteren sembolik bağlantılar ve FIFO’lar okunmaz). Sonra **Hedef kontrolü** için seçilen modele (varsayılan olarak sohbetin kendi modeline), araç içermeyen tek bir istek gönderir. İstekte şunlar vardır: hedef; hedef başladığından beri sohbet (mesajlarınız, ajanın yanıtları, 1.000 karaktere kısaltılmış araç çağrıları ve her araç sonucunun son 2.000 karakteri; akıl yürütme metni ve geri alınan adımlar yoktur; en çok yaklaşık 60.000 karakter, en yeni kısım); `git status --short` çıktısı ve test çıktısının sonu. Araç çıktısı ajanın okuduklarını içerebilir. Bu yüzden bu istek, sohbetin kendisi gibi, dosyalarınızın parçalarını içerebilir. Sohbete ve projeye hiçbir şey yazılmaz. Test komutunuz, sınırlar, son sonuç (çıktısının sonuyla) ve model seçimi `$DSH_HOME/storages/dsh-composer-plus/goal-check.json` dosyasındadır (yalnızca sahibin erişebildiği dosya, en yeni 500 sohbet).
- **Yeni sohbette devam et:** siz tıklayana kadar hiçbir şey çalışmaz. Sonra Host tarafı sohbeti (Hedef kontrolü'nün okuduğu gibi: akıl yürütme yok, geri alınan adımlar yok) sohbetin kendi modeline gönderir ve notu gösterir; yalnız **Yeni sohbet başlat** yeni bir sohbet açar. Projeye hiçbir şey yazılmaz.
- **Bağlam dökümü:** Host'ta yalnız sohbet günlüğünü okur; model çağrısı yapmaz, proje dosyası okumaz.
- **Görev panosu:** pano, bu penceredeki dsh'nin kendi listelerinden dsh'nin kendi sohbetlerini gösterir; kendi sohbet verisi eklemez. **Yeni görev**, dsh'nin kendi yeni sohbetini açar ve ilk mesajı dsh'nin mesaj alanına siz yazarsınız. Bu yüzden onaylar, sandbox ve sohbetin modeli her zamanki gibi uygulanır. Host tarafı o sohbetin ilk mesajını kartın istemi olarak tutar ve onu (ilk 4.000 karakterini, başka hiçbir şeyi) araç olmadan bir istekle daha o sohbetin modeline gönderir ve en çok 3 etiket ister. Her görevin istemi, etiketleri ve başlama zamanı `$DSH_HOME/storages/dsh-composer-plus/board-chats.json` dosyasında tutulur (yalnız sahibinin okuyabildiği dosya, en yeni 2.000 görev). **×** ya da **Tümünü temizle** ile panodan kaldırdığınız sohbetlerin kimlikleri de bu dosyada tutulur (en yeni 5.000 sohbet); anahtar, yanındaki `board-switch.json` dosyasındadır. Hiçbir proje klasörüne bir şey yazılmaz. **Yanıtla**, yanıtınızı dsh'nin kendi bekleyen isteğine, sohbetin kendi kartının yaptığı gibi gönderir. Önceki sürümlerin eski görev listesi (`board.json`) diskte olduğu gibi kalır ve okunmaz. **Üzerine gelince ilerleme**, sohbetin kaydını bu Mac'te okur. **Hızlı (AI’sız)** ile (varsayılan) hiçbir şey gönderilmez. **AI özeti** ile, çalışan bir kartın ilerleme kutusu açıkken (ya da Tether'ın panosu açıkken, en çok 8 çalışan kart için) Host tarafı o sohbetin en yeni kısmını (en çok yaklaşık 6.000 karakter: sizin mesajlarınız, ajanın metin yanıtları, araç çağrıları ve sonuçlarının son kısmı; akıl yürütme ve geri alınan mesajlar yok) araçsız tek bir istekle sohbetin modeline gönderir. Yalnız sohbette yeni bir adım olunca yeniden gönderir; her sohbet için en sık 20 saniyede bir. Not yalnız bellekte tutulur; ayar, `$DSH_HOME/storages/dsh-composer-plus/board-progress.json` dosyasındadır (yalnız sahibinin okuyabildiği dosya).
- **Asistan:** asistan sohbeti `~/Assistant` içindeki sıradan bir dsh sohbetidir. Model istekleri her sohbetteki gibi dsh'nin varsayılan modeline gider. Araçları bu Mac'teki öteki sohbetlerinizin kayıtlarını okur (başlık, proje, durum ve chat_read ile son mesajlar) ve bunları o modele yalnız model bir araç çağırınca verir. Bir sohbete mesaj göndermek, sohbet açmak, durdurmak ve arşivlemek onayınızı bekler. İki istisna vardır. **Otomatik kuyruk incelemesi** (varsayılan olarak açık), kuyruktaki bir görev için Composer Plus'ın onay kartı olmadan sohbet açar. dsh'nin kendi onayları yine geçerlidir ve canlıya alma işine benzeyen bir görev bu yolla başlamaz. Asistan sohbeti dsh'nin Otomatik inceleme erişim modundaysa bu kart yerine Otomatik inceleme karar verir. Kuyruk `assistant-auto-queue.json` dosyasında durur (yalnız sahibi okuyabilir). Sohbet kimliği `$DSH_HOME/storages/dsh-composer-plus/assistant.json` dosyasında, anahtar yanındaki `assistant-switch.json` dosyasında durur (yalnız sahibi okuyabilir). Hatırlatmalar ve otomasyonlar dsh'nin kendi zamanlanmış görevleridir. Sohbetin yaptığı model istekleri ve web aramaları dışında hiçbir şey bu Mac'ten çıkmaz. Asistanı bot yapan anahtarlar durumlarını `assistant-free.json` ve `assistant-notify.json` dosyalarında tutar (yalnız sahibin okuyabildiği dosyalar). **Asistan sohbet haberleri**, başka bir sohbet hakkında kısa bir satırı (başlığı, projesi ve son yanıtının ya da hatasının en çok 300 karakteri) asistan sohbetine koyar. Bu yüzden bu metin de asistanın modeline gider. Bekleyen haberler yalnız bellekte durur.
- **Damon sanal hafızası:** varsayılan olarak açıktır. Python 3 ve `corvidkv` paketini ister, bunlar yoksa hiçbir şey yapmaz. Host tarafı, asistan sohbetinin bir kopyasını yerel bir arşivde tutar (`$DSH_HOME/storages/dsh-composer-plus/corvid/`): mesajlarınız ve yanıtlar (her birinin en çok 1.200 karakteri) ve araç sonuçları (her birinin en çok 600 karakteri). Bu yüzden arşiv, o sohbet kadar özeldir. İlk çalışmada en yeni 6.000 olay alınır, sonra yeni olaylar dakikada bir eklenir. Kopyalandıktan sonra geri aldığınız bir mesaj modele gitmez, sonraki çalışma (dakikada bir) onu arşivden siler. Asistan sohbetinin bir turunda en çok 3 eski parça (toplam en çok 3.000 karakter) gizli bir not olarak o sohbetin modeline gider. Anahtar, arşivin yanındaki `corvid-switch.json` dosyasındadır. Kapattığınızda kopyalama ve notlar hemen durur, arşiv diskte kalır.
- **İzleyiciler ve Kalıcı işler:** varsayılan olarak açıktır, ama siz bir kural ekleyene kadar hiçbir şey yapmaz. GitHub kaynaklarında (iş akışı koşuları, issue’lar, pull request yorumları) Host tarafı kendi GitHub CLI’nızı ve `gh` oturumunuzu kullanır ve projenin `origin` deposuna yalnız okuma isteği gönderir (`gh api --method GET`). Yerel kaynaklar, yerel `main` dalı, projedeki `npm-audit.json` dosyası ve bir sohbette biten `npm test` koşularıdır; bir kural hiçbir zaman test başlatmaz. Plan isteyen bir kural yeni bir sohbet açar, bu yüzden o sohbetin modelini çağırır. Kurallar `$DSH_HOME/storages/dsh-composer-plus/watchers.json` dosyasında, işler yanındaki `jobs/` klasöründedir (yalnız sahibin okuyabildiği dosyalar).
- **Tanılama:** varsayılan olarak açıktır. Panel yalnız meta veri gösterir: Composer Plus’ın kendi ayar dosyalarından hangilerinin bulunduğu, boyutları ve izinleri, anahtarların durumu ve sayılar. Dosya içeriği, sohbet metni, sır ya da mutlak yol göstermez ve ağa hiçbir şey göndermez. **JSON dışa aktar** aynı raporu yalnız siz tıklayınca bir dosyaya kaydeder. Anahtar `$DSH_HOME/storages/dsh-composer-plus/diagnostics.json` dosyasındadır.
- **Korunan dosyalar:** liste ve anahtar `$DSH_HOME/storages/dsh-composer-plus/protected-files.json` dosyasındadır (yalnız sahibinin okuyabildiği dosya). Kontrol, her dosya aracı çağrısının yalnız yolunu (ve gerçek yolunu) okur, dosyanın kendisini okumaz.
- **Engellenen komutlar:** kurallar ve anahtar `$DSH_HOME/storages/dsh-composer-plus/blocked-commands.json` dosyasındadır (yalnız sahibinin okuyabildiği dosya). Kontrol, her `bash` ve `pwsh` çağrısının yalnız komut metnini okur; hiçbir şey çalıştırmaz ve hiçbir şey göndermez.
- **Gizli değer girişi:** değer karttan (ya da Tether'den, istek gövdelerini loglamayan ağ geçidi üzerinden) Host'a yalnız yanıt isteğinde gider. Host onu `$DSH_HOME/storages/dsh-composer-plus/secrets/<rastgele ad>` dosyasına yazar (klasör 0700, dosya 0600). Değer projeye, sohbet kaydına ya da araç sonucuna yazılmaz. Host, o sohbetin sonraki araç sonuçlarında değerin yerine `[secret]` yazabilmek için değeri bellekte tutar. Dosya ve bu kopya, sohbetin turu bitince ve dsh açılışında silinir. Anahtar yanındaki `secrets.json` dosyasındadır. Ajanın bu dosyayla çalıştırdığı bir komut, değeri o komutun gönderdiği yere gönderebilir; özelliğin amacı da budur.
- **Proje hafızası:** varsayılan olarak açıktır, çünkü Asistan notlarını burada tutar. **Ayarlar → Composer Plus** içinden kapatabilirsiniz. Kapattığınızda kapalı kalır. **Otomatik hafıza önerileri** tamamlanan bir turdan sonra not kaydedebilir. Notlar `$DSH_HOME/storages/dsh-composer-plus/memory/` altındaki Markdown dosyalarıdır (yalnız sahibinin erişebildiği dosyalar): her proje klasörü için `projects/<id>/` (`<id>`, klasörün gerçek yolunun bir özetidir; `project.json` klasörün yolunu yazar), `global/`, `journal.jsonl` (her değişiklik, öncesi ve sonrasındaki satırla) ve `reviewed.json` (sohbet başına eski bir inceleme imleci, artık kullanılmıyor). Proje klasörüne hiçbir şey yazılmaz. Anahtar, token, parola ya da kimlik numarasına benzeyen notlar reddedilir. Bir projenin notları o klasördeki her yeni sohbetin sistem istemine girer, bu yüzden o sohbetin her isteğiyle modele gider. Anahtar, aynı yerdeki `memory.json` dosyasındadır. **Hafızayı aç**, siz **Değişiklikleri önizle** düğmesine basana kadar hiçbir şey göndermez; basınca gösterdiği notları ve metninizi araçsız tek bir istek olarak dsh’nin varsayılan modeline gönderir. Değişiklikler yalnız **Uygula** ile yazılır, günlükte `editor` olarak görünür. Tether notları aynı yoldan okur ve değiştirir. **Hafıza sürüm geçmişi** (varsayılan olarak açık) her kayıttan önce hafıza dosyalarının bir kopyasını yanlarındaki `memory/history/` klasöründe tutar (yalnız sahibinin okuyabildiği dosyalar, her hafıza için en yeni 50 kopya); hiçbir modele bir şey göndermez. **Hafızayı AGENTS.md dosyasına aktar** hiçbir modele bir şey göndermez ve yalnız **AGENTS.md dosyasını yaz** düğmesine tıkladığınızda yazar: yalnız hafızanın kendi proje klasöründeki `AGENTS.md` dosyasını okur ve yazar (yalnız klasörün içindeki normal bir dosya; klasörün dışına çıkan bir sembolik bağlantı üzerinden asla) ve yalnız işaretli bölümünü değiştirir. **Eskimiş hafıza girdilerini bul** hiçbir modele bir şey göndermez ve hiçbir şey yazmaz: proje klasörünün içindeki yolları realpath ile denetler (hiçbir dosyanın içeriğini okumaz), `package.json` dosyasını yalnız klasörün içindeki normal bir dosya olarak okur ve orada bir kez `git for-each-ref` çalıştırır. **Bu sohbette hafızayı kullanma**, kapattığınız her sohbeti yanındaki `memory-chats.json` dosyasında tutar (yalnız sahibinin okuyabildiği, en yeni 500); böyle bir sohbet modeline hiçbir hafıza göndermez. **Otomatik hafıza önerileri** Varsayılan olarak açıktır. Proje hafızası açık olmalıdır. Tamamlanan her turdan sonra sohbetin kendi modeli, yazdığınız yeni mesajları okur ve en çok 10 kalıcı notu kendiliğinden kaydeder. Pencere açılmaz ve soru sorulmaz. Her notta, geldiği sohbetin ve mesajın bağlantısı vardır. Yeni bir not önce denemededir (**Hafızayı aç** içinde **Denemede** yazar): sonraki sohbetlerin istemine ve `AGENTS.md` dosyasına girmez, ama ajan onu `memory_recall` ile bulur. Aynı şeyi başka bir sohbette ya da başka bir günde yeniden söylediğinizde kalıcı olur. Geleceğe dönük bir kural (örneğin "bundan sonra") hemen kalıcı olur. Denemedeki bir notun yanlış olduğunu söylediğinizde not silinir. Bir notu görmek, düzeltmek ya da silmek için **Hafızayı aç** kullanın. Özelliği Ayarlar → Composer Plus’ta kapatabilirsiniz. Yalnız ana sohbette sizin yazdığınız yeni mesajlar okunur. Küçük bir Python denetimi (`memory-candidates.py`) kalıcı bir bilgi taşıyabilecek mesajları seçer. Python 3 ya da böyle bir mesaj yoksa çağrı yapılmaz. Model bu mesajları, proje notlarını ve genel notları araç kullanmadan tek çağrıda okur. Anahtar ya da parola içeriyor gibi görünen mesajlar, üst sohbetten kopyalanan geçmiş, geri alınan mesajlar, ajan yanıtları ve Damon’ın verdiği görevler gönderilmez.
- **Yedekleme:** hiçbir şey bilgisayarınızdan çıkmaz. Arşivler `~/.dsh/backups` klasörüne, yani dsh ana klasörünün `backups` klasörüne gider (yalnızca sahibin erişebildiği dosyalar; arşiv bu klasörü içermez). Gizli bilgiler arşivde yoktur: kimlik bilgisi dosyaları (`.credentials.yaml`, `.env`), anahtar dosyaları (`.pem`, `.key`, `.p12`, `.pfx`) ve yml dosyalarındaki token, secret, password ve API anahtarı ayarlarının değerleri maskelenir. Bunların gerçek kopyaları aynı klasördeki `composer-plus-vault/<archive>/` içinde (yalnızca sahibin erişebildiği), yalnızca bu bilgisayarda kalır. **Başka bir bilgisayar için** vault’u kopyalamaz: bu gizli bilgileri orada yeniden girin. Sohbet günlükleriniz, ayarlarınız ve dsh ana klasörünün geri kalanı arşivde olduğu gibi durur: klasörü, `$DSH_HOME` klasörünün kendisi gibi gizli tutun. Yedekleme, dosyaları `O_NOFOLLOW | O_NONBLOCK` ile okur. Sembolik bağlantı, bağlantı olarak saklanır (hiçbir zaman izlenmez); FIFO ve aygıt dosyaları atlanır. Otomatik yedekleme anahtarı ve ayarları `$DSH_HOME/storages/dsh-composer-plus/auto-backup.json` dosyasında, kurtarma konsolu anahtarı `rescue-console.json` dosyasındadır. dsh çalışırken `running/host-<pid>.json` her dsh sürecini belirtir (kurtarma konsolu, bir geri yüklemeyi reddetmek için bu dosyaları okur).
- **Kurtarma konsolu:** bir terminal menüsüdür ve ağ portu açmaz. Geri yükleme yalnızca dsh ana klasörünün yanındaki yeni bir klasöre yazar (dosyalar `O_EXCL | O_NOFOLLOW` ile; sembolik bağlantılar en son ve hiçbir zaman izlenmeden yazılır). Güvenli olmayan bir ad (`..`, mutlak bir yol), aygıt dosyası ya da FIFO, birden çok üst klasör veya bir bağlantının altındaki bir öğe içeren arşivi reddeder.

## Sorun giderme

- **macOS’ta bildirim gelmiyor:** Sistem Ayarları → Bildirimler → DeepSeek Harness → bildirimlere izin verin. Bildirimlerin ekranda kalması için Kalıcı stilini seçin.
- **dsh güncellemesinden sonra ▶, kuyruk tutamaçları, proje durumu, yakın zamanda aktif proje seçeneği, Tüm projeleri daralt, Yolu kopyala, proje arama kutusu, sonraki mesaj tahmini, yazarken tamamlama, Bu sohbet boyunca izin ver veya sağ tıklama öğeleri görünmüyor:** bu öğeler dsh’nin mevcut HTML yapısına bağlanır, çünkü dsh’de henüz bunlar için bir yuva yoktur. dsh bu yapıyı değiştirirse bu öğeler kendini gizler; başka hiçbir şey bozulmaz. Lütfen bir [issue](https://github.com/furkancak1r/dsh-composer-plus/issues) açın.
- **"Güncelleme başarısız" veya "npm’den yüklenmedi":** yerel bir klasörden bağlanmış ya da yeniden adlandırılmış bir kopya kendini güncelleyemez. `dsh-composer-plus` eklentisini Ayarlar → Eklentiler’den yeniden yükleyin. Diğer durumlarda mesaj, pnpm hatasının ilk satırını gösterir. **Güncellemeleri denetle** yeniden dener.
- **Mobil bağlantı "Telefon ağ geçidi çalışmıyor" diyor:** "no IPv4 address on en0", bu Mac’in Wi-Fi/Ethernet adresi olmadığı anlamına gelir. "EADDRINUSE", başka bir dsh’nin (ya da uygulamanın) 19390 veya 19391 numaralı portu kullandığı anlamına gelir. Mobil bağlantıyı aynı anda yalnızca bir dsh çalıştırabilir.
- **Mobil bağlantı, Yeniden açılışta sürdür veya İçerik araması "dsh’yi yeniden başlatın" diyor:** eklenti, dsh çalışırken güncellendi (ya da İçerik araması için anahtarı değiştirdiniz). Yeni durum yeniden başlatmadan sonra yüklenir.
- **Arama yalnızca başlıkları buluyor:** İçerik araması kapalı, onu açtığınızdan ya da eklentiyi yüklediğinizden beri dsh yeniden başlamadı veya sözcük yalnızca bir araç çıktısında geçiyor (bkz. [Sınırlar](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/limits/tr.md)).
- **Mesajlarımda ↶ düğmesi yok:** Tur geri alma kapalı, sohbet bir alt ajan sohbeti ya da dsh-rewind-plugin yüklü (onun ↶ düğmesini kullanın). Bir güncellemeden sonra dsh’yi yeniden başlatın.
- **Sohbet ve dosyalar soluk görünüyor:** proje bir git deposu değil, o mesajdan önce alınmış bir anlık görüntü yok (mesaj eklentiden daha eski ya da en yeni 50 anlık görüntü onun yerini aldı) veya hiçbir dosya değişmedi.
- **Silme, bu sohbetin başka bir dsh’de açık olduğunu söylüyor:** aynı dsh ana klasörünü kullanan ikinci bir dsh, sohbetin kilidini tutuyor. O pencereyi ya da dsh’yi kapatın, sonra yeniden silin. Bu sırada sohbet arşivlenmiş olarak kalır.
- **"Tailscale only" seçeneğini açtıktan sonra iPhone’um bağlanamıyor:** Tailscale hem Mac’te hem de iPhone’da açık olmalıdır. Tailscale Mac’te kapalıysa Mobil bağlantı paneli bir uyarı gösterir. Erişim günlüğü, reddedilen her denemeyi nedeniyle birlikte gösterir.
- **Bir sohbet yeniden başlatmadan sonra devam etmedi:** dsh kapandığında Yeniden açılışta sürdür kapalıydı, o turu kendiniz durdurdunuz, tur bitmişti (tamamlandı ya da hata verdi), sohbet arşivlenmişti veya 20’den fazla sohbet çalışıyordu (en yeni 20 sohbet devam eder).
- **Yeniden başlatmadan sonra kuyruk boş:** Kuyruğu dsh kapanırken kendisi boşaltır. Yeniden açılışta sürdür kuyruğu yalnız sürdürdüğü sohbette geri koyar; diğer sohbetlerde mesajları yeniden gönderin. Kapanıştan hemen önce kaldırdığınız bir mesaj geri gelebilir: Onu yeniden kaldırın.
- **GitHub’da issue aç "gh could not open the issue" diyor:** bu mesaj, `gh` aracının kendi ilk satırıdır. Bir terminalde `gh auth status` komutunu çalıştırın ve `gh auth login` ile oturum açın. Sohbetin klasöründe bir GitHub uzak deposu (remote) olmalıdır (`git remote -v`). "not installed or not on the PATH of dsh", dsh’nin `gh` aracını bulamadığı anlamına gelir: aracı yükleyin ya da dsh’yi `gh` aracının çalıştığı bir terminalden başlatın.
- **Issue bildir "gh could not open the issue" diyor:** bu mesaj, `gh` aracının kendi ilk satırıdır. Bir terminalde `gh auth status` komutunu çalıştırın ve `gh auth login` ile oturum açın. Ya da **Bunun yerine GitHub’da aç** düğmesine tıklayın: GitHub’ın kendi yeni issue sayfası taslakla doldurulmuş olarak açılır ve issue’yu orada siz gönderirsiniz.
- **Bir sohbet satırında dal etiketi yok:** kenar çubuğu “Tek listede” görünümünde değil (“Çalışma alanı” ve “Çalışma alanı ağacı” görünümlerinde hiçbir sohbet satırında etiket görünmez), bu sürümü yüklediğinizden beri sohbette hiç tur olmadı, sohbetin klasörü bir git deposu değil ya da **Sohbet satırlarında Git dalı** kapalı. Bir güncellemeden sonra dsh’yi yeniden başlatın (dalı Host tarafı kaydeder).
- **Hedef kontrolü, testin 127 koduyla ya da "not found" ile çıktığını söylüyor:** Finder’dan veya Dock’tan başlatılan dsh’nin PATH’i terminalinizdekinden daha kısa olabilir. Bu yüzden dsh `npm`, `pnpm` veya `cargo` aracını bulamaz. dsh’yi bir terminalden başlatın ya da **Hedef kontrolü** → **Düzenle** içinde tam yolu olan kendi test komutunuzu belirleyin. **Şimdi çalıştır** sonucu hemen gösterir.
- **Hedef kapanmıyor ve ajan çalışmaya devam ediyor:** **Hedef kontrolü** başarısız bir test ya da eksik bir iş buldu. Hedefin altındaki satır nedenini gösterir (ayrıntılar için imleci sonucun üzerine getirin). Nedeni ya da test komutunu düzeltin veya hedefi `/goal` ya da hedef çubuğuyla kendiniz tamamlayın (bu tamamlama kontrol edilmez).
- **Bir yayından hemen sonra yükleme başarısız oluyor:** sürümü ekleyin (`dsh-composer-plus@1.57.0`) ve yukarıdaki kurulum notuna bakın.
- **Şimdi yedekle, "Başka bir yedekleme işlemi sürüyor" diyor:** başka bir dsh penceresinde ya da kurtarma konsolunda bir işlem çalışıyor (ikisi, yedek klasöründeki `.composer-plus.lock` kilit dosyasını paylaşır). İşlemin bitmesini bekleyin. Çalışan bir işlem yoksa, kapanmış bir sürecin kilidi bir sonraki tıklamada devralınır.
- **Kurtarma konsolu "dsh is running" diyor:** önce dsh’den çıkın. dsh gerçekten kapalıysa mesajda adı geçen dosya bir çökmeden kalmıştır: dosyayı silin ve yeniden deneyin.
- **Geri yüklemeden sonra dsh açılmıyor ya da bir eklenti eksik:** bir profilin eklenti paketlerinin yeniden yüklenmesi gerekir. Kurtarma konsolu bunu geri yüklemeden sonra önerir. Ya da konsolun listelediği, `$DSH_HOME/profiles/` altındaki her klasörde `pnpm install` komutunu çalıştırın. Vault’ta olmayan gizli bilgiler (başka bir bilgisayar) yeniden girilmelidir: konsol bunları listeler.

- **Hedef devamı** hedefi yalnız turu bittiğinde, hedef hâlâ etkinse ve hiçbir tur çalışmıyorsa yeniden hazırlar; yeni olay üretmeyen turlar birkaç denemeden sonra durur. Varsayılan olarak açıktır ve Host tarafından goal-continue.json içinde saklanır.

## Sınırlar

Her özelliğin bilinen sınırları ayrı bir sayfadadır: [Sınırlar](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/limits/tr.md).

## SSS

### Birleşen dalın çalışma ağacı neden hâlâ duruyor?

**Birleştirilen çalışma ağaçlarını temizle** — Varsayılan olarak kapalıdır. Yalnızca açtıktan sonra Composer Plus’ın oluşturduğu temiz çalışma ağacını ve yerel dalını otomatik kaldırır. Dala yeni commit gelmeli ve ardından dalın son commit’i etkin main dalının geçmişine girmelidir. Yerel kurtarma kopyası kalır. Squash işleminde dalın son commit’i main geçmişine girmeyebilir. Etkin kullanım, yerel dosyalar veya belirsiz sahiplik de temizliği engelleyebilir. Uzak dallar ve kabuk izinleri değişmez, model çağrılmaz.

### Yeniden başlatınca iş neden engellendi?

dsh bir eylemin gerçekleştiğini doğrulayamazsa işlemi tekrarlamaz. Önce geçmişi ve hedef sohbeti veya görevi kontrol edin. Görev oluşturmak için PDOS açık olmalı ve tek bir projenin kök dizini eşleşmelidir. Kalıcı işleri açmak yeni bir isteme izin vermez.

### Oturum açılışında başlatmayı etkinleştirince dsh neden hemen açılmadı?

Değişiklik bir sonraki oturum açılışında geçerli olur. Hemen ikinci bir kopya başlatılmaz.

### İzleyici neden eylemi atladı?

Sessiz saatleri, çalışma aralığını ve kalan eylem sayısını kontrol edin. Çalışma alanı, kaynak, tekrar önleme anahtarı ve olay aynıysa başarısız girişim de bir kez sayılır. Görev için PDOS açık olmalı ve kök dizin tek bir projeyle eşleşmelidir. Planlama yeni bir sohbette yalnızca `/plan` başarılı olursa salt okunur inceleme ve plan ister.

**Damon panelinde eski bir öğeyi neden göremiyorum?** Projesi olmayan eski öğeleri görmek ve genel onayları yönetmek için Tüm projeler’i seçin. Panoda veya Damon’da seçtiğiniz proje ikisinde de geçerli olur. Seçili proje kaldırılırsa başka bir proje veya Tüm projeler’i seçene kadar pano boş kalır ve yeni görev oluşturamazsınız. Bugün panodaki seçimi izler. Projesi belirsiz görevleri görmek için Tüm projeler’i seçin.

### PDOS yeniden denemeyi neden engelledi?

Gönderim belirsizse önce bağlı sohbeti kontrol edin. İstek ulaşmış olabilir. Yeniden denemek için son çalıştırmada başarısız bir kontrol kaydı olmalı ve ajan çalışmıyor olmalı. Özerklik düzeyi 3 ve üzerindeyken PDOS hazır işleri hemen değerlendirir, engellenenleri atlar ve bağımsız proje klasörlerinde iki işi otomatik olarak paralel başlatabilir. Aynı veya iç içe klasörlerde işler sırayla yürür.

### İş neden kuyrukta kaldı?

Masaüstünde Otomatik kuyruk incelemesi ayarını açık tutun (varsayılan olarak açıktır), projeyi filtrede seçin ve mesaj kutusunu boş bırakın. Size atanmış uygun bir kartta “Asistana devret” seçeneğini kullanın ve iki dakikalık yetki geçerliyken taslağı değiştirmeden gönderin. Proje sohbeti doğrudan başlar. Damon yeni bir tur çalıştırmaz ve sohbeti başlatmak için tekrar onay gerekmez. Elle yazılan komutlar ve modelin araç izinleri değişmez. Sohbet salt okunur kısıtlamalarını korur ve onay ister (ask). Süre dolarsa veya istek başarısız olursa tekrar denemeden önce görevi kontrol edin. Tether taslağı normal sohbet üzerinden gönderir.

Açıkken Damon’ın yeni uygun öğeleri hatırlatma olmadan kuyruğa kendiliğinden girer; her parti en fazla 8 kesin görevi başlatır (proje öğeleri için branch:true ile chat_new, projesizler için subagent) ve yalnız kuyruğun tam yetkilendirdiği çağrı için Composer Plus’ın kendi onay kartını atlar; canlı deploy’a benzeyen öğeler otomatik başlamaz ve yine açık onay ister. Proje için `Queue: [workspaceId] title` biçiminde çalışma alanı kimliğini ve başlığın aynısını gönderin. Projesiz işlerde `Queue: title` kullanın. İki projede aynı başlık varsa çalışma alanını belirtin. Belirsiz eşleşmeler atlanır. Her uygun iş için en fazla bir başlatma denemesi yapılır. dsh onayları geçerlidir. Deneme işin bittiğini göstermez. İncelemeyi durdurmak bekleyenleri temizler, başlamış işleri geri almaz.

**DeepSeek Harness’e Değişiklikler / git farkı paneli nasıl eklerim?** `dsh-composer-plus` eklentisini yükleyin, sonra sağ kenar çubuğu → `+` → **Değişiklikler**.

**dsh, Tinder kartlarını kaydırır gibi projem için özellik önerebilir mi?** Evet: sağ kenar çubuğu → `+` → **Özellik fikirleri** → **Özellik öner**. Özelliği planlayan yeni bir sohbet başlatmak için sağa kaydırın. Özelliği plan olmadan hemen uygulayan bir sohbet başlatmak için **▶ Hemen uygula** düğmesine tıklayın. Atlamak için sola kaydırın.

**dsh kenar çubuğu araması bir sohbeti yalnızca başlığıyla değil, mesajlarındaki bir sözcükle de bulabilir mi?** Evet, **İçerik araması** ile (varsayılan olarak açık): eklentiyi yükledikten sonra dsh’yi bir kez yeniden başlatın, sonra **Çalışma alanları** yanındaki büyüteci kullanın. Eşleşen sohbetler, sözcüğün çevresindeki metni gösterir.

**OpenCode veya Claude Code’daki gibi bir turu geri alıp istemimi düzenleyebilir miyim?** Evet, **Tur geri alma** ile: mesajdaki **↶** düğmesine tıklayın, **Sohbet ve dosyalar** seçeneğini seçin, mesaj alanına geri gelen metni düzenleyin ve gönderin.

**Bir sohbeti arşivlemek yerine silebilir miyim?** Evet, **Sohbeti sil** ile: **…** → **Sil…**. Geçmiş Çöp Sepeti’ne gider, bu yüzden bir hatayı geri alabilirsiniz.

**Bir sohbetin hangi projeye ait olduğunu nasıl görürüm?** Mesaj alanının altındaki satıra bakın: **Yazma kutusunda proje adı** (varsayılan olarak açık) ile bu satır proje adıyla başlar. Klasör yolunu görmek için adın üzerine gelin.

**dsh mesaj alanında ↑/↓ mesaj geçmişini nasıl kullanırım?** Bu eklentiyi yükleyin. Boş mesaj alanında `↑` / `↓` ile gönderdiğiniz mesajlar arasında gezinirsiniz. dsh 0.2.3 ve sonrasında önceki mesajları `↑` / `↓` tuşlarıyla dsh kendisi getirir; bu yüzden orada **Mesaj geçmişi** varsayılan olarak kapalıdır. Bu tuşları Composer Plus’ın kullanmasını istiyorsanız yalnızca o zaman **Ayarlar → Composer Plus** içinden açın.

**Durdurulan veya hata veren bir dsh turunu "devam et" yazmadan nasıl sürdürürüm?** Bu eklentiyle, durdurulan, hata veren veya yarıda kesilen bir turdan sonra gönderme düğmesi **▶** olur. Tek tıklama turu sürdürür.

**dsh’den çıkıp yeniden açtığımda çalışan sohbetler devam eder mi?** Kendiliğinden devam etmez: dsh böyle bir turu kesintiye uğradı olarak işaretler ve bekler (bir hedef de `/goal resume` komutunu bekler). **Ayarlar → Composer Plus → Yeniden açılışta sürdür** varsayılan olarak açıktır. Böylece dsh kapandığında çalışan sohbetler, bir sonraki açılışta kendiliğinden devam eder. Bunu durdurmak için ayarı oradan kapatabilirsiniz.

**Tahmini hangi model yazar?** **Ayarlar → Composer Plus → Sonraki mesaj tahmini → Model** içinden seçtiğiniz model. Bu liste, dsh’nin kendi model listesidir. **dsh varsayılanı**, dsh’nin varsayılan modelini izler. dsh seçilen modeli artık listelemiyorsa tahmin varsayılan modeli kullanır. **Yazarken tamamla** özelliğinin kendi **Model** menüsü vardır: **Sonraki mesaj tahminiyle aynı** (varsayılan) tahminin modelini izler. Başka bir seçim yalnızca tamamlamalarda kullanılır. dsh bu modeli artık listelemiyorsa tamamlamalar tahminin modelini kullanır.

**dsh, Roo Code veya Augment’teki Enhance prompt düğmesi gibi, istemimi göndermeden önce iyileştirebilir mi?** Evet, **İstemi iyileştir** ile (varsayılan olarak açık): kaba bir istek yazın ve model menüsünün yanındaki sihirli değneğe tıklayın. Metni bu sohbeti ve projeyi bağlam olarak kullanarak sizin dilinizde yeniden yazar ve göndermez. `Cmd/Ctrl+Z` veya **İyileştirmeyi geri al** metninizi geri getirir. Modelini **Ayarlar → Composer Plus → İstemi iyileştir → Model** içinden seçin.

**Ajanın kendi işini kendi başına bitti diye işaretlemesi, loop engineering’deki doğrulayıcı döngüleri gibi engellenebilir mi?** Evet, **Hedef kontrolü** ile (varsayılan olarak açık): `/goal` ile bir hedef başlatın. Ajan hedefin tamamlandığını söylediğinde projenin testleri çalışır ve bağımsız bir model çağrısı hedefi sohbete göre kontrol eder. Biri başarısız olursa hedef açık kalır ve ajan nedenini okur. Kendi test komutunuzu, bir süre sınırını ya da bir token sınırını hedefin altındaki **Hedef kontrolü** satırında **Düzenle** ile belirleyin.

**Ajan, DS Bot'un hafızası gibi tercihlerimi sohbetler arasında hatırlayabilir mi?** Varsayılan olarak açıktır (Asistan notlarını burada tutar). **Ayarlar → Composer Plus** içinden kapatabilirsiniz. Kapattığınızda kapalı kalır. **Otomatik hafıza önerileri** tamamlanan bir turdan sonra not kaydedebilir. Yeni sohbetler kayıtlı proje notlarını okur. Ajandan bir şeyi hatırlamasını isterseniz onu hemen kaydeder. Notları görmek ya da değiştirmek için aynı satırdaki **Hafızayı aç** düğmesine basın ve neyin değişeceğini yazın.

**Ben ya da AI hafızada yanlış bir değişiklik yaptım. Eski notları geri alabilir miyim?** Evet, **Hafıza sürüm geçmişi** ile (varsayılan olarak açık): **Hafızayı aç** içinde projeyi seçin, sonra **Geçmiş**. Neyin geri geleceğini görmek için değişiklikten önceki sürümü seçin, sonra **Geri yükle**.

**Proje hafızasını ekibimle ya da başka bir ajan aracıyla paylaşabilir miyim?** Evet, **Hafızayı AGENTS.md dosyasına aktar** ile (varsayılan olarak açık): **Hafızayı aç** içinde projeyi seçin, sonra **AGENTS.md dosyasına aktar**. Diff'i kontrol edin, sonra **AGENTS.md dosyasını yaz** ve dosyayı commit edin.

**AI uzun bir sohbetten neyin saklanacağını önerebilir mi?** **Otomatik hafıza önerileri** Varsayılan olarak açıktır. Proje hafızası açık olmalıdır. Tamamlanan her turdan sonra sohbetin kendi modeli, yazdığınız yeni mesajları okur ve en çok 10 kalıcı notu kendiliğinden kaydeder. Pencere açılmaz ve soru sorulmaz. Her notta, geldiği sohbetin ve mesajın bağlantısı vardır. Yeni bir not önce denemededir (**Hafızayı aç** içinde **Denemede** yazar): sonraki sohbetlerin istemine ve `AGENTS.md` dosyasına girmez, ama ajan onu `memory_recall` ile bulur. Aynı şeyi başka bir sohbette ya da başka bir günde yeniden söylediğinizde kalıcı olur. Geleceğe dönük bir kural (örneğin "bundan sonra") hemen kalıcı olur. Denemedeki bir notun yanlış olduğunu söylediğinizde not silinir. Bir notu görmek, düzeltmek ya da silmek için **Hafızayı aç** kullanın. Özelliği Ayarlar → Composer Plus’ta kapatabilirsiniz.

**Tüm sohbetlerimi bir kanban panosu olarak görüp panodan yeni sohbet başlatabilir miyim?** Evet, **Görev panosu** ile (varsayılan olarak açık): sol kenar çubuğundan açın. Her sohbet **Yapılıyor**, **İncelemede** (sizi bekler) ya da **Bitti** sütununda bir karttır. **Yeni görev** projede dsh'nin yeni sohbetini açar ve ilk mesajınız gidince pano geri gelir; bir sohbeti açmadan yanıtlamak için turuncu karttaki **Yanıtla** düğmesine tıklayın. **Bitti** sütunundaki **Tümünü temizle** önce sorar ve okuduğunuz biten kartları panodan kaldırır; **Geri al** ve **Kaldırılanlar (N)** onları geri getirir, sohbetler dsh'de kalır.

**Bana hatırlatma yapan ve öteki sohbetlerimi yöneten kişisel bir asistan sohbetim olabilir mi?** Evet, **Asistan** ile (varsayılan olarak açık): sol kenar çubuğunda Damon'a tıklayın. dsh'nin zamanlanmış görevleriyle hatırlatma kurar, web'de arar, sohbetlerinizi listeler ve okur. Bir sohbete mesaj göndermek ya da sohbet açmak, durdurmak, arşivlemek için önce onayınızı ister. İki istisna vardır: **Otomatik kuyruk incelemesi** (varsayılan olarak açık) kuyruktaki görevleri kendisi başlatır, dsh'nin Otomatik inceleme erişim modunda ise kararı Otomatik inceleme verir. Profilinizi bu projenin hafızasında, "profil" konusunda tutun.

**Asistan sohbet listemde durmadan bir bot gibi çalışabilir mi?** Evet. **Asistan sohbetlerden ayrı**, sohbetini kenar çubuğu listesinden çıkarır ve durumunu Damon satırında gösterir (sizi beklerken turuncu). **Asistanda yalnız mesajlar** çalışma adımlarını gizler. **Asistan hep boşta**, daha uzun her adımı arka plandaki bir alt ajana verdirir, bu yüzden asistan hemen yanıt verir. **Asistan sohbet haberleri** (varsayılan olarak açık ve token harcar) başka bir sohbet bittiğinde, hata verdiğinde ya da sizi beklediğinde asistanın bunu size söylemesini sağlar. **Ayarlar → Composer Plus** içinden kapatabilirsiniz. Varsayılan seçenek (**Yalnız otomasyonlar**) yalnız zamanlanmış bir görevin başlattığı turları (sizin başlattığınız bir sohbette de), bir alt ajanın rapor vermesi gibi her birinin sonunda bildirir. Tüm sohbetleri duymak için **Haber ver** içinden **Tüm sohbetler** seçeneğini seçin.

**dsh, dsh-backup gibi sohbetlerimi ve ayarlarımı yedekleyebilir mi?** Evet: **Ayarlar → Composer Plus → Yedekleme → Şimdi yedekle**. Aynı arşiv biçimini `~/.dsh/backups` klasörüne yazar. dsh kapalıyken `~/Desktop/dsh-backups` klasörünün tamamını (dsh-backup’ın gizli bilgileri sakladığı `vault/` klasörüyle birlikte) `~/.dsh/backups` içine taşıyın ([Yedekleme sınırlarında](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/limits/tr.md) anlatıldığı gibi): sonra dsh-backup’ın arşivleri de görünür ve geri yüklenebilir. Ardından dsh-backup’ı kaldırın: dsh ana klasörünün tamamını arşivler, bu yüzden arşivleri her Composer Plus arşivini de içerir. Zamanlanmış yedekleme için **Otomatik yedekleme** ayarını açın.

**dsh artık açılmıyor. Bir yedeği nasıl geri yüklerim?** Yedek klasörünü `~/.dsh/backups` açın (gizli bir klasördür: Finder’da Git → Klasöre Git seçip `~/.dsh/backups` yazın; Windows’ta Dosya Gezgini adres çubuğuna `%USERPROFILE%\.dsh\backups` yazın) ve `Composer Plus Rescue.command` dosyasına çift tıklayın (Linux: `composer-plus-rescue.sh`, Windows: `Composer Plus Rescue.cmd`). `3) Restore a backup` seçeneğini seçin, bir yedek seçin ve `RESTORE` yazın. Bu, dsh olmadan çalışır.

**dsh’yi yeni bir bilgisayara nasıl taşırım?** Eski bilgisayarda: **Yedekleme** → bir yedeğin yanındaki **Başka bir bilgisayar için**. O klasörü yeni bilgisayara kopyalayın, orada dsh’yi kurun ve dsh’den çıkın. Sonra kopyalanan klasörde `Composer Plus Rescue` dosyasını açın ve geri yükleyin. API anahtarlarınızı yeniden girin (eski bilgisayarda kalırlar).

**Bir çökmeden sonra bir sohbet açılmıyor. Onarabilir miyim?** **Ayarlar → Composer Plus → Oturum günlüğü kontrolü → Oturum günlüklerini kontrol et**. Hasarlı bir sohbet, **Yedeklerden onar** ile en yeni yedekten geri gelir (o yedekten sonraki mesajlar kaybolur).

**dsh’de sıradaki mesajların sırasını nasıl değiştiririm?** Sıradaki bir mesajın ⠿ tutamacını sürükleyin ya da tutamaca odaklanıp `↑` / `↓` tuşlarına basın.

**Sıradaki bir mesajdaki yazım hatasını nasıl düzeltirim?** Kuyruktaki mesaja çift tıklayın, metni değiştirin ve `Enter` tuşuna basın (`Esc` iptal eder). Mesaj kuyruktaki yerini korur. Orada mesajın görsellerini ve dosyalarını da kaldırabilir ya da yenilerini ekleyebilirsiniz.

**Bir projenin tüm okunmamış noktalarını bir kerede nasıl temizlerim?** Kenar çubuğu → projenin **…** düğmesi → **Tümünü okundu işaretle**.

**Uzun bir sohbetteki tek bir mesaja bağlantı verebilir miyim?** Evet: mesajın üzerine gelin ve **🔗** düğmesine tıklayın. Bağlantıyı bir sohbette gönderin: dsh 0.2.1 ve sonrasında bağlantıya tıklayınca sohbet o mesajda açılır.

**Bir turu yanlışlıkla geri aldım. Geri getirebilir miyim?** Evet, geri almadan hemen sonra mesaj alanının üstündeki **Yeniden uygula** ile. Geri almadan hemen önceki andan aynı mesajlarla yeni bir sohbet başlatır. **Sohbet ve dosyalar** ile geri aldıysanız dosyaları da geri koyar.

**Bu dosyayı hangi sohbet değiştirdi?** Sağ kenar çubuğu → **Değişiklikler** → dosyanın **…** düğmesi → **Bu dosyayı değiştiren sohbetler**. O sohbeti, değişikliği yapan istekte açmak için bir satıra tıklayın.

**Uzun bir sohbetin içinde arama yapabilir miyim?** Evet: sohbette Mac’te `Cmd+F`, Windows ve Linux’ta `Ctrl+F` tuşlarına basın. **Sohbette bul** her eşleşmeyi vurgular. `Enter` ve `Shift+Enter` ile eşleşmeler arasında gezinirsiniz.

**Yalnızca bir sohbetin değiştirdiği dosyaları nasıl görürüm?** Sağ kenar çubuğu → **Değişiklikler** → **Bu sohbet**. Yalnızca boşluk olan değişiklikleri gizlemek için **␣** düğmesine tıklayın.

**Ajanın `npm publish` ya da `git push --force` çalıştırmasını nasıl engellerim?** **Ayarlar → Composer Plus → Engellenen komutlar**: `npm publish` yazın, **engelle** ya da **önce sor** seçin, sonra **Ekle** düğmesine tıklayın. **engelle** komutu reddeder ve ajan size sorar; **önce sor** her seferinde onay kartını gösterir. Korunan dosyalar ajanın dosya araçlarını kapsar; Engellenen komutlar ise kabuk komutlarını kapsar.

**Bir araç çağrısını neden reddettiğimi ajana söyleyebilir miyim?** Evet, **Not ile reddet** ile (varsayılan olarak açık): onay kartında **Not ile reddet…** düğmesine tıklayın, nedenini ya da bunun yerine ne yapılacağını yazın, sonra **Reddet** düğmesine tıklayın. Ajan reddi ve notunuzu aynı turda okur.

**Bir parolayı ya da token'ı sohbete yazmadan ajana nasıl veririm?** **Gizli değer girişi** ile (varsayılan olarak açık): ajandan `request_secret` aracını kullanmasını isteyin ya da kendisinin sormasını bekleyin. Değeri aracın satırındaki karta yazın ve **Kaydet** düğmesine tıklayın. Ajan yalnız değeri tutan dosyanın yolunu alır; dosya tur bitince silinir. Alt ajan ya da Damon'ın başlattığı veya verdiği bir görev üzerinde çalışan sohbet kart açmaz: ajan gereken gizli değeri üst ajanına (size o sorar) ya da Damon'a (size Damon sorar) bildirir.

**Mesajın tamamını veya bir bölümünü nasıl alıntılarım?** **Yanıtta alıntıla** Kendi mesajınızın veya tamamlanmış bir yapay zekâ yanıtının altındaki alıntı düğmesi metnin tamamını imlecin olduğu yere ekler. Bir bölüm için metni seçip Alıntıla’ya tıklayın veya sağ tıklayıp Kopyala ya da Alıntıla’yı seçin.

**Tekerlek neden tuvali yakınlaştırmak yerine listeyi kaydırıyor?** Uzun listelerde diğer kartları görmek için tekerleği çevirin. Yakınlaştırıp uzaklaştırmak için arka planda tekerleği çevirin veya + ve − tuşlarını kullanın.

**Ajana bir dosyanın belirli satırlarını nasıl gösteririm?** Dosyayı sağ kenar çubuğunda açın (**Çalışma alanı dosyaları**), satırları seçin ve seçimin üstündeki **Alıntıla** düğmesine tıklayın (**Dosya önizlemesinden alıntıla**, varsayılan olarak açık). Yazma alanına yol ve satır numaraları (örneğin `src/login.js:2-3`) ile kod bloğu olarak satırlar girer; sorunuzu bunların altına yazın.

**Ajan çalışırken onu durdurmadan bir şey sorabilir miyim?** Soruyu yazın ve yazma alanındaki **Yan sohbette sor** düğmesine tıklayın (**Yan sohbet**, varsayılan olarak açık). Sohbetin salt okunur bir kopyası soruyu yanıtlar, sohbet ise çalışmaya devam eder. Yan sohbette **Geri getir**, yanıtı sohbetin yazma alanına koyar.

**Ajana, farkında neyi değiştirmesi gerektiğini nasıl söylerim?** **Değişiklikler paneli** içinde dosyanın farkını açın, bir satırdaki **+** düğmesine tıklayın ve bir not yazın (**Diff notları**, varsayılan olarak açık). Sonra **Yazma alanına gönder** düğmesine tıklayın: notlar, dosya, satır numaraları ve satırlarla birlikte yazma alanına girer.

**Otomatik inceleme’nin tek bir sohbette aynı araç için tekrar sormasını nasıl durdururum?** Onay kartında **Bu sohbet boyunca izin ver** düğmesine tıklayın. Bu izin yalnızca o sohbetteki o aracı kapsar ve varsayılan olarak 1 saat sürer. İzni başlıktaki etiketten kaldırın. Süreyi **Ayarlar → Composer Plus → Sohbet boyunca izin** içinden değiştirin.

**iPhone’umu kaybettim. Mac’ime erişmesini nasıl engellerim?** Kenar çubuğunun sol altındaki **Mobil bağlantı** düğmesine tıklayın, sonra o iPhone’un yanındaki **Remove** düğmesine tıklayın. iPhone’un anahtarı hemen geçersiz olur. iPhone, ancak sizin Mac’te onayladığınız yeni bir eşleştirmeyle yeniden bağlanabilir.

**Diğer Mac’imdeki bir sohbete bu Mac’ten nasıl devam ederim?** Diğer Mac’te **Ayarlar → Composer Plus → Uzak bilgisayarlar** ve **Diğer bilgisayarların bu Mac’i açmasına izin ver** seçeneklerini açın. **Eşleştirme bağlantısı oluştur** düğmesine tıklayın ve bağlantıyı kopyalayın (bağlantıyı kendinize gönderin, örneğin AirDrop ya da Notlar ile). Bu Mac’te de **Uzak bilgisayarlar** özelliğini açın. Sol kenar çubuğundaki seçicide (marka adının altında, **Yeni oturum** düğmesinin üstünde) **Bilgisayar ekle…** seçeneğini seçin, bağlantıyı yapıştırın, bir **Ad** yazın ve **Bağlan** düğmesine tıklayın. Sonra diğer Mac’te **Onayla** düğmesine tıklayın. Bundan sonra seçicide o bilgisayarın adına tıklayın: bu pencereyi kaplar. Geri dönmek için aynı yerde **Bu Mac** parçasına tıklayın. Bu sırada bu Mac’teki sohbetler çalışmaya devam eder.

**Tether’i Face ID ile kilitleyebilir miyim?** Evet: Tether’de "Settings → Privacy → Lock with Face ID" seçeneğini açın. Bundan sonra Tether, açıldığında ve ona geri döndüğünüzde Face ID (ya da parola) ister.

**dsh kenar çubuğunda yalnızca bugün kullandığım projeleri nasıl gösteririm?** Kenar çubuğu → görünüm seçenekleri (kaydırıcı simgesi) → **Son 2 saatte aktif olanlar**. Tüm projeleri göstermek için seçeneği yeniden seçin.

**dsh’de bir projenin klasör yolunu nasıl kopyalarım?** Kenar çubuğunda projeye sağ tıklayın → **Yolu kopyala**.

**dsh kenar çubuğunda bir projeyi en üstte nasıl tutarım?** Kenar çubuğunda projeye sağ tıklayın → **Projeyi sabitle**. Sabitlenen her proje, sabitlenmemiş her proje ve grubun üstünde görünür (**Çalışma alanı ağacı** görünümünde bir grubun içindeki sabitlenmiş proje grubunun içinde de en üsttedir; üstteki kopyasında grubun adı yazar). **Projeyi sabitlemeyi kaldır** projeyi eski yerine koyar. dsh 0.2.0 ve 0.2.1’de sağ tıklayarak veya Shift+F10 ile Composer Plus menüsünü açın. 0.2.2’den itibaren dsh’nin kendi proje menüsünü kullanın (… düğmesiyle de açılır). **Asistan durum paneli** açıkken üstteki kopyada da proje sohbetleri düğmesi bulunur.

**dsh kenar çubuğundaki tüm projeleri bir kerede nasıl daraltırım?** Görünüm seçeneklerinin (kaydırıcı simgesi) yanındaki daraltma düğmesine tıklayın. Düğme, en az bir proje açıkken görünür.

**Bir dsh görevi bittiğinde veya onay beklediğinde macOS / Windows bildirimlerini nasıl alırım?** **Arka plan bildirimleri** özelliğini açık tutun (varsayılan) ve işletim sistemi ayarlarında DeepSeek Harness için bildirimlere izin verin.

**dsh bana soru soran sohbeti kendiliğinden açabilir mi?** Evet, **Boştayken bekleyen sohbeti aç** ile (varsayılan olarak açık): bir sohbet yanıt, onay veya plan incelemesi beklerken dsh'yi 30 saniye kullanmazsanız dsh o sohbeti açar. Henüz okumadığınız bir turu biten sohbet (yeşil nokta) de aynı biçimde, turuncu sohbetlerden sonra açılır. Yazarken, kaydırırken veya fareyi oynatırken bekler.

**Beni bekleyen bir sonraki sohbete doğrudan geçebilir miyim?** Evet, **Sıradaki bekleyen sohbet** ile (varsayılan olarak açık): `Cmd+Shift+E` (Windows ve Linux'ta `Ctrl+Shift+E`) tuşlarına basın veya kenar çubuğu başlığındaki sayılı düğmeye tıklayın. Soru soran veya onay bekleyen sohbetler önce gelir, sonra okumadığınız bir turu bitiren sohbetler gelir.

**Ajanın seçeneklerini tek tıklamayla yanıtlayabilir miyim?** Evet, **Seçenek düğmeleri** ile (varsayılan olarak açık): bir yanıt "Seçenekler" listesiyle bittiğinde, altındaki bir düğmeye tıklayın. Düğme, "Option N: …" metnini mesajınız olarak gönderir. Ajanın soru kartında 1–9 tuşlarına basın.

**Ajanın onay cümlesini yazmadan gönderebilir miyim?** Evet, **Onayla düğmesi** ile (varsayılan olarak açık): ajan yazılı onay isteyince cümleyi bir `onay` bloğuna yazar. Yanıtın altındaki **Onayla** düğmesine tıklayın: cümle olduğu gibi sizin mesajınız olarak gider; böylece Otomatik inceleme onu sizden görür. Bir yanıt en fazla beş `onay` bloğu taşır. İki ya da daha çok güvenli cümle varsa her biri onay kutusudur ve hepsi ilk açılışta işaretlidir; tek tık yalnız işaretli cümleleri tek mesajda, her biri kendi `onay-jetonu` satırıyla gönderir. Bu jetonlar dahil mesajın tamamı en çok 500 karakterdir. Kutu işaretli değilse, seçim geçersizse ya da sınırı aşıyorsa gönderim kapanır ve kısa bir not nedenini söyler. Tek güvenli blok eski düğmesini korur. Canlı deploy, canlı veritabanı ya da SAP yazımı, sürüm ya da yayın, bir şeyi kaldırma ve bir kişiye mesaj kendi bloğunda ve kendi düğmesiyle kalır. Gruplama kuralı sözcük temelli ve aşırı kapsayıcıdır; bu yüzden kuşkulu bir cümle de tek kalır. Sınırlama: yerel Otomatik inceleme jeton okuyucusu, yazılmış bir insan mesajında yalnız bir jeton satırını kabul eder; üretilen jetonlar insan tarafından yazılmış bir mesajdan gelmez, bu yüzden inceleyicinin kabulü doğrulanmadı ve `NOT FOUND` görülebilir.

**DeepSeek Harness arayüzünü Türkçe, İspanyolca, Japonca… diline nasıl geçiririm?** Ayarlar → Composer Plus → **Uygulama dili**.

**dsh’yi iPhone’umdan nasıl kullanırım?** Tether uygulamasını `tether/ios` klasöründen derleyin (Xcode). **Ayarlar → Composer Plus → Mobil bağlantı (iPhone)** özelliğini açın. Sol alttaki **Mobil bağlantı** düğmesine tıklayın, QR kodunu tarayın (iPhone’un Kamera uygulaması ya da Tether’deki **Scan code**), **Connect** düğmesine dokunun ve **Approve** düğmesine tıklayın. Evden uzaktayken iki cihazda da Tailscale kullanın.

**Yeni oturum her zaman aynı projede nasıl açılır?** Ayarlar → Composer Plus → **Yeni oturum için varsayılan çalışma alanı** → **Yeni oturumu şurada aç** → projeyi seçin. Başka bir projenin yanındaki `+` yine o projeyi açar.

**Bir projenin birkaç özelliği üzerinde, her biri kendi dalında olmak üzere aynı anda nasıl çalışırım?** **Sohbet başına dal** ile: Yeni sohbet ekranında dal düğmesi varsayılan olarak **Yeni dal** gösterir: ilk mesajı gönderin. Her sohbet kendi dalını ve worktree klasörünü alır; `.worktreeinclude` listeliyorsa `.env` ve `node_modules` da kopyalanır. Sohbetin başlığı hangi dalda olduğunuzu gösterir.

**Kenar çubuğu bir projenin her dalını gösterip ajan bir dal oluşturduğunda sohbetimi taşıyabilir mi?** Evet, **Çalışma alanı ağacında dallar** ile (varsayılan olarak kapalı): Ayarlar → Composer Plus içinden açın, sonra dsh’de **Görünüm seçenekleri** → **Çalışma alanı ağacı** seçeneğini seçin. `<project>/.worktrees/` içinde worktree’si olan her dal, projesinin içinde görünür. Proje klasöründeki ajana bir dal oluşturup orada çalışmasını söylediğinizde, klasörde commit edilmemiş değişiklik yoksa sohbet kendiliğinden dala taşınır. Dalın klasörünü silerseniz dal listeden kalkar. Sohbetleri **Gruplanmamış** altına geçer.

**iPhone’umdan fotoğraf gönderebilir miyim?** Evet. Tether’deki bir sohbette mesaj alanının yanındaki **+** düğmesine dokunun → Camera, Photos (en çok 4) ya da Paste image. Fotoğraflar, mesajınızın ekleri olarak Mac’teki sohbete gider. Bu yüzden model onları görür.

**dsh, modele yeniden sormadan sonraki komutu çalıştırabilir mi?** Evet, **Planlı adımlar** ile (varsayılan olarak açık): Ayarlar → Composer Plus içinden kapatabilirsiniz. Model sonraki komutlarını bir koşulla planlayabilir, örneğin "derleme geçince testleri çalıştır"; sonuç koşulu karşılarsa Composer Plus adımı yeni bir model çağrısı yapmadan çalıştırır. Onaylar ve sandbox olduğu gibi kalır.

**Ajan bir iş sürerken daha güçlü bir modele danışabilir mi?** Evet, **Danışman model** ile (varsayılan olarak kapalı): Ayarlar → Composer Plus içinden açın ve **Model**ini seçin. Ajan bundan sonra zor bir karar noktasında `advisor` aracını çağırabilir; seçtiğiniz model sohbeti okur ve aynı turda yanıt verir. Her sohbetin az sayıda kullanım hakkı vardır (varsayılan 3).

**Türkçe skill nereden geliyor, kaldırabilir miyim?** GitHub’daki [yucezerey/turkish-anti-ai-skill](https://github.com/yucezerey/turkish-anti-ai-skill) deposundan (MIT). Composer Plus onu yalnız **Uygulama dili** Türkçe iken kurar, yalnız Markdown dosyalarını tutar ve hiçbir betiğini çalıştırmaz. Kaldırmak için Ayarlar → Composer Plus içinden **Türkçe skill paketi** anahtarını kapatın: skill ve indirilen kopya hemen silinir.

**Composer Plus’taki bir hatayı nasıl bildiririm ya da yeni bir özelliği nasıl isterim?** Ayarlar → Composer Plus → **Issue bildir…** (ya da bir sohbetin **…** menüsü → **Composer Plus için issue bildir…**). Bir tür seçin, kendi dilinizde anlatın ve **Taslak yaz** düğmesine tıklayın. İngilizce taslağı kontrol edin, sonra **Issue aç** düğmesine tıklayın.

**Ajan dağınık bir kod tabanını nasıl toparlar?** Bir sohbete `/untangle-codebase` yazın (**Kod tabanını toparla**, varsayılan olarak açık); isterseniz bir alan ekleyin, örneğin `/untangle-codebase src/api`. Ajan önce kopyaları, gizli bağları, gereksiz sarmalayıcıları, ölü kodu ve özel durumları listeler, sonra bunları bir hedef olarak düzeltir ve alt ajanlarla yeniden kontrol eder. İşin kendi dalında kalması için beceriyi bir **Sohbet başına dal** sohbetinde başlatın.

**Masaüstü uygulamasıyla çalışır mı?** Evet: Ayarlar → Eklentiler → **Eklenti ekle** → `dsh-composer-plus`. dsh 0.2.2-rc.5, 0.2.3-alpha.2, 0.2.3-alpha.3, 0.3.0-rc.2, 0.3.0-rc.5 ve 0.4.0-alpha.1 (web) üzerinde test edildi. Masaüstü uygulaması bu sürümde test edilmedi.

**Composer Plus projemin talimat dosyalarını denetler mi?** Evet, **Talimat dosyası denetimi** ile (varsayılan olarak kapalı). **Ayarlar → Composer Plus** içinden açın ve bir proje seçin. Kök `AGENTS.md`, `CLAUDE.md`, `AGENTS.local.md` ve `CLAUDE.local.md` dosyalarını okur, adı geçen komutları çalıştırmaz. Eksik npm/pnpm/yarn/bun betiklerini, kod parçalarındaki eksik göreli yolları, bozuk göreli içe aktarmaları, 200 satırdan uzun dosyaları, ham UTF-8 toplamı DSH'nin 65.536 baytlık proje sınırını aşan dosyaları ve DSH'nin yok saydığı `@path` satırlarını bildirir. Sınırlar: yalnız bu dört kök dosyayı okur. Bir sembolik bağlantı, yalnız hedefi proje içindeki normal bir dosyaysa okunur; diğer sembolik bağlantılar ve FIFO'lar atlanır. Yalnız göreli yolları ve `package.json` içinde tanımlı betikleri denetler; karar veremediği yol ya da komutları bildirmez. Yalnız masaüstünde çalışır ve salt okunurdur.

**Composer Plus bir kural ya da talimat dosyası kaybolunca beni uyarır mı?** Evet, **Kayıp kural uyarısı** ile (varsayılan olarak açık). **Ayarlar → Composer Plus** içindeki **Kayıp kural uyarısı** bölümünde bir proje seçin. Yalnız son commit'i şimdiki dosyalarla salt okunur olarak karşılaştırır: HEAD'deki bir `AGENTS.md` ya da `CLAUDE.md` artık yoksa veya `.claude/settings.json` yahut `.claude/settings.local.json` içindeki allow/ask/deny kuralı eksik ya da zayıfsa uyarır. Denetimi durdurmak için satırdaki anahtarı kapatın; kaydedilen seçim yeniden yüklemeden sonra da kalır. Sınırlar: daha eski commit'ler ve başka dallar denetlenmez; kurallar yalnız metin ve katılık bakımından karşılaştırılır; okunabilir git geçmişi olmayan klasör uyarı değil not gösterir. Yalnız masaüstünde çalışır.

**Composer Plus inceleme geçmediğinde birleştirmeyi engeller mi?** Evet, **İnceleme kilidi** ile (varsayılan olarak kapalı). **Ayarlar → Composer Plus** içinden açın. Görevinde after_review birleştirme satırı olan bir sohbette Host, her doğrudan inceleyici alt ajan çalışmasının öncesinde ve sonrasında proje ağacını kaydeder ve inceleyicinin son kararını okur. main'e birleştirme ya da push yalnız inceleyici hiçbir dosyayı değiştirmediyse ve açık bir karar verdiyse (review-guard bulgu yok cümlesi, review-guard bulgu satırları veya `Verdict: ready`) çalışır. Aksi hâlde komut çalışmadan reddedilir, model nedeni okuyup turu bitirir ve ikinci bir inceleme turu başlamaz. Aynı komutu yeniden serbest bırakmak için satırdaki anahtarı kapatın. Sınırlar: yalnız inceleyicinin klasöründe git'in gördüğü dosyalara bakar; bu yüzden git dışındaki bir dış editör düzenlemesi (örneğin yok sayılan bir dosya) kapsanmaz. Bir git takma adı, kabuk değişkeni, başka bir araç ya da API veya metin ayrıştırıcısının kapsamadığı bir komut biçimi komut metni denetimini atlatabilir. Yalnız anahtar açıkken başlayan doğrudan after_review alt ajan çalışmaları sayılır; başka dallara birleştirme ya da push ve başka bir programla birleştirme bu kapıya girmez. Yalnız masaüstünde çalışır.

## Geliştirme

Ekran görüntüleri, sahte bir model ve uydurma demo projeleriyle (`acme-web`, `weather-cli`, `docs-site`) çalışan geçici bir dsh’den yeniden üretilir. Bu yüzden gerçek veri içermez. Özellik küçük resimleri `assets/features/` klasörüne gider (pakete dahildir, Ayarlar’da görünür). Yalnızca README’de kullanılan resimler `docs/images/` klasörüne gider (npm paketinde yoktur):

```sh
PLAYWRIGHT=/path/to/playwright node scripts/capture-screenshots.mjs /path/to/dsh/lib/bin.js
# sidebar project features (recent filter, Copy path, Collapse all): real-app test + their thumbnails
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-sidebar-projects.mjs /path/to/dsh/lib/bin.js
# recent filter + a finished chat older than 2 hours (fake model): the project stays until you open the chat
PLAYWRIGHT=/path/to/playwright node test/browser-recent-finished.mjs /path/to/dsh/lib/bin.js
PLAYWRIGHT=/path/to/playwright node test/browser-recent-tree.mjs /path/to/dsh/lib/bin.js
# Order by status (fake model + Schedule): real-app test + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-status-order.mjs /path/to/dsh/lib/bin.js
# Next waiting chat and Option buttons (fake model): the sidebar button and Cmd+Shift+E open the waiting chats in order, the Keyboard shortcuts row, the option buttons and the question card keys, switch off + their thumbnails
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-agentbox-ideas.mjs /path/to/dsh/lib/bin.js
# Approve button (fake model): the prompt rule in the request, one Approve button under an onay block, a double click sends the exact sentence once, no button for a live sentence or an older answer, switch off + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-approve-button.mjs /path/to/dsh/lib/bin.js
# Reject with note, Secret input, Quote in reply, Side chat and Diff notes (fake model + a test-only approval gate): the button on dsh's card, the note after the rejection in the next request, Esc; the secret card, Save, the value in no request, file or page, Decline, Stop; a right-click on a selected part of an answer → Quote → the sent message; a side question while the chat waits on a card (read-only, no queued message in it), Bring back; notes on a diff line and range → Send to composer → the sent message; switch off + their thumbnails
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-t3code-ideas.mjs /path/to/dsh/lib/bin.js
# Quote in reply's right-click menu (two throwaway dsh, fake model): no floating button; a right-click on a selected part of a message → Copy, Quote at the pointer; This Mac and the other Mac (Remote computers), light and dark, English and Turkish (Kopyala, Alıntıla); switch off + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-quote-menu.mjs /path/to/dsh/lib/bin.js
# Copy buttons in the other Mac's page (Remote computers, desktop): a loopback page with the clipboard permission refused, as dsh's desktop webview does; dsh's own writeClipboard and a Copy Session as Markdown write fail without the fallback and copy with it (focus and selection kept, nothing without a click); no real dsh run, no real clipboard
PLAYWRIGHT=/path/to/playwright node test/browser-remote-copy.mjs /path/to/dsh/lib/bin.js
# Quote from file preview (fake model): lines of a code, text, Markdown and PDF file in the right sidebar → Quote → the path, the line numbers and the lines in the sent message; no button for the path header; switch off + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-preview-quote.mjs /path/to/dsh/lib/bin.js
# every Settings feature row shows a loading screenshot and a ? link to its feature page row
PLAYWRIGHT=/path/to/playwright node test/browser-settings-shots.mjs /path/to/dsh/lib/bin.js
# What's new after an update: the release notes show once (also after an install through another path), Esc and Close close them; Settings → What’s new in this version opens them again
PLAYWRIGHT=/path/to/playwright node test/browser-whats-new.mjs /path/to/dsh/lib/bin.js
# README lists and feature pages on github.com, headless: each file renders, each #feature-… (the ? links) shows the start of its row and the name
PLAYWRIGHT=/path/to/playwright node test/browser-readme-anchors.mjs
# Keep composer focus (fake model + demo skill): typing goes on after a / command + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-keep-focus.mjs /path/to/dsh/lib/bin.js
# Fit question card to window (fake model asks a long question at 1280 × 820): question, answers, Skip and Submit readable, height follows the window + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-question-fit.mjs /path/to/dsh/lib/bin.js
# Fit chat header to window (fake model, subagent + background jobs, branch pill, grants chip): no overlap from 1280 to 320 px, wide header unchanged + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-header-fit.mjs /path/to/dsh/lib/bin.js
# Running subagents in the chat header (fake model, three subagents, one done): the header shows the running count, the open list the total, off gives dsh's counter back + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-subagent-running.mjs /path/to/dsh/lib/bin.js
# Mobile connect: switch on, QR popover, a fake iPhone pairs and calls dsh through the gateway, switch off + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-mobile-connect.mjs /path/to/dsh/lib/bin.js
# Resume after restart (fake slow model, real quit and start): a running chat and a goal continue, a stopped chat does not
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-resume-restart.mjs /path/to/dsh/lib/bin.js
# Resume after restart with a queue (fake model, real quit and start): text, image, file, a drag and an edit come back in order
PLAYWRIGHT=/path/to/playwright node test/browser-resume-queue.mjs /path/to/dsh/lib/bin.js
# Feature ideas (fake model, made-up project): suggest, drag left, Undo, ✓ starts a new chat in plan mode, ▶ Build now one without, Plan all one for the Later list, a focus topic chip, Copy as checklist + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-feature-ideas.mjs /path/to/dsh/lib/bin.js
# Export chat as Markdown (fake model, made-up project): right-click → Export as Markdown…, copy and save keep the code blocks, switch off + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-export-markdown.mjs /path/to/dsh/lib/bin.js
# Content search (fake model, made-up chats): a message-only word finds its chat with the snippet, switch off + restart = titles only + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-content-search.mjs /path/to/dsh/lib/bin.js
# Turn rollback + Delete chat (fake model, made-up git project): bash edit → ↶ Chat and files → files back, .git unchanged; Delete… → Trash + its thumbnails
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-turn-rollback.mjs /path/to/dsh/lib/bin.js
# Improve prompt (fake model, made-up git project): the wand sends the draft with the chat and the project, the answer replaces the draft, Cmd+Z and Undo bring it back + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-prompt-improve.mjs /path/to/dsh/lib/bin.js
# Goal check (fake model, made-up project): a failing test and a verifier "not done" keep the goal open, the agent's own test run is reused, a pass closes it, a token budget blocks it + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-goal-check.mjs /path/to/dsh/lib/bin.js
# Mark all as read, Copy message link, Edit queued message in place, Redo, Changes → This chat and Hide whitespace (fake model, made-up git projects) + their thumbnails
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-six-features.mjs /path/to/dsh/lib/bin.js
# Changes Tree (fake model, made-up git history): the branch map (counts, colors, arrows), a branch's commits, commit files and diffs, Merged and Waiting files, back marks the box + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-changes-tree.mjs /path/to/dsh/lib/bin.js
# Branches in the workspace tree (fake model, made-up git project): a worktree becomes a project, the agent's new branch moves the chat, a deleted folder leaves the tree + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-branch-tree.mjs /path/to/dsh/lib/bin.js
# Allow for this chat with a time limit (fake model that is also the Auto Review reviewer): the grant ends after 1 hour
PLAYWRIGHT=/path/to/playwright node test/browser-grant-ttl.mjs /path/to/dsh/lib/bin.js
# Next message prediction and Complete while typing (fake models): calls, Tab, Esc, model choice + their thumbnails
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-predict.mjs /path/to/dsh/lib/bin.js
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-complete.mjs /path/to/dsh/lib/bin.js
# Project search in a new chat: A–Z order, filter, Enter + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-project-picker.mjs /path/to/dsh/lib/bin.js
# Queue drag-and-drop and Continue with a queued message (slow fake model)
PLAYWRIGHT=/path/to/playwright node test/browser-queue-drag.mjs /path/to/dsh/lib/bin.js
PLAYWRIGHT=/path/to/playwright node test/browser-continue-queue.mjs /path/to/dsh/lib/bin.js
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-queue-stop-send.mjs /path/to/dsh/lib/bin.js
# Edit queued message in place with images and files (slow fake model) + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-queue-edit.mjs /path/to/dsh/lib/bin.js
# Task board: New task opens dsh's new chat and comes back after the first message, AI tags, live columns, Answer on the board, × with Undo, Clear all with its question (unread cards stay), Removed and Put back (kept after a restart), the switch
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-task-board.mjs /path/to/dsh/lib/bin.js
# Assistant: on by default, sidebar row under Task board, one chat in ~/Assistant (workspace-write), a reminder that runs the chat, chats_list, chat_send after its approval card, an injected chat_send rejected, no tools in other chats, automations of other chats (dsh 0.2.2+), switch off
SHOT=1 CHECK_DELAY=20 PLAYWRIGHT=/path/to/playwright node test/browser-assistant.mjs /path/to/dsh/lib/bin.js
# Subagent models in an old assistant chat: dsh's setting off, two chats, a restart with the setting on: the assistant chat gets one policy event and its subagent runs on the second model, another old chat does not
PLAYWRIGHT=/path/to/playwright node test/browser-assistant-subagent-models.mjs /path/to/dsh/lib/bin.js
# Assistant welcome card: shows above the input on the first open of the assistant chat, goes with the switch and with the first message, not in other chats
PLAYWRIGHT=/path/to/playwright node test/browser-assistant-welcome.mjs /path/to/dsh/lib/bin.js
# Assistant to-do list: the agent adds and removes items (todo_list_add, todo_list_remove), the panel at the right of the chat, the Decisions button and dialog (Done sends "Note done: …", Remove removes at once), the list after a reload, no panel or tools in other chats, the switch
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-assistant-todos.mjs /path/to/dsh/lib/bin.js
PLAYWRIGHT=/path/to/playwright node test/browser-card-stack.mjs /path/to/dsh/lib/bin.js
# Refresh in the Assistant status panel (fake model, Turkish UI): the loading state within 100 ms, the lists in less than a second, "Özet hazırlanıyor…" until the new summary, a turn without a summary, errors with Try again, keyboard, reduced motion, dark theme, the morning summary of a scheduled task opens the card (DSH_NODE runs the DeepSeek Harness app's own dsh)
PLAYWRIGHT=/path/to/playwright node test/browser-status-refresh.mjs /path/to/dsh/lib/bin.js
# Assistant callouts (fake model): the section only in the assistant chat, seven boxes with their labels and colors, the onay button under them, a closed details section (click, Enter, Space), no jump while it streams, light and dark contrast, Turkish labels, plain quotes in another chat, switch off + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-assistant-callouts.mjs /path/to/dsh/lib/bin.js
# Assistant messages only, Show earlier messages (made-up long chats): the first message on screen stays at its place after the click (at the top, below it, a chat at its end), a new reply at the end is still followed; dsh's own Load earlier keeps its place too
PLAYWRIGHT=/path/to/playwright node test/browser-load-older.mjs /path/to/dsh/lib/bin.js
# Quote in reply speed (made-up long Assistant chat, 46 projects): a right-click on selected text shows Copy, Quote in 50 ms or less in a short and a 2000-turn chat; a small scroll and the right-clicks load no hidden older pages
PLAYWRIGHT=/path/to/playwright node test/browser-quote-menu-speed.mjs /path/to/dsh/lib/bin.js
```

```sh
npm run build:locales # after editing locales/<id>.json
npm run build:readme  # after editing docs/features.json
npm test
```

**Yeni özellikler için kural:** Ayarlar → Composer Plus içindeki her özellik satırı bir ekran görüntüsü gösterir. Özellik kimliğini `client.js` içindeki `SHOT_OF` ve `index.js` içindeki `SHOTS` listesine ekleyin. `assets/features/<id>.webp` dosyasını da pakete ekleyin (geçici demo dsh’den, İngilizce arayüzle alınmış, yaklaşık 60 kB veya daha küçük). Özelliği aynı resimle `docs/features.json` dosyasına ekleyin ve `npm run build:readme` komutunu çalıştırın. Bu komut `docs/features/<id>.md` özellik sayfalarını, `README.md` ile çevrilmiş her `README.<id>.md` dosyasındaki özellik listesini ve `llms.txt` içindeki listeyi yazar. Bir özelliğin ekran görüntüsü yoksa `test/shots.test.mjs` başarısız olur. `test/browser-settings-shots.mjs` ise gerçek Ayarlar sayfasını denetler. Her değişiklik için tam kontrol listesi [AGENTS.md](AGENTS.md) dosyasındadır.

Testler, gerçek `client.js` dosyasını sahte bir React/DOM ortamında, gerçek `index.js` dosyasını (Host tarafı) da geçici bir git deposunda çalıştırır. Tether ağ geçidi testleri (`test/tether-gateway.test.mjs`) sahte bir dsh host’u ve gerçek bir TLS ağ geçidi kullanır. iPhone uygulaması `tether/ios` klasöründedir (bkz. [tether/README.md](tether/README.md) ve [tether/AGENTS.md](tether/AGENTS.md)). Her Host rotası, rotanın isteği ve Tether’in bu rotayı çağırıp çağıramayacağı [docs/ROUTES.md](docs/ROUTES.md) dosyasında listelenir. `PLAYWRIGHT=… node test/browser-history.mjs <dsh lib/bin.js>`, mesaj geçmişini gerçek bir tarayıcıda denetler. Bu denetim, kendi `DSH_HOME` klasörü olan geçici bir `dsh web` örneğine karşı çalışır. Çalışan bir `dsh web` adresiyle (`'<dsh web URL with ?token=…>'`) yalnızca özelliğin açık olduğu adımı denetler.

Dil paketleri, `locales/<id>.json` içindeki yalnızca veri içeren JSON dosyalarıdır. `npm run build:locales` bunları tek istemci giriş dosyasına gömer (çeviri hizmeti veya çalışma anında indirme yoktur). `npm test` şunları denetler: her paketin tüm anahtarları kapsaması, yer tutucuların ve satır sonlarının aynı olması, sistem dili/elle seçilen dil davranışı. Yerel olarak yüklenmiş Playwright ile yalıtılmış gerçek uygulama denetimleri için:

```sh
PLAYWRIGHT=/path/to/playwright node test/browser-language.mjs /path/to/dsh/lib/bin.js
```

## License

MIT

`assets/skills/untangle-codebase/SKILL.md`, [caldoai/skills](https://github.com/caldoai/skills) deposundaki `untangle-codebase` becerisidir; © 2026 Maze, MIT Lisansı ([lisansı](assets/skills/untangle-codebase/LICENSE)).

Koruyucu yakın sonuçların ve satır konumlarının sınırlı sayıda karmasını tutar. Örtüşme uyarısı görevi engellemez; yalnız sonucu değişmeyen aynı çağrılar reddedilebilir. Tanınmayan kabuk biçimleri birebir çağrı eşleştirmesinde kalır. Görevin tamamlandığını kanıtlayamaz veya her anlamsal döngüyü yakalayamaz.
