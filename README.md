# dsh-composer-plus — Composer Plus for DeepSeek Harness

<div align="center">

[![npm](https://img.shields.io/npm/v/dsh-composer-plus)](https://www.npmjs.com/package/dsh-composer-plus)
[![test](https://github.com/furkancak1r/dsh-composer-plus/actions/workflows/test.yml/badge.svg)](https://github.com/furkancak1r/dsh-composer-plus/actions/workflows/test.yml)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

**English** · [中文](README.zh.md) · [Türkçe](README.tr.md) · [Español](README.es.md) · [Português (Brasil)](README.pt-BR.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Bahasa Indonesia](README.id.md) · [Tiếng Việt](README.vi.md) · [हिन्दी](README.hi.md)

Codex-style quality-of-life features for the [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (dsh) desktop and web UI: a Changes panel, swipe-card feature ideas, sidebar search in message text, turn rollback with file restore, chat deletion to the Trash, the project name under the composer, project status in the sidebar, input history, a plan-mode shortcut, one-click Continue, resume running chats after a restart, queue drag-and-drop, session deeplinks, chat export as Markdown, per-chat Auto Review grants, background notifications, the Damon assistant chat, a task board for chats, project memory, iPhone access with the Tether app and automatic updates.

**In one line:** a single DeepSeek Harness plugin (npm `dsh-composer-plus`, shown as **Composer Plus** in Settings → Plugins) that adds a git Changes panel, Tinder-style feature idea cards, sidebar search that also finds words in messages, ↶ turn rollback (chat only, or chat and files), Delete chat, the project name under the composer, ↑/↓ input history, a Shift+Tab `/plan` toggle, one-click ▶ Continue, Resume after restart, drag-and-drop queue reordering, Copy session link, Export as Markdown, Auto Review “Allow for this chat”, background notifications, the Damon assistant chat, a task board for chats, project memory, iPhone access (Mobile connect, Tether app), 11 extra interface languages and automatic updates.

<p align="center"><img src="docs/images/hero.webp" width="820" alt="DeepSeek Harness with Composer Plus: the running project shows a spinner in the sidebar and the Changes panel shows a git diff"></p>
<p align="center"><img src="docs/images/damon.webp" width="820" alt="Damon chat with its status panel (demo data)"></p>

</div>

<!-- BEGIN GENERATED CONTENTS: the links follow the headings of this file; run npm run build:readme -->

## Contents

- [Install](#install)
- [Features](#features)
- [Settings](#settings)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [Compatibility](#compatibility)
- [Privacy and security](#privacy-and-security)
- [Troubleshooting](#troubleshooting)
- [Limits](#limits)
- [FAQ](#faq)
- [Development](#development)
- [License](#license)

<!-- END GENERATED CONTENTS -->

Unofficial community plugin. The update check (GitHub releases and the npm registry) makes network calls; switch off **Automatic updates** to stop them at startup. **Turkish skill pack** (on by default) downloads the turkish-anti-ai-skill from GitHub and checks it for a newer version once a day, only while **Application language** is Türkçe; switch it off in **Settings → Composer Plus** to stop these calls. **Feature ideas** calls your chat's own model only when you click **Suggest features**. **Next message prediction** (on by default) calls the model chosen in Settings (dsh's default unless you pick another) once after each finished turn, without a click. Switch it off in **Settings → Composer Plus** to stop these calls. **Complete while typing** (off by default) calls its chosen model (by default the prediction's) at each pause while you type, after you switch it on. **Improve prompt** calls a model only when you click its magic wand. **Task board** calls the new chat's model once for the tags of each task that you start on the board. With its **AI summary** setting (the default is **Fast (no AI)**), it also calls a running chat's model for a short progress note while you look at that task's progress on the board or in Tether. **Goal check** (on by default) calls a model once each time the agent marks a `/goal` complete in an automatic round. These features are on by default and call a model without a click: **Assistant news from chats** (one turn of the assistant chat for each group of news), **Automatic memory suggestions** (at most one call after a finished turn), **Automatic queue review** (starts up to 8 queued tasks of Damon at a time), **Goal continue** (dsh starts the next round of an active `/goal`) and **Resume after restart** (the chats that were cut off when dsh quit). **Resume after an AIProxy outage** (on by default) also continues the chats that an outage cut off, at most twice per hour in each chat. When the app language is not English, **Assistant status panel** (on by default) calls dsh's default model to translate the new result lines of subagent tasks. **Planned steps** (on by default) adds about 500 tokens to a chat's requests. You can switch off each one in **Settings → Composer Plus**. **Mobile connect** (off by default) accepts iPhone connections from your local network or tailnet only after you switch it on.

## Install

**Desktop app:** Settings → Plugins → **Add plugin** → enter `dsh-composer-plus` → **Enable now**.
You can also paste `https://github.com/furkancak1r/dsh-composer-plus` instead of the npm name.

**Web / CLI profile:**

```sh
dsh plugin --profile web add dsh-composer-plus
```

Then restart dsh. (The CLI can't install into the desktop profile; the app manages it.)

> dsh's pnpm skips versions younger than 24 hours. Right after a release, add the version: `dsh-composer-plus@1.59.0`.

## Features

<!-- BEGIN GENERATED FEATURES: edit docs/features.json, then run npm run build:readme -->

- <a id="feature-changespanel"></a>[Changes panel](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-changespanel)
- <a id="feature-featureideas"></a>[Feature ideas](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-featureideas)
- <a id="feature-contentsearch"></a>[Content search](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-contentsearch)
- <a id="feature-turnrollback"></a>[Turn rollback](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-turnrollback)
- <a id="feature-deletechat"></a>[Delete chat](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-deletechat)
- <a id="feature-projectname"></a>[Project name in the composer](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-projectname)
- <a id="feature-inputhistory"></a>[Input history](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-inputhistory)
- <a id="feature-plantoggle"></a>[Shift+Tab plan mode](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-plantoggle)
- <a id="feature-keepfocus"></a>[Keep composer focus](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-keepfocus)
- <a id="feature-longpaste"></a>[Long paste as file](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-longpaste)
- <a id="feature-questionfit"></a>[Fit question card to window](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-questionfit)
- <a id="feature-headerfit"></a>[Fit chat header to window](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-headerfit)
- <a id="feature-windowsize"></a>[Remember window size](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-windowsize)
- <a id="feature-codextheme"></a>[Codex dark theme](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-codextheme)
- <a id="feature-lightspinners"></a>[Light running spinners](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-lightspinners)
- <a id="feature-uimotion"></a>[UI animations](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-uimotion)
- <a id="feature-subagentrunning"></a>[Running subagents in the chat header](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-subagentrunning)
- <a id="feature-continuebutton"></a>[One-click Continue](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-continuebutton)
- <a id="feature-resumeafterrestart"></a>[Resume after restart](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-resumeafterrestart)
- <a id="feature-outageresume"></a>[Resume after an AIProxy outage](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-outageresume)
- <a id="feature-queuereorder"></a>[Queue drag-and-drop](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-queuereorder)
- <a id="feature-queueedit"></a>[Edit queued message in place](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-queueedit)
- <a id="feature-stopsendfirst"></a>[Send after Stop goes first](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-stopsendfirst)
- <a id="feature-copydeeplink"></a>[Copy session link](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-copydeeplink)
- <a id="feature-copymessagelink"></a>[Copy message link](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-copymessagelink)
- <a id="feature-exportmarkdown"></a>[Export chat as Markdown](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-exportmarkdown)
- <a id="feature-copyprojectpath"></a>[Copy project path](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-copyprojectpath)
- <a id="feature-projectpin"></a>[Pin projects](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-projectpin)
- <a id="feature-projectpicker"></a>[Project search in a new chat](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-projectpicker)
- <a id="feature-defaultworkspace"></a>[Default workspace for New session](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-defaultworkspace)
- <a id="feature-findinchat"></a>[Find in chat](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-findinchat)
- <a id="feature-worktreechats"></a>[Branch per chat](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-worktreechats)
- <a id="feature-mergedworktreecleanup"></a>[Clean up merged worktrees](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-mergedworktreecleanup)
- <a id="feature-branchtree"></a>[Branches in the workspace tree](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-branchtree)
- <a id="feature-nextprediction"></a>[Next message prediction](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-nextprediction)
- <a id="feature-typingcompletion"></a>[Complete while typing](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-typingcompletion)
- <a id="feature-promptimprove"></a>[Improve prompt](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-promptimprove)
- <a id="feature-goalcheck"></a>[Goal check](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-goalcheck)
- <a id="feature-goalcontinue"></a>[Goal continue](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-goalcontinue)
- <a id="feature-handoffchat"></a>[Continue in a new chat](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-handoffchat)
- <a id="feature-contextbreakdown"></a>[Context breakdown](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-contextbreakdown)
- <a id="feature-plannedsteps"></a>[Planned steps](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-plannedsteps)
- <a id="feature-advisor"></a>[Advisor model](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-advisor)
- <a id="feature-turkishskill"></a>[Turkish skill pack](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-turkishskill)
- <a id="feature-untanglecodebase"></a>[Untangle codebase](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-untanglecodebase)
- <a id="feature-protectedfiles"></a>[Protected files](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-protectedfiles)
- <a id="feature-blockedcommands"></a>[Blocked commands](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-blockedcommands)
- <a id="feature-taskboard"></a>[Task board](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-taskboard)
- <a id="feature-pdos"></a>[Today and tasks](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-pdos)
- <a id="feature-watchers"></a>[Watchers](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-watchers)
- <a id="feature-durablejobs"></a>[Durable jobs](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-durablejobs)
- <a id="feature-loginrunner"></a>[Start dsh at login](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-loginrunner)
- <a id="feature-virtualmemory"></a>[Damon virtual memory](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-virtualmemory)
- <a id="feature-assistant"></a>[Assistant](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-assistant)
- <a id="feature-assistantapart"></a>[Assistant apart from chats](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-assistantapart)
- <a id="feature-assistantchatview"></a>[Assistant messages only](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-assistantchatview)
- <a id="feature-assistantcallouts"></a>[Assistant callouts](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-assistantcallouts)
- <a id="feature-assistantfree"></a>[Assistant always free](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-assistantfree)
- <a id="feature-assistantnotify"></a>[Assistant news from chats](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-assistantnotify)
- <a id="feature-assistanttodos"></a>[Assistant status panel](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-assistanttodos)
- <a id="feature-assistantautoqueue"></a>[Automatic queue review](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-assistantautoqueue)
- <a id="feature-assistantreplycards"></a>[Assistant reply cards](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-assistantreplycards)
- <a id="feature-projectmemory"></a>[Project memory](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-projectmemory)
- <a id="feature-memoryhistory"></a>[Memory version history](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-memoryhistory)
- <a id="feature-memoryexport"></a>[Export memory to AGENTS.md](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-memoryexport)
- <a id="feature-memorysource"></a>[Memory note source link](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-memorysource)
- <a id="feature-memorycopy"></a>[Copy memory to another project](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-memorycopy)
- <a id="feature-memorystale"></a>[Find stale memory notes](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-memorystale)
- <a id="feature-memoryperchat"></a>[Do not use memory in this chat](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-memoryperchat)
- <a id="feature-memorysuggest"></a>[Automatic memory suggestions](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-memorysuggest)
- <a id="feature-allowforchat"></a>[Allow for this chat](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-allowforchat)
- <a id="feature-rejectnote"></a>[Reject with note](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-rejectnote)
- <a id="feature-secretinput"></a>[Secret input](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-secretinput)
- <a id="feature-quotereply"></a>[Quote in reply](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-quotereply)
- <a id="feature-previewquote"></a>[Quote from file preview](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-previewquote)
- <a id="feature-sidechat"></a>[Side chat](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-sidechat)
- <a id="feature-diffcomments"></a>[Diff notes](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-diffcomments)
- <a id="feature-projectstatus"></a>[Project status](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-projectstatus)
- <a id="feature-sessionbranch"></a>[Git branch on chat rows](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-sessionbranch)
- <a id="feature-markprojectread"></a>[Mark all as read](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-markprojectread)
- <a id="feature-activeprojectsfirst"></a>[Active projects first](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-activeprojectsfirst)
- <a id="feature-recentprojects"></a>[Recent projects filter](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-recentprojects)
- <a id="feature-collapseprojects"></a>[Collapse all projects](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-collapseprojects)
- <a id="feature-statusorder"></a>[Order by status](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-statusorder)
- <a id="feature-notifications"></a>[Background notifications](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-notifications)
- <a id="feature-idleswitch"></a>[Open waiting chat when idle](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-idleswitch)
- <a id="feature-nextwaiting"></a>[Next waiting chat](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-nextwaiting)
- <a id="feature-optionpicks"></a>[Option buttons](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-optionpicks)
- <a id="feature-approvebutton"></a>[Approve button](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-approvebutton)
- <a id="feature-language"></a>[Application language](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-language)
- <a id="feature-mobileconnect"></a>[Mobile connect (iPhone)](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-mobileconnect)
- <a id="feature-remotecomputers"></a>[Remote computers](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-remotecomputers)
- <a id="feature-autoupdate"></a>[Automatic updates](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-autoupdate)
- <a id="feature-featurefilter"></a>[On/off filter](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-featurefilter)
- <a id="feature-categoryfilter"></a>[Category filter](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-categoryfilter)
- <a id="feature-issuereport"></a>[Report an issue](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-issuereport)
- <a id="feature-backup"></a>[Backup](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-backup)
- <a id="feature-autobackup"></a>[Automatic backup](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-autobackup)
- <a id="feature-sessiondoctor"></a>[Session log check](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-sessiondoctor)
- <a id="feature-rescueconsole"></a>[Rescue console](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-rescueconsole)
- <a id="feature-agentprofiles"></a>[Agent profiles](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-agentprofiles)
- <a id="feature-auditlog"></a>[Action audit log](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-auditlog)
- <a id="feature-diagnostics"></a>[Diagnostics](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-diagnostics)
- <a id="feature-turnduration"></a>[Turn duration](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-turnduration)
- <a id="feature-instructioncheck"></a>[Instruction file check](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-instructioncheck)
- <a id="feature-lostrulewarning"></a>[Lost rule warning](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-lostrulewarning)
- <a id="feature-reviewlock"></a>[Review lock](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md#feature-reviewlock)

<!-- END GENERATED FEATURES -->

Buttons, tooltips, notices and notifications follow the selected dsh language (see Application language below).

## Settings

Every feature can be switched on or off on its own: dsh **Settings → Composer Plus**. Each row has a small screenshot: hover it for a larger preview, click it to open it full size (`Esc` closes). The **Search features** box at the top filters the page by name or description (any language, case- and accent-insensitive); `Esc` clears it. Next to it, **All**, **On** and **Off** show every feature, only the features that are on, or only the ones that are off (switch off **On/off filter** to hide them). The **Category** menu after them shows only the features of one part of dsh, for example **Composer and queue** (switch off **Category filter** to hide it). Each row has a switch and a short description; changes apply immediately, without a restart, and are remembered on that device. The small **?** after a row's name opens that feature's row on the [feature page](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/en.md) of dsh's interface language. Everything is on by default, except these 14 features: **Mobile connect (iPhone)**, **Remote computers**, **Complete while typing**, **Branches in the workspace tree**, **Automatic backup**, **Advisor model**, **Codex dark theme**, **Long paste as file**, **Start dsh at login**, **Clean up merged worktrees**, **Agent profiles**, **Action audit log**, **Instruction file check** and **Review lock**. A saved off stays off. dsh's Host keeps the switch of each feature whose work runs in the Host, so that switch applies to every window and survives a restart. The Host also keeps the **Model** choice of **Next message prediction**, the one of **Complete while typing** (by default **Same as Next message prediction**), the one of **Improve prompt** and the one of **Goal check** (both by default **Same as the chat's model**), and the **Time limit** of **Allow for this chat** (1 hour by default). **Content search** changes only after a dsh restart (dsh reads it at start); until then its row says **Restart dsh to apply this change.**

<p align="center"><img src="docs/images/settings.webp" width="720" alt="Settings → Composer Plus: feature search, language picker, update row and a switch per feature, with a screenshot preview on hover"></p>

### Application language

Open **Settings → Composer Plus → Application language** and choose **System language** or one of 13 languages:

English · 中文 · Türkçe · Español · Português (Brasil) · Français · Deutsch · Русский · 日本語 · 한국어 · Bahasa Indonesia · Tiếng Việt · हिन्दी

<p align="center"><img src="docs/images/language-tr.webp" width="720" alt="DeepSeek Harness interface switched to Türkçe"></p>

The whole app switches immediately. The choice is dsh’s own saved `locale.preference` (the same one as General → Language), so it survives restarts. **System language** clears that choice: the desktop app follows the OS language, the web UI the browser language, and an unsupported language falls back to English. Installing the plugin never overrides a language you already picked.

Each pack has 6,845 texts: every UI text of dsh `0.2.2-rc.5`, `0.2.3-alpha.2` and `0.2.3-alpha.3` (chats, sidebar, settings, approvals, schedules, file previews, plugin manager, plugin market), the plugin’s own controls, and the popular [dsh-rewind](https://github.com/SiriLee/dsh-rewind) plugin. Not translated: your messages, model output, code, slash-command names (`/plan`, `/compact`), provider-owned labels such as the `High` reasoning effort, other plugins’ texts, and the desktop app’s native menus/update dialogs (dsh ships those in English/Chinese only). Strings added by a newer dsh show in English until the packs are updated. If another plugin already provides a language, that plugin keeps it. From dsh 0.2.2, dsh ships 日本語, Español, Français, Deutsch and Русский itself: for these languages dsh’s own texts are used, and the pack adds only the plugin’s texts (Português (Brasil) stays a separate language next to dsh’s Português).

## Keyboard shortcuts

| Key | Where | Action |
|---|---|---|
| `↑` / `↓` | empty composer | previous / next sent message |
| `Shift+Tab` | composer | add/remove `/plan `, or leave plan mode |
| `↑` / `↓` | focused queue grip | move the queued message |
| `Esc` | while dragging | cancel the move |
| `→` / `←` | Feature ideas page | build / skip the top card |
| `↓` | Feature ideas page | save the top card in the project's Later list |
| `↑` | Feature ideas page | build the top card now, without a plan |
| `Z` | Feature ideas page | bring back the last skipped card |
| `Enter` | new chat project menu, search box | pick the first match |
| `↑` / `↓` | new chat project menu | move through the projects that are shown |
| `Esc` | new chat project menu, search box | clear the search (press again to close the menu) |
| `Tab` | empty composer with a prediction | put the prediction in the composer |
| `Tab` | grey completion after the cursor | add the completion to the message |
| `Esc` | empty composer with a prediction | hide the prediction |
| `Cmd/Ctrl+Z` | composer, after **Improve prompt** | bring back the text that you typed |
| `Esc` | composer, while **Improve prompt** runs | cancel the improvement |
| `Enter` / `Esc` | queued message editor | save / cancel the edit |
| `Cmd+F` on a Mac, `Ctrl+F` on Windows and Linux | open chat | open **Find in chat** |
| `Enter` / `Shift+Enter`, `↓` / `↑` | **Find in chat** box | next / previous match |
| `Esc` | **Find in chat** box | close the box |
| `Cmd+Shift+E` on a Mac, `Ctrl+Shift+E` on Windows and Linux | anywhere in dsh | open the **Next waiting chat** (change it on dsh's Keyboard shortcuts page) |
| `Cmd+Shift+K` on a Mac, `Ctrl+Shift+K` on Windows and Linux | anywhere in dsh | open the **Task board** (change it on dsh's Keyboard shortcuts page) |
| `1`–`9` | dsh's question card, not in its answer field | pick that option (**Option buttons**) |

An open `/` or `@` menu keeps these keys for itself.

## Compatibility

Tested on dsh `0.2.2-rc.5`, `0.2.3-alpha.2`, `0.2.3-alpha.3`, `0.3.0-rc.2`, `0.3.0-rc.5` and `0.4.0-alpha.1` (web). The desktop app was not tested on this version. CI runs the tests on every push. On `0.3.0-rc.5` and `0.4.0-alpha.1` (2026-12-24), 103 of 107 browser checks passed. The other 4 also fail on `0.3.0-rc.4`.

## Privacy and security

- **Continue:** the authenticated local endpoint resumes only the last interrupted turn, rejects stale or duplicate requests, and preserves the existing approval hooks. It does not send a new user message.
- **Resume after restart:** on by default. Switch it off in **Settings → Composer Plus**. The Host half keeps only chat ids and start times in `$DSH_HOME/storages/dsh-composer-plus/resume.json` (owner-only permissions), and this file does not leave your machine. It continues a chat only when dsh's own log says that dsh (not you) stopped its last turn. Approvals and Auto Review apply to the continued turn as usual. This turn calls the chat's model.

- **Changes panel:** git runs read-only on your machine, in the chat's own folder, through dsh's authenticated `/api` channel. It never commits, stages or fetches, and only shows paths git itself listed. Tree lists up to 1000 local and remote branches and shows the newest 300 commits of one branch: its first-parent line, so a merge commit stands for the commits that it brought in. It never checks out a branch. **This chat** reads the chat's own log for the files that its file tools wrote and compares them with the chat's Turn rollback snapshot in a temporary folder that is deleted at once; it writes nothing to your repository or to the snapshot store.
- **Feature ideas:** nothing runs until you click **Suggest features**. Then the Host half reads only the chat's own folder (the browser never sends a path): the names of the top-level entries, the first 6 kB of the README, AGENTS.md and the manifest (`package.json`, `pyproject.toml`, `Cargo.toml`, `go.mod`, …), an outline of the rest of the README (headings, table rows, list items; at most 6 kB) and the titles of the newest commits (`git log --format=%s`, at most 6 kB), at most 28 kB in total. It skips `.env*`, key files and folders such as `node_modules`, and it reads only regular files that stay inside the folder: a symlink that points out of the folder, a FIFO or a device is skipped. This summary goes to the model that the chat uses, through dsh's own provider settings, as one request; it is not added to any chat. Nothing in the project is written. A swiped-right idea starts a new chat in plan mode, so approvals and plan review apply as usual. **Build now** starts the chat without plan mode: the model can change files at once, with the chat's usual approvals and Auto Review. Ideas saved for later (title, summary, why, effort) are kept with the project's folder path in `storages/dsh-composer-plus/later.json` under the dsh home (owner-only file); nothing goes into the project. The history of suggested ideas (title, summary, why, effort, date, started) is kept the same way in `storages/dsh-composer-plus/idea-history.json`, at most 200 per project (the oldest leave first); its titles go to the model with the next **Suggest features** or **Get suggestions** of that project. The **Get suggestions** page sends the same summary in the same way, only when you click **Get suggestions**.
- **Content search:** no new code searches your chats: the plugin only switches on dsh's own message index (SQLite FTS5, `dsh-session-query-sqlite`) and gives it a file, `$DSH_HOME/cache/composer-plus/session-search.db` (owner-only file and folder). The file holds the text of your user and assistant messages, so it is as private as the chat logs in `$DSH_HOME/sessions`. Nothing leaves your machine. It is a copy that dsh can make again: you can delete it while dsh is closed. The switch is in `$DSH_HOME/storages/dsh-composer-plus/content-search.json`.
- **Turn rollback:** before each of your messages, the Host takes a git snapshot of the chat's folder in its own store, `$DSH_HOME/cache/composer-plus/rollback/<chat>.git` (owner-only folder). It holds copies of the files in that folder that git sees (not ignored files), so it is as private as the project. It reads your repository's objects (no copy of what git already has) and never writes your repository's index, `HEAD`, branches, tags, stash or config; the only change git makes there is a newer time stamp on object files it reuses (this delays their cleanup by `git gc`). A rollback with files writes only regular files inside the chat's folder; it skips symlinks, pipes and anything outside the folder. Nothing leaves your machine. You can delete the store while dsh is closed (rollback then works for the chat only, until new messages). **Delete chat** deletes a chat's store too. The switch is in `$DSH_HOME/storages/dsh-composer-plus/rollback.json`. A rollback with files also keeps the files as they were just before it (`refs/r/…` in the same store), for **Redo**; the rollbacks that were redone are listed in `$DSH_HOME/storages/dsh-composer-plus/redone.json` (owner-only).
- **Open GitHub issue** (Feature ideas → **Later** list): runs only when you click it. The Host half runs your own GitHub CLI (`gh issue create`) in the chat's folder, with the idea's saved title and summary (and why it matters); `gh` uses its own login and the folder's GitHub remote, so the issue goes to that repository with your account, and GitHub shows it to everyone who can see that repository. dsh removes variables named like a token from the commands it starts; when you gave `gh` a token through `GH_TOKEN` or `GITHUB_TOKEN`, the plugin passes only these to `gh`. The issue link is kept with the idea in `later.json`.
- **Report an issue** (Settings → Composer Plus → **Report an issue…**, or a chat's **…** menu → **Report a Composer Plus issue…**): nothing runs until you click. **Write draft** sends only the type and the text that you typed (not the chat, not the project) to dsh's default model, in one call. The Host adds one line with the Composer Plus, dsh and operating system versions and replaces your home folder path with `~`. **Open issue** runs your own GitHub CLI (`gh issue create --repo furkancak1r/dsh-composer-plus`) with your `gh` login, so the issue is public and shows your GitHub account. Text that looks like a key, a token or a password is refused and does not leave your Mac.
- **Chats that changed this file** (Changes, a file's "…" menu): the Host half reads the logs of the chats whose folder is in the same repository, as dsh keeps them, and answers each chat's title, the time and the first line of the request; it never opens the file itself.
- **Git branch on chat rows:** the Host half runs `git branch --show-current` (read-only) in the chat's folder when a turn starts and when it ends, and keeps only the chat id, the branch name and the time in `$DSH_HOME/storages/dsh-composer-plus/session-branches.json` (owner-only file, newest 2000 chats). The switch is in `branches.json` next to it.
- **Find in chat** runs only in the page: it reads the text that the page shows and sends nothing.
- **Export chat as Markdown:** the Host half reads only the chat's own log (the same messages that dsh shows) and gives them to the page; it reads no project file and sends nothing over the network. The Markdown goes only to your clipboard or to the file that you save.
- **Delete chat:** moves the chat's own log folders (`$DSH_HOME/sessions/<project>/<chat>`) to the Trash. It does not touch the project folder.
- **Allow for this chat:** grants are stored with the time they were given in `$DSH_HOME/storages/dsh-composer-plus/chat-grants.json` (owner-only permissions). A grant covers one exact tool in one chat, until the time limit ends (1 hour by default). If that tool can write, the grant covers any write too. Revoke it from the header chip.
- Auto Review still runs on every call; review failures are never auto-allowed.
- **Mobile connect:** off until you switch it on. While it is on, the Host half runs the Tether gateway: HTTPS on port 19390 that accepts only your Wi-Fi subnet and your tailnet (100.64.0.0/10), and a pairing page on `127.0.0.1:19391` (this Mac only). A phone needs a one-time code from the QR code (5 minutes) and your **Approve** on the Mac. The phone pins the gateway's certificate. The Mac keeps only a hash of each phone's token (30 days, renewed while used); **Remove** closes that phone's connections at once. Phones can call only an allowlist of dsh methods (chats, prompts, attachments, slash commands, approvals, questions, models, agents, goals), not settings, credentials, the file browser or the terminal. **Tailscale only** refuses every connection from the local network, also open ones. The access log keeps the newest 200 connection attempts (time, IP address, device name, allowed or refused, and why) in `access.json`; it never holds a token or a pairing code. Data: `$DSH_HOME/storages/dsh-composer-plus/mobile/` (owner-only files). Details: [tether/README.md](tether/README.md).
- **Remote computers:** off until you switch it on, on each Mac. **Let other computers open this Mac** opens a second HTTPS port (19392) on this Mac's Tailscale address only (not on the Wi-Fi, not announced with Bonjour). Another Mac needs a one-time pairing link (5 minutes), the matching certificate (pinned) and your **Approve**; this Mac keeps only a hash of its token. A paired computer gets full control of dsh on this Mac, as if you used it here: its chats, models, tools, files and terminal. Remove it in the Settings panel and its connections close at once. The Mac that opens another one keeps that computer's token in `$DSH_HOME/storages/dsh-composer-plus/computers.json` (owner-only). It opens a relay on `127.0.0.1` for each computer that you pick: the page gets a one-time link (60 seconds), and the relay accepts only its own page (its address, no other site). The other Mac's page in this window can read the names and states of this Mac's computers (no address, no token) and can switch this window between them; it cannot add, rename or remove a computer or change this Mac's settings.
- **Updates:** the Host half asks `api.github.com` for the latest release and `registry.npmjs.org` for that exact version; nothing about you or your chats is sent. Installation uses dsh's plugin manager (`pnpm add dsh-composer-plus@<version>`; when dsh 0.2.1 refuses that for an installed plugin, `pnpm add https://registry.npmjs.org/dsh-composer-plus/-/dsh-composer-plus-<version>.tgz`, and the profile then lists that URL as the plugin's source), so dsh's own registry, script and version-compatibility checks apply. Pre-release tags and older versions are never installed.
- **Turkish skill pack:** on by default, and it works only while the app language is Türkçe: the browser tells the Host dsh's UI language. Then, at most once a day, the Host asks `api.github.com` for the newest commit of `yucezerey/turkish-anti-ai-skill` and its file list, and downloads the changed Markdown files from `raw.githubusercontent.com`. GitHub sees your IP address, as with each update check; nothing about you or your chats is sent. Only regular `.md` files of the `skills/turkish-anti-ai-skill/` folder are kept (at most 20 files and 1 MB), and each file must match its id in GitHub's file list. The copy is in `$DSH_HOME/cache/composer-plus/turkish-skill/<commit>` (owner-only) and goes into dsh's skill list; no script of the pack runs. The switch and the last reported language are in `$DSH_HOME/storages/dsh-composer-plus/turkish-skill.json`. Switching it off removes the skill and deletes the copy.
- **Usage count:** the Host half asks GitHub for two small files of the release of the installed version (`github.com/furkancak1r/dsh-composer-plus/releases/download/v<version>/<file>`): `active.txt` once a day, and `installed.txt` only once for each dsh home. GitHub counts these requests per file, so the owner sees only how many copies of each version asked for `active.txt` that day, and how many copies asked for `installed.txt` in total (the number of copies). The request has no id, cookie or data about you or your chats; GitHub sees your IP address, as with each update check. The day of the last `active.txt` request is kept in `$DSH_HOME/storages/dsh-composer-plus/active.json`, and the mark that `installed.txt` was counted in `$DSH_HOME/storages/dsh-composer-plus/installed.json`. A git checkout of this repository and a renamed copy send nothing. There is no switch for it.
- **Next message prediction:** on by default; switch it off in **Settings → Composer Plus** to stop these model calls. After each finished turn, the Host half sends the chat's own user messages and the agent's text replies (no tool output, no hidden context, no reasoning), at most about 6,000 characters (the newest part), to the chosen model (dsh's default unless you pick another). It goes through dsh's own provider settings, as one request. Nothing is saved in the chat: the guess is not added to the chat history. The switch and the model choice are in `$DSH_HOME/storages/dsh-composer-plus/predict.json` (owner-only file).
- **Complete while typing:** off until you switch it on. While it is on, at each pause while you type, the Host half sends the text that you typed so far and the chat's own user messages and agent text replies (no tool output, no hidden context, no reasoning), at most about 3,000 characters of chat, to the model chosen under **Complete while typing** (by default the model of **Next message prediction**). A newer pause stops the older request. Nothing is saved in the chat. The switch is in `$DSH_HOME/storages/dsh-composer-plus/complete.json` (owner-only file).
- **Improve prompt:** nothing runs until you click the magic wand. Then the Host half sends your draft, the chat's own user messages and agent text replies (no tool output, no hidden context, no reasoning, no rolled-back messages; at most about 6,000 characters, the newest part), the same project summary as **Feature ideas** (with the same file rules: no `.env*` or key files, no symlink out of the folder, no FIFO), the paths that `git status` lists as changed and up to 30 tracked or untracked (not ignored) paths whose names share words with your draft, to the model chosen under **Improve prompt** (by default the chat's own model), as one request. File contents other than that summary are not sent. Nothing is written to the chat or the project: the answer only replaces your draft in the composer, and you decide whether to send it. The model choice is in `$DSH_HOME/storages/dsh-composer-plus/improve.json` (owner-only file). With **Project memory** on (and not switched off for this chat), the same request also holds up to about 4,000 characters of your memory notes (the project's and the global memory): first the notes that share words with your draft, then the newest. A note or chat message that looks like a key, token or password is left out, and nothing under a folder named `Gizli` is read or sent.
- **Goal check:** it runs only when the agent marks a `/goal` complete in an automatic round (or when you click **Run now**). The Host half runs the test command in the chat's folder with the chat's sandbox mode (as dsh's own `bash` tool: the same file-access policy; when that sandbox cannot start, the test does not run and the check fails). It reads only `package.json`, `Makefile`, `Cargo.toml`, `go.mod`, `pyproject.toml` and `pytest.ini` to find the command, as regular files inside the folder (no symlink out of it, no FIFO). Then it sends the goal, the chat since the goal started (your messages, the agent's replies, tool calls cut to 1,000 characters and the last 2,000 characters of each tool result; no reasoning, no rolled-back steps; at most about 60,000 characters, the newest part), `git status --short`, what changed since the goal started (the names of the changed files with their line counts, and new lines in test files that skip a test) and the end of the test output to the model chosen under **Goal check** (by default the chat's own model), as one request with no tools. Tool output can contain what the agent read, so this request can hold parts of your files, as the chat itself does. Nothing is written to the chat or the project. Your test command, the limits, the last result (with the end of its output), the open parts of the last two refused completions and the model choice are in `$DSH_HOME/storages/dsh-composer-plus/goal-check.json` (owner-only file, newest 500 chats).
- **Continue in a new chat:** nothing runs until you click it. Then the Host half sends the chat (as Goal check reads it: no reasoning, no rolled-back steps) to the chat's own model and shows the note; only **Start new chat** makes a new chat. Nothing is written to the project.
- **Context breakdown:** reads only the chat log on the Host; no model call, no project file.
- **Task board:** the board shows dsh's own chats from dsh's own lists in this window; it adds no chat data of its own. **New task** opens dsh's own new chat, and you write the first message in dsh's composer, so approvals, the sandbox and the chat's model apply as usual. The Host half keeps that chat's first message as the card's prompt and sends it (its first 4,000 characters, nothing else) to that chat's model in one more request, with no tools, for up to 3 tags. The prompt, the tags and the start time of each task are kept in `$DSH_HOME/storages/dsh-composer-plus/board-chats.json` (owner-only file, the newest 2,000), with the ids of the chats that you took off the board with **×** or **Clear all** (the newest 5,000); the switch is in `board-switch.json` next to it. Nothing is written to a project folder. **Answer** sends your answer to dsh's own pending request, the same way the chat's own card does. The old task list of earlier versions (`board.json`) stays on disk as it was and is not read. **Progress on hover** reads the chat's log on this Mac. With **Fast (no AI)** (the default), nothing is sent. With **AI summary**, while a running card's progress box shows (or while Tether's board is open, for up to 8 running cards), the Host half sends that chat's newest part (at most about 6,000 characters: your messages, the agent's text replies, its tool calls and the end of their results; no reasoning, no rolled-back messages) to the chat's model, as one request with no tools. It sends again only after the chat moved on, at most once every 20 seconds per chat. The note is kept only in memory; the setting is in `$DSH_HOME/storages/dsh-composer-plus/board-progress.json` (owner-only file).
- **Assistant:** the assistant chat is an ordinary dsh chat in `~/Assistant`; its model calls go to dsh's default model as in any chat. Its tools read your other chats' logs on this Mac (titles, projects, status, and with chat_read their newest messages) and give them to that model only when it calls a tool. Sending, starting, stopping and archiving a chat each wait for your approval. There are two exceptions. **Automatic queue review** (on by default) starts a chat for a queued task without Composer Plus's approval card; dsh's own approvals still apply, and a task that looks like a live deploy does not start this way. When the assistant chat uses dsh's Auto review access mode, Auto review decides instead of this card. The queue is in `assistant-auto-queue.json` (owner-only file). The chat id is kept in `$DSH_HOME/storages/dsh-composer-plus/assistant.json` and the switch in `assistant-switch.json` (owner-only files). Reminders and automations are dsh's own scheduled tasks. Nothing leaves this Mac except the model requests and the web searches that the chat makes. The assistant-as-a-bot switches keep their state in `assistant-free.json` and `assistant-notify.json` (owner-only files). **Assistant news from chats** puts a short line about another chat (its title, project and at most 300 characters of its last reply or error) into the assistant chat, so that text goes to the assistant's model too; the news waits in memory only.
- **Damon virtual memory:** on by default. It needs Python 3 with the `corvidkv` package and does nothing without them. The Host half keeps a copy of the assistant chat in a local archive, `$DSH_HOME/storages/dsh-composer-plus/corvid/`: your messages and the replies (at most 1,200 characters of each) and the tool results (at most 600 characters of each), so the archive is as private as that chat. The first run takes the newest 6,000 events; after that, it adds new ones once a minute. A message that you roll back after the copy does not go to the model, and the next run (once a minute) deletes it from the archive. In a turn of the assistant chat, at most 3 older passages (at most 3,000 characters together) go to that chat's model as a hidden note. The switch is in `corvid-switch.json` next to the archive. When you switch it off, the copies and the notes stop at once, and the archive stays on disk.
- **Watchers and Durable jobs:** on by default, but they do nothing until you add a rule. For a GitHub source (workflow runs, issues, pull request comments), the Host half runs your own GitHub CLI with read-only requests (`gh api --method GET`) for the project's `origin` repository, with your `gh` login. The local sources are the local `main` branch, the project's `npm-audit.json` and the `npm test` runs that a chat finished; a rule never starts a test. A rule that asks for a plan starts a new chat, so it calls that chat's model. The rules are in `$DSH_HOME/storages/dsh-composer-plus/watchers.json` and the jobs in `jobs/` next to it (owner-only files).
- **Diagnostics:** on by default. The panel shows only metadata: which of Composer Plus's own settings files exist, their size and permissions, the switch states and counts. It shows no file contents, chat text, secrets or absolute paths, and it sends nothing over the network. **Export JSON** saves the same report to a file, only when you click it. The switch is in `$DSH_HOME/storages/dsh-composer-plus/diagnostics.json`.
- **Protected files:** the list and the switch are in `$DSH_HOME/storages/dsh-composer-plus/protected-files.json` (owner-only file). The check reads only the path of each file tool call (and its real path), never the file.
- **Blocked commands:** the rules and the switch are in `$DSH_HOME/storages/dsh-composer-plus/blocked-commands.json` (owner-only file). The check reads only the command text of each `bash` and `pwsh` call; it runs nothing and sends nothing.
- **Secret input:** the value goes from the card (or from Tether, through the gateway, which does not log request bodies) to the Host only in the answer request. The Host writes it to `$DSH_HOME/storages/dsh-composer-plus/secrets/<random name>` (folder 0700, file 0600); nothing goes into the project, the chat log or the tool result. The Host keeps the value in memory to replace it with `[secret]` in later tool results of that chat. The file and that copy go when the chat's turn ends and at dsh start. The switch is in `secrets.json` next to it. A command that the agent runs with the file can send the value where that command sends it: that is the purpose.
- **Project memory:** on by default, because Assistant keeps its notes there. Switch it off in **Settings → Composer Plus**. A saved off stays off. **Automatic memory suggestions** can save notes after a finished turn. The notes are Markdown files under `$DSH_HOME/storages/dsh-composer-plus/memory/` (owner-only files): `projects/<id>/` for each project folder (`<id>` is a hash of the folder's real path; `project.json` names the folder), `global/`, `journal.jsonl` (every change with the line before and after) and `reviewed.json` (a legacy review cursor per chat, not used now). Nothing is written to the project folder. With a **Memory folder** (`memory-folder.json` next to it), the notes are only in that folder (`Genel/` and `Projeler/<project>/` with `project.json`, or the names of the UI language in a new folder that Assistant setup makes), and anything that syncs or backs up that folder (iCloud, Git, Obsidian Sync) gets them too; `journal.jsonl`, `reviewed.json` and the history stay under the dsh home. Notes that look like a key, a token, a password or an ID number (also an 11-digit Turkish ID number with right check digits) are refused. The notes of a project go into the system prompt of each new chat in that folder, so they reach the model with every request of that chat. The switch is in `memory.json` next to it. **Open memory** sends nothing until you click **Preview changes**; then it sends the notes it shows and your text to dsh's default model, as one request with no tools. Its changes are written only on **Apply**, with `editor` in the journal. Tether reads and changes the notes through the same route. **Memory version history** (on by default) keeps a copy of the memory files before each save in `memory/history/` next to them (owner-only files, the newest 50 per memory); it sends nothing to a model. **Export memory to AGENTS.md** sends nothing to a model and writes only when you click **Write AGENTS.md**: it reads and writes `AGENTS.md` in the memory's own project folder (only a regular file inside it, never through a symlink that leaves it), and changes only its marked section. **Find stale memory notes** sends nothing to a model and writes nothing: it checks paths inside the project folder with realpath (no file is read), reads `package.json` only as a regular file inside the folder, and runs one `git for-each-ref` there. **Do not use memory in this chat** keeps each chat that you switch off in `memory-chats.json` next to it (owner-only, the newest 500); such a chat sends no memory to its model. **Automatic memory suggestions** On by default. It needs project memory on. After each finished turn, the chat's own model reads the new messages that you typed and saves up to 10 lasting notes by itself. No window opens and no question comes. Each note has a link to the chat and the message that it came from. A new note is on trial first (**On trial** in **Open memory**): it does not go into the prompt of later chats or into `AGENTS.md`, but the agent finds it with `memory_recall`. It becomes lasting when you say the same thing again in another chat or on another day. A rule for the future (for example "from now on") is lasting at once. When you say that a note on trial is wrong, it is removed. Use **Open memory** to see, correct or remove a note. Switch the feature off in Settings → Composer Plus. Only new messages that you typed in the main chat are read. A small Python check (`memory-candidates.py`) picks the messages that can hold a lasting fact. Without Python 3 or such a message, there is no call. The model gets those messages and the project and global notes in one call without tools. Messages that look like they hold a key or a password, the copied history of a fork, withdrawn messages, agent replies and tasks from Damon are not sent.
- **Backup:** nothing leaves your machine. Archives go to `~/.dsh/backups`, the `backups` folder of the dsh home (owner-only files; an archive leaves this folder out). Secrets are not in an archive: credential files (`.credentials.yaml`, `.env`), key files (`.pem`, `.key`, `.p12`, `.pfx`) and the values of token, secret, password and API key settings in the yml files are masked; their real copies stay in `composer-plus-vault/<archive>/` in the same folder (owner-only), on this computer only. **For another computer** copies no vault: enter those secrets again there. Your chat logs, settings and the rest of the dsh home are in the archive as they are: keep the folder private, as `$DSH_HOME` itself. The backup reads files with `O_NOFOLLOW | O_NONBLOCK`; a symbolic link is stored as a link (never followed) and a FIFO or device is skipped. The automatic backup switch and settings are in `$DSH_HOME/storages/dsh-composer-plus/auto-backup.json`, the rescue console switch in `rescue-console.json`, and while dsh runs, `running/host-<pid>.json` names each dsh process (the rescue console reads them to refuse a restore).
- **Rescue console:** a terminal menu; it opens no network port. A restore writes only into a new folder next to the dsh home (files with `O_EXCL | O_NOFOLLOW`, symbolic links last and never followed) and refuses an archive with an unsafe name (`..`, an absolute path), a device or FIFO, more than one top folder or an entry below a link.

## Troubleshooting

- **No notifications on macOS:** System Settings → Notifications → DeepSeek Harness → allow. Choose Alerts to keep them on screen.
- **▶, queue grips, project status, the recent projects option, Collapse all projects, Copy path, the project search box, the next message prediction, the completion while typing, Allow for this chat or right-click missing after a dsh update:** these attach to dsh's current HTML because dsh has no slot for them yet. If dsh changes that markup they hide themselves; nothing else breaks. Please open an [issue](https://github.com/furkancak1r/dsh-composer-plus/issues).
- **"Update failed" or "not installed from npm":** a copy linked from a local folder or renamed can't update itself; reinstall `dsh-composer-plus` from Settings → Plugins. Otherwise the message shows the first line of pnpm's error; **Check for updates** retries.
- **Mobile connect says the gateway is not running:** "no IPv4 address on en0" means this Mac has no Wi-Fi/Ethernet address; "EADDRINUSE" means another dsh (or app) uses port 19390 or 19391. Only one dsh can run Mobile connect at a time.
- **Mobile connect, Resume after restart or Content search says "Restart dsh":** the plugin was updated while dsh was running (or, for Content search, you changed the switch); the new state loads after a restart.
- **The search finds only titles:** Content search is off, dsh has not restarted since you switched it on or installed the plugin, or the word is only in a tool output (see [Limits](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/limits/en.md)).
- **No ↶ button on my messages:** Turn rollback is off, the chat is a subagent chat, or dsh-rewind-plugin is installed (use its ↶ button). After an update, restart dsh.
- **Chat and files is greyed out:** the project is not a git repository, there is no snapshot from before that message (the message is older than the plugin, or one of the 50 newest snapshots replaced it), or no file changed.
- **Delete says another dsh has this chat open:** a second dsh on the same dsh home holds the chat's lock. Close that window or dsh, then delete again. The chat stays archived meanwhile.
- **My iPhone cannot connect after I switched on Tailscale only:** Tailscale must be on in both the Mac and the iPhone. The Mobile connect panel warns when it is off on the Mac. The access log shows each refused attempt with its reason.
- **A chat did not continue after a restart:** Resume after restart was off when dsh quit, you stopped that turn yourself, the turn had ended (done or failed), the chat was archived, or more than 20 chats were running (the newest 20 continue).
- **The queue is empty after a restart:** dsh itself empties the queue when it quits. Resume after restart puts it back only in a chat that it continues; in other chats, send the messages again. A message that you removed just before the quit can come back: remove it again.
- **Open GitHub issue says "gh could not open the issue":** the message is `gh`'s own first line. Run `gh auth status` in a terminal and log in with `gh auth login`; the chat's folder must have a GitHub remote (`git remote -v`). "not installed or not on the PATH of dsh" means dsh did not find `gh`: install it, or start dsh from a terminal where `gh` works.
- **Report an issue says "gh could not open the issue":** the message is `gh`'s own first line. Run `gh auth status` in a terminal and log in with `gh auth login`. Or click **Open on GitHub instead**: GitHub's own new issue page opens with the draft filled in, and you submit it there.
- **No branch pill on a chat row:** the sidebar is not in “In one list” (in “WorkSpace” and “Workspace Tree”, no chat row shows a pill), the chat had no turn since you installed this version, its folder is not a git repository, or **Git branch on chat rows** is off. After an update, restart dsh (the Host half records the branch).
- **Goal check says the test exited with code 127 or "not found":** dsh started from the Finder or the Dock can have a shorter PATH than your terminal, so it does not find `npm`, `pnpm` or `cargo`. Start dsh from a terminal, or set your own test command with the full path under **Goal check** → **Edit**. **Run now** shows the result at once.
- **The goal does not close and the agent keeps working:** **Goal check** found a failing test or missing work; the row under the goal shows why (hover the result for the details). Fix the cause or the test command, or complete the goal yourself with `/goal` or the goal bar (that is not checked).
- **Install fails right after a release:** add the version (`dsh-composer-plus@1.59.0`), see the install note above.
- **Back up now says "another backup action is running":** an action runs in another dsh window or in the rescue console (they share a lock file, `.composer-plus.lock`, in the backup folder). Wait for it. If no action runs, the lock of a closed process is taken over at the next click.
- **The rescue console says "dsh is running":** quit dsh first. If dsh is really closed, the file named in the message is left from a crash: remove it and try again.
- **After a restore, dsh does not start or a plugin is missing:** the plugin packages of a profile must be installed again. The rescue console offers it after a restore; or run `pnpm install` in each folder under `$DSH_HOME/profiles/` that it lists. Secrets that were not in the vault (another computer) must be entered again: the console lists them.

- **Goal continue** re-arms a goal only when its round ended, the goal is still active and no turn is running; rounds with no new events stop after a few tries. It is on by default and kept by the Host in goal-continue.json.

## Limits

The known limits of each feature are on a separate page: [Limits](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/limits/en.md).

## FAQ

### Why is a merged worktree still there?

**Clean up merged worktrees** — Off by default. Automatically retire a clean worktree and its local branch only if Composer Plus created them after you enabled this setting, the branch gained commits and the checked-out main later included its tip. A local recovery copy remains. A squash can leave the branch tip outside main’s history. **Changes** → **Tree** can show how many commits of a branch have a match in main, but cleanup does not use that count. Active use, local files or uncertain ownership can also block cleanup. No remote branch changes, model calls or shell permission changes.

### Why is a job blocked after a restart?

If dsh cannot verify whether an action took effect, it blocks replay. Check the run history and the target chat or task before acting. Creating a task requires PDOS and a single matching project root. Enabling durable jobs grants no new prompt permission.

### Why didn’t dsh open when I enabled login startup?

The change applies at the next login. It does not launch another copy immediately.

### Why did a watcher skip an action?

Check quiet hours, the work window and the rule’s budget. The same workspace, source, deduplication key and event count once, even if dispatch fails. Tasks require PDOS enabled and exactly one project with the same root. Planning asks for a read-only proposal in a new chat only after `/plan` succeeds.

**Why is an older item missing from Damon’s panel?** Choose All projects to see older items without a project and handle global approvals. The board and Damon share the selected project. If the selected project disappears, the board stays empty and New task is disabled until you choose another project or explicitly select All projects. Today follows the board. Choose All projects to see tasks with unclear ownership.

### Why did PDOS block a retry?

If delivery is uncertain, check the linked chat first. The prompt may have arrived. A retry requires a failed check for the latest execution and no running agent. Automatic scheduling starts at autonomy level 3. PDOS checks ready tasks immediately and skips blocked ones. Up to two tasks can run in independent project folders. Tasks in the same or nested folders run one at a time.

### Why did a task stay queued?

On desktop, keep Automatic queue review on (the default), filter by the project and leave the composer empty. On an eligible card assigned to you, choose “Give to the assistant” and send the unchanged draft while the two-minute grant is valid. This opens a project chat directly, without another Damon turn or approval for starting the chat. Typed commands and model tool permissions stay unchanged. The chat keeps read-only restrictions and asks for approval (ask). If the grant expires or a request fails, check the task before retrying. Tether sends the draft through normal chat.

While on, new eligible items of Damon join the queue automatically without a reminder; a batch starts up to 8 exact tasks (chat_new with branch:true for project items, subagent for unassigned ones), skipping only the own ask card of Composer Plus for the exact queue-authorized call; live-deploy-looking items stay out and still need explicit approval. For a project, send `Queue: [workspaceId] title` with the workspace ID and exact title. Use `Queue: title` for an unassigned item. If two projects have the same title, specify the workspace. Ambiguous matches are skipped. Each eligible item gets at most one start attempt. Native approvals still apply. An attempt does not mean completion. Stopping review clears pending work but cannot undo work already started.

**How do I add a Changes / git diff panel to DeepSeek Harness?** Install `dsh-composer-plus`, then right sidebar → `+` → **Changes**.

**Can dsh suggest features for my project, like swiping Tinder cards?** Yes: right sidebar → `+` → **Feature ideas** → **Suggest features**. Swipe right to start a new chat that plans the feature, click **▶ Build now** to start a chat that builds it at once without a plan, swipe left to skip.

**Can the dsh sidebar search find a chat by a word in its messages, not only its title?** Yes, with **Content search** (on by default): restart dsh once after you install the plugin, then use the magnifier next to **Workspaces**. Matching chats show the text around the word.

**Can I undo a turn and edit my prompt, like in OpenCode or Claude Code?** Yes, with **Turn rollback**: click **↶** on the message, choose **Chat and files**, edit the text that comes back in the composer and send it.

**Can I delete a chat instead of archiving it?** Yes, with **Delete chat**: **…** → **Delete…**. The history goes to the Trash, so a mistake can be undone.

**How do I see which project a chat belongs to?** Look at the row under the composer: with **Project name in the composer** (on by default) it starts with the project name. Hover it for the folder path.

**How do I get ↑/↓ message history in the dsh composer?** Install this plugin; in an empty composer `↑` / `↓` walk through messages you sent. dsh 0.2.3 and later recall earlier messages with `↑` / `↓` themselves, so there **Input history** is off by default: switch it on in **Settings → Composer Plus** only if you want Composer Plus to take these keys.

**How do I continue a stopped or failed dsh turn without typing "continue"?** With this plugin the Send button becomes **▶** after a stopped, failed or cut-off turn; one click resumes it.

**Does dsh continue running chats after I quit and open it again?** Not by itself: dsh marks such a turn as interrupted and waits (a goal also waits for `/goal resume`). With **Settings → Composer Plus → Resume after restart** on (the default), the chats that were working when dsh quits continue by themselves at the next start. Switch it off there to stop this.

**Which model writes the prediction?** The model that you choose in **Settings → Composer Plus → Next message prediction → Model**. The list is dsh's own model list. **dsh default** follows dsh's default model. When dsh no longer lists the chosen model, the prediction uses the default. **Complete while typing** has its own **Model** menu: **Same as Next message prediction** (the default) follows the prediction's model; another choice is used for completions only. When dsh no longer lists that model, completions use the prediction's model.

**Can dsh improve my prompt before I send it, like the Enhance prompt button in Roo Code or Augment?** Yes, with **Improve prompt** (on by default): type a rough request and click the magic wand next to the model menu. It rewrites the text with this chat and the project as context, in your language, and does not send it. `Cmd/Ctrl+Z` or **Undo improvement** brings your text back. Choose its model in **Settings → Composer Plus → Improve prompt → Model**.

**Can the agent stop marking its own work as done, like the verifier loops in loop engineering?** Yes, with **Goal check** (on by default): start a goal with `/goal`. When the agent says the goal is complete, the project's tests run and an independent model call checks the goal against the chat; if either fails, the goal stays open and the agent reads why. Set your own test command, a time limit or a token limit with **Edit** in the **Goal check** row under the goal.

**Can the agent remember my preferences across chats, like DS Bot's memory?** On by default (Assistant keeps its notes there). Switch it off in **Settings → Composer Plus**. A saved off stays off. **Automatic memory suggestions** can save notes after a finished turn. New chats read saved project notes. Ask the agent to remember something and it saves it at once. To see or change the notes, click **Open memory** in the same row and write what to change.

**I or the AI made a wrong change to the memory. Can I get the old notes back?** Yes, with **Memory version history** (on by default): in **Open memory**, select the project, then **History**. Select the version before the change to see what comes back, then **Restore**.

**Can I share the project memory with my team or another agent tool?** Yes, with **Export memory to AGENTS.md** (on by default): in **Open memory**, select the project, then **Export to AGENTS.md**. Check the diff, then **Write AGENTS.md**, and commit the file.

**Can the AI suggest what to keep from a long chat?** **Automatic memory suggestions** On by default. It needs project memory on. After each finished turn, the chat's own model reads the new messages that you typed and saves up to 10 lasting notes by itself. No window opens and no question comes. Each note has a link to the chat and the message that it came from. A new note is on trial first (**On trial** in **Open memory**): it does not go into the prompt of later chats or into `AGENTS.md`, but the agent finds it with `memory_recall`. It becomes lasting when you say the same thing again in another chat or on another day. A rule for the future (for example "from now on") is lasting at once. When you say that a note on trial is wrong, it is removed. Use **Open memory** to see, correct or remove a note. Switch the feature off in Settings → Composer Plus.

**Can I see all my chats as a kanban board and start new ones from it?** Yes, with **Task board** (on by default): open it in the left sidebar. Each chat is a card in **Doing**, **Review** (it waits for you) or **Done**. **New task** opens dsh's new chat in the project, and the board comes back when your first message goes; click **Answer** on an orange card to answer it without opening the chat. **Clear all** in **Done** asks first and takes the finished cards that you read off the board; **Undo** and **Removed (N)** bring them back, and the chats stay in dsh.

**Can I have a personal assistant chat that reminds me and manages my other chats?** Yes, with **Assistant** (on by default): click Damon in the left sidebar. It sets reminders with dsh's scheduled tasks, searches the web, lists and reads your chats, and sends a message to a chat or starts, stops or archives one only after you approve it. There are two exceptions: **Automatic queue review** (on by default) starts the queued tasks by itself, and in dsh's Auto review access mode, Auto review decides. Keep your profile in its project memory, topic "profil".

**Can the assistant stay out of my chat list and work like a bot?** Yes. **Assistant apart from chats** takes its chat out of the sidebar list and shows its state on the Damon row (orange while it waits for you). **Assistant messages only** hides its work steps. **Assistant always free** makes it give every longer step to a background subagent, so it answers at once. **Assistant news from chats** (on by default and it uses tokens) makes it tell you when another chat finishes, fails or waits for you. Switch it off in **Settings → Composer Plus**. By default (**Automations only**) it tells you only about the turns that a scheduled task started (also in a chat that you started), after each of these turns, as a subagent reports; choose **All chats** under **Tell me about** to hear about every chat.

**Can dsh back up my chats and settings, like dsh-backup?** Yes: **Settings → Composer Plus → Backup → Back up now**. It writes the same archive format into `~/.dsh/backups`. Move the whole `~/Desktop/dsh-backups` folder (with its `vault/` folder, where dsh-backup keeps the secrets) into `~/.dsh/backups` while dsh is closed, as the [Backup limits](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/limits/en.md) say: then dsh-backup's archives show and restore too. Then remove dsh-backup: it archives the whole dsh home, so its archives would also hold every Composer Plus archive. Switch on **Automatic backup** for a schedule.

**dsh does not start any more. How do I restore a backup?** Open the backup folder `~/.dsh/backups` (a hidden folder: in the Finder, choose Go → Go to Folder and type `~/.dsh/backups`; on Windows, type `%USERPROFILE%\.dsh\backups` in the File Explorer address bar) and double-click `Composer Plus Rescue.command` (Linux: `composer-plus-rescue.sh`, Windows: `Composer Plus Rescue.cmd`). Choose **3) Restore a backup**, pick one and type `RESTORE`. It works without dsh.

**How do I move dsh to a new computer?** On the old one: **Backup** → **For another computer** next to a backup. Copy that folder to the new computer, install dsh there, quit it, open `Composer Plus Rescue` in the copied folder and restore. Enter your API keys again (they stay on the old computer).

**A chat does not open after a crash. Can I repair it?** **Settings → Composer Plus → Session log check → Check session logs**. A damaged chat comes back from the newest backup with **Repair from backups** (the messages after that backup are lost).

**How do I reorder queued messages in dsh?** Drag the ⠿ grip on a queued message, or focus it and press `↑` / `↓`.

**How do I fix a typo in a queued message?** Double-click the message in the queue, change the text and press `Enter` (`Esc` cancels). It keeps its place in the queue. You can also remove its images and files there, or add new ones.

**How do I clear all unread dots of a project at once?** Sidebar → the project's **…** button → **Mark all as read**.

**Can I link to one message in a long chat?** Yes: hover the message and click **🔗**. Send the link in a chat: on dsh 0.2.1 and later a click on it opens the chat at that message.

**I rolled back a turn by mistake. Can I get it back?** Yes, with **Redo** above the composer, right after the rollback: it starts a new chat from just before the rollback with the same messages, and **Chat and files** also puts the files back.

**Which chat changed this file?** Right sidebar → **Changes** → the file's **…** → **Chats that changed this file**. Click a row to open that chat at the request that made the change.

**Can I search inside one long chat?** Yes: press `Cmd+F` on a Mac (`Ctrl+F` on Windows and Linux) in the chat. **Find in chat** highlights every match and moves between them with `Enter` and `Shift+Enter`.

**How do I see only the files that one chat changed?** Right sidebar → **Changes** → **This chat**. Click **␣** to hide changes that are only whitespace.

**How do I stop the agent from running `npm publish` or `git push --force`?** **Settings → Composer Plus → Blocked commands**: type `npm publish`, choose **block** or **ask first**, then click **Add**. **block** refuses the command and the agent asks you; **ask first** shows the approval card each time. Protected files covers the agent's file tools; Blocked commands covers its shell commands.

**Can I tell the agent why I rejected a tool call?** Yes, with **Reject with note** (on by default): click **Reject with note…** on the approval card, write why or what to do instead, and click **Reject**. The agent reads the rejection and your note in the same turn.

**How do I give the agent a password or a token without writing it in the chat?** With **Secret input** (on by default): ask the agent to use `request_secret`, or wait until it asks. Type the value in the card on the tool's row and click **Save**. The agent gets only the path of a file that holds the value, and the file is deleted when the turn ends. A subagent, or a chat that works on a task that Damon started or gave it, gets no card: the agent reports the needed secret to its parent agent, which asks you, or to Damon, who asks you.

**How do I quote a whole message or just a passage?** **Quote in reply** Use the quote button below your message or a finished AI answer to insert its full text at the caret. For a passage, select it and click Quote or right-click for Copy or Quote.

**Why does the wheel scroll instead of zooming?** Scroll over a long list to see more cards. Scroll over the background or use + and − to zoom.

**How do I show the agent the exact lines of a file?** Open the file in the right sidebar (**Workspace files**), select the lines and click **Quote** above the selection (**Quote from file preview**, on by default). The composer gets the path and the line numbers (for example `src/login.js:2-3`) and the lines as a code block; write your question below them.

**Can I ask something while the agent works, without stopping it?** Type the question and click **Ask in a side chat** in the composer (**Side chat**, on by default). A read-only copy of the chat answers it while the chat goes on. In the side chat, **Bring back** puts the answer into the chat's composer.

**How do I tell the agent what to change in its diff?** In **Changes panel**, open the file's diff, click **+** at a line and write a note (**Diff notes**, on by default). Then click **Send to composer**: the notes go into the composer with the file, the line numbers and the lines.

**How do I stop Auto Review asking about the same tool in one chat?** Click **Allow for this chat** on the approval card. It covers that exact tool in that chat only, for 1 hour by default; revoke it from the header chip. Change the time in **Settings → Composer Plus → Allow for this chat**.

**I lost my iPhone. How do I stop it from reaching my Mac?** Click **Mobile connect** at the bottom left of the sidebar and click **Remove** next to that iPhone. Its key stops working at once; it can come back only with a new pairing that you approve on the Mac.

**How do I continue a chat of my other Mac from this one?** On the other Mac, switch on **Settings → Composer Plus → Remote computers** and **Let other computers open this Mac**, click **Create pairing link** and copy the link (send it to yourself, for example with AirDrop or Notes). On this Mac, switch on **Remote computers** too, pick **Add a computer…** in the picker of the left sidebar (under the brand, above **New session**), paste the link, type a **Name** and click **Connect**, then click **Approve** on the other Mac. From then on, click the name of that computer in the picker: it fills this window. To come back, click **This Mac** in the same place; this Mac's chats keep running meanwhile.

**Can I lock Tether with Face ID?** Yes: in Tether, **Settings → Privacy → Lock with Face ID**. Tether then asks for Face ID (or the passcode) when it opens and when you come back to it.

**How do I show only the projects I used today in the dsh sidebar?** Sidebar → view options (sliders icon) → **Active in the last 2 hours**. Select it again to show all projects.

**How do I copy a project's folder path in dsh?** Right-click the project in the sidebar → **Copy path**.

**How do I keep a project at the top of the dsh sidebar?** Right-click the project in the sidebar → **Pin project**. Every pinned project shows above every unpinned project and group (in **Workspace Tree** a pinned project inside a group also stays first inside its group, and its copy at the top carries the group name). **Unpin project** puts it back in its place. On dsh 0.2.0 and 0.2.1, right-click or press Shift+F10 for the Composer Plus menu. From 0.2.2, use dsh’s own project menu (also available via …). With **Assistant status panel** enabled, the top copy also has a button for the project’s conversations.

**How do I collapse all projects in the dsh sidebar at once?** Click the collapse button next to the view options (sliders icon). It shows while at least one project is open.

**How do I get macOS / Windows notifications when a dsh task finishes or needs approval?** Keep **Background notifications** on (default) and allow notifications for DeepSeek Harness in the OS settings.

**Can dsh open the chat that asks me a question by itself?** Yes, with **Open waiting chat when idle** (on by default): when a chat waits for an answer, an approval or a plan review and you do not use dsh for 30 seconds, dsh opens it. A chat that finished a turn that you have not read (the green dot) opens the same way, after the orange ones. While you type, scroll or move the mouse, it waits.

**Can I jump to the next chat that waits for me?** Yes, with **Next waiting chat** (on by default): press `Cmd+Shift+E` (`Ctrl+Shift+E` on Windows and Linux) or click the button with the count in the sidebar header. Chats that ask a question or wait for an approval come first, then chats that finished a turn that you have not read.

**Can I answer an agent's options with one click?** Yes, with **Option buttons** (on by default): when an answer ends with an "Options" list, click a button under it. It sends "Option N: …" as your message. On a question card of the agent, press 1–9.

**Can I send the agent's approval sentence without typing it?** Yes, with **Approve button** (on by default): when the agent needs a written approval, it writes the sentence in an `onay` block. Click **Approve** under the answer: the exact sentence goes as your message, so Auto review sees it from you. An answer may have up to five `onay` blocks. With two or more safe sentences, each is a tick box, all ticked at first; one click sends only the ticked sentences in one message, each with its own `onay-jetonu` line. The whole message, including tokens, is at most 500 characters. No tick, an invalid selection or a selection over that limit turns send off, with a short note saying why. A single safe block keeps the old button. Live deploy, live database or SAP write, release or publish, removal and a message to a person keep their own block and button. The grouping rule is lexical and over-inclusive, so a doubtful sentence stays single too. Limitation: the local Auto review token reader accepts only one token line in a typed human message; generated tokens lack a human-typed source, so reviewer acceptance is not verified and `NOT FOUND` is possible.

**How do I switch the DeepSeek Harness interface to Turkish, Spanish, Japanese…?** Settings → Composer Plus → **Application language**.

**How do I use dsh from my iPhone?** Build the Tether app from `tether/ios` (Xcode), switch on **Settings → Composer Plus → Mobile connect (iPhone)**, click **Mobile connect** at the bottom left, scan the QR code (iPhone Camera or **Scan code** in Tether), tap **Connect** and click **Approve**. Away from home, use Tailscale on both devices.

**How do I make New session always open in the same project?** Settings → Composer Plus → **Default workspace for New session** → **Open New session in** → choose the project. The `+` next to another project still opens that project.

**How do I run several features of one project at the same time, each on its own branch?** With **Branch per chat**: on the New chat screen, the branch button shows **New branch** by default: send the first message. Each chat gets its own branch and worktree folder, with your `.env` and `node_modules` when `.worktreeinclude` lists them. The chat header shows which branch you are on.

**Can the sidebar show each branch of a project, and move my chat when the agent creates a branch?** Yes, with **Branches in the workspace tree** (off by default): switch it on in Settings → Composer Plus, then choose dsh's **View options** → **Workspace Tree**. Each branch with a worktree in `<project>/.worktrees/` shows inside its project. When you ask the agent in the project folder to create a branch and work there, and the folder has no uncommitted changes, the chat moves into the branch by itself. Delete the branch's folder and it leaves the list; its chats go to **Ungrouped**.

**Can I send a photo from my iPhone?** Yes. In a Tether chat, tap **+** next to the message field → Camera, Photos (up to 4) or Paste image. The photos go to the chat on the Mac as attachments of your message, so the model sees them.

**Can dsh run the next command without asking the model again?** Yes, with **Planned steps** (on by default): switch it off in Settings → Composer Plus. The model can then plan its next commands with a condition, for example "run the tests when the build passes", and Composer Plus runs a step without a new model call when the result meets the condition. Approvals and the sandbox stay as they are.

**Can the agent ask a stronger model mid-task?** Yes, with **Advisor model** (off by default): switch it on in Settings → Composer Plus and choose its **Model**. The agent can then call the tool `advisor` at a hard decision point; the model that you chose reads the chat and answers in the same turn. Each chat has a small number of uses (3 by default).

**Where does the Turkish skill come from, and can I remove it?** From [yucezerey/turkish-anti-ai-skill](https://github.com/yucezerey/turkish-anti-ai-skill) on GitHub (MIT). Composer Plus installs it only while **Application language** is Türkçe, keeps only its Markdown files and runs none of its scripts. To remove it, switch off **Turkish skill pack** in Settings → Composer Plus: the skill and the downloaded copy go at once.

**How do I report a bug or ask for a feature in Composer Plus?** Settings → Composer Plus → **Report an issue…** (or a chat's **…** menu → **Report a Composer Plus issue…**). Pick a type, describe it in your own language and click **Write draft**. Check the English draft, then click **Open issue**.

**How can the agent clean up a messy codebase?** Type `/untangle-codebase` in a chat (**Untangle codebase**, on by default), optionally with an area, for example `/untangle-codebase src/api`. The agent first lists the copies, hidden links, needless wrappers, dead code and special cases, then fixes them as a goal and checks again with subagents. Start it in a chat of **Branch per chat**, so the work stays on its own branch.

**Does it work with the desktop app?** Yes: Settings → Plugins → **Add plugin** → `dsh-composer-plus`. Tested on dsh 0.2.2-rc.5, 0.2.3-alpha.2, 0.2.3-alpha.3, 0.3.0-rc.2, 0.3.0-rc.5 and 0.4.0-alpha.1 (web). The desktop app was not tested on this version.

**Does Composer Plus check my project's instruction files?** Yes, with **Instruction file check** (off by default). Turn it on in **Settings → Composer Plus** and choose a project. It reads the root `AGENTS.md`, `CLAUDE.md`, `AGENTS.local.md` and `CLAUDE.local.md` without running any command they name. It reports missing npm/pnpm/yarn/bun scripts, missing relative paths in code spans, dead relative imports, files over 200 lines, a total raw UTF-8 size over DSH's 65,536-byte project limit, and `@path` lines that DSH ignores. Limits: only those four root files are read. A symlink is read only when its target is a regular file inside the project; other symlinks and FIFOs are skipped. Only relative paths and scripts declared in `package.json` are checked; paths or commands it cannot decide are not reported. Desktop only and read-only.

**Can Composer Plus warn me when a rule or instruction file disappeared?** Yes, with **Lost rule warning** (on by default). In **Settings → Composer Plus** → **Lost rule warning**, choose a project. It compares only the last commit with the files now, read-only, and warns when an `AGENTS.md` or `CLAUDE.md` file in HEAD is missing now or an allow/ask/deny rule in `.claude/settings.json` or `.claude/settings.local.json` is missing or weaker. Switch the row off to stop the check; the saved choice stays after a reload. Limits: older commits and other branches are not checked, rules are compared only by text and strictness, and a folder without readable git history shows a note, not a warning. Desktop only.

**Does Composer Plus block a merge when the review did not pass?** Yes, with **Review lock** (off by default). Turn it on in **Settings → Composer Plus**. In a chat whose task has the after_review merge line, the Host records the project tree before and after each direct reviewer subagent run and reads the reviewer's final verdict. The merge or push into main runs only when the reviewer changed no file and gave a clear verdict (the review-guard no-findings sentence, review-guard finding lines, a line with the number of findings of each level P0 to P4, or `Verdict: ready`). Otherwise the command is denied before it runs, the model reads the reason and ends the turn, and no second review round starts. Turn the row off to allow the same command again. After a P0, P1 or P2 finding, the merge runs only when a commit changed a file after that review and Test gate is on for the project; a second review is not necessary. Limits: it sees only git-visible files in the reviewer's folder, so an edit in an external editor outside git (for example an ignored file) is not covered; a git alias, a shell variable, another tool or API, or a command form the text parser does not cover can go around its command text check. Only direct after_review subagent runs started while the switch is on count; merges or pushes to other branches and merges through another program are not gated. Desktop only.

**Can Composer Plus run my project's test before a merge into main?** Yes, it is a mandatory built-in guard (always on, with no Settings switch or skip bypass). Before a chat or its subagent merges or pushes into `main` or `master`, the Host checks a clean working tree with those exact files and runs the project's detected local test command (or verifies a green GitHub Actions CI run on a commit with the exact same git tree when no local root test command is defined). A clean repository with neither a local test command nor GitHub Actions workflows passes with a note. Limits: it reads only bash and pwsh calls on this computer, so it does not see a merge by another program, over SSH or on github.com.

## Development

Screenshots are regenerated from a throwaway dsh with a fake model and made-up demo projects (`acme-web`, `weather-cli`, `docs-site`), so they contain no real data. Feature thumbnails go to `assets/features/` (shipped, shown in Settings); README-only pictures go to `docs/images/` (not in the npm package):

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

**Rule for new features:** every feature row in Settings → Composer Plus shows a screenshot. Add the feature id to `SHOT_OF` in `client.js` and to `SHOTS` in `index.js`, and ship `assets/features/<id>.webp` (taken from the throwaway demo dsh, English UI, about 60 kB or less). Add the feature, with the same image, to `docs/features.json` and run `npm run build:readme`: it writes the feature pages `docs/features/<id>.md`, the feature list of `README.md` and of each translated `README.<id>.md`, and the list in `llms.txt`. `test/shots.test.mjs` fails when a feature has no screenshot, and `test/browser-settings-shots.mjs` checks the real Settings page. The full checklist for every change is in [AGENTS.md](AGENTS.md).

The tests run the real `client.js` against a fake React/DOM and the real `index.js` (Host half) against a temporary git repository. The Tether gateway tests (`test/tether-gateway.test.mjs`) use a mock dsh host and a real TLS gateway. The iPhone app is in `tether/ios` (see [tether/README.md](tether/README.md) and [tether/AGENTS.md](tether/AGENTS.md)). Each Host route, its request and whether Tether can call it is listed in [docs/ROUTES.md](docs/ROUTES.md). `PLAYWRIGHT=… node test/browser-history.mjs <dsh lib/bin.js>` checks input history in a real browser against a throwaway `dsh web` with its own `DSH_HOME`; with a running `dsh web` URL (`'<dsh web URL with ?token=…>'`) it checks only the switched-on step.

Language packs are data-only JSON in `locales/<id>.json`, embedded into the single client entry by `npm run build:locales` (no translation service or runtime download). `npm test` checks every pack for full key coverage, identical placeholders and line breaks, and the system/override behaviour. For isolated real-app checks with a locally installed Playwright:

```sh
PLAYWRIGHT=/path/to/playwright node test/browser-language.mjs /path/to/dsh/lib/bin.js
```

## License

MIT

`assets/skills/untangle-codebase/SKILL.md` is the `untangle-codebase` skill of [caldoai/skills](https://github.com/caldoai/skills), © 2026 Maze, under the MIT License ([its license](assets/skills/untangle-codebase/LICENSE)).

The guard keeps bounded hashes of recent results and line positions. Overlap advice never blocks a task; only unchanged identical calls can be refused. Unknown shell forms use exact-call matching. It cannot prove task completion or catch every semantic loop.
