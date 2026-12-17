# dsh-composer-plus — DeepSeek Harness 用 Composer Plus

<div align="center">

[![npm](https://img.shields.io/npm/v/dsh-composer-plus)](https://www.npmjs.com/package/dsh-composer-plus)
[![test](https://github.com/furkancak1r/dsh-composer-plus/actions/workflows/test.yml/badge.svg)](https://github.com/furkancak1r/dsh-composer-plus/actions/workflows/test.yml)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

[English](README.md) · [中文](README.zh.md) · [Türkçe](README.tr.md) · [Español](README.es.md) · [Português (Brasil)](README.pt-BR.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md) · **日本語** · [한국어](README.ko.md) · [Bahasa Indonesia](README.id.md) · [Tiếng Việt](README.vi.md) · [हिन्दी](README.hi.md)

これは翻訳版です。基準となるのは英語版の [README.md](README.md) です。

[DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（dsh）のデスクトップアプリと Web UI に、Codex 風の便利な機能を追加します。追加される機能は、変更パネル、スワイプで選ぶ機能のアイデアカード、メッセージ本文も探せるサイドバー検索、ファイルの復元付きのターンのロールバック、ゴミ箱へのチャットの削除、入力欄の下のプロジェクト名、サイドバーのプロジェクトの状態、入力履歴、計画モードのショートカット、ワンクリックで続行、再起動後の実行中チャットの再開、キューのドラッグ＆ドロップ、セッションのディープリンク、Markdown へのチャットの書き出し、チャットごとの自動レビュー（Auto Review）の許可、バックグラウンド通知、Tether アプリによる iPhone からのアクセス、自動アップデートです。

**ひとことで言うと：** DeepSeek Harness 用の 1 つのプラグインです（npm `dsh-composer-plus`。設定 → プラグインでは **Composer Plus** と表示されます）。このプラグインは、git の変更パネル、Tinder 風の機能のアイデアカード、メッセージ内の単語も探せるサイドバー検索、↶ ターンのロールバック（チャットのみ、またはチャットとファイル）、チャットを削除、入力欄の下のプロジェクト名、↑/↓ の入力履歴、Shift+Tab による `/plan` の切り替え、ワンクリックの ▶ 続行、再起動後に再開、ドラッグ＆ドロップによるキューの並べ替え、セッションリンクをコピー、Markdown として書き出し、自動レビューの「このチャットで許可」、バックグラウンド通知、iPhone からのアクセス（モバイル接続、Tether アプリ）、11 の追加 UI 言語、自動アップデートを追加します。

<p align="center"><img src="docs/images/hero.webp" width="820" alt="Composer Plus を入れた DeepSeek Harness：実行中のプロジェクトはサイドバーにスピナーを表示し、変更パネルは git の差分を表示しています"></p>
<p align="center"><img src="docs/images/damon.webp" width="820" alt="デモデータ付きの Damon チャットとステータスパネル"></p>

</div>

<!-- BEGIN GENERATED CONTENTS: the links follow the headings of this file; run npm run build:readme -->

## 目次

- [インストール](#インストール)
- [機能](#機能)
- [設定](#設定)
- [キーボードショートカット](#キーボードショートカット)
- [互換性](#互換性)
- [プライバシーとセキュリティ](#プライバシーとセキュリティ)
- [トラブルシューティング](#トラブルシューティング)
- [制限事項](#制限事項)
- [よくある質問](#よくある質問)
- [開発](#開発)
- [License](#license)

<!-- END GENERATED CONTENTS -->

非公式のコミュニティプラグインです。アップデートの確認はネットワーク通信をします（GitHub のリリースと npm レジストリ）。起動時のこの通信を止めるには、**自動アップデート** をオフにしてください。 **トルコ語スキルパック**（既定でオン）は、**アプリケーションの言語** が Türkçe のときだけ、turkish-anti-ai-skill を GitHub からダウンロードし、1 日に 1 回新しい版を確認します。この通信を止めるには、**設定 → Composer Plus** でオフにしてください。**機能のアイデア** は、**機能を提案** をクリックしたときだけ、チャットで使っているモデルを呼び出します。**次のメッセージの予測**（既定ではオン）は、ターンが終わるたびに、設定で選んだモデル（別のモデルを選ばない限り dsh の既定のモデル）を、クリックなしで 1 回呼び出します。この呼び出しを止めるには、**設定 → Composer Plus** でオフにしてください。**入力中に補完**（既定ではオフ）は、オンにした後、入力が止まるたびに、この機能で選んだモデル（既定では予測のモデル）を呼び出します。**プロンプトを改善** は、魔法の杖をクリックしたときだけモデルを呼び出します。**タスクボード** は、ボードで開始したタスクごとに、タグを付けるために新しいチャットのモデルを 1 回呼び出します。**AI の要約** の設定（既定は **高速（AI なし）**）では、ボードまたは Tether で実行中のタスクの進行状況を見ている間、短い進行メモのためにそのチャットのモデルも呼び出します。**目標チェック**（既定ではオン）は、自動ラウンドでエージェントが `/goal` を完了にするたびに、モデルを 1 回呼び出します。**モバイル接続**（既定ではオフ）は、オンにした後だけ、ローカルネットワークまたは tailnet からの iPhone の接続を受け付けます。

## インストール

**デスクトップアプリ：** 設定 → プラグイン → **プラグインを追加** → `dsh-composer-plus` を入力 → **今すぐ有効にする**。
npm の名前の代わりに `https://github.com/furkancak1r/dsh-composer-plus` を貼り付けることもできます。

**Web / CLI プロファイル：**

```sh
dsh plugin --profile web add dsh-composer-plus
```

その後、dsh を再起動してください。（CLI はデスクトップのプロファイルにはインストールできません。デスクトップのプロファイルはアプリが管理します。）

> dsh の pnpm は、公開から 24 時間たっていないバージョンをスキップします。リリース直後は、バージョンを指定してください：`dsh-composer-plus@1.44.0`。

## 機能

<!-- BEGIN GENERATED FEATURES: edit docs/features.json, then run npm run build:readme -->

- <a id="feature-changespanel"></a>[変更パネル](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-changespanel)
- <a id="feature-featureideas"></a>[機能のアイデア](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-featureideas)
- <a id="feature-contentsearch"></a>[内容検索](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-contentsearch)
- <a id="feature-turnrollback"></a>[ターンのロールバック](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-turnrollback)
- <a id="feature-deletechat"></a>[チャットを削除](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-deletechat)
- <a id="feature-projectname"></a>[入力欄にプロジェクト名](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-projectname)
- <a id="feature-inputhistory"></a>[入力履歴](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-inputhistory)
- <a id="feature-plantoggle"></a>[Shift+Tab で計画モード](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-plantoggle)
- <a id="feature-keepfocus"></a>[入力欄のフォーカスを維持](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-keepfocus)
- <a id="feature-longpaste"></a>[長い貼り付けをファイルにする](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-longpaste)
- <a id="feature-questionfit"></a>[質問カードをウィンドウに合わせる](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-questionfit)
- <a id="feature-headerfit"></a>[チャットのヘッダーをウィンドウに合わせる](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-headerfit)
- <a id="feature-windowsize"></a>[ウィンドウのサイズを記憶する](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-windowsize)
- <a id="feature-codextheme"></a>[Codex ダークテーマ](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-codextheme)
- <a id="feature-lightspinners"></a>[軽い実行中アイコン](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-lightspinners)
- <a id="feature-subagentrunning"></a>[チャットのヘッダーに実行中のサブエージェントを表示](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-subagentrunning)
- <a id="feature-continuebutton"></a>[ワンクリックで続行](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-continuebutton)
- <a id="feature-resumeafterrestart"></a>[再起動後に再開](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-resumeafterrestart)
- <a id="feature-outageresume"></a>[AIProxy の停止後に再開](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-outageresume)
- <a id="feature-queuereorder"></a>[キューのドラッグ＆ドロップ](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-queuereorder)
- <a id="feature-queueedit"></a>[キュー内のメッセージをその場で編集](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-queueedit)
- <a id="feature-stopsendfirst"></a>[停止後の新規メッセージ優先](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-stopsendfirst)
- <a id="feature-copydeeplink"></a>[セッションリンクをコピー](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-copydeeplink)
- <a id="feature-copymessagelink"></a>[メッセージリンクをコピー](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-copymessagelink)
- <a id="feature-exportmarkdown"></a>[チャットを Markdown として書き出し](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-exportmarkdown)
- <a id="feature-copyprojectpath"></a>[プロジェクトのパスをコピー](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-copyprojectpath)
- <a id="feature-projectpin"></a>[プロジェクトのピン留め](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-projectpin)
- <a id="feature-projectpicker"></a>[新しいチャットでのプロジェクト検索](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-projectpicker)
- <a id="feature-defaultworkspace"></a>[新しいセッションの既定のワークスペース](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-defaultworkspace)
- <a id="feature-findinchat"></a>[チャット内を検索](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-findinchat)
- <a id="feature-worktreechats"></a>[チャットごとのブランチ](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-worktreechats)
- <a id="feature-branchtree"></a>[ワークスペースのツリー内のブランチ](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-branchtree)
- <a id="feature-nextprediction"></a>[次のメッセージの予測](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-nextprediction)
- <a id="feature-typingcompletion"></a>[入力中に補完](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-typingcompletion)
- <a id="feature-promptimprove"></a>[プロンプトを改善](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-promptimprove)
- <a id="feature-goalcheck"></a>[目標チェック](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-goalcheck)
- <a id="feature-goalcontinue"></a>[ゴールの継続](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-goalcontinue)
- <a id="feature-handoffchat"></a>[新しいチャットで続ける](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-handoffchat)
- <a id="feature-contextbreakdown"></a>[コンテキストの内訳](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-contextbreakdown)
- <a id="feature-plannedsteps"></a>[計画済みステップ](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-plannedsteps)
- <a id="feature-advisor"></a>[アドバイザーモデル](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-advisor)
- <a id="feature-turkishskill"></a>[トルコ語スキルパック](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-turkishskill)
- <a id="feature-untanglecodebase"></a>[コードベースを整理](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-untanglecodebase)
- <a id="feature-protectedfiles"></a>[保護されたファイル](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-protectedfiles)
- <a id="feature-blockedcommands"></a>[ブロックされたコマンド](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-blockedcommands)
- <a id="feature-taskboard"></a>[タスクボード](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-taskboard)
- <a id="feature-pdos"></a>[今日とタスク](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-pdos)
- <a id="feature-virtualmemory"></a>[Damon 仮想メモリ](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-virtualmemory)
- <a id="feature-assistant"></a>[アシスタント](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-assistant)
- <a id="feature-assistantapart"></a>[アシスタントをチャットと分ける](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-assistantapart)
- <a id="feature-assistantchatview"></a>[アシスタントはメッセージのみ](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-assistantchatview)
- <a id="feature-assistantcallouts"></a>[アシスタントの囲み](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-assistantcallouts)
- <a id="feature-assistantfree"></a>[常に手が空いたアシスタント](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-assistantfree)
- <a id="feature-assistantnotify"></a>[アシスタントからチャットのお知らせ](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-assistantnotify)
- <a id="feature-assistanttodos"></a>[アシスタントのステータスパネル](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-assistanttodos)
- <a id="feature-assistantreplycards"></a>[アシスタントの返信カード](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-assistantreplycards)
- <a id="feature-projectmemory"></a>[プロジェクトメモリー](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-projectmemory)
- <a id="feature-memoryhistory"></a>[メモリーのバージョン履歴](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-memoryhistory)
- <a id="feature-memoryexport"></a>[メモリーを AGENTS.md に書き出す](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-memoryexport)
- <a id="feature-memorysource"></a>[メモリーのメモの出典リンク](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-memorysource)
- <a id="feature-memorycopy"></a>[メモリーを別のプロジェクトにコピー](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-memorycopy)
- <a id="feature-memorystale"></a>[古くなったメモリーのメモを探す](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-memorystale)
- <a id="feature-memoryperchat"></a>[このチャットではメモリーを使わない](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-memoryperchat)
- <a id="feature-memorysuggest"></a>[チャットからメモリーのメモを提案](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-memorysuggest)
- <a id="feature-allowforchat"></a>[このチャットで許可](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-allowforchat)
- <a id="feature-rejectnote"></a>[メモを付けて拒否](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-rejectnote)
- <a id="feature-secretinput"></a>[シークレット入力](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-secretinput)
- <a id="feature-quotereply"></a>[返信で引用](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-quotereply)
- <a id="feature-previewquote"></a>[ファイルプレビューから引用](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-previewquote)
- <a id="feature-sidechat"></a>[サイドチャット](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-sidechat)
- <a id="feature-diffcomments"></a>[差分メモ](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-diffcomments)
- <a id="feature-projectstatus"></a>[プロジェクトの状態](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-projectstatus)
- <a id="feature-sessionbranch"></a>[チャット行の Git ブランチ](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-sessionbranch)
- <a id="feature-markprojectread"></a>[すべて既読にする](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-markprojectread)
- <a id="feature-activeprojectsfirst"></a>[アクティブなプロジェクトを先頭に表示](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-activeprojectsfirst)
- <a id="feature-recentprojects"></a>[最近のプロジェクトのフィルター](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-recentprojects)
- <a id="feature-collapseprojects"></a>[すべてのプロジェクトを折りたたむ](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-collapseprojects)
- <a id="feature-statusorder"></a>[状態で並べ替え](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-statusorder)
- <a id="feature-notifications"></a>[バックグラウンド通知](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-notifications)
- <a id="feature-idleswitch"></a>[操作がないときに待機中のチャットを開く](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-idleswitch)
- <a id="feature-nextwaiting"></a>[次の待機中のチャット](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-nextwaiting)
- <a id="feature-optionpicks"></a>[選択肢ボタン](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-optionpicks)
- <a id="feature-approvebutton"></a>[承認ボタン](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-approvebutton)
- <a id="feature-language"></a>[アプリケーションの言語](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-language)
- <a id="feature-mobileconnect"></a>[モバイル接続（iPhone）](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-mobileconnect)
- <a id="feature-remotecomputers"></a>[リモートコンピュータ](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-remotecomputers)
- <a id="feature-autoupdate"></a>[自動アップデート](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-autoupdate)
- <a id="feature-featurefilter"></a>[オン/オフ フィルター](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-featurefilter)
- <a id="feature-categoryfilter"></a>[カテゴリフィルター](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-categoryfilter)
- <a id="feature-issuereport"></a>[issue を報告](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-issuereport)
- <a id="feature-backup"></a>[バックアップ](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-backup)
- <a id="feature-autobackup"></a>[自動バックアップ](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-autobackup)
- <a id="feature-sessiondoctor"></a>[セッションログのチェック](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-sessiondoctor)
- <a id="feature-rescueconsole"></a>[レスキューコンソール](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-rescueconsole)

<!-- END GENERATED FEATURES -->

ボタン、ツールチップ、お知らせ、通知は、選択した dsh の言語で表示されます（下の「アプリケーションの言語」を参照）。

## 設定

すべての機能は、個別にオン／オフできます。場所は dsh の **設定 → Composer Plus** です。各行には小さなスクリーンショットがあります。ポインターを合わせると大きなプレビューが表示され、クリックすると原寸で開きます（`Esc` で閉じます）。上部の **機能を検索** ボックスは、名前または説明でページを絞り込みます（どの言語でも使えます。大文字と小文字、アクセント記号は区別しません）。`Esc` で入力を消去します。その横の **すべて**、**オン**、**オフ** で、すべての機能、オンの機能だけ、またはオフの機能だけを表示します（**オン/オフ フィルター** をオフにすると非表示になります）。その後ろの **カテゴリ** メニューでは、dsh の 1 つの部分の機能だけを表示します。たとえば **入力欄とキュー** です（**カテゴリフィルター** をオフにすると非表示になります）。各行にはスイッチと短い説明があります。行名の後ろにある小さな **?** は、dsh のインターフェース言語の[機能ページ](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md)で、その機能の行を開きます。変更は再起動なしですぐに適用され、そのデバイスに保存されます。**モバイル接続**、**再起動後に再開**、**入力中に補完** を除き、すべての機能が既定でオンです。この 3 つと **内容検索**、**ターンのロールバック**、**次のメッセージの予測**、**目標チェック** のスイッチは、dsh のホストが保持します。そのため、これらのスイッチはすべてのウィンドウに適用され、再起動後も有効です。**次のメッセージの予測** で選んだ **モデル** も、ホストが保持します。**入力中に補完** のモデルの選択（既定は **次のメッセージの予測と同じ**）も、ホストが保持します。**プロンプトを改善** と **目標チェック** のモデルの選択（どちらも既定は **チャットのモデルと同じ**）も、ホストが保持します。**このチャットで許可** の **時間制限**（既定は 1 時間）も、ホストが保持します。**内容検索** の変更は、dsh の再起動後にだけ反映されます（dsh は起動時にこの設定を読み込みます）。それまでは、その行に **この変更を反映するには dsh を再起動してください。** と表示されます。

<p align="center"><img src="docs/images/settings.webp" width="720" alt="設定 → Composer Plus：機能の検索、言語の選択、アップデートの行、機能ごとのスイッチ。ポインターを合わせるとスクリーンショットのプレビューが表示されます"></p>

### アプリケーションの言語

**設定 → Composer Plus → アプリケーションの言語** を開き、**システムの言語** または 13 の言語のいずれかを選びます：

English · 中文 · Türkçe · Español · Português (Brasil) · Français · Deutsch · Русский · 日本語 · 한국어 · Bahasa Indonesia · Tiếng Việt · हिन्दी

<p align="center"><img src="docs/images/language-tr.webp" width="720" alt="Türkçe に切り替えた DeepSeek Harness のインターフェース"></p>

アプリ全体がすぐに切り替わります。この選択は dsh 標準の保存済みの設定 `locale.preference`（一般 → 言語と同じもの）なので、再起動後も維持されます。**システムの言語** は、この選択を消去します。その場合、デスクトップアプリは OS の言語に、Web UI はブラウザーの言語に従います。対応していない言語の場合は英語になります。プラグインをインストールしても、すでに選んだ言語が上書きされることはありません。

各言語パックには 6,576 件のテキストがあります。対象は、dsh `0.2.2-rc.5`、`0.2.3-alpha.2`、`0.2.3-alpha.3` のすべての UI テキスト（チャット、サイドバー、設定、承認、スケジュール、ファイルのプレビュー、プラグインマネージャー、プラグインマーケット）、このプラグイン自体のコントロール、人気の [dsh-rewind](https://github.com/SiriLee/dsh-rewind) プラグインです。次のものは翻訳されません：あなたのメッセージ、モデルの出力、コード、スラッシュコマンドの名前（`/plan`、`/compact`）、推論の強度 `High` のようなプロバイダー側のラベル、ほかのプラグインのテキスト、デスクトップアプリのネイティブメニューとアップデートのダイアログ（dsh はこれらを英語と中国語でしか提供していません）。新しい dsh で追加された文字列は、言語パックが更新されるまで英語で表示されます。ほかのプラグインがすでにある言語を提供している場合、その言語にはそのプラグインのものが使われます。 dsh 0.2.2 以降、dsh は 日本語、Español、Français、Deutsch、Русский を自身で提供します。これらの言語では dsh 自身のテキストが使われ、言語パックはプラグイン自体のテキストだけを追加します（Português (Brasil) は dsh の Português とは別の言語のままです）。

## キーボードショートカット

| キー | 場所 | 操作 |
|---|---|---|
| `↑` / `↓` | 空の入力欄 | 前の／次の送信済みメッセージ |
| `Shift+Tab` | 入力欄 | `/plan ` を追加／削除、または計画モードを終了 |
| `↑` / `↓` | フォーカスしたキューのハンドル | キュー内のメッセージを移動 |
| `Esc` | ドラッグ中 | 移動をキャンセル |
| `→` / `←` | 機能のアイデアのページ | 一番上のカードを実装／スキップ |
| `↓` | 機能のアイデアのページ | 一番上のカードをプロジェクトの「あとで」リストに保存 |
| `↑` | 機能のアイデアのページ | 一番上のカードを計画なしですぐに実装 |
| `Z` | 機能のアイデアのページ | 最後にスキップしたカードを戻す |
| `Enter` | 新しいチャットのプロジェクトメニュー、検索ボックス | 最初に一致したプロジェクトを選ぶ |
| `↑` / `↓` | 新しいチャットのプロジェクトメニュー | 表示中のプロジェクトを移動 |
| `Esc` | 新しいチャットのプロジェクトメニュー、検索ボックス | 検索を消去（もう一度押すとメニューを閉じる） |
| `Tab` | 予測が表示された空の入力欄 | 予測を入力欄に入れる |
| `Tab` | カーソルの後ろのグレーの補完 | 補完をメッセージに追加する |
| `Esc` | 予測が表示された空の入力欄 | 予測を非表示にする |
| `Cmd/Ctrl+Z` | **プロンプトを改善** を使った後の入力欄 | 入力したテキストを戻す |
| `Esc` | **プロンプトを改善** の実行中の入力欄 | 改善をキャンセル |
| `Enter` / `Esc` | キュー内のメッセージのエディター | 編集を保存／キャンセル |
| Mac では `Cmd+F`、Windows と Linux では `Ctrl+F` | 開いているチャット | **チャット内を検索** を開く |
| `Enter` / `Shift+Enter`、`↓` / `↑` | **チャット内を検索** のボックス | 次 / 前の一致 |
| `Esc` | **チャット内を検索** のボックス | ボックスを閉じる |
| Mac では `Cmd+Shift+E`、Windows と Linux では `Ctrl+Shift+E` | dsh のどこでも | **次の待機中のチャット** を開く（dsh のキーボードショートカットのページで変更可能） |
| Mac では `Cmd+Shift+K`、Windows と Linux では `Ctrl+Shift+K` | dsh のどこでも | **タスクボード** を開く（dsh のキーボードショートカットのページで変更可能） |
| `1`–`9` | dsh の質問カード（回答欄の中を除く） | その選択肢を選ぶ（**選択肢ボタン**） |

`/` または `@` のメニューが開いているときは、これらのキーはメニューが使います。

## 互換性

dsh `0.2.2-rc.5`、`0.2.3-alpha.2`、`0.2.3-alpha.3`（Web）でテストしています。デスクトップアプリはこのバージョンではテストしていません。CI は、プッシュのたびにテストを実行します。 `0.2.3-alpha.2` と `0.2.3-alpha.3` では、`0.2.2-rc.5` で成功する 3 つのブラウザーテストがまだ失敗します。やり直しで作ったチャットのメッセージリンクへのジャンプ、閉じたタスクカードのテスト、リモートコンピューターのページのコピーテスト（dsh 0.2.3 がコピーのコードを変えたため、テストがそれを見つけられません）です。`0.2.3-alpha.3` での全体の実行（2026-12-01、バージョン 1.36.0 のマージ前）では、87 のブラウザーテストのうち 70 が成功しました。失敗したほかの 13 のテストは `0.2.2-rc.5` でも失敗しました（2026-11-30）。

## プライバシーとセキュリティ

- **続行：** 認証済みのローカルエンドポイントは、最後に中断されたターンだけを再開します。古いリクエストや重複したリクエストは拒否し、既存の承認フックはそのまま維持します。新しいユーザーメッセージは送信しません。
- **再起動後に再開：** オンにするまではオフです。ホスト側は、チャットの ID と開始時刻だけを `$DSH_HOME/storages/dsh-composer-plus/resume.json`（所有者のみのアクセス権）に保存します。データがマシンの外に出ることはありません。チャットを続行するのは、最後のターンを止めたのが（あなたではなく）dsh であることが、dsh 自身のログからわかる場合だけです。続行したターンにも、承認と自動レビューが通常どおり適用されます。

- **変更パネル：** git は、あなたのマシン上のチャットのフォルダーで、dsh の認証済みの `/api` チャネルを通じて、読み取り専用で実行されます。コミット、ステージ、フェッチは一切行いません。表示するのは、git 自体が一覧にしたパスだけです。ツリーには、ローカルとリモートのブランチを最大 1000 件表示し、1 つのブランチの最新 300 件のコミットを表示します。表示するのは最初の親をたどる線だけなので、マージコミットはそれが取り込んだコミットを代表します。ブランチの切り替え（checkout）は一切行いません。**このチャット** は、チャット自身のログから、そのファイルツールが書き込んだファイルを読み取り、チャットのターンのロールバックのスナップショットと比較します。比較は、すぐに削除される一時フォルダーで行います。リポジトリやスナップショットのストアには何も書き込みません。
- **機能のアイデア：** **機能を提案** をクリックするまで、何も実行されません。クリックすると、ホスト側はチャットのフォルダーだけを読み取ります（ブラウザーがパスを送ることはありません）。読み取るのは、最上位の項目の名前、README・AGENTS.md・マニフェスト（`package.json`、`pyproject.toml`、`Cargo.toml`、`go.mod` など）の先頭 6 kB、README の残りの部分のアウトライン（見出し、表の行、リスト項目。最大 6 kB）、最近のコミットのタイトル（`git log --format=%s`、最大 6 kB）で、合計 28 kB までです。`.env*`、鍵ファイル、`node_modules` などのフォルダーはスキップします。また、フォルダーの中にある通常のファイルだけを読み取ります。フォルダーの外を指すシンボリックリンク、FIFO、デバイスはスキップします。この概要は、dsh 標準のプロバイダー設定を通じて、チャットが使うモデルに 1 回のリクエストとして送られます。どのチャットにも追加されません。プロジェクトには何も書き込みません。右にスワイプしたアイデアは計画モードの新しいチャットを開始するため、承認と計画のレビューが通常どおり適用されます。**すぐに実装** は、計画モードなしでチャットを開始します。モデルはすぐにファイルを変更でき、チャットの通常の承認と自動レビューが適用されます。あとで使うために保存したアイデア（タイトル、概要、理由、規模）は、プロジェクトのフォルダーパスとともに、dsh のホームの `storages/dsh-composer-plus/later.json`（所有者のみのファイル）に保存されます。プロジェクトには何も入りません。提案されたアイデアの履歴（タイトル、概要、理由、規模、日付、開始済みかどうか）も同じ方法で `storages/dsh-composer-plus/idea-history.json` に保存されます。保存できるのはプロジェクトごとに最大 200 件で、古いものから削除されます。そのタイトルは、そのプロジェクトで次に **機能を提案** を実行したときにモデルに送られます。
- **内容検索：** チャットを検索する新しいコードはありません。プラグインは、dsh 標準のメッセージインデックス（SQLite FTS5、`dsh-session-query-sqlite`）をオンにし、そのためのファイル `$DSH_HOME/cache/composer-plus/session-search.db`（所有者のみのファイルとフォルダー）を割り当てるだけです。このファイルにはあなたのメッセージとアシスタントのメッセージのテキストが入るため、`$DSH_HOME/sessions` にあるチャットのログと同じように扱う必要がある個人的なデータです。データがマシンの外に出ることはありません。このファイルは、dsh が作り直せるコピーです。dsh を閉じている間なら削除できます。スイッチは `$DSH_HOME/storages/dsh-composer-plus/content-search.json` にあります。
- **ターンのロールバック：** あなたがメッセージを送るたびに、その前にホストがチャットのフォルダーの git スナップショットを作成し、専用のストア `$DSH_HOME/cache/composer-plus/rollback/<chat>.git`（所有者のみのフォルダー）に保存します。ストアには、そのフォルダーの中で git が認識するファイル（無視されたファイルを除く）のコピーが入ります。そのため、ストアはプロジェクトと同じように扱う必要がある個人的なデータです。ストアはリポジトリのオブジェクトを読み取ります（git がすでに持っているものはコピーしません）。リポジトリのインデックス、`HEAD`、ブランチ、タグ、stash、config には一切書き込みません。git がリポジトリに加える唯一の変更は、再利用するオブジェクトファイルのタイムスタンプの更新です（このため、`git gc` によるそれらのファイルの削除が遅れます）。ファイルを含むロールバックは、チャットのフォルダーの中の通常のファイルだけに書き込みます。シンボリックリンク、パイプ、フォルダーの外にあるものはスキップします。データがマシンの外に出ることはありません。dsh を閉じている間なら、ストアを削除できます（その後は、新しいメッセージを送るまで、ロールバックはチャットのみで動作します）。**チャットを削除** は、そのチャットのストアも削除します。スイッチは `$DSH_HOME/storages/dsh-composer-plus/rollback.json` にあります。ファイルを含むロールバックは、**やり直す** のために、ロールバック直前のファイルも保持します（同じストアの `refs/r/…`）。やり直したロールバックは、`$DSH_HOME/storages/dsh-composer-plus/redone.json`（所有者のみのファイル）に記録されます。
- **GitHub issue を作成**（機能のアイデア → **あとで** リスト）：クリックしたときだけ実行されます。ホスト側は、チャットのフォルダーで、あなた自身の GitHub CLI（`gh issue create`）を、アイデアの保存済みのタイトルと概要（とその重要性）で実行します。`gh` は自身のログインとフォルダーの GitHub リモートを使うため、issue はあなたのアカウントでそのリポジトリに作成され、GitHub はそのリポジトリを見られるすべての人にそれを表示します。dsh は、起動するコマンドから、トークンのような名前の変数を取り除きます。`GH_TOKEN` または `GITHUB_TOKEN` で `gh` にトークンを渡している場合、プラグインはこの 2 つだけを `gh` に渡します。issue のリンクは、アイデアとともに `later.json` に保存されます。
- **issue を報告**（設定 → Composer Plus → **issue を報告…**、またはチャットの **…** メニュー → **Composer Plus の issue を報告…**）：クリックするまで、何も実行されません。**下書きを書く** は、種類と、あなたが入力したテキストだけ（チャットやプロジェクトは含みません）を、1 回のリクエストとして dsh の既定のモデルに送ります。ホスト側は、Composer Plus、dsh、OS のバージョンを書いた 1 行を追加し、ホームフォルダーのパスを `~` に置き換えます。**issue を作成** は、あなた自身の GitHub CLI（`gh issue create --repo furkancak1r/dsh-composer-plus`）を、あなたの `gh` のログインで実行します。そのため、issue は公開され、あなたの GitHub アカウントが表示されます。キー、トークン、パスワードのように見えるテキストは拒否され、Mac の外に出ることはありません。
- **このファイルを変更したチャット**（変更、ファイルの「…」メニュー）：ホスト側は、フォルダーが同じリポジトリにあるチャットのログを、dsh が保存しているとおりに読み取り、各チャットのタイトル、時刻、依頼の最初の行を返します。ファイル自体を開くことはありません。
- **チャット行の Git ブランチ：** ホスト側は、ターンの開始時と終了時に、チャットのフォルダーで `git branch --show-current`（読み取り専用）を実行し、チャット ID、ブランチ名、時刻だけを `$DSH_HOME/storages/dsh-composer-plus/session-branches.json`（所有者のみのファイル、最新 2000 件のチャット）に保存します。スイッチは、その隣の `branches.json` にあります。
- **チャット内を検索** はページの中だけで動作します。ページが表示しているテキストを読み取るだけで、何も送信しません。
- **チャットを Markdown として書き出し：** ホスト側はチャット自身のログ（dsh が表示するのと同じメッセージ）だけを読み取り、ページに渡します。プロジェクトのファイルは読み取らず、ネットワークには何も送りません。Markdown が入るのは、クリップボードか、あなたが保存するファイルだけです。
- **チャットを削除：** チャット自身のログフォルダー（`$DSH_HOME/sessions/<project>/<chat>`）をゴミ箱に移動します。プロジェクトのフォルダーには触れません。
- **このチャットで許可：** 許可は、許可した時刻とともに `$DSH_HOME/storages/dsh-composer-plus/chat-grants.json`（所有者のみのアクセス権）に保存されます。1 つの許可の対象は、1 つのチャットの 1 つの特定のツールで、時間制限が終わるまで有効です（既定は 1 時間）。そのツールが書き込みできる場合は、あらゆる書き込みも許可の対象になります。許可は、ヘッダーのチップから取り消します。
- 自動レビューは、引き続きすべての呼び出しで実行されます。レビューの失敗が自動で許可されることはありません。
- **モバイル接続：** オンにするまではオフです。オンの間、ホスト側は Tether ゲートウェイを実行します。ゲートウェイは、ポート 19390 の HTTPS（Wi-Fi のサブネットと tailnet（100.64.0.0/10）からの接続だけを受け付けます）と、`127.0.0.1:19391` のペアリングページ（この Mac からのみ）で構成されます。スマートフォンを接続するには、QR コードに含まれる 1 回限りのコード（5 分間有効）と、Mac での **Approve** が必要です。スマートフォンは、ゲートウェイの証明書を固定（ピン留め）します。Mac が保存するのは、各スマートフォンのトークンのハッシュだけです（30 日間有効で、使用中は更新されます）。**Remove** をクリックすると、そのスマートフォンの接続をすぐに切断します。スマートフォンから呼び出せるのは、許可リストにある dsh のメソッド（チャット、プロンプト、添付ファイル、スラッシュコマンド、承認、質問、モデル、エージェント、目標）だけです。設定、認証情報、ファイルブラウザー、ターミナルは呼び出せません。「Tailscale only」は、ローカルネットワークからのすべての接続を拒否し、すでに開いている接続も切断します。アクセスログは、最新 200 件の接続の試み（時刻、IP アドレス、デバイス名、許可か拒否か、その理由）を `access.json` に保存します。トークンやペアリングコードは保存しません。データ：`$DSH_HOME/storages/dsh-composer-plus/mobile/`（所有者のみのファイル）。詳細：[tether/README.md](tether/README.md)。
- **リモートコンピュータ：** 各 Mac でオンにするまではオフです。**ほかのコンピュータからこの Mac を開けるようにする** は、2 つ目の HTTPS ポート（19392）を、この Mac の Tailscale アドレスだけで開きます（Wi-Fi では開かず、Bonjour でも知らせません）。別の Mac が接続するには、1 回限りのペアリングリンク（5 分間有効）、対応する証明書（固定）、あなたの **承認** が必要です。この Mac が保存するのは、そのトークンのハッシュだけです。ペアリングしたコンピュータは、ここで使うのと同じように、この Mac の dsh を完全に操作できます。チャット、モデル、ツール、ファイル、ターミナルも操作できます。設定パネルで削除すると、その接続はすぐに切れます。別の Mac を開く側の Mac は、そのコンピュータのトークンを `$DSH_HOME/storages/dsh-composer-plus/computers.json`（所有者のみのファイル）に保存します。選んだコンピュータごとに、`127.0.0.1` でリレーを開きます。ページは 1 回限りのリンク（60 秒間有効）を受け取ります。リレーが受け付けるのは自分のページ（自分のアドレス）だけで、ほかのサイトは受け付けません。このウインドウ内のもう一方の Mac のページは、この Mac のコンピュータの名前と状態を読み取れ（アドレスとトークンは読み取れません）、このウインドウをそれらの間で切り替えられます。コンピュータの追加、名前の変更、削除や、この Mac の設定の変更はできません。
- **アップデート：** ホスト側は、`api.github.com` に最新のリリースを問い合わせ、`registry.npmjs.org` にそのバージョンを問い合わせます。あなたやあなたのチャットに関する情報は送信しません。インストールには dsh のプラグインマネージャー（`pnpm add dsh-composer-plus@<version>`。インストール済みのプラグインに対して dsh 0.2.1 がこれを拒否する場合は `pnpm add https://registry.npmjs.org/dsh-composer-plus/-/dsh-composer-plus-<version>.tgz`。その場合、プロファイルにはその URL がプラグインのソースとして記載されます）を使うため、dsh 標準のレジストリ、スクリプト、バージョン互換性のチェックが適用されます。プレリリースのタグや古いバージョンがインストールされることはありません。
- **トルコ語スキルパック：** 既定でオンで、アプリの言語が Türkçe のときだけ動きます。ブラウザーが dsh の UI 言語をホスト側に伝えます。そのあとホスト側は多くても 1 日に 1 回、`api.github.com` に `yucezerey/turkish-anti-ai-skill` の最新コミットとファイル一覧を問い合わせ、変わった Markdown ファイルを `raw.githubusercontent.com` からダウンロードします。アップデートの確認と同じく GitHub には IP アドレスが見えますが、あなたやチャットについての情報は送りません。残すのは `skills/turkish-anti-ai-skill/` フォルダーの通常の `.md` ファイルだけ（最大 20 ファイル、1 MB）で、どのファイルも GitHub のファイル一覧の ID と一致する必要があります。コピーは `$DSH_HOME/cache/composer-plus/turkish-skill/<commit>`（所有者のみ）に置かれ、dsh のスキル一覧に入ります。パックのスクリプトは実行しません。スイッチと最後に伝えた言語は `$DSH_HOME/storages/dsh-composer-plus/turkish-skill.json` にあります。オフにするとスキルを外し、コピーを削除します。
- **利用数のカウント：** ホスト側は、インストールしたバージョンのリリースにある 2 つの小さなファイル（`github.com/furkancak1r/dsh-composer-plus/releases/download/v<version>/<file>`）を GitHub に要求します。`active.txt` は 1 日 1 回、`installed.txt` は dsh のホームごとに 1 回だけです。GitHub はこの要求をファイルごとに数えるため、作者に見えるのは、その日に各バージョンの何個のコピーが `active.txt` を要求したかと、合計で何個のコピーが `installed.txt` を要求したか（コピーの数）だけです。要求には ID、Cookie、あなたやあなたのチャットに関するデータは含まれません。アップデートの確認と同じく、GitHub にはあなたの IP アドレスが見えます。最後に `active.txt` を要求した日は `$DSH_HOME/storages/dsh-composer-plus/active.json` に、`installed.txt` を数えたという印は `$DSH_HOME/storages/dsh-composer-plus/installed.json` に保存されます。このリポジトリの git チェックアウトと名前を変えたコピーは何も送信しません。この機能のスイッチはありません。
- **次のメッセージの予測：** 既定ではオンです。このモデル呼び出しを止めるには、**設定 → Composer Plus** でオフにしてください。ターンが終わるたびに、ホスト側は、そのチャットでのあなた自身のメッセージと、エージェントのテキストの返信（ツールの出力、隠れたコンテキスト、推論は含みません）を、最大で約 6,000 文字（最新の部分）、選んだモデル（別のモデルを選ばない限り dsh の既定のモデル）に送ります。送信は、dsh 標準のプロバイダー設定を通じた 1 回のリクエストです。チャットには何も保存しません。予測がチャットの履歴に追加されることはありません。スイッチと選んだモデルは `$DSH_HOME/storages/dsh-composer-plus/predict.json`（所有者のみのファイル）に保存されます。
- **入力中に補完：** オンにするまではオフです。オンの間は、入力が止まるたびに、ホスト側が、それまでに入力したテキストと、そのチャットでのあなた自身のメッセージ、エージェントのテキストの返信（ツールの出力、隠れたコンテキスト、推論は含みません）を、**入力中に補完** で選んだモデル（既定では **次のメッセージの予測** のモデル）に送ります。チャットの部分は最大で約 3,000 文字です。次に入力が止まると、前のリクエストは止まります。チャットには何も保存しません。スイッチは `$DSH_HOME/storages/dsh-composer-plus/complete.json`（所有者のみのファイル）に保存されます。
- **プロンプトを改善：** 魔法の杖をクリックするまで、何も実行されません。クリックすると、ホスト側は次の内容を、**プロンプトを改善** で選んだモデル（既定ではチャット自身のモデル）に 1 回のリクエストとして送ります。下書き、そのチャットでのあなた自身のメッセージとエージェントのテキストの返信（ツールの出力、隠れたコンテキスト、推論、ロールバックで取り消したメッセージは含みません。最大で約 6,000 文字、最新の部分）、**機能のアイデア** と同じプロジェクトの概要（ファイルのルールも同じです。`.env*` や鍵ファイルは読まず、フォルダーの外を指すシンボリックリンクや FIFO はスキップします）、`git status` が変更ありとして示すパス、名前に下書きと共通の言葉を含む、追跡済みまたは未追跡（無視されていない）のパス最大 30 件です。この概要以外のファイルの内容は送りません。チャットにもプロジェクトにも何も書き込みません。回答は入力欄の下書きを置き換えるだけで、送信するかどうかはあなたが決めます。モデルの選択は `$DSH_HOME/storages/dsh-composer-plus/improve.json`（所有者のみのファイル）に保存されます。**プロジェクトメモリー** がオンで、このチャットでオフにしていなければ、同じリクエストにメモリーのメモ（プロジェクトとグローバル）も最大約 4,000 文字入ります。まず下書きと共通の語を含むメモ、次に最新のメモです。キー、トークン、パスワードのように見えるメモやチャットのメッセージは除き、`Gizli` という名前のフォルダーの中は読まず、送りません。
- **目標チェック：** 自動ラウンドでエージェントが `/goal` を完了にしたとき（または **今すぐ実行** をクリックしたとき）だけ実行されます。ホスト側は、テストコマンドをチャットのフォルダーで、チャットのサンドボックスモードのもとで実行します（dsh 自身の `bash` ツールと同じで、ファイルアクセスのポリシーも同じです。そのサンドボックスを開始できないときは、テストを実行せず、チェックは失敗します）。コマンドを見つけるために読むのは `package.json`、`Makefile`、`Cargo.toml`、`go.mod`、`pyproject.toml`、`pytest.ini` だけで、フォルダー内の通常のファイルとしてだけ読みます（フォルダーの外を指すシンボリックリンクや FIFO は読みません）。次に、ツールなしの 1 回のリクエストとして、**目標チェック** で選んだモデル（既定ではチャット自身のモデル）に次の内容を送ります。目標、目標の開始以降のチャット（あなたのメッセージ、エージェントの返信、1,000 文字に切り詰めたツール呼び出し、各ツール結果の最後の 2,000 文字。推論とロールバックで取り消したステップは含みません。最大で約 60,000 文字、最新の部分）、`git status --short`、テスト出力の末尾です。ツールの出力にはエージェントが読んだ内容が含まれることがあるため、このリクエストには、チャットそのものと同じように、あなたのファイルの一部が含まれることがあります。チャットにもプロジェクトにも何も書き込みません。テストコマンド、制限、最後の結果（出力の末尾を含む）、モデルの選択は `$DSH_HOME/storages/dsh-composer-plus/goal-check.json`（所有者のみのファイル、最新の 500 チャット）に保存されます。
- **新しいチャットで続ける：** クリックするまで、何も実行されません。クリックすると、ホスト側はチャット（目標チェックと同じ読み方です。推論とロールバックで取り消したステップは含みません）をチャット自身のモデルに送り、引き継ぎメモを表示します。新しいチャットを作るのは **新しいチャットを開始** だけです。プロジェクトには何も書き込みません。
- **コンテキストの内訳：** ホスト側でチャットのログだけを読みます。モデル呼び出しはせず、プロジェクトのファイルも読みません。
- **タスクボード：** ボードは、このウィンドウにある dsh 自身の一覧から、dsh 自身のチャットを表示します。独自のチャットデータは追加しません。**新しいタスク** は dsh 自身の新しいチャットを開き、最初のメッセージはあなたが dsh の入力欄で書きます。そのため、承認、サンドボックス、チャットのモデルはいつもどおり適用されます。ホスト側は、そのチャットの最初のメッセージをカードのプロンプトとして保存し、最大 3 個のタグを得るために、それ（最初の 4,000 文字だけで、ほかには何も送りません）を、ツールなしのもう 1 回のリクエストでそのチャットのモデルに送ります。各タスクのプロンプト、タグ、開始時刻は `$DSH_HOME/storages/dsh-composer-plus/board-chats.json`（所有者のみのファイル、最新の 2,000 件）に保存されます。**×** または **すべてクリア** でボードから外したチャットの ID（最新の 5,000 件）も、このファイルに保存されます。スイッチはその隣の `board-switch.json` にあります。プロジェクトのフォルダーには何も書き込みません。**回答** は、チャット自身のカードと同じ方法で、dsh 自身の保留中のリクエストに回答を送ります。以前のバージョンの古いタスク一覧（`board.json`）はディスク上にそのまま残り、読み込まれません。**ホバーで進行状況を表示** は、この Mac 上でチャットのログを読みます。**高速（AI なし）**（既定）では何も送りません。**AI の要約** では、実行中のカードの進行状況ボックスが表示されている間（または Tether のボードが開いている間、実行中のカード最大 8 枚について）、ホスト側がそのチャットの最新の部分（最大で約 6,000 文字。あなたのメッセージ、エージェントのテキストの返信、そのツール呼び出しと結果の末尾。推論とロールバックで取り消したメッセージは含みません）を、ツールなしの 1 回のリクエストでチャットのモデルに送ります。再び送るのはチャットが進んだ後だけで、チャットごとに最大 20 秒に 1 回です。メモはメモリーにだけ保持されます。設定は `$DSH_HOME/storages/dsh-composer-plus/board-progress.json`（所有者のみのファイル）にあります。
- **アシスタント：** アシスタントのチャットは、`~/Assistant` にある通常の dsh のチャットです。モデルの呼び出しは、ほかのチャットと同じく dsh の既定のモデルに送られます。ツールは、この Mac 上でほかのチャットのログ（タイトル、プロジェクト、状態、chat_read ではその最新のメッセージ）を読み、モデルがツールを呼び出したときだけ、それをそのモデルに渡します。チャットへの送信、開始、停止、アーカイブは、それぞれあなたの承認を待ちます。チャットの ID は `$DSH_HOME/storages/dsh-composer-plus/assistant.json` に、スイッチは `assistant-switch.json` に保存されます（所有者のみのファイル）。リマインダーと自動化は dsh 自身のスケジュールされたタスクです。このチャットが行うモデルのリクエストと Web 検索のほかには、何もこの Mac の外に出ません。アシスタントをボットとして使うためのスイッチは、状態を `assistant-free.json` と `assistant-notify.json` に保存します（所有者のみのファイル）。**アシスタントからチャットのお知らせ** は、ほかのチャットについての短い 1 行（タイトル、プロジェクト、最後の返信またはエラーの最大 300 文字）をアシスタントのチャットに入れます。そのため、そのテキストもアシスタントのモデルに送られます。待っているお知らせは、メモリー上にだけ保持されます。
- **保護されたファイル：** リストとスイッチは `$DSH_HOME/storages/dsh-composer-plus/protected-files.json`（所有者のみのファイル）にあります。チェックが読むのは、各ファイルツール呼び出しのパス（とその実際のパス）だけで、ファイルそのものは読みません。
- **ブロックされたコマンド：** ルールとスイッチは `$DSH_HOME/storages/dsh-composer-plus/blocked-commands.json`（所有者のみのファイル）にあります。チェックが読むのは、各 `bash` と `pwsh` 呼び出しのコマンドテキストだけです。何も実行せず、何も送信しません。
- **シークレット入力：** 値は回答リクエストの中だけで、カードから（または Tether から、リクエスト本文を記録しないゲートウェイ経由で）Host に送られます。Host は値を `$DSH_HOME/storages/dsh-composer-plus/secrets/<ランダムな名前>` に書き込みます（フォルダ 0700、ファイル 0600）。プロジェクト、チャットの記録、ツール結果には何も書き込まれません。Host はそのチャットの後のツール結果で値を `[secret]` に置き換えるため、値をメモリに保持します。ファイルとこのコピーは、そのチャットのターンが終わったときと dsh の起動時に削除されます。スイッチは同じ場所の `secrets.json` にあります。エージェントがこのファイルを使って実行するコマンドは、そのコマンドの送信先に値を送れます。それがこの機能の目的です。
- **プロジェクトメモリー：** 新しいユーザー（dsh のホームフォルダーで Composer Plus を初めて起動したとき）ではオンで始まります。アシスタントがここにメモを保存するためです。更新後はあなたの設定がそのまま残ります（オンにするまではオフです）。**設定 → Composer Plus** でオフにできます。オンの間は、最上位のチャットのターンが終わるたびに、Host 側が、前回の確認以降のそのチャット自身の新しいメッセージ（あなたのメッセージとエージェントのテキスト返信。ツールの出力、推論、隠しコンテキスト、ロールバックしたメッセージは含みません。分岐したチャットでは、親チャットからのコピーは除きます。最大約 16,000 文字）と保存済みのメモを、ツールなしの 1 回のリクエストとしてチャット自身のモデルに送ります。メモは `$DSH_HOME/storages/dsh-composer-plus/memory/` にある Markdown ファイル（所有者だけが読み書きできます）です。プロジェクトのフォルダーごとの `projects/<id>/`（`<id>` はフォルダーの実際のパスのハッシュで、`project.json` にフォルダーを記録します）、`global/`、`journal.jsonl`（各変更と、変更前後の行）、`reviewed.json`（各チャットをどこまで読んだか）があります。プロジェクトのフォルダーには何も書き込みません。キー、トークン、パスワード、ID 番号のように見えるメモは拒否します。プロジェクトのメモはそのフォルダーの新しいチャットのシステムプロンプトに入るので、そのチャットのリクエストごとにモデルに送られます。スイッチは同じ場所の `memory.json` にあります。**メモリーを開く** は、**変更をプレビュー** を押すまで何も送りません。押すと、表示しているメモとあなたの文章を、ツールなしの 1 回のリクエストとして dsh の既定のモデルに送ります。変更は **適用** を押したときだけ書き込まれ、ジャーナルには `editor` と記録されます。Tether も同じルートでメモを読み、変更します。 **メモリーのバージョン履歴**（既定でオン）は、保存のたびにその前のメモリーファイルのコピーを隣の `memory/history/` に残します（所有者のみのファイル、メモリーごとに最新 50 件）。モデルには何も送りません。 **メモリーを AGENTS.md に書き出す** はモデルに何も送らず、**AGENTS.md に書き込む** を押したときだけ書き込みます。そのメモリーのプロジェクトフォルダー内の `AGENTS.md` だけを読み書きし（フォルダー内の通常のファイルのみ。フォルダーの外へ出るシンボリックリンクは通しません）、目印付きセクションだけを変更します。 **古くなったメモリーのメモを探す** はモデルに何も送らず、何も書きません。プロジェクトフォルダー内のパスを realpath で確かめ（ファイルの中身は読みません）、`package.json` はフォルダー内の通常のファイルとしてだけ読み、そこで `git for-each-ref` を 1 回実行します。 **このチャットではメモリーを使わない** は、オフにした各チャットを隣の `memory-chats.json` に保存します（所有者のみのファイル、最新 500 件）。そうしたチャットはモデルにメモリーを送りません。 **チャットからメモリーのメモを提案** は、**メモリーに提案** を押すまで何も送りません。押すと、チャットのプロジェクトの保存済みメモとグローバルメモ、そしてチャット自身のメッセージとテキストの返答（ツール出力とロールバックしたメッセージは含みません。フォークの親からのコピーは送りません。最大約 24,000 文字）を、ツールなしの 1 回のリクエストとしてチャット自身のモデルに送ります。提案は **受け入れる** を押したときだけ保存されます。
- **バックアップ：** データがマシンの外に出ることはありません。アーカイブは dsh のホームの `backups` フォルダー、つまり `~/.dsh/backups` に保存されます（所有者のみのファイル。アーカイブにこのフォルダーは含まれません）。シークレットはアーカイブに含まれません。認証情報ファイル（`.credentials.yaml`、`.env`）、鍵ファイル（`.pem`、`.key`、`.p12`、`.pfx`）、yml ファイル内の token、secret、password、API キーの設定の値はマスクされます。それらの実際のコピーは、同じフォルダーの `composer-plus-vault/<archive>/`（所有者のみ）に、このコンピュータ上にだけ残ります。**別のコンピュータ用** は vault をコピーしません。それらのシークレットは、移行先でもう一度入力してください。チャットのログ、設定、dsh のホームのその他の内容は、そのままアーカイブに入ります。`$DSH_HOME` そのものと同じように、フォルダーを非公開にしておいてください。バックアップは `O_NOFOLLOW | O_NONBLOCK` でファイルを読み取ります。シンボリックリンクはリンクとして保存し（リンク先はたどりません）、FIFO やデバイスはスキップします。自動バックアップのスイッチと設定は `$DSH_HOME/storages/dsh-composer-plus/auto-backup.json` に、レスキューコンソールのスイッチは `rescue-console.json` に保存されます。dsh の実行中は、`running/host-<pid>.json` が各 dsh プロセスを示します（レスキューコンソールはこれらを読み取り、復元を拒否します）。
- **レスキューコンソール：** ターミナルのメニューです。ネットワークポートは開きません。復元は、dsh のホームの隣にある新しいフォルダーにだけ書き込みます（ファイルは `O_EXCL | O_NOFOLLOW` で書き込み、シンボリックリンクは最後に作成し、たどりません）。安全でない名前（`..`、絶対パス）、デバイスや FIFO、複数の最上位フォルダー、リンクの下のエントリーを含むアーカイブは拒否します。

## トラブルシューティング

- **macOS で通知が届かない：** システム設定 → 通知 → DeepSeek Harness で通知を許可します。通知を画面に残すには、「通知パネル」を選びます。
- **dsh のアップデート後に、▶、キューのハンドル、プロジェクトの状態、最近のプロジェクトのオプション、すべてのプロジェクトを折りたたむ、パスをコピー、プロジェクトの検索ボックス、次のメッセージの予測、入力中の補完、このチャットで許可、または右クリックが表示されない：** これらの機能は、dsh の現在の HTML に取り付けています。dsh にはまだ、これらを置く場所（スロット）がないためです。dsh がそのマークアップを変更すると、これらの機能は自動で非表示になります。ほかの部分が壊れることはありません。[issue](https://github.com/furkancak1r/dsh-composer-plus/issues) を作成してください。
- **「アップデートに失敗しました」または「npm からインストールされていない」と表示される：** ローカルフォルダーからリンクしたコピーや、名前を変更したコピーは、自分自身をアップデートできません。設定 → プラグインから `dsh-composer-plus` を再インストールしてください。それ以外の場合、メッセージには pnpm のエラーの 1 行目が表示されます。**アップデートを確認** で再試行できます。
- **モバイル接続で、ゲートウェイが動作していないと表示される：** 「no IPv4 address on en0」は、この Mac に Wi-Fi／Ethernet のアドレスがないことを意味します。「EADDRINUSE」は、別の dsh（または別のアプリ）がポート 19390 または 19391 を使っていることを意味します。モバイル接続を実行できる dsh は、一度に 1 つだけです。
- **モバイル接続、再起動後に再開、または内容検索に「dsh を再起動してください」と表示される：** dsh の実行中にプラグインがアップデートされました（内容検索の場合は、スイッチを変更したときにも表示されます）。新しい状態は、再起動後に読み込まれます。
- **検索でタイトルしか見つからない：** 原因は次のいずれかです。内容検索がオフになっている。内容検索をオンにした後、またはプラグインをインストールした後に、dsh を再起動していない。その単語がツールの出力にしかない（「制限事項」を参照）。
- **自分のメッセージに ↶ ボタンがない：** 原因は次のいずれかです。ターンのロールバックがオフになっている。そのチャットがサブエージェントのチャットである。dsh-rewind-plugin がインストールされている（そのプラグインの ↶ ボタンを使ってください）。アップデートの後は、dsh を再起動してください。
- **チャットとファイルがグレー表示になっている：** 原因は次のいずれかです。プロジェクトが git リポジトリではない。そのメッセージより前のスナップショットがない（メッセージがプラグインより古い、または最新 50 件のスナップショットに置き換えられた）。変更されたファイルがない。
- **削除すると、別の dsh がこのチャットを開いていると表示される：** 同じ dsh のホームを使う 2 つ目の dsh が、チャットのロックを持っています。そのウィンドウまたは dsh を閉じてから、もう一度削除してください。それまで、チャットはアーカイブされたままです。
- **「Tailscale only」をオンにした後、iPhone が接続できない：** Tailscale は Mac と iPhone の両方でオンにする必要があります。Mac でオフの場合は、モバイル接続のパネルに警告が表示されます。アクセスログには、拒否された各試行がその理由とともに表示されます。
- **再起動後にチャットが続行しなかった：** 原因は次のいずれかです。dsh の終了時に、再起動後に再開がオフだった。そのターンを自分で停止した。ターンがすでに終わっていた（完了または失敗）。チャットがアーカイブされていた。20 件を超えるチャットが実行中だった（最新の 20 件が続行します）。
- **再起動後にキューが空になっている：** キューを空にするのは dsh 自身の終了処理です。再起動後に再開は、続行するチャットでだけキューを元に戻します。ほかのチャットでは、メッセージをもう一度送信してください。終了の直前に削除したメッセージが戻ることがあります。その場合はもう一度削除してください。
- **GitHub issue を作成 で「gh could not open the issue」と表示される：** このメッセージは、`gh` 自身の出力の最初の行です。ターミナルで `gh auth status` を実行し、`gh auth login` でログインしてください。チャットのフォルダーには GitHub リモートが必要です（`git remote -v`）。「not installed or not on the PATH of dsh」は、dsh が `gh` を見つけられなかったという意味です。インストールするか、`gh` が動作するターミナルから dsh を起動してください。
- **issue を報告 で「gh could not open the issue」と表示される：** このメッセージは、`gh` 自身の出力の最初の行です。ターミナルで `gh auth status` を実行し、`gh auth login` でログインしてください。または、**代わりに GitHub で開く** をクリックしてください。下書きを入力した状態で GitHub 自身の新しい issue のページが開くので、そこで送信します。
- **チャット行にブランチのラベルがない：** 原因は次のいずれかです。サイドバーが「1つのリスト」表示ではない（「ワークスペース」と「ワークスペースのツリー」では、どのチャット行にもラベルは表示されません）。このバージョンをインストールしてから、そのチャットにターンがない。フォルダーが git リポジトリではない。**チャット行の Git ブランチ** がオフになっている。アップデートの後は、dsh を再起動してください（ブランチはホスト側が記録します）。
- **目標チェックで、テストが終了コード 127 または「not found」で終了したと表示される：** Finder や Dock から起動した dsh は、ターミナルより PATH が短いことがあるため、`npm`、`pnpm`、`cargo` が見つかりません。ターミナルから dsh を起動するか、**目標チェック** → **編集** で、フルパスを使った独自のテストコマンドを設定してください。**今すぐ実行** を使うと、すぐに結果が表示されます。
- **目標が閉じず、エージェントが作業を続ける：** **目標チェック** が、失敗したテストまたは足りない作業を見つけました。目標の下の行に理由が表示されます（詳細は、結果にポインターを合わせると表示されます）。原因またはテストコマンドを直すか、`/goal` または目標バーで目標を自分で完了してください（その完了はチェックされません）。
- **リリース直後にインストールが失敗する：** バージョンを指定してください（`dsh-composer-plus@1.44.0`）。上のインストールの注記を参照してください。
- **今すぐバックアップ で「別のバックアップ操作を実行中です」と表示される：** 別の dsh のウィンドウ、またはレスキューコンソールで操作が実行中です（どちらも、バックアップフォルダーのロックファイル `.composer-plus.lock` を共有します）。完了するまで待ってください。実行中の操作がない場合は、次のクリックで、終了したプロセスのロックを引き継ぎます。
- **レスキューコンソールで「dsh is running」と表示される：** まず dsh を終了してください。dsh が本当に閉じている場合、メッセージに示されたファイルはクラッシュで残ったものです。そのファイルを削除して、もう一度試してください。
- **復元の後に dsh が起動しない、またはプラグインが見つからない：** プロファイルのプラグインパッケージを、もう一度インストールする必要があります。レスキューコンソールが、復元の後にこれを提案します。または、コンソールが一覧表示する `$DSH_HOME/profiles/` の下の各フォルダーで `pnpm install` を実行してください。vault に入っていなかったシークレット（別のコンピュータ）は、もう一度入力する必要があります。コンソールがそれらを一覧表示します。

- **ゴールの継続** は、ラウンドが終了し、ゴールがまだアクティブで、実行中のターンがない場合にのみゴールを再準備します。新しいイベントを生まないラウンドは数回の試行後に停止します。既定ではオフで、ホストが goal-continue.json に保持します。

## 制限事項

今日とタスク (PDOS)。 このバージョンは読み取り専用です。「今日」の帯とタスクシートは Host が保存した内容を表示し、画面からタスクを変更する機能はまだありません。スイッチは既定でオフで、Host が保存します。タスクはプロジェクトではなく dsh home の下に保存され、チャットを削除しても消えません。タスクは記録された検証があるときだけ完了します。大きなボードは 25 件ずつ取り込むため、数分かかることがあります。

- メッセージを送らずに続行する機能は、dsh の `agent/pre-step` → `agent/request` のライフサイクルに依存しています。dsh をアップグレードするときは、互換性を再確認してください。
- **Damon 仮想メモリ**には corvidkv パッケージ入りの Python 3（または COMPOSER_PLUS_CORVIDKV_HOME）が必要です。ない場合、パネルの行は「利用不可」と表示し、何も索引されません。アーカイブは Mac 上にローカルで保持されます。
- **Codex ダークテーマ** が変えるのは、dsh がカラートークンで描く部分だけです。macOS のウィンドウボタン、半透明のサイドバーの下の壁紙、ファイル種別のアイコン、グラフの色は元の色のままで、独自の固定色を使うプラグインも変わりません。dsh のダークパレットでのみ働きます。ブランチマップのメインブランチは、凡例がその色を示しているため、dsh の青のままです。
- **機能のアイデア** は、dsh またはページを再読み込みするまで、チャットごとにカードをメモリに保持します。再読み込みの後は、**機能を提案** でモデルにもう一度問い合わせます。カードは、クリックしたときの dsh の UI 言語で作成されます。言語を変更しても、すでに束にあるカードは元の言語のままで、**アイデアをさらに提案** は新しい言語を使います。モデルが見るのはプロジェクトの短い概要だけで、コードは見ません。そのため、プロジェクトにすでにある機能が提案されることがあります。その場合はスキップしてください。新しいチャットが計画モードで実行されるのは、プロファイルに dsh の `/plan` コマンドがある場合だけです。ない場合、アイデアは通常の最初のメッセージとして送られます。**あとで** リストは、チャットのフォルダーパスに属します。シンボリックリンク経由で開いた同じフォルダーには、別のリストがあります。リストに保存できるアイデアは、プロジェクトごとに最大 50 件です（さらに追加するには、1 件削除してください）。同じタイトルは 1 回だけ保存できます。カードのドラッグで決められるのは、左か右かだけです。保存するには **↓** を、すぐに実装するには **▶** を使ってください。重複はタイトルだけで判定されます。そのため、モデルが以前のアイデアを新しい名前で提案することもあります。その場合はスキップしてください。モデルが以前のアイデアだけを返した場合、新しいカードは表示されません。もう一度クリックしてください。重点テーマが狭いと、この状況が起こりやすくなります。より広いテーマにするか、テーマを解除してください。重点テーマは、dsh またはページを再読み込みするまで、チャットごとに欄に残ります。
- **チャットを Markdown として書き出し** に含まれるのは、あなたのメッセージとアシスタントのテキストの返信だけです。ツール呼び出しとその出力、思考、画像（`[image]` の行で示されます）、非表示のコンテキスト、ターンのロールバックまたは dsh-rewind-plugin で取り消したメッセージは含まれません。1 つのターンの返信は、1 つのセクションにまとめられます。1 回の書き出しに入るのは、約 400 万文字までです。それより長いチャットでは、最初の部分と注記が書き出されます。
- **再起動後に再開** はターンを続行するもので、ターンをやり直すものではありません。終了時に実行中だったツール呼び出しは、dsh の「結果不明」という結果で終わります。モデルには完了済みの作業を繰り返さないよう伝えます。それでも、2 回実行すると安全でないコマンドが、もう一度実行される可能性があります。開いていたサブエージェント、承認、質問は復元されません。親のチャットが続行し、もう一度尋ねます。1 回の起動で続行するチャットは、最大 20 件です。
- **再起動後に再開** とキュー：dsh は終了時にチャットのキューを空にします。プラグインは、キューにあったメッセージをチャットのログから元に戻します。順序、編集、画像、ファイルもそのままです。戻ったメッセージは、続行したターンの後に実行されます。キューが戻るのは、続行するチャットだけです（スイッチがオンで、ターンの実行中に終了した場合）。キューの最後のメッセージを自分で削除した操作も、dsh は同じ形でログに残します。削除した後、次のステップが始まる前に dsh が終了すると、そのメッセージは戻ります。
- **AIProxy の停止後に再開** は `GET http://127.0.0.1:21028/health`（AIProxy 自身のアドレス。別のアドレスを使うには `COMPOSER_PLUS_HEALTH_URL` を設定します）に問い合わせます。チャットを続行するのは、失敗の後にこのチェックが少なくとも 1 回失敗した場合か、エラーが `Connection error.` だった場合だけです。AIProxy の実行中に AIProxy 自身のウィンドウで取り消したリクエストは続行しません。**再起動後に再開** と同じく、ターンを続行するもので、やり直すものではありません。そのため、実行中だったコマンドがもう一度実行される可能性があります。制限（1 回の停止につきメッセージ 1 件、1 時間に 2 件）とステータスパネルの一覧はメモリーにだけ保持され、dsh を再起動するとリセットされます。`429`、`500`、`503` の `upstream_rejected`、`504` の `upstream_timeout`、または `409` の `session_busy` は、ヘルスチェックなしで 3 分後にもう一度試します。回答のストリーミングが始まった後に AIProxy がこのエラーを書いた場合は、続行しません。

- **内容検索** は dsh 標準の検索なので、dsh の制限がそのまま当てはまります。検索対象は、ユーザーとアシスタントのメッセージだけです。ツールの出力（コマンド、ファイルの内容、結果）や推論は検索しません。ユーザー、アシスタント、ツールのメッセージで絞り込む機能もありません。単語単位で一致し、単語の一部には一致しません（`deploy` で `deployment` は見つかりません）。アクセント付きの文字は、アクセントなしでも一致します（`seker` で `şeker` が見つかります）。結果は 1 つのチャットにつき 1 行で、dsh の 240 文字の抜粋を表示し、最大 20 行です。
- **内容検索** のコスト（247 件の実際のチャットログのコピーで測定。159 MB、dsh 0.2.1-rc.2、Apple Silicon、32 GB）：起動後の最初の検索で、約 15 秒かけてインデックスを作成します。その間の約 7 秒は dsh のホストが何も応答しないため、ほかのチャットのストリーミングが一時的に止まります（ページ自体は固まりません）。ホストのメモリは、ピーク時に約 1.1 GB 増えます。1 分後も起動時より約 0.5–0.6 GB 多いままで、この状態は dsh を終了するまで続きます。インデックスファイルは約 165 MB です。2 回目以降の検索は約 0.5 秒です。再起動後の最初の検索は約 1 秒で（新しいチャットと変更されたチャットだけを追加します）、メモリが約 70 MB 増えます。コンピューターのメモリが少ない場合は、オフにしてください。
- **内容検索** は、dsh の再起動後にだけ反映されます。また、インデックスファイルは、同じ dsh のホームを使うすべての dsh で共有されます。そのような dsh は、一度に 1 つだけ実行してください（dsh は、1 つのインデックスファイルにつき所有者を 1 つだけ許可します）。
- **ターンのロールバック** がファイルを戻すのは、git リポジトリの中だけで、さらにチャットのフォルダーの中だけです。スナップショットは、チャットごとに最新の 50 件を保持します。無視されたファイル（`.gitignore`、`info/exclude`、グローバルの ignore ファイル）、空のフォルダー、シンボリックリンク、サブモジュールは戻しません。スナップショットの作成時に無視されていたファイルは、ターンで ignore のルールが変わっても削除しません。git が読み取れないファイルは、スナップショットから除外されます。メッセージを送るたびに、チャットのフォルダーに対して `git add --all` を 1 回実行し、専用のストアに記録します。追跡されていないファイルが多い非常に大きなフォルダーでは、数秒かかることがあります。次のツール呼び出しは、それが終わるのを待ちます（最大 10 秒。その後、スナップショットはバックグラウンドで完了します）。リポジトリの `git gc` が、古いスナップショットに必要なオブジェクトを削除した場合、そのファイルは戻せなかったファイルとして一覧に表示されます。入力欄に戻るのは、メッセージのテキストだけです。画像やファイルは、もう一度追加してください。サブエージェントのチャットには ↶ がありません（サブエージェントによるファイルの変更は、それを開始したチャットの変更として扱われます）。書き出したチャット（`/export`）には、取り除いたメッセージが残ります。1 つの隠しマーカーでチャットの一部を取り除くというアイデアは、SiriLee による [dsh-rewind-plugin](https://github.com/SiriLee/dsh-rewind)（MIT）から来ています。Composer Plus は、そのコードを一切使っていません。
- **チャットを削除** には、dsh のアーカイブ機能が必要です（dsh 0.2.0 以降）。15 秒以内に停止しないチャット（またはそのサブエージェントのチャット）や、別の dsh が保持しているチャットは、アーカイブされたままになり、何も移動しません。macOS 以外のシステムでは、ゴミ箱のフォルダーがチャットの履歴と同じディスク上にある必要があります。開いているチャットを削除すると、dsh を再起動するまで、そのチャットはアーカイブされた非表示の状態で dsh のメモリに残ります。ゴミ箱は自分で空にしてください。dsh は空にしません。
- dsh のキューには `move` 操作がないため、プラグインのホスト側が、dsh のキューの中でメッセージそのものを移動します（1 回の変更で、同じメッセージのままです）。画像やファイルを含むメッセージも移動できます。移動できるのは自分のメッセージだけです。キュー内の目標のラウンドや質問への回答は、その位置から動きません。ドラッグ中にメッセージの送信が始まった場合は、何も移動せず、そのことを知らせる通知が表示されます。
- 新しいバージョンが dsh の設定を何も変更しない場合、dsh 0.2.1 はアップデートをすぐに読み込みます。それ以外の場合と dsh 0.2.0 では、読み込むには dsh を再起動してください。プラグインが dsh を自動で再起動することはありません。dsh のプラグインマネージャーがない Web／CLI プロファイルでは、新しいバージョンがあることを知らせるだけです。
- **Composer Plus N の新機能** は、**アプリケーションの言語** の言語でノートを表示します。別の地域を指定した UI 言語には、その基本言語のノートが表示されます（`en-GB` には英語のノート、`zh-TW` には `zh` の中国語のノート）。ノートがない言語（別の言語パックが追加した言語や、`pt-BR` ではない `pt-PT`）では、英語のノートが表示されます。ノートは新しいバージョンに含まれています。実行中のコピーに読み取れるノートファイル（`release-notes.json`）がない場合は、GitHub の英語のノートが表示されます。
- dsh の実行中にインストールされたバージョン（設定 → プラグイン やコピーしたフォルダーでの更新）は、dsh を再起動するまで読み込まれません。それまでは **Composer Plus のアップデート** に実行中のバージョンが表示され、再起動を求められます。そのバージョンの **Composer Plus N の新機能** ウィンドウは、そのバージョンの最初の起動時に 1 回表示されます。このプラグインを初めてインストールした後の最初の起動ではウィンドウは表示されません。**このバージョンの新機能** で実行中のバージョンのノートを開けます。
- ノートの下にある GitHub スターの行は、リポジトリにスターを付けたかどうかを知ることができません。プラグインはそのための通信をしません。ブラウザー（とデスクトップアプリ）ごとに記録を持つため、別のブラウザーではこの行がもう一度表示されることがあります。
- **メモを付けて拒否** は、メモを待機中のターンへのメッセージとして送ってから、リクエストを拒否します。dsh はメモをチャットにあなたのメッセージとして表示します。メモの入力欄が開いている間、カードには **キャンセル** と **拒否** だけが表示されるため、誤ってクリックしてリクエストを許可することはありません。`Esc` または **キャンセル** で dsh のボタンが戻ります。空のメモは何も送信しません（dsh 自身の **拒否** を使ってください）。メモを送った後で拒否が失敗した場合（たとえば、その間にリクエストが別の場所で回答された場合）、メモはチャットに残り、モデルは次のステップでそのメモを読みます。dsh にはカードの操作用のスロットがないため、ボタンは dsh の承認カードのマークアップ（`data-approval-key`）に入れています。dsh のアップデートでそのマークアップが変わった場合、ボタンは表示されませんが、dsh 自身の **拒否** はこれまでどおり使えます。メモは最大 4,000 文字です。
- **シークレット入力** が隠すのは値の正確な文字列だけです。同じチャットの後のツール結果では、値が `[secret]` に置き換えられます。ただし、エージェントはシェルコマンドでファイルを読み、値を別の形（base64、一部分、空白を入れたもの）で出力できます。その形はモデルに届きます。エージェント自身のファイルツール（read、grep、write、edit、apply_patch）はシークレットのフォルダを開けません。値がよく使われる単語でもある場合、そのチャットの他の結果にも `[secret]` が表示されます。ファイルはターンが終わるまで残ります。ターン中に dsh が終了した場合は、次の起動時に削除されます。1 つのチャットで同時に開けるリクエストは 1 つです。このツールは各モデルリクエストに約 870 文字（推定約 220 トークン）を追加します。使わないときはオフにしてください。サブエージェントと、Damon が開始した、または渡したタスクを実行中のチャットにはカードが表示されず、エージェントは必要なシークレットを親エージェント（親エージェントがあなたに尋ねます）または Damon（Damon があなたに尋ねます）に報告します。
- **返信で引用** は、ページに表示されているとおりの文字列を引用します。コードブロック、表、リストは Markdown の記号なしの普通の行になります。選択範囲があるメッセージで始まって別のメッセージで終わる場合や、ツールの行にかかる場合（dsh 0.2.0 と 0.2.1 では思考過程や自分のメッセージにかかる場合も）は、右クリックでブラウザーまたはデスクトップアプリの通常のメニューが開きます。選択範囲の外を右クリックした場合も同じです。1 つのメッセージの中で選択し、その選択範囲を右クリックしてください。dsh には選択したメッセージの文字列用のメニュースロットがないため、メニューは dsh のチャット構造からメッセージを探します。dsh の更新でこの構造が変わると、通常のメニューが開きます。dsh 0.2.2 以降では、この機能がオンの間、選択範囲の上に出る dsh 自身の引用ボタンは表示されません。dsh 0.2.0 と 0.2.1 では、引用が入力欄の末尾に入る場合、次に入力する行が引用の下から始まるように空行がもう 1 つ入ります。dsh は送信時に末尾の空行を削除します。
- **ファイルプレビューから引用** は dsh 自身のファイルプレビューを読み取ります。行番号はプレビューの各行から取るので、コードとテキストのファイルでは正確です。Markdown ファイルは整形されたページとして表示されるため、その引用は Markdown の記号を除いた文字列になり、行番号も付きません。PDF の引用には行ではなくページが付きます。選択範囲がパスのヘッダーにある場合、別のビューアー（スプレッドシート、Office ファイル、画像）にある場合、開いている 2 つのファイルにまたがる場合は、ボタンが表示されません。右サイドバーがフルスクリーンのときも表示されません（そのとき入力欄は画面にありません）。dsh にはそこでの選択用のスロットがないため、ボタンは dsh のマークアップからプレビューを探します。dsh の更新でこのマークアップが変わると、ボタンは表示されません。入力欄に入るのは選択した文字列だけです。後でファイルが変わっても、引用は変わりません。
- **サイドチャット** の読み取り専用は dsh 自身の読み取り専用モードによるものです。ファイルツールは書き込めず、シェルコマンドは書き込みのない dsh のサンドボックスで実行されます（サンドボックスを開始できないときは実行されません）。それでもエージェントは dsh の承認カードでより多くのアクセスを求めることができ、ネットワーク呼び出し（API リクエストなど）はコンピューターの外の何かを変えることがあります。コピーは、キューで待っているメッセージがない最新の時点で作られます。そのため、キューにメッセージが待っている間にした質問には、その後に起きたことは見えません。チャットで実行中のステップはコピーの中で閉じられるため、サイドチャットはそのステップの始まりは知っていますが、結果は知りません。サイドチャットは通常のチャットです。サイドバーに残り、モデルの使用量に含まれます。そこでアーカイブしてください。持ち帰るは、サイドチャット自身のメッセージだけ（最大 12,000 文字）を、各質問の最後の回答だけ取ります。ツール呼び出しの間のエージェントのメモは含まれません。dsh にはプラグインが右サイドバーにチャットを表示するスロットがないため、サイドチャットはメインビューで開きます。
- **差分メモ** は変更パネルでのみ使え、dsh 自身の「前回のターン」ビューでは使えません。範囲は差分の 1 つのブロック（1 つの `@@` 部分）の中に収める必要があります。メモはこのブラウザーのストレージに保存されるため、別のブラウザーや別のコンピューターの dsh からは見えません。Tether は自分のメモをメモリに保持します。メモはクリックしたときの行を保持します。エージェントが後でファイルを変更しても、メモは古い行と行番号を表示します。チャットごとに最大 50 件、1 件あたり最大 2,000 文字・40 行です（超えた分は `…` の行になります）。
- **このチャットで許可** は、許可した時点から時間制限を数えます。新しい時間制限は、有効な許可にすぐに適用されます。そのため、短い時間制限にすると、許可がすぐに終わることがあります。バージョン 1.12 以前の許可には時刻がありません。更新後、エージェントはそのツールについてもう一度だけ確認します。
- **長い貼り付けをファイルにする** が働くのは、チャットの入力欄に 5,000 文字を超えるプレーンテキストを貼り付けたときだけです。この上限は固定です。dsh は貼り付けた時点で、ファイルをプロジェクトフォルダーではなく dsh フォルダー内の自身の添付ファイル保存場所にアップロードし、削除しません。カードを削除しても、送信しなくてもファイルは残ります。ページを再読み込みするとファイルカードは残りません（dsh が保存するのは下書きのテキストだけです）。その場合はテキストをもう一度貼り付けてください。モデルはファイルのパスを受け取り、ファイルツールで読みます。画像やファイルを含む貼り付け、`/` で始まる下書き（コマンド）、サブエージェントのチャット、ファイルを受け付けられない入力欄では、通常の貼り付けのままです。Tether（iPhone）にはこの機能はありません。
- **入力欄のフォーカスを維持** がフォーカスを戻すのは、`/` コマンドまたはスキルの後だけです。dsh がコマンドを処理する間、入力欄は数ミリ秒だけ読み取り専用になります。そのため、その間に押したキーは失われます。dsh の `/` メニューがまだ開いている場合、`Enter` は強調表示された行を選び、送信はしません。
- **入力履歴** は dsh 0.2.3 以降では既定でオフです。そこでは dsh 自身が `↑` / `↓` で以前のメッセージを呼び出します。使うには **設定 → Composer Plus** でオンにしてください。オンにすると、dsh 自身の機能の代わりに Composer Plus がこれらのキーを処理します。
- **質問カードをウィンドウに合わせる**は dsh の質問カードだけを変更し、計画レビューのカードは変更しません。カードは dsh のマークアップ（`data-question-key`、`data-question-scroll`）で見つけます。dsh の更新でこのマークアップが変わると、カードは dsh が描くとおりに表示されます。カードの高さはチャットではなくウィンドウに従います。狭いサイドパネル内のチャットでは、高いカードがチャットの上にはみ出すことがあります。
- **チャットのヘッダーをウィンドウに合わせる**は、dsh が生成したクラス名（`_titleRow`、`_titleCluster`、`_crumbs`、`_headerActions`、`_headerUtilities`）でチャットのヘッダーを見つけます。dsh にはヘッダーのレイアウト用のフックがないためです。dsh の更新でこれらの名前が変わると、ヘッダーは dsh の表示のままになります。とても狭いチャット列ではヘッダーが 2〜3 行になり、メッセージの上の領域が低くなります。
- **チャットのヘッダーに実行中のサブエージェントを表示**は dsh 自身の数の文字と一覧の順序（実行中のサブエージェントが先）だけを変えます。サブエージェントのチャットでは、チャットのタイトルの横の一覧は dsh の順序のままです。チャットの直接のサブエージェント（dsh と同じ数）を数え、サブエージェントのサブエージェントは数えません。dsh は開いた一覧をプラグイン用の場所なしで描画するため、合計の行は dsh の一覧の構造（`role="tree"`）の上に入ります。dsh の更新でこの構造が変わると、一覧に合計の行は出ず、ヘッダーは引き続き実行中の数を示します。
- **モバイル接続** は macOS でのみ動作します（`en0`、`openssl`、`swift`、`dns-sd` を使います）。固定のポート 19390 と 19391 を使うため、各 Mac でこれを実行できる dsh は、一度に 1 つだけです（スマートフォンの Mac の一覧では、各 Mac が 1 項目になります）。`apns.json` に APNs キーがあると（`tether/README.md` を参照）、Mac は Apple のプッシュサービスで通知を送るため、Tether を閉じていても通知が届きます。Mac はスリープせず、dsh が開いている必要があります。キーがない場合、スマートフォンが通知を受け取るのは、Tether が開いているとき、またはバックグラウンドに移った直後だけです。Tether で「Settings → Notifications → Send notifications」をオンにするまで、Tether は通知を送りません。Tether は、この設定と時間帯をペアリング済みの Mac ごとに別々に保存します。この設定はどの Mac でも初期状態でオフで、オンにしたときに iOS が許可を求めます。iOS アプリは、まだ App Store にありません。Xcode で `tether/ios` からビルドしてください。「Tailscale only」でも、Mac に Wi-Fi または Ethernet のアドレスが必要です（ゲートウェイは、そのアドレスがある場合だけ起動します）。アクセスログは Mac ごとに保存され、最新 200 件の試行だけを残します。1 分以内に繰り返された試行は、新しい行を作らず、同じ行の回数を 1 つ増やします。各通知には Mac とチャットのプロジェクト（`Studio Mac · recipe-box`）、チャットのタイトル、本文が表示されます。Turn finished にはエージェントの最後の返信が表示されます。APNs キーがある場合、この本文は Apple のプッシュサービスを通ります。Tether のアプリのロックは、iPhone のロック画面に表示される通知のプレビューを隠しません。iOS の設定でオフにしてください。Tether の緑の点は Mac に従います。dsh で開いたチャットは、スマートフォンでも点が消えます。Tether で開いたチャットは、dsh の点も消えます（dsh のウィンドウが開いていれば約 3 秒以内）。そのため、スマートフォンと dsh の数は同じになります。このために、dsh のウィンドウは **すべて既読にする** と同じ dsh の部分（公開 API ではありません）を使って、dsh の未読リストを変更します。アーカイブしたチャットには、dsh と同じくスマートフォンでも点が付きません。この未読リストがない Composer Plus（古いバージョン）の Mac では、Tether に緑の点は表示されません。
- **リモートコンピュータ** を使うには、両方の Mac に Tailscale が必要です。また、開く対象の Mac に、この機能をオンにした Composer Plus が必要です。その Mac はスリープしておらず、dsh が動作している必要があります。選択メニューは、左サイドバーを開いているときだけ表示されます（アイコンだけの表示では表示されません）。もう一方の Mac のページに自身の選択メニューがない場合（そちらの Composer Plus が 1.23.0 より古い場合）、この Mac の選択メニューが同じ場所でそのページの上に表示されます。そちらが 1.23.0 以降の場合、その Mac のページには、そちらの Composer Plus のバージョンの選択メニューが表示されます（古いバージョンでは、2 つの部分ではなく 1 つのボタンが表示されます）。開いた各コンピュータのページは、この機能をオフにするか dsh を再起動するまでメモリに残ります。コンピュータが応答しなかった場合（スリープ中、または Tailscale がオフ）、そのページは残りません。もう一度選ぶと読み込み直します。デスクトップアプリでは、もう一方の Mac のページは埋め込みページです。dsh 自身のキーボードショートカット（たとえば新しいチャット）はその中では動作せず、ファイルのダウンロード、マイク、通知もそこでは動作しません。そこでの**コピー**ボタンはページのコピーコマンドでテキストをコピーします。デスクトップアプリがそのページにクリップボードの権限を与えないためです。画像のコピー、ボタンでの貼り付け、テキストの準備に 5 秒より長くかかるコピー（たとえばとても長いチャットの**セッションを Markdown としてコピー**）はそこでは動作しません。そのページの dsh の **ブラウザ** タブは dsh の Web 版（埋め込みフレーム）を使います。多くのサイト（たとえば GitHub や Google）はフレーム内での表示を拒否し、タブはエラーを出さずに空のままになります。そこで開いた `localhost` のアドレスは、もう一方の Mac ではなくこの Mac で開きます。**システムのブラウザで開く** を使うか、**この Mac** をクリックしてそこで **ブラウザ** タブを開いてください。macOS では、そのページはウィンドウ全体に表示され、この Mac のページと同じように自分のタイトルバーの行を描きます。ウィンドウを動かすには、信号ボタンの横の領域をドラッグしてください。ポート 19392 を使います（ほかのコンピュータを受け入れられる dsh は、各 Mac で 1 つだけです）。ほかの Mac のページの選択メニューは、この Mac のコンピュータの間でしか切り替えられません。そのため、もう一方の Mac を経由して 3 台目の Mac は開けません。2 つの部分で数えるのは、ペアリング済みで接続できるコンピュータだけです（再ペアリングが必要なコンピュータは数えません）。そのようなコンピュータが 1 台だけの場合、**コンピュータを追加…** は右クリック（タッチスクリーンでは長押し）で開くメニューか、**設定 → Composer Plus → リモートコンピュータ** にあります。もう一方の Mac のページが 15 秒以内に何も表示しない場合（読み込まれない、空のまま、またはそちらの dsh が閉じている、起動中、別のバージョン）、**この Mac に戻る** と **再試行** のあるメッセージがページを覆います。デスクトップアプリでは、15 秒より長くかかるページには先にメッセージが表示され、ページに何かが表示されるとメッセージは消えます。dsh web では、この Mac はもう一方の Mac のページを読み取れません。そのため、読み込まれても空のままのページにはメッセージが表示されません。デスクトップアプリでは、もう一方の Mac のページが自身の選択メニューを表示していない間（たとえば、そのサイドバーがアイコンだけの表示の場合）、この Mac の選択メニューもそのページの上に表示されます。
- セッションリンクは、チャットの中で機能します。クリックしても、そのチャットは開きません。**メッセージリンクをコピー** で作ったリンクでメッセージを開けるのは、dsh 0.2.1 以降で、チャットの中のメッセージから開いた場合だけです（dsh 0.2.0 にはユーザーテキストのルールがないため、リンクはコピーされますが、プレーンテキストとして表示されます）。ロールバックで取り除かれたメッセージや、圧縮によって dsh が読み込む履歴から削除されたメッセージは表示できません。その場合、リンクがそのことを表示します。🔗 ボタンは、dsh のメッセージ行に取り付けています。dsh のアップデートでそのマークアップが変わった場合、ボタンは表示されません。
- **すべて既読にする** は、公開 API ではない dsh の一部（dsh のセッション状態の `completionUnread` 一覧）を通じて、dsh 自身の未読の点を変更します。dsh のアップデートでこの名前が変わった場合、この項目は表示されません。この項目は dsh のプロジェクトの「…」メニューに入りますが、このメニューにはプラグイン用のスロットがありません。dsh がこのメニューを変更した場合も、この項目は表示されません。
- **キュー内のメッセージをその場で編集** は、その間に送信が始まったメッセージを変更せず、その間に変更されたメッセージ（たとえば iPhone の Tether で変更したもの）も上書きせず、そのことを通知で知らせます。新しい画像には画像を受け付けるモデルが必要で（dsh 標準の画像の制限も適用されます）、新しいファイルはアップロードが終わるまで保存できません。編集できるのは自分のキュー内のメッセージだけで、キュー内の目標のラウンドや質問への回答は編集できません。プラグインの更新後すぐに使えるのはテキストだけの編集で、画像やファイルを含むメッセージを保存する前には dsh を再起動してください（ホスト側は起動時に読み込まれます）。
- **やり直す** は、ロールバックしたチャットを変更しません。ロールバックの直前から新しいチャットを開始します（dsh 標準のフォークで、モデルのコンテキストも同じです）。そのため、新しいチャットには新しい ID とタイトルが付きます。やり直せるのは、チャットの最新のロールバックだけで、1 回だけです。また、その後に何もない間だけです（新しいメッセージを送ると、やり直しはできなくなります）。ロールバックの後に変更したファイルは保持されます。ただし、上書きするチェックボックスをオンにした場合は上書きします。やり直しには、ロールバックが保持したスナップショットが必要です（同じく最新 50 件の範囲）。このバージョンより前のロールバックや、**チャットのみ** のロールバックでは、メッセージだけが戻ります。
- **ツリー** のブランチマップは、各矢印の行き先を推測しています。git は、ブランチがどのブランチにマージされたかを保存しないためです。マージ済みのブランチは、マージコミットで最初にそのブランチを取り込んだブランチを指します。待機中のブランチは、分岐元のうち最も近いブランチ（メインブランチを優先）を指します。2 つのブランチが同じコミットから分岐した場合、マップが誤ったほうを選ぶことがあります。fast-forward で進んだブランチにはマージコミットがないため、その **マージ済み** ラベルをクリックしても何も開きません。メインブランチは `origin` のデフォルトブランチです。それがない場合は `main` または `master`、それもない場合は開いているブランチです。マップは最新の 20,000 件のコミットを読み取り、ブランチを最大 60 個表示します。履歴がそれより長い場合は、一部の矢印が正しくない可能性があることを表示します。squash や rebase でマージしたブランチ（たとえば GitHub 上で）は **待機中** と表示されます。git はそのコミットとのつながりを保存しないためです。
- **このチャット** が数えるのは、dsh のファイルツール（`write`、`edit`、`str_replace_editor`、`apply_patch`）が書き込んだファイルだけです。コマンド（`bash`）が変更したファイルは、この表示には含まれず、**未コミット** に表示されます。チャットのターンのロールバックのスナップショットがない場合（ターンのロールバックがオフ、dsh-rewind-plugin がインストール済み、またはチャットがプラグインより古い場合）、表示は最後のコミットと比較し、そのことを示します。ターンのロールバックはチャットごとに最新の 50 個のスナップショットを保持します。長いチャットでは、表示は保持されている最も古いものと比較し、どのメッセージからかを示し、それより前の変更は数えません。**空白の変更を非表示** は `git diff -w` です。行の中のスペースだけが変わった行も非表示になります。
- **GitHub issue を作成** には、dsh の PATH にある GitHub CLI（`gh`）と、チャットのフォルダーの GitHub リモートが必要です。実行時間は最大 60 秒です。`gh` がそれより長くかかると、issue は GitHub に作成されていても、そのリンクがリストに表示されないことがあります（もう一度クリックする前に、GitHub を確認してください。リストは完了した実行からしかリンクを読み取らないため、もう一度クリックすると 2 つ目の issue が作成されることがあります）。GitHub リモートが複数あるフォルダーでは、`gh` 自身のデフォルト（`gh repo set-default`）を使います。
- **issue を報告** が issue を作成するのは Composer Plus のリポジトリ（`furkancak1r/dsh-composer-plus`）だけで、あなたのプロジェクトには作成しません（プロジェクトに作成するには、機能のアイデアの **あとで** リストにある **GitHub issue を作成** を使ってください）。下書きには dsh の既定のモデルが必要で、issue の作成にはログイン済みの GitHub CLI（`gh`）が必要です。下書きは常に英語です。モデルが細部を間違えることがあります。**issue を作成** をクリックする前に下書きを読んでください。作成の実行時間は最大 60 秒です。1 時間以内に同じタイトルとテキストでもう一度作成すると、コピーを作らずに前の issue を表示します。**代わりに GitHub で開く** は、リンクを短く保つため、とても長い説明を切り詰めます。
- **このファイルを変更したチャット** は、**このチャット** と同じく、dsh のファイルツール（`write`、`edit`、`str_replace_editor`、`apply_patch`）だけを認識します。コマンド（`bash`）による変更は表示されません。リポジトリの最新 300 件のチャット（作成日時の順）を読み取り、それより多い場合はそのことを表示します。表示するのは最大 100 行です。名前を変更したファイルは、ツールが書き込んだ名前で表示されます。フォルダーがリポジトリの外にあるチャット（同じファイルへの別のパスを通る場合も含みます）は数えません。dsh の起動後に最初に開くときは、リポジトリのすべてのチャットのログを読み取ります（275 件のチャットで約 4 秒）。2 回目以降は、それ以降に変更されたチャットだけを読み取ります。
- **チャット行の Git ブランチ** が表示するのは、最後のターンの開始時または終了時に、チャットのフォルダーがあったブランチです。現在のブランチではありません。ターンの外でブランチを切り替えた場合は、次のターンの後に表示されます。このバージョンより前のチャットには、次のターンまでラベルが表示されません。ラベルは dsh のチャット行のマークアップの中に置かれます（dsh にはそこにスロットがありません）。dsh のアップデートでそのマークアップが変わった場合、ラベルは表示されません。ラベルは「1つのリスト」でのみ表示されます。
- **チャットごとのブランチ** を計画モードで使う場合：dsh は `/plan <メッセージ>` をメッセージではなくコマンドとして送信します。そのため Composer Plus は、dsh の入力欄でコマンドの送信を横取りします（公開 API ではありません）。dsh のアップデートでこれが変わった場合、**新しいブランチ** を選んだ状態の `/plan <メッセージ>` は、開いている新しいチャットで dsh 自体のコマンドとして実行されます。ホストが新しいチャットで計画モードをオンにできない場合、ブランチのフォルダーは残り、メッセージは送信されません。そのため、新しいチャットが既定のモードでファイルを変更することはありません。
- **チャットごとのブランチ**：チャットのブランチフォルダー（`<project>/.worktrees/<name>`）が削除されると（たとえばチャット自身のエージェントが worktree を取り除いてブランチを削除したとき）、チャットの次のステップでチャットはそのフォルダーから移ります。ブランチフォルダーのプロジェクトはサイドバーから消え、チャットは「グループなし」の下に表示され、開いたままです。dsh 0.2.1 以降では、チャットはプロジェクトのメインフォルダーで続き、モデルには新しいフォルダーについての通知が届きます。dsh 0.2.0 では、チャットは削除されたフォルダーのままです。そこでのコマンドは、新しいチャットを始めるまで失敗します。どのチャットも使っていない削除済みブランチのプロジェクトもサイドバーから消えます。Composer Plus は起動時と 30 秒ごとにブランチフォルダーを確認します。サイドバーのフィルターは必要ありません。チャットの移動中は、同じリポジトリの **新しいブランチ** が「もう一度試してください」と答えます。スイッチをオフにすると、dsh 自身のエラー（「working-directory: directory does not exist」）が再び表示されます。
- **ワークスペースのツリー内のブランチ** はクリックなしで git に書き込みます。チャットを移すとき、プロジェクトフォルダーを元のブランチに戻し（`git switch`）、worktree を追加します（`git worktree add`）。ブランチ、worktree、ファイルを削除することはありません。dsh はチャットのフォルダーを変更できないため、移されたチャットはコピー（新しい id を持つ dsh 自身のフォーク）で、元のチャットはアーカイブされます。コピーは止まった作業を続けます。ブランチが現れたときに実行中だったツール呼び出しは拒否で終わり、エージェントは新しいフォルダーで再実行します。元のチャットの目標は移りません。移るのは、フォルダーがリポジトリのメインフォルダーであるチャットだけで、そのターンで作成して切り替えたブランチ（`git switch -c`、`git checkout -b`）の場合だけです。`git branch` だけで作ったブランチ、未コミットの変更があるフォルダー、リンクされた worktree、サブフォルダーでは何も移りません。ツリーに表示されるのは、`<project>/.worktrees/` の直下にありブランチを持つ worktree だけです。デタッチされた worktree や別の場所の worktree は表示されません。コピーが自動で開くのは、元のチャットが開いていたチャットだった場合だけです（プラグインは dsh のサイドバーの行からそれを読み取ります）。それ以外の場合、コピーはブランチのプロジェクトにあります。
- **チャット内を検索** が検索するのは、ページに表示されている内容だけです。対象は読み込まれたメッセージと返信です（古いものは、上にスクロールするか、**以前の履歴を読み込む** をクリックします）。閉じているツールのステップや、ツールの出力の中で折りたたまれているテキストは対象外です。数える一致は最大 2,000 件です（それを超えると「2000+」）。ブラウザーのハイライト API を使います（Chromium 105 以降。デスクトップアプリには搭載されています）。古いブラウザーでは、件数と移動は動作しますが、色は付きません。Mac では `Cmd+F`（Windows と Linux では `Ctrl+F`）でこれが開くのは、画面にチャットがあるときだけです。それ以外の場所では、ブラウザー自体の検索がこれまでどおり動作します。Mac の `Ctrl+F` は、テキスト欄での macOS の動作（カーソルを 1 文字進める）のままです。
- **操作がないときに待機中のチャットを開く** が分かるのは、dsh のウィンドウで見える操作だけです。ほかのアプリでの作業は数えないため、dsh がバックグラウンドにあると、30 秒後に待機中のチャットを開くことがあります。dsh は前面に出ません。キー入力、クリック、マウスの移動をせずに読んでいるだけの状態は、操作なしと見なします。対象は dsh のオレンジ色の点（質問、承認、計画のレビュー）または緑色の点（まだ開いていない完了したターン）が付いたチャットだけです。オレンジ色のチャットを先に開きます。緑色のチャットを開くとその点が消えるため、次の緑色のチャットの 30 秒は、次のキー入力、クリック、マウスの移動、スクロールホイール、タッチの後に始まります。戻ったときも、ほかの緑色の点は残っています。サブエージェントのリクエストは親のチャットに表示されます。待機中のチャットが画面にある間は、ほかのチャットを開きません。回答せずに離れたチャットは、次に 30 秒間操作がないときに再び開くことがあります。30 秒は変更できません。
- **次の待機中のチャット** が数えるチャットは **操作がないときに待機中のチャットを開く** と同じです。dsh のオレンジ色の点（ここで回答できる質問、承認、計画のレビュー）と緑色の点（まだ開いていない完了済みのターン）です。サブエージェントのリクエストは親チャットに表示されます。dsh はチャットが待ち始めた時刻を記録しないため、順番はこのウィンドウがそのチャットを見た時点から数えます。再読み込みの後は、すでに待っていたチャットは dsh の順番のままです。キーは dsh のショートカットです。Linux のブラウザでは、dsh のキーボードショートカットのページで設定するまでキーがありません。また、ブラウザ拡張機能やほかのアプリが先に `Cmd+Shift+E` を使うことがあります。dsh のサイドバーのヘッダーには拡張用の場所がないため、ボタンはヘッダーの構造に入れています。dsh の更新でその構造が変わると、ボタンは表示されませんが、キーは引き続き使えます。幅の狭いサイドバーにはボタンがありません。
- **選択肢ボタン** が読むのは、選択肢のリストで終わる回答だけです。このリストは 1 から始まる 1～9 項目の番号付きリストで、回答の最後の部分にあり、「選択肢」または「次のステップ」という見出しか太字の行のすぐ下にあります（英語の「Options」「Choices」「Next steps」と、アプリのほかの言語の同じ語も対象です）。回答の途中のリスト、コードブロック内のリスト、ほかの見出しの下のリストにはボタンが付きません。Composer Plus はエージェントにこのようなリストを書くよう求めません。ボタンは最新の回答の下にだけ、チャットが待機中で入力欄が空のときに表示されます。また、ロールバックで取り消された回答を Composer Plus が知るまでは表示されません。dsh の質問カードでは、質問が表示されてから最初の 0.8 秒間は 1～9 キーが何もしません。別の操作のつもりで押したキーが、まだ読んでいない選択肢を選ばないようにするためです。dsh の質問カードにはキー用の API がないため、キーは dsh のマークアップからカードのボタンを見つけます。dsh の更新でこのマークアップが変わると、キーは何もしません。
- **承認ボタン** は、モデルがルールに従って文を `onay` ブロックに書いたときだけ動作します。書かれなかった場合は、これまでどおり文をコピーして貼り付けてください。自動レビューは引き続き各ツール呼び出しを確認します。ボタンは入力の手間を省くだけです。ボタンは最新のターンにだけ出て、あなたの最新のメッセージより後の回答だけが対象のため、古い承認文で後のステップを承認することはできません。英語とトルコ語のアルファベット以外の文字を含む文にはボタンが出ません。 コードブロックの非表示は dsh のチャットのマークアップに依存します。それを変える dsh の更新後は、文が再びコードブロックとして表示されます（ボタンは引き続き動作します）。同じ回答で同じ文を含む別言語のコードブロックも非表示または灰色になります。
- **承認ボタン** は既定では、厳密な行 "CANLI DEPLOY <PRODUCT> <SHA> ŞİMDİ" の製品名をどれでも受け付けます。自動レビューが一部の製品しか知らない場合は、プロファイルの `cordis.patch.yml` にあるプラグインの行にそれらを書きます（架空の例：`- { id: composer-plus, config: { deployProducts: [shop, acme-web] } }`。ローカルコピーの行 id は異なることがあります）。その後はこれらの名前だけにボタンが出て、プロンプトの規則と通知もその名前を示します。dsh は起動時に設定を読み、パッチは行の `config` 全体を置き換えます。
- **承認ボタン** は、ブロックのどこかに自動レビューの停止語リストの語（例：dur、bekle、iptal、silme、yok、"geri al"、-masın 形）があるブロックにはボタンを出しません。"Stop butonu" や "silme koruması" のような名前の中の語も同じです。自動レビューは、そのような語を含む手入力の承認を取り消しの可能性として読むためです。"canlı değil"、"deploy ayrı onayla"、"yalnız yerel" といった本番外の語句を除いても deploy、canlı、yayın を含むブロックは、自動レビューのデプロイゲートの保留語（例：bekleyin、"deploy … olmaz"）があってもボタンが出ません。その場合、エージェントはその語を示す通知を受け取り、別の語でブロックを書き直します。これは意味の確認ではなく語のリストです。"durum" や "bekleme" のような語ではボタンが残ります。また、停止語リストにない保留語は、deploy、canlı、yayın を含まないブロックではボタンを残します（そのブロックをクリックすると、待機中のデプロイが保留されることがあります）。
- **アシスタントの囲み** は、モデルがルールに従ったときだけ機能します。ほかのチャット、Tether アプリ、古い Composer Plus の Mac、ほかの Markdown ビューアでは、囲みはマーカーで始まる通常の引用として表示されます（例: `[!PROBLEM]`）。
- 再起動の前に送られた通知をクリックしても、dsh が前面に表示されるだけです。
- アクティブなプロジェクトは、dsh に保存されたプロジェクトの順序を使って移動します。そのため、新しい順序は再起動後も維持されます。どのプロジェクトにも属さないチャット（「グループなし」）は移動できません。dsh は、これらのチャットを常に最後に表示します。
- dsh には、サイドバーの表示オプションのメニューに拡張ポイントがありません。そのため、最近のプロジェクトのオプションは、dsh 標準のメニューに追加しています。dsh のアップデートでこのメニューが変わった場合、オプションは表示されず、すべてのプロジェクトが表示されたままになります。フィルターはプロジェクトの行に対して動作するため、**1つのリスト** は絞り込まれません。**ワークスペースのツリー** では、中のプロジェクトがアクティブな間は親フォルダーも表示されたままになり、過去 2 時間にアクティブでなかったチャットの行も非表示になります。**ワークスペース** では、プロジェクトの行だけを絞り込みます。フィルターは、dsh が保存している表示設定（公開 API ではありません）から、dsh が今どの表示かを読み取ります。dsh の更新でその名前が変わった場合、**ワークスペースのツリー** は **ワークスペース** と同じように絞り込まれます。プロジェクトの状態も同じ設定を読み取ります。**ワークスペースのツリー** では、親フォルダーの行は、中にあるプロジェクトのチャットも数に入れます。dsh がこの設定の名前を変えた場合、各行には自分のチャットだけが表示されます。**状態別** にも、同じ種類の制限があります。dsh には並べ替えのスロットがないため、この項目と行の並び順は、dsh のメニューとリストのマークアップに取り付けています。
- dsh には、プロジェクトの行のメニューも、ワークスペースのヘッダーのスロットもありません。**パスをコピー** は、dsh の行のマークアップからプロジェクトの行を見つけます。**すべてのプロジェクトを折りたたむ** は dsh のヘッダーに入り、プロジェクトの行をクリックするのと同じ方法で、開いている各プロジェクトを閉じます。dsh のアップデートでこのマークアップが変わった場合、右クリックではブラウザーのメニューが表示され、ボタンは表示されません。
- **プロジェクトをピン留め** が変えるのは表示上の順序だけです（CSS `order`）。Tab キー、スクリーンリーダー、ドラッグ＆ドロップは dsh の順序のままです。ピン留めは Host ではなく、このブラウザー（`localStorage`）に保存されます。別のブラウザー、別のデバイス、Tether からは見えません。メニュー項目には dsh 0.2.2 以降（dsh のプロジェクトメニュー）が必要です。**1つのリスト** にはプロジェクトの行がないため、ピン留めは表示されません。dsh にはプロジェクトの行の順序のためのスロットがないため、順序とピンのマークは dsh のサイドバーのマークアップに依存します。dsh のアップデートでこのマークアップが変わった場合、ピン留めしたプロジェクトは dsh の順序のままになります。グループ内のピン留めしたプロジェクトはグループ内でも先頭に残ります。一覧の先頭にはグループ名付きの表示専用の複製もあり（複製のクリックはプロジェクトの行のクリックと同じです。グループが折りたたまれているときはグループを展開します）。
- dsh には、新しいチャットのプロジェクトメニューにも拡張ポイントがありません。そのため、**プロジェクトを検索** ボックスと A–Z 順は、dsh のメニューのマークアップに取り付けています。dsh のアップデートでこのマークアップが変わった場合、メニューは dsh が描くとおりに表示されます（保存済みの順序で、ボックスはありません）。A–Z 順は表示だけのもので、dsh に保存されたプロジェクトの順序は変わりません。
- dsh には **新しいセッション** を開く場所を選ぶ拡張ポイントもありません。**新しいセッションの既定のワークスペース** は、公開 API ではない dsh のメソッド（dsh のワークスペースサービスの `startSession`）をラップします。dsh の更新でこの名前が変わると、**新しいセッション** は dsh が選ぶ場所（開いているプロジェクトまたは最新のプロジェクト）で開きます。プロジェクトを指定しない呼び出しはすべて既定を使います：サイドバーのボタン、そのショートカット、ロゴ、そして **自動化タスク** ページの **新規** も同じです。dsh は起動時に引き続き最後のチャットを開きます。汎用フォルダーは初回使用時に作成され、プロジェクトに追加されます。Windows や Linux で Documents フォルダーを移動している場合、dsh 自身のフォルダーと異なることがあります。
- dsh には、入力欄のヒントのための拡張ポイントもありません。そのため、**次のメッセージの予測** のテキストは、dsh 標準のプレースホルダー（`[data-composer-placeholder]`）の上に重ねて表示します。dsh のアップデートでこのマークアップが変わった場合、予測は表示されません。オンの間は、ターンが終わるたびに短いモデル呼び出しが 1 回行われます。
- **入力中に補完** は、dsh 標準の入力欄のヒント（dsh がスラッシュコマンドの引数のヒントに使う `--dsh-composer-hint` スタイル）を通じてテキストを表示します。スラッシュコマンド、ファイルやシンボルのチップを含むメッセージ、カーソルがメッセージの末尾にないときは動作しません。dsh のアップデートでこのスタイルが変わった場合、補完は表示されません。入力が止まるたびに、モデル呼び出しが 1 回行われます。
- **プロンプトを改善** が見るのは、短いプロジェクトの概要、変更されたパス、名前があなたの言葉と一致するパスだけで、コードそのものは見ません。そのため、正しいファイルを見落とすことがあり、渡されたパスしか挙げません。送信する前に新しいテキストを読んでください。`/goal <目標>` 以外のスラッシュコマンド、`/goal` の制御語（`clear`、`pause`、`resume`）、ファイルやシンボルのチップを含むメッセージには使えません（新しいテキストはプレーンテキストなので、チップが失われるためです）。`/goal` の目標では、下書きとコンテキストだけから条件を書きます。厳しすぎる条件は目標のラウンドを余分に使うことがあるため、送信する前に読んでください。メッセージは最大 8,000 文字です。画像は添付されたままで、変わるのはテキストだけです。クリックするたびに、モデル呼び出しが 1 回行われます。性能の高いモデルでは 1 分ほどかかることがあります（`Esc` でキャンセルします）。下書きに引用がある場合（dsh 0.2.2 以降ではチップ）、**改善を元に戻す** は引用を通常の `> ` 行として戻します。`Cmd/Ctrl+Z` ではチップが戻ります。
- **目標チェック** がチェックするのは、自動の目標ラウンドでエージェントが行った完了だけです。チャットであなたが頼んだ完了、`/goal`、目標バーはチェックされません。エージェントは、テストやテストコマンドのファイルを自分で変更できます。検証用のモデルはチャットを読むのでそれに気づけますが、どちらの方向にも誤ることがあります（誤った「未完了」はラウンドを 1 回余分に使い、誤った「完了」は目標を閉じます）。検証用のモデルが見るのはチャットと `git status` で、コードそのものは見ません。テストの実行結果を再利用するのは、ファイルを変更できるエージェントの最新のステップが、同じフォルダーで完全に同じコマンドを実行して成功した、エージェント自身の `bash` 実行だった場合だけです。パイプ（`| tail`）や `&&` を含むコマンドは再利用しません。予算はターンの終わりに計測されるため、1 回のターンで予算を超えることがあります。トークンの予算には、そのチャットのサブエージェントのチャットの呼び出しも数えます（各ターンの終わりに、保存されたログから読み取ります。そのため、サブエージェントが多いチャットはチェックに少し長くかかります）。証拠の表は、検証用のモデル自身がチャットを読んだ結果です。検証済みとされた部分でも、重要なときは自分で確認してください。チェックの実行中、`update_goal` は待機します（テストは最大 15 分、検証は最大 3 分）。フォークしたチャットには新しいチャット ID が付くため、親チャット独自のテストコマンドと制限なしで始まります。検証まで進んだ完了 1 回ごとに、モデル呼び出しが 1 回行われます。
- **保護されたファイル** はガードレールであり、サンドボックスではありません。対象は dsh 自身のファイルツール（`read`、`read_image`、ファイルへの `grep`、`write`、`edit`、`str_replace_editor`、`apply_patch`）です。シェルコマンド（`cat .env`）、エージェントが書いたスクリプト、サブエージェントのシェル、MCP ツール、`glob` の一覧、フォルダー全体への `grep` からは、保護されたファイルに届くことがあります。本当の制限が必要なときは、dsh のサンドボックスモードを使うか、シークレットをプロジェクトのフォルダーの外に置いてください。パターンは `*`、`**`、`?` を理解しますが、`{a,b}` や `[ab]` は理解しません。また、大文字と小文字は区別しません。`.env*` の環境テンプレートの例外は、完全に小文字の名前（`.env.example`、`.env.<name>.example`）だけに適用されます。エージェントはこれらのファイルを読むため、実際の値を入れないでください。
- **ブロックされたコマンド** はガードレールであり、サンドボックスではありません。読むのは、dsh の `bash` と `pwsh` ツールのコマンドテキストだけです。コマンドを指す変数やエイリアス（`CMD=npm; $CMD publish`）、シェル関数、エージェントが書いたスクリプトファイル、ほかのプログラム（`python -c`、`node -e`、`make`）、MCP ツール、あなた自身のターミナルからは、そのコマンドを実行できます。ルールは、意図より多くのコマンドに一致することがあります。コマンドのどの単語もコマンド名になり得ます（`echo npm publish` は `npm publish` に一致します）。また、ルールの単語の間にほかの単語があっても一致します（`git push --force` は `git push origin main --force` にも一致します）。一致する範囲が広すぎるときは、ルールを長くしてください。**先に確認** のルールには、確認できるチャットが必要です。承認ポリシーが never のチャット（例：委任されたサブエージェント）では dsh はカードを表示できないため、呼び出しは理由とともに拒否されます。承認カードには理由が英語で表示されます。**このチャットで許可** では **先に確認** のカードに応答できません。
- **新しいチャットで続ける** は、チャット（メッセージ、ツール呼び出し、各ツール結果の末尾。最大で約 60,000 文字、最新の部分）をチャット自身のモデルに送ります。引き継ぎメモには、決定やファイルが抜けることがあります。開始する前に読んでください。新しいチャットが知っているのは、メモとリンクしたチャットだけです（dsh は元のチャットを読み取り専用のコンテキストとして添付します）。モデルのコンテキストは小さい状態から始まり、元のチャットはそのまま残ります。1 つのチャットで同時に実行できるメモの作成または開始は 1 つだけです。
- **コンテキストの内訳** は、dsh 自身のルール（1 トークンあたり約 4 文字）で推定値を表示します。これは dsh のコンテキストリングと同じルールで、モデル自身の数え方とは異なることがあります。ツールの定義は、最新のリクエストのものです。コンテキストはチャットのログにあるとおりに表示します。実行中のターンは、次のステップの後に表示されます。
- **計画済みステップ** でトークンが減るのは、モデルが実際に計画したときだけです。オンの間は、モデルが計画しないチャットでも、各リクエストに `plan_next_steps` ツールと短い指示（約 500 トークン）が含まれます。条件が証明するのは書かれた内容だけです（例：ビルドの終了コードが 0 だった）。作業が正しいことは証明しません。`ok` は dsh 自身の結果マーク（`[exit code: N]`、タイムアウト、サンドボックスの拒否）を読みます。0 以外の終了コードを返さずに失敗したコマンドは成功とみなされます。ステップは 1 つずつ実行され、同時に実行可能な 2 つのステップはモデルに戻されます。ステップのメッセージはチャットのモデルのアシスタントメッセージとして保存されます（dsh にはプラグインが書いたメッセージを示す印がありません）。そのため、その文面に Composer Plus が実行したことが書かれています。AIProxy を使うチャットにはこのツールが渡されません。0.2.2 より前の dsh ではモデルにツールが見えたままですが、その呼び出しは拒否され、ステップは実行されません。Tether にはありません。
- **アドバイザーモデル** は、エージェントが呼び出すたびに、このチャットを別のモデルに送ります。チャットは dsh から出てそのプロバイダーに渡り、使用のたびにそのモデルの入力トークンと出力トークンの費用がかかります。dsh 自身の使用量メーターはこれらのトークンを数えません（Composer Plus はメーターに加えられません）。**助言** の行に表示されます。Composer Plus はプロバイダーにプロンプトのキャッシュを求めないため、使用のたびに全文の分を支払います。アドバイザーが読むのはテキストで、モデルへのリクエストではありません。見えるのは、システムプロンプトの先頭（6,000 文字）、ツール名、チャット（最大 100,000 文字、新しい部分。長いツール結果は先頭が省かれます）で、画像、ファイル添付、推論は見えません。キーやパスワードに見える行は除かれますが、別の形の秘密情報はアドバイザーに送られる場合があります。いつ呼び出すかはモデルが決めます。Composer Plus が自分から呼び出すことはありません。アドバイザーのモデルがチャットのモデルより強いかどうかは確認しません。選ぶのはあなたです。使用回数の上限は、チャットが受け取った助言を数えます。失敗した呼び出しは数えません。1 つのチャットでオフにすると、そのチャットのサブエージェントもオフになります。
- **トルコ語スキルパック** はサードパーティのスキルを入れます。ルールは Composer Plus ではなく作者の GitHub リポジトリから来ており、新しい版は私たちが確認しないまま、次の日次確認から使われます。確認でわかるのは、ファイルがそのコミットで GitHub が示すファイルと同じことだけで、ルールがよいことではありません。スキルを読み込むタイミングはモデルが決めます（名前で呼び出すこともできます）。ルールはトルコ語の文章にだけ当てはまります。ホスト側は、ブラウザーが最後に伝えた言語を使います。2 つのブラウザーが別の言語を使うと、新しいほうが優先されます。GitHub はログインなしで 1 時間に 60 回まで API を受け付けます。確認が拒否されたときはインストール済みのコピーを残し、理由を設定に表示します。
- **コードベースを整理** には、スキルの固定コピー（caldoai/skills、コミット f3cf477）が入っています。元のスキルの変更は、新しい Composer Plus のバージョンでのみ届きます。このスキルは多くのファイルを変更しうる長い目標を実行し、そのサブエージェントと確認は多くのトークンを使います。テストのない部分では、気づかないうちに動作を変えることがあります。専用のブランチで開始し、マージ前に差分を読んでください。プロジェクト、カスタムのスキルフォルダー、または `~/.dsh/skills` に同じ名前のスキルがあると、そちらに置き換わります。スイッチがオフの間、`/untangle-codebase` は普通のテキストとしてモデルに送られます。
- **タスクボード** は、このウィンドウで dsh が一覧に表示するチャットを表示します。プロジェクトの外にあるチャットは **すべてのプロジェクト** にだけ表示され、チャットごとのブランチのフォルダー（`<project>/.worktrees/<name>`）はそのプロジェクトとして扱われます。カードの列はチャットのライブの状態なので、カードはドラッグできません。チャットはターンが終わると **完了** に移り（エラーや停止の後も同じです）、再び実行されると **作業中** に戻ります。緑の点は dsh 自身の完了の点で、dsh はこのウィンドウでだけこれを保持します。再読み込みの後、終わったチャットは緑の点なしで表示されます。**完了** には最新の 50 件のチャットが表示されます（**古いタスクを N 件表示** で残りを表示します）。**プロジェクトを検索** はプロジェクトを名前だけで探し、フォルダーのパスでは探しません。**過去 2 時間以内にアクティブ** は、プロジェクトのチャットがすべて 2 時間より古く、アイドル状態で既読のとき、そのプロジェクトを隠します。選んだプロジェクトは、ボードに表示されたままです。**新しいタスク** が覚えているのは、このウィンドウで最も新しい新規チャットだけです。最初のメッセージの前に別のチャットを開くと、そのチャットはあなたが書き込むまで **作業中** の一番上に **新しいタスク** として残りますが、自動でボードに戻るのは最も新しいチャットだけです。再読み込みの後、メッセージのない新しいチャットはボードに表示されません（dsh はそれを空の新しいセッションとして保持します）。タグは、タスクごとに、その最初のメッセージから 1 回のモデル呼び出しで作られます。タグが正しくないこともあり、ボードで開始しなかったチャットにはタグがありません。タイトルは dsh 自身のチャットのタイトルです（dsh のタイトルサービスが、チャットのモデルで作ります）。タイトルができるまで、カードには最初のメッセージの最初の行が表示されます。**×** と **すべてクリア** は、カードをボードから外すだけです。チャットは削除されません。**元に戻す** は、このウィンドウで 8 秒間だけ表示されます。その後は、**外したカード (N)** → **ボードに戻す** でカードを戻せます。再び実行されたチャットは、自動で戻ります。**すべてクリア** は、先に確認してから、表示しているプロジェクトの既読の終わったカードを外します（**すべてのプロジェクト** のときは、すべてのプロジェクトのカードです）。**古いタスクを N 件表示** の後ろにあるカードも外します。未読（緑）のカードは残ります。dsh は緑の点をこのウィンドウでだけ保持するので、再読み込みの後は、すべてクリアが、回答をまだ読んでいないカードを外すことがあります。この一覧はこの Mac に保存され、すべてのウィンドウと Tether で使われます。一覧が 5,000 件のチャットになると、最も古いチャットがボードに戻ります。**回答** が答えるのは、チャットの最新のリクエストだけです。そのリクエストに別の場所（別のウィンドウ、Tether、自動レビュー）で回答済みのとき、またはチャットが新しいことを尋ねているときは、パネルにそのことが表示され、何も送信しません。以前のバージョンには、コメントとエージェントのツールがあるタスク一覧がありました。これらはなくなり、古い `board.json` は表示されません。考え方と見た目は emanuele-em の [Kanzo](https://github.com/emanuele-em/kanzo)（AGPL-3.0）から来ています。Composer Plus はそのコードを使っていません。 `Cmd+Shift+K` は dsh のショートカットです。Linux のブラウザーでは既定のキーがありません（dsh のキーボードショートカットのページで設定してください）。また、ブラウザー拡張機能や別のアプリが先にこのキーを使う場合があります。カードが **完了** から外れるのは、dsh 自身の緑の点が消えたとき（チャットを開いたとき）です。ボードの裏で開いているチャットとして終わったチャットは、そのチャットが上にパネルのない状態で表示されたときに外れます。この既読の状態は dsh 自身の点と同じく、この dsh のウィンドウの中だけにあります。再読み込みの後や別のウィンドウでは、終わったチャットはすべて既読になり、**最近完了** に入ります。
- **アシスタント** のチャットは、この Mac のすべてのウィンドウで 1 つです。workspace-write 権限モードで動作します。ファイルを書き込むのは `~/Assistant` の中だけで、その外で実行するコマンドは先に確認を求めます。チャットを承認なしのモード（フルアクセス）に切り替えると、dsh は各承認を拒否するため、アシスタントはチャットへの送信、開始、停止、アーカイブができなくなります。承認カードが守るのは、この 6 つのツールだけです。そのモードのほかのチャットと同じく、アシスタントのシェルコマンドは、それでもネットワークにアクセスできます。dsh 0.2.0 と 0.2.1 では、dsh のスケジュールのツールはアシスタントのチャット自身のリマインダーだけを見て、ほかのチャットの自動化は見ません。dsh 0.2.2 からは、すべてのスケジュールされたタスクを一覧表示して変更します。chats_list は、アーカイブ済み、空、サブエージェントのチャットと、アシスタントのチャット自身を含みません。「あなたを待っている」は、実行中のチャットに未処理の承認、質問、計画のレビューがあることを意味します。chat_read が返すのは、ユーザーのメッセージとエージェントの返信（ツールの出力は含みません）で、最大 50 件のメッセージ、約 24,000 文字です。chat_archive は、まだ実行中のチャットや、有効なリマインダーがあるチャットを拒否します。モデルは、読んだテキストにだまされることがあります。承認カードが最後のチェックなので、**1回だけ許可** をクリックする前に内容を読んでください。dsh の Auto 権限モードでは、カードではなく自動レビューが最後のチェックです。判断するのはあなたではなく、レビュー用のモデルです。並行する話題には、dsh のサブエージェントのツールを使います。このツールがないプロファイルや権限モードでは、従来の動作のままです（一度に 1 つの話題だけで、次のメッセージはキューで待つか、実行中のターンに割り込みます）。何を長い作業とみなすかはモデルが決めるため、短い質問でも 1 ターンかかることがあります。各話題のサブエージェントは、それぞれ独自にトークンを使います。dsh を再起動すると、実行中の話題は停止します（その結果は届きません）。結果はアシスタントのチャットの新しいターンとして届くため、ターンの途中で入力している間は待機します。chat_send が質問カードで待っているチャットに届くと、同じテキストがそのカードのすべての質問の回答になります（選択肢のある質問も同じで、テキストは自由回答になり、選択肢は選ばれません）。カードはすべての画面で閉じ、承認カードとプランレビューのカードは引き続きあなたを待ちます。すでに時間切れになった時間制限付きの質問と、**アシスタント** がオフのときに開いたカードには回答しません。メッセージはこれまでどおりキューで待ちます。 実行中のチャットへの chat_send は、そのターンの次のステップに入ります。そのため、チャットがメッセージを見るのは現在のステップ（長いコマンドや待っているサブエージェント）が終わった後です。main へのマージや push に触れるメッセージや新しいチャット（決まった英語とトルコ語の語句。例: merge-main、merge … into/to/onto main、push … origin main、main'e birleştir）は、review-guard スキルがインストールされているとき merge_main の設定が必要です。"none" はマージを禁じる 1 行を、"after_review" は review-guard の手順を追加します。チェックは意図を読まないため、"do not merge into main" や "already merged into main" にも設定が必要です。ほかの言い方（"merge into master"、"merge in main"）はチェックされません。main の近くの語がマージの依頼かもしれないときは、チェックは merge_main を求めます（例: "Push the changes, then update main"）。 チェックするのはそのメッセージの本文だけで、同じチャットへの以前のメッセージは見ません。 例外: タスクでレビュー後のマージを求めたチャットへの、merge_main が "none" の chat_send は拒否されます。ただし本文に "The user withdrew the merge into main." または "The merge into main is already done." の行があれば拒否されません。 サブエージェントのモデル: dsh はサブエージェントのモデル設定（`subagent-model-selection-settings`）のモデルを新しいチャットにだけ渡します。アシスタントのチャットは常に同じチャットなので、Composer Plus は dsh の起動後にそのチャットが最初に動くときに、これらのモデルを 1 回だけ書き込みます。許可するモデルを後で変えても、アシスタントのチャットには届きません（dsh はチャットの最初のリストを使います）。ほかの古いチャットは、これまでどおり自分のモデルだけを選べます。アシスタントのタスクチャットと Damon による承認の中継の防護は、テキストの確認です。ほかのツールが実行するスクリプト（npx や make など）は見つからず、`$( … )` の中の cd はコマンドの残りにも効きます。どの停止語も、別の話題のものでも中継を拒否し、もう一方のチャットの自動レビューが最後の確認のままです。
- **アシスタント** に Obsidian は必要ありません。Obsidian がなくても、アシスタントのチャットはメモを通常のプロジェクトメモリーのフォルダーに保存します。Obsidian は任意で、Composer Plus は Obsidian をインストールしません。チェックは、アプリを通常のフォルダー（macOS は /Applications と ~/Applications、Windows は %LOCALAPPDATA%\Programs と %ProgramFiles%、Linux は /usr/bin、/opt、Snap、Flatpak）で探すか、Obsidian の設定ファイルを探し、そのファイル（obsidian.json）の保管庫の一覧を読みます。**設定する** をクリックするまで、メモはそこに残ります。**設定する** は次回の dsh の起動からメモリーのフォルダーをアシスタントのフォルダーに移します。Obsidian がなくても同じです。**非表示** は、このデバイスでだけ設定カードを閉じます。**設定する** は既存の AGENTS.md を決して変更しません。新しいメモリーのフォルダーは次回の dsh の起動から有効で、そのサブフォルダーには UI の言語の名前が付きます。
- **以前のメモリーをインポート** が読むのは、dsh のプロジェクトのフォルダーにある各エージェントの文書化されたメモリーファイルと、あなた自身の ~/.dsh/AGENTS.md、~/.claude/CLAUDE.md（Claude Code の自動メモリーを含む）、~/.codex/AGENTS.md、~/.gemini/GEMINI.md だけです。.env、キー、認証情報のファイルは決して読まず、パスワード、トークン、キー、接続文字列に見える行はモデルがテキストを見る前に取り除きますが、別の形の秘密情報はモデルに届くことがあります。以前のインポートで読み、その後変更されていないファイルは、もう一度読みません。ブランチの worktree フォルダー（.worktrees）は、独立したプロジェクトとしては読みません。何を長く有効な事実とみなすかはモデルが決めます。
- **以前のメモリーをインポート** カードの **開始** または **非表示** は、Mac ごとに保存されます。**リモートコンピュータ** がこのウィンドウに別の Mac を表示すると、その Mac で一度 **開始** か **非表示** をクリックするまで、その Mac 自身のカードが表示されます。その Mac にもこのバージョンの Composer Plus が必要です。古いバージョンは選択をページの中にだけ保存するため、dsh を起動するたびにカードがまた表示されます。
- **アシスタントをチャットと分ける** と **アシスタントはメッセージのみ** は、dsh 自身の行をスタイルルールで非表示にします。行は、dsh のサイドバーとチャットのマークアップ（`data-row-key`、`data-chat-flow-kind`）で見つけます。dsh のアップデートでこのマークアップが変わると、アシスタントのチャットが一覧にまた表示されるか、作業ステップがまた表示されます。行は削除されず、非表示になるだけです。サイドバーでの dsh のキーボード操作は、非表示の行にも届くことがあります。**常に手が空いたアシスタント** は、アシスタントのチャットのツール呼び出しのうち、短いツールではないものをすべて拒否します。するとモデルはそのステップをサブエージェントに任せますが、先に拒否された呼び出しを試すことがあり、そのぶんモデルのステップを 1 回使います。承認カードがあなたを待っている間は、アシスタントのチャットはまだ使用中とみなされます。最新のリクエストにサブエージェントのツールがないとき（そのツールがない権限モードまたはプロファイル）、このルールは何もしません。**常に手が空いたアシスタント** がオンのとき、作業中に送ったメッセージは次のステップで現在のターンに入るため、入力欄の下のキューには一瞬しか表示されません。質問カードが待っているときは、同じテキストがそのカードのすべての質問への回答になります。サブエージェントの「完了」通知が 2 つ目のターンを始めないのは dsh 0.2.2 以降だけです（それより古い dsh は、サブエージェントが結果をすでに送ったことを示しません）。**アシスタントからチャットのお知らせ** は、お知らせのまとまりごとにアシスタントのチャットのモデルのターンを開始するため、トークンを使います。**モバイル接続（iPhone）** がオンのときは、完了した 1 つのチャットについて、電話に通知が 2 つ届くことがあります（チャット自身の通知とアシスタントの通知）。待っているお知らせは、dsh を再起動すると失われます。見るのは、この Mac 上のチャットだけです。
- **アシスタント** は Damon の行を左サイドバーに残します。dsh 0.2.2 以降は、サイドバーの各行（プラグインを除く）の右端に固定解除ボタンを表示しますが、このプラグインは Damon の行だけで、スタイルルールを使ってそのボタンを隠します。ルールは dsh が生成するクラス名（`_panelEntry`、`_panelUnpin`）でボタンを見つけます。dsh の更新でこれらの名前が変わると、ボタンはまた表示されます。
- **アシスタントのステータスパネル**のカードの束は、デフォルトでは dsh のチャット本文の中、チャットの右側に表示され、dsh のチャットのマークアップ（`data-conversation-content`。右側ではパネルはそこでの幅 300 px の列で、チャットの上ではそこでの最初の flex 要素です）で位置を見つけます。dsh の更新でこの目印が変わると、カードの束は表示されません（リストとエージェントのツールは引き続き動作します）。アシスタントのチャットの承認ボタンは、回答の下に再び表示されます。ヘッダーの「…」メニューにある位置の行で、カードの束をチャットの上に移し、また戻せます（**チャットの上に表示**、**チャットの右に表示**）。選択はこのブラウザーに保存されます。チャットの上では、カードの束はウィンドウの高さの最大 40% を使います。右側では、チャット本文の高さから 180 px を引いた高さまで使います。どちらの位置でも内側でスクロールします。幅が 1000 px より狭いウィンドウでは、カードの束は常にチャットの上に表示され、メニューに位置の行はありません。パネル名をクリックすると折りたためます。パネルはアシスタントが作業している間は 5 秒ごと、各ターンの終わり、クリックの後にリストを読み直すため、アシスタントが追加した項目は少し遅れて表示されます。dsh の UI 言語が英語でないとき、各サブエージェントタスクの結果行はその言語で表示されます。dsh の既定モデルが新しい行をそれぞれ 1 回だけ翻訳し（1 回の読み込みの新しい行に 1 回の呼び出し、ツールなし）、dsh の実行中は同じ行を再送しません。翻訳が届くまで、また呼び出しが失敗したときは、そのタスクに結果行は表示されません。サブエージェントは引き続き英語で読み書きします。「あとで」はアクティブな項目をリストの最後に移し、このページだけで有効です。**提案を取得**（**メモ**タブの**決定**ボタンの下）は、最新のカードだけを専用ウィンドウ（届くと自動で開きます）とディスクに保持します。dsh を再起動してもカードは残ります。カードがあるとき、または依頼の実行中は、行をクリックしてもウィンドウを開くだけです。ウィンドウの**新しい提案を取得**（カードがないときは**提案を取得**）でもう一度依頼でき、× で削除した（またはすでに表示された）カードが再び出ることはありません。パネルは Damon のメモ用サブエージェントの実行中は待ち続け、ウィンドウの**停止**でそれを止められます。Damon がそのサブエージェントに別の名前を付けた場合は動き続けますが、その提案は届きません。依頼から、またはサブエージェントが最後に動いてから 15 分たつと、パネルは待つのをやめ、提案が届かなかったと表示します。dsh を再起動すると実行中の依頼は終わりますが、カードは残ります。 Gizli という名前のフォルダーを読まないというルールはモデルへの指示であり、ガードではありません。**保護されたファイル**でも厳格なルールにはなりません。確認するのは dsh 自身のファイルツールのパスだけで、シェルコマンド、`glob` の一覧、フォルダー全体への `grep` は対象外です（上の制限を参照）。
- **キャンバスを開く** はデスクトップでのみ動作します（Tether にキャンバスはありません）。dsh のチャット本文を、そのマークアップ（`data-conversation-content`）で覆います。dsh の更新でこのマークアップが変わると、キャンバスは表示されません。島の場所は固定なので、カードは動かせません。このブラウザーが保存するのはビュー（位置とズーム）だけで、ここにだけ保存されます（別の Mac やブラウザーには保存されません）。キャンバスは開いたまま離れたチャットでのみ再び開き、ページを再読み込みするとチャットが表示されます。
- **アシスタントの返信カード** はデスクトップで動作します。Tether でも Damon チャットの各返信がカード（タイトル、時刻、「あなたへ」の行、承認と選択肢のボタン。最新のものが一番下）で表示され、Mac ごとに独自の既読マークを保存しますが、**チャットを表示** はありません。dsh のマークアップ（`[data-conversation-scroll]`）と dsh のチャットノードでチャットを見つけます。dsh の更新でこれらが変わると、チャットはこれまでどおり表示されます。既読マークと **チャットを表示** の選択はこのブラウザーにのみ保存されます（別の Mac、別のブラウザー、Tether には保存されません）。カードになるのは最新の 40 件の返信だけで、それより古い返信はチャットにあります。**以前の履歴を読み込む** で追加したカードは、チャットを離れるまで残ります。もう一度開くと、最初は最新 8 件の返信のカードが表示されます。このボタンのラベルは、使用中の言語での dsh 自身の **以前の履歴を読み込む** ボタンと同じです（dsh 0.2.2 では「以前を読み込む」）。カードでは、ファイルパスの画像は png、jpg、jpeg、webp、gif の場合だけ表示されます。それ以外のファイルや読み込めない画像は代替テキストで表示され、選択肢のボタンでは代替テキストだけが表示されます。Tether では、返信が指す Damon フォルダー内のファイルで、Gizli フォルダーや隠しフォルダーになく、20 MB 以下の画像だけが表示され、それ以外は代替テキストが表示されます。
- **朝のまとめ**には dsh 自身の自動化タスク（スケジュールサービス）が必要です。ない場合はオフのままで、理由を表示します。オンにしたときや時刻を変えたときのこの Mac のタイムゾーンを使います。別のタイムゾーンに移ったら、時刻を設定し直してください。自動化タスクのページでそのタスクを削除した場合は、オフにしてからもう一度オンにすると新しいタスクが作られます。dsh 0.2.0 では自動化タスクは任意のプラグインです。先にプラグインでオンにしてください。**アシスタント**または**アシスタントのステータスパネル**をオフにすると、Composer Plus はそのタスクを削除し、朝のまとめをオフにします。新しいタスクを作るには、もう一度オンにしてください。このスイッチは**アシスタントのステータスパネル**がオフのときも設定に残りますが、オンにできるのは**アシスタント**と**アシスタントのステータスパネル**が両方オンのときだけです。
- **停止後の新規メッセージ優先** は、チャットを停止した後（または失敗したターンの後、まだキューがあるチャットを開いたとき）にだけ働きます。ターンの実行中に送信したメッセージは、これまでどおりキューの末尾で待ちます。追い越すのは自分がキューに入れたメッセージだけです。キューに目標のラウンドや質問への回答が待っている場合は、dsh 自身の順序のままです。公開 API ではない dsh の一部（停止したターンがまだ終了処理中かどうか）を読み取ります。dsh の更新でその名前が変わった場合、メッセージはそのターンが終わった後にだけ先頭に移ります。サブエージェントのチャットは dsh 自身の順序のままです。
- **プロジェクトメモリー** はチャットの最初のフォルダー（dsh のプロジェクトのフォルダー）に属します。`cd` でフォルダーを変えたチャットは最初のプロジェクトのメモリーを使い続けます。同じファイルへの別のパスで開いた同じフォルダーは、同じメモリーを共有します。チャットは開始時にメモリーのセクションを固定するため、後で保存したメモは次のチャットから表示されます（`memory_recall` ならすぐに見つかります）。確認では、モデルが残すと決めたものだけを残します。事実を見落としたり、誤った内容を残したりすることがあります。**メモリーを開く** で確認してそこで変更するか、dsh を閉じている間にファイルを手で編集してください。**メモリーを開く** は、選んだプロジェクトのメモとグローバルなメモ（「すべてのメモ」を選んだときはすべてのプロジェクト。最大で約 60,000 文字で、残りは数だけ示され、そのリクエストでは変更できません）とあなたの文章を、チャットのモデルではなく dsh の既定のモデルに送ります。プレビューは Mac に 30 分間、dsh を再起動するまで保持されます。その間に確認やエージェントがメモを変更すると **適用** は拒否されるので、もう一度プレビューしてください。**適用** はプレビューの変更をすべて保存するか、1 つも保存しないかのどちらかです。保存できない変更が 1 つでもあると（たとえば変更するメモがもうないとき）、メモは元のままで、理由が表示されます。候補行または疑わしい行をあなたのメッセージに含むターンが終わるたびに、モデルを 1 回呼び出します。どちらもなければ呼び出しはありません。Python 3 がない場合、確認は従来どおり動きます。呼び出しが失敗すると、次のターンの後に同じ行をもう一度読みます。サブエージェントのチャットは確認しませんが、メモをコンテキストとして受け取ります。サブエージェントは、作業するフォルダー（タスクのフォルダー）のメモリーを使います。起動したチャットのフォルダーのメモリーは使いません。確認では質問カードでのあなたの回答も読みます。確認が失敗したときや保存できないメモがあったときは、`journal.jsonl` に `"actor":"review-error"` を含む行が残ります。考え方とファイル形式は [DS Bot](https://github.com/Fei2411/DS-Bot)（Apache-2.0）から来ています。Composer Plus はそのコードを使っておらず、DS Bot 自身のメモリーを読み書きすることもありません。
- **メモリーのフォルダー** は次に dsh を起動したときに有効になります。サブフォルダーは `Genel`（グローバルなメモ）と `Projeler`（プロジェクト）です。アシスタントの **設定する** が作る新しいメモリーのフォルダーには、UI の言語の名前（例：`共通` と `プロジェクト`）が付きます。サブフォルダーがすでにあるフォルダーは、その名前のままです。Composer Plus は名前を変更しません。これらのサブフォルダーがないフォルダーで初めて起動すると、すべてのメモがそこへ一度だけ、すべてかゼロかでコピーされます。dsh のフォルダーにある古いメモは残り、以後の変更はそのフォルダーだけに書かれます。コピーに失敗すると、プロジェクトメモリーは次の起動までオフのままになり（メモが間違った場所に行くことはありません）、理由は dsh のログに残ります。メモの長さにもトピックの数にも上限はありません。各チャットのプロンプトには各メインファイル（`<プロジェクト> memory.md`）の新しいメモが 8,000 文字まで入り、それ以外はエージェントが `memory_recall` で探します。手で書くメモは `## Index` の外にある `- ` で始まる 1 行にし、トピックのファイル名は小文字で、空白の代わりに `-` を使います（`health-records.md`）。フォルダー内のほかのファイルは読みません。フォルダーや 2 つのサブフォルダーの代わりのシンボリックリンクは拒否され、シンボリックリンクのメモファイルは空として読まれます。このフォルダーを同期・バックアップするもの（iCloud、Git、Obsidian Sync）もメモを受け取ります。
- **メモリーのバージョン履歴** は各メモリー（各プロジェクトとグローバルメモリー）の最新 50 バージョンを残し、それより古いものは削除します。1 つのバージョンは 1 件のメモではなく、そのプロジェクトのメモリー全体です。**復元** はそのバージョンのすべてのファイル（トピックを含む）を戻し、バージョンを開いた後にメモリーが変わっていれば拒否します。復元前のメモリーは新しいバージョンになるので、復元は元に戻せます。スイッチがオフの間は新しいバージョンを残さず、**復元** は拒否されます。残したバージョンは消えません。この機能より前のバージョンはありません。履歴はインストール後の最初の保存から始まります。
- **メモリーを AGENTS.md に書き出す** は 1 つのプロジェクトメモリーのメモだけを書き、グローバルメモ、出典、日付は書きません。次の書き出しは目印付きセクション全体を置き換えるので、セクション内を手で変更した内容は失われます（先に差分で表示されます）。目印の外の文章は残ります。目印が壊れている（片方がない、または 2 つある）ときは、直すまで書き出しを拒否します。512 kB を超える AGENTS.md、プロジェクトフォルダーの外へ出るシンボリックリンク、通常のファイル以外は拒否されます。プレビューの後に AGENTS.md やメモが変わると、**AGENTS.md に書き込む** は拒否されるので、もう一度書き出してください。
- **メモリーのメモの出典リンク** は、このバージョンをインストールした後に保存したメモで使えます。それより古いメモはチャットだけを示す（または何も示さない）ので、**出典** はチャットだけを開くか、表示されません。メッセージがない場合（ロールバックで取り消された、またはチャットが削除された）は、チャットが開き、メッセージがないことを知らせる通知が出ます。
- **メモリーを別のプロジェクトにコピー** は一度に最大 100 件のメモを、dsh が一覧に出しているプロジェクトにだけコピーします（dsh 自身のプロジェクト一覧を読みます。ウィンドウからパスは渡りません）。コピーはそれぞれ独立していて、後で一方のプロジェクトのメモを変えてもコピーは変わりません。チェックしたメモが 1 件でもコピーできない（コピー元にもうない、またはファイルを書けない）ときは何もコピーしません。コピー先に同じ文とトピックのメモがあればスキップし、その件数を表示します。
- **古くなったメモリーのメモを探す** が見つけるのは、知っている形で書かれたものだけです。コードスパン内のパス（`src/cart.ts`）、`npm run` の後の npm スクリプト（または `npm test`、`pnpm lint`）、「ブランチ」という語の近くのコードスパン内のブランチ名です。プロジェクトフォルダーの外へ出るパスは報告しません。スクリプトはプロジェクトに `package.json` があるときだけ、ブランチは git リポジトリでだけチェックします。一度にチェックするのは最大 200 項目です。警告は「間違い」ではなく「今は見つからない」という意味です。後でビルドが作るファイルも報告されます。
- **このチャットではメモリーを使わない** は、そのチャットの次のモデルリクエストから有効になります。すでに実行中のリクエストはそのままです。実行中のチャットで切り替えるとシステムプロンプトが 1 回変わるので、その 1 回のリクエストではモデル提供元のキャッシュを使えません。サブエージェントはルートのチャットに従います。メモリーがオフの間にチャットが受け取ったメッセージは、後でオンに戻してもレビューは読みません。dsh 0.2.0 では新しいチャット画面にボタンを置く場所がないため、最初のメッセージの後にチャットのヘッダーに表示されます。
- **チャットからメモリーのメモを提案** は最大 10 件の提案を表示し、30 分間と dsh の再起動までそれを保持します。その後に受け入れようとすると、もう一度提案を求めるよう案内されます。長いチャットは新しいメッセージから送り、古いエージェントの返答から先に省きます。提案は間違っていることもあるので、受け入れる前に読み、後でメモを変えるには **メモリーを開く** を使ってください。拒否した提案は次のクリックで再び出ることがあります。
- **バックアップ** が使うのは、固定の 1 つのフォルダー、dsh のホームの `backups` だけです（`~/.dsh/backups`、隠しフォルダー。**フォルダーを表示** で開けます）。別のフォルダーを選ぶ設定はありません。バージョン 1.29.2 までは、フォルダーは `~/Desktop/dsh-backups` でした（dsh-backup の既定のフォルダー）。Composer Plus はこのフォルダーを移動も削除もしません。そのアーカイブはそこに残り、一覧には表示されません。一覧に表示するには、dsh を終了し、`vault/` と `composer-plus-vault/` フォルダーを含むフォルダー全体を移動するため、`~/.dsh/backups` がまだない場合は `mv ~/Desktop/dsh-backups ~/.dsh/backups` を実行し、すでにある場合は `rsync -a --ignore-existing ~/Desktop/dsh-backups/ ~/.dsh/backups/` を実行して（古いファイルを追加し、新しいファイルは 1 つも変更しません。古いフォルダーは、一覧にそのアーカイブが表示されてから削除します。Windows では、エクスプローラーでファイルを移動します）、dsh を起動します。それまでは、古いフォルダーの `Composer Plus Rescue` で、これらのアーカイブを引き続き一覧表示、チェック、復元できます。アーカイブの大きさは、`cache/` と `dsh-runtimes/` を除いた dsh のホームとほぼ同じです（測定：Apple Silicon で、1.6 GB のファイルから約 30 秒で 830 MB のアーカイブができました。その間も dsh は応答し続けました）。読み取り中に変わったファイルは、バックアップがそのファイルを開いた時点の状態で保存されます。そのため、開いているチャットのログが、途切れたレコードで終わることがあります。これは、dsh が次の書き込みで修復します。マスクでは、yml ファイル内のシークレットを、1 行にあるキーの名前（`token:`、`apiKey:`、…）で見つけます。フローマップ内（`{token: x}`）、そのようなキーの下のリスト内、JSON ファイル内（たとえば、`.json` ファイル内にある MCP サーバーの `apiKey`）、または別の名前のシークレットは、アーカイブに残ります。dsh-backup の種類別アーカイブ（`dsh-t-…`）は一覧に表示されません。**別のコンピュータ用** はアーカイブをコピーします（APFS ではクローンなので、追加の容量は使いません）。vault は一緒にコピーされません。**今すぐバックアップ** はバックアップを削除しません。ただし **自動バックアップ** がオンで **保持** が 2 のときは例外で、各バックアップ（**今すぐバックアップ** とスナップショットも含む）の後に最新の 2 つの Composer Plus バックアップだけが残ります。自動バックアップは、Composer Plus が作成したバックアップのうち最新のものを保持し（**自動バックアップ** の **保持** の設定）、それより古い自身のバックアップを削除します。アップグレード前のスナップショットは別に数えます（最新の 2 件が残ります）。dsh-backup のアーカイブが削除されることはありません。**削除** で取り除いてください。Composer Plus のバックアップを使うときは、dsh-backup を削除してください。dsh-backup は dsh のホーム全体をアーカイブするため、そのアーカイブに Composer Plus のアーカイブもすべて含まれてしまいます（または `backups` を dsh-backup の除外リストに追加してください）。
- **復元** は、dsh を閉じている間に、レスキューコンソールでだけ実行できます。復元は dsh のホーム全体を置き換えます。古いホームは、あなたが削除するまで、隣に `.dsh.pre-restore-<time>` として残ります。そのため、ディスクには両方の分の空きが必要です。チャットはプロジェクトのパスを保ちます。別のコンピュータでは、別のパスにあるプロジェクトは、もう一度追加するまで見つからないものとして表示されます。dsh のホームの外を指すシンボリックリンク（たとえば、別のフォルダーからリンクしたスキル）は、リンクとして戻ります。リンク先は、そのコンピュータ上に存在する必要があります。
- **セッションログのチェック** は、各チャットの最新のログを、何が開けるかについての dsh 自身のルールで読み取ります。JSON ではない行や順序の乱れた行は、その後にターンの終わりがある場合にだけ損傷と数えます（そうでなければ、dsh はその行以降を除いてチャットを開くため、一覧には表示されません）。ログのイベントを、dsh 自身のイベントのルールと照らし合わせることはしません。そのため、正常と判定されたログでも、dsh のアップグレード後に開けないことがあります。修復では、バックアップからコピーを取り出します。そのバックアップ以降のメッセージは、そのチャットから失われます（損傷したファイルは隣に残ります）。この dsh で開いているチャットは、設定では修復されません。dsh がそのチャットを保持しているためです。
- **自動バックアップ** は、dsh の実行中にだけ実行されます。dsh を閉じている間に予定時刻になったバックアップは、次の起動の約 45 秒後に実行されます。新しいバージョンのスナップショットは、アップデートの前ではなく、その起動の後に作成されます。
- **ウィンドウのサイズを記憶する** はデスクトップアプリでのみ動作します。起動のたびに dsh はまずウィンドウを 1280 × 820 で表示し、プラグインが読み込まれると保存したサイズに移ります。ページにはウィンドウ移動のイベントがないため、プラグインは 1 秒ごとにウィンドウを読み取ります。dsh を終了する直前 2 秒以内の変更は保存されません。サイズはコンピューターごとに、アプリ自身のストレージに保存されます。
- **利用数のカウント：** 数えるのは人ではなくコピーです。dsh のホーム 1 つが 1 コピーです。ユニークなコピーの数（`installed.txt`）には、このファイルがある最初のバージョンかそれより新しいバージョンに更新したコピーだけが入ります。古いバージョンのままのコピーは数えられません。`storages` フォルダーを削除したコピーは、もう一度数えられます。GitHub は、同じ IP アドレスから（たとえば 1 台の NAT ルーターの後ろにある複数のコンピューターから）約 10 分以内に来た要求を 1 回と数えることがあります。
- 標準機能としてのサポートを、上流に要望しています：キューの `move` は [#773](https://github.com/deepseek-ai/deepseek-harness/discussions/773)、続行の状態は [#9269](https://github.com/deepseek-ai/deepseek-harness/discussions/9269) です。

## よくある質問

**DeepSeek Harness に変更／git diff のパネルを追加するには？** `dsh-composer-plus` をインストールし、右サイドバー → `+` → **変更** を開きます。

**Tinder のカードをスワイプするように、dsh にプロジェクトの機能を提案してもらえますか？** はい。右サイドバー → `+` → **機能のアイデア** → **機能を提案** を開きます。右にスワイプすると、その機能を計画する新しいチャットを開始します。**▶ すぐに実装** をクリックすると、計画なしでその機能をすぐに実装するチャットを開始します。左にスワイプすると、スキップします。

**dsh のサイドバー検索で、タイトルだけでなく、メッセージ内の単語からチャットを探せますか？** はい、**内容検索**（既定でオン）で探せます。プラグインをインストールした後に dsh を 1 回再起動し、**ワークスペース** の横の虫眼鏡を使ってください。一致したチャットには、その単語の前後のテキストが表示されます。

**OpenCode や Claude Code のように、ターンを取り消してプロンプトを編集できますか？** はい、**ターンのロールバック** でできます。メッセージの **↶** をクリックし、**チャットとファイル** を選びます。入力欄に戻ったテキストを編集して、送信してください。

**チャットをアーカイブではなく、削除できますか？** はい、**チャットを削除** でできます。**…** → **削除…** を選びます。履歴はゴミ箱に移動するため、間違えても元に戻せます。

**チャットがどのプロジェクトのものかを確認するには？** 入力欄の下の行を見てください。**入力欄にプロジェクト名**（既定でオン）が有効なら、行の先頭にプロジェクト名が表示されます。ポインターを合わせると、フォルダーのパスが表示されます。

**dsh の入力欄で ↑/↓ のメッセージ履歴を使うには？** このプラグインをインストールしてください。空の入力欄で `↑` / `↓` を押すと、送信済みのメッセージを順に呼び出せます。dsh 0.2.3 以降では dsh 自身が `↑` / `↓` で以前のメッセージを呼び出すため、そこでは **入力履歴** は既定でオフです。これらのキーを Composer Plus に処理させたい場合だけ、**設定 → Composer Plus** でオンにしてください。

**「continue」と入力せずに、停止または失敗した dsh のターンを続行するには？** このプラグインを入れると、停止、失敗、または途中で切れたターンの後に、送信ボタンが **▶** に変わります。1 回クリックすると、ターンを再開します。

**dsh を終了して再び開いたとき、実行中だったチャットは続行しますか？** 自動では続行しません。dsh はそのようなターンを中断済みとして記録し、待機します（目標も `/goal resume` を待ちます）。**設定 → Composer Plus → 再起動後に再開** をオンにしてください。dsh の終了時に作業中だったチャットが、次の起動時に自動で続行します。

**予測はどのモデルが書きますか？** **設定 → Composer Plus → 次のメッセージの予測 → モデル** で選んだモデルです。一覧は dsh 自身のモデルの一覧です。**dsh の既定** は、dsh の既定のモデルに従います。選んだモデルが dsh の一覧からなくなった場合、予測には既定のモデルを使います。**入力中に補完** には専用の **モデル** メニューがあります。**次のメッセージの予測と同じ**（既定）は予測のモデルに従います。ほかのモデルを選ぶと、そのモデルは補完だけに使われます。そのモデルが dsh の一覧からなくなった場合、補完には予測のモデルを使います。

**Roo Code や Augment の Enhance prompt ボタンのように、送信前に dsh でプロンプトを改善できますか？** はい、**プロンプトを改善**（既定ではオン）でできます。大まかな依頼を入力し、モデルメニューの横にある魔法の杖をクリックします。このチャットとプロジェクトをコンテキストとして、あなたの言語でテキストを書き直します。送信はしません。`Cmd/Ctrl+Z` または **改善を元に戻す** で元のテキストに戻ります。モデルは **設定 → Composer Plus → プロンプトを改善 → モデル** で選びます。

**ループエンジニアリングの検証ループのように、エージェントが自分の作業を自分で完了扱いにしないようにできますか？** はい、**目標チェック**（既定ではオン）でできます。`/goal` で目標を開始します。エージェントが目標を完了したと言うと、プロジェクトのテストが実行され、独立したモデル呼び出しがチャットと照らし合わせて目標をチェックします。どちらかが失敗すると、目標は開いたままになり、エージェントが理由を読みます。目標の下の **目標チェック** の行にある **編集** で、独自のテストコマンド、時間制限、トークン制限を設定できます。

**DS Bot のメモリーのように、エージェントがチャットをまたいで好みを覚えておけますか？** はい、**プロジェクトメモリー**（既定ではオフ）で可能です。**設定 → Composer Plus** でオンにしてください。ターンが終わるたびに、長く続く好みや決定がチャットのプロジェクトの短いメモとして保存され、そのプロジェクトの新しいチャットがそれを読みます。エージェントに何かを覚えるように頼むと、すぐに保存します。メモを見たり変えたりするには、同じ行の **メモリーを開く** を押して、変更する内容を書いてください。

**自分や AI がメモリーを間違って変更しました。前のメモを戻せますか？** はい、**メモリーのバージョン履歴**（既定でオン）で戻せます。**メモリーを開く** でプロジェクトを選び、**履歴** を押します。変更前のバージョンを選ぶと戻る内容が表示されるので、**復元** を押します。

**プロジェクトメモリーをチームや他のエージェントツールと共有できますか？** はい、**メモリーを AGENTS.md に書き出す**（既定でオン）でできます。**メモリーを開く** でプロジェクトを選び、**AGENTS.md に書き出す** を押します。差分を確認して **AGENTS.md に書き込む** を押し、ファイルをコミットします。

**長いチャットから何を残すかを AI に提案してもらえますか？** はい、**チャットからメモリーのメモを提案**（**プロジェクトメモリー** がオンの間は既定でオン）でできます。チャットのヘッダーの **メモリーに提案** を押し、残す価値のあるメモを **受け入れる** でください。

**すべてのチャットをカンバンボードで見て、そこから新しいチャットを開始できますか？** はい、**タスクボード**（既定でオン）で可能です。左サイドバーで開きます。各チャットは、**作業中**、**レビュー**（あなたを待っています）、**完了** のいずれかの列のカードになります。**新しいタスク** はプロジェクトで dsh の新しいチャットを開き、最初のメッセージを送るとボードに戻ります。オレンジのカードで **回答** をクリックすると、チャットを開かずに回答できます。**完了** の **すべてクリア** は、先に確認してから、読んだ終わったカードをボードから外します。**元に戻す** と **外したカード (N)** でカードを戻せます。チャットは dsh に残ります。

**リマインドしてくれて、ほかのチャットも管理してくれる個人アシスタントのチャットを使えますか？** はい、**アシスタント**（既定でオン）で可能です。左サイドバーの Damon をクリックします。dsh のスケジュールされたタスクでリマインダーを設定し、Web を検索し、チャットを一覧表示して読みます。チャットへのメッセージ送信と、チャットの開始、停止、アーカイブは、あなたが承認した後にだけ行います。プロフィールは、そのプロジェクトメモリーのトピック「profil」に保存してください。

**アシスタントをチャット一覧から外して、ボットのように使えますか？** はい。**アシスタントをチャットと分ける** は、そのチャットをサイドバーの一覧から外し、状態を Damon の行に表示します（あなたを待っている間はオレンジ色）。**アシスタントはメッセージのみ** は、作業ステップを非表示にします。**常に手が空いたアシスタント** は、長めのステップをすべてバックグラウンドのサブエージェントに任せるので、アシスタントはすぐに答えます。**アシスタントからチャットのお知らせ**（既定ではオフ、トークンを使います）をオンにすると、ほかのチャットが完了したとき、失敗したとき、またはあなたを待っているときに、アシスタントが知らせます。既定（**自動化のみ**）では、スケジュールされたタスクが開始したターンだけを（あなたが始めたチャットの中のターンも含む）、サブエージェントの報告と同じように、そのターンが終わるたびに知らせます。すべてのチャットについて知るには、**お知らせの対象** で **すべてのチャット** を選んでください。

**dsh-backup のように、dsh でチャットや設定をバックアップできますか？** はい。**設定 → Composer Plus → バックアップ → 今すぐバックアップ** を使います。同じ形式のアーカイブを `~/.dsh/backups` に書き込みます。dsh を終了している間に、`~/Desktop/dsh-backups` フォルダー全体（dsh-backup がシークレットを置く `vault/` フォルダーを含む）を、バックアップの制限事項にあるとおり `~/.dsh/backups` に移すと、dsh-backup のアーカイブも表示され、復元できます。その後、dsh-backup を削除してください。dsh-backup は dsh のホーム全体をアーカイブするため、そのアーカイブに Composer Plus のアーカイブもすべて含まれてしまいます。定期的にバックアップするには、**自動バックアップ** をオンにしてください。

**dsh が起動しなくなりました。バックアップを復元するには？** バックアップフォルダー `~/.dsh/backups` を開き（隠しフォルダーです。Finder では 移動 → フォルダへ移動 を選んで `~/.dsh/backups` と入力します。Windows では、エクスプローラーのアドレスバーに `%USERPROFILE%\.dsh\backups` と入力します）、`Composer Plus Rescue.command` をダブルクリックします（Linux：`composer-plus-rescue.sh`、Windows：`Composer Plus Rescue.cmd`）。`3) Restore a backup` を選び、バックアップを 1 つ選んで `RESTORE` と入力します。dsh がなくても動作します。

**dsh を新しいコンピュータに移すには？** 古いコンピュータで、**バックアップ** → バックアップの横にある **別のコンピュータ用** を使います。そのフォルダーを新しいコンピュータにコピーし、そこに dsh をインストールして終了します。次に、コピーしたフォルダーで `Composer Plus Rescue` を開いて復元します。API キーはもう一度入力してください（API キーは古いコンピュータに残ります）。

**クラッシュの後にチャットが開きません。修復できますか？** **設定 → Composer Plus → セッションログのチェック → セッションログをチェック** を使います。損傷したチャットは、**バックアップから修復** で最新のバックアップから戻ります（そのバックアップ以降のメッセージは失われます）。

**dsh でキュー内のメッセージを並べ替えるには？** キュー内のメッセージの ⠿ ハンドルをドラッグします。または、ハンドルにフォーカスを置いて `↑` / `↓` を押します。

**キュー内のメッセージの入力ミスを直すには？** キュー内のメッセージをダブルクリックし、テキストを変更して `Enter` を押します（`Esc` でキャンセル）。メッセージのキュー内の位置は変わりません。そこで画像やファイルを削除したり、新しく追加したりすることもできます。

**プロジェクトの未読の点を一度にすべて消すには？** サイドバー → プロジェクトの **…** ボタン → **すべて既読にする** を選びます。

**長いチャットの 1 つのメッセージにリンクできますか？** はい。メッセージにポインターを合わせ、**🔗** をクリックします。そのリンクをチャットで送信します。dsh 0.2.1 以降では、リンクをクリックすると、そのメッセージの位置でチャットが開きます。

**間違えてターンをロールバックしました。元に戻せますか？** はい。ロールバックの直後に、入力欄の上の **やり直す** を使います。ロールバックの直前から、同じメッセージで新しいチャットを開始します。**チャットとファイル** でロールバックした場合は、ファイルも戻します。

**どのチャットがこのファイルを変更しましたか？** 右サイドバー → **変更** → ファイルの **…** → **このファイルを変更したチャット**。行をクリックすると、変更した依頼の位置でそのチャットが開きます。

**1 つの長いチャットの中を検索できますか？** はい。チャットで Mac では `Cmd+F`（Windows と Linux では `Ctrl+F`）を押します。**チャット内を検索** はすべての一致をハイライトし、`Enter` と `Shift+Enter` で一致の間を移動します。

**1 つのチャットが変更したファイルだけを見るには？** 右サイドバー → **変更** → **このチャット** を開きます。空白だけの変更を隠すには、**␣** をクリックします。

**エージェントが `npm publish` や `git push --force` を実行しないようにするには？** **設定 → Composer Plus → ブロックされたコマンド** で `npm publish` を入力し、**ブロック** または **先に確認** を選んでから、**追加** をクリックします。**ブロック** はコマンドを拒否し、エージェントはあなたに確認します。**先に確認** は毎回承認カードを表示します。「保護されたファイル」はエージェントのファイルツールを、「ブロックされたコマンド」はシェルコマンドを対象にします。

**ツール呼び出しを拒否した理由をエージェントに伝えられますか？** はい、**メモを付けて拒否**（既定でオン）で伝えられます。承認カードの **メモを付けて拒否…** をクリックし、理由や代わりにすることを書いて、**拒否** をクリックします。エージェントは同じターンで拒否とメモを読みます。

**チャットに書かずにパスワードやトークンをエージェントに渡すには？** **シークレット入力**（既定でオン）を使います。エージェントに `request_secret` を使うよう頼むか、エージェントが求めるのを待ちます。ツールの行のカードに値を入力し、**保存** をクリックします。エージェントが受け取るのは値を保存したファイルのパスだけで、ファイルはターンの終了時に削除されます。サブエージェントと、Damon が開始した、または渡したタスクを実行中のチャットにはカードが表示されず、エージェントは必要なシークレットを親エージェント（親エージェントがあなたに尋ねます）または Damon（Damon があなたに尋ねます）に報告します。

**長い回答の一部だけに返信するには？** その部分を選択して右クリックし、**引用** を選びます（**返信で引用**、既定でオン）。その部分が `> …` の引用として入力欄に入るので、その下に返信を書きます。

**ファイルの特定の行をエージェントに示すには？** 右サイドバーでファイルを開き（**ワークスペースのファイル**）、行を選択して、選択範囲の上の **引用** をクリックします（**ファイルプレビューから引用**、既定でオン）。入力欄にパスと行番号（例：`src/login.js:2-3`）、そしてコードブロックとしての行が入ります。その下に質問を書きます。

**エージェントの作業を止めずに何か質問できますか？** 質問を入力し、入力欄の **サイドチャットで質問** をクリックします（**サイドチャット**、既定でオン）。チャットの読み取り専用コピーが答え、その間もチャットは作業を続けます。サイドチャットで **持ち帰る** を押すと、回答がチャットの入力欄に入ります。

**エージェントの差分で何を変えるべきか伝えるには？** **変更パネル** でファイルの差分を開き、行の **+** をクリックしてメモを書きます（**差分メモ**、既定でオン）。次に **入力欄に送る** をクリックすると、ファイル、行番号、行と一緒にメモが入力欄に入ります。

**1 つのチャットで、自動レビューが同じツールについて何度も確認しないようにするには？** 承認カードの **このチャットで許可** をクリックします。対象は、そのチャットのその特定のツールだけで、既定では 1 時間有効です。許可は、ヘッダーのチップから取り消せます。時間は **設定 → Composer Plus → このチャットで許可** で変更できます。

**iPhone をなくしました。その iPhone が Mac に接続できないようにするには？** サイドバーの左下にある **モバイル接続** をクリックし、その iPhone の横にある **Remove** をクリックします。その iPhone の鍵はすぐに使えなくなります。再び接続するには、Mac で承認する新しいペアリングが必要です。

**もう一方の Mac のチャットを、この Mac で続けるには？** もう一方の Mac で **設定 → Composer Plus → リモートコンピュータ** と **ほかのコンピュータからこの Mac を開けるようにする** をオンにし、**ペアリングリンクを作成** をクリックして、リンクをコピーします（たとえば AirDrop やメモで、自分に送ります）。この Mac でも **リモートコンピュータ** をオンにし、左サイドバーの選択メニュー（ブランド名の下、**新しいセッション** の上）で **コンピュータを追加…** を選び、リンクを貼り付けて、**名前** を入力し、**接続** をクリックします。次に、もう一方の Mac で **承認** をクリックします。以後は、選択メニューでそのコンピュータの名前をクリックします。そのコンピュータがこのウインドウ全体に表示されます。戻るには、同じ場所で **この Mac** をクリックします。その間も、この Mac のチャットは動き続けます。

**Face ID で Tether をロックできますか？** はい。Tether で「Settings → Privacy → Lock with Face ID」をオンにします。すると Tether は、開いたときと、アプリに戻ったときに Face ID（またはパスコード）を求めます。

**dsh のサイドバーに、今日使ったプロジェクトだけを表示するには？** サイドバー → 表示オプション（スライダーのアイコン）→ **過去 2 時間以内にアクティブ** を選びます。もう一度選択すると、すべてのプロジェクトを表示します。

**dsh でプロジェクトのフォルダーパスをコピーするには？** サイドバーでプロジェクトを右クリック → **パスをコピー** を選びます。

**dsh のサイドバーでプロジェクトを常に上に表示するには？** サイドバーでプロジェクトを右クリック → **プロジェクトをピン留め** を選びます。ピン留めしたプロジェクトはすべて、ピン留めされていないすべてのプロジェクトとグループの上に表示されます（**ワークスペースのツリー** ではグループ内のピン留めしたプロジェクトはグループ内でも先頭に残り、先頭の複製にはグループ名が付きます）。**プロジェクトのピン留めを解除** で元の位置に戻ります。

**dsh のサイドバーで、すべてのプロジェクトを一度に折りたたむには？** 表示オプション（スライダーのアイコン）の横にある、折りたたみのボタンをクリックします。このボタンは、少なくとも 1 つのプロジェクトが開いているときに表示されます。

**dsh のタスクが完了したときや承認が必要なときに、macOS／Windows の通知を受け取るには？** **バックグラウンド通知** をオン（既定）のままにしてください。そのうえで、OS の設定で DeepSeek Harness の通知を許可します。

**質問をしているチャットを dsh が自動で開くことはできますか？** はい、**操作がないときに待機中のチャットを開く**（既定でオン）を使います。チャットが回答、承認、計画のレビューを待っていて、dsh を 30 秒間操作しないと、dsh がそのチャットを開きます。まだ読んでいないターンを完了したチャット（緑色の点）も、オレンジ色のチャットの後に同じように開きます。入力中、スクロール中、マウスを動かしている間は待ちます。

**自分を待っている次のチャットにすぐ移動できますか？** はい、**次の待機中のチャット**（既定でオン）を使います。`Cmd+Shift+E`（Windows と Linux では `Ctrl+Shift+E`）を押すか、サイドバーのヘッダーにある数字付きのボタンをクリックします。質問や承認を待っているチャットが先で、その後にまだ読んでいないターンを完了したチャットが続きます。

**エージェントの選択肢に 1 回のクリックで答えられますか？** はい、**選択肢ボタン**（既定でオン）を使います。回答が「選択肢」のリストで終わるとき、その下のボタンをクリックします。ボタンは「Option N: …」をあなたのメッセージとして送信します。エージェントの質問カードでは、1～9 キーを押します。

**エージェントの承認文を入力せずに送れますか？** はい、**承認ボタン**（既定でオン）を使います。エージェントが書面の承認を必要とするとき、その文を `onay` ブロックに書きます。回答の下の **承認** をクリックすると、その文がそのままあなたのメッセージとして送られ、自動レビューはそれをあなたからのものとして扱います。

**DeepSeek Harness のインターフェースを、トルコ語、スペイン語、日本語などに切り替えるには？** 設定 → Composer Plus → **アプリケーションの言語** で切り替えます。

**iPhone から dsh を使うには？** `tether/ios` から Tether アプリをビルドし（Xcode）、**設定 → Composer Plus → モバイル接続（iPhone）** をオンにします。左下の **モバイル接続** をクリックし、QR コードを読み取って（iPhone のカメラまたは Tether の **Scan code**）、**Connect** をタップし、**Approve** をクリックします。外出先では、両方のデバイスで Tailscale を使ってください。

**新しいセッションを常に同じプロジェクトで開くには？** 設定 → Composer Plus → **新しいセッションの既定のワークスペース** → **新しいセッションを開く場所** → プロジェクトを選びます。ほかのプロジェクト横の `+` は引き続きそのプロジェクトを開きます。

**1 つのプロジェクトの複数の機能を、それぞれ専用のブランチで同時に進めるには？** **チャットごとのブランチ** を使います。新しいチャットの画面では、ブランチのボタンに既定で **新しいブランチ** が表示されます。最初のメッセージを送信します。各チャットに専用のブランチと worktree フォルダーができ、`.worktreeinclude` に書かれていれば `.env` や `node_modules` もコピーされます。チャットのヘッダーに、今いるブランチが表示されます。

**サイドバーにプロジェクトの各ブランチを表示し、エージェントがブランチを作成したときにチャットを移せますか？** はい、**ワークスペースのツリー内のブランチ**（既定ではオフ）で可能です。設定 → Composer Plus でオンにし、dsh の **表示オプション** → **ワークスペースのツリー** を選びます。`<project>/.worktrees/` に worktree がある各ブランチが、そのプロジェクト内に表示されます。プロジェクトフォルダーのエージェントにブランチを作成してそこで作業するよう頼み、フォルダーに未コミットの変更がなければ、チャットは自動でブランチに移ります。ブランチのフォルダーを削除すると一覧から消え、そのチャットは **グループなし** に移ります。

**iPhone から写真を送れますか？** はい。Tether のチャットで、メッセージ欄の横の **+** → Camera、Photos（最大 4 枚）、または Paste image をタップします。写真はメッセージの添付ファイルとして Mac のチャットに届くため、モデルはそれを見ることができます。

**モデルに再度問い合わせずに、dsh が次のコマンドを実行できますか？** はい、**計画済みステップ**（既定ではオフ）を使います。設定 → Composer Plus でオンにしてください。モデルは次のコマンドを条件付きで計画できるようになり（例：「ビルドが通ったらテストを実行」）、結果が条件を満たすと、Composer Plus がモデルを呼び出さずにそのステップを実行します。承認とサンドボックスはそのままです。

**エージェントは作業の途中で、より強いモデルに相談できますか？** はい、**アドバイザーモデル**（既定ではオフ）を使います。設定 → Composer Plus でオンにして、その **モデル** を選びます。エージェントは判断が難しい場面でツール `advisor` を呼び出せるようになり、選んだモデルがチャットを読んで同じターン内に答えます。1 つのチャットで使える回数は少なめです（既定は 3 回）。

**トルコ語スキルはどこから来ていて、削除できますか？** GitHub の [yucezerey/turkish-anti-ai-skill](https://github.com/yucezerey/turkish-anti-ai-skill)（MIT）から来ています。Composer Plus は **アプリケーションの言語** が Türkçe のときだけインストールし、Markdown ファイルだけを残し、スクリプトは実行しません。削除するには、設定 → Composer Plus で **トルコ語スキルパック** をオフにします。スキルとダウンロードしたコピーはすぐに消えます。

**Composer Plus のバグを報告したり、機能をリクエストしたりするには？** 設定 → Composer Plus → **issue を報告…**（またはチャットの **…** メニュー → **Composer Plus の issue を報告…**）を開きます。種類を選び、自分の言語で内容を書いて、**下書きを書く** をクリックします。英語の下書きを確認してから、**issue を作成** をクリックします。

**散らかったコードベースをエージェントに整理させるには？** チャットで `/untangle-codebase` と入力します（**コードベースを整理**、既定でオン）。必要なら範囲を続けて書きます（例：`/untangle-codebase src/api`）。エージェントはまずコピー、隠れた結合、不要なラッパー、使われていないコード、特別処理を一覧にし、目標として修正してから、サブエージェントでもう一度確認します。作業が専用のブランチに残るように、**チャットごとのブランチ** のチャットで開始してください。

**デスクトップアプリで使えますか？** はい。設定 → プラグイン → **プラグインを追加** → `dsh-composer-plus` でインストールします。dsh 0.2.2-rc.5、0.2.3-alpha.2、0.2.3-alpha.3（Web）でテストしています。デスクトップアプリはこのバージョンではテストしていません。

## 開発

スクリーンショットは、偽のモデルと架空のデモプロジェクト（`acme-web`、`weather-cli`、`docs-site`）を使った使い捨ての dsh から作り直します。そのため、実際のデータは含まれません。機能のサムネイルは `assets/features/` に置きます（パッケージに含まれ、設定に表示されます）。README 専用の画像は `docs/images/` に置きます（npm パッケージには含まれません）：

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

**新しい機能のルール：** 設定 → Composer Plus の各機能の行には、スクリーンショットを表示します。機能の ID を `client.js` の `SHOT_OF` と `index.js` の `SHOTS` に追加し、`assets/features/<id>.webp` を同梱してください（使い捨てのデモ dsh で英語の UI を使って撮影し、約 60 kB 以下にします）。機能を同じ画像とともに `docs/features.json` に追加し、`npm run build:readme` を実行します。これで機能ページ `docs/features/<id>.md`、`README.md` と翻訳済みの各 `README.<id>.md` の機能一覧、および `llms.txt` の一覧が書き込まれます。機能にスクリーンショットがないと、`test/shots.test.mjs` が失敗します。`test/browser-settings-shots.mjs` は、実際の設定ページを確認します。変更のたびに確認するチェックリストの全体は、[AGENTS.md](AGENTS.md) にあります。

テストでは、本物の `client.js` を偽の React/DOM に対して実行し、本物の `index.js`（ホスト側）を一時的な git リポジトリに対して実行します。Tether ゲートウェイのテスト（`test/tether-gateway.test.mjs`）は、モックの dsh ホストと本物の TLS ゲートウェイを使います。iPhone アプリは `tether/ios` にあります（[tether/README.md](tether/README.md) と [tether/AGENTS.md](tether/AGENTS.md) を参照）。ホストの各ルート、そのリクエスト、Tether から呼び出せるかどうかは、[docs/ROUTES.md](docs/ROUTES.md) に一覧があります。`PLAYWRIGHT=… node test/browser-history.mjs <dsh lib/bin.js>` は、専用の `DSH_HOME` を持つ使い捨ての `dsh web` に対して、実際のブラウザーで入力履歴を確認します。実行中の `dsh web` の URL（`'<dsh web URL with ?token=…>'`）を渡すと、機能をオンにした手順だけを確認します。

言語パックは、データだけを含む JSON で、`locales/<id>.json` にあります。`npm run build:locales` が、これらを 1 つのクライアントのエントリーに埋め込みます（翻訳サービスや実行時のダウンロードは使いません）。`npm test` は、各パックについて、すべてのキーがそろっていること、プレースホルダーと改行が同じであること、システム言語と上書きの動作を確認します。ローカルにインストールした Playwright を使って、隔離した実際のアプリで確認するには、次のコマンドを実行します：

```sh
PLAYWRIGHT=/path/to/playwright node test/browser-language.mjs /path/to/dsh/lib/bin.js
```

## License

MIT

`assets/skills/untangle-codebase/SKILL.md` は [caldoai/skills](https://github.com/caldoai/skills) の `untangle-codebase` スキルです。© 2026 Maze、MIT ライセンス（[ライセンス](assets/skills/untangle-codebase/LICENSE)）。

保護機能は最近の結果と行位置のハッシュを有限数保存します。重複の助言でタスクを停止することはなく、結果が変わらない同一呼び出しのみ拒否できます。未知のコマンド形式は完全一致で比較します。完了を証明したり、すべての意味的ループを検出したりするものではありません。
