# dsh-composer-plus — DeepSeek Harness 用 Composer Plus

<div align="center">

[![npm](https://img.shields.io/npm/v/dsh-composer-plus)](https://www.npmjs.com/package/dsh-composer-plus)
[![test](https://github.com/furkancak1r/dsh-composer-plus/actions/workflows/test.yml/badge.svg)](https://github.com/furkancak1r/dsh-composer-plus/actions/workflows/test.yml)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

[English](README.md) · [中文](README.zh.md) · [Türkçe](README.tr.md) · [Español](README.es.md) · [Português (Brasil)](README.pt-BR.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md) · **日本語** · [한국어](README.ko.md) · [Bahasa Indonesia](README.id.md) · [Tiếng Việt](README.vi.md) · [हिन्दी](README.hi.md)

これは翻訳版です。基準となるのは英語版の [README.md](README.md) です。

[DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（dsh）のデスクトップアプリと Web UI に、Codex 風の便利な機能を追加します。追加される機能は、変更パネル、スワイプで選ぶ機能のアイデアカード、メッセージ本文も探せるサイドバー検索、ファイルの復元付きのターンのロールバック、ゴミ箱へのチャットの削除、入力欄の下のプロジェクト名、サイドバーのプロジェクトの状態、入力履歴、計画モードのショートカット、ワンクリックで続行、再起動後の実行中チャットの再開、キューのドラッグ＆ドロップ、セッションのディープリンク、Markdown へのチャットの書き出し、チャットごとの自動レビュー（Auto Review）の許可、バックグラウンド通知、アシスタント Damon のチャット、チャットのタスクボード、プロジェクトメモリー、Tether アプリによる iPhone からのアクセス、自動アップデートです。

**ひとことで言うと：** DeepSeek Harness 用の 1 つのプラグインです（npm `dsh-composer-plus`。設定 → プラグインでは **Composer Plus** と表示されます）。このプラグインは、git の変更パネル、Tinder 風の機能のアイデアカード、メッセージ内の単語も探せるサイドバー検索、↶ ターンのロールバック（チャットのみ、またはチャットとファイル）、チャットを削除、入力欄の下のプロジェクト名、↑/↓ の入力履歴、Shift+Tab による `/plan` の切り替え、ワンクリックの ▶ 続行、再起動後に再開、ドラッグ＆ドロップによるキューの並べ替え、セッションリンクをコピー、Markdown として書き出し、自動レビューの「このチャットで許可」、バックグラウンド通知、アシスタント Damon のチャット、チャットのタスクボード、プロジェクトメモリー、iPhone からのアクセス（モバイル接続、Tether アプリ）、11 の追加 UI 言語、自動アップデートを追加します。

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

非公式のコミュニティプラグインです。アップデートの確認はネットワーク通信をします（GitHub のリリースと npm レジストリ）。起動時のこの通信を止めるには、**自動アップデート** をオフにしてください。 **トルコ語スキルパック**（既定でオン）は、**アプリケーションの言語** が Türkçe のときだけ、turkish-anti-ai-skill を GitHub からダウンロードし、1 日に 1 回新しい版を確認します。この通信を止めるには、**設定 → Composer Plus** でオフにしてください。**機能のアイデア** は、**機能を提案** をクリックしたときだけ、チャットで使っているモデルを呼び出します。**次のメッセージの予測**（既定ではオン）は、ターンが終わるたびに、設定で選んだモデル（別のモデルを選ばない限り dsh の既定のモデル）を、クリックなしで 1 回呼び出します。この呼び出しを止めるには、**設定 → Composer Plus** でオフにしてください。**入力中に補完**（既定ではオフ）は、オンにした後、入力が止まるたびに、この機能で選んだモデル（既定では予測のモデル）を呼び出します。**プロンプトを改善** は、魔法の杖をクリックしたときだけモデルを呼び出します。**タスクボード** は、ボードで開始したタスクごとに、タグを付けるために新しいチャットのモデルを 1 回呼び出します。**AI の要約** の設定（既定は **高速（AI なし）**）では、ボードまたは Tether で実行中のタスクの進行状況を見ている間、短い進行メモのためにそのチャットのモデルも呼び出します。**目標チェック**（既定ではオン）は、自動ラウンドでエージェントが `/goal` を完了にするたびに、モデルを 1 回呼び出します。次の機能は既定でオンで、クリックなしでモデルを呼び出します。**アシスタントからチャットのお知らせ**（お知らせのまとまりごとに、アシスタントのチャットの 1 ターン）、**メモリーの自動提案**（ターンが終わった後に最大 1 回）、**キューの自動確認**（Damon のキューのタスクを一度に最大 8 件開始）、**ゴールの継続**（進行中の `/goal` の次のラウンドを dsh が開始）、**再起動後に再開**（dsh の終了で中断したチャットを再開）です。**AIProxy の停止後に再開**（既定でオン）も、AIProxy の停止で中断したチャットを再開します（チャットごとに 1 時間に最大 2 回）。アプリケーションの言語が英語でないときは、**アシスタントのステータスパネル**（既定でオン）が、サブエージェントのタスクの新しい結果の行を翻訳するために dsh の既定のモデルを呼び出します。**計画済みステップ**（既定でオン）は、チャットのリクエストに約 500 トークンを追加します。それぞれ **設定 → Composer Plus** でオフにできます。**モバイル接続**（既定ではオフ）は、オンにした後だけ、ローカルネットワークまたは tailnet からの iPhone の接続を受け付けます。

## インストール

**デスクトップアプリ：** 設定 → プラグイン → **プラグインを追加** → `dsh-composer-plus` を入力 → **今すぐ有効にする**。
npm の名前の代わりに `https://github.com/furkancak1r/dsh-composer-plus` を貼り付けることもできます。

**Web / CLI プロファイル：**

```sh
dsh plugin --profile web add dsh-composer-plus
```

その後、dsh を再起動してください。（CLI はデスクトップのプロファイルにはインストールできません。デスクトップのプロファイルはアプリが管理します。）

> dsh の pnpm は、公開から 24 時間たっていないバージョンをスキップします。リリース直後は、バージョンを指定してください：`dsh-composer-plus@1.59.0`。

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
- <a id="feature-uimotion"></a>[UI アニメーション](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-uimotion)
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
- <a id="feature-mergedworktreecleanup"></a>[マージ済みのワークツリーを整理](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-mergedworktreecleanup)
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
- <a id="feature-watchers"></a>[ウォッチャー](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-watchers)
- <a id="feature-durablejobs"></a>[永続ジョブ](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-durablejobs)
- <a id="feature-loginrunner"></a>[ログイン時に dsh を起動](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-loginrunner)
- <a id="feature-virtualmemory"></a>[Damon 仮想メモリ](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-virtualmemory)
- <a id="feature-assistant"></a>[アシスタント](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-assistant)
- <a id="feature-assistantapart"></a>[アシスタントをチャットと分ける](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-assistantapart)
- <a id="feature-assistantchatview"></a>[アシスタントはメッセージのみ](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-assistantchatview)
- <a id="feature-assistantcallouts"></a>[アシスタントの囲み](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-assistantcallouts)
- <a id="feature-assistantfree"></a>[常に手が空いたアシスタント](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-assistantfree)
- <a id="feature-assistantnotify"></a>[アシスタントからチャットのお知らせ](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-assistantnotify)
- <a id="feature-assistanttodos"></a>[アシスタントのステータスパネル](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-assistanttodos)
- <a id="feature-assistantautoqueue"></a>[キューの自動確認](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-assistantautoqueue)
- <a id="feature-assistantreplycards"></a>[アシスタントの返信カード](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-assistantreplycards)
- <a id="feature-projectmemory"></a>[プロジェクトメモリー](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-projectmemory)
- <a id="feature-memoryhistory"></a>[メモリーのバージョン履歴](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-memoryhistory)
- <a id="feature-memoryexport"></a>[メモリーを AGENTS.md に書き出す](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-memoryexport)
- <a id="feature-memorysource"></a>[メモリーのメモの出典リンク](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-memorysource)
- <a id="feature-memorycopy"></a>[メモリーを別のプロジェクトにコピー](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-memorycopy)
- <a id="feature-memorystale"></a>[古くなったメモリーのメモを探す](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-memorystale)
- <a id="feature-memoryperchat"></a>[このチャットではメモリーを使わない](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-memoryperchat)
- <a id="feature-memorysuggest"></a>[メモリーの自動提案](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-memorysuggest)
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
- <a id="feature-agentprofiles"></a>[エージェントプロファイル](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-agentprofiles)
- <a id="feature-auditlog"></a>[操作監査ログ](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-auditlog)
- <a id="feature-diagnostics"></a>[診断](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-diagnostics)
- <a id="feature-turnduration"></a>[回答時間](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-turnduration)
- <a id="feature-instructioncheck"></a>[指示ファイルのチェック](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-instructioncheck)
- <a id="feature-lostrulewarning"></a>[失われたルールの警告](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-lostrulewarning)
- <a id="feature-reviewlock"></a>[レビューロック](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-reviewlock)
- <a id="feature-testgate"></a>[テストゲート](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md#feature-testgate)

<!-- END GENERATED FEATURES -->

ボタン、ツールチップ、お知らせ、通知は、選択した dsh の言語で表示されます（下の「アプリケーションの言語」を参照）。

## 設定

すべての機能は、個別にオン／オフできます。場所は dsh の **設定 → Composer Plus** です。各行には小さなスクリーンショットがあります。ポインターを合わせると大きなプレビューが表示され、クリックすると原寸で開きます（`Esc` で閉じます）。上部の **機能を検索** ボックスは、名前または説明でページを絞り込みます（どの言語でも使えます。大文字と小文字、アクセント記号は区別しません）。`Esc` で入力を消去します。その横の **すべて**、**オン**、**オフ** で、すべての機能、オンの機能だけ、またはオフの機能だけを表示します（**オン/オフ フィルター** をオフにすると非表示になります）。その後ろの **カテゴリ** メニューでは、dsh の 1 つの部分の機能だけを表示します。たとえば **入力欄とキュー** です（**カテゴリフィルター** をオフにすると非表示になります）。各行にはスイッチと短い説明があります。行名の後ろにある小さな **?** は、dsh のインターフェース言語の[機能ページ](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ja.md)で、その機能の行を開きます。変更は再起動なしですぐに適用され、そのデバイスに保存されます。次の 15 機能を除き、すべての機能が既定でオンです：**モバイル接続（iPhone）**、**リモートコンピュータ**、**入力中に補完**、**ワークスペースのツリー内のブランチ**、**自動バックアップ**、**アドバイザーモデル**、**Codex ダークテーマ**、**長い貼り付けをファイルにする**、**ログイン時に dsh を起動**、**マージ済みのワークツリーを整理**、**エージェントプロファイル**、**操作監査ログ**、**指示ファイルのチェック**、**レビューロック**、**テストゲート**。オフにしたスイッチはオフのままです。dsh のホストは、作業がホストで動く各機能のスイッチを保持するので、そのスイッチはすべてのウィンドウに適用され、再起動後も有効です。**次のメッセージの予測** で選んだ **モデル** も、ホストが保持します。**入力中に補完** のモデルの選択（既定は **次のメッセージの予測と同じ**）も、ホストが保持します。**プロンプトを改善** と **目標チェック** のモデルの選択（どちらも既定は **チャットのモデルと同じ**）も、ホストが保持します。**このチャットで許可** の **時間制限**（既定は 1 時間）も、ホストが保持します。**内容検索** の変更は、dsh の再起動後にだけ反映されます（dsh は起動時にこの設定を読み込みます）。それまでは、その行に **この変更を反映するには dsh を再起動してください。** と表示されます。

<p align="center"><img src="docs/images/settings.webp" width="720" alt="設定 → Composer Plus：機能の検索、言語の選択、アップデートの行、機能ごとのスイッチ。ポインターを合わせるとスクリーンショットのプレビューが表示されます"></p>

### アプリケーションの言語

**設定 → Composer Plus → アプリケーションの言語** を開き、**システムの言語** または 13 の言語のいずれかを選びます：

English · 中文 · Türkçe · Español · Português (Brasil) · Français · Deutsch · Русский · 日本語 · 한국어 · Bahasa Indonesia · Tiếng Việt · हिन्दी

<p align="center"><img src="docs/images/language-tr.webp" width="720" alt="Türkçe に切り替えた DeepSeek Harness のインターフェース"></p>

アプリ全体がすぐに切り替わります。この選択は dsh 標準の保存済みの設定 `locale.preference`（一般 → 言語と同じもの）なので、再起動後も維持されます。**システムの言語** は、この選択を消去します。その場合、デスクトップアプリは OS の言語に、Web UI はブラウザーの言語に従います。対応していない言語の場合は英語になります。プラグインをインストールしても、すでに選んだ言語が上書きされることはありません。

各言語パックには 6,845 件のテキストがあります。対象は、dsh `0.2.2-rc.5`、`0.2.3-alpha.2`、`0.2.3-alpha.3` のすべての UI テキスト（チャット、サイドバー、設定、承認、スケジュール、ファイルのプレビュー、プラグインマネージャー、プラグインマーケット）、このプラグイン自体のコントロール、人気の [dsh-rewind](https://github.com/SiriLee/dsh-rewind) プラグインです。次のものは翻訳されません：あなたのメッセージ、モデルの出力、コード、スラッシュコマンドの名前（`/plan`、`/compact`）、推論の強度 `High` のようなプロバイダー側のラベル、ほかのプラグインのテキスト、デスクトップアプリのネイティブメニューとアップデートのダイアログ（dsh はこれらを英語と中国語でしか提供していません）。新しい dsh で追加された文字列は、言語パックが更新されるまで英語で表示されます。ほかのプラグインがすでにある言語を提供している場合、その言語にはそのプラグインのものが使われます。 dsh 0.2.2 以降、dsh は 日本語、Español、Français、Deutsch、Русский を自身で提供します。これらの言語では dsh 自身のテキストが使われ、言語パックはプラグイン自体のテキストだけを追加します（Português (Brasil) は dsh の Português とは別の言語のままです）。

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

dsh `0.2.2-rc.5`、`0.2.3-alpha.2`、`0.2.3-alpha.3`、`0.3.0-rc.2`、`0.3.0-rc.5`、`0.4.0-alpha.1`（Web）でテストしています。デスクトップアプリはこのバージョンではテストしていません。CI は、プッシュのたびにテストを実行します。`0.3.0-rc.5` と `0.4.0-alpha.1`（2026-12-24）では、107 のブラウザーテストのうち 103 が成功しました。残りの 4 つは `0.3.0-rc.4` でも失敗します。

## プライバシーとセキュリティ

- **続行：** 認証済みのローカルエンドポイントは、最後に中断されたターンだけを再開します。古いリクエストや重複したリクエストは拒否し、既存の承認フックはそのまま維持します。新しいユーザーメッセージは送信しません。
- **再起動後に再開：** 既定でオンです。**設定 → Composer Plus** でオフにできます。ホスト側は、チャットの ID と開始時刻だけを `$DSH_HOME/storages/dsh-composer-plus/resume.json`（所有者のみのアクセス権）に保存します。このファイルがマシンの外に出ることはありません。チャットを続行するのは、最後のターンを止めたのが（あなたではなく）dsh であることが、dsh 自身のログからわかる場合だけです。続行したターンにも、承認と自動レビューが通常どおり適用されます。このターンは、チャットのモデルを呼び出します。

- **変更パネル：** git は、あなたのマシン上のチャットのフォルダーで、dsh の認証済みの `/api` チャネルを通じて、読み取り専用で実行されます。コミット、ステージ、フェッチは一切行いません。表示するのは、git 自体が一覧にしたパスだけです。ツリーには、ローカルとリモートのブランチを最大 1000 件表示し、1 つのブランチの最新 300 件のコミットを表示します。表示するのは最初の親をたどる線だけなので、マージコミットはそれが取り込んだコミットを代表します。ブランチの切り替え（checkout）は一切行いません。**このチャット** は、チャット自身のログから、そのファイルツールが書き込んだファイルを読み取り、チャットのターンのロールバックのスナップショットと比較します。比較は、すぐに削除される一時フォルダーで行います。リポジトリやスナップショットのストアには何も書き込みません。
- **機能のアイデア：** **機能を提案** をクリックするまで、何も実行されません。クリックすると、ホスト側はチャットのフォルダーだけを読み取ります（ブラウザーがパスを送ることはありません）。読み取るのは、最上位の項目の名前、README・AGENTS.md・マニフェスト（`package.json`、`pyproject.toml`、`Cargo.toml`、`go.mod` など）の先頭 6 kB、README の残りの部分のアウトライン（見出し、表の行、リスト項目。最大 6 kB）、最近のコミットのタイトル（`git log --format=%s`、最大 6 kB）で、合計 28 kB までです。`.env*`、鍵ファイル、`node_modules` などのフォルダーはスキップします。また、フォルダーの中にある通常のファイルだけを読み取ります。フォルダーの外を指すシンボリックリンク、FIFO、デバイスはスキップします。この概要は、dsh 標準のプロバイダー設定を通じて、チャットが使うモデルに 1 回のリクエストとして送られます。どのチャットにも追加されません。プロジェクトには何も書き込みません。右にスワイプしたアイデアは計画モードの新しいチャットを開始するため、承認と計画のレビューが通常どおり適用されます。**すぐに実装** は、計画モードなしでチャットを開始します。モデルはすぐにファイルを変更でき、チャットの通常の承認と自動レビューが適用されます。あとで使うために保存したアイデア（タイトル、概要、理由、規模）は、プロジェクトのフォルダーパスとともに、dsh のホームの `storages/dsh-composer-plus/later.json`（所有者のみのファイル）に保存されます。プロジェクトには何も入りません。提案されたアイデアの履歴（タイトル、概要、理由、規模、日付、開始済みかどうか）も同じ方法で `storages/dsh-composer-plus/idea-history.json` に保存されます。保存できるのはプロジェクトごとに最大 200 件で、古いものから削除されます。そのタイトルは、そのプロジェクトで次に **機能を提案** または **提案を取得** を実行したときにモデルに送られます。**提案を取得** ページも、**提案を取得** をクリックしたときだけ、同じ概要を同じ方法で送信します。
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
- **目標チェック：** 自動ラウンドでエージェントが `/goal` を完了にしたとき（または **今すぐ実行** をクリックしたとき）だけ実行されます。ホスト側は、テストコマンドをチャットのフォルダーで、チャットのサンドボックスモードのもとで実行します（dsh 自身の `bash` ツールと同じで、ファイルアクセスのポリシーも同じです。そのサンドボックスを開始できないときは、テストを実行せず、チェックは失敗します）。コマンドを見つけるために読むのは `package.json`、`Makefile`、`Cargo.toml`、`go.mod`、`pyproject.toml`、`pytest.ini` だけで、フォルダー内の通常のファイルとしてだけ読みます（フォルダーの外を指すシンボリックリンクや FIFO は読みません）。次に、ツールなしの 1 回のリクエストとして、**目標チェック** で選んだモデル（既定ではチャット自身のモデル）に次の内容を送ります。目標、目標の開始以降のチャット（あなたのメッセージ、エージェントの返信、1,000 文字に切り詰めたツール呼び出し、各ツール結果の最後の 2,000 文字。推論とロールバックで取り消したステップは含みません。最大で約 60,000 文字、最新の部分）、`git status --short`、目標の開始後の変更（変更されたファイルの名前と行数、テストファイル内でテストをスキップする新しい行）、テスト出力の末尾です。ツールの出力にはエージェントが読んだ内容が含まれることがあるため、このリクエストには、チャットそのものと同じように、あなたのファイルの一部が含まれることがあります。チャットにもプロジェクトにも何も書き込みません。テストコマンド、制限、最後の結果（出力の末尾を含む）、直近 2 回の拒否された完了で未完了だった部分、モデルの選択は `$DSH_HOME/storages/dsh-composer-plus/goal-check.json`（所有者のみのファイル、最新の 500 チャット）に保存されます。
- **新しいチャットで続ける：** クリックするまで、何も実行されません。クリックすると、ホスト側はチャット（目標チェックと同じ読み方です。推論とロールバックで取り消したステップは含みません）をチャット自身のモデルに送り、引き継ぎメモを表示します。新しいチャットを作るのは **新しいチャットを開始** だけです。プロジェクトには何も書き込みません。
- **コンテキストの内訳：** ホスト側でチャットのログだけを読みます。モデル呼び出しはせず、プロジェクトのファイルも読みません。
- **タスクボード：** ボードは、このウィンドウにある dsh 自身の一覧から、dsh 自身のチャットを表示します。独自のチャットデータは追加しません。**新しいタスク** は dsh 自身の新しいチャットを開き、最初のメッセージはあなたが dsh の入力欄で書きます。そのため、承認、サンドボックス、チャットのモデルはいつもどおり適用されます。ホスト側は、そのチャットの最初のメッセージをカードのプロンプトとして保存し、最大 3 個のタグを得るために、それ（最初の 4,000 文字だけで、ほかには何も送りません）を、ツールなしのもう 1 回のリクエストでそのチャットのモデルに送ります。各タスクのプロンプト、タグ、開始時刻は `$DSH_HOME/storages/dsh-composer-plus/board-chats.json`（所有者のみのファイル、最新の 2,000 件）に保存されます。**×** または **すべてクリア** でボードから外したチャットの ID（最新の 5,000 件）も、このファイルに保存されます。スイッチはその隣の `board-switch.json` にあります。プロジェクトのフォルダーには何も書き込みません。**回答** は、チャット自身のカードと同じ方法で、dsh 自身の保留中のリクエストに回答を送ります。以前のバージョンの古いタスク一覧（`board.json`）はディスク上にそのまま残り、読み込まれません。**ホバーで進行状況を表示** は、この Mac 上でチャットのログを読みます。**高速（AI なし）**（既定）では何も送りません。**AI の要約** では、実行中のカードの進行状況ボックスが表示されている間（または Tether のボードが開いている間、実行中のカード最大 8 枚について）、ホスト側がそのチャットの最新の部分（最大で約 6,000 文字。あなたのメッセージ、エージェントのテキストの返信、そのツール呼び出しと結果の末尾。推論とロールバックで取り消したメッセージは含みません）を、ツールなしの 1 回のリクエストでチャットのモデルに送ります。再び送るのはチャットが進んだ後だけで、チャットごとに最大 20 秒に 1 回です。メモはメモリーにだけ保持されます。設定は `$DSH_HOME/storages/dsh-composer-plus/board-progress.json`（所有者のみのファイル）にあります。
- **アシスタント：** アシスタントのチャットは、`~/Assistant` にある通常の dsh のチャットです。モデルの呼び出しは、ほかのチャットと同じく dsh の既定のモデルに送られます。ツールは、この Mac 上でほかのチャットのログ（タイトル、プロジェクト、状態、chat_read ではその最新のメッセージ）を読み、モデルがツールを呼び出したときだけ、それをそのモデルに渡します。チャットへの送信、開始、停止、アーカイブは、それぞれあなたの承認を待ちます。例外は 2 つあります。**キューの自動確認**（既定でオン）は、キューにあるタスクのチャットを Composer Plus の承認カードなしで開始します。dsh 自身の承認は引き続き適用され、本番デプロイのように見えるタスクはこの方法では始まりません。アシスタントのチャットが dsh のアクセスモード「自動認可レビュー」（自動レビュー）を使っているときは、このカードの代わりに自動レビューが判断します。キューは `assistant-auto-queue.json` に保存されます（所有者のみのファイル）。チャットの ID は `$DSH_HOME/storages/dsh-composer-plus/assistant.json` に、スイッチは `assistant-switch.json` に保存されます（所有者のみのファイル）。リマインダーと自動化は dsh 自身のスケジュールされたタスクです。このチャットが行うモデルのリクエストと Web 検索のほかには、何もこの Mac の外に出ません。アシスタントをボットとして使うためのスイッチは、状態を `assistant-free.json` と `assistant-notify.json` に保存します（所有者のみのファイル）。**アシスタントからチャットのお知らせ** は、ほかのチャットについての短い 1 行（タイトル、プロジェクト、最後の返信またはエラーの最大 300 文字）をアシスタントのチャットに入れます。そのため、そのテキストもアシスタントのモデルに送られます。待っているお知らせは、メモリー上にだけ保持されます。
- **Damon 仮想メモリ：** 既定でオンです。Python 3 と `corvidkv` パッケージが必要で、ない場合は何もしません。Host 側は、アシスタントのチャットのコピーをローカルのアーカイブ `$DSH_HOME/storages/dsh-composer-plus/corvid/` に保存します。対象は、あなたのメッセージと返信（それぞれ最大 1,200 文字）、ツールの結果（それぞれ最大 600 文字）です。そのため、アーカイブの機密性はそのチャットと同じです。最初の実行では最新の 6,000 件のイベントを取り込み、その後は新しいものを 1 分ごとに追加します。コピーの後にロールバックしたメッセージはモデルに送られず、次の実行（1 分ごと）でアーカイブから削除されます。アシスタントのチャットの 1 ターンで、過去の内容が最大 3 件（合計で最大 3,000 文字）、非表示のメモとしてそのチャットのモデルに送られます。スイッチはアーカイブの隣の `corvid-switch.json` にあります。オフにすると、コピーとメモはすぐに止まり、アーカイブはディスクに残ります。
- **ウォッチャーと永続ジョブ：** 既定でオンですが、ルールを追加するまで何もしません。GitHub のソース（ワークフローの実行、issue、プルリクエストのコメント）では、Host 側があなた自身の GitHub CLI と `gh` のログインを使い、プロジェクトの `origin` リポジトリに読み取り専用のリクエスト（`gh api --method GET`）を送ります。ローカルのソースは、ローカルの `main` ブランチ、プロジェクトの `npm-audit.json`、チャットで終わった `npm test` の実行です。ルールがテストを開始することはありません。計画を求めるルールは新しいチャットを開始するため、そのチャットのモデルを呼び出します。ルールは `$DSH_HOME/storages/dsh-composer-plus/watchers.json` に、ジョブはその隣の `jobs/` にあります（所有者のみのファイル）。
- **診断：** 既定でオンです。パネルが表示するのはメタデータだけです。Composer Plus 自身の設定ファイルの有無、サイズと権限、スイッチの状態、件数を示します。ファイルの内容、チャットのテキスト、秘密情報、絶対パスは表示せず、ネットワークには何も送りません。**JSON を書き出す** は、クリックしたときだけ同じレポートをファイルに保存します。スイッチは `$DSH_HOME/storages/dsh-composer-plus/diagnostics.json` にあります。
- **保護されたファイル：** リストとスイッチは `$DSH_HOME/storages/dsh-composer-plus/protected-files.json`（所有者のみのファイル）にあります。チェックが読むのは、各ファイルツール呼び出しのパス（とその実際のパス）だけで、ファイルそのものは読みません。
- **ブロックされたコマンド：** ルールとスイッチは `$DSH_HOME/storages/dsh-composer-plus/blocked-commands.json`（所有者のみのファイル）にあります。チェックが読むのは、各 `bash` と `pwsh` 呼び出しのコマンドテキストだけです。何も実行せず、何も送信しません。
- **シークレット入力：** 値は回答リクエストの中だけで、カードから（または Tether から、リクエスト本文を記録しないゲートウェイ経由で）Host に送られます。Host は値を `$DSH_HOME/storages/dsh-composer-plus/secrets/<ランダムな名前>` に書き込みます（フォルダ 0700、ファイル 0600）。プロジェクト、チャットの記録、ツール結果には何も書き込まれません。Host はそのチャットの後のツール結果で値を `[secret]` に置き換えるため、値をメモリに保持します。ファイルとこのコピーは、そのチャットのターンが終わったときと dsh の起動時に削除されます。スイッチは同じ場所の `secrets.json` にあります。エージェントがこのファイルを使って実行するコマンドは、そのコマンドの送信先に値を送れます。それがこの機能の目的です。
- **プロジェクトメモリー：** アシスタントがここにメモを保存するため、既定でオンです。**設定 → Composer Plus** でオフにできます。オフにした設定はそのまま残ります。**メモリーの自動提案** は、ターンの完了後にメモを保存することがあります。メモは `$DSH_HOME/storages/dsh-composer-plus/memory/` にある Markdown ファイル（所有者だけが読み書きできます）です。プロジェクトのフォルダーごとの `projects/<id>/`（`<id>` はフォルダーの実際のパスのハッシュで、`project.json` にフォルダーを記録します）、`global/`、`journal.jsonl`（各変更と、変更前後の行）、`reviewed.json`（チャットごとの旧バージョンのレビュー位置、現在は使われません）があります。プロジェクトのフォルダーには何も書き込みません。キー、トークン、パスワード、ID 番号のように見えるメモは拒否します。プロジェクトのメモはそのフォルダーの新しいチャットのシステムプロンプトに入るので、そのチャットのリクエストごとにモデルに送られます。スイッチは同じ場所の `memory.json` にあります。**メモリーを開く** は、**変更をプレビュー** を押すまで何も送りません。押すと、表示しているメモとあなたの文章を、ツールなしの 1 回のリクエストとして dsh の既定のモデルに送ります。変更は **適用** を押したときだけ書き込まれ、ジャーナルには `editor` と記録されます。Tether も同じルートでメモを読み、変更します。**メモリーのバージョン履歴**（既定でオン）は、保存のたびにその前のメモリーファイルのコピーを隣の `memory/history/` に残します（所有者のみのファイル、メモリーごとに最新 50 件）。モデルには何も送りません。**メモリーを AGENTS.md に書き出す** はモデルに何も送らず、**AGENTS.md に書き込む** を押したときだけ書き込みます。そのメモリーのプロジェクトフォルダー内の `AGENTS.md` だけを読み書きし（フォルダー内の通常のファイルのみ。フォルダーの外へ出るシンボリックリンクは通しません）、目印付きセクションだけを変更します。**古くなったメモリーのメモを探す** はモデルに何も送らず、何も書きません。プロジェクトフォルダー内のパスを realpath で確かめ（ファイルの中身は読みません）、`package.json` はフォルダー内の通常のファイルとしてだけ読み、そこで `git for-each-ref` を 1 回実行します。**このチャットではメモリーを使わない** は、オフにした各チャットを隣の `memory-chats.json` に保存します（所有者のみのファイル、最新 500 件）。そうしたチャットはモデルにメモリーを送りません。**メモリーの自動提案** 既定でオンです。プロジェクトメモリーがオンの必要があります。ターンが完了するたびに、チャット自身のモデルがあなたの書いた新しいメッセージを読み、長く役立つメモを最大 10 件、自動で保存します。ウィンドウは開かず、確認の質問も出ません。各メモには、元のチャットとメッセージへのリンクが付きます。新しいメモは最初は試行中です（**メモリーを開く** に **試行中** と表示されます）。以後のチャットのプロンプトにも `AGENTS.md` にも入りませんが、エージェントは `memory_recall` で見つけられます。別のチャットか別の日に同じことをもう一度言うと、長く残るメモになります。今後のルール（「これからは」など）は、すぐに長く残るメモになります。試行中のメモが間違っていると言うと、そのメモは削除されます。メモの確認、修正、削除には **メモリーを開く** を使います。この機能は設定 → Composer Plus でオフにできます。読むのは、メインチャットであなたが書いた新しいメッセージだけです。小さな Python チェック（`memory-candidates.py`）が、長く続く事実を含みうるメッセージを選びます。Python 3 がないか、そのようなメッセージがなければ、呼び出しはありません。モデルは、そのメッセージとプロジェクトおよび全体のメモを、ツールなしの 1 回の呼び出しで受け取ります。キーやパスワードを含むように見えるメッセージ、分岐でコピーされた履歴、撤回したメッセージ、エージェントの返信、Damon からのタスクは送信しません。
- **バックアップ：** データがマシンの外に出ることはありません。アーカイブは dsh のホームの `backups` フォルダー、つまり `~/.dsh/backups` に保存されます（所有者のみのファイル。アーカイブにこのフォルダーは含まれません）。シークレットはアーカイブに含まれません。認証情報ファイル（`.credentials.yaml`、`.env`）、鍵ファイル（`.pem`、`.key`、`.p12`、`.pfx`）、yml ファイル内の token、secret、password、API キーの設定の値はマスクされます。それらの実際のコピーは、同じフォルダーの `composer-plus-vault/<archive>/`（所有者のみ）に、このコンピュータ上にだけ残ります。**別のコンピュータ用** は vault をコピーしません。それらのシークレットは、移行先でもう一度入力してください。チャットのログ、設定、dsh のホームのその他の内容は、そのままアーカイブに入ります。`$DSH_HOME` そのものと同じように、フォルダーを非公開にしておいてください。バックアップは `O_NOFOLLOW | O_NONBLOCK` でファイルを読み取ります。シンボリックリンクはリンクとして保存し（リンク先はたどりません）、FIFO やデバイスはスキップします。自動バックアップのスイッチと設定は `$DSH_HOME/storages/dsh-composer-plus/auto-backup.json` に、レスキューコンソールのスイッチは `rescue-console.json` に保存されます。dsh の実行中は、`running/host-<pid>.json` が各 dsh プロセスを示します（レスキューコンソールはこれらを読み取り、復元を拒否します）。
- **レスキューコンソール：** ターミナルのメニューです。ネットワークポートは開きません。復元は、dsh のホームの隣にある新しいフォルダーにだけ書き込みます（ファイルは `O_EXCL | O_NOFOLLOW` で書き込み、シンボリックリンクは最後に作成し、たどりません）。安全でない名前（`..`、絶対パス）、デバイスや FIFO、複数の最上位フォルダー、リンクの下のエントリーを含むアーカイブは拒否します。

## トラブルシューティング

- **macOS で通知が届かない：** システム設定 → 通知 → DeepSeek Harness で通知を許可します。通知を画面に残すには、「通知パネル」を選びます。
- **dsh のアップデート後に、▶、キューのハンドル、プロジェクトの状態、最近のプロジェクトのオプション、すべてのプロジェクトを折りたたむ、パスをコピー、プロジェクトの検索ボックス、次のメッセージの予測、入力中の補完、このチャットで許可、または右クリックが表示されない：** これらの機能は、dsh の現在の HTML に取り付けています。dsh にはまだ、これらを置く場所（スロット）がないためです。dsh がそのマークアップを変更すると、これらの機能は自動で非表示になります。ほかの部分が壊れることはありません。[issue](https://github.com/furkancak1r/dsh-composer-plus/issues) を作成してください。
- **「アップデートに失敗しました」または「npm からインストールされていない」と表示される：** ローカルフォルダーからリンクしたコピーや、名前を変更したコピーは、自分自身をアップデートできません。設定 → プラグインから `dsh-composer-plus` を再インストールしてください。それ以外の場合、メッセージには pnpm のエラーの 1 行目が表示されます。**アップデートを確認** で再試行できます。
- **モバイル接続で、ゲートウェイが動作していないと表示される：** 「no IPv4 address on en0」は、この Mac に Wi-Fi／Ethernet のアドレスがないことを意味します。「EADDRINUSE」は、別の dsh（または別のアプリ）がポート 19390 または 19391 を使っていることを意味します。モバイル接続を実行できる dsh は、一度に 1 つだけです。
- **モバイル接続、再起動後に再開、または内容検索に「dsh を再起動してください」と表示される：** dsh の実行中にプラグインがアップデートされました（内容検索の場合は、スイッチを変更したときにも表示されます）。新しい状態は、再起動後に読み込まれます。
- **検索でタイトルしか見つからない：** 原因は次のいずれかです。内容検索がオフになっている。内容検索をオンにした後、またはプラグインをインストールした後に、dsh を再起動していない。その単語がツールの出力にしかない（「[制限事項](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/limits/ja.md)」を参照）。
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
- **リリース直後にインストールが失敗する：** バージョンを指定してください（`dsh-composer-plus@1.59.0`）。上のインストールの注記を参照してください。
- **今すぐバックアップ で「別のバックアップ操作を実行中です」と表示される：** 別の dsh のウィンドウ、またはレスキューコンソールで操作が実行中です（どちらも、バックアップフォルダーのロックファイル `.composer-plus.lock` を共有します）。完了するまで待ってください。実行中の操作がない場合は、次のクリックで、終了したプロセスのロックを引き継ぎます。
- **レスキューコンソールで「dsh is running」と表示される：** まず dsh を終了してください。dsh が本当に閉じている場合、メッセージに示されたファイルはクラッシュで残ったものです。そのファイルを削除して、もう一度試してください。
- **復元の後に dsh が起動しない、またはプラグインが見つからない：** プロファイルのプラグインパッケージを、もう一度インストールする必要があります。レスキューコンソールが、復元の後にこれを提案します。または、コンソールが一覧表示する `$DSH_HOME/profiles/` の下の各フォルダーで `pnpm install` を実行してください。vault に入っていなかったシークレット（別のコンピュータ）は、もう一度入力する必要があります。コンソールがそれらを一覧表示します。

- **ゴールの継続** は、ラウンドが終了し、ゴールがまだアクティブで、実行中のターンがない場合にのみゴールを再準備します。新しいイベントを生まないラウンドは数回の試行後に停止します。既定でオンで、ホストが goal-continue.json に保持します。

## 制限事項

各機能の既知の制限事項は別のページにあります：[制限事項](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/limits/ja.md)。

## よくある質問

### マージ後も作業ツリーが残るのはなぜですか？

**マージ済みのワークツリーを整理** — 初期設定はオフです。有効化後に Composer Plus が作成した作業ツリーとローカルブランチだけが対象です。新しいコミットが追加され、その先端がチェックアウト中の main の履歴に入ると、変更のないツリーとブランチを自動で取り除きます。復旧用コピーはローカルに残ります。スカッシュでは先端のコミットが main の履歴に入らない場合があります。使用中、ローカルファイルがある場合、作成元が不明な場合も整理を見送ります。リモートブランチやシェル権限の変更、モデルの呼び出しはありません。

### 再起動後にジョブがブロックされたのはなぜですか？

操作が反映されたか確認できない場合、dsh は再実行を止めます。履歴と対象のチャットまたはタスクを確認してください。タスク作成には有効な PDOS とルートが一致する唯一のプロジェクトが必要です。永続ジョブをオンにしても新しいプロンプトは許可されません。

### ログイン時の起動をオンにしてもすぐに dsh が開かないのはなぜですか？

次回のログインから有効になります。すぐに別のインスタンスが起動することはありません。

### ウォッチャーがアクションをスキップしたのはなぜですか？

休止時間帯、実行時間帯、残り回数を確認してください。ワークスペース、監視対象、キー、イベントが同じなら失敗時も一度だけ計上します。タスクには有効な PDOS とルートが一致する唯一のプロジェクトが必要です。計画作成では新しいチャットで `/plan` が成功した場合のみ、変更を加えずに計画を提案するよう依頼します。

**Damon のパネルに以前の項目が表示されないのはなぜですか？** 「すべてのプロジェクト」を選ぶと、プロジェクトが未設定の古い項目を確認でき、全体の承認操作も行えます。ボードと Damon はプロジェクトの選択を共有します。選択中のプロジェクトが削除されると、別のプロジェクトか「すべてのプロジェクト」を自分で選ぶまでボードは空のままで、タスクを作成できません。「今日」はボードの選択に従います。所属が不明なタスクは「すべてのプロジェクト」で確認できます。

### PDOS が再試行を制限するのはなぜですか？

送信結果が不明なら、まず関連チャットを確認してください。依頼が届いた可能性があります。再試行には直近の実行でのチェック失敗の記録とエージェントの停止が必要です。自律レベル 3 以上では、PDOS は準備済みのタスクをすぐに確認し、ブロック中のものを飛ばして独立したプロジェクトフォルダで最大 2 件を並行して自動開始できます。同一または入れ子のフォルダでは順に実行します。

### タスクがキューに残るのはなぜですか？

デスクトップで「キューの自動確認」をオン（既定）のままにし、プロジェクトで絞り込んで入力欄を空にします。自分に割り当てられた対象カードで「アシスタントに任せる」を選び、2 分間の許可が有効なうちに下書きをそのまま送信します。Damon の追加ターンや開始の再承認なしで、プロジェクトのチャットが直接始まります。手入力のコマンドとモデルのツール権限は変わりません。チャットは読み取り専用の制限を維持し、承認を求めます（ask）。期限切れやエラーの場合は再試行の前にタスクを確認してください。Tether は通常のチャットで下書きを送信します。

オンの間、Damon の新しい対象項目はリマインダーなしで自動的にキューに入ります。バッチは最大 8 件の正確なタスクを開始し（プロジェクトは branch:true 付き chat_new、未割り当ては subagent）、キューが正確に許可した呼び出しについて Composer Plus 自身の確認カードだけを省略します。ライブデプロイに見える項目は対象外で、引き続き明示的な承認が必要です。プロジェクトがある場合は `Queue: [workspaceId] title` の形式でワークスペース ID と正確なタイトルを送ります。未割り当ての場合は `Queue: title` を使います。別のプロジェクトに同じタイトルがある場合はワークスペースを指定してください。対象が曖昧な場合はスキップします。対象の各タスクで開始を試みるのは最大 1 回です。dsh の承認は引き続き必要です。開始の試行は完了を意味しません。確認を停止すると待ち行列は空になりますが、開始済みの作業は元に戻りません。

**DeepSeek Harness に変更／git diff のパネルを追加するには？** `dsh-composer-plus` をインストールし、右サイドバー → `+` → **変更** を開きます。

**Tinder のカードをスワイプするように、dsh にプロジェクトの機能を提案してもらえますか？** はい。右サイドバー → `+` → **機能のアイデア** → **機能を提案** を開きます。右にスワイプすると、その機能を計画する新しいチャットを開始します。**▶ すぐに実装** をクリックすると、計画なしでその機能をすぐに実装するチャットを開始します。左にスワイプすると、スキップします。

**dsh のサイドバー検索で、タイトルだけでなく、メッセージ内の単語からチャットを探せますか？** はい、**内容検索**（既定でオン）で探せます。プラグインをインストールした後に dsh を 1 回再起動し、**ワークスペース** の横の虫眼鏡を使ってください。一致したチャットには、その単語の前後のテキストが表示されます。

**OpenCode や Claude Code のように、ターンを取り消してプロンプトを編集できますか？** はい、**ターンのロールバック** でできます。メッセージの **↶** をクリックし、**チャットとファイル** を選びます。入力欄に戻ったテキストを編集して、送信してください。

**チャットをアーカイブではなく、削除できますか？** はい、**チャットを削除** でできます。**…** → **削除…** を選びます。履歴はゴミ箱に移動するため、間違えても元に戻せます。

**チャットがどのプロジェクトのものかを確認するには？** 入力欄の下の行を見てください。**入力欄にプロジェクト名**（既定でオン）が有効なら、行の先頭にプロジェクト名が表示されます。ポインターを合わせると、フォルダーのパスが表示されます。

**dsh の入力欄で ↑/↓ のメッセージ履歴を使うには？** このプラグインをインストールしてください。空の入力欄で `↑` / `↓` を押すと、送信済みのメッセージを順に呼び出せます。dsh 0.2.3 以降では dsh 自身が `↑` / `↓` で以前のメッセージを呼び出すため、そこでは **入力履歴** は既定でオフです。これらのキーを Composer Plus に処理させたい場合だけ、**設定 → Composer Plus** でオンにしてください。

**「continue」と入力せずに、停止または失敗した dsh のターンを続行するには？** このプラグインを入れると、停止、失敗、または途中で切れたターンの後に、送信ボタンが **▶** に変わります。1 回クリックすると、ターンを再開します。

**dsh を終了して再び開いたとき、実行中だったチャットは続行しますか？** 自動では続行しません。dsh はそのようなターンを中断済みとして記録し、待機します（目標も `/goal resume` を待ちます）。**設定 → Composer Plus → 再起動後に再開** は既定でオンです。dsh の終了時に作業中だったチャットが、次の起動時に自動で続行します。止めるには、そこでオフにします。

**予測はどのモデルが書きますか？** **設定 → Composer Plus → 次のメッセージの予測 → モデル** で選んだモデルです。一覧は dsh 自身のモデルの一覧です。**dsh の既定** は、dsh の既定のモデルに従います。選んだモデルが dsh の一覧からなくなった場合、予測には既定のモデルを使います。**入力中に補完** には専用の **モデル** メニューがあります。**次のメッセージの予測と同じ**（既定）は予測のモデルに従います。ほかのモデルを選ぶと、そのモデルは補完だけに使われます。そのモデルが dsh の一覧からなくなった場合、補完には予測のモデルを使います。

**Roo Code や Augment の Enhance prompt ボタンのように、送信前に dsh でプロンプトを改善できますか？** はい、**プロンプトを改善**（既定ではオン）でできます。大まかな依頼を入力し、モデルメニューの横にある魔法の杖をクリックします。このチャットとプロジェクトをコンテキストとして、あなたの言語でテキストを書き直します。送信はしません。`Cmd/Ctrl+Z` または **改善を元に戻す** で元のテキストに戻ります。モデルは **設定 → Composer Plus → プロンプトを改善 → モデル** で選びます。

**ループエンジニアリングの検証ループのように、エージェントが自分の作業を自分で完了扱いにしないようにできますか？** はい、**目標チェック**（既定ではオン）でできます。`/goal` で目標を開始します。エージェントが目標を完了したと言うと、プロジェクトのテストが実行され、独立したモデル呼び出しがチャットと照らし合わせて目標をチェックします。どちらかが失敗すると、目標は開いたままになり、エージェントが理由を読みます。目標の下の **目標チェック** の行にある **編集** で、独自のテストコマンド、時間制限、トークン制限を設定できます。

**DS Bot のメモリーのように、エージェントがチャットをまたいで好みを覚えておけますか？** 既定でオンです（アシスタントがここにメモを保存します）。**設定 → Composer Plus** でオフにできます。オフにした設定はそのまま残ります。**メモリーの自動提案** は、ターンの完了後にメモを保存することがあります。新しいチャットは保存済みのプロジェクトメモを読みます。エージェントに何かを覚えるように頼むと、すぐに保存します。メモを見たり変えたりするには、同じ行の **メモリーを開く** を押して、変更する内容を書いてください。

**自分や AI がメモリーを間違って変更しました。前のメモを戻せますか？** はい、**メモリーのバージョン履歴**（既定でオン）で戻せます。**メモリーを開く** でプロジェクトを選び、**履歴** を押します。変更前のバージョンを選ぶと戻る内容が表示されるので、**復元** を押します。

**プロジェクトメモリーをチームや他のエージェントツールと共有できますか？** はい、**メモリーを AGENTS.md に書き出す**（既定でオン）でできます。**メモリーを開く** でプロジェクトを選び、**AGENTS.md に書き出す** を押します。差分を確認して **AGENTS.md に書き込む** を押し、ファイルをコミットします。

**長いチャットから何を残すかを AI に提案してもらえますか？** **メモリーの自動提案** 既定でオンです。プロジェクトメモリーがオンの必要があります。ターンが完了するたびに、チャット自身のモデルがあなたの書いた新しいメッセージを読み、長く役立つメモを最大 10 件、自動で保存します。ウィンドウは開かず、確認の質問も出ません。各メモには、元のチャットとメッセージへのリンクが付きます。新しいメモは最初は試行中です（**メモリーを開く** に **試行中** と表示されます）。以後のチャットのプロンプトにも `AGENTS.md` にも入りませんが、エージェントは `memory_recall` で見つけられます。別のチャットか別の日に同じことをもう一度言うと、長く残るメモになります。今後のルール（「これからは」など）は、すぐに長く残るメモになります。試行中のメモが間違っていると言うと、そのメモは削除されます。メモの確認、修正、削除には **メモリーを開く** を使います。この機能は設定 → Composer Plus でオフにできます。

**すべてのチャットをカンバンボードで見て、そこから新しいチャットを開始できますか？** はい、**タスクボード**（既定でオン）で可能です。左サイドバーで開きます。各チャットは、**作業中**、**レビュー**（あなたを待っています）、**完了** のいずれかの列のカードになります。**新しいタスク** はプロジェクトで dsh の新しいチャットを開き、最初のメッセージを送るとボードに戻ります。オレンジのカードで **回答** をクリックすると、チャットを開かずに回答できます。**完了** の **すべてクリア** は、先に確認してから、読んだ終わったカードをボードから外します。**元に戻す** と **外したカード (N)** でカードを戻せます。チャットは dsh に残ります。

**リマインドしてくれて、ほかのチャットも管理してくれる個人アシスタントのチャットを使えますか？** はい、**アシスタント**（既定でオン）で可能です。左サイドバーの Damon をクリックします。dsh のスケジュールされたタスクでリマインダーを設定し、Web を検索し、チャットを一覧表示して読みます。チャットへのメッセージ送信と、チャットの開始、停止、アーカイブは、あなたが承認した後にだけ行います。例外は 2 つあります。**キューの自動確認**（既定でオン）はキューのタスクを自分で開始し、dsh のアクセスモード「自動認可レビュー」（自動レビュー）では自動レビューが判断します。プロフィールは、そのプロジェクトメモリーのトピック「profil」に保存してください。

**アシスタントをチャット一覧から外して、ボットのように使えますか？** はい。**アシスタントをチャットと分ける** は、そのチャットをサイドバーの一覧から外し、状態を Damon の行に表示します（あなたを待っている間はオレンジ色）。**アシスタントはメッセージのみ** は、作業ステップを非表示にします。**常に手が空いたアシスタント** は、長めのステップをすべてバックグラウンドのサブエージェントに任せるので、アシスタントはすぐに答えます。**アシスタントからチャットのお知らせ**（既定でオン、トークンを使います）は、ほかのチャットが完了したとき、失敗したとき、またはあなたを待っているときに、アシスタントが知らせます。**設定 → Composer Plus** でオフにできます。既定（**自動化のみ**）では、スケジュールされたタスクが開始したターンだけを（あなたが始めたチャットの中のターンも含む）、サブエージェントの報告と同じように、そのターンが終わるたびに知らせます。すべてのチャットについて知るには、**お知らせの対象** で **すべてのチャット** を選んでください。

**dsh-backup のように、dsh でチャットや設定をバックアップできますか？** はい。**設定 → Composer Plus → バックアップ → 今すぐバックアップ** を使います。同じ形式のアーカイブを `~/.dsh/backups` に書き込みます。dsh を終了している間に、`~/Desktop/dsh-backups` フォルダー全体（dsh-backup がシークレットを置く `vault/` フォルダーを含む）を、[バックアップの制限事項](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/limits/ja.md)にあるとおり `~/.dsh/backups` に移すと、dsh-backup のアーカイブも表示され、復元できます。その後、dsh-backup を削除してください。dsh-backup は dsh のホーム全体をアーカイブするため、そのアーカイブに Composer Plus のアーカイブもすべて含まれてしまいます。定期的にバックアップするには、**自動バックアップ** をオンにしてください。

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

**メッセージの全文や一部を引用するには？** **返信で引用** 自分のメッセージや AI の最終回答の下にある引用ボタンで、カーソル位置に全文を挿入できます。一部だけなら、範囲を選んで「引用」を押すか、右クリックで「コピー」または「引用」を選びます。

**ホイールで拡大せずリストが動くのはなぜですか？** 長いリストはスクロールすると他のカードが見えます。拡大・縮小には背景でホイールを回すか、+ と − を使います。

**ファイルの特定の行をエージェントに示すには？** 右サイドバーでファイルを開き（**ワークスペースのファイル**）、行を選択して、選択範囲の上の **引用** をクリックします（**ファイルプレビューから引用**、既定でオン）。入力欄にパスと行番号（例：`src/login.js:2-3`）、そしてコードブロックとしての行が入ります。その下に質問を書きます。

**エージェントの作業を止めずに何か質問できますか？** 質問を入力し、入力欄の **サイドチャットで質問** をクリックします（**サイドチャット**、既定でオン）。チャットの読み取り専用コピーが答え、その間もチャットは作業を続けます。サイドチャットで **持ち帰る** を押すと、回答がチャットの入力欄に入ります。

**エージェントの差分で何を変えるべきか伝えるには？** **変更パネル** でファイルの差分を開き、行の **+** をクリックしてメモを書きます（**差分メモ**、既定でオン）。次に **入力欄に送る** をクリックすると、ファイル、行番号、行と一緒にメモが入力欄に入ります。

**1 つのチャットで、自動レビューが同じツールについて何度も確認しないようにするには？** 承認カードの **このチャットで許可** をクリックします。対象は、そのチャットのその特定のツールだけで、既定では 1 時間有効です。許可は、ヘッダーのチップから取り消せます。時間は **設定 → Composer Plus → このチャットで許可** で変更できます。

**iPhone をなくしました。その iPhone が Mac に接続できないようにするには？** サイドバーの左下にある **モバイル接続** をクリックし、その iPhone の横にある **Remove** をクリックします。その iPhone の鍵はすぐに使えなくなります。再び接続するには、Mac で承認する新しいペアリングが必要です。

**もう一方の Mac のチャットを、この Mac で続けるには？** もう一方の Mac で **設定 → Composer Plus → リモートコンピュータ** と **ほかのコンピュータからこの Mac を開けるようにする** をオンにし、**ペアリングリンクを作成** をクリックして、リンクをコピーします（たとえば AirDrop やメモで、自分に送ります）。この Mac でも **リモートコンピュータ** をオンにし、左サイドバーの選択メニュー（ブランド名の下、**新しいセッション** の上）で **コンピュータを追加…** を選び、リンクを貼り付けて、**名前** を入力し、**接続** をクリックします。次に、もう一方の Mac で **承認** をクリックします。以後は、選択メニューでそのコンピュータの名前をクリックします。そのコンピュータがこのウインドウ全体に表示されます。戻るには、同じ場所で **この Mac** をクリックします。その間も、この Mac のチャットは動き続けます。

**Face ID で Tether をロックできますか？** はい。Tether で「Settings → Privacy → Lock with Face ID」をオンにします。すると Tether は、開いたときと、アプリに戻ったときに Face ID（またはパスコード）を求めます。

**dsh のサイドバーに、今日使ったプロジェクトだけを表示するには？** サイドバー → 表示オプション（スライダーのアイコン）→ **過去 2 時間以内にアクティブ** を選びます。もう一度選択すると、すべてのプロジェクトを表示します。

**dsh でプロジェクトのフォルダーパスをコピーするには？** サイドバーでプロジェクトを右クリック → **パスをコピー** を選びます。

**dsh のサイドバーでプロジェクトを常に上に表示するには？** サイドバーでプロジェクトを右クリック → **プロジェクトをピン留め** を選びます。ピン留めしたプロジェクトはすべて、ピン留めされていないすべてのプロジェクトとグループの上に表示されます（**ワークスペースのツリー** ではグループ内のピン留めしたプロジェクトはグループ内でも先頭に残り、先頭の複製にはグループ名が付きます）。**プロジェクトのピン留めを解除** で元の位置に戻ります。dsh 0.2.0 と 0.2.1 では、右クリックまたは Shift+F10 で Composer Plus メニューを開きます。0.2.2 以降は dsh 標準のプロジェクトメニューを使います（… からも開けます）。**アシスタントのステータスパネル**を有効にすると、先頭の複製にもプロジェクトの会話ボタンが表示されます。

**dsh のサイドバーで、すべてのプロジェクトを一度に折りたたむには？** 表示オプション（スライダーのアイコン）の横にある、折りたたみのボタンをクリックします。このボタンは、少なくとも 1 つのプロジェクトが開いているときに表示されます。

**dsh のタスクが完了したときや承認が必要なときに、macOS／Windows の通知を受け取るには？** **バックグラウンド通知** をオン（既定）のままにしてください。そのうえで、OS の設定で DeepSeek Harness の通知を許可します。

**質問をしているチャットを dsh が自動で開くことはできますか？** はい、**操作がないときに待機中のチャットを開く**（既定でオン）を使います。チャットが回答、承認、計画のレビューを待っていて、dsh を 30 秒間操作しないと、dsh がそのチャットを開きます。まだ読んでいないターンを完了したチャット（緑色の点）も、オレンジ色のチャットの後に同じように開きます。入力中、スクロール中、マウスを動かしている間は待ちます。

**自分を待っている次のチャットにすぐ移動できますか？** はい、**次の待機中のチャット**（既定でオン）を使います。`Cmd+Shift+E`（Windows と Linux では `Ctrl+Shift+E`）を押すか、サイドバーのヘッダーにある数字付きのボタンをクリックします。質問や承認を待っているチャットが先で、その後にまだ読んでいないターンを完了したチャットが続きます。

**エージェントの選択肢に 1 回のクリックで答えられますか？** はい、**選択肢ボタン**（既定でオン）を使います。回答が「選択肢」のリストで終わるとき、その下のボタンをクリックします。ボタンは「Option N: …」をあなたのメッセージとして送信します。エージェントの質問カードでは、1～9 キーを押します。

**エージェントの承認文を入力せずに送れますか？** はい、**承認ボタン**（既定でオン）を使います。エージェントが書面の承認を必要とするとき、その文を `onay` ブロックに書きます。回答の下の **承認** をクリックすると、その文がそのままあなたのメッセージとして送られ、自動レビューはそれをあなたからのものとして扱います。 1 つの回答には `onay` ブロックを最大 5 つ書けます。安全な文が 2 つ以上あるときは各文がチェックボックスになり、最初はすべてチェックされています。1 回のクリックでチェックした文だけを 1 つのメッセージで送り、各文にそれぞれの `onay-jetonu` 行が付きます。トークンを含めたメッセージ全体は最大 500 文字です。チェックがない、選択が無効、またはこの上限を超えるときは送信が無効になり、短い注記が理由を示します。安全なブロックが 1 つなら従来のボタンを保ちます。本番デプロイ、本番データベースまたは SAP への書き込み、リリースまたは公開、削除、特定の人へのメッセージは、独立したブロックとボタンを保ちます。グループ化の規則は語彙による意図的に広い判定なので、疑わしい文も単独のままです。制限: ローカルの自動レビューのトークン読み取りは、人が入力したメッセージでトークン行を 1 行だけ受け入れます。生成されたトークンは人が入力したメッセージ由来ではないため、レビュアーが受け入れるかは未確認で、`NOT FOUND` になる可能性があります。

**DeepSeek Harness のインターフェースを、トルコ語、スペイン語、日本語などに切り替えるには？** 設定 → Composer Plus → **アプリケーションの言語** で切り替えます。

**iPhone から dsh を使うには？** `tether/ios` から Tether アプリをビルドし（Xcode）、**設定 → Composer Plus → モバイル接続（iPhone）** をオンにします。左下の **モバイル接続** をクリックし、QR コードを読み取って（iPhone のカメラまたは Tether の **Scan code**）、**Connect** をタップし、**Approve** をクリックします。外出先では、両方のデバイスで Tailscale を使ってください。

**新しいセッションを常に同じプロジェクトで開くには？** 設定 → Composer Plus → **新しいセッションの既定のワークスペース** → **新しいセッションを開く場所** → プロジェクトを選びます。ほかのプロジェクト横の `+` は引き続きそのプロジェクトを開きます。

**1 つのプロジェクトの複数の機能を、それぞれ専用のブランチで同時に進めるには？** **チャットごとのブランチ** を使います。新しいチャットの画面では、ブランチのボタンに既定で **新しいブランチ** が表示されます。最初のメッセージを送信します。各チャットに専用のブランチと worktree フォルダーができ、`.worktreeinclude` に書かれていれば `.env` や `node_modules` もコピーされます。チャットのヘッダーに、今いるブランチが表示されます。

**サイドバーにプロジェクトの各ブランチを表示し、エージェントがブランチを作成したときにチャットを移せますか？** はい、**ワークスペースのツリー内のブランチ**（既定ではオフ）で可能です。設定 → Composer Plus でオンにし、dsh の **表示オプション** → **ワークスペースのツリー** を選びます。`<project>/.worktrees/` に worktree がある各ブランチが、そのプロジェクト内に表示されます。プロジェクトフォルダーのエージェントにブランチを作成してそこで作業するよう頼み、フォルダーに未コミットの変更がなければ、チャットは自動でブランチに移ります。ブランチのフォルダーを削除すると一覧から消え、そのチャットは **グループなし** に移ります。

**iPhone から写真を送れますか？** はい。Tether のチャットで、メッセージ欄の横の **+** → Camera、Photos（最大 4 枚）、または Paste image をタップします。写真はメッセージの添付ファイルとして Mac のチャットに届くため、モデルはそれを見ることができます。

**モデルに再度問い合わせずに、dsh が次のコマンドを実行できますか？** はい、**計画済みステップ**（既定でオン）を使います。設定 → Composer Plus でオフにできます。モデルは次のコマンドを条件付きで計画できるようになり（例：「ビルドが通ったらテストを実行」）、結果が条件を満たすと、Composer Plus がモデルを呼び出さずにそのステップを実行します。承認とサンドボックスはそのままです。

**エージェントは作業の途中で、より強いモデルに相談できますか？** はい、**アドバイザーモデル**（既定ではオフ）を使います。設定 → Composer Plus でオンにして、その **モデル** を選びます。エージェントは判断が難しい場面でツール `advisor` を呼び出せるようになり、選んだモデルがチャットを読んで同じターン内に答えます。1 つのチャットで使える回数は少なめです（既定は 3 回）。

**トルコ語スキルはどこから来ていて、削除できますか？** GitHub の [yucezerey/turkish-anti-ai-skill](https://github.com/yucezerey/turkish-anti-ai-skill)（MIT）から来ています。Composer Plus は **アプリケーションの言語** が Türkçe のときだけインストールし、Markdown ファイルだけを残し、スクリプトは実行しません。削除するには、設定 → Composer Plus で **トルコ語スキルパック** をオフにします。スキルとダウンロードしたコピーはすぐに消えます。

**Composer Plus のバグを報告したり、機能をリクエストしたりするには？** 設定 → Composer Plus → **issue を報告…**（またはチャットの **…** メニュー → **Composer Plus の issue を報告…**）を開きます。種類を選び、自分の言語で内容を書いて、**下書きを書く** をクリックします。英語の下書きを確認してから、**issue を作成** をクリックします。

**散らかったコードベースをエージェントに整理させるには？** チャットで `/untangle-codebase` と入力します（**コードベースを整理**、既定でオン）。必要なら範囲を続けて書きます（例：`/untangle-codebase src/api`）。エージェントはまずコピー、隠れた結合、不要なラッパー、使われていないコード、特別処理を一覧にし、目標として修正してから、サブエージェントでもう一度確認します。作業が専用のブランチに残るように、**チャットごとのブランチ** のチャットで開始してください。

**デスクトップアプリで使えますか？** はい。設定 → プラグイン → **プラグインを追加** → `dsh-composer-plus` でインストールします。dsh 0.2.2-rc.5、0.2.3-alpha.2、0.2.3-alpha.3、0.3.0-rc.2、0.3.0-rc.5、0.4.0-alpha.1（Web）でテストしています。デスクトップアプリはこのバージョンではテストしていません。

**Composer Plus はプロジェクトの指示ファイルをチェックしますか？** はい、**指示ファイルのチェック**（既定ではオフ）で行います。**設定 → Composer Plus** でオンにしてプロジェクトを選びます。ルートの `AGENTS.md`、`CLAUDE.md`、`AGENTS.local.md`、`CLAUDE.local.md` を読み、ファイルに書かれたコマンドは実行しません。見つからない npm/pnpm/yarn/bun スクリプト、コード断片内の存在しない相対パス、壊れた相対インポート、200 行を超えるファイル、DSH の 65,536 バイトのプロジェクト上限を超える生の UTF-8 合計サイズ、DSH が無視する `@path` 行を報告します。制限：読むのはこれら 4 つのルートファイルだけです。シンボリックリンクは、リンク先がプロジェクト内の通常ファイルのときだけ読みます。それ以外のシンボリックリンクと FIFO はスキップします。相対パスと `package.json` で宣言されたスクリプトだけを調べ、判断できないパスやコマンドは報告しません。デスクトップのみ、読み取り専用です。

**ルールや指示ファイルが失われたときに警告してもらえますか？** はい、**失われたルールの警告**（既定でオン）で行います。**設定 → Composer Plus** の **失われたルールの警告** でプロジェクトを選びます。最後のコミットと現在のファイルだけを読み取り専用で比較し、HEAD にあった `AGENTS.md` や `CLAUDE.md` が今は存在しない場合、または `.claude/settings.json` や `.claude/settings.local.json` の allow/ask/deny ルールが消えたか弱くなった場合に警告します。チェックを止めるにはその行のスイッチをオフにします。保存した選択は再読み込み後も残ります。制限：古いコミットや別のブランチは調べません。ルールはテキストと厳しさだけで比較します。読める git 履歴がないフォルダーは警告ではなく注記を表示します。デスクトップのみです。

**レビューが通らなかったとき、Composer Plus はマージを止めますか？** はい、**レビューロック**（既定ではオフ）で止めます。**設定 → Composer Plus** でオンにします。タスクに after_review のマージ行があるチャットでは、Host が直接のレビュー担当サブエージェントの実行前後にプロジェクトのツリーを記録し、その最終判定を読み取ります。レビュー担当がファイルを 1 つも変更せず、明確な判定（review-guard の指摘なしの文、review-guard の指摘行、または `Verdict: ready`）を出したときだけ、main へのマージや push が実行されます。それ以外ではコマンドは実行前に拒否され、モデルは理由を読んでターンを終え、2 回目のレビューは始まりません。同じコマンドを再び許可するにはその行のスイッチをオフにします。P0、P1、P2 の指摘のあとは、そのレビューより後のコミットがファイルを変更し、プロジェクトのテストゲートがオンのときだけマージが実行されます。2 回目のレビューは不要です。制限：レビュー担当のフォルダーで git が見えるファイルだけを見るため、git 外の外部エディターでの編集（無視されたファイルなど）は対象外です。git エイリアス、シェル変数、ほかのツールや API、テキスト解析が扱わないコマンド形式は、コマンドのテキスト検査を回避できます。スイッチがオンのときに始まった直接の after_review サブエージェント実行だけが対象で、別ブランチへのマージや push、別のプログラムによるマージはゲートを通りません。デスクトップのみです。

**main へのマージ前に、Composer Plus でプロジェクトのテストを実行できますか？** はい、**テストゲート**（既定ではオフ）でできます。**設定 → Composer Plus** でオンにします。チャットまたはそのサブエージェントが `main` か `master` にマージまたは push する前に、Host がまったく同じファイルを持つクリーンな作業ツリーでプロジェクトのテストコマンドを実行します。マージはテストが成功した後にだけ実行され、チャットにコマンドと終了コードが表示されます。そこでは、プロジェクトごとにテストコマンド、時間制限、**テストなしでマージ** を設定できます。テストコマンドのないプロジェクトは、どちらかを設定するまで main にマージできません。制限：このコンピューターの bash と pwsh の呼び出しだけを読むため、別のプログラム、SSH、github.com でのマージは見えません。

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
