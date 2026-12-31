# dsh-composer-plus — 适用于 DeepSeek Harness 的 Composer Plus

<div align="center">

[![npm](https://img.shields.io/npm/v/dsh-composer-plus)](https://www.npmjs.com/package/dsh-composer-plus)
[![test](https://github.com/furkancak1r/dsh-composer-plus/actions/workflows/test.yml/badge.svg)](https://github.com/furkancak1r/dsh-composer-plus/actions/workflows/test.yml)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

[English](README.md) · **中文** · [Türkçe](README.tr.md) · [Español](README.es.md) · [Português (Brasil)](README.pt-BR.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Bahasa Indonesia](README.id.md) · [Tiếng Việt](README.vi.md) · [हिन्दी](README.hi.md)

本文是译文，内容以英文版 [README.md](README.md) 为准。

为 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（dsh）桌面版和网页版界面带来 Codex 风格的实用功能：改动面板、滑动卡片式的功能创意、能搜索消息文字的侧边栏搜索、可同时恢复文件的回合回退、把对话删除到废纸篓、输入框下方的项目名称、侧边栏中的项目状态、输入历史、计划模式快捷键、一键继续、重启后继续运行中的对话、队列拖拽排序、会话深层链接、以 Markdown 格式导出对话、按对话授予的 Auto Review 许可、后台通知、Damon 助理对话、对话任务看板、项目记忆、通过 Tether 应用在 iPhone 上访问，以及自动更新。

**一句话概括：** 这是一个 DeepSeek Harness 插件（npm 包 `dsh-composer-plus`，在 设置 → 插件 中显示为 **Composer Plus**）。它添加了 git 改动面板、Tinder 式的功能创意卡片、也能查找消息中词语的侧边栏搜索、↶ 回合回退（仅对话，或对话和文件）、删除对话、输入框下方的项目名称、↑/↓ 输入历史、Shift+Tab `/plan` 切换、一键 ▶ 继续、重启后继续、拖拽调整队列顺序、复制会话链接、导出为 Markdown、Auto Review “本对话内允许”、后台通知、Damon 助理对话、对话任务看板、项目记忆、iPhone 访问（手机连接，Tether 应用）、11 种额外界面语言和自动更新。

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

这是非官方的社区插件。检查更新会访问网络（GitHub releases 和 npm registry）；关闭 **自动更新** 后，启动时就不再发出这些请求。 **土耳其语技能包**（默认开启）仅在 **应用语言** 为 Türkçe 时从 GitHub 下载 turkish-anti-ai-skill，并每天检查一次新版本；在 **设置 → Composer Plus** 中关闭它即可停止这些请求。只有在你点击 **推荐功能** 时，**功能创意** 才会调用对话自己的模型。**下一条消息预测**（默认开启）每完成一个回合都会调用一次在设置中选择的模型（除非你另选，否则为 dsh 的默认模型），不需要点击；在 **设置 → Composer Plus** 中关闭它，即可停止这些调用。**输入时补全**（默认关闭）在你开启后，会在你每次输入停顿时调用为它选择的模型（默认使用预测的模型）。只有在你点击魔法棒时，**优化提示词** 才会调用模型。**任务看板** 会为你在看板上开始的每个任务调用一次新对话的模型，用来生成标签。使用 **AI 摘要** 设置时（默认是 **快速（不用 AI）**），当你在看板或 Tether 中查看正在运行的任务的进度时，它还会调用该对话的模型，写一段简短的进度说明。**目标检查**（默认开启）在智能体每次于自动轮次中把 `/goal` 标记为完成时调用一次模型。以下功能默认开启，不需要点击就会调用模型：**助理播报对话动态**（每组动态占用助理对话的一个回合）、**自动记忆建议**（每个完成的回合之后最多调用一次）、**自动检查队列**（每批最多启动 Damon 队列中的 8 个任务）、**目标继续**（dsh 会开始仍在进行的 `/goal` 的下一轮）和 **重启后继续**（继续因 dsh 退出而中断的对话）。**AIProxy 中断后继续**（默认开启）也会继续因 AIProxy 中断而停止的对话，每个对话每小时最多两次。当应用语言不是英文时，**助理状态面板**（默认开启）会调用 dsh 的默认模型，翻译子代理任务的新结果行。**计划步骤**（默认开启）会让对话的请求增加约 500 个 token。你可以在 **设置 → Composer Plus** 中分别关闭它们。**手机连接**（默认关闭）只有在你开启后，才会接受来自本地网络或 tailnet 的 iPhone 连接。

## 安装

**桌面应用：** 设置 → 插件 → **添加插件** → 输入 `dsh-composer-plus` → **立即启用**。
也可以粘贴 `https://github.com/furkancak1r/dsh-composer-plus` 来代替 npm 包名。

**网页版 / CLI profile：**

```sh
dsh plugin --profile web add dsh-composer-plus
```

然后重启 dsh。（CLI 无法安装到桌面版 profile 中；桌面版 profile 由应用自己管理。）

> dsh 使用的 pnpm 会跳过发布不到 24 小时的版本。刚发布新版本时，请加上版本号：`dsh-composer-plus@1.59.0`。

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
- <a id="feature-uimotion"></a>[界面动画](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-uimotion)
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
- <a id="feature-mergedworktreecleanup"></a>[清理已合并的工作树](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-mergedworktreecleanup)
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
- <a id="feature-watchers"></a>[监控规则](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-watchers)
- <a id="feature-durablejobs"></a>[持久任务](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-durablejobs)
- <a id="feature-loginrunner"></a>[登录时启动 dsh](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-loginrunner)
- <a id="feature-virtualmemory"></a>[Damon 虚拟记忆](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-virtualmemory)
- <a id="feature-assistant"></a>[助理](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-assistant)
- <a id="feature-assistantapart"></a>[助理独立于对话](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-assistantapart)
- <a id="feature-assistantchatview"></a>[助理只显示消息](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-assistantchatview)
- <a id="feature-assistantcallouts"></a>[助理提示框](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-assistantcallouts)
- <a id="feature-assistantfree"></a>[助理始终空闲](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-assistantfree)
- <a id="feature-assistantnotify"></a>[助理播报对话动态](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-assistantnotify)
- <a id="feature-assistanttodos"></a>[助理状态面板](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-assistanttodos)
- <a id="feature-assistantautoqueue"></a>[自动检查队列](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-assistantautoqueue)
- <a id="feature-assistantreplycards"></a>[助理回复卡片](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-assistantreplycards)
- <a id="feature-projectmemory"></a>[项目记忆](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-projectmemory)
- <a id="feature-memoryhistory"></a>[记忆版本历史](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-memoryhistory)
- <a id="feature-memoryexport"></a>[把记忆导出到 AGENTS.md](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-memoryexport)
- <a id="feature-memorysource"></a>[记忆笔记来源链接](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-memorysource)
- <a id="feature-memorycopy"></a>[把记忆复制到其他项目](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-memorycopy)
- <a id="feature-memorystale"></a>[查找过时的记忆笔记](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-memorystale)
- <a id="feature-memoryperchat"></a>[此对话不使用记忆](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-memoryperchat)
- <a id="feature-memorysuggest"></a>[自动记忆建议](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-memorysuggest)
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
- <a id="feature-agentprofiles"></a>[智能体配置](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-agentprofiles)
- <a id="feature-auditlog"></a>[操作审计日志](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-auditlog)
- <a id="feature-diagnostics"></a>[诊断](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-diagnostics)
- <a id="feature-turnduration"></a>[回复用时](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-turnduration)
- <a id="feature-instructioncheck"></a>[指令文件检查](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-instructioncheck)
- <a id="feature-lostrulewarning"></a>[规则丢失警告](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-lostrulewarning)
- <a id="feature-reviewlock"></a>[审查锁](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-reviewlock)
- <a id="feature-testgate"></a>[测试门禁](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md#feature-testgate)

<!-- END GENERATED FEATURES -->

按钮、工具提示、提示信息和通知都会使用所选的 dsh 语言（见下文的“应用语言”）。

## 设置

每项功能都可以单独开启或关闭：dsh **设置 → Composer Plus**。每一行都有一张小截图：将鼠标悬停在上面可查看放大的预览，点击可按原尺寸打开（按 `Esc` 关闭）。顶部的 **搜索功能** 框会按名称或描述筛选页面（支持任何语言，不区分大小写和重音符号）；按 `Esc` 可清空。旁边的 **全部**、**已开启**、**已关闭** 分别显示所有功能、仅已开启的功能或仅已关闭的功能（关闭 **开/关筛选** 可隐藏这些按钮）。其后的 **类别** 菜单只显示 dsh 某一部分的功能，例如 **输入框和队列**（关闭 **类别筛选** 可隐藏它）。每一行都有一个开关和一段简短说明；更改会立即生效，不需要重启，并会保存在该设备上。行名后面的小 **?** 会在与 dsh 界面语言相同的[功能页面](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/zh.md)中打开该功能所在的行。除以下 15 项功能外，所有功能默认开启：**手机连接（iPhone）**、**远程电脑**、**输入时补全**、**工作区树中的分支**、**自动备份**、**顾问模型**、**Codex 深色主题**、**长文本粘贴为文件**、**登录时启动 dsh**、**清理已合并的工作树**、**智能体配置**、**操作审计日志**、**指令文件检查**、**审查锁** 和 **测试门禁**。已关闭的开关会保持关闭。对于工作由 Host 运行的功能，dsh 的 Host 保存其开关，因此该开关对每个窗口都有效，并在重启后保留。**下一条消息预测**、**输入时补全**、**优化提示词** 和 **目标检查** 的 **模型** 选择也由 Host 保存（**输入时补全** 默认 **与“下一条消息预测”相同**，**优化提示词** 和 **目标检查** 默认 **与对话的模型相同**）；**本对话内允许** 的 **时限**（默认 1 小时）也由 Host 保存。**内容搜索** 只有在重启 dsh 后才会改变（dsh 在启动时读取它）；在此之前，它所在的行会显示 **重启 dsh 后此更改生效。**

<p align="center"><img src="docs/images/settings.webp" width="720" alt="设置 → Composer Plus：功能搜索、语言选择器、更新行和每项功能的开关，悬停时显示截图预览"></p>

### 应用语言

打开 **设置 → Composer Plus → 应用语言**，然后选择 **系统语言** 或 13 种语言之一：

English · 中文 · Türkçe · Español · Português (Brasil) · Français · Deutsch · Русский · 日本語 · 한국어 · Bahasa Indonesia · Tiếng Việt · हिन्दी

<p align="center"><img src="docs/images/language-tr.webp" width="720" alt="已切换为 Türkçe 的 DeepSeek Harness 界面"></p>

整个应用会立即切换语言。这个选择保存在 dsh 自己的 `locale.preference` 中（与 通用设置 → 语言 是同一个设置），因此重启后依然有效。**系统语言** 会清除这个选择：桌面应用跟随操作系统语言，网页版跟随浏览器语言，不支持的语言会回退为英语。安装插件绝不会覆盖你已经选择的语言。

每个语言包有 6,845 条文本：dsh `0.2.2-rc.5`、`0.2.3-alpha.2` 和 `0.2.3-alpha.3` 的全部界面文本（对话、侧边栏、设置、审批、自动化任务、文件预览、插件管理器、插件市场）、插件自己的控件，以及常用的 [dsh-rewind](https://github.com/SiriLee/dsh-rewind) 插件。以下内容不会翻译：你的消息、模型输出、代码、斜杠命令名称（`/plan`、`/compact`）、由提供商定义的标签（例如推理强度 `High`）、其他插件的文本，以及桌面应用的原生菜单和更新对话框（dsh 只提供这些内容的英文和中文版本）。较新版本的 dsh 新增的字符串，在语言包更新之前会以英文显示。如果其他插件已经提供了某种语言，该语言仍由那个插件提供。 从 dsh 0.2.2 起，dsh 自带 日本語、Español、Français、Deutsch 和 Русский：这些语言使用 dsh 自己的文本，语言包只补充插件自己的文本（Português (Brasil) 仍是 dsh 的 Português 之外的单独语言）。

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

已在 dsh `0.2.2-rc.5`、`0.2.3-alpha.2`、`0.2.3-alpha.3`、`0.3.0-rc.2`、`0.3.0-rc.5` 和 `0.4.0-alpha.1`（网页版）上测试。桌面应用未在此版本上测试。每次推送时，CI 都会运行测试。在 `0.3.0-rc.5` 和 `0.4.0-alpha.1` 上（2026-12-24），107 项浏览器检查有 103 项通过。其余 4 项在 `0.3.0-rc.4` 上也失败。

## 隐私与安全

- **继续：** 经过身份验证的本地接口只会恢复最后一个被中断的回合，会拒绝过期或重复的请求，并保留现有的审批钩子。它不会发送新的用户消息。
- **重启后继续：** 默认开启。可在 **设置 → Composer Plus** 中关闭。Host 端只在 `$DSH_HOME/storages/dsh-composer-plus/resume.json`（仅所有者可访问）中保存对话 ID 和开始时间，该文件不会离开你的电脑。只有当 dsh 自己的日志表明是 dsh（而不是你）停止了最后一个回合时，它才会继续该对话。审批和 Auto Review 照常适用于继续的回合。该回合会调用此对话的模型。

- **改动面板：** git 在你的电脑上、在对话自己的文件夹中以只读方式运行，并通过 dsh 经过身份验证的 `/api` 通道调用。它从不提交、暂存或拉取，只显示 git 自己列出的路径。树最多列出 1000 个本地和远程分支，每个分支最多显示最新的 300 个提交：只沿第一父提交，合并提交代表它带入的提交。它从不切换（checkout）分支。**本对话** 会读取对话自己的日志，找出它的文件工具写入的文件，并在一个会立即删除的临时文件夹中，把它们与该对话的回合回退快照进行比较；它不会向你的仓库或快照存储写入任何内容。
- **功能创意：** 在你点击 **推荐功能** 之前，什么都不会运行。点击后，Host 端只读取对话自己的文件夹（浏览器从不发送路径）：顶层条目的名称，README、AGENTS.md 和清单文件（`package.json`、`pyproject.toml`、`Cargo.toml`、`go.mod` 等）的前 6 kB，README 其余部分的大纲（标题、表格行、列表项，最多 6 kB），以及最近提交的标题（`git log --format=%s`，最多 6 kB），总计最多 28 kB。它会跳过 `.env*`、密钥文件和 `node_modules` 等文件夹，并且只读取位于该文件夹内的普通文件：指向文件夹外部的符号链接、FIFO 或设备文件都会被跳过。这份概要会通过 dsh 自己的提供商设置，以一次请求的形式发送给对话所用的模型；它不会被添加到任何对话中。项目中的任何内容都不会被写入。向右滑动的创意会以计划模式新建对话，因此审批和计划审阅照常适用。**直接实现** 不使用计划模式启动对话：模型可以立即修改文件，对话平常的审批和 Auto Review 照常适用。留到以后的创意（标题、概要、理由、工作量）会与项目的文件夹路径一起，保存在 dsh home 下的 `storages/dsh-composer-plus/later.json` 中（仅所有者可访问的文件）；不会向项目写入任何内容。推荐过的创意的历史（标题、概要、理由、工作量、日期、是否已启动）也以同样方式保存在 `storages/dsh-composer-plus/idea-history.json` 中，每个项目最多 200 条（最早的先被移除）；该项目下次 **推荐功能** 或 **获取建议** 时，这些标题会发送给模型。**获取建议** 页面以同样方式发送同一份概要，并且只在你点击 **获取建议** 时发送。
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
- **目标检查：** 只有当智能体在自动轮次中把 `/goal` 标记为完成时（或者你点击 **立即运行** 时）才会运行。Host 端在对话的文件夹中、按对话的沙箱模式运行测试命令（与 dsh 自己的 `bash` 工具相同：同样的文件访问策略；沙箱无法启动时，测试不会运行，检查判为失败）。为了找到命令，它只读取 `package.json`、`Makefile`、`Cargo.toml`、`go.mod`、`pyproject.toml` 和 `pytest.ini`，并且只读取文件夹内的普通文件（不跟随指向文件夹外部的符号链接，不读取 FIFO）。然后，它以一次不带工具的请求，把以下内容发送给在 **目标检查** 下选择的模型（默认为对话自己的模型）：目标；从目标开始以来的对话（你的消息、智能体的回复、截断到 1,000 个字符的工具调用以及每个工具结果的最后 2,000 个字符；不含推理内容和已回退的步骤；最多约 60,000 个字符，最新的部分）；`git status --short`；目标开始以来的改动（改动的文件名及其行数，以及测试文件中新增的跳过测试的行）；以及测试输出的末尾。工具输出可能包含智能体读取过的内容，因此这次请求可能包含你文件的一部分，与对话本身相同。对话和项目中都不会写入任何内容。你的测试命令、上限、上次结果（含其输出的末尾）、最近两次被拒绝的完成中未完成的部分和模型选择保存在 `$DSH_HOME/storages/dsh-composer-plus/goal-check.json` 中（仅所有者可访问的文件，最新的 500 个对话）。
- **在新对话中继续：** 在你点击之前，什么都不会运行。点击后，Host 端会把对话（与目标检查读取的方式相同：不含推理内容和已回退的步骤）发送给对话自己的模型，并显示交接说明；只有 **开始新对话** 才会创建新对话。项目中不会写入任何内容。
- **上下文明细：** 只在 Host 上读取对话日志；不调用模型，不读取项目文件。
- **任务看板：** 看板显示 dsh 自己的对话，数据来自 dsh 在此窗口中自己的列表；它不会添加自己的对话数据。**新建任务** 会打开 dsh 自己的新对话，你在 dsh 的输入框中写第一条消息，因此审批、沙箱和对话的模型照常适用。Host 端把该对话的第一条消息保存为卡片的提示，并以另一次不带工具的请求，把它（只有前 4,000 个字符，没有其他内容）发送给该对话的模型，以获得最多 3 个标签。每个任务的提示、标签和开始时间保存在 `$DSH_HOME/storages/dsh-composer-plus/board-chats.json` 中（仅所有者可访问的文件，保留最新的 2,000 个），还保存你用 **×** 或 **全部清除** 从看板移除的对话的 ID（保留最新的 5,000 个）；开关保存在旁边的 `board-switch.json` 中。不会向任何项目文件夹写入内容。**回答** 会把你的回答发送给 dsh 自己的待处理请求，与对话中自己的卡片做法相同。早期版本的旧任务列表（`board.json`）原样留在磁盘上，不会被读取。**悬停显示进度** 在这台 Mac 上读取对话的日志。使用 **快速（不用 AI）**（默认）时，不发送任何内容。使用 **AI 摘要** 时，在正在运行的卡片的进度框显示期间（或在 Tether 的看板打开期间，最多 8 张正在运行的卡片），Host 端会把该对话最新的部分（最多约 6,000 个字符：你的消息、智能体的文字回复、它的工具调用及其结果的末尾；不含推理和已回退的消息）以一次不带工具的请求发送给该对话的模型。只有在对话有了新进展后才会再次发送，每个对话最多每 20 秒一次。说明只保存在内存中；设置保存在 `$DSH_HOME/storages/dsh-composer-plus/board-progress.json` 中（仅所有者可访问的文件）。
- **助理：** 助理对话是 `~/Assistant` 中的一个普通 dsh 对话；它的模型请求和其他对话一样发送到 dsh 的默认模型。它的工具会读取你在这台 Mac 上其他对话的日志（标题、项目、状态，以及用 chat_read 读取的最新消息），并且只在模型调用工具时把这些内容交给该模型。发送消息、新建、停止和归档对话都要等你批准。有两个例外：**自动检查队列**（默认开启）会为队列中的任务新建对话，不显示 Composer Plus 的批准卡片；dsh 自己的审批仍然有效，看起来像线上部署的任务不会以这种方式启动。当助理对话使用 dsh 的“自动审查”访问模式时，由自动审查代替这张卡片作出决定。队列保存在 `assistant-auto-queue.json`（仅所有者可读写）。对话 ID 保存在 `$DSH_HOME/storages/dsh-composer-plus/assistant.json`，开关保存在同目录的 `assistant-switch.json`（仅所有者可读写）。提醒和自动化使用 dsh 自己的定时任务。除了该对话发出的模型请求和网页搜索，没有任何内容离开这台 Mac。“助理作为机器人”的开关状态保存在 `assistant-free.json` 和 `assistant-notify.json`（仅所有者可读写）。**助理播报对话动态**会把关于其他对话的一句简短说明（标题、项目，以及最多 300 个字符的最后回复或错误）放进助理对话，因此这些文字也会发送给助理的模型；等待中的动态只保存在内存中。
- **Damon 虚拟记忆：** 默认开启。它需要 Python 3 和 `corvidkv` 包，缺少它们时什么也不做。Host 部分把助理对话的副本保存在本地存档 `$DSH_HOME/storages/dsh-composer-plus/corvid/` 中：你的消息和回复（每条最多 1,200 个字符）以及工具结果（每条最多 600 个字符），因此存档与该对话同样私密。首次运行读取最新的 6,000 个事件，之后每分钟添加一次新事件。复制之后才回退的消息不会发送给模型，下一次运行（每分钟一次）会把它从存档中删除。在助理对话的一个回合中，最多 3 段较早的内容（合计最多 3,000 个字符）会作为隐藏备注发送给该对话的模型。开关保存在存档旁边的 `corvid-switch.json`。关闭后，复制和备注立即停止，存档仍留在磁盘上。
- **监控规则和持久任务：** 默认开启，但在你添加规则之前什么也不做。对于 GitHub 来源（工作流运行、issue、pull request 评论），Host 部分用你自己的 GitHub CLI 和 `gh` 登录，对项目的 `origin` 仓库发出只读请求（`gh api --method GET`）。本地来源是本地 `main` 分支、项目的 `npm-audit.json`，以及对话中已完成的 `npm test` 运行；规则从不启动测试。要求制定计划的规则会新建对话，因此会调用该对话的模型。规则保存在 `$DSH_HOME/storages/dsh-composer-plus/watchers.json`，任务保存在同目录的 `jobs/`（仅所有者可读写）。
- **诊断：** 默认开启。面板只显示元数据：Composer Plus 自己的哪些设置文件存在、它们的大小和权限、开关状态和数量。它不显示文件内容、对话文字、密钥或绝对路径，也不通过网络发送任何内容。只有在你点击 **导出 JSON** 时，才会把同一份报告保存为文件。开关保存在 `$DSH_HOME/storages/dsh-composer-plus/diagnostics.json`。
- **受保护的文件：** 列表和开关保存在 `$DSH_HOME/storages/dsh-composer-plus/protected-files.json` 中（仅所有者可访问的文件）。检查只读取每次文件工具调用的路径（及其真实路径），从不读取文件本身。
- **禁止的命令：** 规则和开关保存在 `$DSH_HOME/storages/dsh-composer-plus/blocked-commands.json` 中（仅所有者可访问的文件）。检查只读取每次 `bash` 和 `pwsh` 调用的命令文本；它不运行任何内容，也不发送任何内容。
- **密钥输入：** 值只会在回答请求中从卡片（或经由不记录请求内容的网关从 Tether）发送到 Host。Host 将它写入 `$DSH_HOME/storages/dsh-composer-plus/secrets/<随机名称>`（文件夹 0700，文件 0600）；不会写入项目、对话记录或工具结果。Host 会在内存中保留该值，以便在该对话之后的工具结果中把它替换为 `[secret]`。文件和这份副本会在该对话这一轮结束时以及 dsh 启动时删除。开关在同一位置的 `secrets.json` 中。代理用该文件运行的命令可以把值发送到该命令发送的地方：这正是它的用途。
- **项目记忆：** 默认开启，因为助理把笔记保存在这里。可在 **设置 → Composer Plus** 中关闭。关闭后会一直保持关闭。**自动记忆建议** 可在回合结束后保存笔记。笔记是 `$DSH_HOME/storages/dsh-composer-plus/memory/` 下的 Markdown 文件（仅所有者可读写）：每个项目文件夹对应 `projects/<id>/`（`<id>` 是文件夹真实路径的哈希；`project.json` 记录文件夹路径），另有 `global/`、`journal.jsonl`（每次改动及改动前后的那一行）和 `reviewed.json`（每个对话的旧版审阅游标，现已不再使用）。项目文件夹中不会写入任何内容。看起来像密钥、令牌、密码或证件号码的笔记会被拒绝。项目的笔记会进入该文件夹中每个新对话的系统提示词，因此该对话的每次请求都会把它们发给模型。开关保存在同一位置的 `memory.json` 中。在你点 **预览修改** 之前，**打开记忆** 不会发送任何内容；点了之后，它会把显示的笔记和你的文字作为一次不带工具的请求发给 dsh 的默认模型。修改只在点 **应用** 时写入，日志中记为 `editor`。Tether 通过同一路由读取和修改笔记。**记忆版本历史**（默认开启）会在每次保存前，把记忆文件的副本保存在旁边的 `memory/history/` 中（仅所有者可读写，每份记忆保留最新 50 个）；它不会向任何模型发送内容。**把记忆导出到 AGENTS.md** 不会向任何模型发送内容，只有在你点 **写入 AGENTS.md** 时才写入：它只读写该记忆所属项目文件夹中的 `AGENTS.md`（只限其中的普通文件，绝不通过指向文件夹外的符号链接），并且只修改其中的标记区块。**查找过时的记忆笔记** 不会向任何模型发送内容，也不会写入：它用 realpath 检查项目文件夹内的路径（不读取文件内容），只把 `package.json` 作为文件夹内的普通文件读取，并在那里运行一次 `git for-each-ref`。**此对话不使用记忆** 会把你关闭记忆的每个对话保存在旁边的 `memory-chats.json` 中（仅所有者可读写，最新的 500 个）；这样的对话不会向其模型发送任何记忆。**自动记忆建议** 默认开启。它需要开启项目记忆。每轮结束后，对话自己的模型会读取你输入的新消息，并自动保存最多 10 条值得长期保留的笔记。不会弹出窗口，也不会询问。每条笔记都附有来源对话和消息的链接。新笔记先处于试行状态（在 **打开记忆** 中显示 **试行中**）：它不会进入之后对话的提示词，也不会写入 `AGENTS.md`，但智能体可以用 `memory_recall` 找到它。当你在另一个对话中或另一天再次说同样的内容时，它就成为长期笔记。面向以后的规则（例如“从现在起”）会立即成为长期笔记。当你说某条试行笔记不对时，它会被删除。可用 **打开记忆** 查看、更正或删除笔记。可在设置 → Composer Plus 中关闭此功能。只读取你在主对话中输入的新消息。一个小的 Python 检查（`memory-candidates.py`）会挑出可能包含长期信息的消息。没有 Python 3 或没有这样的消息时，不会调用模型。模型通过一次不带工具的调用读取这些消息以及项目和全局笔记。看起来包含密钥或密码的消息、分支复制的历史、撤回的消息、智能体回复以及 Damon 交办的任务都不会发送。
- **备份：** 任何数据都不会离开你的电脑。归档保存在 `~/.dsh/backups`（dsh 主目录的 `backups` 文件夹）中（仅所有者可访问的文件；归档不包含这个文件夹）。机密不在归档中：凭据文件（`.credentials.yaml`、`.env`）、密钥文件（`.pem`、`.key`、`.p12`、`.pfx`）以及 yml 文件中 token、secret、password 和 API key 设置的值都会被遮蔽；它们的真实副本保存在同一文件夹的 `composer-plus-vault/<archive>/` 中（仅所有者可访问），只在这台电脑上。**用于另一台电脑** 不会复制 vault：请在那台电脑上重新输入这些机密。你的对话日志、设置和 dsh 主目录的其余内容按原样保存在归档中：请像对待 `$DSH_HOME` 本身一样，不要公开该文件夹。备份使用 `O_NOFOLLOW | O_NONBLOCK` 读取文件；符号链接按链接保存（从不跟随），FIFO 和设备文件会被跳过。自动备份的开关和设置保存在 `$DSH_HOME/storages/dsh-composer-plus/auto-backup.json` 中，救援控制台的开关保存在 `rescue-console.json` 中；dsh 运行期间，`running/host-<pid>.json` 标明每个 dsh 进程（救援控制台读取它们，以便拒绝恢复）。
- **救援控制台：** 一个终端菜单；它不打开网络端口。恢复只写入 dsh 主目录旁边的一个新文件夹（文件使用 `O_EXCL | O_NOFOLLOW` 写入，符号链接最后写入且从不跟随），并拒绝以下归档：含有不安全名称（`..`、绝对路径）、设备文件或 FIFO、多于一个顶层文件夹，或位于链接之下的条目。

## 故障排除

- **macOS 上没有通知：** 系统设置 → 通知 → DeepSeek Harness → 允许通知。选择“提醒”可以让通知一直留在屏幕上。
- **dsh 更新后，▶、队列把手、项目状态、近期项目选项、折叠全部项目、复制路径、项目搜索框、下一条消息预测、输入时补全、本对话内允许或右键菜单不见了：** 这些功能挂接在 dsh 当前的 HTML 上，因为 dsh 还没有为它们提供插槽。如果 dsh 修改了这部分标记，它们会自动隐藏；其他功能不受影响。请提交一个 [issue](https://github.com/furkancak1r/dsh-composer-plus/issues)。
- **“更新失败”或“不是从 npm 安装的”：** 从本地文件夹链接的副本或被重命名的副本无法自行更新；请在 设置 → 插件 中重新安装 `dsh-composer-plus`。在其他情况下，消息会显示 pnpm 错误的第一行；点击 **检查更新** 可重试。
- **手机连接提示网关未运行：** “no IPv4 address on en0”表示这台 Mac 没有 Wi-Fi/以太网地址；“EADDRINUSE”表示另一个 dsh（或其他应用）正在使用端口 19390 或 19391。同一时间只能有一个 dsh 运行手机连接。
- **手机连接、重启后继续或内容搜索提示“重启 dsh”：** 插件在 dsh 运行期间被更新了（对于内容搜索，也可能是你更改了开关）；新状态会在重启后加载。
- **搜索只能找到标题：** 内容搜索已关闭；或者你开启它或安装插件后还没有重启 dsh；或者这个词只出现在工具输出中（见“[限制](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/limits/zh.md)”）。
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
- **刚发布新版本时安装失败：** 请加上版本号（`dsh-composer-plus@1.59.0`），见上文的安装说明。
- **立即备份显示“另一个备份操作正在进行”：** 另一个 dsh 窗口或救援控制台中正在运行一个操作（它们共用备份文件夹中的锁文件 `.composer-plus.lock`）。请等待它完成。如果没有操作在运行，下次点击时会接管已关闭进程留下的锁。
- **救援控制台显示“dsh is running”：** 请先退出 dsh。如果 dsh 确实已关闭，消息中提到的文件是崩溃后留下的：删除它，然后重试。
- **恢复后 dsh 无法启动或缺少插件：** 需要重新安装 profile 的插件包。恢复后，救援控制台会提供这一步；你也可以在它列出的 `$DSH_HOME/profiles/` 下的每个文件夹中运行 `pnpm install`。不在 vault 中的机密（另一台电脑）必须重新输入：控制台会列出它们。

- **目标继续**只在目标轮次结束、目标仍处于活动状态且没有回合运行时重新触发该目标；没有新事件的回合尝试几次后会停止。默认开启，由 Host 保存在 goal-continue.json 中。

## 限制

各功能的已知限制在单独的页面上：[限制](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/limits/zh.md)。

## 常见问题

### 为什么合并后工作树还在？

**清理已合并的工作树** — 默认关闭。仅当工作树和本地分支由 Composer Plus 在开启后创建、分支有新提交且其最新提交随后进入已检出的 main 历史时，才自动移除干净的工作树和该分支。保留本地恢复副本。压缩合并可能不会将分支最新提交纳入 main 历史。仍在使用、有本地文件或归属不明也会阻止清理。不更改远程分支或 shell 权限，不调用模型。

### 为什么重启后任务被阻止？

若无法确认操作是否生效，dsh 会阻止重复执行。请先检查运行历史及目标聊天或任务。创建任务需要启用 PDOS 且只有一个项目根目录匹配。开启持久任务不会授权新提示。

### 为什么开启登录启动后 dsh 没有立即打开？

更改在下次登录时生效，不会立即启动另一个实例。

### 监控规则为什么跳过了操作？

检查静默时段、工作时段和剩余次数。工作区、来源、去重键和事件均相同时只计一次，即使操作失败也不重试。创建任务需开启 PDOS，且仅有一个项目的根目录匹配。规划时会新建聊天，只有 `/plan` 成功后才请求只读分析和方案。

**为什么 Damon 面板里找不到以前的条目？** 选择“所有项目”即可查看未关联项目的旧条目并处理全局审批。看板与 Damon 共享所选项目。如果所选项目被移除，看板会保持空白，无法新建任务，直到你选择其他项目或明确选择“所有项目”。“今日”跟随看板选择的项目。选择“所有项目”可查看归属不明确的任务。

### 为什么 PDOS 阻止重试？

发送结果不明时，请先查看关联对话。提示可能已送达。重试要求最近一次执行有失败的检查且代理未在运行。自主级别达到 3 或以上时，PDOS 会立即检查就绪任务，自动跳过受阻项，最多可在两个独立项目目录中并行启动任务。同一目录或嵌套目录中的任务需串行执行。

### 为什么任务仍在排队？

在桌面端保持“自动检查队列”开启（默认开启），按项目筛选并清空输入框。在分配给你的符合条件的卡片上选择“交给助理”，在两分钟授权有效期内原样发送草稿。这会直接启动项目对话，无需 Damon 再回复或另行批准启动。手动输入的命令和模型工具权限不变。新对话保留只读限制，审批模式为 ask。授权过期或请求失败时，请先检查任务再重试。Tether 仍通过普通对话发送草稿。

开启期间，Damon 的新合格事项无需提醒会自动加入队列；每批最多启动 8 个精确任务（项目事项用带 branch:true 的 chat_new，未分配事项用 subagent），仅对队列授权的精确调用跳过 Composer Plus 自己的询问卡；看起来像线上部署的事项不会自动启动，仍需要明确批准。项目任务请发送 `Queue: [workspaceId] title`，填入工作区 ID 和完整标题。未分配项目的任务用 `Queue: title`。不同项目有同名任务时请指定工作区。无法唯一匹配的任务会被跳过。每项符合条件的任务最多尝试启动一次，仍需通过 dsh 的原有审批。尝试启动不代表完成。停止检查会清空待处理队列，无法撤销已启动的工作。

**如何为 DeepSeek Harness 添加改动 / git diff 面板？** 安装 `dsh-composer-plus`，然后打开右侧边栏 → `+` → **改动**。

**dsh 能像滑 Tinder 卡片一样为我的项目推荐功能吗？** 可以：右侧边栏 → `+` → **功能创意** → **推荐功能**。向右滑动会新建一个对话来规划该功能，点击 **▶ 直接实现** 会新建一个不做规划、立即实现该功能的对话，向左滑动则跳过。

**dsh 侧边栏搜索能按消息中的词语查找对话，而不只是按标题吗？** 可以，使用 **内容搜索**（默认开启）：安装插件后重启一次 dsh，然后使用 **工作区** 旁边的放大镜。匹配的对话会显示该词周围的文字。

**能像在 OpenCode 或 Claude Code 中那样撤销一个回合并编辑我的提示词吗？** 可以，使用 **回合回退**：点击消息上的 **↶**，选择 **对话和文件**，编辑回到输入框中的文字，然后发送。

**可以删除对话，而不是归档它吗？** 可以，使用 **删除对话**：**…** → **删除…**。历史记录会移到废纸篓，因此误删后可以恢复。

**如何查看对话属于哪个项目？** 看输入框下方那一行：开启 **输入框中的项目名称**（默认开启）后，这一行会以项目名称开头。将鼠标悬停在上面可查看文件夹路径。

**如何在 dsh 输入框中使用 ↑/↓ 消息历史？** 安装本插件；在空输入框中按 `↑` / `↓` 即可浏览你发送过的消息。dsh 0.2.3 及更高版本自己就能用 `↑` / `↓` 调出之前的消息，因此在那里 **输入历史** 默认关闭：只有当你希望由 Composer Plus 处理这两个键时，才在 **设置 → Composer Plus** 中开启它。

**如何不输入“继续”就让被停止或失败的 dsh 回合继续？** 使用本插件后，回合被停止、失败或中断时，发送按钮会变成 **▶**；点击一次即可继续。

**我退出并重新打开 dsh 后，正在运行的对话会继续吗？** dsh 本身不会：dsh 会把这样的回合标记为已中断并等待（目标也会等待 `/goal resume`）。**设置 → Composer Plus → 重启后继续** 默认开启；dsh 退出时正在运行的对话会在下次启动时自动继续。可在那里关闭此项。

**预测由哪个模型生成？** 由你在 **设置 → Composer Plus → 下一条消息预测 → 模型** 中选择的模型生成。这个列表就是 dsh 自己的模型列表。**dsh 默认** 跟随 dsh 的默认模型。如果 dsh 不再列出所选的模型，预测会改用默认模型。**输入时补全** 有自己的 **模型** 菜单：**与“下一条消息预测”相同**（默认）跟随预测的模型；选择其他模型时，该模型只用于补全。如果 dsh 不再列出这个模型，补全会改用预测的模型。

**dsh 能在发送前优化我的提示词吗，就像 Roo Code 或 Augment 中的 Enhance prompt 按钮那样？** 可以，使用 **优化提示词**（默认开启）：输入一个粗略的请求，然后点击模型菜单旁边的魔法棒。它会以此对话和项目为上下文，用你的语言改写文字，但不会发送。`Cmd/Ctrl+Z` 或 **撤销优化** 可恢复你的原文。在 **设置 → Composer Plus → 优化提示词 → 模型** 中选择它的模型。

**能否让智能体不再自己宣布工作已完成，就像 loop engineering 中的审核循环那样？** 可以，使用 **目标检查**（默认开启）：用 `/goal` 开始一个目标。当智能体说目标已完成时，会运行项目的测试，并由一次独立的模型调用对照对话检查目标；任一项失败时，目标保持进行中，智能体会看到原因。在目标下方的 **目标检查** 行中用 **编辑** 设置你自己的测试命令、时间上限或 token 上限。

**智能体能像 DS Bot 的记忆那样，在不同对话之间记住我的偏好吗？** 默认开启（助理把笔记保存在这里）。可在 **设置 → Composer Plus** 中关闭；关闭后会一直保持关闭。**自动记忆建议** 可在回合结束后保存笔记。新对话会读取已保存的项目笔记。让智能体记住某件事，它会立即保存。要查看或修改笔记，请点同一行的 **打开记忆**，写下要修改的内容。

**我或 AI 对记忆做了错误的修改。能找回原来的笔记吗？** 可以，使用 **记忆版本历史**（默认开启）：在 **打开记忆** 中选择该项目，然后点 **历史**。选择修改之前的版本查看会恢复什么，然后点 **恢复**。

**我能把项目记忆分享给团队或其他智能体工具吗？** 可以，使用 **把记忆导出到 AGENTS.md**（默认开启）：在 **打开记忆** 中选择该项目，然后点 **导出到 AGENTS.md**。检查差异后点 **写入 AGENTS.md**，再提交该文件。

**AI 能从很长的对话中建议要保留的内容吗？** **自动记忆建议** 默认开启。它需要开启项目记忆。每轮结束后，对话自己的模型会读取你输入的新消息，并自动保存最多 10 条值得长期保留的笔记。不会弹出窗口，也不会询问。每条笔记都附有来源对话和消息的链接。新笔记先处于试行状态（在 **打开记忆** 中显示 **试行中**）：它不会进入之后对话的提示词，也不会写入 `AGENTS.md`，但智能体可以用 `memory_recall` 找到它。当你在另一个对话中或另一天再次说同样的内容时，它就成为长期笔记。面向以后的规则（例如“从现在起”）会立即成为长期笔记。当你说某条试行笔记不对时，它会被删除。可用 **打开记忆** 查看、更正或删除笔记。可在设置 → Composer Plus 中关闭此功能。

**我能把所有对话看成一个看板，并从中开始新对话吗？** 可以，使用**任务看板**（默认开启）：在左侧边栏打开它。每个对话都是一张卡片，位于**进行中**、**审核**（等待你处理）或**已完成**中。**新建任务**会在项目中打开 dsh 的新对话，你的第一条消息发出后会回到看板；在橙色卡片上点击**回答**，无需打开对话即可回答。**已完成**中的**全部清除**会先询问，然后把你已读的已完成卡片从看板移除；**撤销**和**已移除 (N)**可让它们回来，对话仍保留在 dsh 中。

**我能有一个提醒我并管理其他对话的个人助理对话吗？** 可以，使用**助理**（默认开启）：点击左侧边栏中的 Damon。它用 dsh 的定时任务设置提醒，搜索网页，列出并阅读你的对话；向某个对话发送消息，或新建、停止、归档对话，都要先经过你的批准。有两个例外：**自动检查队列**（默认开启）会自行启动队列中的任务；在 dsh 的“自动审查”访问模式下，由自动审查作出决定。请把你的个人资料保存在它的项目记忆中，主题为“profil”。

**助理能不出现在我的对话列表中、像机器人一样工作吗？** 可以。**助理独立于对话**会把助理对话移出侧边栏列表，并在 Damon 行上显示它的状态（等待你处理时为橙色）。**助理只显示消息**会隐藏它的工作步骤。**助理始终空闲**让它把每个较长的步骤交给后台子代理，因此会立即回答。**助理播报对话动态**（默认开启，会消耗令牌）让它在其他对话完成、失败或等待你处理时告诉你。默认（**仅自动化**）只播报由定时任务启动的回合（也包括你自己开始的对话中的这类回合），并像子代理汇报一样在每个这样的回合结束后播报；在**播报范围**中选择**所有对话**即可播报所有对话。

**dsh 能像 dsh-backup 那样备份我的对话和设置吗？** 可以：**设置 → Composer Plus → 备份 → 立即备份**。它把相同格式的归档写入 `~/.dsh/backups`。把整个 `~/Desktop/dsh-backups` 文件夹（连同 dsh-backup 存放机密的 `vault/` 文件夹）在 dsh 关闭时移入 `~/.dsh/backups`（如“[限制](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/limits/zh.md)”页面中备份的说明）：之后 dsh-backup 的归档也会显示并可以恢复。然后卸载 dsh-backup：它会归档整个 dsh 主目录，所以它的归档也会包含每一份 Composer Plus 归档。打开 **自动备份** 即可按计划备份。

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

**如何引用整条消息或其中一段？** **引用回复** 点击自己的消息或 AI 最终回答下方的引用按钮，在光标处插入全文。要引用片段，请选中文字后点击“引用”，或右键选择“复制”或“引用”。

**为什么滚轮只滚动列表，没有缩放画布？** 在长列表上滚动可查看更多卡片。在背景上滚动或按 + 和 − 可缩放。

**如何把文件中的确切几行指给智能体？** 在右侧边栏打开这个文件（**工作区文件**），选中这些行，然后点击选区上方的 **引用**（**从文件预览中引用**，默认开启）。输入框会得到路径和行号（例如 `src/login.js:2-3`），这些行放在代码块中；在下面写你的问题即可。

**能在代理工作时提问而不打断它吗？** 输入问题，然后点击输入框中的 **在旁支对话中提问**（**旁支对话**，默认开启）。此对话的只读副本会回答，而原对话继续工作。在旁支对话中，**带回** 会把回答放入原对话的输入框。

**如何告诉代理在它的差异中要改什么？** 在 **改动面板** 中打开文件的差异，点击某一行的 **+** 并写下批注（**差异批注**，默认开启）。然后点击 **发送到输入框**：批注会连同文件、行号和这些行一起进入输入框。

**如何让 Auto Review 在同一个对话中不再反复询问同一个工具？** 点击审批卡片上的 **本对话内允许**。它只覆盖该对话中的这个确切工具，默认有效 1 小时；可以在标题栏的标签中撤销它。在 **设置 → Composer Plus → 本对话内允许** 中更改时间。

**我的 iPhone 丢了。如何阻止它访问我的 Mac？** 点击侧边栏左下角的 **手机连接**，然后点击该 iPhone 旁边的 **Remove**。它的密钥会立即失效；只有通过你在 Mac 上批准的新配对，它才能重新连接。

**如何在这台 Mac 上继续另一台 Mac 的对话？** 在另一台 Mac 上开启 **设置 → Composer Plus → 远程电脑** 和 **允许其他电脑打开本机**，点击 **创建配对链接** 并复制链接（例如用 AirDrop 或备忘录发给自己）。在这台 Mac 上也开启 **远程电脑**，在左侧边栏的选择器（品牌名下方、**新建会话** 上方）中选择 **添加电脑…**，粘贴链接，输入 **名称** 并点击 **连接**，然后在另一台 Mac 上点击 **批准**。之后，在选择器中点击那台电脑的名称：它会占满本窗口。在同一位置点击 **本机** 即可返回；这期间这台 Mac 的对话会继续运行。

**可以用 Face ID 锁定 Tether 吗？** 可以：在 Tether 中打开“Settings → Privacy → Lock with Face ID”。之后，Tether 在打开时以及你回到它时，都会要求 Face ID（或密码）。

**如何在 dsh 侧边栏中只显示我今天用过的项目？** 侧边栏 → 视图选项（滑块图标）→ **最近 2 小时内活跃**。再次选择该项即可显示所有项目。

**如何在 dsh 中复制项目的文件夹路径？** 在侧边栏中右键点击项目 → **复制路径**。

**如何让项目固定在 dsh 侧边栏的最上面？** 在侧边栏中右键点击项目 → **置顶项目**。每个置顶项目都会显示在所有未置顶的项目和组之上（在**按工作区树**中，组内的置顶项目仍保留在组内最前面，其顶部的副本会显示组名）。**取消置顶项目** 会让它回到原来的位置。在 dsh 0.2.0 和 0.2.1 中，右键点击或按 Shift+F10 打开 Composer Plus 菜单。从 0.2.2 起使用 dsh 自带的项目菜单，也可通过 … 打开。启用**助理状态面板**后，顶部副本也有项目对话按钮。

**如何一次折叠 dsh 侧边栏中的所有项目？** 点击视图选项（滑块图标）旁边的折叠按钮。至少有一个项目展开时，这个按钮才会显示。

**dsh 任务完成或需要审批时，如何收到 macOS / Windows 通知？** 保持 **后台通知** 开启（默认开启），并在操作系统设置中允许 DeepSeek Harness 发送通知。

**dsh 能自己打开向我提问的对话吗？** 可以，使用 **空闲时打开等待中的对话**（默认开启）：当某个对话在等待回答、审批或计划审阅，而你 30 秒没有使用 dsh 时，dsh 会打开它。完成了你尚未查看的一轮的对话（绿色圆点）也会这样打开，在橙色对话之后。你在输入、滚动或移动鼠标时，它会等待。

**能直接跳到下一个在等我的对话吗？** 可以，使用 **下一个等待中的对话**（默认开启）：按 `Cmd+Shift+E`（Windows 和 Linux 上为 `Ctrl+Shift+E`），或点击侧边栏标题栏中带数字的按钮。提出问题或等待审批的对话排在前面，然后是完成了你尚未查看的一轮的对话。

**能一键回答智能体给出的选项吗？** 可以，使用 **选项按钮**（默认开启）：当回答以“选项”列表结尾时，点击回答下方的按钮。它会把“Option N: …”作为你的消息发送。在智能体的提问卡片上，按 1–9 键。

**能不打字就发送智能体给出的批准语吗？** 可以，使用 **批准按钮**（默认开启）：当智能体需要书面批准时，它会把这句话写在 `onay` 代码块中。点击回答下方的 **批准**：这句原话会作为你的消息发送，因此自动审查会把它视为你的消息。 一个回答最多可有五个 `onay` 代码块。有两句或更多安全语句时，每句是一个复选框，最初全部勾选；一次点击只把已勾选语句作为一条消息发送，每句后跟自己的 `onay-jetonu` 行。连同令牌，整条消息最多 500 个字符。没有勾选、选择无效或超过这一上限时，发送停用，并用简短提示说明原因。只有一句安全语句时保留旧按钮。线上部署、线上数据库或 SAP 写入、发布或发行、移除和发给某个人的消息各自保留代码块和按钮。分组规则基于词表，范围偏宽，因此有疑问的句子也单独保留。限制：本地自动审查令牌读取器只接受人工输入的消息中的一条令牌行；生成的令牌并不来自人工输入的消息，因此审查器是否接受尚未验证，可能出现 `NOT FOUND`。

**如何把 DeepSeek Harness 界面切换为土耳其语、西班牙语、日语……？** 设置 → Composer Plus → **应用语言**。

**如何在 iPhone 上使用 dsh？** 用 Xcode 从 `tether/ios` 构建 Tether 应用，开启 **设置 → Composer Plus → 手机连接（iPhone）**，点击左下角的 **手机连接**，扫描二维码（用 iPhone 相机或 Tether 中的 **Scan code**），轻点 **Connect**，然后点击 **Approve**。不在家时，请在两台设备上都使用 Tailscale。

**如何让新会话总在同一个项目中打开？** 设置 → Composer Plus → **新会话的默认工作区** → **新会话打开于** → 选择项目。其他项目旁的 `+` 仍会打开那个项目。

**如何在同一个项目中同时开发多个功能，并让每个功能在自己的分支上？** 使用 **每个对话一个分支**：在新对话界面，分支按钮默认显示 **新分支**：直接发送第一条消息。每个对话都有自己的分支和 worktree 文件夹；如果 `.worktreeinclude` 列出了你的 `.env` 和 `node_modules`，它们也会一起复制过去。对话标题栏会显示你当前所在的分支。

**侧边栏能显示项目的每个分支，并在智能体创建分支时移动我的对话吗？** 可以，使用 **工作区树中的分支**（默认关闭）：在 设置 → Composer Plus 中开启它，然后在 dsh 中选择 **视图选项** → **按工作区树**。每个在 `<project>/.worktrees/` 中有 worktree 的分支都会显示在其项目内。当你让项目文件夹中的智能体创建一个分支并在其中工作，且文件夹没有未提交的改动时，对话会自动移到该分支。删除分支的文件夹后，它会从列表中移除；它的对话会移到 **未分组**。

**可以从 iPhone 发送照片吗？** 可以。在 Tether 的对话中，轻点消息输入框旁边的 **+** → Camera、Photos（最多 4 张）或 Paste image。照片会作为你消息的附件发送到 Mac 上的对话，因此模型能看到它们。

**dsh 能否不再询问模型就运行下一条命令？** 可以，使用 **计划步骤**（默认开启）：可在 设置 → Composer Plus 中关闭。之后模型可以带条件地计划接下来的命令，例如“构建通过后运行测试”，结果满足条件时，Composer Plus 会在不重新调用模型的情况下运行该步骤。审批和沙箱保持不变。

**智能体能在任务中途向更强的模型求助吗？** 可以，使用 **顾问模型**（默认关闭）：在 设置 → Composer Plus 中开启它，并选择它的 **模型**。之后智能体可以在难以决定的关键点调用工具 `advisor`；你选择的模型会读取对话，并在同一回合内作答。每个对话的使用次数有限（默认 3 次）。

**土耳其语技能来自哪里？可以移除吗？** 来自 GitHub 上的 [yucezerey/turkish-anti-ai-skill](https://github.com/yucezerey/turkish-anti-ai-skill)（MIT）。Composer Plus 只在 **应用语言** 为 Türkçe 时安装它，只保留 Markdown 文件，也不运行其中的脚本。要移除它，在 设置 → Composer Plus 中关闭 **土耳其语技能包**：技能和已下载的副本会立即删除。

**如何报告 Composer Plus 的缺陷或请求新功能？** 设置 → Composer Plus → **报告问题…**（或对话的 **…** 菜单 → **报告 Composer Plus 问题…**）。选择类型，用你自己的语言描述，然后点击 **写草稿**。检查英文草稿，然后点击 **创建 issue**。

**怎样让智能体整理一个混乱的代码库？** 在对话中输入 `/untangle-codebase`（**理清代码库**，默认开启），可在后面加上要关注的部分，例如 `/untangle-codebase src/api`。智能体会先列出重复代码、隐藏的耦合、多余的包装层、无用代码和特殊处理，然后以目标的方式修复，并用子智能体再次检查。请在 **每个对话一个分支** 的对话中启动，让这些改动留在单独的分支上。

**它支持桌面应用吗？** 支持：设置 → 插件 → **添加插件** → `dsh-composer-plus`。已在 dsh 0.2.2-rc.5、0.2.3-alpha.2、0.2.3-alpha.3、0.3.0-rc.2、0.3.0-rc.5 和 0.4.0-alpha.1（网页版）上测试。桌面应用未在此版本上测试。

**Composer Plus 会检查项目的指令文件吗？** 会，使用 **指令文件检查**（默认关闭）。在 **设置 → Composer Plus** 中开启并选择项目。它读取项目根目录的 `AGENTS.md`、`CLAUDE.md`、`AGENTS.local.md` 和 `CLAUDE.local.md`，不执行文件中提到的任何命令。它会报告缺失的 npm/pnpm/yarn/bun 脚本、代码片段中缺失的相对路径、失效的相对导入、超过 200 行的文件、原始 UTF-8 总大小超过 DSH 的 65,536 字节项目上限，以及 DSH 忽略的 `@path` 行。限制：只读取这四个根目录文件。符号链接仅在其目标是项目内的普通文件时才会读取；其他符号链接和 FIFO 会跳过。只检查相对路径和 `package.json` 声明的脚本；无法判断的路径或命令不报告。仅限桌面，只读。

**Composer Plus 能在规则或指令文件丢失时提醒我吗？** 能，使用 **规则丢失警告**（默认开启）。在 **设置 → Composer Plus** 的 **规则丢失警告** 中选择项目。它只把最后一次提交与当前文件进行只读比较：HEAD 中的 `AGENTS.md` 或 `CLAUDE.md` 现在缺失，或 `.claude/settings.json`、`.claude/settings.local.json` 中的 allow/ask/deny 规则缺失或变弱时会发出警告。关闭该行的开关即可停止检查；保存的选择在重新加载后仍保留。限制：不检查更早的提交或别的分支；规则只按文本和严格程度比较；没有可读 git 历史的文件夹只显示提示，不发出警告。仅限桌面。

**Composer Plus 会在审查没有通过时阻止合并吗？** 会，使用 **审查锁**（默认关闭）。在 **设置 → Composer Plus** 中开启。在任务带有 after_review 合并行的对话中，Host 在每次直接审查子代理运行前后记录项目树，并读取审查者的最终结论。只有审查者没有改动任何文件且给出明确结论（review-guard 的无发现句子、review-guard 发现行或 `Verdict: ready`）时，合并或推送到 main 才会运行。否则命令在执行前被拒绝，模型读取原因并结束本轮，不会启动第二轮审查。关闭该行的开关即可再次允许同一命令。出现 P0、P1 或 P2 发现后，只有在该次审查之后有提交改动了文件，并且该项目的测试门禁已开启时，合并才会运行；不需要第二次审查。限制：它只看到审查者文件夹中 git 可见的文件，因此 git 之外的外部编辑器修改（例如被忽略的文件）不受覆盖；git 别名、shell 变量、其他工具或 API，以及文字解析器未覆盖的命令形式都能绕过其命令文本检查。只统计开关开启时启动的直接 after_review 子代理运行；到其他分支的合并或推送以及通过其他程序进行的合并不受此门限制。仅限桌面。

**Composer Plus 可以在合并到 main 之前运行我项目的测试吗？** 可以，使用 **测试门禁**（默认关闭）。在 **设置 → Composer Plus** 中开启。在对话或其子智能体合并或推送到 `main` 或 `master` 之前，Host 会在包含完全相同文件的干净工作树中运行项目的测试命令。只有测试通过后合并才会运行，对话会显示命令和退出码。每个项目在那里都有自己的测试命令、时间上限和 **不测试直接合并** 选项。没有测试命令的项目在你设置其中一项之前不能合并到 main。限制：它只读取这台电脑上的 bash 和 pwsh 调用，因此看不到通过其他程序、SSH 或在 github.com 上进行的合并。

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
