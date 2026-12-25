# dsh-composer-plus — Composer Plus untuk DeepSeek Harness

<div align="center">

[![npm](https://img.shields.io/npm/v/dsh-composer-plus)](https://www.npmjs.com/package/dsh-composer-plus)
[![test](https://github.com/furkancak1r/dsh-composer-plus/actions/workflows/test.yml/badge.svg)](https://github.com/furkancak1r/dsh-composer-plus/actions/workflows/test.yml)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

[English](README.md) · [中文](README.zh.md) · [Türkçe](README.tr.md) · [Español](README.es.md) · [Português (Brasil)](README.pt-BR.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · **Bahasa Indonesia** · [Tiếng Việt](README.vi.md) · [हिन्दी](README.hi.md)

Ini adalah terjemahan. Versi acuannya adalah [README.md](README.md) berbahasa Inggris.

Fitur kenyamanan bergaya Codex untuk UI desktop dan web [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (dsh): panel Perubahan, ide fitur dalam bentuk kartu geser, pencarian teks pesan di bilah samping, putar balik giliran beserta pemulihan file, penghapusan obrolan ke Tong Sampah, nama proyek di bawah kotak pesan, status proyek di bilah samping, riwayat input, pintasan mode rencana, Lanjutkan sekali klik, melanjutkan obrolan yang sedang berjalan setelah mulai ulang, seret dan lepas antrean, tautan sesi, ekspor obrolan sebagai Markdown, izin Tinjauan otomatis per obrolan, notifikasi latar belakang, obrolan asisten Damon, papan tugas untuk obrolan, memori proyek, akses dari iPhone dengan aplikasi Tether, dan pembaruan otomatis.

**Singkatnya:** satu plugin DeepSeek Harness (npm `dsh-composer-plus`, tampil sebagai **Composer Plus** di Pengaturan → Plugin) yang menambahkan panel Perubahan git, kartu ide fitur bergaya Tinder, pencarian bilah samping yang juga menemukan kata di dalam pesan, ↶ putar balik giliran (obrolan saja, atau obrolan dan file), Hapus obrolan, nama proyek di bawah kotak pesan, riwayat input ↑/↓, tombol alih `/plan` dengan Shift+Tab, ▶ Lanjutkan sekali klik, Lanjutkan setelah mulai ulang, pengurutan ulang antrean dengan seret dan lepas, Salin tautan sesi, Ekspor sebagai Markdown, “Izinkan untuk obrolan ini” untuk Tinjauan otomatis, notifikasi latar belakang, obrolan asisten Damon, papan tugas untuk obrolan, memori proyek, akses dari iPhone (Koneksi seluler, aplikasi Tether), 11 bahasa antarmuka tambahan, dan pembaruan otomatis.

<p align="center"><img src="docs/images/hero.webp" width="820" alt="DeepSeek Harness dengan Composer Plus: proyek yang sedang berjalan menampilkan spinner di bilah samping, dan panel Perubahan menampilkan diff git"></p>
<p align="center"><img src="docs/images/damon.webp" width="820" alt="Chat Damon dengan panel statusnya (data demo)"></p>

</div>

<!-- BEGIN GENERATED CONTENTS: the links follow the headings of this file; run npm run build:readme -->

## Daftar isi

- [Instalasi](#instalasi)
- [Fitur](#fitur)
- [Pengaturan](#pengaturan)
- [Pintasan keyboard](#pintasan-keyboard)
- [Kompatibilitas](#kompatibilitas)
- [Privasi dan keamanan](#privasi-dan-keamanan)
- [Pemecahan masalah](#pemecahan-masalah)
- [Batasan](#batasan)
- [Pertanyaan umum](#pertanyaan-umum)
- [Pengembangan](#pengembangan)
- [License](#license)

<!-- END GENERATED CONTENTS -->

Plugin komunitas tidak resmi. Pemeriksaan pembaruan melakukan panggilan jaringan (rilis GitHub dan registri npm). Nonaktifkan **Pembaruan otomatis** untuk menghentikannya saat dsh dimulai. **Paket skill bahasa Turki** (aktif secara default) mengunduh turkish-anti-ai-skill dari GitHub dan memeriksa versi baru sekali sehari, hanya saat **Bahasa aplikasi** adalah Türkçe; matikan di **Pengaturan → Composer Plus** untuk menghentikan panggilan ini. **Ide fitur** memanggil model obrolan Anda sendiri hanya saat Anda mengklik **Sarankan fitur**. **Prediksi pesan berikutnya** (aktif secara default) memanggil model yang dipilih di Pengaturan (model default dsh, kecuali Anda memilih yang lain) satu kali setelah setiap giliran selesai, tanpa klik. Nonaktifkan di **Pengaturan → Composer Plus** untuk menghentikan panggilan ini. **Lengkapi saat mengetik** (nonaktif secara default) memanggil model yang dipilih untuknya (secara default model prediksi) di setiap jeda saat Anda mengetik, setelah Anda mengaktifkannya. **Sempurnakan prompt** memanggil model hanya saat Anda mengklik tongkat ajaibnya. **Papan tugas** memanggil model obrolan baru satu kali untuk label setiap tugas yang Anda mulai di papan. Dengan pengaturan **Ringkasan AI** (default-nya **Cepat (tanpa AI)**), papan juga memanggil model obrolan yang sedang berjalan untuk catatan progres singkat saat Anda melihat progres tugas itu di papan atau di Tether. **Pemeriksaan tujuan** (aktif secara default) memanggil model satu kali setiap kali agen menandai `/goal` sebagai selesai dalam putaran otomatis. Fitur berikut aktif secara default dan memanggil model tanpa klik: **Kabar obrolan dari Asisten** (satu giliran obrolan asisten untuk setiap kelompok kabar), **Saran memori otomatis** (paling banyak satu panggilan setelah giliran selesai), **Tinjauan antrean otomatis** (memulai hingga 8 tugas dari antrean Damon sekaligus), **Lanjutan tujuan** (dsh memulai putaran berikutnya dari `/goal` yang aktif), dan **Lanjutkan setelah mulai ulang** (obrolan yang terputus saat dsh ditutup). **Lanjutkan setelah gangguan AIProxy** (aktif secara default) juga melanjutkan obrolan yang terputus karena gangguan AIProxy, paling banyak dua kali per jam di setiap obrolan. Jika bahasa aplikasi bukan bahasa Inggris, **Panel status Asisten** (aktif secara default) memanggil model default dsh untuk menerjemahkan baris hasil baru dari tugas subagen. **Langkah terencana** (aktif secara default) menambahkan sekitar 500 token ke permintaan obrolan. Anda dapat menonaktifkan masing-masing di **Pengaturan → Composer Plus**. **Koneksi seluler** (nonaktif secara default) menerima koneksi iPhone dari jaringan lokal atau tailnet Anda hanya setelah Anda mengaktifkannya.

## Instalasi

**Aplikasi desktop:** Pengaturan → Plugin → **Tambahkan plugin** → masukkan `dsh-composer-plus` → **Aktifkan sekarang**.
Anda juga dapat menempelkan `https://github.com/furkancak1r/dsh-composer-plus` sebagai pengganti nama npm.

**Profil web / CLI:**

```sh
dsh plugin --profile web add dsh-composer-plus
```

Lalu mulai ulang dsh. (CLI tidak dapat memasang plugin ke profil desktop; profil itu dikelola oleh aplikasi.)

> pnpm milik dsh melewati versi yang berumur kurang dari 24 jam. Tepat setelah rilis, tambahkan versinya: `dsh-composer-plus@1.54.0`.

## Fitur

<!-- BEGIN GENERATED FEATURES: edit docs/features.json, then run npm run build:readme -->

- <a id="feature-changespanel"></a>[Panel perubahan](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-changespanel)
- <a id="feature-featureideas"></a>[Ide fitur](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-featureideas)
- <a id="feature-contentsearch"></a>[Pencarian isi](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-contentsearch)
- <a id="feature-turnrollback"></a>[Putar balik giliran](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-turnrollback)
- <a id="feature-deletechat"></a>[Hapus obrolan](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-deletechat)
- <a id="feature-projectname"></a>[Nama proyek di kotak pesan](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-projectname)
- <a id="feature-inputhistory"></a>[Riwayat input](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-inputhistory)
- <a id="feature-plantoggle"></a>[Mode rencana Shift+Tab](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-plantoggle)
- <a id="feature-keepfocus"></a>[Pertahankan fokus composer](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-keepfocus)
- <a id="feature-longpaste"></a>[Tempelan panjang sebagai file](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-longpaste)
- <a id="feature-questionfit"></a>[Sesuaikan kartu pertanyaan dengan jendela](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-questionfit)
- <a id="feature-headerfit"></a>[Sesuaikan header chat dengan jendela](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-headerfit)
- <a id="feature-windowsize"></a>[Ingat ukuran jendela](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-windowsize)
- <a id="feature-codextheme"></a>[Tema gelap Codex](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-codextheme)
- <a id="feature-lightspinners"></a>[Ikon berjalan yang ringan](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-lightspinners)
- <a id="feature-uimotion"></a>[Animasi antarmuka](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-uimotion)
- <a id="feature-subagentrunning"></a>[Subagen yang berjalan di header chat](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-subagentrunning)
- <a id="feature-continuebutton"></a>[Lanjutkan Sekali Klik](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-continuebutton)
- <a id="feature-resumeafterrestart"></a>[Lanjutkan setelah mulai ulang](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-resumeafterrestart)
- <a id="feature-outageresume"></a>[Lanjutkan setelah gangguan AIProxy](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-outageresume)
- <a id="feature-queuereorder"></a>[Seret dan lepas antrean](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-queuereorder)
- <a id="feature-queueedit"></a>[Edit pesan antrean di tempat](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-queueedit)
- <a id="feature-stopsendfirst"></a>[Dahulukan pesan setelah Hentikan](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-stopsendfirst)
- <a id="feature-copydeeplink"></a>[Salin tautan sesi](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-copydeeplink)
- <a id="feature-copymessagelink"></a>[Salin tautan pesan](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-copymessagelink)
- <a id="feature-exportmarkdown"></a>[Ekspor obrolan sebagai Markdown](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-exportmarkdown)
- <a id="feature-copyprojectpath"></a>[Salin jalur proyek](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-copyprojectpath)
- <a id="feature-projectpin"></a>[Sematkan proyek](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-projectpin)
- <a id="feature-projectpicker"></a>[Pencarian proyek di obrolan baru](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-projectpicker)
- <a id="feature-defaultworkspace"></a>[Ruang kerja default untuk Sesi Baru](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-defaultworkspace)
- <a id="feature-findinchat"></a>[Cari di obrolan](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-findinchat)
- <a id="feature-worktreechats"></a>[Branch per obrolan](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-worktreechats)
- <a id="feature-mergedworktreecleanup"></a>[Bersihkan worktree yang sudah digabung](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-mergedworktreecleanup)
- <a id="feature-branchtree"></a>[Branch di pohon ruang kerja](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-branchtree)
- <a id="feature-nextprediction"></a>[Prediksi pesan berikutnya](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-nextprediction)
- <a id="feature-typingcompletion"></a>[Lengkapi saat mengetik](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-typingcompletion)
- <a id="feature-promptimprove"></a>[Sempurnakan prompt](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-promptimprove)
- <a id="feature-goalcheck"></a>[Pemeriksaan tujuan](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-goalcheck)
- <a id="feature-goalcontinue"></a>[Lanjutan tujuan](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-goalcontinue)
- <a id="feature-handoffchat"></a>[Lanjutkan di obrolan baru](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-handoffchat)
- <a id="feature-contextbreakdown"></a>[Rincian konteks](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-contextbreakdown)
- <a id="feature-plannedsteps"></a>[Langkah terencana](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-plannedsteps)
- <a id="feature-advisor"></a>[Model penasihat](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-advisor)
- <a id="feature-turkishskill"></a>[Paket skill bahasa Turki](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-turkishskill)
- <a id="feature-untanglecodebase"></a>[Rapikan basis kode](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-untanglecodebase)
- <a id="feature-protectedfiles"></a>[File yang dilindungi](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-protectedfiles)
- <a id="feature-blockedcommands"></a>[Perintah yang diblokir](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-blockedcommands)
- <a id="feature-taskboard"></a>[Papan tugas](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-taskboard)
- <a id="feature-pdos"></a>[Hari ini dan tugas](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-pdos)
- <a id="feature-watchers"></a>[Pemantau](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-watchers)
- <a id="feature-durablejobs"></a>[Pekerjaan persisten](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-durablejobs)
- <a id="feature-loginrunner"></a>[Jalankan dsh saat masuk](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-loginrunner)
- <a id="feature-virtualmemory"></a>[Memori virtual Damon](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-virtualmemory)
- <a id="feature-assistant"></a>[Asisten](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-assistant)
- <a id="feature-assistantapart"></a>[Asisten terpisah dari obrolan](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-assistantapart)
- <a id="feature-assistantchatview"></a>[Hanya pesan di Asisten](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-assistantchatview)
- <a id="feature-assistantcallouts"></a>[Kotak asisten](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-assistantcallouts)
- <a id="feature-assistantfree"></a>[Asisten selalu bebas](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-assistantfree)
- <a id="feature-assistantnotify"></a>[Kabar obrolan dari Asisten](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-assistantnotify)
- <a id="feature-assistanttodos"></a>[Panel status Asisten](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-assistanttodos)
- <a id="feature-assistantautoqueue"></a>[Tinjauan antrean otomatis](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-assistantautoqueue)
- <a id="feature-assistantreplycards"></a>[Kartu balasan asisten](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-assistantreplycards)
- <a id="feature-projectmemory"></a>[Memori proyek](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-projectmemory)
- <a id="feature-memoryhistory"></a>[Riwayat versi memori](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-memoryhistory)
- <a id="feature-memoryexport"></a>[Ekspor memori ke AGENTS.md](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-memoryexport)
- <a id="feature-memorysource"></a>[Tautan sumber catatan memori](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-memorysource)
- <a id="feature-memorycopy"></a>[Salin memori ke proyek lain](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-memorycopy)
- <a id="feature-memorystale"></a>[Temukan catatan memori yang usang](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-memorystale)
- <a id="feature-memoryperchat"></a>[Jangan gunakan memori di chat ini](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-memoryperchat)
- <a id="feature-memorysuggest"></a>[Saran memori otomatis](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-memorysuggest)
- <a id="feature-allowforchat"></a>[Izinkan untuk obrolan ini](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-allowforchat)
- <a id="feature-rejectnote"></a>[Tolak dengan catatan](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-rejectnote)
- <a id="feature-secretinput"></a>[Input rahasia](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-secretinput)
- <a id="feature-quotereply"></a>[Kutip dalam balasan](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-quotereply)
- <a id="feature-previewquote"></a>[Kutip dari pratinjau file](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-previewquote)
- <a id="feature-sidechat"></a>[Obrolan samping](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-sidechat)
- <a id="feature-diffcomments"></a>[Catatan diff](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-diffcomments)
- <a id="feature-projectstatus"></a>[Status proyek](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-projectstatus)
- <a id="feature-sessionbranch"></a>[Branch Git di baris obrolan](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-sessionbranch)
- <a id="feature-markprojectread"></a>[Tandai semua sudah dibaca](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-markprojectread)
- <a id="feature-activeprojectsfirst"></a>[Proyek aktif di atas](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-activeprojectsfirst)
- <a id="feature-recentprojects"></a>[Filter proyek terbaru](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-recentprojects)
- <a id="feature-collapseprojects"></a>[Ciutkan semua proyek](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-collapseprojects)
- <a id="feature-statusorder"></a>[Urutkan menurut status](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-statusorder)
- <a id="feature-notifications"></a>[Notifikasi latar belakang](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-notifications)
- <a id="feature-idleswitch"></a>[Buka obrolan yang menunggu saat tidak aktif](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-idleswitch)
- <a id="feature-nextwaiting"></a>[Obrolan menunggu berikutnya](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-nextwaiting)
- <a id="feature-optionpicks"></a>[Tombol opsi](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-optionpicks)
- <a id="feature-approvebutton"></a>[Tombol Setujui](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-approvebutton)
- <a id="feature-language"></a>[Bahasa aplikasi](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-language)
- <a id="feature-mobileconnect"></a>[Koneksi seluler (iPhone)](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-mobileconnect)
- <a id="feature-remotecomputers"></a>[Komputer jarak jauh](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-remotecomputers)
- <a id="feature-autoupdate"></a>[Pembaruan otomatis](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-autoupdate)
- <a id="feature-featurefilter"></a>[Filter aktif/nonaktif](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-featurefilter)
- <a id="feature-categoryfilter"></a>[Filter kategori](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-categoryfilter)
- <a id="feature-issuereport"></a>[Laporkan isu](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-issuereport)
- <a id="feature-backup"></a>[Pencadangan](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-backup)
- <a id="feature-autobackup"></a>[Pencadangan otomatis](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-autobackup)
- <a id="feature-sessiondoctor"></a>[Pemeriksaan log sesi](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-sessiondoctor)
- <a id="feature-rescueconsole"></a>[Konsol penyelamat](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-rescueconsole)
- <a id="feature-agentprofiles"></a>[Profil agen](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-agentprofiles)
- <a id="feature-auditlog"></a>[Log audit tindakan](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-auditlog)
- <a id="feature-diagnostics"></a>[Diagnostik](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-diagnostics)
- <a id="feature-turnduration"></a>[Durasi balasan](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-turnduration)
- <a id="feature-instructioncheck"></a>[Pemeriksaan berkas instruksi](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-instructioncheck)
- <a id="feature-lostrulewarning"></a>[Peringatan aturan hilang](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-lostrulewarning)
- <a id="feature-reviewlock"></a>[Kunci tinjauan](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md#feature-reviewlock)

<!-- END GENERATED FEATURES -->

Tombol, tooltip, pemberitahuan, dan notifikasi mengikuti bahasa dsh yang dipilih (lihat Bahasa aplikasi di bawah).

## Pengaturan

Setiap fitur dapat diaktifkan atau dinonaktifkan secara terpisah: dsh **Pengaturan → Composer Plus**. Setiap baris memiliki tangkapan layar kecil: arahkan penunjuk ke gambar itu untuk pratinjau yang lebih besar, atau klik untuk membukanya dalam ukuran penuh (`Esc` menutupnya). Kotak **Cari fitur** di bagian atas memfilter halaman menurut nama atau deskripsi (bahasa apa pun, tanpa membedakan huruf besar-kecil dan aksen); `Esc` mengosongkannya. Di sampingnya, **Semua**, **Aktif**, dan **Nonaktif** menampilkan semua fitur, hanya yang aktif, atau hanya yang nonaktif (matikan **Filter aktif/nonaktif** untuk menyembunyikannya). Setelahnya, menu **Kategori** hanya menampilkan fitur dari satu bagian dsh, misalnya **Kotak pesan dan antrean** (matikan **Filter kategori** untuk menyembunyikannya). Setiap baris memiliki sakelar dan deskripsi singkat. **?** kecil setelah nama baris membuka baris fitur itu di [halaman fitur](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/id.md) dalam bahasa antarmuka dsh. Perubahan langsung berlaku tanpa mulai ulang dan diingat di perangkat itu. Semua fitur aktif secara default, kecuali 12 fitur ini: **Koneksi seluler (iPhone)**, **Komputer jarak jauh**, **Lengkapi saat mengetik**, **Branch di pohon ruang kerja**, **Pencadangan otomatis**, **Model penasihat**, **Tema gelap Codex**, **Tempelan panjang sebagai file**, **Jalankan dsh saat masuk**, **Bersihkan worktree yang sudah digabung**, **Profil agen**, dan **Log audit tindakan**. Sakelar yang Anda nonaktifkan tetap nonaktif. Host dsh menyimpan sakelar setiap fitur yang pekerjaannya berjalan di Host, jadi sakelar itu berlaku untuk setiap jendela dan tetap ada setelah mulai ulang. Host juga menyimpan pilihan **Model** untuk **Prediksi pesan berikutnya**, untuk **Lengkapi saat mengetik** (bawaannya **Sama dengan prediksi pesan berikutnya**), untuk **Sempurnakan prompt**, untuk **Pemeriksaan tujuan** (keduanya bawaannya **Sama dengan model obrolan**), serta **Batas waktu** untuk **Izinkan untuk obrolan ini** (bawaannya 1 jam). **Pencarian isi** baru berubah setelah dsh dimulai ulang (dsh membacanya saat dimulai). Sampai saat itu, barisnya menampilkan **Mulai ulang dsh agar perubahan ini berlaku.**

<p align="center"><img src="docs/images/settings.webp" width="720" alt="Pengaturan → Composer Plus: pencarian fitur, pemilih bahasa, baris pembaruan, dan satu sakelar per fitur, dengan pratinjau tangkapan layar saat penunjuk diarahkan"></p>

### Bahasa aplikasi

Buka **Pengaturan → Composer Plus → Bahasa aplikasi**, lalu pilih **Bahasa sistem** atau salah satu dari 13 bahasa:

English · 中文 · Türkçe · Español · Português (Brasil) · Français · Deutsch · Русский · 日本語 · 한국어 · Bahasa Indonesia · Tiếng Việt · हिन्दी

<p align="center"><img src="docs/images/language-tr.webp" width="720" alt="Antarmuka DeepSeek Harness yang dialihkan ke Türkçe"></p>

Seluruh aplikasi langsung berganti bahasa. Pilihan ini adalah `locale.preference` tersimpan milik dsh sendiri (sama dengan Umum → Bahasa), jadi pilihan tetap ada setelah mulai ulang. **Bahasa sistem** menghapus pilihan itu: aplikasi desktop mengikuti bahasa OS, UI web mengikuti bahasa browser, dan bahasa yang tidak didukung kembali ke bahasa Inggris. Memasang plugin tidak pernah menimpa bahasa yang sudah Anda pilih.

Setiap paket berisi 6.845 teks: setiap teks UI dsh `0.2.2-rc.5`, `0.2.3-alpha.2`, dan `0.2.3-alpha.3` (obrolan, bilah samping, pengaturan, persetujuan, jadwal, pratinjau file, pengelola plugin, pasar plugin), kontrol milik plugin ini, dan plugin populer [dsh-rewind](https://github.com/SiriLee/dsh-rewind). Yang tidak diterjemahkan: pesan Anda, output model, kode, nama perintah garis miring (`/plan`, `/compact`), label milik penyedia seperti tingkat penalaran `High`, teks plugin lain, serta menu bawaan dan dialog pembaruan aplikasi desktop (dsh hanya menyediakannya dalam bahasa Inggris/Mandarin). Teks yang ditambahkan oleh dsh versi lebih baru tampil dalam bahasa Inggris sampai paket diperbarui. Jika plugin lain sudah menyediakan suatu bahasa, plugin itu tetap memegang bahasa tersebut. Mulai dsh 0.2.2, dsh sendiri menyediakan 日本語, Español, Français, Deutsch, dan Русский: untuk bahasa-bahasa ini teks dsh sendiri yang dipakai, dan paket hanya menambahkan teks plugin (Português (Brasil) tetap menjadi bahasa terpisah di samping Português milik dsh).

## Pintasan keyboard

| Tombol | Tempat | Tindakan |
|---|---|---|
| `↑` / `↓` | kotak pesan kosong | pesan terkirim sebelumnya / berikutnya |
| `Shift+Tab` | kotak pesan | tambah/hapus `/plan `, atau keluar dari mode rencana |
| `↑` / `↓` | pegangan antrean yang difokuskan | pindahkan pesan dalam antrean |
| `Esc` | saat menyeret | batalkan perpindahan |
| `→` / `←` | halaman Ide fitur | buat / lewati kartu teratas |
| `↓` | halaman Ide fitur | simpan kartu teratas di daftar Nanti milik proyek |
| `↑` | halaman Ide fitur | buat kartu teratas sekarang, tanpa rencana |
| `Z` | halaman Ide fitur | kembalikan kartu terakhir yang dilewati |
| `Enter` | menu proyek obrolan baru, kotak pencarian | pilih hasil pertama |
| `↑` / `↓` | menu proyek obrolan baru | berpindah di antara proyek yang ditampilkan |
| `Esc` | menu proyek obrolan baru, kotak pencarian | kosongkan pencarian (tekan lagi untuk menutup menu) |
| `Tab` | kotak pesan kosong dengan prediksi | masukkan prediksi ke kotak pesan |
| `Tab` | pelengkapan abu-abu setelah kursor | tambahkan pelengkapan ke pesan |
| `Esc` | kotak pesan kosong dengan prediksi | sembunyikan prediksi |
| `Cmd/Ctrl+Z` | kotak pesan, setelah **Sempurnakan prompt** | kembalikan teks yang Anda ketik |
| `Esc` | kotak pesan, saat **Sempurnakan prompt** berjalan | batalkan penyempurnaan |
| `Enter` / `Esc` | editor pesan antrean | simpan / batalkan edit |
| `Cmd+F` di Mac, `Ctrl+F` di Windows dan Linux | obrolan yang terbuka | buka **Cari di obrolan** |
| `Enter` / `Shift+Enter`, `↓` / `↑` | kotak **Cari di obrolan** | kecocokan berikutnya / sebelumnya |
| `Esc` | kotak **Cari di obrolan** | tutup kotak |
| `Cmd+Shift+E` di Mac, `Ctrl+Shift+E` di Windows dan Linux | di mana saja dalam dsh | buka **Obrolan menunggu berikutnya** (ubah di halaman pintasan keyboard dsh) |
| `Cmd+Shift+K` di Mac, `Ctrl+Shift+K` di Windows dan Linux | di mana saja dalam dsh | buka **Papan tugas** (ubah di halaman pintasan keyboard dsh) |
| `1`–`9` | kartu pertanyaan dsh, tidak di kolom jawabannya | pilih opsi itu (**Tombol opsi**) |

Menu `/` atau `@` yang terbuka memakai tombol-tombol ini untuk dirinya sendiri.

## Kompatibilitas

Diuji pada dsh `0.2.2-rc.5`, `0.2.3-alpha.2`, `0.2.3-alpha.3`, `0.3.0-rc.2`, `0.3.0-rc.5`, dan `0.4.0-alpha.1` (web). Aplikasi desktop tidak diuji pada versi ini. CI menjalankan pengujian pada setiap push. Di `0.3.0-rc.5` dan `0.4.0-alpha.1` (2026-12-24), 103 dari 107 pengujian browser lulus. 4 lainnya juga gagal di `0.3.0-rc.4`.

## Privasi dan keamanan

- **Lanjutkan:** endpoint lokal yang terautentikasi hanya melanjutkan giliran terakhir yang terinterupsi, menolak permintaan yang usang atau duplikat, dan mempertahankan hook persetujuan yang ada. Endpoint ini tidak mengirim pesan pengguna baru.
- **Lanjutkan setelah mulai ulang:** aktif secara default. Nonaktifkan di **Pengaturan → Composer Plus**. Bagian Host hanya menyimpan ID obrolan dan waktu mulai di `$DSH_HOME/storages/dsh-composer-plus/resume.json` (izin akses hanya untuk pemilik), dan file ini tidak keluar dari mesin Anda. Fitur ini melanjutkan obrolan hanya jika log dsh sendiri menyatakan bahwa dsh (bukan Anda) yang menghentikan giliran terakhirnya. Persetujuan dan Tinjauan otomatis berlaku untuk giliran yang dilanjutkan seperti biasa. Giliran ini memanggil model obrolan tersebut.

- **Panel perubahan:** git berjalan dalam mode hanya-baca di mesin Anda, di folder obrolan itu sendiri, melalui kanal `/api` dsh yang terautentikasi. Git tidak pernah melakukan commit, stage, atau fetch, dan hanya menampilkan jalur yang didaftarkan oleh git sendiri. Pohon mencantumkan hingga 1000 branch lokal dan remote serta menampilkan 300 commit terbaru dari satu branch: hanya garis induk pertamanya, jadi commit merge mewakili commit yang dibawanya. Pohon tidak pernah berpindah branch (checkout). **Obrolan ini** membaca log milik obrolan untuk menemukan file yang ditulis oleh alat file obrolan itu, lalu membandingkannya dengan snapshot Putar balik giliran milik obrolan di folder sementara yang langsung dihapus; fitur ini tidak menulis apa pun ke repositori Anda atau ke penyimpanan snapshot.
- **Ide fitur:** tidak ada yang berjalan sampai Anda mengklik **Sarankan fitur**. Setelah itu, bagian Host hanya membaca folder obrolan itu sendiri (browser tidak pernah mengirim jalur): nama entri tingkat atas, 6 kB pertama dari README, AGENTS.md, dan manifes (`package.json`, `pyproject.toml`, `Cargo.toml`, `go.mod`, …), kerangka sisa README (judul bagian, baris tabel, butir daftar; paling banyak 6 kB), serta judul commit terbaru (`git log --format=%s`, paling banyak 6 kB), total paling banyak 28 kB. Bagian Host melewati `.env*`, file kunci, dan folder seperti `node_modules`. Bagian Host juga hanya membaca file biasa yang tetap berada di dalam folder: symlink yang menunjuk ke luar folder, FIFO, atau perangkat akan dilewati. Ringkasan ini dikirim ke model yang dipakai obrolan, melalui pengaturan penyedia bawaan dsh, sebagai satu permintaan; ringkasan ini tidak ditambahkan ke obrolan mana pun. Tidak ada yang ditulis ke proyek. Ide yang digeser ke kanan memulai obrolan baru dalam mode rencana, jadi persetujuan dan tinjauan rencana berlaku seperti biasa. **Buat sekarang** memulai obrolan tanpa mode rencana: model dapat langsung mengubah file, dengan persetujuan obrolan yang biasa dan Tinjauan otomatis. Ide yang disimpan untuk nanti (judul, ringkasan, alasan, upaya) disimpan bersama jalur folder proyek di `storages/dsh-composer-plus/later.json` di dalam dsh home (file hanya untuk pemilik); tidak ada yang masuk ke proyek. Riwayat ide yang disarankan (judul, ringkasan, alasan, upaya, tanggal, sudah dimulai atau belum) disimpan dengan cara yang sama di `storages/dsh-composer-plus/idea-history.json`, paling banyak 200 per proyek (yang terlama keluar lebih dulu); judul-judulnya dikirim ke model bersama **Sarankan fitur** atau **Ambil saran** berikutnya di proyek itu. Halaman **Ambil saran** mengirim ringkasan yang sama dengan cara yang sama, hanya saat Anda mengklik **Ambil saran**.
- **Pencarian isi:** tidak ada kode baru yang mencari di obrolan Anda. Plugin hanya mengaktifkan indeks pesan bawaan dsh (SQLite FTS5, `dsh-session-query-sqlite`) dan memberinya sebuah file, `$DSH_HOME/cache/composer-plus/session-search.db` (file dan folder hanya untuk pemilik). File ini berisi teks pesan pengguna dan asisten Anda, jadi sama privatnya dengan log obrolan di `$DSH_HOME/sessions`. Tidak ada yang keluar dari mesin Anda. File ini adalah salinan yang dapat dibuat ulang oleh dsh: Anda dapat menghapusnya saat dsh ditutup. Sakelarnya ada di `$DSH_HOME/storages/dsh-composer-plus/content-search.json`.
- **Putar balik giliran:** sebelum setiap pesan Anda, Host mengambil snapshot git dari folder obrolan ke penyimpanannya sendiri, `$DSH_HOME/cache/composer-plus/rollback/<chat>.git` (folder hanya untuk pemilik). Penyimpanan ini berisi salinan file di folder itu yang terlihat oleh git (bukan file yang diabaikan), jadi sama privatnya dengan proyek. Fitur ini membaca objek repositori Anda (tanpa menyalin apa yang sudah dimiliki git) dan tidak pernah menulis index, `HEAD`, branch, tag, stash, atau config repositori Anda. Satu-satunya perubahan yang dibuat git di sana adalah stempel waktu yang lebih baru pada file objek yang dipakai ulang (ini menunda pembersihannya oleh `git gc`). Putar balik dengan file hanya menulis file biasa di dalam folder obrolan; symlink, pipe, dan apa pun di luar folder dilewati. Tidak ada yang keluar dari mesin Anda. Anda dapat menghapus penyimpanan ini saat dsh ditutup (putar balik lalu hanya berlaku untuk obrolan, sampai ada pesan baru). **Hapus obrolan** juga menghapus penyimpanan milik obrolan itu. Sakelarnya ada di `$DSH_HOME/storages/dsh-composer-plus/rollback.json`. Putar balik dengan file juga menyimpan file seperti keadaannya tepat sebelum putar balik (`refs/r/…` di penyimpanan yang sama), untuk **Ulangi**; putar balik yang sudah diulangi dicatat di `$DSH_HOME/storages/dsh-composer-plus/redone.json` (hanya untuk pemilik).
- **Buka isu GitHub** (Ide fitur → daftar **Nanti**): hanya berjalan saat Anda mengkliknya. Bagian Host menjalankan GitHub CLI milik Anda sendiri (`gh issue create`) di folder obrolan, dengan judul dan ringkasan ide yang tersimpan (serta alasan ide itu penting); `gh` memakai login-nya sendiri dan remote GitHub folder itu, jadi isu dibuat di repositori tersebut dengan akun Anda, dan GitHub menampilkannya kepada semua orang yang dapat melihat repositori itu. dsh menghapus variabel yang namanya mirip token dari perintah yang dijalankannya; jika Anda memberi `gh` token melalui `GH_TOKEN` atau `GITHUB_TOKEN`, plugin hanya meneruskan variabel itu ke `gh`. Tautan isu disimpan bersama ide di `later.json`.
- **Laporkan isu** (Pengaturan → Composer Plus → **Laporkan isu…**, atau menu **…** obrolan → **Laporkan isu Composer Plus…**): tidak ada yang berjalan sampai Anda mengklik. **Tulis draf** hanya mengirim jenis dan teks yang Anda ketik (bukan obrolan, bukan proyek) ke model default dsh, dalam satu panggilan. Bagian Host menambahkan satu baris berisi versi Composer Plus, dsh, dan sistem operasi, serta mengganti jalur folder home Anda dengan `~`. **Buka isu** menjalankan GitHub CLI milik Anda sendiri (`gh issue create --repo furkancak1r/dsh-composer-plus`) dengan login `gh` Anda, jadi isu ini publik dan menampilkan akun GitHub Anda. Teks yang tampak seperti kunci, token, atau kata sandi ditolak dan tidak keluar dari Mac Anda.
- **Obrolan yang mengubah file ini** (Perubahan, menu "…" sebuah file): bagian Host membaca log obrolan yang foldernya ada di repositori yang sama, sebagaimana dsh menyimpannya, lalu mengembalikan judul setiap obrolan, waktunya, dan baris pertama permintaannya; bagian Host tidak pernah membuka file itu sendiri.
- **Branch Git di baris obrolan:** bagian Host menjalankan `git branch --show-current` (hanya baca) di folder obrolan saat giliran dimulai dan saat berakhir, dan hanya menyimpan ID obrolan, nama branch, dan waktunya di `$DSH_HOME/storages/dsh-composer-plus/session-branches.json` (file hanya untuk pemilik, 2000 obrolan terbaru). Sakelarnya ada di `branches.json` di sebelahnya.
- **Cari di obrolan** hanya berjalan di halaman: fitur ini membaca teks yang ditampilkan halaman dan tidak mengirim apa pun.
- **Ekspor obrolan sebagai Markdown:** bagian Host hanya membaca log milik obrolan itu (pesan yang sama dengan yang ditampilkan dsh) dan memberikannya ke halaman; bagian ini tidak membaca file proyek dan tidak mengirim apa pun lewat jaringan. Markdown hanya masuk ke papan klip Anda atau ke file yang Anda simpan.
- **Hapus obrolan:** memindahkan folder log milik obrolan (`$DSH_HOME/sessions/<project>/<chat>`) ke Tong Sampah. Folder proyek tidak disentuh.
- **Izinkan untuk obrolan ini:** izin disimpan beserta waktu pemberiannya di `$DSH_HOME/storages/dsh-composer-plus/chat-grants.json` (izin akses hanya untuk pemilik). Satu izin berlaku untuk satu alat tertentu di satu obrolan, sampai batas waktu berakhir (1 jam secara default). Jika alat itu dapat menulis, izin itu juga mencakup penulisan apa pun. Cabut izin dari chip di header.
- Tinjauan otomatis tetap berjalan pada setiap panggilan; tinjauan yang gagal tidak pernah diizinkan secara otomatis.
- **Koneksi seluler:** nonaktif sampai Anda mengaktifkannya. Selama aktif, bagian Host menjalankan gateway Tether: HTTPS di port 19390 yang hanya menerima subnet Wi-Fi dan tailnet Anda (100.64.0.0/10), serta halaman pemasangan di `127.0.0.1:19391` (hanya Mac ini). Ponsel memerlukan kode sekali pakai dari kode QR (berlaku 5 menit) dan klik **Approve** dari Anda di Mac. Ponsel menyematkan (pin) sertifikat gateway. Mac hanya menyimpan hash token setiap ponsel (30 hari, diperpanjang selama dipakai); **Remove** langsung menutup koneksi ponsel itu. Ponsel hanya dapat memanggil daftar metode dsh yang diizinkan (obrolan, prompt, lampiran, perintah garis miring, persetujuan, pertanyaan, model, agen, tujuan), bukan pengaturan, kredensial, browser file, atau terminal. "Tailscale only" menolak setiap koneksi dari jaringan lokal, termasuk koneksi yang sudah terbuka. Log akses menyimpan 200 percobaan koneksi terbaru (waktu, alamat IP, nama perangkat, diizinkan atau ditolak, dan alasannya) di `access.json`; log ini tidak pernah menyimpan token atau kode pemasangan. Data: `$DSH_HOME/storages/dsh-composer-plus/mobile/` (file hanya untuk pemilik). Detail: [tether/README.md](tether/README.md).
- **Komputer jarak jauh:** nonaktif sampai Anda mengaktifkannya di setiap Mac. **Izinkan komputer lain membuka Mac ini** membuka port HTTPS kedua (19392) hanya di alamat Tailscale Mac ini (tidak di Wi-Fi, dan tidak diumumkan dengan Bonjour). Mac lain memerlukan tautan pemasangan sekali pakai (berlaku 5 menit), sertifikat yang cocok (disematkan), dan klik **Setujui** dari Anda. Mac ini hanya menyimpan hash token Mac itu. Komputer yang dipasangkan mendapat kendali penuh atas dsh di Mac ini, seolah-olah Anda memakainya di sini: obrolan, model, alat, file, dan terminalnya. Hapus komputer itu di panel Pengaturan, dan koneksinya langsung ditutup. Mac yang membuka Mac lain menyimpan token komputer itu di `$DSH_HOME/storages/dsh-composer-plus/computers.json` (hanya untuk pemilik). Mac itu membuka relay di `127.0.0.1` untuk setiap komputer yang Anda pilih. Halaman mendapat tautan sekali pakai (berlaku 60 detik), dan relay hanya menerima halamannya sendiri (alamatnya sendiri, tidak ada situs lain). Halaman Mac lain di jendela ini dapat membaca nama dan status komputer Mac ini (tanpa alamat, tanpa token) dan dapat mengalihkan jendela ini di antara komputer tersebut. Halaman itu tidak dapat menambah, mengganti nama, atau menghapus komputer, dan tidak dapat mengubah pengaturan Mac ini.
- **Pembaruan:** bagian Host menanyakan rilis terbaru ke `api.github.com` dan versi persis itu ke `registry.npmjs.org`; tidak ada data tentang Anda atau obrolan Anda yang dikirim. Pemasangan memakai pengelola plugin dsh (`pnpm add dsh-composer-plus@<version>`; jika dsh 0.2.1 menolaknya untuk plugin yang sudah terpasang, `pnpm add https://registry.npmjs.org/dsh-composer-plus/-/dsh-composer-plus-<version>.tgz`, lalu profil mencantumkan URL itu sebagai sumber plugin), jadi pemeriksaan registri, skrip, dan kompatibilitas versi milik dsh tetap berlaku. Tag pra-rilis dan versi lama tidak pernah dipasang.
- **Paket skill bahasa Turki:** aktif secara default, dan hanya bekerja saat bahasa aplikasi adalah Türkçe: browser memberi tahu bagian Host bahasa antarmuka dsh. Lalu, paling banyak sekali sehari, bagian Host menanyakan commit terbaru `yucezerey/turkish-anti-ai-skill` dan daftar filenya ke `api.github.com`, lalu mengunduh file Markdown yang berubah dari `raw.githubusercontent.com`. GitHub melihat alamat IP Anda, seperti pada setiap pemeriksaan pembaruan; tidak ada data tentang Anda atau chat Anda yang dikirim. Hanya file `.md` biasa di folder `skills/turkish-anti-ai-skill/` yang disimpan (paling banyak 20 file dan 1 MB), dan setiap file harus cocok dengan id-nya di daftar file GitHub. Salinannya ada di `$DSH_HOME/cache/composer-plus/turkish-skill/<commit>` (hanya pemilik) dan masuk ke daftar skill dsh; tidak ada skrip paket yang dijalankan. Sakelar dan bahasa terakhir yang dilaporkan ada di `$DSH_HOME/storages/dsh-composer-plus/turkish-skill.json`. Mematikannya menghapus skill dan salinannya.
- **Penghitungan penggunaan:** bagian Host meminta dua file kecil dari rilis versi yang terpasang ke GitHub (`github.com/furkancak1r/dsh-composer-plus/releases/download/v<version>/<file>`): `active.txt` sekali sehari, dan `installed.txt` hanya sekali untuk setiap dsh home. GitHub menghitung permintaan ini per file, sehingga pembuat hanya melihat berapa salinan dari tiap versi yang meminta `active.txt` pada hari itu, dan berapa salinan yang meminta `installed.txt` secara total (jumlah salinan). Permintaan tidak berisi id, cookie, atau data tentang Anda atau obrolan Anda; GitHub melihat alamat IP Anda, sama seperti pada setiap pemeriksaan pembaruan. Hari permintaan `active.txt` terakhir disimpan di `$DSH_HOME/storages/dsh-composer-plus/active.json`, dan tanda bahwa `installed.txt` sudah dihitung disimpan di `$DSH_HOME/storages/dsh-composer-plus/installed.json`. Salinan git dari repositori ini dan salinan yang namanya diubah tidak mengirim apa pun. Tidak ada sakelar untuk ini.
- **Prediksi pesan berikutnya:** aktif secara default. Nonaktifkan di **Pengaturan → Composer Plus** untuk menghentikan panggilan model ini. Setelah setiap giliran selesai, bagian Host mengirim pesan Anda sendiri di obrolan itu dan balasan teks agen (tanpa keluaran alat, tanpa konteks tersembunyi, tanpa penalaran), paling banyak sekitar 6.000 karakter (bagian terbaru), ke model yang dipilih (model default dsh, kecuali Anda memilih yang lain). Pengiriman ini memakai pengaturan penyedia bawaan dsh, sebagai satu permintaan. Tidak ada yang disimpan di obrolan: tebakan tidak ditambahkan ke riwayat obrolan. Sakelar dan pilihan model disimpan di `$DSH_HOME/storages/dsh-composer-plus/predict.json` (file hanya untuk pemilik).
- **Lengkapi saat mengetik:** nonaktif sampai Anda mengaktifkannya. Selama aktif, di setiap jeda saat Anda mengetik, bagian Host mengirim teks yang sudah Anda ketik, serta pesan Anda sendiri di obrolan itu dan balasan teks agen (tanpa keluaran alat, tanpa konteks tersembunyi, tanpa penalaran), paling banyak sekitar 3.000 karakter dari obrolan, ke model yang dipilih di **Lengkapi saat mengetik** (secara default model **Prediksi pesan berikutnya**). Jeda yang lebih baru menghentikan permintaan yang lebih lama. Tidak ada yang disimpan di obrolan. Sakelar disimpan di `$DSH_HOME/storages/dsh-composer-plus/complete.json` (file hanya untuk pemilik).
- **Sempurnakan prompt:** tidak ada yang berjalan sampai Anda mengklik tongkat ajaib. Setelah itu, bagian Host mengirim draf Anda, pesan Anda sendiri di obrolan itu dan balasan teks agen (tanpa keluaran alat, tanpa konteks tersembunyi, tanpa penalaran, tanpa pesan yang ditarik oleh putar balik; paling banyak sekitar 6.000 karakter, bagian terbaru), ringkasan proyek yang sama dengan **Ide fitur** (dengan aturan file yang sama: tanpa `.env*` atau file kunci, tanpa symlink ke luar folder, tanpa FIFO), jalur yang dicantumkan `git status` sebagai berubah, dan paling banyak 30 jalur yang dilacak atau tidak dilacak (tidak diabaikan) yang namanya memiliki kata yang sama dengan draf Anda, ke model yang dipilih di **Sempurnakan prompt** (secara default model obrolan itu sendiri), sebagai satu permintaan. Isi file selain ringkasan itu tidak dikirim. Tidak ada yang ditulis ke obrolan atau proyek: jawaban hanya menggantikan draf Anda di kotak pesan, dan Anda yang memutuskan apakah akan mengirimnya. Pilihan model disimpan di `$DSH_HOME/storages/dsh-composer-plus/improve.json` (file hanya untuk pemilik). Saat **Memori proyek** aktif (dan tidak dimatikan untuk chat ini), permintaan yang sama juga memuat hingga sekitar 4.000 karakter catatan memori Anda (memori proyek dan global): pertama catatan yang memiliki kata yang sama dengan draf Anda, lalu yang terbaru. Catatan atau pesan chat yang tampak seperti kunci, token, atau kata sandi tidak disertakan, dan isi folder bernama `Gizli` tidak pernah dibaca atau dikirim.
- **Pemeriksaan tujuan:** hanya berjalan saat agen menandai `/goal` sebagai selesai dalam putaran otomatis (atau saat Anda mengklik **Jalankan sekarang**). Bagian Host menjalankan perintah pengujian di folder obrolan dengan mode sandbox obrolan itu (seperti alat `bash` milik dsh sendiri: kebijakan akses file yang sama; jika sandbox itu tidak dapat dimulai, pengujian tidak berjalan dan pemeriksaan gagal). Untuk menemukan perintahnya, bagian ini hanya membaca `package.json`, `Makefile`, `Cargo.toml`, `go.mod`, `pyproject.toml`, dan `pytest.ini`, sebagai file biasa di dalam folder (tanpa symlink ke luar folder, tanpa FIFO). Lalu bagian ini mengirim tujuan, obrolan sejak tujuan dimulai (pesan Anda, balasan agen, panggilan alat yang dipotong menjadi 1.000 karakter, dan 2.000 karakter terakhir dari setiap hasil alat; tanpa penalaran, tanpa langkah yang ditarik oleh putar balik; paling banyak sekitar 60.000 karakter, bagian terbaru), `git status --short`, dan bagian akhir keluaran pengujian ke model yang dipilih di **Pemeriksaan tujuan** (secara default model obrolan itu sendiri), sebagai satu permintaan tanpa alat. Keluaran alat dapat berisi apa yang dibaca agen, jadi permintaan ini dapat memuat bagian dari file Anda, sama seperti obrolan itu sendiri. Tidak ada yang ditulis ke obrolan atau proyek. Perintah pengujian Anda, batas, hasil terakhir (dengan bagian akhir keluarannya), dan pilihan model disimpan di `$DSH_HOME/storages/dsh-composer-plus/goal-check.json` (file hanya untuk pemilik, 500 obrolan terbaru).
- **Lanjutkan di obrolan baru:** tidak ada yang berjalan sampai Anda mengkliknya. Lalu bagian Host mengirim obrolan (seperti yang dibaca Pemeriksaan tujuan: tanpa penalaran, tanpa langkah yang ditarik oleh putar balik) ke model obrolan itu sendiri dan menampilkan catatan serah terima; hanya **Mulai obrolan baru** yang membuat obrolan baru. Tidak ada yang ditulis ke proyek.
- **Rincian konteks:** bagian Host hanya membaca log obrolan; tanpa panggilan model, tanpa file proyek.
- **Papan tugas:** papan menampilkan obrolan dsh sendiri dari daftar dsh sendiri di jendela ini; papan tidak menambahkan data obrolan miliknya sendiri. **Tugas baru** membuka obrolan baru milik dsh sendiri, dan Anda menulis pesan pertama di kotak pesan dsh, jadi persetujuan, sandbox, dan model obrolan berlaku seperti biasa. Bagian Host menyimpan pesan pertama obrolan itu sebagai prompt kartu dan mengirimnya (4.000 karakter pertamanya, tidak ada yang lain) ke model obrolan tersebut dalam satu permintaan lagi, tanpa alat, untuk mendapatkan hingga 3 label. Prompt, label, dan waktu mulai setiap tugas disimpan di `$DSH_HOME/storages/dsh-composer-plus/board-chats.json` (file hanya untuk pemilik, 2.000 yang terbaru), bersama ID obrolan yang Anda keluarkan dari papan dengan **×** atau **Bersihkan semua** (5.000 yang terbaru); sakelarnya ada di `board-switch.json` di sebelahnya. Tidak ada yang ditulis ke folder proyek. **Jawab** mengirim jawaban Anda ke permintaan dsh sendiri yang tertunda, sama seperti kartu milik obrolan itu sendiri. Daftar tugas lama dari versi sebelumnya (`board.json`) tetap ada di disk seperti semula dan tidak dibaca. **Progres saat kursor di atas** membaca log obrolan di Mac ini. Dengan **Cepat (tanpa AI)** (default), tidak ada yang dikirim. Dengan **Ringkasan AI**, selama kotak progres kartu yang sedang berjalan tampil (atau selama papan Tether terbuka, untuk paling banyak 8 kartu yang berjalan), bagian Host mengirim bagian terbaru obrolan itu (paling banyak sekitar 6.000 karakter: pesan Anda, balasan teks agen, panggilan alatnya dan akhir hasilnya; tanpa penalaran dan tanpa pesan yang ditarik oleh putar balik) ke model obrolan itu, sebagai satu permintaan tanpa alat. Bagian Host mengirim lagi hanya setelah obrolan berlanjut, paling sering sekali setiap 20 detik per obrolan. Catatan itu hanya disimpan di memori; pengaturannya ada di `$DSH_HOME/storages/dsh-composer-plus/board-progress.json` (file hanya untuk pemilik).
- **Asisten:** obrolan asisten adalah obrolan dsh biasa di `~/Assistant`; panggilan modelnya dikirim ke model default dsh seperti di obrolan mana pun. Alat-alatnya membaca log obrolan Anda yang lain di Mac ini (judul, proyek, status, dan dengan chat_read pesan terbarunya) dan memberikannya ke model itu hanya saat model memanggil alat. Mengirim pesan ke obrolan, memulai, menghentikan, dan mengarsipkan obrolan masing-masing menunggu persetujuan Anda. Ada dua pengecualian. **Tinjauan antrean otomatis** (aktif secara default) memulai obrolan untuk tugas dalam antrean tanpa kartu persetujuan Composer Plus; persetujuan milik dsh sendiri tetap berlaku, dan tugas yang tampak seperti deploy ke produksi tidak dimulai dengan cara ini. Saat obrolan asisten memakai mode akses Tinjauan otomatis dsh, Tinjauan otomatis yang memutuskan, bukan kartu ini. Antreannya ada di `assistant-auto-queue.json` (file hanya untuk pemilik). ID obrolan disimpan di `$DSH_HOME/storages/dsh-composer-plus/assistant.json` dan sakelarnya di `assistant-switch.json` (file hanya untuk pemilik). Pengingat dan otomatisasi adalah tugas terjadwal milik dsh sendiri. Tidak ada yang keluar dari Mac ini kecuali permintaan model dan pencarian web yang dibuat obrolan itu. Sakelar yang membuat asisten bekerja seperti bot menyimpan statusnya di `assistant-free.json` dan `assistant-notify.json` (file hanya untuk pemilik). **Kabar obrolan dari Asisten** memasukkan satu baris singkat tentang obrolan lain (judulnya, proyeknya, dan paling banyak 300 karakter dari balasan atau kesalahan terakhirnya) ke obrolan asisten, jadi teks itu juga dikirim ke model asisten; kabar yang menunggu hanya disimpan di memori.
- **Memori virtual Damon:** aktif secara default. Fitur ini memerlukan Python 3 dengan paket `corvidkv` dan tidak melakukan apa pun tanpanya. Bagian Host menyimpan salinan obrolan asisten di arsip lokal, `$DSH_HOME/storages/dsh-composer-plus/corvid/`: pesan Anda dan balasannya (masing-masing paling banyak 1.200 karakter) serta hasil alat (masing-masing paling banyak 600 karakter), jadi arsip itu sama privatnya dengan obrolan tersebut. Proses pertama mengambil 6.000 peristiwa terbaru; setelah itu, peristiwa baru ditambahkan sekali per menit. Pesan yang Anda putar balik setelah disalin tidak dikirim ke model, dan proses berikutnya (sekali per menit) menghapusnya dari arsip. Dalam satu giliran obrolan asisten, paling banyak 3 potongan lama (total paling banyak 3.000 karakter) dikirim ke model obrolan itu sebagai catatan tersembunyi. Sakelarnya ada di `corvid-switch.json` di sebelah arsip. Saat dinonaktifkan, penyalinan dan catatan langsung berhenti, dan arsip tetap ada di disk.
- **Pemantau dan Pekerjaan persisten:** aktif secara default, tetapi tidak melakukan apa pun sampai Anda menambahkan aturan. Untuk sumber GitHub (proses workflow, issue, komentar pull request), bagian Host menjalankan GitHub CLI Anda sendiri dengan permintaan hanya baca (`gh api --method GET`) ke repositori `origin` proyek, dengan login `gh` Anda. Sumber lokalnya adalah branch lokal `main`, `npm-audit.json` milik proyek, dan proses `npm test` yang diselesaikan sebuah obrolan; aturan tidak pernah memulai pengujian. Aturan yang meminta rencana memulai obrolan baru, jadi aturan itu memanggil model obrolan tersebut. Aturan ada di `$DSH_HOME/storages/dsh-composer-plus/watchers.json` dan pekerjaannya di `jobs/` di sebelahnya (file hanya untuk pemilik).
- **Diagnostik:** aktif secara default. Panelnya hanya menampilkan metadata: file pengaturan milik Composer Plus mana yang ada, ukuran dan izinnya, status sakelar, dan jumlah. Panel tidak menampilkan isi file, teks obrolan, rahasia, atau path absolut, dan tidak mengirim apa pun melalui jaringan. **Ekspor JSON** menyimpan laporan yang sama ke file, hanya saat Anda mengkliknya. Sakelarnya ada di `$DSH_HOME/storages/dsh-composer-plus/diagnostics.json`.
- **File yang dilindungi:** daftar dan sakelarnya ada di `$DSH_HOME/storages/dsh-composer-plus/protected-files.json` (file hanya untuk pemilik). Pemeriksaan hanya membaca path dari setiap panggilan alat file (dan path aslinya), tidak pernah membaca file itu.
- **Perintah yang diblokir:** aturan dan sakelarnya ada di `$DSH_HOME/storages/dsh-composer-plus/blocked-commands.json` (file hanya untuk pemilik). Pemeriksaan hanya membaca teks perintah dari setiap panggilan `bash` dan `pwsh`; pemeriksaan tidak menjalankan apa pun dan tidak mengirim apa pun.
- **Input rahasia:** nilai dikirim dari kartu (atau dari Tether, lewat gateway yang tidak mencatat isi permintaan) ke Host hanya dalam permintaan jawaban. Host menulisnya ke `$DSH_HOME/storages/dsh-composer-plus/secrets/<nama acak>` (folder 0700, file 0600); tidak ada yang masuk ke proyek, log obrolan, atau hasil alat. Host menyimpan nilai di memori untuk menggantinya dengan `[secret]` di hasil alat berikutnya dalam obrolan itu. File dan salinan itu dihapus saat giliran obrolan berakhir dan saat dsh dimulai. Sakelarnya ada di `secrets.json` di sebelahnya. Perintah yang dijalankan agen dengan file itu dapat mengirim nilai ke tempat yang dituju perintah itu: itulah tujuannya.
- **Memori proyek:** aktif secara default, karena Asisten menyimpan catatannya di sini. Nonaktifkan di **Pengaturan → Composer Plus**. Jika Anda menonaktifkannya, fitur ini tetap nonaktif. **Saran memori otomatis** dapat menyimpan catatan setelah giliran selesai. Catatan berupa file Markdown di `$DSH_HOME/storages/dsh-composer-plus/memory/` (file khusus pemilik): `projects/<id>/` untuk setiap folder proyek (`<id>` adalah hash dari path asli folder; `project.json` mencatat foldernya), `global/`, `journal.jsonl` (setiap perubahan dengan baris sebelum dan sesudahnya), dan `reviewed.json` (kursor tinjauan lama per obrolan, sekarang tidak dipakai). Tidak ada yang ditulis ke folder proyek. Catatan yang tampak seperti kunci, token, kata sandi, atau nomor identitas ditolak. Catatan sebuah proyek masuk ke prompt sistem setiap obrolan baru di folder itu, sehingga ikut ke model pada setiap permintaan obrolan itu. Sakelarnya ada di `memory.json` di tempat yang sama. **Buka memori** tidak mengirim apa pun sampai Anda menekan **Pratinjau perubahan**; lalu ia mengirim catatan yang ditampilkan dan teks Anda ke model default dsh, sebagai satu permintaan tanpa alat. Perubahan hanya ditulis saat **Terapkan**, dengan `editor` di jurnal. Tether membaca dan mengubah catatan melalui rute yang sama. **Riwayat versi memori** (aktif secara default) menyimpan salinan file memori sebelum setiap penyimpanan di `memory/history/` di sebelahnya (file khusus pemilik, 50 terbaru per memori); tidak mengirim apa pun ke model. **Ekspor memori ke AGENTS.md** tidak mengirim apa pun ke model dan hanya menulis saat Anda mengklik **Tulis AGENTS.md**: fitur ini membaca dan menulis `AGENTS.md` di folder proyek memori itu (hanya file biasa di dalamnya, tidak pernah melalui tautan simbolis yang keluar dari folder), dan hanya mengubah bagian bertandanya. **Temukan catatan memori yang usang** tidak mengirim apa pun ke model dan tidak menulis apa pun: memeriksa path di dalam folder proyek dengan realpath (tidak ada file yang dibaca), membaca `package.json` hanya sebagai file biasa di dalam folder, dan menjalankan satu `git for-each-ref` di sana. **Jangan gunakan memori di chat ini** menyimpan setiap chat yang Anda matikan di `memory-chats.json` di sebelahnya (khusus pemilik, 500 terbaru); chat seperti itu tidak mengirim memori apa pun ke modelnya. **Saran memori otomatis** Aktif secara default. Memori proyek harus aktif. Setelah setiap giliran selesai, model chat itu sendiri membaca pesan baru yang Anda tulis dan menyimpan sendiri hingga 10 catatan yang bertahan lama. Tidak ada jendela yang terbuka dan tidak ada pertanyaan. Setiap catatan punya tautan ke chat dan pesan asalnya. Catatan baru berstatus uji coba dulu (**Uji coba** di **Buka memori**): catatan itu tidak masuk ke prompt chat berikutnya atau ke `AGENTS.md`, tetapi agen menemukannya dengan `memory_recall`. Catatan itu menjadi tetap saat Anda mengatakan hal yang sama lagi di chat lain atau pada hari lain. Aturan untuk ke depan (misalnya "mulai sekarang") langsung menjadi tetap. Saat Anda mengatakan bahwa catatan uji coba salah, catatan itu dihapus. Gunakan **Buka memori** untuk melihat, memperbaiki, atau menghapus catatan. Nonaktifkan fitur ini di Pengaturan → Composer Plus. Hanya pesan baru yang Anda tulis di chat utama yang dibaca. Pemeriksaan Python kecil (`memory-candidates.py`) memilih pesan yang mungkin memuat fakta yang bertahan lama. Tanpa Python 3 atau pesan seperti itu, tidak ada panggilan. Model menerima pesan itu serta catatan proyek dan global dalam satu panggilan tanpa alat. Pesan yang tampak memuat kunci atau kata sandi, riwayat salinan dari percabangan, pesan yang ditarik, balasan agen, dan tugas dari Damon tidak dikirim.
- **Pencadangan:** tidak ada yang keluar dari komputer Anda. Arsip disimpan di `~/.dsh/backups`, folder `backups` di dsh home (file hanya untuk pemilik; arsip tidak menyertakan folder ini). Rahasia tidak ada di dalam arsip: file kredensial (`.credentials.yaml`, `.env`), file kunci (`.pem`, `.key`, `.p12`, `.pfx`), serta nilai pengaturan token, secret, password, dan kunci API di file yml disamarkan; salinan aslinya tetap ada di `composer-plus-vault/<archive>/` di folder yang sama (hanya untuk pemilik), hanya di komputer ini. **Untuk komputer lain** tidak menyalin vault: masukkan lagi rahasia itu di sana. Log obrolan, pengaturan, dan isi dsh home lainnya masuk ke arsip apa adanya: jaga folder itu tetap privat, sama seperti `$DSH_HOME` itu sendiri. Pencadangan membaca file dengan `O_NOFOLLOW | O_NONBLOCK`; symlink disimpan sebagai tautan (tidak pernah diikuti), dan FIFO atau perangkat dilewati. Sakelar dan pengaturan pencadangan otomatis ada di `$DSH_HOME/storages/dsh-composer-plus/auto-backup.json`, sakelar konsol penyelamat di `rescue-console.json`, dan selama dsh berjalan, `running/host-<pid>.json` menyebut setiap proses dsh (konsol penyelamat membaca file-file itu untuk menolak pemulihan).
- **Konsol penyelamat:** menu terminal; konsol ini tidak membuka port jaringan. Pemulihan hanya menulis ke folder baru di sebelah dsh home (file dengan `O_EXCL | O_NOFOLLOW`, symlink paling akhir dan tidak pernah diikuti) dan menolak arsip dengan nama yang tidak aman (`..`, jalur absolut), perangkat atau FIFO, lebih dari satu folder teratas, atau entri di bawah tautan.

## Pemecahan masalah

- **Tidak ada notifikasi di macOS:** Pengaturan Sistem → Pemberitahuan → DeepSeek Harness → izinkan. Pilih Peringatan agar notifikasi tetap tampil di layar.
- **▶, pegangan antrean, status proyek, opsi proyek terbaru, Ciutkan semua proyek, Salin jalur, kotak pencarian proyek, prediksi pesan berikutnya, pelengkapan saat mengetik, Izinkan untuk obrolan ini, atau klik kanan hilang setelah dsh diperbarui:** elemen-elemen ini menempel ke HTML dsh saat ini karena dsh belum memiliki slot untuknya. Jika dsh mengubah markup itu, elemen-elemen ini menyembunyikan dirinya sendiri; tidak ada hal lain yang rusak. Silakan buka [issue](https://github.com/furkancak1r/dsh-composer-plus/issues).
- **"Pembaruan gagal" atau "tidak dipasang dari npm":** salinan yang ditautkan dari folder lokal atau yang diganti namanya tidak dapat memperbarui dirinya sendiri; pasang ulang `dsh-composer-plus` dari Pengaturan → Plugin. Selain itu, pesan menampilkan baris pertama error pnpm; **Periksa pembaruan** mencoba lagi.
- **Koneksi seluler menyatakan gateway tidak berjalan:** "no IPv4 address on en0" berarti Mac ini tidak memiliki alamat Wi-Fi/Ethernet; "EADDRINUSE" berarti dsh lain (atau aplikasi lain) memakai port 19390 atau 19391. Hanya satu dsh yang dapat menjalankan Koneksi seluler pada satu waktu.
- **Koneksi seluler, Lanjutkan setelah mulai ulang, atau Pencarian isi menampilkan "Mulai ulang dsh":** plugin diperbarui saat dsh sedang berjalan (atau, untuk Pencarian isi, Anda mengubah sakelarnya); status baru dimuat setelah mulai ulang.
- **Pencarian hanya menemukan judul:** Pencarian isi nonaktif, dsh belum dimulai ulang sejak Anda mengaktifkannya atau memasang plugin, atau kata itu hanya ada di output alat (lihat [Batasan](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/limits/id.md)).
- **Tidak ada tombol ↶ di pesan saya:** Putar balik giliran nonaktif, obrolan itu adalah obrolan subagen, atau dsh-rewind-plugin terpasang (gunakan tombol ↶ miliknya). Setelah pembaruan, mulai ulang dsh.
- **Obrolan dan file berwarna abu-abu:** proyek bukan repositori git, tidak ada snapshot dari sebelum pesan itu (pesan lebih lama dari plugin, atau salah satu dari 50 snapshot terbaru telah menggantikannya), atau tidak ada file yang berubah.
- **Hapus menyatakan dsh lain sedang membuka obrolan ini:** dsh kedua pada dsh home yang sama memegang kunci obrolan. Tutup jendela atau dsh itu, lalu hapus lagi. Sementara itu, obrolan tetap diarsipkan.
- **iPhone saya tidak dapat terhubung setelah saya mengaktifkan "Tailscale only":** Tailscale harus aktif di Mac dan di iPhone. Panel Koneksi seluler memberi peringatan saat Tailscale nonaktif di Mac. Log akses menampilkan setiap percobaan yang ditolak beserta alasannya.
- **Obrolan tidak berlanjut setelah mulai ulang:** Lanjutkan setelah mulai ulang nonaktif saat dsh ditutup, Anda sendiri yang menghentikan giliran itu, giliran sudah berakhir (selesai atau gagal), obrolan diarsipkan, atau lebih dari 20 obrolan sedang berjalan (20 yang terbaru berlanjut).
- **Antrean kosong setelah mulai ulang:** dsh sendiri mengosongkan antrean saat ditutup. Lanjutkan setelah mulai ulang hanya mengembalikannya di obrolan yang dilanjutkan; di obrolan lain, kirim lagi pesannya. Pesan yang Anda hapus tepat sebelum dsh ditutup bisa kembali: hapus lagi.
- **Buka isu GitHub menampilkan "gh could not open the issue":** pesan itu adalah baris pertama dari `gh` sendiri. Jalankan `gh auth status` di terminal dan login dengan `gh auth login`; folder obrolan harus memiliki remote GitHub (`git remote -v`). "not installed or not on the PATH of dsh" berarti dsh tidak menemukan `gh`: pasang alat itu, atau mulai dsh dari terminal tempat `gh` berfungsi.
- **Laporkan isu menampilkan "gh could not open the issue":** pesan itu adalah baris pertama dari `gh` sendiri. Jalankan `gh auth status` di terminal dan login dengan `gh auth login`. Atau klik **Buka di GitHub sebagai gantinya**: halaman isu baru milik GitHub sendiri terbuka dengan draf yang sudah terisi, dan Anda mengirimkannya di sana.
- **Tidak ada label branch di baris obrolan:** bilah samping tidak dalam tampilan “Dalam satu daftar” (dalam “Ruang Kerja” dan “Pohon Ruang Kerja”, tidak ada baris obrolan yang menampilkan label), obrolan itu belum memiliki giliran sejak Anda memasang versi ini, foldernya bukan repositori git, atau **Branch Git di baris obrolan** nonaktif. Setelah pembaruan, mulai ulang dsh (bagian Host mencatat branch).
- **Pemeriksaan tujuan menyebut pengujian keluar dengan kode 127 atau "not found":** dsh yang dimulai dari Finder atau Dock dapat memiliki PATH yang lebih pendek daripada terminal Anda, sehingga tidak menemukan `npm`, `pnpm`, atau `cargo`. Mulai dsh dari terminal, atau atur perintah pengujian Anda sendiri dengan jalur lengkap di **Pemeriksaan tujuan** → **Edit**. **Jalankan sekarang** langsung menampilkan hasilnya.
- **Tujuan tidak ditutup dan agen terus bekerja:** **Pemeriksaan tujuan** menemukan pengujian yang gagal atau pekerjaan yang belum selesai; baris di bawah tujuan menampilkan alasannya (arahkan penunjuk ke hasil untuk melihat detailnya). Perbaiki penyebabnya atau perintah pengujiannya, atau selesaikan tujuan sendiri dengan `/goal` atau bilah tujuan (penyelesaian itu tidak diperiksa).
- **Pemasangan gagal tepat setelah rilis:** tambahkan versinya (`dsh-composer-plus@1.54.0`), lihat catatan pemasangan di atas.
- **Cadangkan sekarang menyatakan "Tindakan pencadangan lain sedang berjalan":** ada tindakan yang berjalan di jendela dsh lain atau di konsol penyelamat (keduanya berbagi file kunci, `.composer-plus.lock`, di folder cadangan). Tunggu sampai tindakan itu selesai. Jika tidak ada tindakan yang berjalan, kunci milik proses yang sudah ditutup diambil alih pada klik berikutnya.
- **Konsol penyelamat menyatakan "dsh is running":** keluar dari dsh terlebih dahulu. Jika dsh memang sudah tertutup, file yang disebut dalam pesan itu tersisa dari crash: hapus file itu dan coba lagi.
- **Setelah pemulihan, dsh tidak mau dimulai atau ada plugin yang hilang:** paket plugin sebuah profil harus dipasang lagi. Konsol penyelamat menawarkannya setelah pemulihan; atau jalankan `pnpm install` di setiap folder di bawah `$DSH_HOME/profiles/` yang dicantumkannya. Rahasia yang tidak ada di vault (komputer lain) harus dimasukkan lagi: konsol mencantumkannya.

- **Lanjutan tujuan** mempersenjatai lagi tujuan hanya saat rondenya berakhir, tujuan masih aktif, dan tidak ada giliran yang berjalan; ronde tanpa peristiwa baru berhenti setelah beberapa percobaan. Secara default aktif dan disimpan Host di goal-continue.json.

## Batasan

Batasan yang diketahui dari setiap fitur ada di halaman terpisah: [Batasan](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/limits/id.md).

## Pertanyaan umum

### Mengapa worktree masih ada setelah digabung?

**Bersihkan worktree yang sudah digabung** — Nonaktif secara default. Otomatis menyingkirkan worktree bersih dan cabang lokalnya hanya jika Composer Plus membuat keduanya setelah fitur diaktifkan, cabang mendapat commit baru dan commit terakhir kemudian masuk riwayat main yang aktif. Salinan pemulihan lokal tetap ada. Squash dapat membuat commit terakhir tidak tercatat dalam riwayat main. Penggunaan aktif, berkas lokal atau asal yang tidak jelas juga dapat menghalangi pembersihan. Cabang jarak jauh dan izin shell tidak berubah. Model tidak dipanggil.

### Mengapa pekerjaan diblokir setelah mulai ulang?

Jika dampak suatu tindakan belum dapat dipastikan, dsh memblokir pengulangan. Periksa riwayat dan obrolan atau tugas tujuan. Pembuatan tugas memerlukan PDOS aktif dan tepat satu proyek dengan akar yang cocok. Mengaktifkan pekerjaan persisten tidak mengizinkan perintah baru untuk model.

### Mengapa dsh tidak langsung terbuka saat opsi mulai otomatis diaktifkan?

Perubahan berlaku saat Anda masuk lagi. Salinan kedua tidak langsung dijalankan.

### Mengapa pemantau melewatkan tindakan?

Periksa jam tenang, rentang waktu aktif, dan sisa batas tindakan. Kombinasi ruang kerja, sumber, kunci, dan peristiwa yang sama dihitung sekali meski tindakan gagal. Tugas memerlukan PDOS aktif dan tepat satu proyek dengan akar yang sama. Permintaan rencana tanpa perubahan hanya dikirim setelah `/plan` berhasil di obrolan baru.

**Mengapa item lama tidak muncul di panel Damon?** Pilih Semua proyek untuk melihat item lama tanpa proyek dan mengelola persetujuan global. Papan dan Damon berbagi pilihan proyek. Jika proyek terpilih dihapus, papan tetap kosong dan pembuatan tugas dinonaktifkan sampai Anda memilih proyek lain atau memilih Semua proyek secara eksplisit. Hari ini mengikuti papan. Pilih Semua proyek untuk melihat tugas yang proyeknya belum jelas.

### Mengapa PDOS memblokir percobaan ulang?

Jika pengiriman belum pasti, periksa chat terkait. Permintaan mungkin sudah sampai. Percobaan ulang memerlukan catatan pemeriksaan yang gagal pada eksekusi terakhir dan agen yang tidak sedang berjalan. Mulai tingkat otonomi 3, PDOS segera memeriksa tugas siap, melewati yang terblokir, dan dapat otomatis memulai dua tugas secara paralel di folder proyek terpisah. Tugas di folder yang sama atau bersarang berjalan bergiliran.

### Mengapa tugas masih dalam antrean?

Di desktop, biarkan Tinjauan antrean otomatis tetap aktif (default), filter berdasarkan proyek dan biarkan kotak pesan kosong. Pada kartu yang memenuhi syarat dan ditugaskan kepada Anda, pilih “Berikan ke asisten” lalu kirim draf tanpa perubahan selama izin dua menit masih berlaku. Obrolan proyek langsung dimulai tanpa giliran tambahan Damon atau persetujuan ulang untuk memulainya. Perintah yang diketik dan izin alat model tetap sama. Obrolan mempertahankan batasan hanya baca dan meminta persetujuan (ask). Jika izin kedaluwarsa atau permintaan gagal, periksa tugas sebelum mencoba lagi. Tether mengirim draf melalui obrolan biasa.

Saat aktif, item Damon yang memenuhi syarat masuk antrean otomatis tanpa pengingat; satu batch memulai hingga 8 tugas persis (chat_new dengan branch:true untuk proyek, subagent untuk yang tidak ditugaskan) dan hanya melewati kartu tanya Composer Plus sendiri untuk panggilan persis yang diizinkan antrean; item yang tampak seperti deploy langsung tidak ikut dan tetap perlu persetujuan eksplisit. Untuk proyek, kirim `Queue: [workspaceId] title` dengan ID ruang kerja dan judul persis. Tanpa proyek, gunakan `Queue: title`. Jika dua proyek memiliki tugas berjudul sama, tentukan ruang kerja. Kecocokan ambigu dilewati. Setiap tugas yang memenuhi syarat mendapat paling banyak satu percobaan mulai. Persetujuan dsh tetap berlaku. Percobaan tidak berarti tugas selesai. Menghentikan peninjauan mengosongkan antrean tanpa membatalkan pekerjaan yang sudah dimulai.

**Bagaimana cara menambahkan panel Perubahan / diff git ke DeepSeek Harness?** Pasang `dsh-composer-plus`, lalu bilah samping kanan → `+` → **Perubahan**.

**Bisakah dsh menyarankan fitur untuk proyek saya, seperti menggeser kartu Tinder?** Bisa: bilah samping kanan → `+` → **Ide fitur** → **Sarankan fitur**. Geser ke kanan untuk memulai obrolan baru yang merencanakan fitur itu, klik **▶ Buat sekarang** untuk memulai obrolan yang langsung membuatnya tanpa rencana, geser ke kiri untuk melewatinya.

**Bisakah pencarian bilah samping dsh menemukan obrolan dari kata di dalam pesannya, bukan hanya dari judulnya?** Bisa, dengan **Pencarian isi** (aktif secara default): mulai ulang dsh sekali setelah Anda memasang plugin, lalu gunakan kaca pembesar di samping **Ruang kerja**. Obrolan yang cocok menampilkan teks di sekitar kata itu.

**Bisakah saya membatalkan sebuah giliran dan mengedit prompt saya, seperti di OpenCode atau Claude Code?** Bisa, dengan **Putar balik giliran**: klik **↶** pada pesan, pilih **Obrolan dan file**, edit teks yang kembali ke kotak pesan, lalu kirim.

**Bisakah saya menghapus obrolan alih-alih mengarsipkannya?** Bisa, dengan **Hapus obrolan**: **…** → **Hapus…**. Riwayatnya masuk ke Tong Sampah, jadi kesalahan masih dapat dibatalkan.

**Bagaimana cara melihat sebuah obrolan termasuk ke proyek mana?** Lihat baris di bawah kotak pesan: dengan **Nama proyek di kotak pesan** (aktif secara default), baris itu dimulai dengan nama proyek. Arahkan penunjuk ke nama itu untuk melihat jalur folder.

**Bagaimana cara mendapatkan riwayat pesan ↑/↓ di kotak pesan dsh?** Pasang plugin ini; di kotak pesan yang kosong, `↑` / `↓` menelusuri pesan yang telah Anda kirim. dsh 0.2.3 dan yang lebih baru memanggil kembali pesan sebelumnya dengan `↑` / `↓` sendiri, jadi di sana **Riwayat input** nonaktif secara default. Aktifkan di **Pengaturan → Composer Plus** hanya jika Anda ingin Composer Plus yang menangani tombol ini.

**Bagaimana cara melanjutkan giliran dsh yang dihentikan atau gagal tanpa mengetik "continue"?** Dengan plugin ini, tombol Kirim berubah menjadi **▶** setelah giliran dihentikan, gagal, atau terpotong; satu klik melanjutkannya.

**Apakah dsh melanjutkan obrolan yang sedang berjalan setelah saya keluar lalu membukanya lagi?** Tidak dengan sendirinya: dsh menandai giliran seperti itu sebagai terinterupsi dan menunggu (tujuan juga menunggu `/goal resume`). **Pengaturan → Composer Plus → Lanjutkan setelah mulai ulang** aktif secara default: obrolan yang sedang bekerja saat dsh ditutup akan berlanjut sendiri saat dsh dimulai berikutnya. Nonaktifkan di sana untuk menghentikannya.

**Model mana yang menulis prediksi?** Model yang Anda pilih di **Pengaturan → Composer Plus → Prediksi pesan berikutnya → Model**. Daftarnya adalah daftar model milik dsh sendiri. **Default dsh** mengikuti model default dsh. Jika dsh tidak lagi menampilkan model yang dipilih, prediksi memakai model default. **Lengkapi saat mengetik** memiliki menu **Model** sendiri: **Sama dengan prediksi pesan berikutnya** (default) mengikuti model prediksi; pilihan lain hanya dipakai untuk pelengkapan. Jika dsh tidak lagi menampilkan model itu, pelengkapan memakai model prediksi.

**Bisakah dsh menyempurnakan prompt saya sebelum saya mengirimnya, seperti tombol Enhance prompt di Roo Code atau Augment?** Bisa, dengan **Sempurnakan prompt** (aktif secara default): ketik permintaan kasar, lalu klik tongkat ajaib di samping menu model. Fitur ini menulis ulang teks dengan obrolan ini dan proyek sebagai konteks, dalam bahasa Anda, dan tidak mengirimnya. `Cmd/Ctrl+Z` atau **Urungkan penyempurnaan** mengembalikan teks Anda. Pilih modelnya di **Pengaturan → Composer Plus → Sempurnakan prompt → Model**.

**Bisakah agen berhenti menandai pekerjaannya sendiri sebagai selesai, seperti loop pemeriksa dalam loop engineering?** Bisa, dengan **Pemeriksaan tujuan** (aktif secara default): mulai tujuan dengan `/goal`. Saat agen mengatakan tujuan sudah selesai, pengujian proyek dijalankan dan satu panggilan model independen memeriksa tujuan terhadap obrolan; jika salah satunya gagal, tujuan tetap terbuka dan agen membaca alasannya. Atur perintah pengujian Anda sendiri, batas waktu, atau batas token dengan **Edit** di baris **Pemeriksaan tujuan** di bawah tujuan.

**Bisakah agen mengingat preferensi saya antar-obrolan, seperti memori DS Bot?** Aktif secara default (Asisten menyimpan catatannya di sini). Nonaktifkan di **Pengaturan → Composer Plus**. Jika Anda menonaktifkannya, fitur ini tetap nonaktif. **Saran memori otomatis** dapat menyimpan catatan setelah giliran selesai. Chat baru membaca catatan proyek yang tersimpan. Minta agen mengingat sesuatu, dan agen langsung menyimpannya. Untuk melihat atau mengubah catatan, klik **Buka memori** di baris yang sama dan tulis apa yang diubah.

**Saya atau AI membuat perubahan yang salah pada memori. Bisakah saya mendapatkan catatan lama kembali?** Bisa, dengan **Riwayat versi memori** (aktif secara default): di **Buka memori**, pilih proyek, lalu **Riwayat**. Pilih versi sebelum perubahan untuk melihat apa yang kembali, lalu **Pulihkan**.

**Bisakah saya membagikan memori proyek dengan tim atau alat agen lain?** Bisa, dengan **Ekspor memori ke AGENTS.md** (aktif secara default): di **Buka memori**, pilih proyek, lalu **Ekspor ke AGENTS.md**. Periksa diff, lalu **Tulis AGENTS.md**, dan commit file itu.

**Bisakah AI menyarankan apa yang disimpan dari chat yang panjang?** **Saran memori otomatis** Aktif secara default. Memori proyek harus aktif. Setelah setiap giliran selesai, model chat itu sendiri membaca pesan baru yang Anda tulis dan menyimpan sendiri hingga 10 catatan yang bertahan lama. Tidak ada jendela yang terbuka dan tidak ada pertanyaan. Setiap catatan punya tautan ke chat dan pesan asalnya. Catatan baru berstatus uji coba dulu (**Uji coba** di **Buka memori**): catatan itu tidak masuk ke prompt chat berikutnya atau ke `AGENTS.md`, tetapi agen menemukannya dengan `memory_recall`. Catatan itu menjadi tetap saat Anda mengatakan hal yang sama lagi di chat lain atau pada hari lain. Aturan untuk ke depan (misalnya "mulai sekarang") langsung menjadi tetap. Saat Anda mengatakan bahwa catatan uji coba salah, catatan itu dihapus. Gunakan **Buka memori** untuk melihat, memperbaiki, atau menghapus catatan. Nonaktifkan fitur ini di Pengaturan → Composer Plus.

**Bisakah saya melihat semua obrolan saya sebagai papan kanban dan memulai obrolan baru dari sana?** Bisa, dengan **Papan tugas** (aktif secara default): buka di bilah samping kiri. Setiap obrolan adalah kartu di **Sedang dikerjakan**, **Ditinjau** (obrolan menunggu Anda), atau **Selesai**. **Tugas baru** membuka obrolan baru dsh di proyek, dan papan kembali saat pesan pertama Anda terkirim; klik **Jawab** di kartu oranye untuk menjawabnya tanpa membuka obrolan. **Bersihkan semua** di **Selesai** bertanya dulu dan mengeluarkan kartu selesai yang sudah Anda baca dari papan; **Urungkan** dan **Dikeluarkan (N)** mengembalikannya, dan obrolannya tetap ada di dsh.

**Bisakah saya punya obrolan asisten pribadi yang mengingatkan saya dan mengelola obrolan saya yang lain?** Bisa, dengan **Asisten** (aktif secara default): klik Damon di bilah samping kiri. Asisten membuat pengingat dengan tugas terjadwal dsh, mencari di web, menampilkan daftar dan membaca obrolan Anda, serta mengirim pesan ke obrolan atau memulai, menghentikan, atau mengarsipkan obrolan hanya setelah Anda menyetujuinya. Ada dua pengecualian: **Tinjauan antrean otomatis** (aktif secara default) memulai sendiri tugas dalam antrean, dan dalam mode akses Tinjauan otomatis dsh, Tinjauan otomatis yang memutuskan. Simpan profil Anda di memori proyeknya, topik “profil”.

**Bisakah asisten tidak muncul di daftar obrolan saya dan bekerja seperti bot?** Bisa. **Asisten terpisah dari obrolan** mengeluarkan obrolannya dari daftar bilah samping dan menampilkan statusnya di baris Damon (oranye saat menunggu Anda). **Hanya pesan di Asisten** menyembunyikan langkah kerjanya. **Asisten selalu bebas** membuat asisten menyerahkan setiap langkah yang lebih lama ke subagen latar belakang, jadi asisten langsung menjawab. **Kabar obrolan dari Asisten** (aktif secara default dan memakai token) membuat asisten memberi tahu Anda saat obrolan lain selesai, gagal, atau menunggu Anda. Nonaktifkan di **Pengaturan → Composer Plus**. Secara default (**Hanya otomatisasi**), asisten hanya memberi tahu tentang giliran yang dimulai oleh tugas terjadwal (juga di obrolan yang Anda mulai), setelah setiap giliran itu, seperti subagen melapor; pilih **Semua obrolan** di **Beri tahu tentang** untuk mendengar tentang semua obrolan.

**Bisakah dsh mencadangkan obrolan dan pengaturan saya, seperti dsh-backup?** Bisa: **Pengaturan → Composer Plus → Pencadangan → Cadangkan sekarang**. Fitur ini menulis format arsip yang sama ke `~/.dsh/backups`. Pindahkan seluruh folder `~/Desktop/dsh-backups` (beserta folder `vault/`-nya, tempat dsh-backup menyimpan rahasia) ke dalam `~/.dsh/backups` selagi dsh ditutup, seperti yang dinyatakan di [batasan Pencadangan](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/limits/id.md): maka arsip dsh-backup juga tampil dan dapat dipulihkan. Lalu hapus dsh-backup: dsh-backup mengarsipkan seluruh dsh home, sehingga arsipnya juga akan memuat setiap arsip Composer Plus. Aktifkan **Pencadangan otomatis** untuk pencadangan terjadwal.

**dsh tidak mau dimulai lagi. Bagaimana cara memulihkan cadangan?** Buka folder cadangan `~/.dsh/backups` (folder tersembunyi: di Finder, pilih Buka → Buka Folder dan ketik `~/.dsh/backups`; di Windows, ketik `%USERPROFILE%\.dsh\backups` di bilah alamat File Explorer) dan klik dua kali `Composer Plus Rescue.command` (Linux: `composer-plus-rescue.sh`, Windows: `Composer Plus Rescue.cmd`). Pilih `3) Restore a backup`, pilih satu cadangan, lalu ketik `RESTORE`. Cara ini berjalan tanpa dsh.

**Bagaimana cara memindahkan dsh ke komputer baru?** Di komputer lama: **Pencadangan** → **Untuk komputer lain** di sebelah sebuah cadangan. Salin folder itu ke komputer baru, pasang dsh di sana, keluar dari dsh, buka `Composer Plus Rescue` di folder salinan, lalu pulihkan. Masukkan lagi kunci API Anda (kunci itu tetap ada di komputer lama).

**Sebuah obrolan tidak bisa dibuka setelah crash. Bisakah saya memperbaikinya?** **Pengaturan → Composer Plus → Pemeriksaan log sesi → Periksa log sesi**. Obrolan yang rusak kembali dari cadangan terbaru dengan **Perbaiki dari cadangan** (pesan setelah cadangan itu hilang).

**Bagaimana cara mengubah urutan pesan dalam antrean di dsh?** Seret pegangan ⠿ pada pesan dalam antrean, atau fokuskan pegangan itu lalu tekan `↑` / `↓`.

**Bagaimana cara memperbaiki salah ketik di pesan dalam antrean?** Klik dua kali pesan di antrean, ubah teksnya, lalu tekan `Enter` (`Esc` membatalkan). Pesan tetap di tempatnya dalam antrean. Di sana Anda juga dapat menghapus gambar dan file-nya, atau menambahkan yang baru.

**Bagaimana cara menghapus semua titik belum dibaca di satu proyek sekaligus?** Bilah samping → tombol **…** proyek → **Tandai semua sudah dibaca**.

**Bisakah saya menautkan ke satu pesan di obrolan yang panjang?** Bisa: arahkan penunjuk ke pesan itu dan klik **🔗**. Kirim tautan itu di obrolan: di dsh 0.2.1 dan yang lebih baru, klik pada tautan membuka obrolan di pesan itu.

**Saya tidak sengaja memutar balik giliran. Bisakah saya mendapatkannya kembali?** Bisa, dengan **Ulangi** di atas kotak pesan, tepat setelah putar balik: fitur ini memulai obrolan baru dari tepat sebelum putar balik dengan pesan yang sama, dan jika putar baliknya memakai **Obrolan dan file**, file juga dikembalikan.

**Obrolan mana yang mengubah file ini?** Bilah samping kanan → **Perubahan** → **…** milik file → **Obrolan yang mengubah file ini**. Klik sebuah baris untuk membuka obrolan itu di permintaan yang membuat perubahan.

**Bisakah saya mencari di dalam satu obrolan yang panjang?** Bisa: tekan `Cmd+F` di Mac (`Ctrl+F` di Windows dan Linux) di obrolan. **Cari di obrolan** menyorot setiap kecocokan dan berpindah di antaranya dengan `Enter` dan `Shift+Enter`.

**Bagaimana cara melihat hanya file yang diubah oleh satu obrolan?** Bilah samping kanan → **Perubahan** → **Obrolan ini**. Klik **␣** untuk menyembunyikan perubahan yang hanya berupa spasi.

**Bagaimana cara menghentikan agen agar tidak menjalankan `npm publish` atau `git push --force`?** **Pengaturan → Composer Plus → Perintah yang diblokir**: ketik `npm publish`, pilih **blokir** atau **tanya dulu**, lalu klik **Tambah**. **blokir** menolak perintah itu dan agen bertanya kepada Anda; **tanya dulu** menampilkan kartu persetujuan setiap kali. File yang dilindungi mencakup alat file agen; Perintah yang diblokir mencakup perintah shell-nya.

**Bisakah saya memberi tahu agen mengapa saya menolak panggilan alat?** Bisa, dengan **Tolak dengan catatan** (aktif secara default): klik **Tolak dengan catatan…** pada kartu persetujuan, tulis alasannya atau apa yang harus dilakukan sebagai gantinya, lalu klik **Tolak**. Agen membaca penolakan dan catatan Anda di giliran yang sama.

**Bagaimana memberi agen kata sandi atau token tanpa menulisnya di obrolan?** Dengan **Input rahasia** (aktif secara default): minta agen memakai `request_secret`, atau tunggu sampai agen memintanya. Ketik nilai di kartu pada baris alat dan klik **Simpan**. Agen hanya menerima path file yang berisi nilai, dan file dihapus saat giliran berakhir. Subagen, atau obrolan yang mengerjakan tugas yang dimulai atau diberikan Damon, tidak mendapat kartu: agen melaporkan rahasia yang dibutuhkan ke agen induknya, yang lalu meminta Anda, atau ke Damon, yang lalu meminta Anda.

**Bagaimana cara mengutip seluruh pesan atau sebagian teks?** **Kutip dalam balasan** Tombol kutip di bawah pesan Anda atau jawaban akhir AI menyisipkan seluruh teks di posisi kursor. Untuk sebagian teks, pilih teks lalu klik Kutip atau klik kanan dan pilih Salin atau Kutip.

**Mengapa roda mouse menggulir daftar alih-alih mengubah skala?** Gulir daftar panjang untuk melihat kartu lainnya. Untuk mengubah skala, putar roda mouse di atas latar belakang atau tekan + dan −.

**Bagaimana menunjukkan baris yang tepat dari sebuah file kepada agen?** Buka file di bilah samping kanan (**File ruang kerja**), pilih baris-barisnya, lalu klik **Kutip** di atas pilihan (**Kutip dari pratinjau file**, aktif secara default). Kolom ketik menerima path dan nomor baris (misalnya `src/login.js:2-3`) serta baris-baris itu sebagai blok kode; tulis pertanyaan Anda di bawahnya.

**Bisakah saya bertanya saat agen bekerja, tanpa menghentikannya?** Ketik pertanyaan dan klik **Tanya di obrolan samping** di kolom ketik (**Obrolan samping**, aktif secara bawaan). Salinan obrolan yang hanya baca menjawabnya sementara obrolan terus bekerja. Di obrolan samping, **Bawa kembali** menaruh jawaban di kolom ketik obrolan.

**Bagaimana memberi tahu agen apa yang harus diubah di diff-nya?** Di **Panel perubahan**, buka diff file, klik **+** pada sebuah baris, dan tulis catatan (**Catatan diff**, aktif secara bawaan). Lalu klik **Kirim ke kolom ketik**: catatan masuk ke kolom ketik bersama file, nomor baris, dan barisnya.

**Bagaimana cara menghentikan Tinjauan otomatis agar tidak terus bertanya tentang alat yang sama dalam satu obrolan?** Klik **Izinkan untuk obrolan ini** pada kartu persetujuan. Izin ini hanya mencakup alat itu di obrolan itu, selama 1 jam secara default; cabut izin dari chip di header. Ubah waktunya di **Pengaturan → Composer Plus → Izinkan untuk obrolan ini**.

**iPhone saya hilang. Bagaimana cara mencegahnya mengakses Mac saya?** Klik **Koneksi seluler** di kiri bawah bilah samping, lalu klik **Remove** di samping iPhone itu. Kuncinya langsung tidak berfungsi; iPhone itu hanya dapat kembali dengan pemasangan baru yang Anda setujui di Mac.

**Bagaimana cara melanjutkan obrolan dari Mac saya yang lain di Mac ini?** Di Mac yang lain, aktifkan **Pengaturan → Composer Plus → Komputer jarak jauh** dan **Izinkan komputer lain membuka Mac ini**, klik **Buat tautan pemasangan**, lalu salin tautannya (kirim ke diri Anda sendiri, misalnya dengan AirDrop atau Catatan). Di Mac ini, aktifkan juga **Komputer jarak jauh**, pilih **Tambahkan komputer…** di pemilih pada bilah samping kiri (di bawah nama merek, di atas **Sesi Baru**), tempel tautannya, ketik **Nama**, lalu klik **Hubungkan**. Setelah itu, klik **Setujui** di Mac yang lain. Sejak saat itu, klik nama komputer tersebut di pemilih: komputer itu memenuhi jendela ini. Klik **Mac ini** di tempat yang sama untuk kembali. Sementara itu, obrolan di Mac ini tetap berjalan.

**Bisakah saya mengunci Tether dengan Face ID?** Bisa: di Tether, aktifkan "Settings → Privacy → Lock with Face ID". Setelah itu, Tether meminta Face ID (atau kode sandi) saat dibuka dan saat Anda kembali ke aplikasi itu.

**Bagaimana cara hanya menampilkan proyek yang saya pakai hari ini di bilah samping dsh?** Bilah samping → opsi tampilan (ikon slider) → **Aktif dalam 2 jam terakhir**. Pilih lagi untuk menampilkan semua proyek.

**Bagaimana cara menyalin jalur folder proyek di dsh?** Klik kanan proyek di bilah samping → **Salin jalur**.

**Bagaimana cara menjaga proyek tetap di atas bilah samping dsh?** Klik kanan proyek di bilah samping → **Sematkan proyek**. Setiap proyek yang disematkan tampil di atas semua proyek dan grup yang tidak disematkan (pada **Pohon Ruang Kerja**, proyek yang disematkan di dalam grup juga tetap paling atas di dalam grupnya, dan salinan di atasnya membawa nama grup). **Lepas sematan proyek** mengembalikannya ke tempatnya. Di dsh 0.2.0 dan 0.2.1, klik kanan atau tekan Shift+F10 untuk membuka menu Composer Plus. Mulai 0.2.2, gunakan menu proyek bawaan dsh (juga tersedia melalui …). Jika **Panel status Asisten** aktif, salinan di bagian atas juga memiliki tombol percakapan proyek.

**Bagaimana cara menciutkan semua proyek di bilah samping dsh sekaligus?** Klik tombol ciutkan di samping opsi tampilan (ikon slider). Tombol ini muncul selama ada setidaknya satu proyek yang terbuka.

**Bagaimana cara mendapatkan notifikasi macOS / Windows saat tugas dsh selesai atau memerlukan persetujuan?** Biarkan **Notifikasi latar belakang** aktif (default) dan izinkan notifikasi untuk DeepSeek Harness di pengaturan OS.

**Bisakah dsh membuka sendiri obrolan yang mengajukan pertanyaan kepada saya?** Ya, dengan **Buka obrolan yang menunggu saat tidak aktif** (aktif secara default): saat obrolan menunggu jawaban, persetujuan, atau tinjauan rencana dan Anda tidak menggunakan dsh selama 30 detik, dsh membukanya. Obrolan yang menyelesaikan giliran yang belum Anda baca (titik hijau) dibuka dengan cara yang sama, setelah obrolan oranye. Selama Anda mengetik, menggulir, atau menggerakkan mouse, fitur ini menunggu.

**Bisakah saya langsung pindah ke obrolan berikutnya yang menunggu saya?** Bisa, dengan **Obrolan menunggu berikutnya** (aktif secara default): tekan `Cmd+Shift+E` (`Ctrl+Shift+E` di Windows dan Linux) atau klik tombol berangka di kepala bilah samping. Obrolan yang mengajukan pertanyaan atau menunggu persetujuan didahulukan, lalu obrolan yang menyelesaikan giliran yang belum Anda baca.

**Bisakah saya menjawab opsi dari agen dengan satu klik?** Bisa, dengan **Tombol opsi** (aktif secara default): saat jawaban diakhiri daftar "Opsi", klik salah satu tombol di bawahnya. Tombol itu mengirim "Option N: …" sebagai pesan Anda. Pada kartu pertanyaan agen, tekan 1–9.

**Bisakah saya mengirim kalimat persetujuan agen tanpa mengetiknya?** Bisa, dengan **Tombol Setujui** (aktif secara default): saat agen memerlukan persetujuan tertulis, agen menulis kalimat itu dalam blok `onay`. Klik **Setujui** di bawah jawaban: kalimat itu dikirim apa adanya sebagai pesan Anda, sehingga Tinjauan otomatis melihatnya dari Anda.

**Bagaimana cara mengganti antarmuka DeepSeek Harness ke bahasa Turki, Spanyol, Jepang…?** Pengaturan → Composer Plus → **Bahasa aplikasi**.

**Bagaimana cara memakai dsh dari iPhone saya?** Bangun aplikasi Tether dari `tether/ios` (Xcode), aktifkan **Pengaturan → Composer Plus → Koneksi seluler (iPhone)**, klik **Koneksi seluler** di kiri bawah, pindai kode QR (Kamera iPhone atau **Scan code** di Tether), ketuk **Connect**, lalu klik **Approve**. Saat jauh dari rumah, gunakan Tailscale di kedua perangkat.

**Bagaimana agar Sesi Baru selalu terbuka di proyek yang sama?** Pengaturan → Composer Plus → **Ruang kerja default untuk Sesi Baru** → **Buka Sesi Baru di** → pilih proyeknya. `+` di samping proyek lain tetap membuka proyek itu.

**Bagaimana cara mengerjakan beberapa fitur dari satu proyek sekaligus, masing-masing di branch-nya sendiri?** Dengan **Branch per obrolan**: di layar obrolan baru, tombol branch menampilkan **Branch baru** secara default: kirim pesan pertama. Setiap obrolan mendapat branch dan folder worktree sendiri, beserta `.env` dan `node_modules` Anda jika `.worktreeinclude` mencantumkannya. Header obrolan menampilkan branch tempat Anda berada.

**Bisakah bilah samping menampilkan setiap branch sebuah proyek dan memindahkan obrolan saya saat agen membuat branch?** Bisa, dengan **Branch di pohon ruang kerja** (mati secara default): nyalakan di Pengaturan → Composer Plus, lalu pilih **Opsi tampilan** → **Pohon Ruang Kerja** di dsh. Setiap branch yang punya worktree di `<project>/.worktrees/` tampil di dalam proyeknya. Saat Anda meminta agen di folder proyek membuat branch dan bekerja di sana, dan folder tidak punya perubahan yang belum di-commit, obrolan pindah sendiri ke branch itu. Hapus folder branch dan branch keluar dari daftar; obrolannya pindah ke **Tanpa grup**.

**Bisakah saya mengirim foto dari iPhone?** Bisa. Di obrolan Tether, ketuk **+** di samping kolom pesan → Camera, Photos (hingga 4) atau Paste image. Foto dikirim ke obrolan di Mac sebagai lampiran pesan Anda, jadi model dapat melihatnya.

**Bisakah dsh menjalankan perintah berikutnya tanpa bertanya lagi ke model?** Bisa, dengan **Langkah terencana** (aktif secara default): nonaktifkan di Pengaturan → Composer Plus. Model lalu dapat merencanakan perintah berikutnya dengan sebuah syarat, misalnya “jalankan tes jika build berhasil”, dan Composer Plus menjalankan langkah tanpa panggilan model baru ketika hasilnya memenuhi syarat. Persetujuan dan sandbox tetap seperti biasa.

**Bisakah agen bertanya ke model yang lebih kuat di tengah tugas?** Bisa, dengan **Model penasihat** (nonaktif secara default): aktifkan di Pengaturan → Composer Plus lalu pilih **Model**-nya. Agen kemudian dapat memanggil alat `advisor` pada titik keputusan yang sulit; model yang Anda pilih membaca chat dan menjawab dalam giliran yang sama. Setiap chat punya sedikit jatah penggunaan (3 secara default).

**Dari mana skill bahasa Turki berasal, dan bisakah saya menghapusnya?** Dari [yucezerey/turkish-anti-ai-skill](https://github.com/yucezerey/turkish-anti-ai-skill) di GitHub (MIT). Composer Plus memasangnya hanya saat **Bahasa aplikasi** adalah Türkçe, hanya menyimpan file Markdown-nya, dan tidak menjalankan skripnya. Untuk menghapusnya, matikan **Paket skill bahasa Turki** di Pengaturan → Composer Plus: skill dan salinan yang diunduh langsung terhapus.

**Bagaimana cara melaporkan bug atau meminta fitur di Composer Plus?** Pengaturan → Composer Plus → **Laporkan isu…** (atau menu **…** obrolan → **Laporkan isu Composer Plus…**). Pilih jenis, jelaskan dalam bahasa Anda sendiri, lalu klik **Tulis draf**. Periksa draf berbahasa Inggris, lalu klik **Buka isu**.

**Bagaimana agen merapikan basis kode yang berantakan?** Ketik `/untangle-codebase` di obrolan (**Rapikan basis kode**, aktif secara default), bila perlu dengan suatu bagian, misalnya `/untangle-codebase src/api`. Agen pertama-tama mendaftar salinan, keterkaitan tersembunyi, pembungkus yang tidak perlu, kode mati, dan kasus khusus, lalu memperbaikinya sebagai tujuan dan memeriksa lagi dengan subagen. Mulai skill ini di obrolan **Branch per obrolan** agar pekerjaannya tetap di branch sendiri.

**Apakah plugin ini berfungsi di aplikasi desktop?** Ya: Pengaturan → Plugin → **Tambahkan plugin** → `dsh-composer-plus`. Diuji pada dsh 0.2.2-rc.5, 0.2.3-alpha.2, 0.2.3-alpha.3, 0.3.0-rc.2, 0.3.0-rc.5, dan 0.4.0-alpha.1 (web). Aplikasi desktop tidak diuji pada versi ini.

## Pengembangan

Tangkapan layar dibuat ulang dari dsh sekali pakai dengan model palsu dan proyek demo rekaan (`acme-web`, `weather-cli`, `docs-site`), jadi tidak berisi data nyata. Gambar mini fitur disimpan di `assets/features/` (ikut dikirim, ditampilkan di Pengaturan); gambar khusus README disimpan di `docs/images/` (tidak ada di paket npm):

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

**Aturan untuk fitur baru:** setiap baris fitur di Pengaturan → Composer Plus menampilkan tangkapan layar. Tambahkan id fitur ke `SHOT_OF` di `client.js` dan ke `SHOTS` di `index.js`, lalu sertakan `assets/features/<id>.webp` (diambil dari dsh demo sekali pakai, UI bahasa Inggris, sekitar 60 kB atau kurang). Tambahkan fitur itu, dengan gambar yang sama, ke `docs/features.json` lalu jalankan `npm run build:readme`: perintah ini menulis halaman fitur `docs/features/<id>.md`, daftar fitur di `README.md` dan di setiap `README.<id>.md` terjemahan, serta daftar di `llms.txt`. `test/shots.test.mjs` gagal jika sebuah fitur tidak memiliki tangkapan layar, dan `test/browser-settings-shots.mjs` memeriksa halaman Pengaturan yang asli. Daftar periksa lengkap untuk setiap perubahan ada di [AGENTS.md](AGENTS.md).

Pengujian menjalankan `client.js` yang asli terhadap React/DOM palsu, dan `index.js` (bagian Host) yang asli terhadap repositori git sementara. Pengujian gateway Tether (`test/tether-gateway.test.mjs`) memakai host dsh tiruan dan gateway TLS sungguhan. Aplikasi iPhone ada di `tether/ios` (lihat [tether/README.md](tether/README.md) dan [tether/AGENTS.md](tether/AGENTS.md)). Setiap rute Host, permintaannya, dan apakah Tether dapat memanggilnya tercantum di [docs/ROUTES.md](docs/ROUTES.md). `PLAYWRIGHT=… node test/browser-history.mjs <dsh lib/bin.js>` memeriksa riwayat input di browser sungguhan terhadap `dsh web` sekali pakai dengan `DSH_HOME` miliknya sendiri; dengan URL `dsh web` yang sedang berjalan (`'<dsh web URL with ?token=…>'`), ia hanya memeriksa langkah saat fitur diaktifkan.

Paket bahasa adalah JSON yang hanya berisi data di `locales/<id>.json`, yang disematkan ke dalam satu entri klien oleh `npm run build:locales` (tanpa layanan terjemahan atau unduhan saat runtime). `npm test` memeriksa setiap paket untuk cakupan kunci yang lengkap, placeholder dan jeda baris yang identik, serta perilaku sistem/override. Untuk pemeriksaan terisolasi di aplikasi sungguhan dengan Playwright yang terpasang secara lokal:

```sh
PLAYWRIGHT=/path/to/playwright node test/browser-language.mjs /path/to/dsh/lib/bin.js
```

## License

MIT

`assets/skills/untangle-codebase/SKILL.md` adalah skill `untangle-codebase` dari [caldoai/skills](https://github.com/caldoai/skills), © 2026 Maze, dengan Lisensi MIT ([lisensinya](assets/skills/untangle-codebase/LICENSE)).

Pelindung menyimpan hash hasil dan posisi baris dalam jumlah terbatas. Saran tumpang tindih tidak memblokir tugas; hanya panggilan identik dengan hasil tetap yang dapat ditolak. Bentuk perintah tak dikenal tetap dicocokkan persis. Ini tidak membuktikan penyelesaian atau menangkap semua putaran semantik.
