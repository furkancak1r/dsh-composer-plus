# dsh-composer-plus — 适用于 DeepSeek Harness 的 Composer Plus

<div align="center">

[![npm](https://img.shields.io/npm/v/dsh-composer-plus)](https://www.npmjs.com/package/dsh-composer-plus)
[![test](https://github.com/furkancak1r/dsh-composer-plus/actions/workflows/test.yml/badge.svg)](https://github.com/furkancak1r/dsh-composer-plus/actions/workflows/test.yml)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

[English](README.md) · **中文** · [Türkçe](README.tr.md) · [Español](README.es.md) · [Português (Brasil)](README.pt-BR.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Bahasa Indonesia](README.id.md) · [Tiếng Việt](README.vi.md) · [हिन्दी](README.hi.md)

本文是译文，内容以英文版 [README.md](README.md) 为准。

为 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（dsh）桌面版和网页版界面带来 Codex 风格的实用功能：改动面板、滑动卡片式的功能创意、能搜索消息文字的侧边栏搜索、可同时恢复文件的回合回退、把对话删除到废纸篓、输入框下方的项目名称、侧边栏中的项目状态、输入历史、计划模式快捷键、一键继续、重启后继续运行中的对话、队列拖拽排序、会话深层链接、以 Markdown 格式导出对话、按对话授予的 Auto Review 许可、后台通知、通过 Tether 应用在 iPhone 上访问，以及自动更新。

**一句话概括：** 这是一个 DeepSeek Harness 插件（npm 包 `dsh-composer-plus`，在 设置 → 插件 中显示为 **Composer Plus**）。它添加了 git 改动面板、Tinder 式的功能创意卡片、也能查找消息中词语的侧边栏搜索、↶ 回合回退（仅对话，或对话和文件）、删除对话、输入框下方的项目名称、↑/↓ 输入历史、Shift+Tab `/plan` 切换、一键 ▶ 继续、重启后继续、拖拽调整队列顺序、复制会话链接、导出为 Markdown、Auto Review “本对话内允许”、后台通知、iPhone 访问（手机连接，Tether 应用）、11 种额外界面语言和自动更新。

<p align="center"><img src="docs/images/hero.webp" width="820" alt="装有 Composer Plus 的 DeepSeek Harness：正在运行的项目在侧边栏中显示加载图标，改动面板显示 git diff"></p>
<p align="center"><img src="docs/images/damon.webp" width="820" alt="带演示数据的 Damon 对话和状态面板"></p>

</div>

<!-- BEGIN GENERATED CONTENTS: the links follow the headings of this file; run npm run build:readme -->

## 目录

- [安装](#安装)
- [功能](#功能)
- [设置](#设置)
- [键盘快捷键](#键盘快捷键)
- [兼容性](#兼容性)
- [隐私与安全](#隐私与安全)
- [故障排除](#故障排除)
- [限制](#限制)
- [常见问题](#常见问题)
- [开发](#开发)
- [License](#license)

<!-- END GENERATED CONTENTS -->

这是非官方的社区插件。检查更新会访问网络（GitHub releases 和 npm registry）；关闭 **自动更新** 后，启动时就不再发出这些请求。 **土耳其语技能包**（默认开启）仅在 **应用语言** 为 Türkçe 时从 GitHub 下载 turkish-anti-ai-skill，并每天检查一次新版本；在 **设置 → Composer Plus** 中关闭它即可停止这些请求。只有在你点击 **推荐功能** 时，**功能创意** 才会调用对话自己的模型。**下一条消息预测**（默认开启）每完成一个回合都会调用一次在设置中选择的模型（除非你另选，否则为 dsh 的默认模型），不需要点击；在 **设置 → Composer Plus** 中关闭它，即可停止这些调用。**输入时补全**（默认关闭）在你开启后，会在你每次输入停顿时调用为它选择的模型（默认使用预测的模型）。只有在你点击魔法棒时，**优化提示词** 才会调用模型。**任务看板** 会为你在看板上开始的每个任务调用一次新对话的模型，用来生成标签。使用 **AI 摘要** 设置时（默认是 **快速（不用 AI）**），当你在看板或 Tether 中查看正在运行的任务的进度时，它还会调用该对话的模型，写一段简短的进度说明。**目标检查**（默认开启）在智能体每次于自动轮次中把 `/goal` 标记为完成时调用一次模型。**手机连接**（默认关闭）只有在你开启后，才会接受来自本地网络或 tailnet 的 iPhone 连接。

## 安装

**桌面应用：** 设置 → 插件 → **添加插件** → 输入 `dsh-composer-plus` → **立即启用**。
也可以粘贴 `https://github.com/furkancak1r/dsh-composer-plus` 来代替 npm 包名。

**网页版 / CLI profile：**

```sh
dsh plugin --profile web add dsh-composer-plus
```

然后重启 dsh。（CLI 无法安装到桌面版 profile 中；桌面版 profile 由应用自己管理。）

> dsh 使用的 pnpm 会跳过发布不到 24 小时的版本。刚发布新版本时，请加上版本号：`dsh-composer-plus@1.44.0`。

## 功能

<!-- BEGIN GENERATED FEATURES: edit docs/features.json, then run npm run build:readme -->

- <a id="feature-changespanel"></a>[改动面板](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-changespanel)
- <a id="feature-featureideas"></a>[功能创意](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-featureideas)
- <a id="feature-contentsearch"></a>[内容搜索](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-contentsearch)
- <a id="feature-turnrollback"></a>[回合回退](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-turnrollback)
- <a id="feature-deletechat"></a>[删除对话](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-deletechat)
- <a id="feature-projectname"></a>[输入框中的项目名称](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-projectname)
- <a id="feature-inputhistory"></a>[输入历史](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-inputhistory)
- <a id="feature-plantoggle"></a>[Shift+Tab 计划模式](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-plantoggle)
- <a id="feature-keepfocus"></a>[保持输入框焦点](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-keepfocus)
- <a id="feature-longpaste"></a>[长文本粘贴为文件](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-longpaste)
- <a id="feature-questionfit"></a>[问题卡片适应窗口](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-questionfit)
- <a id="feature-headerfit"></a>[对话标题栏适应窗口](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-headerfit)
- <a id="feature-windowsize"></a>[记住窗口大小](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-windowsize)
- <a id="feature-codextheme"></a>[Codex 深色主题](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-codextheme)
- <a id="feature-lightspinners"></a>[轻量运行图标](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-lightspinners)
- <a id="feature-subagentrunning"></a>[标题栏显示运行中的子代理](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-subagentrunning)
- <a id="feature-continuebutton"></a>[一键继续](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-continuebutton)
- <a id="feature-resumeafterrestart"></a>[重启后继续](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-resumeafterrestart)
- <a id="feature-outageresume"></a>[AIProxy 中断后继续](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-outageresume)
- <a id="feature-queuereorder"></a>[队列拖拽排序](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-queuereorder)
- <a id="feature-queueedit"></a>[原地编辑排队消息](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-queueedit)
- <a id="feature-stopsendfirst"></a>[停止后发送的消息优先](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-stopsendfirst)
- <a id="feature-copydeeplink"></a>[复制会话链接](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-copydeeplink)
- <a id="feature-copymessagelink"></a>[复制消息链接](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-copymessagelink)
- <a id="feature-exportmarkdown"></a>[将对话导出为 Markdown](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-exportmarkdown)
- <a id="feature-copyprojectpath"></a>[复制项目路径](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-copyprojectpath)
- <a id="feature-projectpin"></a>[置顶项目](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-projectpin)
- <a id="feature-projectpicker"></a>[新对话中的项目搜索](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-projectpicker)
- <a id="feature-defaultworkspace"></a>[新会话的默认工作区](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-defaultworkspace)
- <a id="feature-findinchat"></a>[在对话中查找](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-findinchat)
- <a id="feature-worktreechats"></a>[每个对话一个分支](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-worktreechats)
- <a id="feature-branchtree"></a>[工作区树中的分支](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-branchtree)
- <a id="feature-nextprediction"></a>[下一条消息预测](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-nextprediction)
- <a id="feature-typingcompletion"></a>[输入时补全](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-typingcompletion)
- <a id="feature-promptimprove"></a>[优化提示词](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-promptimprove)
- <a id="feature-goalcheck"></a>[目标检查](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-goalcheck)
- <a id="feature-goalcontinue"></a>[目标继续](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-goalcontinue)
- <a id="feature-handoffchat"></a>[在新对话中继续](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-handoffchat)
- <a id="feature-contextbreakdown"></a>[上下文明细](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-contextbreakdown)
- <a id="feature-plannedsteps"></a>[计划步骤](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-plannedsteps)
- <a id="feature-advisor"></a>[顾问模型](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-advisor)
- <a id="feature-turkishskill"></a>[土耳其语技能包](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-turkishskill)
- <a id="feature-untanglecodebase"></a>[理清代码库](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-untanglecodebase)
- <a id="feature-protectedfiles"></a>[受保护的文件](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-protectedfiles)
- <a id="feature-blockedcommands"></a>[禁止的命令](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-blockedcommands)
- <a id="feature-taskboard"></a>[任务看板](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-taskboard)
- <a id="feature-pdos"></a>[今日与任务](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-pdos)
- <a id="feature-virtualmemory"></a>[Damon 虚拟记忆](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-virtualmemory)
- <a id="feature-assistant"></a>[助理](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-assistant)
- <a id="feature-assistantapart"></a>[助理独立于对话](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-assistantapart)
- <a id="feature-assistantchatview"></a>[助理只显示消息](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-assistantchatview)
- <a id="feature-assistantcallouts"></a>[助理提示框](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-assistantcallouts)
- <a id="feature-assistantfree"></a>[助理始终空闲](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-assistantfree)
- <a id="feature-assistantnotify"></a>[助理播报对话动态](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-assistantnotify)
- <a id="feature-assistanttodos"></a>[助理状态面板](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-assistanttodos)
- <a id="feature-assistantreplycards"></a>[助理回复卡片](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-assistantreplycards)
- <a id="feature-projectmemory"></a>[项目记忆](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-projectmemory)
- <a id="feature-memoryhistory"></a>[记忆版本历史](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-memoryhistory)
- <a id="feature-memoryexport"></a>[把记忆导出到 AGENTS.md](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-memoryexport)
- <a id="feature-memorysource"></a>[记忆笔记来源链接](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-memorysource)
- <a id="feature-memorycopy"></a>[把记忆复制到其他项目](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-memorycopy)
- <a id="feature-memorystale"></a>[查找过时的记忆笔记](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-memorystale)
- <a id="feature-memoryperchat"></a>[此对话不使用记忆](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-memoryperchat)
- <a id="feature-memorysuggest"></a>[从对话中建议记忆笔记](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-memorysuggest)
- <a id="feature-allowforchat"></a>[本对话内允许](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-allowforchat)
- <a id="feature-rejectnote"></a>[拒绝并附言](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-rejectnote)
- <a id="feature-secretinput"></a>[密钥输入](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-secretinput)
- <a id="feature-quotereply"></a>[引用回复](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-quotereply)
- <a id="feature-previewquote"></a>[从文件预览中引用](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-previewquote)
- <a id="feature-sidechat"></a>[旁支对话](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-sidechat)
- <a id="feature-diffcomments"></a>[差异批注](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-diffcomments)
- <a id="feature-projectstatus"></a>[项目状态](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-projectstatus)
- <a id="feature-sessionbranch"></a>[对话行显示 Git 分支](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-sessionbranch)
- <a id="feature-markprojectread"></a>[全部标为已读](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-markprojectread)
- <a id="feature-activeprojectsfirst"></a>[活跃项目置顶](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-activeprojectsfirst)
- <a id="feature-recentprojects"></a>[近期项目筛选](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-recentprojects)
- <a id="feature-collapseprojects"></a>[折叠全部项目](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-collapseprojects)
- <a id="feature-statusorder"></a>[按状态排序](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-statusorder)
- <a id="feature-notifications"></a>[后台通知](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-notifications)
- <a id="feature-idleswitch"></a>[空闲时打开等待中的对话](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-idleswitch)
- <a id="feature-nextwaiting"></a>[下一个等待中的对话](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-nextwaiting)
- <a id="feature-optionpicks"></a>[选项按钮](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-optionpicks)
- <a id="feature-approvebutton"></a>[批准按钮](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-approvebutton)
- <a id="feature-language"></a>[应用语言](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-language)
- <a id="feature-mobileconnect"></a>[手机连接（iPhone）](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-mobileconnect)
- <a id="feature-remotecomputers"></a>[远程电脑](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-remotecomputers)
- <a id="feature-autoupdate"></a>[自动更新](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-autoupdate)
- <a id="feature-featurefilter"></a>[开/关筛选](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-featurefilter)
- <a id="feature-categoryfilter"></a>[类别筛选](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-categoryfilter)
- <a id="feature-issuereport"></a>[报告问题](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-issuereport)
- <a id="feature-backup"></a>[备份](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-backup)
- <a id="feature-autobackup"></a>[自动备份](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-autobackup)
- <a id="feature-sessiondoctor"></a>[会话日志检查](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-sessiondoctor)
- <a id="feature-rescueconsole"></a>[救援控制台](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-rescueconsole)

<!-- END GENERATED FEATURES -->

按钮、工具提示、提示信息和通知都会使用所选的 dsh 语言（见下文的“应用语言”）。

## 设置

每项功能都可以单独开启或关闭：dsh **设置 → Composer Plus**。每一行都有一张小截图：将鼠标悬停在上面可查看放大的预览，点击可按原尺寸打开（按 `Esc` 关闭）。顶部的 **搜索功能** 框会按名称或描述筛选页面（支持任何语言，不区分大小写和重音符号）；按 `Esc` 可清空。旁边的 **全部**、**已开启**、**已关闭** 分别显示所有功能、仅已开启的功能或仅已关闭的功能（关闭 **开/关筛选** 可隐藏这些按钮）。其后的 **类别** 菜单只显示 dsh 某一部分的功能，例如 **输入框和队列**（关闭 **类别筛选** 可隐藏它）。每一行都有一个开关和一段简短说明；更改会立即生效，不需要重启，并会保存在该设备上。行名后面的小 **?** 会在与 dsh 界面语言相同的[功能页面](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md)中打开该功能所在的行。除 **手机连接**、**重启后继续** 和 **输入时补全** 外，所有功能默认开启。这三项以及 **内容搜索**、**回合回退**、**下一条消息预测** 和 **目标检查** 的开关由 dsh 的 Host 保存，因此它们对每个窗口都有效，并在重启后保留。**下一条消息预测**、**输入时补全**、**优化提示词** 和 **目标检查** 的 **模型** 选择也由 Host 保存（**输入时补全** 默认 **与“下一条消息预测”相同**，**优化提示词** 和 **目标检查** 默认 **与对话的模型相同**）；**本对话内允许** 的 **时限**（默认 1 小时）也由 Host 保存。**内容搜索** 只有在重启 dsh 后才会改变（dsh 在启动时读取它）；在此之前，它所在的行会显示 **重启 dsh 后此更改生效。**

<p align="center"><img src="docs/images/settings.webp" width="720" alt="设置 → Composer Plus：功能搜索、语言选择器、更新行和每项功能的开关，悬停时显示截图预览"></p>

### 应用语言

打开 **设置 → Composer Plus → 应用语言**，然后选择 **系统语言** 或 13 种语言之一：

English · 中文 · Türkçe · Español · Português (Brasil) · Français · Deutsch · Русский · 日本語 · 한국어 · Bahasa Indonesia · Tiếng Việt · हिन्दी

<p align="center"><img src="docs/images/language-tr.webp" width="720" alt="已切换为 Türkçe 的 DeepSeek Harness 界面"></p>

整个应用会立即切换语言。这个选择保存在 dsh 自己的 `locale.preference` 中（与 通用设置 → 语言 是同一个设置），因此重启后依然有效。**系统语言** 会清除这个选择：桌面应用跟随操作系统语言，网页版跟随浏览器语言，不支持的语言会回退为英语。安装插件绝不会覆盖你已经选择的语言。

每个语言包有 6,576 条文本：dsh `0.2.2-rc.5`、`0.2.3-alpha.2` 和 `0.2.3-alpha.3` 的全部界面文本（对话、侧边栏、设置、审批、自动化任务、文件预览、插件管理器、插件市场）、插件自己的控件，以及常用的 [dsh-rewind](https://github.com/SiriLee/dsh-rewind) 插件。以下内容不会翻译：你的消息、模型输出、代码、斜杠命令名称（`/plan`、`/compact`）、由提供商定义的标签（例如推理强度 `High`）、其他插件的文本，以及桌面应用的原生菜单和更新对话框（dsh 只提供这些内容的英文和中文版本）。较新版本的 dsh 新增的字符串，在语言包更新之前会以英文显示。如果其他插件已经提供了某种语言，该语言仍由那个插件提供。 从 dsh 0.2.2 起，dsh 自带 日本語、Español、Français、Deutsch 和 Русский：这些语言使用 dsh 自己的文本，语言包只补充插件自己的文本（Português (Brasil) 仍是 dsh 的 Português 之外的单独语言）。

## 键盘快捷键

| 按键 | 位置 | 操作 |
|---|---|---|
| `↑` / `↓` | 空输入框 | 上一条 / 下一条已发送的消息 |
| `Shift+Tab` | 输入框 | 添加/移除 `/plan `，或退出计划模式 |
| `↑` / `↓` | 获得焦点的队列把手 | 移动排队的消息 |
| `Esc` | 拖动过程中 | 取消移动 |
| `→` / `←` | 功能创意页面 | 实现 / 跳过最上面的卡片 |
| `↓` | 功能创意页面 | 把最上面的卡片保存到项目的“稍后”列表 |
| `↑` | 功能创意页面 | 不做规划，直接实现最上面的卡片 |
| `Z` | 功能创意页面 | 找回最后一张跳过的卡片 |
| `Enter` | 新对话的项目菜单，搜索框 | 选择第一个匹配项 |
| `↑` / `↓` | 新对话的项目菜单 | 在显示的项目之间移动 |
| `Esc` | 新对话的项目菜单，搜索框 | 清空搜索（再按一次关闭菜单） |
| `Tab` | 显示预测的空输入框 | 把预测放入输入框 |
| `Tab` | 光标后的灰色补全 | 把补全添加到消息中 |
| `Esc` | 显示预测的空输入框 | 隐藏预测 |
| `Cmd/Ctrl+Z` | 使用 **优化提示词** 后的输入框 | 恢复你输入的文本 |
| `Esc` | **优化提示词** 运行时的输入框 | 取消优化 |
| `Enter` / `Esc` | 排队消息编辑器 | 保存 / 取消编辑 |
| Mac 上为 `Cmd+F`，Windows 和 Linux 上为 `Ctrl+F` | 打开的对话 | 打开 **在对话中查找** |
| `Enter` / `Shift+Enter`、`↓` / `↑` | **在对话中查找** 框 | 下一个 / 上一个匹配项 |
| `Esc` | **在对话中查找** 框 | 关闭查找框 |
| Mac 上为 `Cmd+Shift+E`，Windows 和 Linux 上为 `Ctrl+Shift+E` | dsh 中任意位置 | 打开 **下一个等待中的对话**（可在 dsh 的键盘快捷键页面中更改） |
| Mac 上为 `Cmd+Shift+K`，Windows 和 Linux 上为 `Ctrl+Shift+K` | dsh 中任意位置 | 打开 **任务看板**（可在 dsh 的键盘快捷键页面中更改） |
| `1`–`9` | dsh 的问题卡片（不在其回答输入框中） | 选择该选项（**选项按钮**） |

打开的 `/` 或 `@` 菜单会自己占用这些按键。

## 兼容性

已在 dsh `0.2.2-rc.5`、`0.2.3-alpha.2` 和 `0.2.3-alpha.3`（网页版）上测试。桌面应用未在此版本上测试。每次推送时，CI 都会运行测试。 在 `0.2.3-alpha.2` 和 `0.2.3-alpha.3` 上，有三项浏览器检查仍然失败，而它们在 `0.2.2-rc.5` 上通过：跳转到由重做创建的对话中的消息链接、已关闭任务卡片的检查，以及远程电脑页面的复制检查（dsh 0.2.3 改了自己的复制代码，检查找不到它）。在 `0.2.3-alpha.3` 上的完整运行（2026-12-01，合并 1.36.0 版本之前）中，87 项浏览器检查有 70 项通过；其余 13 项失败的检查在 `0.2.2-rc.5` 上也失败（2026-11-30）。

## 隐私与安全

- **继续：** 经过身份验证的本地接口只会恢复最后一个被中断的回合，会拒绝过期或重复的请求，并保留现有的审批钩子。它不会发送新的用户消息。
- **重启后继续：** 在你开启之前一直关闭。Host 端只在 `$DSH_HOME/storages/dsh-composer-plus/resume.json`（仅所有者可访问）中保存对话 ID 和开始时间，任何数据都不会离开你的电脑。只有当 dsh 自己的日志表明是 dsh（而不是你）停止了最后一个回合时，它才会继续该对话。审批和 Auto Review 照常适用于继续的回合。

- **改动面板：** git 在你的电脑上、在对话自己的文件夹中以只读方式运行，并通过 dsh 经过身份验证的 `/api` 通道调用。它从不提交、暂存或拉取，只显示 git 自己列出的路径。树最多列出 1000 个本地和远程分支，每个分支最多显示最新的 300 个提交：只沿第一父提交，合并提交代表它带入的提交。它从不切换（checkout）分支。**本对话** 会读取对话自己的日志，找出它的文件工具写入的文件，并在一个会立即删除的临时文件夹中，把它们与该对话的回合回退快照进行比较；它不会向你的仓库或快照存储写入任何内容。
- **功能创意：** 在你点击 **推荐功能** 之前，什么都不会运行。点击后，Host 端只读取对话自己的文件夹（浏览器从不发送路径）：顶层条目的名称，README、AGENTS.md 和清单文件（`package.json`、`pyproject.toml`、`Cargo.toml`、`go.mod` 等）的前 6 kB，README 其余部分的大纲（标题、表格行、列表项，最多 6 kB），以及最近提交的标题（`git log --format=%s`，最多 6 kB），总计最多 28 kB。它会跳过 `.env*`、密钥文件和 `node_modules` 等文件夹，并且只读取位于该文件夹内的普通文件：指向文件夹外部的符号链接、FIFO 或设备文件都会被跳过。这份概要会通过 dsh 自己的提供商设置，以一次请求的形式发送给对话所用的模型；它不会被添加到任何对话中。项目中的任何内容都不会被写入。向右滑动的创意会以计划模式新建对话，因此审批和计划审阅照常适用。**直接实现** 不使用计划模式启动对话：模型可以立即修改文件，对话平常的审批和 Auto Review 照常适用。留到以后的创意（标题、概要、理由、工作量）会与项目的文件夹路径一起，保存在 dsh home 下的 `storages/dsh-composer-plus/later.json` 中（仅所有者可访问的文件）；不会向项目写入任何内容。推荐过的创意的历史（标题、概要、理由、工作量、日期、是否已启动）也以同样方式保存在 `storages/dsh-composer-plus/idea-history.json` 中，每个项目最多 200 条（最早的先被移除）；该项目下次 **推荐功能** 时，这些标题会发送给模型。
- **内容搜索：** 没有新的代码来搜索你的对话：插件只是开启 dsh 自带的消息索引（SQLite FTS5，`dsh-session-query-sqlite`），并为它提供一个文件 `$DSH_HOME/cache/composer-plus/session-search.db`（文件和文件夹仅所有者可访问）。这个文件包含你的用户消息和助手消息的文本，因此它的私密程度与 `$DSH_HOME/sessions` 中的对话日志相同。任何数据都不会离开你的电脑。它是 dsh 可以重新生成的副本：你可以在 dsh 关闭时删除它。开关保存在 `$DSH_HOME/storages/dsh-composer-plus/content-search.json` 中。
- **回合回退：** 在你发送每条消息之前，Host 会在它自己的存储 `$DSH_HOME/cache/composer-plus/rollback/<chat>.git`（仅所有者可访问的文件夹）中，为对话的文件夹创建一个 git 快照。快照保存该文件夹中 git 能看到的文件（不包括被忽略的文件）的副本，因此它的私密程度与项目相同。它会读取你仓库中的对象（不会再复制一份 git 已有的内容），并且从不写入你仓库的索引、`HEAD`、分支、标签、stash 或配置；git 在你的仓库中做出的唯一更改，是更新它复用的对象文件的时间戳（这会推迟 `git gc` 对这些文件的清理）。带文件的回退只会写入对话文件夹内的普通文件；它会跳过符号链接、管道以及文件夹外的任何内容。任何数据都不会离开你的电脑。你可以在 dsh 关闭时删除这个存储（此后在发送新消息之前，回退只能用于对话本身）。**删除对话** 也会删除对话的存储。开关保存在 `$DSH_HOME/storages/dsh-composer-plus/rollback.json` 中。带文件的回退还会保留回退之前那一刻的文件（同一存储中的 `refs/r/…`），供 **重新应用** 使用；已重新应用的回退记录在 `$DSH_HOME/storages/dsh-composer-plus/redone.json` 中（仅所有者可访问）。
- **创建 GitHub issue**（功能创意 → **稍后** 列表）：只在你点击时运行。Host 端会在对话的文件夹中运行你自己的 GitHub CLI（`gh issue create`），使用该创意保存的标题和概要（以及理由）；`gh` 使用它自己的登录和该文件夹的 GitHub 远程仓库，因此 issue 会以你的账号创建在那个仓库中，能看到那个仓库的所有人都能看到它。dsh 会从它启动的命令中移除名称像令牌（token）的变量；如果你通过 `GH_TOKEN` 或 `GITHUB_TOKEN` 给 `gh` 提供了令牌，插件只把这两个变量传给 `gh`。issue 链接会与该创意一起保存在 `later.json` 中。
- **报告问题**（设置 → Composer Plus → **报告问题…**，或对话的 **…** 菜单 → **报告 Composer Plus 问题…**）：在你点击之前，什么都不会运行。**写草稿** 只把类型和你输入的文字（不发送对话，也不发送项目）通过一次调用发送给 dsh 的默认模型。Host 端会添加一行 Composer Plus、dsh 和操作系统的版本，并把你的主目录路径替换为 `~`。**创建 issue** 会用你的 `gh` 登录运行你自己的 GitHub CLI（`gh issue create --repo furkancak1r/dsh-composer-plus`），因此 issue 是公开的，并会显示你的 GitHub 账号。看起来像密钥、令牌或密码的文字会被拒绝，不会离开你的 Mac。
- **改动此文件的对话**（改动面板，文件的“…”菜单）：Host 端按 dsh 保存的样子，读取文件夹位于同一仓库中的对话的日志，并返回每个对话的标题、时间和请求的第一行；它从不打开该文件本身。
- **对话行显示 Git 分支：** Host 端会在每轮开始和结束时，在对话的文件夹中运行 `git branch --show-current`（只读），并只把对话 id、分支名和时间保存在 `$DSH_HOME/storages/dsh-composer-plus/session-branches.json` 中（仅所有者可访问的文件，最多保留最新的 2000 个对话）。开关保存在它旁边的 `branches.json` 中。
- **在对话中查找** 只在页面中运行：它读取页面显示的文本，不发送任何内容。
- **将对话导出为 Markdown：** Host 端只读取对话自己的日志（即 dsh 显示的那些消息），并把它们交给页面；它不读取任何项目文件，也不通过网络发送任何内容。Markdown 只会进入你的剪贴板或你保存的文件。
- **删除对话：** 把对话自己的日志文件夹（`$DSH_HOME/sessions/<project>/<chat>`）移到废纸篓。它不会触碰项目文件夹。
- **本对话内允许：** 授权连同授予时间一起保存在 `$DSH_HOME/storages/dsh-composer-plus/chat-grants.json` 中（仅所有者可访问）。一项授权只覆盖一个对话中的一个确切工具，直到时限结束（默认 1 小时）。如果该工具可以写入，授权也覆盖任何写入操作。可以在标题栏的标签中撤销授权。
- Auto Review 仍会检查每一次调用；审查失败的调用永远不会被自动允许。
- **手机连接：** 在你开启之前一直关闭。开启后，Host 端会运行 Tether 网关：端口 19390 上的 HTTPS 服务只接受你的 Wi-Fi 子网和你的 tailnet（100.64.0.0/10）；另有一个位于 `127.0.0.1:19391` 的配对页面（仅限这台 Mac）。手机需要二维码中的一次性代码（5 分钟内有效），还需要你在 Mac 上点击 **Approve**。手机会固定（pin）网关的证书。Mac 只保存每部手机令牌的哈希值（有效期 30 天，使用期间会续期）；**Remove** 会立即关闭该手机的连接。手机只能调用允许列表中的 dsh 方法（对话、提示词、附件、斜杠命令、审批、问题、模型、智能体、目标），不能访问设置、凭据、文件浏览器或终端。“Tailscale only”会拒绝来自本地网络的所有连接，包括已经打开的连接。访问日志在 `access.json` 中保存最新的 200 次连接尝试（时间、IP 地址、设备名称、允许或拒绝，以及原因）；其中从不包含令牌或配对代码。数据：`$DSH_HOME/storages/dsh-composer-plus/mobile/`（仅所有者可访问的文件）。详情：[tether/README.md](tether/README.md)。
- **远程电脑：** 在你于每台 Mac 上开启之前一直关闭。**允许其他电脑打开本机** 会再开放一个 HTTPS 端口（19392），只在这台 Mac 的 Tailscale 地址上开放（不在 Wi-Fi 上，也不通过 Bonjour 广播）。另一台 Mac 需要一次性配对链接（5 分钟内有效）、匹配的证书（已固定）和你点击 **批准**；这台 Mac 只保存其令牌的哈希值。已配对的电脑可以完全控制这台 Mac 上的 dsh，就像你在这里使用一样：包括对话、模型、工具、文件和终端。在设置面板中移除它，它的连接会立即关闭。用来打开其他 Mac 的那台 Mac 会把对方的令牌保存在 `$DSH_HOME/storages/dsh-composer-plus/computers.json` 中（仅所有者可访问）。你每选择一台电脑，它都会在 `127.0.0.1` 上打开一个中继：页面会得到一个一次性链接（60 秒内有效），中继只接受它自己的页面（它自己的地址，不接受其他网站）。本窗口中另一台 Mac 的页面可以读取这台 Mac 的电脑名称和状态（不能读取地址和令牌），并可以在它们之间切换本窗口；它不能添加、重命名或移除电脑，也不能更改这台 Mac 的设置。
- **更新：** Host 端会向 `api.github.com` 查询最新版本，并向 `registry.npmjs.org` 查询这个确切的版本；不会发送任何关于你或你的对话的信息。安装使用 dsh 的插件管理器（`pnpm add dsh-composer-plus@<version>`；如果 dsh 0.2.1 对已安装的插件拒绝这样做，则使用 `pnpm add https://registry.npmjs.org/dsh-composer-plus/-/dsh-composer-plus-<version>.tgz`，之后 profile 会把这个 URL 列为插件的来源），因此 dsh 自己的 registry、脚本和版本兼容性检查都会生效。预发布标签和旧版本永远不会被安装。
- **土耳其语技能包：** 默认开启，且只在应用语言为 Türkçe 时工作：浏览器会把 dsh 的界面语言告诉 Host 端。之后 Host 端最多每天一次向 `api.github.com` 查询 `yucezerey/turkish-anti-ai-skill` 的最新提交及其文件列表，并从 `raw.githubusercontent.com` 下载有变化的 Markdown 文件。与每次检查更新一样，GitHub 能看到你的 IP 地址；不会发送任何关于你或你的对话的信息。只保留 `skills/turkish-anti-ai-skill/` 文件夹中的普通 `.md` 文件（最多 20 个文件、1 MB），每个文件都必须与 GitHub 文件列表中的 ID 一致。副本位于 `$DSH_HOME/cache/composer-plus/turkish-skill/<commit>`（仅所有者可访问），并加入 dsh 的技能列表；技能包中的脚本不会运行。开关和最后报告的语言保存在 `$DSH_HOME/storages/dsh-composer-plus/turkish-skill.json`。关闭后会移除该技能并删除副本。
- **使用计数：** Host 端向 GitHub 请求已安装版本对应 release 中的两个小文件（`github.com/furkancak1r/dsh-composer-plus/releases/download/v<version>/<file>`）：`active.txt` 每天一次，`installed.txt` 每个 dsh 主目录只请求一次。GitHub 按文件统计这些请求，因此作者只能看到当天每个版本有多少份副本请求了 `active.txt`，以及总共有多少份副本请求了 `installed.txt`（副本数）。请求中没有 ID、Cookie，也没有关于你或你的对话的任何数据；和每次检查更新一样，GitHub 能看到你的 IP 地址。最后一次请求 `active.txt` 的日期保存在 `$DSH_HOME/storages/dsh-composer-plus/active.json`，`installed.txt` 已被计数的标记保存在 `$DSH_HOME/storages/dsh-composer-plus/installed.json`。本仓库的 git 检出副本和改名的副本不会发送请求。此功能没有开关。
- **下一条消息预测：** 默认开启；在 **设置 → Composer Plus** 中关闭它，即可停止这些模型调用。每完成一个回合，Host 端会把该对话中你自己的消息和智能体的文字回复（不含工具输出、隐藏上下文和推理内容），最多约 6,000 个字符（最新的部分），发送给所选的模型（除非你另选，否则为 dsh 的默认模型）。它通过 dsh 自己的提供商设置，以一次请求的形式发送。对话中不会保存任何内容：猜测不会被添加到对话历史中。开关和模型选择保存在 `$DSH_HOME/storages/dsh-composer-plus/predict.json` 中（仅所有者可访问的文件）。
- **输入时补全：** 在你开启之前一直关闭。开启后，你每次输入停顿时，Host 端会把你目前已输入的文字，以及该对话中你自己的消息和智能体的文字回复（不含工具输出、隐藏上下文和推理内容；对话部分最多约 3,000 个字符），发送给在 **输入时补全** 下选择的模型（默认为 **下一条消息预测** 的模型）。新的停顿会停止较早的请求。对话中不会保存任何内容。开关保存在 `$DSH_HOME/storages/dsh-composer-plus/complete.json` 中（仅所有者可访问的文件）。
- **优化提示词：** 在你点击魔法棒之前，什么都不会运行。点击后，Host 端会以一次请求的形式，把以下内容发送给在 **优化提示词** 下选择的模型（默认为对话自己的模型）：你的草稿；该对话中你自己的消息和智能体的文字回复（不含工具输出、隐藏上下文、推理内容和已回退的消息；最多约 6,000 个字符，最新的部分）；与 **功能创意** 相同的项目概要（文件规则也相同：不读取 `.env*` 或密钥文件，跳过指向文件夹外部的符号链接和 FIFO）；`git status` 列为已更改的路径；以及最多 30 个名称与你的草稿有相同词语的已跟踪或未跟踪（未被忽略）路径。除这份概要外，不会发送任何文件内容。对话和项目中都不会写入任何内容：回答只会替换输入框中的草稿，是否发送由你决定。模型选择保存在 `$DSH_HOME/storages/dsh-composer-plus/improve.json` 中（仅所有者可访问的文件）。**项目记忆** 开启（且此对话未关闭记忆）时，同一请求还包含最多约 4,000 个字符的记忆笔记（项目记忆和全局记忆）：先是与你的草稿有相同词语的笔记，然后是最新的笔记。看起来像密钥、令牌或密码的笔记或对话消息会被排除，名为 `Gizli` 的文件夹中的内容从不读取或发送。
- **目标检查：** 只有当智能体在自动轮次中把 `/goal` 标记为完成时（或者你点击 **立即运行** 时）才会运行。Host 端在对话的文件夹中、按对话的沙箱模式运行测试命令（与 dsh 自己的 `bash` 工具相同：同样的文件访问策略；沙箱无法启动时，测试不会运行，检查判为失败）。为了找到命令，它只读取 `package.json`、`Makefile`、`Cargo.toml`、`go.mod`、`pyproject.toml` 和 `pytest.ini`，并且只读取文件夹内的普通文件（不跟随指向文件夹外部的符号链接，不读取 FIFO）。然后，它以一次不带工具的请求，把以下内容发送给在 **目标检查** 下选择的模型（默认为对话自己的模型）：目标；从目标开始以来的对话（你的消息、智能体的回复、截断到 1,000 个字符的工具调用以及每个工具结果的最后 2,000 个字符；不含推理内容和已回退的步骤；最多约 60,000 个字符，最新的部分）；`git status --short`；以及测试输出的末尾。工具输出可能包含智能体读取过的内容，因此这次请求可能包含你文件的一部分，与对话本身相同。对话和项目中都不会写入任何内容。你的测试命令、上限、上次结果（含其输出的末尾）和模型选择保存在 `$DSH_HOME/storages/dsh-composer-plus/goal-check.json` 中（仅所有者可访问的文件，最新的 500 个对话）。
- **在新对话中继续：** 在你点击之前，什么都不会运行。点击后，Host 端会把对话（与目标检查读取的方式相同：不含推理内容和已回退的步骤）发送给对话自己的模型，并显示交接说明；只有 **开始新对话** 才会创建新对话。项目中不会写入任何内容。
- **上下文明细：** 只在 Host 上读取对话日志；不调用模型，不读取项目文件。
- **任务看板：** 看板显示 dsh 自己的对话，数据来自 dsh 在此窗口中自己的列表；它不会添加自己的对话数据。**新建任务** 会打开 dsh 自己的新对话，你在 dsh 的输入框中写第一条消息，因此审批、沙箱和对话的模型照常适用。Host 端把该对话的第一条消息保存为卡片的提示，并以另一次不带工具的请求，把它（只有前 4,000 个字符，没有其他内容）发送给该对话的模型，以获得最多 3 个标签。每个任务的提示、标签和开始时间保存在 `$DSH_HOME/storages/dsh-composer-plus/board-chats.json` 中（仅所有者可访问的文件，保留最新的 2,000 个），还保存你用 **×** 或 **全部清除** 从看板移除的对话的 ID（保留最新的 5,000 个）；开关保存在旁边的 `board-switch.json` 中。不会向任何项目文件夹写入内容。**回答** 会把你的回答发送给 dsh 自己的待处理请求，与对话中自己的卡片做法相同。早期版本的旧任务列表（`board.json`）原样留在磁盘上，不会被读取。**悬停显示进度** 在这台 Mac 上读取对话的日志。使用 **快速（不用 AI）**（默认）时，不发送任何内容。使用 **AI 摘要** 时，在正在运行的卡片的进度框显示期间（或在 Tether 的看板打开期间，最多 8 张正在运行的卡片），Host 端会把该对话最新的部分（最多约 6,000 个字符：你的消息、智能体的文字回复、它的工具调用及其结果的末尾；不含推理和已回退的消息）以一次不带工具的请求发送给该对话的模型。只有在对话有了新进展后才会再次发送，每个对话最多每 20 秒一次。说明只保存在内存中；设置保存在 `$DSH_HOME/storages/dsh-composer-plus/board-progress.json` 中（仅所有者可访问的文件）。
- **助理：** 助理对话是 `~/Assistant` 中的一个普通 dsh 对话；它的模型请求和其他对话一样发送到 dsh 的默认模型。它的工具会读取你在这台 Mac 上其他对话的日志（标题、项目、状态，以及用 chat_read 读取的最新消息），并且只在模型调用工具时把这些内容交给该模型。发送消息、新建、停止和归档对话都要等你批准。对话 ID 保存在 `$DSH_HOME/storages/dsh-composer-plus/assistant.json`，开关保存在同目录的 `assistant-switch.json`（仅所有者可读写）。提醒和自动化使用 dsh 自己的定时任务。除了该对话发出的模型请求和网页搜索，没有任何内容离开这台 Mac。“助理作为机器人”的开关状态保存在 `assistant-free.json` 和 `assistant-notify.json`（仅所有者可读写）。**助理播报对话动态**会把关于其他对话的一句简短说明（标题、项目，以及最多 300 个字符的最后回复或错误）放进助理对话，因此这些文字也会发送给助理的模型；等待中的动态只保存在内存中。
- **受保护的文件：** 列表和开关保存在 `$DSH_HOME/storages/dsh-composer-plus/protected-files.json` 中（仅所有者可访问的文件）。检查只读取每次文件工具调用的路径（及其真实路径），从不读取文件本身。
- **禁止的命令：** 规则和开关保存在 `$DSH_HOME/storages/dsh-composer-plus/blocked-commands.json` 中（仅所有者可访问的文件）。检查只读取每次 `bash` 和 `pwsh` 调用的命令文本；它不运行任何内容，也不发送任何内容。
- **密钥输入：** 值只会在回答请求中从卡片（或经由不记录请求内容的网关从 Tether）发送到 Host。Host 将它写入 `$DSH_HOME/storages/dsh-composer-plus/secrets/<随机名称>`（文件夹 0700，文件 0600）；不会写入项目、对话记录或工具结果。Host 会在内存中保留该值，以便在该对话之后的工具结果中把它替换为 `[secret]`。文件和这份副本会在该对话这一轮结束时以及 dsh 启动时删除。开关在同一位置的 `secrets.json` 中。代理用该文件运行的命令可以把值发送到该命令发送的地方：这正是它的用途。
- **项目记忆：** 新用户（在某个 dsh 主目录中第一次启动 Composer Plus）默认开启，因为助理把笔记保存在这里；更新后保留你原来的设置（你开启之前一直关闭）。可在 **设置 → Composer Plus** 中关闭。开启后，每个顶层对话的回合结束时，Host 部分会把该对话自上次整理以来的新消息（你的消息和智能体的文字回复；不含工具输出、推理、隐藏上下文和已回滚的消息；分叉对话中复制自父对话的部分不算在内；最多约 16,000 个字符）和已保存的笔记，作为一次不带工具的请求发给对话自己的模型。笔记是 `$DSH_HOME/storages/dsh-composer-plus/memory/` 下的 Markdown 文件（仅所有者可读写）：每个项目文件夹对应 `projects/<id>/`（`<id>` 是文件夹真实路径的哈希；`project.json` 记录文件夹路径），另有 `global/`、`journal.jsonl`（每次改动及改动前后的那一行）和 `reviewed.json`（每个对话读到的位置）。项目文件夹中不会写入任何内容。看起来像密钥、令牌、密码或证件号码的笔记会被拒绝。项目的笔记会进入该文件夹中每个新对话的系统提示词，因此该对话的每次请求都会把它们发给模型。开关保存在同一位置的 `memory.json` 中。在你点 **预览修改** 之前，**打开记忆** 不会发送任何内容；点了之后，它会把显示的笔记和你的文字作为一次不带工具的请求发给 dsh 的默认模型。修改只在点 **应用** 时写入，日志中记为 `editor`。Tether 通过同一路由读取和修改笔记。 **记忆版本历史**（默认开启）会在每次保存前，把记忆文件的副本保存在旁边的 `memory/history/` 中（仅所有者可读写，每份记忆保留最新 50 个）；它不会向任何模型发送内容。 **把记忆导出到 AGENTS.md** 不会向任何模型发送内容，只有在你点 **写入 AGENTS.md** 时才写入：它只读写该记忆所属项目文件夹中的 `AGENTS.md`（只限其中的普通文件，绝不通过指向文件夹外的符号链接），并且只修改其中的标记区块。 **查找过时的记忆笔记** 不会向任何模型发送内容，也不会写入：它用 realpath 检查项目文件夹内的路径（不读取文件内容），只把 `package.json` 作为文件夹内的普通文件读取，并在那里运行一次 `git for-each-ref`。 **此对话不使用记忆** 会把你关闭记忆的每个对话保存在旁边的 `memory-chats.json` 中（仅所有者可读写，最新的 500 个）；这样的对话不会向其模型发送任何记忆。 **从对话中建议记忆笔记** 在你点击 **建议记忆** 之前不会发送任何内容；点击后，它会把该对话所属项目的已保存笔记、全局笔记，以及该对话自己的消息和文字回复（不含工具输出和已回滚的消息；分叉对话中复制自父对话的部分不发送；最多约 24,000 个字符）作为一次不带工具的请求发送给该对话自己的模型。只有在点 **接受** 时才会保存建议。
- **备份：** 任何数据都不会离开你的电脑。归档保存在 `~/.dsh/backups`（dsh 主目录的 `backups` 文件夹）中（仅所有者可访问的文件；归档不包含这个文件夹）。机密不在归档中：凭据文件（`.credentials.yaml`、`.env`）、密钥文件（`.pem`、`.key`、`.p12`、`.pfx`）以及 yml 文件中 token、secret、password 和 API key 设置的值都会被遮蔽；它们的真实副本保存在同一文件夹的 `composer-plus-vault/<archive>/` 中（仅所有者可访问），只在这台电脑上。**用于另一台电脑** 不会复制 vault：请在那台电脑上重新输入这些机密。你的对话日志、设置和 dsh 主目录的其余内容按原样保存在归档中：请像对待 `$DSH_HOME` 本身一样，不要公开该文件夹。备份使用 `O_NOFOLLOW | O_NONBLOCK` 读取文件；符号链接按链接保存（从不跟随），FIFO 和设备文件会被跳过。自动备份的开关和设置保存在 `$DSH_HOME/storages/dsh-composer-plus/auto-backup.json` 中，救援控制台的开关保存在 `rescue-console.json` 中；dsh 运行期间，`running/host-<pid>.json` 标明每个 dsh 进程（救援控制台读取它们，以便拒绝恢复）。
- **救援控制台：** 一个终端菜单；它不打开网络端口。恢复只写入 dsh 主目录旁边的一个新文件夹（文件使用 `O_EXCL | O_NOFOLLOW` 写入，符号链接最后写入且从不跟随），并拒绝以下归档：含有不安全名称（`..`、绝对路径）、设备文件或 FIFO、多于一个顶层文件夹，或位于链接之下的条目。

## 故障排除

- **macOS 上没有通知：** 系统设置 → 通知 → DeepSeek Harness → 允许通知。选择“提醒”可以让通知一直留在屏幕上。
- **dsh 更新后，▶、队列把手、项目状态、近期项目选项、折叠全部项目、复制路径、项目搜索框、下一条消息预测、输入时补全、本对话内允许或右键菜单不见了：** 这些功能挂接在 dsh 当前的 HTML 上，因为 dsh 还没有为它们提供插槽。如果 dsh 修改了这部分标记，它们会自动隐藏；其他功能不受影响。请提交一个 [issue](https://github.com/furkancak1r/dsh-composer-plus/issues)。
- **“更新失败”或“不是从 npm 安装的”：** 从本地文件夹链接的副本或被重命名的副本无法自行更新；请在 设置 → 插件 中重新安装 `dsh-composer-plus`。在其他情况下，消息会显示 pnpm 错误的第一行；点击 **检查更新** 可重试。
- **手机连接提示网关未运行：** “no IPv4 address on en0”表示这台 Mac 没有 Wi-Fi/以太网地址；“EADDRINUSE”表示另一个 dsh（或其他应用）正在使用端口 19390 或 19391。同一时间只能有一个 dsh 运行手机连接。
- **手机连接、重启后继续或内容搜索提示“重启 dsh”：** 插件在 dsh 运行期间被更新了（对于内容搜索，也可能是你更改了开关）；新状态会在重启后加载。
- **搜索只能找到标题：** 内容搜索已关闭；或者你开启它或安装插件后还没有重启 dsh；或者这个词只出现在工具输出中（见“限制”）。
- **我的消息上没有 ↶ 按钮：** 回合回退已关闭；或者该对话是子代理对话；或者已安装 dsh-rewind-plugin（请使用它的 ↶ 按钮）。更新后，请重启 dsh。
- **“对话和文件”显示为灰色：** 项目不是 git 仓库；或者没有这条消息之前的快照（这条消息比插件更早，或者它的快照已被最新的 50 个快照替换）；或者没有文件发生变化。
- **删除时提示另一个 dsh 已打开此对话：** 使用同一 dsh home 的另一个 dsh 持有该对话的锁。关闭那个窗口或那个 dsh，然后再次删除。在此期间，对话会保持归档状态。
- **开启“Tailscale only”后 iPhone 无法连接：** Mac 和 iPhone 上都必须开启 Tailscale。Mac 上的 Tailscale 关闭时，手机连接面板会发出警告。访问日志会显示每次被拒绝的尝试及其原因。
- **重启后对话没有继续：** dsh 退出时“重启后继续”处于关闭状态；或者你自己停止了那个回合；或者回合已经结束（完成或失败）；或者对话已被归档；或者当时有超过 20 个对话正在运行（只有最新的 20 个会继续）。
- **重启后队列是空的：** 清空队列的是 dsh 自己的退出流程。重启后继续只会在它继续的对话中放回队列；其他对话请重新发送消息。退出前刚删除的消息可能会回来：请再删除一次。
- **创建 GitHub issue 提示“gh could not open the issue”：** 这条消息是 `gh` 自己输出的第一行。请在终端中运行 `gh auth status`，并用 `gh auth login` 登录；对话的文件夹必须有 GitHub 远程仓库（`git remote -v`）。“not installed or not on the PATH of dsh”表示 dsh 没有找到 `gh`：请安装它，或从一个能运行 `gh` 的终端启动 dsh。
- **报告问题提示“gh could not open the issue”：** 这条消息是 `gh` 自己输出的第一行。请在终端中运行 `gh auth status`，并用 `gh auth login` 登录。或者点击 **改在 GitHub 上打开**：GitHub 自己的新建 issue 页面会打开并填好草稿，你在那里提交即可。
- **对话行上没有分支标签：** 侧边栏不是“单列表”视图（在“按工作区”和“按工作区树”中，对话行都不显示标签）；或者安装此版本后，该对话还没有新的一轮；或者它的文件夹不是 git 仓库；或者 **对话行显示 Git 分支** 已关闭。更新后，请重启 dsh（分支由 Host 端记录）。
- **目标检查显示测试以代码 127 或 “not found” 退出：** 从 Finder 或程序坞启动的 dsh 的 PATH 可能比终端里的短，因此找不到 `npm`、`pnpm` 或 `cargo`。请从终端启动 dsh，或者在 **目标检查** → **编辑** 中用完整路径设置你自己的测试命令。**立即运行** 会马上显示结果。
- **目标没有关闭，智能体一直在工作：** **目标检查** 发现了失败的测试或缺少的工作；目标下方的一行会显示原因（将鼠标悬停在结果上可查看详情）。请修正原因或测试命令，或者用 `/goal` 或目标栏自己完成目标（这不会被检查）。
- **刚发布新版本时安装失败：** 请加上版本号（`dsh-composer-plus@1.44.0`），见上文的安装说明。
- **立即备份显示“另一个备份操作正在进行”：** 另一个 dsh 窗口或救援控制台中正在运行一个操作（它们共用备份文件夹中的锁文件 `.composer-plus.lock`）。请等待它完成。如果没有操作在运行，下次点击时会接管已关闭进程留下的锁。
- **救援控制台显示“dsh is running”：** 请先退出 dsh。如果 dsh 确实已关闭，消息中提到的文件是崩溃后留下的：删除它，然后重试。
- **恢复后 dsh 无法启动或缺少插件：** 需要重新安装 profile 的插件包。恢复后，救援控制台会提供这一步；你也可以在它列出的 `$DSH_HOME/profiles/` 下的每个文件夹中运行 `pnpm install`。不在 vault 中的机密（另一台电脑）必须重新输入：控制台会列出它们。

- **目标继续**只在目标轮次结束、目标仍处于活动状态且没有回合运行时重新触发该目标；没有新事件的回合尝试几次后会停止。默认关闭，由 Host 保存在 goal-continue.json 中。

## 限制

今日与任务 (PDOS)。 此版本为只读：今日栏和任务面板显示 Host 保存的内容，尚不能在界面中修改任务。开关默认关闭，由 Host 保存。任务存放在 dsh home 下而不是项目中，删除对话不会删除任务。任务只有具备已记录验证才能完成。大型看板分批导入（每次 25 个），可能需要几分钟。

- 不发送消息的“继续”依赖 dsh 的 `agent/pre-step` → `agent/request` 生命周期。升级 dsh 时，请重新检查兼容性。
- **Damon 虚拟记忆**需要带 corvidkv 包的 Python 3（或指向检出的 COMPOSER_PLUS_CORVIDKV_HOME）；没有它时面板行会显示不可用，不会索引任何内容。存档只保留在本机 Mac 上。
- **Codex 深色主题** 只改变 dsh 用颜色令牌绘制的部分。macOS 窗口按钮、半透明侧边栏下方的壁纸、文件类型图标和图表颜色保持原色，使用自己固定颜色的插件也不会改变。它只适用于 dsh 的深色配色。分支图中的主分支保留 dsh 的蓝色，因为它的图例标明了这个颜色。
- **功能创意** 会在内存中为每个对话保留卡片，直到 dsh 或页面重新加载；之后，**推荐功能** 会再次询问模型。卡片使用你点击时 dsh 的界面语言；更改语言后，已在卡片堆中的卡片保持原来的语言，**更多创意** 则使用新语言。模型只能看到简短的项目概要，看不到代码，因此某个创意可能与项目已有的功能重复：跳过它即可。只有当 profile 中有 dsh 的 `/plan` 命令时，新对话才会以计划模式运行；否则，创意会作为普通的第一条消息发送。**稍后** 列表属于对话的文件夹路径：通过符号链接打开的同一个文件夹有它自己的列表。每个项目最多保留 50 个创意（移除一个后才能再添加），相同的标题只保留一次。拖动卡片只能决定向左或向右；要保存卡片，请使用 **↓**；要直接实现，请使用 **▶**。重复只按标题判断：模型仍可能以新名称推荐以前的创意，跳过它即可。如果模型只返回以前的创意，就不会显示新的创意：请再点击一次。关注主题越窄，越容易出现这种情况；请换一个更宽的主题，或清除主题。在 dsh 或页面重新加载之前，每个对话的关注主题都会保留在输入框中。
- **将对话导出为 Markdown** 只包含你自己的消息和助手的文字回复：工具调用及其输出、推理内容、图片（用一行 `[image]` 标记）、隐藏上下文以及被回合回退或 dsh-rewind-plugin 移除的消息都不包含在内。同一回合的回复会合并为一个部分。一次导出最多包含约 400 万个字符；更长的对话只导出前面的部分，并附上一条说明。
- **重启后继续** 是继续回合，而不是重放回合。退出时正在运行的工具调用会以 dsh 的“结果未知”结果结束，模型会被告知不要重复已完成的工作，但不能安全运行两次的命令仍可能再次运行。当时打开的子代理、审批和问题不会恢复：它们的父对话会继续，并再次询问。每次启动最多继续 20 个对话。
- **重启后继续** 与队列：dsh 退出时会清空对话的队列。插件会根据对话日志放回你排队的消息，顺序、编辑内容、图片和文件都保持不变；这些消息会在继续的回合之后运行。只有会继续的对话才会恢复队列（开关已打开，且在回合运行时退出）。你自己删除队列中最后几条消息时，dsh 也会以同样的方式记录：如果你删除后、下一步开始前 dsh 退出，这些消息会回来。
- **AIProxy 中断后继续** 会请求 `GET http://127.0.0.1:21028/health`（AIProxy 自己的地址；如需使用其他地址，请设置 `COMPOSER_PLUS_HEALTH_URL`）。只有当这项检查在失败之后至少失败过一次，或错误为 `Connection error.` 时，它才会继续对话：AIProxy 运行期间，你在 AIProxy 自己的窗口中取消的请求不会继续。与 **重启后继续** 一样，它是继续回合，而不是重放回合，因此当时正在运行的命令可能会再次运行。这些限制（每次中断一条消息、每小时两条）和状态面板中的列表只保存在内存中，dsh 重启后会重置。遇到 `429`、`500` 或 `503` `upstream_rejected`、`504` `upstream_timeout`，或 `409` `session_busy` 时，不做健康检查，3 分钟后再试一次；如果 AIProxy 在回答开始流式输出之后才写出这种错误，则不会继续。

- **内容搜索** 是 dsh 自带的搜索，因此也有 dsh 的限制。它只搜索用户消息和助手消息：不搜索工具输出（命令、文件内容、结果），也不搜索推理内容，并且不能按用户、助手或工具消息筛选。它匹配完整的词，而不是词的一部分（`deploy` 找不到 `deployment`）；不带重音的字母也能匹配带重音的字母（`seker` 能找到 `şeker`）。每个对话只显示一行，带有 dsh 的 240 字符摘录，最多显示 20 行。
- **内容搜索** 的开销（在 247 个真实对话日志的副本上测得：159 MB，dsh 0.2.1-rc.2，Apple Silicon，32 GB）：每次启动后的第一次搜索会构建索引，约需 15 秒。在此期间，dsh 的 Host 约有 7 秒不响应任何请求，因此其他对话会在这段时间内暂停流式输出（页面本身不会卡住）。Host 的内存在峰值时约增加 1.1 GB；一分钟后仍比启动时高约 0.5–0.6 GB，直到 dsh 退出。索引文件约 165 MB。之后的搜索约需 0.5 秒。重启后，第一次搜索约需 1 秒（只添加新的或有改动的对话），内存约增加 70 MB。如果你的电脑内存较少，请关闭此功能。
- **内容搜索** 只有在重启 dsh 后才会生效，并且索引文件由所有使用同一 dsh home 的 dsh 共享：同一时间只运行一个这样的 dsh（dsh 规定每个索引文件只能有一个所有者）。
- **回合回退** 只在 git 仓库中、并且只在对话的文件夹中恢复文件。每个对话保留最新的 50 个快照。被忽略的文件（`.gitignore`、`info/exclude`、你的全局忽略文件）、空文件夹、符号链接和子模块不会被恢复；创建快照时被忽略的文件永远不会被删除，即使该回合更改了忽略规则也一样。git 无法读取的文件不会进入快照。你每发送一条消息，就会对对话的文件夹执行一次 `git add --all`，写入私有存储：在包含大量未跟踪文件的超大文件夹中，这可能需要几秒钟，下一次工具调用会等待它完成（最多 10 秒；之后快照会在后台完成）。如果你仓库的 `git gc` 删除了旧快照需要的对象，该文件会被列为未恢复。只有消息的文字会回到输入框中：请重新添加它的图片或文件。子代理对话没有 ↶（子代理的文件更改算作启动它的对话的更改）。导出的对话（`/export`）中仍包含被撤回的消息。用一个隐藏标记撤回对话的一部分，这个思路来自 SiriLee 的 [dsh-rewind-plugin](https://github.com/SiriLee/dsh-rewind)（MIT）；Composer Plus 没有使用其中的任何代码。
- **删除对话** 需要 dsh 的归档功能（dsh 0.2.0 及更高版本）。如果对话（或它的某个子代理对话）在 15 秒内没有停止，或被另一个 dsh 持有，它会保持归档状态，不会移动任何内容。在 macOS 以外的系统上，废纸篓文件夹必须与对话历史位于同一磁盘。你删除的已打开对话会以归档和隐藏的状态留在 dsh 的内存中，直到 dsh 重启。请自行清倒废纸篓；dsh 不会替你清倒。
- dsh 的队列没有 `move` 操作，所以由插件的 Host 端在 dsh 的队列中直接移动排队的消息本身（一次改动，还是同一条消息）。带有图片或文件的消息也能移动。只有你自己的消息可以移动：队列中的目标轮次或对问题的回答会留在原处。如果在你拖动时有消息开始发送，则不会移动任何消息，并会显示一条提示说明这一点。
- 如果新版本不改动任何 dsh 设置，dsh 0.2.1 会立即加载更新；否则（以及在 dsh 0.2.0 上），请重启 dsh 来加载更新。插件从不替你重启 dsh。没有 dsh 插件管理器的网页版/CLI profile 只会提示有新版本。
- **Composer Plus N 的新功能** 使用 **应用语言** 中的语言显示说明。带其他地区的界面语言使用其基础语言的说明（`en-GB` 显示英文说明，`zh-TW` 显示 `zh` 的中文说明）。没有说明的语言（由其他语言包添加的语言，或不是 `pt-BR` 的 `pt-PT`）显示英文说明。说明随新版本一起安装。如果运行的副本没有可读的说明文件（`release-notes.json`），窗口会显示 GitHub 上的英文说明。
- dsh 运行时安装的版本（通过 设置 → 插件 或复制的文件夹更新）要在重启 dsh 后才会加载：在此之前，**Composer Plus 更新** 显示正在运行的版本并提示重启。该版本的 **Composer Plus N 的新功能** 窗口在这个版本第一次启动时显示一次。首次安装本插件后的第一次启动不显示窗口；**此版本的新功能** 可打开正在运行的版本的说明。
- 说明下方的 GitHub 星标请求无法知道你是否已经加了星标：插件不会为此联网。每个浏览器（以及桌面应用）各自记录，因此在另一个浏览器中这一行可能会再显示一次。
- **拒绝并附言** 会先把附言作为一条消息发进正在等待的这一轮，然后拒绝该请求；dsh 会在对话中把附言显示为你的消息。附言输入框打开时，卡片上只显示 **取消** 和 **拒绝**，所以一次点击不会误允许该请求；`Esc` 或 **取消** 会让 dsh 的按钮重新出现。空附言不会发送任何内容（请使用 dsh 自己的 **拒绝**）。如果附言发出后拒绝失败（例如该请求在此期间已在别处被回答），附言会留在对话中，模型会在它的下一步读到它。按钮放在 dsh 审批卡片的标记（`data-approval-key`）中，因为 dsh 没有给卡片操作的插槽；如果 dsh 更新改变了这部分标记，按钮就不会显示，dsh 自己的 **拒绝** 照常可用。一条附言最多 4,000 个字符。
- **密钥输入** 只隐藏值的完整原文：同一对话之后的工具结果中，它会被替换为 `[secret]`。但代理仍然可以用 shell 命令读取文件，并以其他形式（base64、其中一部分、加入空格）输出该值，这种形式会到达模型。代理自己的文件工具（read、grep、write、edit、apply_patch）无法打开密钥文件夹。如果该值同时也是常见词，该对话的其他结果中也会显示 `[secret]`。文件会保留到这一轮结束；如果 dsh 在这一轮中退出，下次启动时会删除它。每个对话同一时间只能有一个未完成的请求。该工具会给每次模型请求增加约 870 个字符（估计约 220 个 token）：不用时请关闭。子代理，以及正在处理 Damon 启动或交给它的任务的对话，不会显示卡片：代理会把所需的密钥报告给上级代理（由它询问你）或 Damon（由 Damon 询问你）。
- **引用回复** 引用的是页面上显示的文字：代码块、表格或列表会变成普通的行，不带 Markdown 标记。如果选区从一条消息开始、在另一条消息结束，或者碰到工具行（在 dsh 0.2.0 和 0.2.1 中还包括思考过程或你自己的消息），右键时会保留浏览器或桌面应用的普通菜单；在选区外右键也是如此：请只在一条消息内选择，然后右键点击选区。菜单通过 dsh 的对话结构找到消息，因为 dsh 没有用于选中消息文字的菜单插槽；如果 dsh 更新改变了这种结构，就会显示普通菜单。在 dsh 0.2.2 及更高版本中，功能开启时 dsh 自己的 **引用文本** 按钮不会显示。在 dsh 0.2.0 和 0.2.1 中，如果引用位于输入框末尾，后面会多加一个空行，让你接着输入的内容从下一行开始；dsh 发送时会去掉末尾的空行。
- **从文件预览中引用** 读取的是 dsh 自己的文件预览：行号来自预览中的各行，所以代码和文本文件的行号是正确的。Markdown 文件显示为排版后的页面，所以它的引用是不带 Markdown 标记的文字，也没有行号；PDF 的引用给出页码，而不是行号。如果选区在路径标题中、在其他查看器中（表格、Office 文件、图片），或者跨越两个打开的文件，就不会显示按钮；右侧边栏全屏时也不会显示（这时输入框不在屏幕上）。按钮通过 dsh 的页面结构找到预览，因为 dsh 在那里没有用于选区的插槽；如果 dsh 更新改变了这种结构，按钮就不会显示。只有选中的文字会进入输入框：之后文件改变时，引用不会跟着改变。
- **旁支对话** 的只读依靠 dsh 自己的只读模式：文件工具不能写入，shell 命令在不可写的 dsh 沙箱中运行（沙箱无法启动时不会运行）。代理仍可以通过 dsh 的审批卡请求更多权限，网络调用（例如 API 请求）仍可能改变计算机之外的东西。副本取自队列中没有消息等待的最新时刻，所以在有排队消息时提出的问题看不到之后发生的事。对话中正在运行的步骤在副本中会被关闭，所以旁支对话知道该步骤的开始，但不知道它的结果。旁支对话是普通对话：它留在侧边栏中并计入你的模型用量，可以在那里归档。“带回”只取旁支对话自己的消息（最多 12,000 个字符），每个问题只取最后一条回复；代理在工具调用之间的说明不会带回。dsh 没有让插件在右侧边栏中显示对话的插槽，所以旁支对话在主视图中打开。
- **差异批注** 只在改动面板中可用，不能用于 dsh 自己的“上一轮”视图。范围必须在差异的同一个区块内（同一个 `@@` 部分）。批注保存在此浏览器的存储中，所以其他浏览器或其他电脑上的 dsh 看不到；Tether 在内存中保留自己的批注。批注保留你点击时的那些行：代理之后修改文件时，批注仍显示旧的行和行号。每个对话最多 50 条批注，每条最多 2,000 个字符、40 行（超出部分以 `…` 行表示）。
- **本对话内允许** 从授权的那一刻开始计算时限。新的时限会立即应用于仍在生效的授权，因此更短的时限可能会让它们立即结束。1.12 及更早版本的授权没有时间信息：更新后，代理会就这些工具再询问一次。
- **长文本粘贴为文件** 只处理在对话输入框中粘贴的超过 5,000 个字符的纯文本，这个上限是固定的。粘贴后，dsh 会立即把文件上传到 dsh 文件夹中自己的附件存储里（不在项目文件夹中），并且不会删除它，即使你移除卡片或不发送也是如此。页面重新加载后文件卡片不会保留（dsh 只保留草稿文本），这时请重新粘贴文本。模型拿到文件路径，用文件工具读取文件。带图片或文件的粘贴、以 `/` 开头的草稿（命令）、子代理对话以及无法附加文件的输入框仍按普通方式粘贴。Tether（iPhone）没有此功能。
- **保持输入框焦点** 只在发送 `/` 命令或技能后才会把焦点还给输入框。dsh 解析命令时，输入框会有几毫秒处于只读状态，因此这段时间内按下的键会丢失。如果 dsh 的 `/` 菜单仍然打开，`Enter` 会选择高亮的行，而不会发送。
- **输入历史** 在 dsh 0.2.3 及更高版本中默认关闭，因为 dsh 自己就能用 `↑` / `↓` 调出之前的消息。要使用它，请在 **设置 → Composer Plus** 中开启：开启后由 Composer Plus 代替 dsh 自己的功能处理这两个键。
- **问题卡片适应窗口** 只改变 dsh 的问题卡片，不改变计划审阅卡片。它通过 dsh 的标记（`data-question-key`、`data-question-scroll`）找到卡片；如果 dsh 更新改变了这些标记，卡片会按 dsh 自己的样子显示。卡片高度跟随窗口，而不是对话：在较窄侧边面板中的对话里，较高的卡片仍可能超出对话上方。
- **对话标题栏适应窗口** 通过 dsh 生成的类名（`_titleRow`、`_titleCluster`、`_crumbs`、`_headerActions`、`_headerUtilities`）找到对话标题栏，因为 dsh 没有为它提供布局接口。如果 dsh 更新改了这些类名，标题栏按 dsh 原样显示。在很窄的对话栏中，标题栏可能占两到三行，所以消息上方的空间会变小。
- **标题栏显示运行中的子代理**只更改 dsh 自身计数的文字和列表的顺序（运行中的子代理在前）。在子代理对话中，对话标题旁的列表保持 dsh 的顺序。它统计对话的直接子代理（与 dsh 的计数相同），不包括子代理的子代理。dsh 绘制打开的列表时没有给插件留位置，所以总数行放在 dsh 列表结构（`role="tree"`）的上方。如果 dsh 更新改变了这一结构，列表中就没有总数行，标题栏仍显示运行中的数量。
- **手机连接** 只适用于 macOS（它使用 `en0`、`openssl`、`swift` 和 `dns-sd`）。它使用固定端口 19390 和 19391，因此每台 Mac 上同一时间只能有一个 dsh 运行它（每台 Mac 是手机 Mac 列表中的一项）。在 `apns.json` 中配置 APNs 密钥后（见 `tether/README.md`），Mac 通过 Apple 推送服务发送通知，即使 Tether 已关闭也能收到；Mac 必须处于唤醒状态并打开 dsh。没有该密钥时，只有在 Tether 打开或刚转入后台时，手机才能收到通知。在 Tether 中打开“Settings → Notifications → Send notifications”之前，Tether 不会发送通知。Tether 为每台已配对的 Mac 分别保存此开关和时间段。此开关在每台 Mac 上都默认关闭，打开时 iOS 会请求通知权限。iOS 应用尚未上架 App Store：请用 Xcode 从 `tether/ios` 构建它。“Tailscale only”仍然需要 Mac 有 Wi-Fi 或以太网地址（只有在有这样的地址时，网关才会启动）。访问日志按 Mac 分别保存，只保留最新的 200 次尝试；一分钟内重复的尝试不会新增一行，而是把同一行的次数加一。每条通知都会显示 Mac 和对话所属的项目（`Studio Mac · recipe-box`）、对话标题和正文：Turn finished 显示智能体的最后一条回复。有 APNs 密钥时，这段文字会经过 Apple 的推送服务。Tether 的应用锁不会隐藏 iPhone 锁定屏幕上的通知预览：请在 iOS 设置中关闭它们。Tether 的绿点跟随 Mac：在 dsh 中打开的对话，手机上的绿点也会消失。在 Tether 中打开的对话，dsh 中的绿点也会消失（只要有 dsh 窗口打开，约 3 秒内），所以手机和 dsh 显示的数量相同。为此，dsh 窗口通过与 **全部标为已读** 相同的 dsh 部分（不是公开 API）修改 dsh 的未读列表。已归档的对话在手机上没有绿点，与 dsh 相同。如果 Mac 上的 Composer Plus 没有这个列表（旧版本），Tether 不显示绿点。
- **远程电脑** 需要两台 Mac 都有 Tailscale，并且被打开的 Mac 上要有开启了此功能的 Composer Plus。那台 Mac 必须处于唤醒状态，并且正在运行 dsh。只有左侧边栏展开时才显示选择器（图标栏中不显示）。如果另一台 Mac 的页面没有自己的选择器（那里的 Composer Plus 早于 1.23.0），本机的选择器会在同一位置显示在该页面上方。如果那里是 1.23.0 或更高版本，那台 Mac 的页面会显示它自己的 Composer Plus 版本的选择器（旧版本显示一个按钮，而不是两部分）。你打开过的每台电脑的页面会一直保留在内存中，直到你关闭此功能或重启 dsh。如果那台电脑当时没有响应（它在睡眠，或 Tailscale 已关闭），它的页面不会保留：再次选择它，页面会重新加载。在桌面应用中，另一台 Mac 的页面是嵌入的页面：dsh 自己的键盘快捷键（例如新建对话）在其中不起作用，那里也无法下载文件、使用麦克风或通知。那里的**复制**按钮通过页面的复制命令复制文本，因为桌面应用不给该页面剪贴板权限；在那里无法复制图片，也无法用按钮粘贴；文本准备超过 5 秒的复制（例如很长对话的**复制会话为 Markdown**）也不起作用。该页面中 dsh 的 **浏览器** 标签使用 dsh 的网页版（嵌入的框架）：许多网站（例如 GitHub 或 Google）拒绝在框架中显示，该标签会保持空白且不显示错误。在那里打开的 `localhost` 地址会在本机打开，而不是在另一台 Mac 上打开。请使用 **在系统浏览器中打开**，或点击 **本机** 后在那里打开 **浏览器** 标签。在 macOS 上，该页面会占满整个窗口，并像本机页面一样绘制自己的标题栏行；要移动窗口，请拖动红绿灯按钮旁边的区域。它使用端口 19392（每台 Mac 上只有一个 dsh 能让其他电脑进入）。另一台 Mac 页面中的选择器只在这台 Mac 的电脑之间切换，所以你不能通过另一台 Mac 打开第三台 Mac。两部分只计算已配对且可以连接的电脑（需要重新配对的电脑不计算）；只有一台这样的电脑时，**添加电脑…** 在右键菜单中（触摸屏上：长按），或在 **设置 → Composer Plus → 远程电脑** 中。如果另一台 Mac 的页面在 15 秒内没有显示任何内容（没有加载、保持空白，或那里的 dsh 已关闭、仍在启动或是其他版本），一条带有 **返回本机** 和 **重试** 的消息会覆盖它。在桌面应用中，需要超过 15 秒的页面会先显示这条消息，页面显示内容后消息会自动消失。在 dsh web 中，本机无法读取另一台 Mac 的页面：那里加载后仍为空白的页面不会显示消息。在桌面应用中，只要另一台 Mac 的页面没有显示自己的选择器（例如它的侧边栏处于图标栏状态），本机的选择器也会显示在该页面上方。
- 会话链接在对话中有效；点击它不会打开对应的对话。用 **复制消息链接** 复制的链接，只在 dsh 0.2.1 及更高版本中、并且只从对话中的消息里才能打开对应的消息（dsh 0.2.0 没有用户文本规则，所以链接仍会被复制，但只显示为普通文本）。被回退移除的消息，或被压缩从 dsh 加载的历史中移除的消息，无法显示：此时链接会给出提示。🔗 按钮依附在 dsh 的消息行上；如果 dsh 更新改变了这部分标记，按钮就不会显示。
- **全部标为已读** 通过 dsh 中一个不是公开 API 的部分（dsh 会话状态中的 `completionUnread` 列表）来更改 dsh 自己的未读圆点。如果 dsh 更新重命名了它，该菜单项就不会显示。该菜单项放在 dsh 项目的“…”菜单中，而这个菜单没有给插件的插槽；如果 dsh 修改了这个菜单，该菜单项也不会显示。
- **原地编辑排队消息** 不会修改在此期间已经开始发送的消息，也不会覆盖在此期间已被修改的消息（例如在 iPhone 上的 Tether 中修改的），并会显示提示说明这一点。新图片需要支持图片的模型（dsh 自身的图片限制同样适用），新文件必须上传完成后才能保存。只能编辑你自己的排队消息，不能编辑队列中的目标轮次或对问题的回答。插件更新后，只有纯文字的编辑能立即生效：保存带图片或文件的消息之前，请重启 dsh（Host 端在启动时加载）。
- **重新应用** 从不更改被回退的对话：它会从回退之前开始一个新对话（dsh 自带的分叉，模型上下文相同），因此新对话有新的 id 和标题。只有对话中最新的一次回退可以重新应用，只能一次，并且只在它之后没有新内容时可用（发送新消息后该选项消失）。回退之后你更改过的文件会被保留，除非你勾选覆盖它的选项。重新应用需要回退时保留的快照（同样是最新 50 个快照的范围）；在此版本之前做的回退，或用 **仅对话** 做的回退，只会恢复消息。
- **树** 分支图对每个箭头的指向是推测出来的，因为 git 不保存一个分支被合并进了哪个分支。已合并的分支指向最先用合并提交接收它的分支。等待中的分支指向它分出的最近的分支（优先主分支）；如果两个分支从同一个提交分出，分支图可能会选错。通过快进（fast-forward）前移的分支没有合并提交，因此它的 **已合并** 标签不会打开任何内容。主分支是 `origin` 的默认分支，否则是 `main` 或 `master`，再否则是当前打开的分支。分支图读取最新的 20,000 个提交，最多显示 60 个分支；历史更长时，它会提示有些箭头可能不对。用 squash 或 rebase 合并的分支（例如在 GitHub 上）会显示为 **等待中**：git 不保留它与其提交之间的关联。
- **本对话** 只统计 dsh 的文件工具（`write`、`edit`、`str_replace_editor`、`apply_patch`）写入的文件。命令（`bash`）更改的文件不在这个视图中；它们显示在 **未提交** 下。如果没有该对话的回合回退快照（回合回退已关闭、安装了 dsh-rewind-plugin，或对话比插件更早），视图会与最后一次提交比较，并给出提示。回合回退为每个对话保留最新的 50 个快照：在更长的对话中，视图与保留的最早快照比较，说明从哪条消息开始，并且不计入更早的改动。**隐藏空白改动** 就是 `git diff -w`：只在行内空格上有变化的行也会被隐藏。
- **创建 GitHub issue** 需要 dsh 的 PATH 中有 GitHub CLI（`gh`），并且对话的文件夹中有 GitHub 远程仓库。它最多运行 60 秒；如果 `gh` 用时更长，issue 可能已经在 GitHub 上创建，但列表中没有它的链接（再次点击之前，请先到 GitHub 上查看：列表只从已完成的运行中读取链接，所以再次点击可能会创建第二个 issue）。有多个 GitHub 远程仓库的文件夹使用 `gh` 自己的默认仓库（`gh repo set-default`）。
- **报告问题** 只在 Composer Plus 仓库（`furkancak1r/dsh-composer-plus`）中创建 issue，不会在你的项目中创建（要在项目中创建，请使用功能创意 **稍后** 列表中的 **创建 GitHub issue**）。写草稿需要 dsh 中有默认模型；创建 issue 需要 GitHub CLI（`gh`）并已登录。草稿总是英文。模型可能写错某个细节：点击 **创建 issue** 之前，请先阅读草稿。创建最多运行 60 秒；一小时内再次使用相同的标题和文字时，会显示之前的 issue，而不是创建副本。**改在 GitHub 上打开** 会截短很长的描述，使链接保持简短。
- **改动此文件的对话** 与 **本对话** 一样，只识别 dsh 的文件工具（`write`、`edit`、`str_replace_editor`、`apply_patch`）：命令（`bash`）做出的改动不会列出。它读取该仓库最新的 300 个对话（按创建时间），对话更多时会给出提示；它最多显示 100 行。重命名的文件按工具写入时的名称列出。文件夹在仓库之外的对话（包括通过另一条路径指向相同文件的情况）不计入。dsh 启动后第一次打开时，会读取该仓库的所有对话日志（275 个对话约需 4 秒）；之后再打开时，只读取此后有变化的对话。
- **对话行显示 Git 分支** 显示的是对话最后一轮开始或结束时其文件夹所在的分支，而不是当前的分支：在回合之外切换分支，要到下一轮之后才会显示。此版本之前的对话，在下一轮之前不显示标签。标签放在 dsh 的对话行标记中（dsh 在那里没有插槽）；如果 dsh 更新改变了这部分标记，就不会显示标签。标签只在“单列表”中显示。
- **每个对话一个分支** 在计划模式下：dsh 把 `/plan <消息>` 作为命令而不是消息发送，因此 Composer Plus 会在 dsh 的输入框中接管该命令的提交（不是公开 API）。如果 dsh 更新改变了这一点，选择 **新分支** 时的 `/plan <消息>` 会在已打开的新对话中作为 dsh 自己的命令运行。当 Host 无法在新对话中开启计划模式时，分支文件夹会保留，消息不会发送，因此新对话不会在默认模式下修改文件。
- **每个对话一个分支**：当对话的分支文件夹（`<project>/.worktrees/<name>`）被删除时（例如对话自己的智能体移除了 worktree 并删除了分支），对话的下一步会把对话移出该文件夹。它的分支文件夹项目会从侧边栏消失，对话显示在“未分组”下并保持打开。在 dsh 0.2.1 及更高版本中，对话在主项目文件夹中继续，模型会收到一条关于新文件夹的说明。在 dsh 0.2.0 上，对话保留已删除的文件夹：在那里运行的命令会失败，直到你开始一个新对话。没有对话使用的已删除分支的项目也会从侧边栏消失：Composer Plus 在启动时和每 30 秒检查一次分支文件夹，不需要任何侧边栏筛选。对话移动期间，同一仓库中的**新分支**会回答“请重试”。关闭开关后，dsh 自己的错误会再次出现（“working-directory: directory does not exist”）。
- **工作区树中的分支** 会在无需点击的情况下写入 git：移动对话时，它把项目文件夹切回原来的分支（`git switch`），并添加一个 worktree（`git worktree add`）。它从不删除分支、worktree 或文件。dsh 不能更改对话的文件夹，所以被移动的对话是一个副本（dsh 自己的分叉，带有新的 id），旧对话会被归档。副本会继续已停止的任务；分支出现时正在运行的工具调用会以拒绝结束，智能体会在新文件夹中再次运行它。旧对话的目标不会随之移动。只有文件夹是仓库主文件夹的对话会移动，而且只针对它在该轮中创建并切换到的分支（`git switch -c`、`git checkout -b`）：只用 `git branch` 创建的分支、有未提交改动的文件夹、链接的 worktree 或子文件夹都不会移动。只有直接位于 `<project>/.worktrees/` 中且有分支的 worktree 会显示在树中；分离的 worktree 或位于其他位置的 worktree 不会显示。只有当原对话是正在打开的对话时，副本才会自动打开（插件通过 dsh 的侧边栏行判断）；否则它在分支项目中。
- **在对话中查找** 只搜索页面显示的内容：已加载的消息和回复（向上滚动或点击 **加载更早** 可查看更早的内容），不搜索已收起的工具步骤，也不搜索工具输出中被折叠的文本。它最多统计 2,000 个匹配项（之后显示“2000+”）。它使用浏览器的高亮 API（Chromium 105 及更高版本；桌面应用支持）：在较旧的浏览器中，计数和跳转仍然可用，只是没有颜色。`Cmd+F`（Mac）或 `Ctrl+F`（Windows 和 Linux）只在屏幕上有对话时打开它；在其他地方，浏览器自带的查找照常工作。在 Mac 上，`Ctrl+F` 在文本框中仍保持 macOS 的用法（光标向前移动一个字符）。
- **空闲时打开等待中的对话** 只知道 dsh 自己的窗口看到的操作：在其他应用中的操作不算，因此 dsh 在后台时，它会在 30 秒后打开等待中的对话。它不会把 dsh 带到前台。只阅读而不按键、不点击、不移动鼠标，也算空闲。它只看带有 dsh 橙色圆点（问题、审批或计划审阅）或绿色圆点（你尚未打开的已完成一轮）的对话；子代理的请求显示在其父对话中。橙色对话先打开。打开绿色对话会去掉它的圆点，所以下一个绿色对话要等你下一次按键、点击、移动鼠标、滚动滚轮或触摸后才开始计 30 秒：你回来时，其他绿色圆点仍在。等待中的对话在屏幕上时，不会打开其他对话；你没有回答就离开的对话，在再次 30 秒没有使用后可能会再次打开。30 秒不能更改。
- **下一个等待中的对话** 计入的对话与 **空闲时打开等待中的对话** 相同：dsh 的橙色圆点（可在此处回答的问题、审批或计划审阅）和绿色圆点（你尚未打开的已完成一轮）；子代理的请求显示在其父对话中。dsh 不记录对话开始等待的时间，因此顺序从本窗口看到它的那一刻算起：重新加载后，已在等待的对话保持 dsh 的顺序。该按键是 dsh 快捷键：在 Linux 的浏览器中，它没有默认按键，需要你在 dsh 的键盘快捷键页面中设置；浏览器扩展或其他应用也可能先占用 `Cmd+Shift+E`。dsh 的侧边栏标题栏没有扩展插槽，所以按钮放在 dsh 的标题栏结构中；如果 dsh 更新改变了它，按钮不会显示，但按键仍然可用。窄侧边栏中没有该按钮。
- **选项按钮** 只读取以选项列表结尾的回答：一个从 1 开始编号、有 1 到 9 项的编号列表，位于回答的最后，紧接在标题或加粗行“选项”或“下一步”之下（也包括英文的“Options”“Choices”“Next steps”以及应用其他语言中的相同词语）。回答中间的列表、代码块中的列表或其他标题下的列表不显示按钮。Composer Plus 不会要求智能体写这样的列表。按钮只显示在最新的回答下，且对话空闲、输入框为空时才显示；并且要等 Composer Plus 知道哪些回答已被回退撤回之后才显示。在 dsh 的问题卡片上，问题出现后的前 0.8 秒内按 1–9 键无效，这样你本想用于别处的按键不会选中你还没读过的选项。dsh 的问题卡片没有按键 API，所以这些按键在 dsh 的标记中查找卡片上的按钮；如果 dsh 更新改变了这些标记，按键将不起作用。
- **批准按钮** 只在模型遵守规则、把句子写进 `onay` 代码块时才有效；否则请像以前一样复制粘贴这句话。自动审查仍会检查每次工具调用；按钮只是省去打字。只有最新回合显示按钮，且只针对你最新消息之后的回答，因此旧的批准语无法批准后来的步骤。含有英语和土耳其语字母以外字母的句子不显示按钮。 隐藏代码块依赖 dsh 的聊天标记：dsh 更新改变它后，这句话会重新显示为代码块（按钮仍可用）。同一回答中内容相同的其他语言代码块也会被隐藏或变灰。
- **批准按钮** 默认接受严格行 "CANLI DEPLOY <PRODUCT> <SHA> ŞİMDİ" 中的任意产品词。如果自动审查只认识部分产品，请在配置文件的 `cordis.patch.yml` 中把它们写进插件所在的行（虚构示例：`- { id: composer-plus, config: { deployProducts: [shop, acme-web] } }`；本地副本的行 id 可能不同）。之后只有这些名称会显示按钮，提示规则和提醒也会写出这些名称。dsh 在启动时读取该设置，补丁会替换该行的整个 `config`。
- **批准按钮** 不给在任意位置含有自动审查停止词表中词语的代码块显示按钮（例如 dur、bekle、iptal、silme、yok、"geri al"、-masın 形式），名称中的词也算，例如 "Stop butonu" 或 "silme koruması"：自动审查会把带有这种词的手打批准视为可能的撤回。去掉 "canlı değil"、"deploy ayrı onayla"、"yalnız yerel" 这些非线上说明后仍提到 deploy、canlı 或 yayın 的代码块如果含有自动审查部署闸门的暂停词（例如 bekleyin、"deploy … olmaz"），也不显示按钮。智能体随后会收到一条写出该词的提醒，并换用其他词重写代码块。这是词表而不是语义检查："durum" 或 "bekleme" 这样的词保留按钮；在不含 deploy、canlı 或 yayın 的代码块中，不在停止词表里的暂停词也保留按钮（点击这样的代码块仍可能暂停一个等待中的部署）。
- **助理提示框** 只在模型遵守规则时生效。其他对话、Tether 应用、装有旧版 Composer Plus 的 Mac 和其他 Markdown 查看器会把这类框显示为以标记开头的普通引用（例如 `[!PROBLEM]`）。
- 重启前发出的通知，点击后只会把 dsh 带到前台。
- 活跃项目通过 dsh 保存的项目顺序来移动，因此新顺序在重启后依然保留。不属于任何项目的对话（“未分组”）无法移动；dsh 总是把它们列在最后。
- dsh 在侧边栏的视图选项菜单中没有扩展点，所以近期项目选项被添加到 dsh 自己的菜单中。如果 dsh 更新修改了这个菜单，该选项将不会显示，所有项目都保持可见。筛选作用于项目行，因此 **单列表** 不会被筛选。在 **按工作区树** 中，只要父文件夹中的某个项目处于活跃状态，父文件夹就会保持显示，最近 2 小时内不活跃的对话行也会被隐藏；在 **按工作区** 中只筛选项目行。筛选会从 dsh 保存的视图设置（不是公开 API）读取 dsh 当前的视图；如果 dsh 更新改了它的名称，**按工作区树** 会按 **按工作区** 的方式筛选。项目状态也读取同一设置：在 **按工作区树** 中，父文件夹的行也会统计其中各项目的对话；如果 dsh 改了该设置的名称，每行只显示自己的对话。**按状态** 也有同类限制：dsh 没有排序插槽，因此该菜单项和行顺序依赖 dsh 的菜单和列表标记。
- dsh 也没有项目行菜单或“工作区”标题栏插槽。**复制路径** 通过 dsh 的行标记找到项目行；**折叠全部项目** 放在 dsh 的标题栏中，并用与点击项目行相同的方式折叠每个展开的项目。如果 dsh 更新修改了这些标记，右键点击会显示浏览器自己的菜单，按钮也不会显示。
- **置顶项目** 只改变你看到的顺序（CSS `order`）：Tab 键、屏幕阅读器和拖放仍按 dsh 的顺序。置顶保存在此浏览器中（`localStorage`），不在 Host 上：其他浏览器、其他设备和 Tether 看不到它们。菜单项需要 dsh 0.2.2 或更高版本（dsh 的项目菜单）。**单列表** 没有项目行，所以不显示置顶。dsh 没有项目行的排序插槽，所以顺序和图钉标记依附于 dsh 的侧边栏标记：如果 dsh 更新修改了这些标记，置顶的项目会保持 dsh 的顺序。组内的置顶项目仍保留在组内最前面；列表顶部还会显示一份仅供查看的副本，带有组名（点击副本等同于点击该项目行；组折叠时会展开该组）。
- dsh 在新对话的项目菜单中也没有扩展点，所以 **搜索项目** 框和 A–Z 顺序依赖 dsh 的菜单标记。如果 dsh 更新修改了这些标记，菜单会按 dsh 自己的样子显示：使用保存的顺序，没有搜索框。A–Z 顺序只是一种视图，不会改变 dsh 保存的项目顺序。
- dsh 也没有决定 **新会话** 在何处打开的扩展点。**新会话的默认工作区** 包装了 dsh 的一个非公开 API 方法（dsh 工作区服务的 `startSession`）。如果 dsh 更新改了它的名字，**新会话** 会在 dsh 自己选择的位置打开（当前或最近的项目）。所有不指定项目的调用都使用默认值：侧边栏按钮、它的快捷键、徽标，以及 **自动化任务** 页面上的 **新建**。dsh 启动时仍会打开上一个对话。通用文件夹在首次使用时创建并加入你的项目；在 Windows 或 Linux 上，如果 Documents 文件夹被移动过，它可能与 dsh 自己的文件夹不同。
- dsh 也没有输入框提示的扩展点，所以 **下一条消息预测** 的文字覆盖在 dsh 自己的占位文字（`[data-composer-placeholder]`）上。如果 dsh 更新修改了这部分标记，就不会显示预测。开启期间，每完成一个回合都会进行一次简短的模型调用。
- **输入时补全** 通过 dsh 自己的输入框提示显示文字（即 dsh 用于斜杠命令参数提示的 `--dsh-composer-hint` 样式）。输入斜杠命令、消息中带有文件或符号标签，或光标不在消息末尾时，它不会运行。如果 dsh 更新修改了这个样式，就不会显示补全。你每次输入停顿都会进行一次模型调用。
- **优化提示词** 只能看到简短的项目概要、已更改的路径以及名称与你的用词匹配的路径，看不到代码本身。因此它可能漏掉正确的文件，并且只会提到提供给它的路径。发送前请先阅读新文本。输入除 `/goal <目标>` 以外的斜杠命令、`/goal` 控制词（`clear`、`pause`、`resume`），或消息中带有文件或符号标签时，它不会运行（新文本是纯文本，标签会丢失）；一条消息最多 8,000 个字符。对于 `/goal` 目标，它只根据草稿和上下文写出条件；过于严格的条件可能会多花目标轮次，因此发送前请先阅读。图片仍保留在附件中：只有文字会改变。每次点击都会进行一次模型调用；较强的模型可能需要一分钟（按 `Esc` 取消）。草稿中有引用时（dsh 0.2.2 及以后显示为标签），**撤销优化** 会把引用恢复为普通的 `> ` 行；`Cmd/Ctrl+Z` 会恢复标签。
- **目标检查** 只检查智能体在自动目标轮次中做出的完成：你在对话中要求的完成、`/goal` 和目标栏都不会被检查。智能体可以自己修改测试或测试命令用到的文件；审核模型会阅读对话，可以看到这一点，但它在两个方向上都可能出错（错误的“尚未完成”会多花一轮；错误的“已完成”会关闭目标）。审核模型看到的是对话和 `git status`，而不是代码本身。只有当智能体最新的一步能更改文件的操作就是它自己在同一文件夹中成功运行完全相同命令的 `bash` 时，才会复用这次测试；带管道（`| tail`）或 `&&` 的命令不会被复用。预算在回合结束时计算，因此一个回合可能会超出预算。token 预算也会计算该对话的子智能体对话的调用（在每个回合结束时从它们保存的日志中读取，因此子智能体很多的对话检查起来会稍慢一些）。证据表来自审核模型自己对对话的阅读：它标为已验证的部分，在重要时仍需要你自己查看。检查运行期间 `update_goal` 会等待（测试最多 15 分钟，审核最多 3 分钟）。分支对话会得到新的对话 id，因此它开始时没有父对话自己的测试命令和上限。每次进入审核的完成都会花费一次模型调用。
- **受保护的文件** 是护栏，不是沙箱。它覆盖 dsh 自己的文件工具（`read`、`read_image`、对文件使用 `grep`、`write`、`edit`、`str_replace_editor`、`apply_patch`）。shell 命令（`cat .env`）、智能体编写的脚本、子智能体的 shell、MCP 工具、`glob` 列表以及对整个文件夹使用的 `grep` 仍能访问受保护的文件。如需真正的限制，请使用 dsh 的沙箱模式，或者不要把机密放在项目文件夹中。模式支持 `*`、`**` 和 `?`，不支持 `{a,b}` 或 `[ab]`，并且不区分大小写。`.env*` 的环境模板例外只适用于完全小写的名称（`.env.example`、`.env.<name>.example`）；智能体会读取这些文件，所以不要在其中放真实的值。
- **禁止的命令** 是护栏，不是沙箱。它只读取 dsh 的 `bash` 和 `pwsh` 工具的命令文本。指代该命令的变量或别名（`CMD=npm; $CMD publish`）、shell 函数、智能体编写的脚本文件、其他程序（`python -c`、`node -e`、`make`）、MCP 工具以及你自己的终端仍能运行它。规则匹配的范围可能比你想要的更大：命令中的任何词都可以被当作命令名（`echo npm publish` 会匹配 `npm publish`），规则的词之间也可以夹着其他词（`git push --force` 也会匹配 `git push origin main --force`）。规则匹配过多时，请把它写得更长。**先询问** 需要一个能够询问的对话：在审批策略为 never 的对话中（例如委派的子智能体），dsh 无法显示卡片，因此调用会被拒绝并附上原因。审批卡片以英文显示原因。**本对话内允许** 不会回答 **先询问** 卡片。
- **在新对话中继续** 会把对话（消息、工具调用以及每个工具结果的末尾，最多约 60,000 个字符，最新的部分）发送给对话自己的模型。交接说明可能漏掉某个决定或文件：开始前请先阅读。新对话只知道这份交接说明和链接的对话（dsh 会把旧对话作为只读上下文附加进来）；它的模型上下文从很小开始，旧对话保持不变。每个对话同一时间只能进行一次写说明或开始操作。
- **上下文明细** 按 dsh 自己的规则显示估算值（每个 token 约 4 个字符），与 dsh 的上下文环使用相同的规则；模型自己的计数可能不同。工具定义取自最新的一次请求。它按对话日志中的样子显示上下文；正在运行的回合会在它的下一步之后出现。
- **计划步骤** 只有在模型确实做了计划时才会节省令牌：开启后，每个请求都会带上 `plan_next_steps` 工具和一段简短说明（约 500 个令牌），即使在模型从不做计划的对话中也是如此。条件只证明它所写的内容（例如：构建的退出码为 0），并不证明工作正确。`ok` 读取 dsh 自己的结果标记（`[exit code: N]`、超时、沙箱拒绝）；一个失败但退出码不为非零的命令会被视为通过。步骤一次只运行一个；同时就绪的两个步骤会交回给模型。该步骤的消息会作为对话模型的助手消息保存（dsh 没有标记插件所写消息的方式），因此它的文字会说明是 Composer Plus 运行的。使用 AIProxy 的对话不会获得该工具：在 0.2.2 之前的 dsh 中，模型在那里仍能看到该工具，但调用会被拒绝，也不会运行任何步骤。Tether 中没有此功能。
- **顾问模型** 每次被智能体调用时，都会把此对话发送给另一个模型：对话会离开 dsh 去往那个服务商，每次使用都要付该模型的输入和输出令牌费用。dsh 自己的用量统计不计这些令牌（Composer Plus 无法加进去）；**建议** 行会显示它们。Composer Plus 不会要求服务商缓存提示词，所以每次使用都要为全部文本付费。顾问读取的是文本，而不是模型请求：它能看到系统提示词的开头（6,000 个字符）、工具名称和对话（最多 100,000 个字符，取最新的部分；每个较长工具结果的开头会被略去），看不到图片、文件附件或推理内容。看起来像密钥或密码的行会被略去，但其他形式的机密仍可能发送给顾问。何时调用由模型决定；Composer Plus 不会自行调用。它不会检查顾问模型是否比对话的模型更强：由你来选择。次数上限统计的是对话已得到的建议；失败的调用不计入。为单个对话关闭它时，也包括该对话的子智能体。
- **土耳其语技能包** 安装的是第三方技能：规则来自作者的 GitHub 仓库，而不是 Composer Plus；新版本会在下一次每日检查后直接使用，我们不会先审核。校验只能证明文件就是 GitHub 为该提交列出的文件，不能证明规则本身是好的。何时加载该技能由模型决定（你也可以按名称调用）；这些规则只适用于土耳其语文本。Host 端使用浏览器最后报告的语言：两个浏览器使用不同语言时，以最新的报告为准。未登录时 GitHub 每小时只允许 60 次 API 请求；检查被拒绝时会保留已安装的副本，并在设置中显示原因。
- **理清代码库** 附带的是该技能的固定副本（caldoai/skills，提交 f3cf477）：上游的改动只会随新的 Composer Plus 版本到来。该技能会运行一个较长的目标，可能改动很多文件，它的子智能体和检查也会消耗大量令牌。项目没有测试的地方，它可能在你不知情时改变行为：请在单独的分支上启动，合并前先阅读差异。项目中、自定义技能文件夹中或 `~/.dsh/skills` 中的同名技能会取代它。开关关闭时，`/untangle-codebase` 会作为普通文本发给模型。
- **任务看板** 显示 dsh 在此窗口中列出的对话：不在项目中的对话只显示在**所有项目**中，“每个对话一个分支”的文件夹（`<project>/.worktrees/<name>`）算作它所属的项目。卡片所在的列就是对话的实时状态，因此卡片不能拖动：对话的回合结束时（包括出错或停止之后）会移到**已完成**，再次运行时会回到**进行中**。绿色圆点是 dsh 自己的完成圆点，dsh 只在此窗口中保留它：重新加载后，已完成的对话不再显示圆点。**已完成** 显示最新的 50 个对话（**显示更早的 N 个** 显示其余对话）。**搜索项目** 只按名称查找项目，不按文件夹路径查找。当项目的所有对话都超过 2 小时、处于空闲且已读时，**最近 2 小时内活跃** 会隐藏该项目；看板仍会显示你选择的项目。**新建任务** 只记住此窗口中最新的一个新对话：如果你在发出第一条消息前打开了另一个对话，该对话会以 **新建任务** 留在 **进行中** 的最上方，直到你在其中写消息，但只有最新的那个对话会自动回到看板。重新加载后，没有消息的新对话不会出现在看板上（dsh 把它保留为自己的空白新会话）。标签来自每个任务根据其第一条消息进行的一次模型调用：它们可能不准确，不是在看板上开始的对话没有标签。标题是 dsh 自己的对话标题（由 dsh 的标题服务使用对话的模型生成）；标题出现前，卡片显示第一条消息的第一行。**×** 和 **全部清除** 只把卡片从看板移除：不会删除任何对话。**撤销** 只显示 8 秒，并且只在此窗口中；之后，**已移除 (N)** → **放回** 可让卡片回来，再次运行的对话也会自动回来。**全部清除** 会先询问，然后移除所显示项目中已读的已完成卡片（选择 **所有项目** 时为所有项目），也包括 **显示更早的 N 个** 后面的卡片；未读（绿色）卡片会保留。dsh 只在此窗口中保留绿色圆点，因此重新加载后，全部清除可能会移除你还没读过回答的卡片。这个列表保存在这台 Mac 上，对每个窗口和 Tether 都有效；列表达到 5,000 个对话时，最早的对话会回来。**回答** 只回答对话最新的请求：如果对话已在别处（另一个窗口、Tether、Auto Review）回答了它，或提出了新的问题，面板会说明这一点，并且不发送任何内容。早期版本有带评论和智能体工具的任务列表；它们已被移除，旧的 `board.json` 不会显示。创意和外观来自 emanuele-em 的 [Kanzo](https://github.com/emanuele-em/kanzo)（AGPL-3.0）；Composer Plus 没有使用它的任何代码。 `Cmd+Shift+K` 是 dsh 快捷键：在 Linux 的浏览器中，它没有默认按键，需要你在 dsh 的键盘快捷键页面中设置；浏览器扩展或其他应用也可能先占用它。卡片在 dsh 自己的绿点消失时（你打开了对话）离开**已完成**；对于在看板后面作为当前对话完成的对话，则在它显示且上面没有面板时离开。这个已读状态和 dsh 自己的圆点一样只保存在当前 dsh 窗口中：重新加载后或在另一个窗口中，所有已完成的对话都算已读，因此都在**最近完成**中。
- **助理** 在这台 Mac 的所有窗口中只有一个对话。它以 workspace-write 权限模式运行：只在 `~/Assistant` 中写文件，在其外运行的命令会先征求同意。如果你把该对话切换到没有审批的模式（完全访问），dsh 会拒绝每次审批，因此助理无法发送、新建、停止或归档对话。审批卡片只保护这六个工具：和该模式下的任何对话一样，助理运行的 shell 命令仍然可以访问网络。在 dsh 0.2.0 和 0.2.1 中，dsh 的定时任务工具只能看到助理对话自己的提醒，看不到其他对话的自动化；从 dsh 0.2.2 起，它们可以列出并修改所有定时任务。chats_list 不包含已归档、空白和子智能体对话，也不包含助理对话本身；“等待你”表示运行中的对话有未处理的审批、问题或计划审核。chat_read 返回用户的消息和智能体的回复（不含工具输出），最多 50 条消息、约 24,000 个字符。chat_archive 会拒绝仍在运行或有活动提醒的对话。模型仍可能被它读到的文本误导：审批卡片是最后一道检查，点击 **允许一次** 之前请先阅读。在 dsh 的 Auto 权限模式下，最后一道检查不是卡片，而是自动审查：由审查模型决定，而不是你。并行话题使用 dsh 的子代理工具：没有该工具的配置或权限模式会保持原来的方式（一次一个话题，下一条消息在队列中等待或插入正在运行的回合）。哪些算长任务由模型决定，所以简短的问题也可能占用一个回合。每个话题的子代理消耗自己的 token；dsh 重启时，正在运行的话题会停止（其结果不会返回）。结果以助理对话的新回合返回，所以在一个回合进行中你输入时它会等待。当 chat_send 发到一个正在等待问题卡片的对话时，同一段文字会回答该卡片的每个问题（选择题也一样：文字作为自由回答，不选任何选项）；卡片在每个屏幕上关闭，审批卡片和计划审阅卡片仍然等你处理。已经超时的限时问题，以及在**助理**关闭时打开的卡片不会被回答：消息像以前一样在队列中等待。 chat_send 发给正在运行的对话时，会在该回合的下一步加入，所以对话要等当前这一步（较长的命令或它在等的子代理）结束后才看到消息。提到合并或推送到 main 的消息或新对话（固定的英语和土耳其语词语，例如 merge-main、merge … into/to/onto main、push … origin main、main'e birleştir）在安装了 review-guard 技能时需要设置 merge_main："none" 会加一行禁止合并的说明，"after_review" 会加上 review-guard 步骤。检查不判断意图，所以 "do not merge into main" 和 "already merged into main" 也需要这个设置；其他说法（"merge into master"、"merge in main"）不检查。当 main 附近的词可能是合并请求时，检查也会要求设置 merge_main，例如 "Push the changes, then update main"。 它只检查这一条消息的文本，不检查之前发给同一对话的消息。例外：如果某个对话的任务要求在 review 之后合并，则向它发送 merge_main 为 "none" 的 chat_send 会被拒绝，除非文本中有 "The user withdrew the merge into main." 或 "The merge into main is already done." 这一行。 子代理模型：dsh 只把子代理模型设置（`subagent-model-selection-settings`）中的模型给新对话。助理对话始终是同一个对话，所以 Composer Plus 在 dsh 启动后该对话第一次运行时，把这些模型写入它一次。之后更改允许的模型不会影响助理对话（dsh 保留一个对话的第一份列表）。其他旧对话仍然只能选择自己的模型。助理任务对话和 Damon 转发审批的防护只是文本检查：其他工具运行的脚本（例如 npx 或 make）找不到，`$( … )` 里的 cd 对命令的其余部分也有效。任何停用词都会拒绝转发，即使该词说的是别的事；另一个对话中的自动审查仍是最后一道检查。
- **助理** 不需要 Obsidian：没有它时，助理对话会把笔记保存在普通的项目记忆文件夹中。Obsidian 是可选的，Composer Plus 不会安装它。检查会在常见的文件夹中查找该应用（macOS：/Applications 和 ~/Applications；Windows：%LOCALAPPDATA%\Programs 和 %ProgramFiles%；Linux：/usr/bin、/opt、Snap 和 Flatpak），或查找 Obsidian 的设置文件，并读取该文件中的库列表（obsidian.json）。在你点击 **设置** 之前，笔记一直保存在那里：它会从下次启动 dsh 开始把记忆文件夹移到助理文件夹中，没有 Obsidian 时也是如此。**隐藏** 只在这台设备上关闭设置卡片。**设置** 绝不会修改已有的 AGENTS.md。新的记忆文件夹从下次启动 dsh 开始生效，其子文件夹使用界面语言的名称。
- **导入你以前的记忆** 只读取你的 dsh 项目文件夹中各个代理有文档说明的记忆文件，以及你自己的 ~/.dsh/AGENTS.md、~/.claude/CLAUDE.md（包括 Claude Code 的自动记忆）、~/.codex/AGENTS.md 和 ~/.gemini/GEMINI.md。它从不读取 .env、密钥或凭据文件，并在模型看到文本之前删去像密码、令牌、密钥或连接字符串的行，但其他形式的机密仍可能到达模型。之前的导入读过且之后没有改动的文件不会再次读取。分支的 worktree 文件夹（.worktrees）不会被当作单独的项目读取。哪些算长期有效的信息由模型决定。
- 每台 Mac 各自保存 **导入你以前的记忆** 卡片上的 **开始** 或 **隐藏**。当 **远程电脑** 在此窗口中显示另一台 Mac 时，那台 Mac 会显示它自己的卡片，直到你在那里点击一次 **开始** 或 **隐藏**。那台 Mac 也需要这个版本的 Composer Plus：旧版本只在页面中保存这个选择，每次 dsh 启动后卡片都会再次出现。
- **助理独立于对话**和**助理只显示消息**用样式规则隐藏 dsh 自己的行，依据的是 dsh 侧边栏和对话的标记（`data-row-key`、`data-chat-flow-kind`）：dsh 更新改变这些标记后，助理对话可能重新出现在列表中，或其工作步骤重新显示。这些行只是被隐藏而不是被移除：侧边栏的键盘导航仍可能到达被隐藏的行。**助理始终空闲**会拒绝助理对话中不属于其简短工具的每次工具调用；模型随后会把这一步交给子代理，但它可能先尝试被拒绝的调用，这会多花一个模型步骤。审批卡片等待你处理时，助理对话仍算忙碌。如果它最新的请求中没有子代理工具（权限模式或配置不提供该工具），该规则不生效。**助理始终空闲**开启时，你在它工作期间发送的消息会在下一步进入当前回合，所以输入框下方的队列只会短暂显示它；问题卡片等待时，同一段文字会回答该卡片的每个问题。只有在 dsh 0.2.2 或更高版本上，子代理的“已完成”通知才不会开启第二个回合（更早的 dsh 不会标记子代理已把结果发给你）。**助理播报对话动态**每批动态都会启动一次助理对话的模型回合，因此会消耗令牌；开启**移动连接（iPhone）**后，同一个已完成的对话可能让手机收到两条通知（对话自己的和助理的）。dsh 重启时，等待中的动态会丢失。它只能看到这台 Mac 上的对话。
- **助理** 让 Damon 行始终留在左侧边栏：dsh 0.2.2 及更高版本会在每个侧边栏行（插件除外）的右端显示取消固定按钮，插件用样式规则只在 Damon 行隐藏该按钮。这条规则靠 dsh 生成的类名（`_panelEntry`、`_panelUnpin`）找到按钮：dsh 更新改了这些类名后，按钮会重新出现。
- **助理状态面板**的卡片堆默认放在 dsh 的对话正文中、对话右侧，依靠 dsh 的对话标记（`data-conversation-content`；在右侧时面板是其中一列 300 px 宽的栏，在对话上方时是其中的第一个弹性子项）定位：若 dsh 更新改变了该标记，卡片堆将不再显示（清单和助理工具仍可使用），助理对话的批准按钮会重新显示在回答下方。标题栏“…”菜单中的位置行可把卡片堆移到对话上方，也可移回（**显示在对话上方**、**显示在对话右侧**）；此浏览器会记住该选择。在对话上方时，卡片堆最多占窗口高度的 40%；在右侧时，最多占对话正文高度减去 180 px；两处都在内部滚动。窗口窄于 1000 px 时，卡片堆始终显示在对话上方，菜单中没有位置行。点击面板名称即可折叠。助理工作时面板每 5 秒、每轮结束时以及你点击之后重新读取清单，因此助理新增的事项会稍有延迟才显示。dsh 界面语言不是英语时，每个子代理任务的结果行会以该语言显示：dsh 的默认模型会把每个新行翻译一次（一次读取中的新行只调用一次，不使用工具），dsh 运行期间同一行不会再次发送。翻译返回之前以及调用失败时，该任务不显示结果行。子代理仍用英语读写。“稍后”把当前事项移到列表末尾，只在本页有效。**获取建议**（在**笔记**标签页中**决定**按钮下方）只保留最新的卡片，放在它们自己的窗口中（到达时会自动打开）并存入磁盘：重启 dsh 后卡片仍然保留。有卡片时，或请求正在运行时，点击该行只会打开窗口；窗口中的**获取新建议**（窗口中没有卡片时为**获取建议**）会再次请求，用 × 删除的（或已经展示过的）卡片不会再出现。Damon 的笔记子代理运行期间，面板会一直等待，窗口中的**停止**可以停止它。如果 Damon 给该子代理起了别的名称，它会继续运行，但它的建议不会出现。请求后 15 分钟，或子代理最后一次运行后 15 分钟，面板停止等待并提示没有收到建议。重启 dsh 会结束未完成的请求；卡片仍然保留。 不读取名为 Gizli 的文件夹这条规则是给模型的指令，不是防护。**受保护的文件** 也不能让它成为硬性规则：它只检查 dsh 自己的文件工具的路径，不检查 shell 命令、`glob` 列表或对整个文件夹使用的 `grep`（见上方它的限制）。
- **打开画布** 只在桌面上可用（Tether 没有画布）。它依靠 dsh 的标记（`data-conversation-content`）覆盖对话正文：dsh 更新改变这些标记后，画布不会显示。岛的位置是固定的，所以不能移动卡片。此浏览器只保存视图（位置和缩放），而且只保存在这里（不在另一台 Mac 或浏览器上）。画布只在你离开时仍打开的那个对话中再次打开，重新加载页面后显示对话。
- **助理回复卡片** 在桌面上可用；Tether 也把 Damon 对话中的每条回复显示为卡片（标题、时间、“给你”一行、批准和选项按钮；最新的在最下面），并为每台 Mac 单独保存自己的已读标记，但没有**显示对话**。它们依靠 dsh 的标记（`[data-conversation-scroll]`）和 dsh 的对话节点找到对话：dsh 更新改变这些之后，对话会照旧显示。已读标记和**显示对话**的选择只保存在此浏览器中（不在另一台 Mac、另一个浏览器或 Tether 上）。只有最新的 40 条回复会变成卡片；更早的回复在对话中。**加载更早**加入的卡片只保留到你离开对话；再次打开对话时，先显示最新 8 条回复的卡片。这个按钮使用你所用语言中 dsh 自己的**加载更早**按钮的标签。卡片中来自文件路径的图片只有 png、jpg、jpeg、webp 或 gif 格式才会显示；其他文件或无法加载的图片显示其替代文本，选项按钮只显示替代文本。Tether 只显示回复所指向的、位于 Damon 文件夹内、不在 Gizli 或隐藏文件夹中且不超过 20 MB 的图片文件，否则显示其替代文本。
- **早间摘要**需要 dsh 自带的自动化任务（它的定时任务服务）；没有时，它保持关闭并显示原因。它使用你开启它或修改时间时这台 Mac 的时区：换到其他时区后，请重新设置时间。如果你在自动化任务页面删除了它的任务，请先关闭再开启，以创建新任务。在 dsh 0.2.0 中，自动化任务是可选插件：请先在插件中开启它。关闭**助理**或**助理状态面板**时，Composer Plus 会删除该任务并关闭早间摘要；要创建新任务，请重新开启它。**助理状态面板**关闭时，它的开关仍留在设置中，但只有**助理**和**助理状态面板**都开启时才能开启它。
- **停止后发送的消息优先** 只在你停止对话后生效（或在某一轮失败后，或打开仍有队列的对话时）：对话运行时发送的消息仍会排在队列末尾。它只会越过你自己的排队消息：如果队列中有目标轮次或问题回复，仍保持 dsh 自己的顺序。它会读取 dsh 中一个非公开 API 的部分（被停止的那一轮是否仍在结束中）；如果 dsh 更新后改了它的名称，消息要等那一轮结束后才会被移到前面。子代理对话保持 dsh 自己的顺序。
- **项目记忆** 属于对话的第一个文件夹（dsh 的项目文件夹）：用 `cd` 更换文件夹的对话仍使用第一个项目的记忆；通过另一条路径打开的同一文件夹共用同一份记忆。对话开始时会冻结其记忆部分，所以之后保存的笔记从下一个对话开始显示（`memory_recall` 能立即找到）。整理只保留模型决定保留的内容：它可能漏掉某个事实，也可能保留错误的内容；请在 **打开记忆** 中检查并在那里修改，或在 dsh 关闭时手动编辑文件。**打开记忆** 会把所选项目的笔记和全局笔记（选择“全部笔记”时为所有项目；最多约 60,000 个字符，其余只计数，在该次请求中无法修改）以及你的文字发送给 dsh 的默认模型，而不是对话的模型。预览在 Mac 上保留 30 分钟，直到 dsh 重启；如果在此期间整理或智能体修改了笔记，**应用** 会拒绝，你需要重新预览。**应用** 要么保存预览中的全部修改，要么一项也不保存：只要有一项修改无法保存（例如它要修改的笔记已不存在），笔记就保持原样，并显示原因。每个包含你的候选行或可疑行的回合结束后都会调用一次模型；没有这样的行就不调用，没有 Python 3 时整理和以前一样运行；调用失败时，下一个回合后会再次读取同样的行。子智能体对话不做整理，但会把笔记作为上下文收到。子智能体使用它工作的文件夹（其任务的文件夹）的记忆，而不是启动它的对话所在文件夹的记忆。整理也会读取你在问题卡片上的回答。整理失败或有笔记无法保存时，`journal.jsonl` 中会留下一行含 `"actor":"review-error"` 的记录。这个思路和文件格式来自 [DS Bot](https://github.com/Fei2411/DS-Bot)（Apache-2.0）；Composer Plus 没有使用它的代码，也从不读取或写入 DS Bot 自己的记忆。
- **记忆文件夹** 在下次启动 dsh 时生效。它的子文件夹是 `Genel`（全局笔记）和 `Projeler`（项目）；助理的 **设置** 新建的记忆文件夹使用界面语言的名称（例如 `通用` 和 `项目`）。已有子文件夹的文件夹保留原来的名称：Composer Plus 从不重命名它们。第一次使用一个没有这些子文件夹的文件夹启动时，所有笔记会一次性复制过去，要么全部成功要么全部不做；dsh 主目录下的旧笔记保留，之后的修改只写入这个文件夹。复制失败时，项目记忆会保持关闭直到下次启动（不会有笔记写错地方），原因写在 dsh 的日志中。笔记没有长度限制，主题数量也没有限制；每个对话的提示词会收到每个主文件（`<项目> memory.md`）中最新的笔记，最多 8,000 个字符，其余的由智能体用 `memory_recall` 查找。手写的笔记必须是 `## Index` 之外以 `- ` 开头的一行，主题文件名必须是小写，并用 `-` 代替空格（`health-records.md`）；文件夹中的其他文件不会被读取。用符号链接代替该文件夹或它的两个子文件夹之一会被拒绝，符号链接形式的笔记文件读出为空。同步或备份这个文件夹的任何工具（iCloud、Git、Obsidian Sync）也会拿到这些笔记。
- **记忆版本历史** 为每份记忆（每个项目和全局记忆）保留最新的 50 个版本，更早的会被删除。一个版本保存的是该项目的整份记忆，而不是一条笔记。**恢复** 会放回该版本的所有文件（包括主题）；如果打开版本之后记忆又被修改，就会拒绝恢复。恢复前的记忆会成为一个新版本，所以可以撤销。开关关闭时，不会保留新版本，**恢复** 也会被拒绝；已保留的版本仍在。安装此功能之前的版本不存在：历史从安装后的第一次保存开始。
- **把记忆导出到 AGENTS.md** 只写入一个项目记忆的笔记；全局笔记、来源和日期不会写入。下次导出会替换整个标记区块，所以你在区块内手动做的修改会丢失（差异会先显示出来）；标记之外的文字保持不变。标记损坏时（缺少一个或出现两次），导出会拒绝，直到你修好它们。大于 512 kB 的 AGENTS.md、指向项目文件夹外的符号链接以及非普通文件都会被拒绝。预览之后 AGENTS.md 或笔记有变化时，**写入 AGENTS.md** 会拒绝，需要重新导出。
- **记忆笔记来源链接** 只适用于安装此版本之后保存的笔记：较早的笔记只记录了对话（或什么都没记录），所以 **来源** 只会打开对话，或者不显示。消息已不存在时（被回滚撤回，或对话已删除），会打开对话并提示该消息已不在。
- **把记忆复制到其他项目** 一次最多复制 100 条笔记，只能复制到 dsh 列出的项目（读取 dsh 自己的项目列表，窗口不会传入路径）。每份副本都是独立的：之后在一个项目中修改笔记，不会改变副本。只要有一条勾选的笔记无法复制（它已不在来源中，或某个文件无法写入），就不复制任何笔记。目标中已有相同文字和主题的笔记会被跳过，并显示跳过的条数。
- **查找过时的记忆笔记** 只能找到以它认识的形式写出的内容：代码片段中的路径（`src/cart.ts`）、`npm run` 之后的 npm 脚本（或 `npm test`、`pnpm lint`）、在“分支”一词旁边的代码片段中的分支名。指向项目文件夹外的路径不会报告；只有项目有 `package.json` 时才检查脚本，只有在 git 仓库中才检查分支。一次最多检查 200 项。警告的意思是“现在找不到”，而不是“错误”：之后由构建生成的文件也会被报告。
- **此对话不使用记忆** 从该对话的下一次模型请求开始生效：已经在运行的请求保持原样。在运行中的对话里切换会让其系统提示词改变一次，因此那一次请求无法使用模型服务商的缓存。子智能体跟随其根对话。对话在记忆关闭期间收到的消息，回顾不会读取，之后重新开启也不会读取。在 dsh 0.2.0 中，新对话界面没有放置按钮的位置：按钮会在第一条消息之后出现在对话标题栏中。
- **从对话中建议记忆笔记** 最多显示 10 条建议，保留 30 分钟，dsh 重启后失效；之后接受时会提示你重新获取建议。较长的对话会发送最新的消息：最早的智能体回复最先被略去。建议可能有误：接受前请先阅读，之后可在 **打开记忆** 中修改笔记。被拒绝的建议在下次点击时可能再次出现。
- **备份** 只使用一个固定文件夹，即 dsh 主目录中的 `backups`（`~/.dsh/backups`，隐藏文件夹：**显示文件夹** 会打开它）；没有设置可以改用其他文件夹。到 1.29.2 版为止，该文件夹是 `~/Desktop/dsh-backups`（dsh-backup 的默认文件夹）。Composer Plus 不会移动或删除它：它的归档留在原处，不会显示在列表中。要在列表中看到它们，请退出 dsh，移动整个文件夹及其 `vault/` 和 `composer-plus-vault/` 文件夹：当 `~/.dsh/backups` 尚不存在时，运行 `mv ~/Desktop/dsh-backups ~/.dsh/backups`，否则运行 `rsync -a --ignore-existing ~/Desktop/dsh-backups/ ~/.dsh/backups/`（它会加入旧文件，且不改动任何新文件；只有在列表显示出其中的归档之后，才删除旧文件夹；在 Windows 上，请在文件资源管理器中移动文件），然后启动 dsh。在此之前，旧文件夹中的 `Composer Plus Rescue` 仍可列出、检查并恢复它们。归档大小约等于不含 `cache/` 和 `dsh-runtimes/` 的 dsh 主目录（实测：在 Apple Silicon 上，1.6 GB 的文件约用 30 秒生成 830 MB 的归档；期间 dsh 保持响应）。读取期间发生变化的文件，会按备份打开它时的状态保存，因此打开中的对话的日志末尾可能是一条被截断的记录，dsh 会在下次写入时修复它。遮蔽按单行中的键名查找 yml 文件中的机密（`token:`、`apiKey:`、…）；流式映射（`{token: x}`）中、此类键下的列表中、JSON 文件中（例如 `.json` 文件中某个 MCP 服务器的 `apiKey`）或使用其他名称的机密会留在归档中。dsh-backup 按类型生成的归档（`dsh-t-…`）不会列出。**用于另一台电脑** 会复制归档（在 APFS 上是克隆：不占用额外空间）；vault 不会随之复制。**立即备份** 不会删除任何备份，但 **自动备份** 开启且 **保留** 设为 2 时除外：此时每次备份（包括 **立即备份** 和快照）后只留下最新的 2 份 Composer Plus 备份。自动备份会保留 Composer Plus 生成的最新备份（**自动备份** 的 **保留** 设置），并删除它生成的更早备份；升级前的快照单独计数（保留最新的 2 份）。dsh-backup 的归档永远不会被删除：请用 **删除** 移除它们。使用 Composer Plus 备份时，请卸载 dsh-backup：它会归档整个 dsh 主目录，所以它的归档也会包含每一份 Composer Plus 归档（或把 `backups` 加入它的排除列表）。
- **恢复** 只在 dsh 关闭时于救援控制台中运行：它会替换整个 dsh 主目录。旧目录会以 `.dsh.pre-restore-<time>` 保留在旁边，直到你删除它，因此磁盘需要能容纳两者。对话保留其项目路径：在另一台电脑上，位于其他路径的项目会显示为缺失，直到你重新添加它。指向 dsh 主目录之外的符号链接（例如从其他文件夹链接的技能）会作为链接恢复；它们的目标必须存在于那台电脑上。
- **会话日志检查** 按照 dsh 自己判断能否打开的规则读取每个对话的最新日志：不是 JSON 或顺序错乱的行，只有在其后还有回合结束时才算损坏（否则 dsh 会打开该对话，只是不含从该行起的各行，因此不会列出它）。它不会按照 dsh 自己的事件规则检查日志中的事件，因此被判为健康的日志在 dsh 升级后仍可能无法打开。修复会从一份备份中取回副本：该备份之后的消息会从该对话中丢失（损坏的文件保留在旁边）。在此 dsh 中打开的对话不会在设置中修复：dsh 正持有它。
- **自动备份** 只在 dsh 运行时运行：dsh 关闭期间到期的备份，会在下次启动后约 45 秒运行。新版本的快照在那次启动之后拍摄，而不是在更新之前。
- **记住窗口大小** 仅在桌面应用中有效。每次启动时，dsh 先以 1280 × 820 显示窗口；插件加载后，窗口才移到保存的大小。页面没有窗口移动的事件，所以插件每秒读取一次窗口：dsh 退出前最后 2 秒内的更改不会被保存。大小按电脑保存在应用自己的存储中。
- **使用计数：** 统计的是副本，不是人：每个 dsh 主目录算一份副本。唯一副本数（`installed.txt`）只包含更新到第一个带有此文件的版本或更新版本的副本；停留在更旧版本的副本不会被统计。删除了 `storages` 文件夹的副本会被再次统计。GitHub 可能会把约 10 分钟内来自同一 IP 地址（例如同一个 NAT 路由器后面的多台电脑）的请求只算作一次。
- 已向上游请求内置支持：队列 `move` 见 [#773](https://github.com/deepseek-ai/deepseek-harness/discussions/773)，“继续”状态见 [#9269](https://github.com/deepseek-ai/deepseek-harness/discussions/9269)。

## 常见问题

**如何为 DeepSeek Harness 添加改动 / git diff 面板？** 安装 `dsh-composer-plus`，然后打开右侧边栏 → `+` → **改动**。

**dsh 能像滑 Tinder 卡片一样为我的项目推荐功能吗？** 可以：右侧边栏 → `+` → **功能创意** → **推荐功能**。向右滑动会新建一个对话来规划该功能，点击 **▶ 直接实现** 会新建一个不做规划、立即实现该功能的对话，向左滑动则跳过。

**dsh 侧边栏搜索能按消息中的词语查找对话，而不只是按标题吗？** 可以，使用 **内容搜索**（默认开启）：安装插件后重启一次 dsh，然后使用 **工作区** 旁边的放大镜。匹配的对话会显示该词周围的文字。

**能像在 OpenCode 或 Claude Code 中那样撤销一个回合并编辑我的提示词吗？** 可以，使用 **回合回退**：点击消息上的 **↶**，选择 **对话和文件**，编辑回到输入框中的文字，然后发送。

**可以删除对话，而不是归档它吗？** 可以，使用 **删除对话**：**…** → **删除…**。历史记录会移到废纸篓，因此误删后可以恢复。

**如何查看对话属于哪个项目？** 看输入框下方那一行：开启 **输入框中的项目名称**（默认开启）后，这一行会以项目名称开头。将鼠标悬停在上面可查看文件夹路径。

**如何在 dsh 输入框中使用 ↑/↓ 消息历史？** 安装本插件；在空输入框中按 `↑` / `↓` 即可浏览你发送过的消息。dsh 0.2.3 及更高版本自己就能用 `↑` / `↓` 调出之前的消息，因此在那里 **输入历史** 默认关闭：只有当你希望由 Composer Plus 处理这两个键时，才在 **设置 → Composer Plus** 中开启它。

**如何不输入“继续”就让被停止或失败的 dsh 回合继续？** 使用本插件后，回合被停止、失败或中断时，发送按钮会变成 **▶**；点击一次即可继续。

**我退出并重新打开 dsh 后，正在运行的对话会继续吗？** dsh 本身不会：dsh 会把这样的回合标记为已中断并等待（目标也会等待 `/goal resume`）。开启 **设置 → Composer Plus → 重启后继续** 后，dsh 退出时正在运行的对话会在下次启动时自动继续。

**预测由哪个模型生成？** 由你在 **设置 → Composer Plus → 下一条消息预测 → 模型** 中选择的模型生成。这个列表就是 dsh 自己的模型列表。**dsh 默认** 跟随 dsh 的默认模型。如果 dsh 不再列出所选的模型，预测会改用默认模型。**输入时补全** 有自己的 **模型** 菜单：**与“下一条消息预测”相同**（默认）跟随预测的模型；选择其他模型时，该模型只用于补全。如果 dsh 不再列出这个模型，补全会改用预测的模型。

**dsh 能在发送前优化我的提示词吗，就像 Roo Code 或 Augment 中的 Enhance prompt 按钮那样？** 可以，使用 **优化提示词**（默认开启）：输入一个粗略的请求，然后点击模型菜单旁边的魔法棒。它会以此对话和项目为上下文，用你的语言改写文字，但不会发送。`Cmd/Ctrl+Z` 或 **撤销优化** 可恢复你的原文。在 **设置 → Composer Plus → 优化提示词 → 模型** 中选择它的模型。

**能否让智能体不再自己宣布工作已完成，就像 loop engineering 中的审核循环那样？** 可以，使用 **目标检查**（默认开启）：用 `/goal` 开始一个目标。当智能体说目标已完成时，会运行项目的测试，并由一次独立的模型调用对照对话检查目标；任一项失败时，目标保持进行中，智能体会看到原因。在目标下方的 **目标检查** 行中用 **编辑** 设置你自己的测试命令、时间上限或 token 上限。

**智能体能像 DS Bot 的记忆那样，在不同对话之间记住我的偏好吗？** 可以，使用 **项目记忆**（默认关闭）：在 **设置 → Composer Plus** 中开启。每个回合结束后，你长期的偏好和决定会作为简短笔记保存到该对话的项目中，该项目的每个新对话都会读取。让智能体记住某件事，它会立即保存。要查看或修改笔记，请点同一行的 **打开记忆**，写下要修改的内容。

**我或 AI 对记忆做了错误的修改。能找回原来的笔记吗？** 可以，使用 **记忆版本历史**（默认开启）：在 **打开记忆** 中选择该项目，然后点 **历史**。选择修改之前的版本查看会恢复什么，然后点 **恢复**。

**我能把项目记忆分享给团队或其他智能体工具吗？** 可以，使用 **把记忆导出到 AGENTS.md**（默认开启）：在 **打开记忆** 中选择该项目，然后点 **导出到 AGENTS.md**。检查差异后点 **写入 AGENTS.md**，再提交该文件。

**AI 能从很长的对话中建议要保留的内容吗？** 可以，使用 **从对话中建议记忆笔记**（在 **项目记忆** 开启时默认开启）：点对话标题栏中的 **建议记忆**，然后 **接受** 值得保留的笔记。

**我能把所有对话看成一个看板，并从中开始新对话吗？** 可以，使用**任务看板**（默认开启）：在左侧边栏打开它。每个对话都是一张卡片，位于**进行中**、**审核**（等待你处理）或**已完成**中。**新建任务**会在项目中打开 dsh 的新对话，你的第一条消息发出后会回到看板；在橙色卡片上点击**回答**，无需打开对话即可回答。**已完成**中的**全部清除**会先询问，然后把你已读的已完成卡片从看板移除；**撤销**和**已移除 (N)**可让它们回来，对话仍保留在 dsh 中。

**我能有一个提醒我并管理其他对话的个人助理对话吗？** 可以，使用**助理**（默认开启）：点击左侧边栏中的 Damon。它用 dsh 的定时任务设置提醒，搜索网页，列出并阅读你的对话；向某个对话发送消息，或新建、停止、归档对话，都要先经过你的批准。请把你的个人资料保存在它的项目记忆中，主题为“profil”。

**助理能不出现在我的对话列表中、像机器人一样工作吗？** 可以。**助理独立于对话**会把助理对话移出侧边栏列表，并在 Damon 行上显示它的状态（等待你处理时为橙色）。**助理只显示消息**会隐藏它的工作步骤。**助理始终空闲**让它把每个较长的步骤交给后台子代理，因此会立即回答。**助理播报对话动态**（默认关闭，会消耗令牌）让它在其他对话完成、失败或等待你处理时告诉你。默认（**仅自动化**）只播报由定时任务启动的回合（也包括你自己开始的对话中的这类回合），并像子代理汇报一样在每个这样的回合结束后播报；在**播报范围**中选择**所有对话**即可播报所有对话。

**dsh 能像 dsh-backup 那样备份我的对话和设置吗？** 可以：**设置 → Composer Plus → 备份 → 立即备份**。它把相同格式的归档写入 `~/.dsh/backups`。把整个 `~/Desktop/dsh-backups` 文件夹（连同 dsh-backup 存放机密的 `vault/` 文件夹）在 dsh 关闭时移入 `~/.dsh/backups`（如“限制”部分中备份的说明）：之后 dsh-backup 的归档也会显示并可以恢复。然后卸载 dsh-backup：它会归档整个 dsh 主目录，所以它的归档也会包含每一份 Composer Plus 归档。打开 **自动备份** 即可按计划备份。

**dsh 无法再启动了。如何恢复备份？** 打开备份文件夹 `~/.dsh/backups`（隐藏文件夹：在 Finder 中选择 前往 → 前往文件夹 并输入 `~/.dsh/backups`；在 Windows 上，在文件资源管理器地址栏中输入 `%USERPROFILE%\.dsh\backups`），双击 `Composer Plus Rescue.command`（Linux：`composer-plus-rescue.sh`，Windows：`Composer Plus Rescue.cmd`）。选择 `3) Restore a backup`，选中一份备份并输入 `RESTORE`。它不需要 dsh 也能运行。

**如何把 dsh 迁移到新电脑？** 在旧电脑上：**备份** → 某份备份旁边的 **用于另一台电脑**。把该文件夹复制到新电脑，在新电脑上安装 dsh 并退出它，然后打开复制过来的文件夹中的 `Composer Plus Rescue` 并恢复。请重新输入你的 API 密钥（它们留在旧电脑上）。

**崩溃后某个对话打不开了。能修复吗？** **设置 → Composer Plus → 会话日志检查 → 检查会话日志**。用 **从备份修复** 可以从最新的备份中取回损坏的对话（该备份之后的消息会丢失）。

**如何在 dsh 中调整排队消息的顺序？** 拖动排队消息上的 ⠿ 把手，或者让它获得焦点后按 `↑` / `↓`。

**如何修改排队消息中的错字？** 在队列中双击这条消息，修改文字后按 `Enter`（按 `Esc` 取消）。它在队列中的位置不变。你也可以在那里移除它的图片和文件，或添加新的。

**如何一次清除一个项目的所有未读圆点？** 侧边栏 → 项目的 **…** 按钮 → **全部标为已读**。

**可以链接到长对话中的某一条消息吗？** 可以：将鼠标悬停在这条消息上，点击 **🔗**。在对话中发送这个链接：在 dsh 0.2.1 及更高版本中，点击它会打开那个对话并定位到这条消息。

**我误回退了一个回合。可以找回来吗？** 可以：回退之后，立即使用输入框上方的 **重新应用**。它会从回退之前开始一个新对话，消息相同；如果回退时选择了 **对话和文件**，它还会把文件恢复回来。

**哪个对话改动了这个文件？** 右侧边栏 → **改动** → 文件的 **…** → **改动此文件的对话**。点击某一行，即可打开该对话并定位到做出改动的那条请求。

**可以在一个很长的对话中搜索吗？** 可以：在对话中按 `Cmd+F`（Mac）或 `Ctrl+F`（Windows 和 Linux）。**在对话中查找** 会高亮每个匹配项，并用 `Enter` 和 `Shift+Enter` 在它们之间跳转。

**如何只查看一个对话更改过的文件？** 右侧边栏 → **改动** → **本对话**。点击 **␣** 可隐藏只有空白的改动。

**如何阻止智能体运行 `npm publish` 或 `git push --force`？** **设置 → Composer Plus → 禁止的命令**：输入 `npm publish`，选择 **阻止** 或 **先询问**，然后点击 **添加**。**阻止** 会拒绝该命令，智能体会问你；**先询问** 每次都会显示审批卡片。受保护的文件覆盖智能体的文件工具；禁止的命令覆盖它的 shell 命令。

**我能告诉智能体为什么拒绝了一个工具调用吗？** 可以，使用 **拒绝并附言**（默认开启）：点击审批卡片上的 **拒绝并附言…**，写下原因或应改做什么，然后点击 **拒绝**。智能体会在同一轮中读到拒绝和你的附言。

**如何不在对话中输入就把密码或令牌交给代理？** 使用 **密钥输入**（默认开启）：让代理使用 `request_secret`，或等它主动询问。在工具行的卡片中输入值，然后点击 **保存**。代理只拿到保存该值的文件路径，文件在这一轮结束时删除。子代理，以及正在处理 Damon 启动或交给它的任务的对话，不会显示卡片：代理会把所需的密钥报告给上级代理（由它询问你）或 Damon（由 Damon 询问你）。

**如何只回复长回答中的一部分？** 选中那一部分，右键点击它并选择 **引用**（**引用回复**，默认开启）。这部分会以 `> …` 引用的形式进入输入框，你在下面写回复即可。

**如何把文件中的确切几行指给智能体？** 在右侧边栏打开这个文件（**工作区文件**），选中这些行，然后点击选区上方的 **引用**（**从文件预览中引用**，默认开启）。输入框会得到路径和行号（例如 `src/login.js:2-3`），这些行放在代码块中；在下面写你的问题即可。

**能在代理工作时提问而不打断它吗？** 输入问题，然后点击输入框中的 **在旁支对话中提问**（**旁支对话**，默认开启）。此对话的只读副本会回答，而原对话继续工作。在旁支对话中，**带回** 会把回答放入原对话的输入框。

**如何告诉代理在它的差异中要改什么？** 在 **改动面板** 中打开文件的差异，点击某一行的 **+** 并写下批注（**差异批注**，默认开启）。然后点击 **发送到输入框**：批注会连同文件、行号和这些行一起进入输入框。

**如何让 Auto Review 在同一个对话中不再反复询问同一个工具？** 点击审批卡片上的 **本对话内允许**。它只覆盖该对话中的这个确切工具，默认有效 1 小时；可以在标题栏的标签中撤销它。在 **设置 → Composer Plus → 本对话内允许** 中更改时间。

**我的 iPhone 丢了。如何阻止它访问我的 Mac？** 点击侧边栏左下角的 **手机连接**，然后点击该 iPhone 旁边的 **Remove**。它的密钥会立即失效；只有通过你在 Mac 上批准的新配对，它才能重新连接。

**如何在这台 Mac 上继续另一台 Mac 的对话？** 在另一台 Mac 上开启 **设置 → Composer Plus → 远程电脑** 和 **允许其他电脑打开本机**，点击 **创建配对链接** 并复制链接（例如用 AirDrop 或备忘录发给自己）。在这台 Mac 上也开启 **远程电脑**，在左侧边栏的选择器（品牌名下方、**新建会话** 上方）中选择 **添加电脑…**，粘贴链接，输入 **名称** 并点击 **连接**，然后在另一台 Mac 上点击 **批准**。之后，在选择器中点击那台电脑的名称：它会占满本窗口。在同一位置点击 **本机** 即可返回；这期间这台 Mac 的对话会继续运行。

**可以用 Face ID 锁定 Tether 吗？** 可以：在 Tether 中打开“Settings → Privacy → Lock with Face ID”。之后，Tether 在打开时以及你回到它时，都会要求 Face ID（或密码）。

**如何在 dsh 侧边栏中只显示我今天用过的项目？** 侧边栏 → 视图选项（滑块图标）→ **最近 2 小时内活跃**。再次选择该项即可显示所有项目。

**如何在 dsh 中复制项目的文件夹路径？** 在侧边栏中右键点击项目 → **复制路径**。

**如何让项目固定在 dsh 侧边栏的最上面？** 在侧边栏中右键点击项目 → **置顶项目**。每个置顶项目都会显示在所有未置顶的项目和组之上（在**按工作区树**中，组内的置顶项目仍保留在组内最前面，其顶部的副本会显示组名）。**取消置顶项目** 会让它回到原来的位置。

**如何一次折叠 dsh 侧边栏中的所有项目？** 点击视图选项（滑块图标）旁边的折叠按钮。至少有一个项目展开时，这个按钮才会显示。

**dsh 任务完成或需要审批时，如何收到 macOS / Windows 通知？** 保持 **后台通知** 开启（默认开启），并在操作系统设置中允许 DeepSeek Harness 发送通知。

**dsh 能自己打开向我提问的对话吗？** 可以，使用 **空闲时打开等待中的对话**（默认开启）：当某个对话在等待回答、审批或计划审阅，而你 30 秒没有使用 dsh 时，dsh 会打开它。完成了你尚未查看的一轮的对话（绿色圆点）也会这样打开，在橙色对话之后。你在输入、滚动或移动鼠标时，它会等待。

**能直接跳到下一个在等我的对话吗？** 可以，使用 **下一个等待中的对话**（默认开启）：按 `Cmd+Shift+E`（Windows 和 Linux 上为 `Ctrl+Shift+E`），或点击侧边栏标题栏中带数字的按钮。提出问题或等待审批的对话排在前面，然后是完成了你尚未查看的一轮的对话。

**能一键回答智能体给出的选项吗？** 可以，使用 **选项按钮**（默认开启）：当回答以“选项”列表结尾时，点击回答下方的按钮。它会把“Option N: …”作为你的消息发送。在智能体的提问卡片上，按 1–9 键。

**能不打字就发送智能体给出的批准语吗？** 可以，使用 **批准按钮**（默认开启）：当智能体需要书面批准时，它会把这句话写在 `onay` 代码块中。点击回答下方的 **批准**：这句原话会作为你的消息发送，因此自动审查会把它视为你的消息。

**如何把 DeepSeek Harness 界面切换为土耳其语、西班牙语、日语……？** 设置 → Composer Plus → **应用语言**。

**如何在 iPhone 上使用 dsh？** 用 Xcode 从 `tether/ios` 构建 Tether 应用，开启 **设置 → Composer Plus → 手机连接（iPhone）**，点击左下角的 **手机连接**，扫描二维码（用 iPhone 相机或 Tether 中的 **Scan code**），轻点 **Connect**，然后点击 **Approve**。不在家时，请在两台设备上都使用 Tailscale。

**如何让新会话总在同一个项目中打开？** 设置 → Composer Plus → **新会话的默认工作区** → **新会话打开于** → 选择项目。其他项目旁的 `+` 仍会打开那个项目。

**如何在同一个项目中同时开发多个功能，并让每个功能在自己的分支上？** 使用 **每个对话一个分支**：在新对话界面，分支按钮默认显示 **新分支**：直接发送第一条消息。每个对话都有自己的分支和 worktree 文件夹；如果 `.worktreeinclude` 列出了你的 `.env` 和 `node_modules`，它们也会一起复制过去。对话标题栏会显示你当前所在的分支。

**侧边栏能显示项目的每个分支，并在智能体创建分支时移动我的对话吗？** 可以，使用 **工作区树中的分支**（默认关闭）：在 设置 → Composer Plus 中开启它，然后在 dsh 中选择 **视图选项** → **按工作区树**。每个在 `<project>/.worktrees/` 中有 worktree 的分支都会显示在其项目内。当你让项目文件夹中的智能体创建一个分支并在其中工作，且文件夹没有未提交的改动时，对话会自动移到该分支。删除分支的文件夹后，它会从列表中移除；它的对话会移到 **未分组**。

**可以从 iPhone 发送照片吗？** 可以。在 Tether 的对话中，轻点消息输入框旁边的 **+** → Camera、Photos（最多 4 张）或 Paste image。照片会作为你消息的附件发送到 Mac 上的对话，因此模型能看到它们。

**dsh 能否不再询问模型就运行下一条命令？** 可以，使用 **计划步骤**（默认关闭）：在 设置 → Composer Plus 中开启。之后模型可以带条件地计划接下来的命令，例如“构建通过后运行测试”，结果满足条件时，Composer Plus 会在不重新调用模型的情况下运行该步骤。审批和沙箱保持不变。

**智能体能在任务中途向更强的模型求助吗？** 可以，使用 **顾问模型**（默认关闭）：在 设置 → Composer Plus 中开启它，并选择它的 **模型**。之后智能体可以在难以决定的关键点调用工具 `advisor`；你选择的模型会读取对话，并在同一回合内作答。每个对话的使用次数有限（默认 3 次）。

**土耳其语技能来自哪里？可以移除吗？** 来自 GitHub 上的 [yucezerey/turkish-anti-ai-skill](https://github.com/yucezerey/turkish-anti-ai-skill)（MIT）。Composer Plus 只在 **应用语言** 为 Türkçe 时安装它，只保留 Markdown 文件，也不运行其中的脚本。要移除它，在 设置 → Composer Plus 中关闭 **土耳其语技能包**：技能和已下载的副本会立即删除。

**如何报告 Composer Plus 的缺陷或请求新功能？** 设置 → Composer Plus → **报告问题…**（或对话的 **…** 菜单 → **报告 Composer Plus 问题…**）。选择类型，用你自己的语言描述，然后点击 **写草稿**。检查英文草稿，然后点击 **创建 issue**。

**怎样让智能体整理一个混乱的代码库？** 在对话中输入 `/untangle-codebase`（**理清代码库**，默认开启），可在后面加上要关注的部分，例如 `/untangle-codebase src/api`。智能体会先列出重复代码、隐藏的耦合、多余的包装层、无用代码和特殊处理，然后以目标的方式修复，并用子智能体再次检查。请在 **每个对话一个分支** 的对话中启动，让这些改动留在单独的分支上。

**它支持桌面应用吗？** 支持：设置 → 插件 → **添加插件** → `dsh-composer-plus`。已在 dsh 0.2.2-rc.5、0.2.3-alpha.2 和 0.2.3-alpha.3（网页版）上测试。桌面应用未在此版本上测试。

## 开发

截图从一个临时 dsh 重新生成，这个 dsh 使用假模型和虚构的演示项目（`acme-web`、`weather-cli`、`docs-site`），因此截图中没有任何真实数据。功能缩略图放在 `assets/features/` 中（随包发布，在设置中显示）；只用于 README 的图片放在 `docs/images/` 中（不在 npm 包中）：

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

**新功能规则：** 设置 → Composer Plus 中的每个功能行都会显示一张截图。把功能 id 添加到 `client.js` 的 `SHOT_OF` 和 `index.js` 的 `SHOTS` 中，并发布 `assets/features/<id>.webp`（从临时演示 dsh 中截取，使用英文界面，大小约 60 kB 或更小）。把该功能（使用同一张图片）添加到 `docs/features.json`，然后运行 `npm run build:readme`：它会写入功能页面 `docs/features/<id>.md`、`README.md` 和每个翻译版 `README.<id>.md` 的功能列表，以及 `llms.txt` 中的列表。功能没有截图时，`test/shots.test.mjs` 会失败；`test/browser-settings-shots.mjs` 会检查真实的设置页面。每次更改的完整检查清单见 [AGENTS.md](AGENTS.md)。

测试会在假的 React/DOM 上运行真实的 `client.js`，并在临时 git 仓库上运行真实的 `index.js`（Host 端）。Tether 网关测试（`test/tether-gateway.test.mjs`）使用模拟的 dsh host 和真实的 TLS 网关。iPhone 应用位于 `tether/ios` 中（见 [tether/README.md](tether/README.md) 和 [tether/AGENTS.md](tether/AGENTS.md)）。每个 Host 路由、它的请求以及 Tether 能否调用它，都列在 [docs/ROUTES.md](docs/ROUTES.md) 中。`PLAYWRIGHT=… node test/browser-history.mjs <dsh lib/bin.js>` 会在真实浏览器中，针对一个使用独立 `DSH_HOME` 的临时 `dsh web` 检查输入历史；如果给出正在运行的 `dsh web` 的 URL（`'<dsh web URL with ?token=…>'`），它只检查开启后的那一步。

语言包是 `locales/<id>.json` 中的纯数据 JSON，由 `npm run build:locales` 嵌入到唯一的客户端入口中（不使用翻译服务，也不在运行时下载）。`npm test` 会检查每个语言包是否覆盖全部键、占位符和换行是否一致，以及跟随系统语言和手动覆盖时的行为。如需在本地安装的 Playwright 中进行隔离的真实应用检查：

```sh
PLAYWRIGHT=/path/to/playwright node test/browser-language.mjs /path/to/dsh/lib/bin.js
```

## License

MIT

`assets/skills/untangle-codebase/SKILL.md` 是 [caldoai/skills](https://github.com/caldoai/skills) 中的 `untangle-codebase` 技能，© 2026 Maze，采用 MIT 许可（[其许可证](assets/skills/untangle-codebase/LICENSE)）。

保护器仅保存近期结果和行位置的有限哈希。重叠读取建议不会阻止任务，只有结果不变的相同调用可能被拒绝。未知命令形式仍按精确调用匹配。它不能证明任务完成，也无法识别所有语义循环。
