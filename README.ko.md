# dsh-composer-plus — DeepSeek Harness용 Composer Plus

<div align="center">

[![npm](https://img.shields.io/npm/v/dsh-composer-plus)](https://www.npmjs.com/package/dsh-composer-plus)
[![test](https://github.com/furkancak1r/dsh-composer-plus/actions/workflows/test.yml/badge.svg)](https://github.com/furkancak1r/dsh-composer-plus/actions/workflows/test.yml)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

[English](README.md) · [中文](README.zh.md) · [Türkçe](README.tr.md) · [Español](README.es.md) · [Português (Brasil)](README.pt-BR.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md) · [日本語](README.ja.md) · **한국어** · [Bahasa Indonesia](README.id.md) · [Tiếng Việt](README.vi.md) · [हिन्दी](README.hi.md)

이 문서는 번역본입니다. 기준 문서는 영어 [README.md](README.md)입니다.

[DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)(dsh) 데스크톱 앱과 웹 UI를 위한 Codex 스타일 편의 기능 모음입니다. 변경 사항 패널, 스와이프 카드로 보는 기능 아이디어, 메시지 본문까지 찾는 사이드바 검색, 파일 복원을 포함한 턴 되돌리기, 휴지통으로 보내는 채팅 삭제, 입력란 아래의 프로젝트 이름, 사이드바의 프로젝트 상태, 입력 기록, 계획 모드 단축키, 원클릭 계속, 재시작 후 실행 중이던 채팅 이어서 실행, 대기열 끌어서 놓기, 세션 딥링크, Markdown으로 채팅 내보내기, 채팅별 자동 검토 허용, 백그라운드 알림, Damon 어시스턴트 채팅, 채팅용 작업 보드, 프로젝트 메모리, Tether 앱을 통한 iPhone 접속, 자동 업데이트를 제공합니다.

**한 줄 요약:** DeepSeek Harness 플러그인 하나(npm `dsh-composer-plus`, 설정 → 플러그인에서 **Composer Plus**로 표시)로 다음 기능을 추가합니다. git 변경 사항 패널, Tinder 스타일 기능 아이디어 카드, 메시지 속 단어도 찾는 사이드바 검색, ↶ 턴 되돌리기(채팅만 또는 채팅과 파일), 채팅 삭제, 입력란 아래의 프로젝트 이름, ↑/↓ 입력 기록, Shift+Tab `/plan` 전환, 원클릭 ▶ 계속, 재시작 후 이어서 실행, 끌어서 놓는 대기열 순서 변경, 세션 링크 복사, Markdown으로 내보내기, 자동 검토의 “이 채팅에서 허용”, 백그라운드 알림, Damon 어시스턴트 채팅, 채팅용 작업 보드, 프로젝트 메모리, iPhone 접속(모바일 연결, Tether 앱), 11개 추가 인터페이스 언어, 자동 업데이트.

<p align="center"><img src="docs/images/hero.webp" width="820" alt="Composer Plus를 사용하는 DeepSeek Harness: 실행 중인 프로젝트는 사이드바에 회전 표시가 나타나고, 변경 사항 패널은 git diff를 보여 줍니다"></p>
<p align="center"><img src="docs/images/damon.webp" width="820" alt="데모 데이터가 포함된 Damon 채팅과 상태 패널"></p>

</div>

<!-- BEGIN GENERATED CONTENTS: the links follow the headings of this file; run npm run build:readme -->

## 목차

- [설치](#설치)
- [기능](#기능)
- [설정](#설정)
- [키보드 단축키](#키보드-단축키)
- [호환성](#호환성)
- [개인정보 보호와 보안](#개인정보-보호와-보안)
- [문제 해결](#문제-해결)
- [제한 사항](#제한-사항)
- [자주 묻는 질문](#자주-묻는-질문)
- [개발](#개발)
- [License](#license)

<!-- END GENERATED CONTENTS -->

비공식 커뮤니티 플러그인입니다. 업데이트 확인은 네트워크를 호출합니다(GitHub 릴리스와 npm 레지스트리). 시작할 때 이 호출을 막으려면 **자동 업데이트**를 끄세요. **터키어 스킬 팩**(기본값은 켜짐)은 **애플리케이션 언어**가 Türkçe일 때만 GitHub에서 turkish-anti-ai-skill을 내려받고 하루에 한 번 새 버전을 확인합니다. 이 호출을 멈추려면 **설정 → Composer Plus**에서 끄세요. **기능 아이디어**는 **기능 제안**을 클릭할 때만 채팅 자체의 모델을 호출합니다. **다음 메시지 예측**(기본값: 켜짐)은 턴이 끝날 때마다 설정에서 고른 모델(다른 모델을 고르지 않으면 dsh의 기본 모델)을 클릭 없이 한 번 호출합니다. 이 호출을 막으려면 **설정 → Composer Plus**에서 끄세요. **입력 중 자동 완성**(기본값: 꺼짐)은 사용자가 켠 뒤에 입력을 멈출 때마다 이 기능에서 고른 모델(기본값: 예측의 모델)을 호출합니다. **프롬프트 개선**은 요술봉을 클릭할 때만 모델을 호출합니다. **작업 보드**는 보드에서 시작한 각 작업의 태그를 만들 때 새 채팅의 모델을 한 번 호출합니다. **AI 요약** 설정에서는(기본값은 **빠름(AI 없음)**) 보드나 Tether에서 실행 중인 작업의 진행 상황을 볼 때 짧은 진행 메모를 위해 그 채팅의 모델도 호출합니다. **목표 확인**(기본값: 켜짐)은 에이전트가 자동 라운드에서 `/goal`을 완료로 표시할 때마다 모델을 한 번 호출합니다. 다음 기능은 기본으로 켜져 있으며 클릭 없이 모델을 호출합니다. **어시스턴트의 채팅 소식**(소식 묶음마다 어시스턴트 채팅의 턴 한 번), **자동 메모리 제안**(끝난 턴마다 최대 한 번), **자동 대기열 검토**(Damon 대기열의 작업을 한 번에 최대 8개 시작), **목표 계속**(진행 중인 `/goal`의 다음 라운드를 dsh가 시작), **재시작 후 이어서 실행**(dsh 종료로 끊긴 채팅)입니다. **AIProxy 장애 후 이어서 실행**(기본값: 켜짐)도 AIProxy 장애로 끊긴 채팅을 이어서 실행합니다(채팅마다 한 시간에 최대 두 번). 애플리케이션 언어가 영어가 아니면 **어시스턴트 상태 패널**(기본값: 켜짐)이 하위 에이전트 작업의 새 결과 줄을 번역하려고 dsh의 기본 모델을 호출합니다. **계획된 단계**(기본값: 켜짐)는 채팅의 요청에 약 500토큰을 더합니다. 각 기능은 **설정 → Composer Plus**에서 끌 수 있습니다. **모바일 연결**(기본값: 꺼짐)은 사용자가 켠 뒤에만 로컬 네트워크나 tailnet에서 오는 iPhone 연결을 받습니다.

## 설치

**데스크톱 앱:** 설정 → 플러그인 → **플러그인 추가** → `dsh-composer-plus` 입력 → **지금 활성화**.
npm 이름 대신 `https://github.com/furkancak1r/dsh-composer-plus`를 붙여 넣어도 됩니다.

**웹 / CLI 프로필:**

```sh
dsh plugin --profile web add dsh-composer-plus
```

그런 다음 dsh를 다시 시작하세요. (CLI는 데스크톱 프로필에 설치할 수 없습니다. 데스크톱 프로필은 앱이 관리합니다.)

> dsh의 pnpm은 게시된 지 24시간이 지나지 않은 버전을 건너뜁니다. 릴리스 직후에는 버전을 붙여서 설치하세요: `dsh-composer-plus@1.59.0`.

## 기능

<!-- BEGIN GENERATED FEATURES: edit docs/features.json, then run npm run build:readme -->

- <a id="feature-changespanel"></a>[변경 사항 패널](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-changespanel)
- <a id="feature-featureideas"></a>[기능 아이디어](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-featureideas)
- <a id="feature-contentsearch"></a>[내용 검색](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-contentsearch)
- <a id="feature-turnrollback"></a>[턴 되돌리기](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-turnrollback)
- <a id="feature-deletechat"></a>[채팅 삭제](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-deletechat)
- <a id="feature-projectname"></a>[입력창에 프로젝트 이름](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-projectname)
- <a id="feature-inputhistory"></a>[입력 기록](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-inputhistory)
- <a id="feature-plantoggle"></a>[Shift+Tab 계획 모드](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-plantoggle)
- <a id="feature-keepfocus"></a>[입력란 포커스 유지](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-keepfocus)
- <a id="feature-longpaste"></a>[긴 붙여넣기를 파일로](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-longpaste)
- <a id="feature-questionfit"></a>[질문 카드를 창에 맞추기](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-questionfit)
- <a id="feature-headerfit"></a>[채팅 헤더를 창에 맞추기](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-headerfit)
- <a id="feature-windowsize"></a>[창 크기 기억하기](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-windowsize)
- <a id="feature-codextheme"></a>[Codex 어두운 테마](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-codextheme)
- <a id="feature-lightspinners"></a>[가벼운 실행 중 아이콘](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-lightspinners)
- <a id="feature-uimotion"></a>[UI 애니메이션](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-uimotion)
- <a id="feature-subagentrunning"></a>[채팅 헤더에 실행 중인 하위 에이전트 표시](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-subagentrunning)
- <a id="feature-continuebutton"></a>[원클릭 계속](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-continuebutton)
- <a id="feature-resumeafterrestart"></a>[재시작 후 이어서 실행](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-resumeafterrestart)
- <a id="feature-outageresume"></a>[AIProxy 장애 후 이어서 실행](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-outageresume)
- <a id="feature-queuereorder"></a>[대기열 끌어서 놓기](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-queuereorder)
- <a id="feature-queueedit"></a>[대기 중인 메시지 제자리 편집](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-queueedit)
- <a id="feature-stopsendfirst"></a>[중지 후 보낸 메시지 먼저 실행](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-stopsendfirst)
- <a id="feature-copydeeplink"></a>[세션 링크 복사](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-copydeeplink)
- <a id="feature-copymessagelink"></a>[메시지 링크 복사](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-copymessagelink)
- <a id="feature-exportmarkdown"></a>[채팅을 Markdown으로 내보내기](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-exportmarkdown)
- <a id="feature-copyprojectpath"></a>[프로젝트 경로 복사](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-copyprojectpath)
- <a id="feature-projectpin"></a>[프로젝트 고정](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-projectpin)
- <a id="feature-projectpicker"></a>[새 채팅의 프로젝트 검색](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-projectpicker)
- <a id="feature-defaultworkspace"></a>[새 세션의 기본 작업 공간](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-defaultworkspace)
- <a id="feature-findinchat"></a>[채팅에서 찾기](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-findinchat)
- <a id="feature-worktreechats"></a>[채팅별 브랜치](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-worktreechats)
- <a id="feature-mergedworktreecleanup"></a>[병합된 작업 트리 정리](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-mergedworktreecleanup)
- <a id="feature-branchtree"></a>[작업 공간 트리의 브랜치](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-branchtree)
- <a id="feature-nextprediction"></a>[다음 메시지 예측](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-nextprediction)
- <a id="feature-typingcompletion"></a>[입력 중 자동 완성](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-typingcompletion)
- <a id="feature-promptimprove"></a>[프롬프트 개선](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-promptimprove)
- <a id="feature-goalcheck"></a>[목표 확인](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-goalcheck)
- <a id="feature-goalcontinue"></a>[목표 계속](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-goalcontinue)
- <a id="feature-handoffchat"></a>[새 채팅에서 계속](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-handoffchat)
- <a id="feature-contextbreakdown"></a>[컨텍스트 구성](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-contextbreakdown)
- <a id="feature-plannedsteps"></a>[계획된 단계](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-plannedsteps)
- <a id="feature-advisor"></a>[어드바이저 모델](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-advisor)
- <a id="feature-turkishskill"></a>[터키어 스킬 팩](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-turkishskill)
- <a id="feature-untanglecodebase"></a>[코드베이스 정리](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-untanglecodebase)
- <a id="feature-protectedfiles"></a>[보호된 파일](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-protectedfiles)
- <a id="feature-blockedcommands"></a>[차단된 명령](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-blockedcommands)
- <a id="feature-taskboard"></a>[작업 보드](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-taskboard)
- <a id="feature-pdos"></a>[오늘 및 작업](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-pdos)
- <a id="feature-watchers"></a>[감시 규칙](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-watchers)
- <a id="feature-durablejobs"></a>[영구 작업](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-durablejobs)
- <a id="feature-loginrunner"></a>[로그인 시 dsh 시작](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-loginrunner)
- <a id="feature-virtualmemory"></a>[Damon 가상 메모리](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-virtualmemory)
- <a id="feature-assistant"></a>[어시스턴트](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-assistant)
- <a id="feature-assistantapart"></a>[채팅과 분리된 어시스턴트](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-assistantapart)
- <a id="feature-assistantchatview"></a>[어시스턴트는 메시지만](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-assistantchatview)
- <a id="feature-assistantcallouts"></a>[어시스턴트 강조 상자](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-assistantcallouts)
- <a id="feature-assistantfree"></a>[항상 여유 있는 어시스턴트](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-assistantfree)
- <a id="feature-assistantnotify"></a>[어시스턴트의 채팅 소식](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-assistantnotify)
- <a id="feature-assistanttodos"></a>[어시스턴트 상태 패널](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-assistanttodos)
- <a id="feature-assistantautoqueue"></a>[자동 대기열 검토](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-assistantautoqueue)
- <a id="feature-assistantreplycards"></a>[어시스턴트 답장 카드](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-assistantreplycards)
- <a id="feature-projectmemory"></a>[프로젝트 메모리](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-projectmemory)
- <a id="feature-memoryhistory"></a>[메모리 버전 기록](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-memoryhistory)
- <a id="feature-memoryexport"></a>[메모리를 AGENTS.md로 내보내기](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-memoryexport)
- <a id="feature-memorysource"></a>[메모리 메모 출처 링크](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-memorysource)
- <a id="feature-memorycopy"></a>[메모리를 다른 프로젝트로 복사](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-memorycopy)
- <a id="feature-memorystale"></a>[오래된 메모리 메모 찾기](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-memorystale)
- <a id="feature-memoryperchat"></a>[이 채팅에서는 메모리 사용 안 함](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-memoryperchat)
- <a id="feature-memorysuggest"></a>[자동 메모리 제안](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-memorysuggest)
- <a id="feature-allowforchat"></a>[이 채팅에서 허용](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-allowforchat)
- <a id="feature-rejectnote"></a>[메모와 함께 거부](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-rejectnote)
- <a id="feature-secretinput"></a>[비밀 값 입력](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-secretinput)
- <a id="feature-quotereply"></a>[답장에 인용](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-quotereply)
- <a id="feature-previewquote"></a>[파일 미리 보기에서 인용](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-previewquote)
- <a id="feature-sidechat"></a>[사이드 채팅](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-sidechat)
- <a id="feature-diffcomments"></a>[diff 메모](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-diffcomments)
- <a id="feature-projectstatus"></a>[프로젝트 상태](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-projectstatus)
- <a id="feature-sessionbranch"></a>[채팅 행의 Git 브랜치](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-sessionbranch)
- <a id="feature-markprojectread"></a>[모두 읽음으로 표시](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-markprojectread)
- <a id="feature-activeprojectsfirst"></a>[활성 프로젝트 우선](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-activeprojectsfirst)
- <a id="feature-recentprojects"></a>[최근 프로젝트 필터](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-recentprojects)
- <a id="feature-collapseprojects"></a>[모든 프로젝트 접기](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-collapseprojects)
- <a id="feature-statusorder"></a>[상태별 정렬](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-statusorder)
- <a id="feature-notifications"></a>[백그라운드 알림](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-notifications)
- <a id="feature-idleswitch"></a>[유휴 상태일 때 대기 중인 채팅 열기](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-idleswitch)
- <a id="feature-nextwaiting"></a>[다음 대기 중인 채팅](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-nextwaiting)
- <a id="feature-optionpicks"></a>[선택지 버튼](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-optionpicks)
- <a id="feature-approvebutton"></a>[승인 버튼](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-approvebutton)
- <a id="feature-language"></a>[애플리케이션 언어](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-language)
- <a id="feature-mobileconnect"></a>[모바일 연결(iPhone)](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-mobileconnect)
- <a id="feature-remotecomputers"></a>[원격 컴퓨터](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-remotecomputers)
- <a id="feature-autoupdate"></a>[자동 업데이트](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-autoupdate)
- <a id="feature-featurefilter"></a>[켬/끔 필터](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-featurefilter)
- <a id="feature-categoryfilter"></a>[카테고리 필터](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-categoryfilter)
- <a id="feature-issuereport"></a>[이슈 보고](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-issuereport)
- <a id="feature-backup"></a>[백업](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-backup)
- <a id="feature-autobackup"></a>[자동 백업](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-autobackup)
- <a id="feature-sessiondoctor"></a>[세션 로그 점검](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-sessiondoctor)
- <a id="feature-rescueconsole"></a>[복구 콘솔](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-rescueconsole)
- <a id="feature-agentprofiles"></a>[에이전트 프로필](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-agentprofiles)
- <a id="feature-auditlog"></a>[작업 감사 로그](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-auditlog)
- <a id="feature-diagnostics"></a>[진단](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-diagnostics)
- <a id="feature-turnduration"></a>[응답 소요 시간](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-turnduration)
- <a id="feature-instructioncheck"></a>[지침 파일 검사](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-instructioncheck)
- <a id="feature-lostrulewarning"></a>[잃어버린 규칙 경고](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-lostrulewarning)
- <a id="feature-reviewlock"></a>[리뷰 잠금](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-reviewlock)
- <a id="feature-testgate"></a>[테스트 게이트](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-testgate)

<!-- END GENERATED FEATURES -->

버튼, 툴팁, 안내 메시지, 알림은 선택한 dsh 언어를 따릅니다(아래 애플리케이션 언어 참고).

## 설정

모든 기능은 dsh **설정 → Composer Plus**에서 하나씩 켜거나 끌 수 있습니다. 각 행에는 작은 스크린샷이 있습니다. 포인터를 올리면 크게 미리 보고, 클릭하면 원래 크기로 엽니다(`Esc`로 닫기). 맨 위의 **기능 검색** 상자는 이름이나 설명으로 페이지를 걸러 냅니다(모든 언어, 대소문자와 악센트 구분 없음). `Esc`를 누르면 검색어가 지워집니다. 그 옆의 **전체**, **켬**, **끔**은 모든 기능, 켜진 기능만, 또는 꺼진 기능만 보여 줍니다(**켬/끔 필터**를 끄면 숨겨집니다). 그 뒤의 **카테고리** 메뉴는 dsh의 한 부분에 속한 기능만 보여 줍니다. 예: **입력창과 대기열**(**카테고리 필터**를 끄면 숨겨집니다). 각 행에는 스위치와 짧은 설명이 있습니다. 행 이름 뒤의 작은 **?**는 dsh 인터페이스 언어의 [기능 페이지](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md)에서 그 기능의 행을 엽니다. 변경 사항은 재시작 없이 바로 적용되고 그 기기에 저장됩니다. 다음 15개 기능을 빼고 모든 기능이 기본적으로 켜져 있습니다: **모바일 연결(iPhone)**, **원격 컴퓨터**, **입력 중 자동 완성**, **작업 공간 트리의 브랜치**, **자동 백업**, **어드바이저 모델**, **Codex 어두운 테마**, **긴 붙여넣기를 파일로**, **로그인 시 dsh 시작**, **병합된 작업 트리 정리**, **에이전트 프로필**, **작업 감사 로그**, **지침 파일 검사**, **리뷰 잠금**, **테스트 게이트**. 직접 끈 스위치는 꺼진 상태로 유지됩니다. 작업이 Host에서 실행되는 각 기능의 스위치는 dsh의 Host가 보관하므로, 그 스위치는 모든 창에 적용되고 재시작 후에도 유지됩니다. **다음 메시지 예측**에서 고른 **모델**, **입력 중 자동 완성**에서 고른 모델(기본값 **다음 메시지 예측과 같음**), **프롬프트 개선**과 **목표 확인**에서 고른 모델(둘 다 기본값 **채팅의 모델과 같음**), **이 채팅에서 허용**의 **시간 제한**(기본값 1시간)도 Host가 보관합니다. **내용 검색**은 dsh를 다시 시작한 뒤에만 바뀝니다(dsh가 시작할 때 이 값을 읽기 때문입니다). 그 전까지 해당 행에 **이 변경 사항을 적용하려면 dsh를 다시 시작하세요.**가 표시됩니다.

<p align="center"><img src="docs/images/settings.webp" width="720" alt="설정 → Composer Plus: 기능 검색, 언어 선택, 업데이트 행, 기능별 스위치, 포인터를 올리면 나타나는 스크린샷 미리 보기"></p>

### 애플리케이션 언어

**설정 → Composer Plus → 애플리케이션 언어**를 열고 **시스템 언어** 또는 13개 언어 중 하나를 선택하세요.

English · 中文 · Türkçe · Español · Português (Brasil) · Français · Deutsch · Русский · 日本語 · 한국어 · Bahasa Indonesia · Tiếng Việt · हिन्दी

<p align="center"><img src="docs/images/language-tr.webp" width="720" alt="Türkçe(터키어)로 바뀐 DeepSeek Harness 인터페이스"></p>

앱 전체가 바로 바뀝니다. 이 선택은 dsh 자체에 저장되는 `locale.preference`(일반 → 언어와 같은 설정)이므로 재시작 후에도 유지됩니다. **시스템 언어**는 이 선택을 지웁니다. 그러면 데스크톱 앱은 OS 언어를, 웹 UI는 브라우저 언어를 따릅니다. 지원하지 않는 언어이면 영어로 표시됩니다. 플러그인을 설치해도 이미 고른 언어는 절대 바뀌지 않습니다.

각 언어 팩에는 텍스트 6,845개가 있습니다. dsh `0.2.2-rc.5`, `0.2.3-alpha.2`, `0.2.3-alpha.3`의 모든 UI 텍스트(채팅, 사이드바, 설정, 승인, 예약, 파일 미리 보기, 플러그인 관리자, 플러그인 마켓), 플러그인 자체의 컨트롤, 인기 있는 [dsh-rewind](https://github.com/SiriLee/dsh-rewind) 플러그인의 텍스트가 포함됩니다. 번역하지 않는 것: 내 메시지, 모델 출력, 코드, 슬래시 명령 이름(`/plan`, `/compact`), `High` 추론 강도처럼 제공자가 정한 레이블, 다른 플러그인의 텍스트, 데스크톱 앱의 네이티브 메뉴와 업데이트 대화 상자(dsh가 영어/중국어로만 제공). 더 새로운 dsh가 추가한 문자열은 팩이 업데이트될 때까지 영어로 표시됩니다. 다른 플러그인이 이미 어떤 언어를 제공하면, 그 언어는 해당 플러그인의 것이 유지됩니다. dsh 0.2.2부터 dsh가 日本語, Español, Français, Deutsch, Русский를 직접 제공합니다. 이 언어에서는 dsh 자체 텍스트를 사용하고, 언어 팩은 플러그인 자체 텍스트만 추가합니다(Português (Brasil)는 dsh의 Português와 별개의 언어로 남습니다).

## 키보드 단축키

| 키 | 위치 | 동작 |
|---|---|---|
| `↑` / `↓` | 빈 입력란 | 이전 / 다음 보낸 메시지 |
| `Shift+Tab` | 입력란 | `/plan ` 추가/제거 또는 계획 모드 종료 |
| `↑` / `↓` | 포커스된 대기열 핸들 | 대기 중인 메시지 이동 |
| `Esc` | 드래그하는 중 | 이동 취소 |
| `→` / `←` | 기능 아이디어 페이지 | 맨 위 카드 구현 / 건너뛰기 |
| `↓` | 기능 아이디어 페이지 | 맨 위 카드를 프로젝트의 나중에 목록에 저장 |
| `↑` | 기능 아이디어 페이지 | 맨 위 카드를 계획 없이 바로 구현 |
| `Z` | 기능 아이디어 페이지 | 마지막으로 건너뛴 카드 되돌리기 |
| `Enter` | 새 채팅의 프로젝트 메뉴, 검색 상자 | 첫 번째로 일치하는 프로젝트 선택 |
| `↑` / `↓` | 새 채팅의 프로젝트 메뉴 | 표시된 프로젝트 사이를 이동 |
| `Esc` | 새 채팅의 프로젝트 메뉴, 검색 상자 | 검색어 지우기(다시 누르면 메뉴 닫기) |
| `Tab` | 예측이 표시된 빈 입력란 | 예측을 입력란에 넣기 |
| `Tab` | 커서 뒤의 회색 완성 텍스트 | 완성 텍스트를 메시지에 추가하기 |
| `Esc` | 예측이 표시된 빈 입력란 | 예측 숨기기 |
| `Cmd/Ctrl+Z` | **프롬프트 개선**을 사용한 뒤의 입력란 | 입력한 텍스트 되돌리기 |
| `Esc` | **프롬프트 개선**이 실행 중인 입력란 | 개선 취소 |
| `Enter` / `Esc` | 대기 중인 메시지 편집기 | 편집 저장 / 취소 |
| Mac에서는 `Cmd+F`, Windows와 Linux에서는 `Ctrl+F` | 열린 채팅 | **채팅에서 찾기** 열기 |
| `Enter` / `Shift+Enter`, `↓` / `↑` | **채팅에서 찾기** 상자 | 다음 / 이전 일치 항목 |
| `Esc` | **채팅에서 찾기** 상자 | 상자 닫기 |
| Mac에서는 `Cmd+Shift+E`, Windows와 Linux에서는 `Ctrl+Shift+E` | dsh 어디서나 | **다음 대기 중인 채팅** 열기(dsh의 키보드 단축키 페이지에서 변경 가능) |
| Mac에서는 `Cmd+Shift+K`, Windows와 Linux에서는 `Ctrl+Shift+K` | dsh 어디서나 | **작업 보드** 열기(dsh의 키보드 단축키 페이지에서 변경 가능) |
| `1`–`9` | dsh의 질문 카드(답변 입력란 안 제외) | 해당 선택지 고르기(**선택지 버튼**) |

`/` 또는 `@` 메뉴가 열려 있으면 이 키는 메뉴가 사용합니다.

## 호환성

dsh `0.2.2-rc.5`, `0.2.3-alpha.2`, `0.2.3-alpha.3`, `0.3.0-rc.2`, `0.3.0-rc.5`, `0.4.0-alpha.1`(웹)에서 테스트했습니다. 데스크톱 앱은 이 버전에서 테스트하지 않았습니다. CI는 푸시할 때마다 테스트를 실행합니다. `0.3.0-rc.5`와 `0.4.0-alpha.1`(2026-12-24)에서는 브라우저 테스트 107개 중 103개가 통과했습니다. 나머지 4개는 `0.3.0-rc.4`에서도 실패합니다.

## 개인정보 보호와 보안

- **계속:** 인증된 로컬 엔드포인트는 마지막으로 중단된 턴만 재개합니다. 오래되었거나 중복된 요청은 거부하고, 기존 승인 훅은 그대로 유지합니다. 새 사용자 메시지는 보내지 않습니다.
- **재시작 후 이어서 실행:** 기본값은 켜짐입니다. **설정 → Composer Plus**에서 끌 수 있습니다. Host 쪽은 채팅 ID와 시작 시각만 `$DSH_HOME/storages/dsh-composer-plus/resume.json`(소유자 전용 권한)에 보관합니다. 이 파일은 컴퓨터 밖으로 나가지 않습니다. 마지막 턴을 사용자가 아니라 dsh가 멈췄다고 dsh 자체 로그에 기록된 경우에만 채팅을 이어 갑니다. 이어지는 턴에도 승인과 자동 검토가 평소대로 적용됩니다. 이 턴은 채팅의 모델을 호출합니다.

- **변경 사항 패널:** git은 dsh의 인증된 `/api` 채널을 거쳐, 내 컴퓨터의 채팅 폴더 안에서 읽기 전용으로 실행됩니다. 커밋, 스테이징, fetch는 절대 하지 않으며, git 자체가 나열한 경로만 보여 줍니다. 트리는 로컬 및 원격 브랜치를 최대 1000개까지 나열하고, 한 브랜치의 최신 커밋 300개를 보여 줍니다. 첫 번째 부모 줄기만 따라가므로 병합 커밋이 그 커밋이 가져온 커밋들을 대신합니다. 브랜치를 전환(checkout)하지 않습니다. **이 채팅**은 채팅 자체의 로그에서 파일 도구가 쓴 파일을 찾고, 곧바로 삭제되는 임시 폴더에서 그 파일을 채팅의 턴 되돌리기 스냅샷과 비교합니다. 내 저장소나 스냅샷 저장소에는 아무것도 쓰지 않습니다.
- **기능 아이디어:** **기능 제안**을 클릭하기 전에는 아무것도 실행되지 않습니다. 클릭하면 Host 쪽이 채팅 자체의 폴더만 읽습니다(브라우저는 경로를 보내지 않습니다). 읽는 내용은 최상위 항목 이름, README·AGENTS.md·매니페스트(`package.json`, `pyproject.toml`, `Cargo.toml`, `go.mod`, …)의 처음 6 kB, README 나머지 부분의 개요(제목, 표의 행, 목록 항목, 최대 6 kB), 최근 커밋 제목(`git log --format=%s`, 최대 6 kB)이며, 합계 최대 28 kB입니다. `.env*`, 키 파일, `node_modules` 같은 폴더는 건너뜁니다. 폴더 안에 있는 일반 파일만 읽으며, 폴더 밖을 가리키는 심볼릭 링크, FIFO, 장치는 건너뜁니다. 이 요약은 dsh 자체 제공자 설정을 거쳐 채팅이 쓰는 모델에 요청 한 번으로 전달됩니다. 어떤 채팅에도 추가되지 않습니다. 프로젝트에는 아무것도 쓰지 않습니다. 오른쪽으로 스와이프한 아이디어는 계획 모드로 새 채팅을 시작하므로, 승인과 계획 검토가 평소대로 적용됩니다. **바로 구현**은 계획 모드 없이 채팅을 시작합니다. 모델이 바로 파일을 바꿀 수 있으며, 채팅의 평소 승인과 자동 검토가 적용됩니다. 나중을 위해 저장한 아이디어(제목, 요약, 이유, 작업량)는 프로젝트 폴더 경로와 함께 dsh 홈 아래 `storages/dsh-composer-plus/later.json`(소유자 전용 파일)에 보관됩니다. 프로젝트에는 아무것도 들어가지 않습니다. 제안된 아이디어의 기록(제목, 요약, 이유, 작업량, 날짜, 시작 여부)도 같은 방식으로 `storages/dsh-composer-plus/idea-history.json`에 보관되며, 프로젝트당 최대 200개입니다(가장 오래된 것부터 지워집니다). 그 제목들은 그 프로젝트에서 다음에 **기능 제안**이나 **제안 가져오기**를 누를 때 모델에 전달됩니다. **제안 가져오기** 페이지도 **제안 가져오기**를 클릭할 때만 같은 요약을 같은 방식으로 보냅니다.
- **내용 검색:** 채팅을 검색하는 새 코드는 없습니다. 플러그인은 dsh 자체 메시지 색인(SQLite FTS5, `dsh-session-query-sqlite`)을 켜고, 그 색인에 `$DSH_HOME/cache/composer-plus/session-search.db` 파일(소유자 전용 파일과 폴더)을 지정할 뿐입니다. 이 파일에는 사용자와 어시스턴트 메시지의 텍스트가 들어 있으므로, `$DSH_HOME/sessions`의 채팅 로그만큼 민감합니다. 아무것도 컴퓨터 밖으로 나가지 않습니다. 이 파일은 dsh가 다시 만들 수 있는 사본이므로, dsh가 닫혀 있을 때 삭제해도 됩니다. 스위치 값은 `$DSH_HOME/storages/dsh-composer-plus/content-search.json`에 있습니다.
- **턴 되돌리기:** 내 메시지마다, 보내기 전에 Host가 채팅 폴더의 git 스냅샷을 자체 저장소 `$DSH_HOME/cache/composer-plus/rollback/<chat>.git`(소유자 전용 폴더)에 만듭니다. 이 저장소에는 그 폴더에서 git이 보는 파일(무시된 파일 제외)의 사본이 있으므로, 프로젝트만큼 민감합니다. 내 저장소의 객체를 읽기만 하고(git에 이미 있는 것은 복사하지 않음), 내 저장소의 인덱스, `HEAD`, 브랜치, 태그, stash, 설정에는 절대 쓰지 않습니다. git이 그곳에서 바꾸는 것은 재사용한 객체 파일의 타임스탬프를 새로 고치는 것뿐입니다(그래서 `git gc`의 정리가 늦어집니다). 파일까지 되돌릴 때는 채팅 폴더 안의 일반 파일에만 씁니다. 심볼릭 링크, 파이프, 폴더 밖의 모든 것은 건너뜁니다. 아무것도 컴퓨터 밖으로 나가지 않습니다. dsh가 닫혀 있을 때 이 저장소를 삭제해도 됩니다(그러면 새 메시지를 보낼 때까지 채팅만 되돌릴 수 있습니다). **채팅 삭제**는 채팅의 저장소도 함께 삭제합니다. 스위치 값은 `$DSH_HOME/storages/dsh-composer-plus/rollback.json`에 있습니다. 파일까지 되돌릴 때는 **다시 실행**을 위해 되돌리기 직전의 파일도 보관합니다(같은 저장소의 `refs/r/…`). 다시 실행한 되돌리기 목록은 `$DSH_HOME/storages/dsh-composer-plus/redone.json`(소유자 전용)에 있습니다.
- **GitHub 이슈 열기**(기능 아이디어 → **나중에** 목록): 클릭할 때만 실행됩니다. Host 쪽은 채팅 폴더에서 사용자의 GitHub CLI(`gh issue create`)를 아이디어의 저장된 제목과 요약(그리고 중요한 이유)으로 실행합니다. `gh`는 자체 로그인과 폴더의 GitHub 원격 저장소를 쓰므로, 이슈는 사용자 계정으로 그 저장소에 만들어지고, GitHub는 그 저장소를 볼 수 있는 모든 사람에게 이슈를 보여 줍니다. dsh는 자신이 시작하는 명령에서 토큰처럼 보이는 이름의 변수를 제거합니다. `GH_TOKEN` 또는 `GITHUB_TOKEN`으로 `gh`에 토큰을 주었다면, 플러그인은 이 두 변수만 `gh`에 전달합니다. 이슈 링크는 아이디어와 함께 `later.json`에 보관됩니다.
- **이슈 보고**(설정 → Composer Plus → **이슈 보고…**, 또는 채팅의 **…** 메뉴 → **Composer Plus 이슈 보고…**): 클릭하기 전에는 아무것도 실행되지 않습니다. **초안 쓰기**는 유형과 사용자가 입력한 텍스트만(채팅과 프로젝트는 보내지 않음) dsh의 기본 모델에 요청 한 번으로 보냅니다. Host 쪽은 Composer Plus, dsh, 운영 체제 버전이 적힌 줄 하나를 추가하고, 홈 폴더 경로를 `~`로 바꿉니다. **이슈 열기**는 사용자 자신의 GitHub CLI(`gh issue create --repo furkancak1r/dsh-composer-plus`)를 사용자의 `gh` 로그인으로 실행하므로, 이슈는 공개되며 사용자의 GitHub 계정이 표시됩니다. 키, 토큰, 비밀번호처럼 보이는 텍스트는 거부되며 Mac 밖으로 나가지 않습니다.
- **이 파일을 변경한 채팅**(변경 사항, 파일의 "…" 메뉴): Host 쪽은 폴더가 같은 저장소에 있는 채팅의 로그를 dsh가 보관한 그대로 읽고, 각 채팅의 제목, 시간, 요청의 첫 줄을 응답합니다. 파일 자체는 절대 열지 않습니다.
- **채팅 행의 Git 브랜치:** Host 쪽은 턴이 시작될 때와 끝날 때 채팅 폴더에서 `git branch --show-current`(읽기 전용)를 실행하고, 채팅 ID, 브랜치 이름, 시간만 `$DSH_HOME/storages/dsh-composer-plus/session-branches.json`(소유자 전용 파일, 최신 채팅 2000개)에 보관합니다. 스위치 값은 그 옆의 `branches.json`에 있습니다.
- **채팅에서 찾기**는 페이지 안에서만 실행됩니다. 페이지가 보여 주는 텍스트를 읽고, 아무것도 보내지 않습니다.
- **채팅을 Markdown으로 내보내기:** 호스트 쪽은 채팅 자체의 로그(dsh가 보여 주는 것과 같은 메시지)만 읽어 페이지에 넘깁니다. 프로젝트 파일은 읽지 않고, 네트워크로 아무것도 보내지 않습니다. Markdown은 클립보드나 사용자가 저장하는 파일로만 갑니다.
- **채팅 삭제:** 채팅 자체의 로그 폴더(`$DSH_HOME/sessions/<project>/<chat>`)를 휴지통으로 옮깁니다. 프로젝트 폴더는 건드리지 않습니다.
- **이 채팅에서 허용:** 허용 항목은 허용한 시각과 함께 `$DSH_HOME/storages/dsh-composer-plus/chat-grants.json`(소유자 전용 권한)에 저장됩니다. 허용 하나는 한 채팅의 정확히 한 도구에만 적용되며, 시간 제한이 끝날 때까지 유효합니다(기본값 1시간). 그 도구가 쓰기를 할 수 있다면, 허용은 모든 쓰기에도 적용됩니다. 헤더 칩에서 취소하세요.
- 자동 검토는 여전히 모든 호출에서 실행됩니다. 검토가 실패한 호출은 절대 자동으로 허용되지 않습니다.
- **모바일 연결:** 켜기 전까지 꺼져 있습니다. 켜져 있는 동안 Host 쪽이 Tether 게이트웨이를 실행합니다. 게이트웨이는 두 부분입니다. 포트 19390의 HTTPS는 Wi-Fi 서브넷과 tailnet(100.64.0.0/10)의 연결만 받고, `127.0.0.1:19391`의 페어링 페이지는 이 Mac에서만 열립니다. 휴대폰을 연결하려면 QR 코드의 일회용 코드(5분 유효)와 Mac에서의 **Approve**가 필요합니다. 휴대폰은 게이트웨이 인증서를 고정(pinning)합니다. Mac은 각 휴대폰 토큰의 해시만 보관합니다(30일, 사용하는 동안 갱신). **Remove**를 누르면 그 휴대폰의 연결이 즉시 끊깁니다. 휴대폰은 허용 목록에 있는 dsh 메서드(채팅, 프롬프트, 첨부 파일, 슬래시 명령, 승인, 질문, 모델, 에이전트, 목표)만 호출할 수 있습니다. 설정, 자격 증명, 파일 브라우저, 터미널은 호출할 수 없습니다. "Tailscale only"는 로컬 네트워크에서 오는 모든 연결을 거부하며, 이미 열린 연결도 끊습니다. 액세스 로그는 가장 최근의 연결 시도 200개(시각, IP 주소, 기기 이름, 허용 또는 거부, 그 이유)를 `access.json`에 보관합니다. 토큰이나 페어링 코드는 절대 보관하지 않습니다. 데이터: `$DSH_HOME/storages/dsh-composer-plus/mobile/`(소유자 전용 파일). 자세한 내용: [tether/README.md](tether/README.md).
- **원격 컴퓨터:** 각 Mac에서 켜기 전까지 꺼져 있습니다. **다른 컴퓨터에서 이 Mac 열기 허용**은 두 번째 HTTPS 포트(19392)를 이 Mac의 Tailscale 주소에서만 엽니다(Wi-Fi에서는 열지 않고, Bonjour로 알리지도 않습니다). 다른 Mac이 연결하려면 일회용 페어링 링크(5분 유효), 일치하는 인증서(고정), 그리고 내가 누르는 **승인**이 필요합니다. 이 Mac은 그 토큰의 해시만 보관합니다. 페어링된 컴퓨터는 이 Mac의 dsh를 여기서 쓰는 것처럼 완전히 제어합니다. 채팅, 모델, 도구, 파일, 터미널도 포함됩니다. 설정 패널에서 그 컴퓨터를 제거하면 연결이 즉시 끊깁니다. 다른 Mac을 여는 Mac은 그 컴퓨터의 토큰을 `$DSH_HOME/storages/dsh-composer-plus/computers.json`(소유자 전용)에 보관합니다. 고른 컴퓨터마다 `127.0.0.1`에 릴레이를 엽니다. 페이지는 일회용 링크(60초 유효)를 받고, 릴레이는 자기 페이지(자기 주소)만 받으며 다른 사이트는 받지 않습니다. 이 창에 있는 다른 Mac의 페이지는 이 Mac에 있는 컴퓨터의 이름과 상태를 읽을 수 있고(주소와 토큰은 읽을 수 없습니다), 이 창을 그 컴퓨터들 사이에서 전환할 수 있습니다. 컴퓨터를 추가하거나, 이름을 바꾸거나, 제거할 수 없고, 이 Mac의 설정도 바꿀 수 없습니다.
- **업데이트:** Host 쪽은 `api.github.com`에 최신 릴리스를 묻고, `registry.npmjs.org`에 그 정확한 버전을 묻습니다. 사용자나 채팅에 관한 정보는 보내지 않습니다. 설치는 dsh의 플러그인 관리자(`pnpm add dsh-composer-plus@<version>`. 이미 설치된 플러그인에 대해 dsh 0.2.1이 이를 거부하면 `pnpm add https://registry.npmjs.org/dsh-composer-plus/-/dsh-composer-plus-<version>.tgz`를 쓰며, 그 후 프로필에는 그 URL이 플러그인의 소스로 표시됩니다)를 쓰므로, dsh 자체의 레지스트리, 스크립트, 버전 호환성 검사가 적용됩니다. 사전 릴리스 태그와 더 오래된 버전은 절대 설치하지 않습니다.
- **터키어 스킬 팩:** 기본값은 켜짐이며, 앱 언어가 Türkçe일 때만 동작합니다. 브라우저가 dsh의 UI 언어를 Host 쪽에 알려 줍니다. 그러면 Host 쪽은 하루에 많아야 한 번 `api.github.com`에 `yucezerey/turkish-anti-ai-skill`의 최신 커밋과 파일 목록을 묻고, 바뀐 Markdown 파일을 `raw.githubusercontent.com`에서 내려받습니다. 업데이트 확인 때처럼 GitHub는 IP 주소를 볼 수 있지만, 사용자나 채팅에 대한 정보는 보내지 않습니다. `skills/turkish-anti-ai-skill/` 폴더의 일반 `.md` 파일만 남기며(최대 20개, 1 MB), 각 파일은 GitHub 파일 목록의 ID와 일치해야 합니다. 사본은 `$DSH_HOME/cache/composer-plus/turkish-skill/<commit>`(소유자만 접근)에 있고 dsh의 스킬 목록에 들어갑니다. 팩의 스크립트는 실행하지 않습니다. 스위치와 마지막으로 알린 언어는 `$DSH_HOME/storages/dsh-composer-plus/turkish-skill.json`에 있습니다. 끄면 스킬이 제거되고 사본이 삭제됩니다.
- **사용 수 집계:** Host 쪽은 GitHub에 설치된 버전의 릴리스에 있는 작은 파일 두 개(`github.com/furkancak1r/dsh-composer-plus/releases/download/v<version>/<file>`)를 요청합니다. `active.txt`는 하루에 한 번, `installed.txt`는 dsh 홈마다 단 한 번 요청합니다. GitHub는 이 요청을 파일별로 세므로, 작성자는 그날 각 버전의 사본 몇 개가 `active.txt`를 요청했는지와 모두 몇 개의 사본이 `installed.txt`를 요청했는지(사본 수)만 봅니다. 요청에는 ID, 쿠키, 사용자나 채팅에 관한 데이터가 없습니다. 업데이트 확인 때와 마찬가지로 GitHub는 IP 주소를 봅니다. 마지막 `active.txt` 요청 날짜는 `$DSH_HOME/storages/dsh-composer-plus/active.json`에, `installed.txt`가 집계되었다는 표시는 `$DSH_HOME/storages/dsh-composer-plus/installed.json`에 저장됩니다. 이 저장소의 git 체크아웃과 이름을 바꾼 사본은 아무것도 보내지 않습니다. 이 기능에는 스위치가 없습니다.
- **다음 메시지 예측:** 기본적으로 켜져 있습니다. 이 모델 호출을 막으려면 **설정 → Composer Plus**에서 끄세요. 턴이 끝날 때마다 Host 쪽은 그 채팅에서 사용자가 직접 보낸 메시지와 에이전트의 텍스트 답변(도구 출력, 숨은 컨텍스트, 추론 제외)을 최대 약 6,000자(가장 최근 부분)까지 고른 모델(다른 모델을 고르지 않으면 dsh의 기본 모델)에 보냅니다. dsh 자체 제공자 설정을 거쳐 요청 한 번으로 전달됩니다. 채팅에는 아무것도 저장되지 않으며, 예측은 채팅 기록에 추가되지 않습니다. 스위치와 고른 모델은 `$DSH_HOME/storages/dsh-composer-plus/predict.json`(소유자 전용 파일)에 보관됩니다.
- **입력 중 자동 완성:** 켜기 전까지 꺼져 있습니다. 켜져 있는 동안 입력을 멈출 때마다 Host 쪽은 지금까지 입력한 텍스트와, 그 채팅에서 사용자가 직접 보낸 메시지와 에이전트의 텍스트 답변(도구 출력, 숨은 컨텍스트, 추론 제외)을 채팅 기준 최대 약 3,000자까지 **입력 중 자동 완성**에서 고른 모델(기본값: **다음 메시지 예측**의 모델)에 보냅니다. 입력을 다시 멈추면 이전 요청은 중지됩니다. 채팅에는 아무것도 저장되지 않습니다. 스위치는 `$DSH_HOME/storages/dsh-composer-plus/complete.json`(소유자 전용 파일)에 보관됩니다.
- **프롬프트 개선:** 요술봉을 클릭하기 전에는 아무것도 실행되지 않습니다. 클릭하면 Host 쪽은 초안, 그 채팅에서 사용자가 직접 보낸 메시지와 에이전트의 텍스트 답변(도구 출력, 숨은 컨텍스트, 추론, 되돌린 메시지 제외. 최대 약 6,000자, 가장 최근 부분), **기능 아이디어**와 같은 프로젝트 요약(파일 규칙도 같음: `.env*`나 키 파일 없음, 폴더 밖을 가리키는 심볼릭 링크 없음, FIFO 없음), `git status`가 변경됨으로 표시하는 경로, 이름에 초안과 같은 단어가 들어 있는 추적되거나 추적되지 않는(무시되지 않은) 경로 최대 30개를 **프롬프트 개선**에서 고른 모델(기본값: 채팅 자체의 모델)에 요청 한 번으로 보냅니다. 이 요약 외의 파일 내용은 보내지 않습니다. 채팅과 프로젝트에는 아무것도 쓰지 않습니다. 답변은 입력란의 초안을 바꿀 뿐이며, 보낼지는 사용자가 정합니다. 고른 모델은 `$DSH_HOME/storages/dsh-composer-plus/improve.json`(소유자 전용 파일)에 보관됩니다. **프로젝트 메모리**가 켜져 있고 이 채팅에서 끄지 않았다면, 같은 요청에 메모리 노트(프로젝트와 전역)도 최대 약 4,000자 들어갑니다. 먼저 초안과 같은 단어가 있는 노트, 그다음 최신 노트입니다. 키, 토큰, 비밀번호처럼 보이는 노트나 채팅 메시지는 빼고, `Gizli`라는 이름의 폴더 안은 읽거나 보내지 않습니다.
- **목표 확인:** 에이전트가 자동 라운드에서 `/goal`을 완료로 표시할 때(또는 **지금 실행**을 클릭할 때)만 실행됩니다. Host 쪽은 테스트 명령을 채팅 폴더에서 채팅의 샌드박스 모드로 실행합니다(dsh 자체의 `bash` 도구와 같음: 같은 파일 접근 정책. 그 샌드박스를 시작할 수 없으면 테스트를 실행하지 않고 확인은 실패합니다). 명령을 찾으려고 `package.json`, `Makefile`, `Cargo.toml`, `go.mod`, `pyproject.toml`, `pytest.ini`만 폴더 안의 일반 파일로 읽습니다(폴더 밖을 가리키는 심볼릭 링크 없음, FIFO 없음). 그다음 목표, 목표가 시작된 뒤의 채팅(사용자의 메시지, 에이전트의 답변, 1,000자로 자른 도구 호출, 각 도구 결과의 마지막 2,000자. 추론과 되돌린 단계 제외. 최대 약 60,000자, 가장 최근 부분), `git status --short`, 목표 시작 이후의 변경 사항(변경된 파일의 이름과 줄 수, 테스트 파일에서 테스트를 건너뛰는 새 줄), 테스트 출력의 끝부분을 **목표 확인**에서 고른 모델(기본값: 채팅 자체의 모델)에 도구 없는 요청 한 번으로 보냅니다. 도구 출력에는 에이전트가 읽은 내용이 들어 있을 수 있으므로, 채팅 자체와 마찬가지로 이 요청에 파일의 일부가 들어갈 수 있습니다. 채팅과 프로젝트에는 아무것도 쓰지 않습니다. 직접 정한 테스트 명령, 제한, 마지막 결과(출력의 끝부분 포함), 최근 두 번 거부된 완료에서 열려 있던 부분, 고른 모델은 `$DSH_HOME/storages/dsh-composer-plus/goal-check.json`(소유자 전용 파일, 최신 채팅 500개)에 보관됩니다.
- **새 채팅에서 계속:** 클릭하기 전에는 아무것도 실행되지 않습니다. 클릭하면 Host 쪽은 채팅(목표 확인이 읽는 방식과 같음: 추론과 되돌린 단계 제외)을 채팅 자체의 모델에 보내고 인계 메모를 보여 줍니다. 새 채팅을 만드는 것은 **새 채팅 시작**뿐입니다. 프로젝트에는 아무것도 쓰지 않습니다.
- **컨텍스트 구성:** Host에서 채팅 로그만 읽습니다. 모델 호출도 프로젝트 파일도 없습니다.
- **작업 보드:** 보드는 이 창에 있는 dsh 자체 목록에서 dsh 자체 채팅을 보여 주며, 자체 채팅 데이터를 추가하지 않습니다. **새 작업**은 dsh 자체의 새 채팅을 열고, 첫 메시지는 사용자가 dsh의 입력란에 씁니다. 그래서 승인, 샌드박스, 채팅의 모델이 평소처럼 적용됩니다. Host 쪽은 그 채팅의 첫 메시지를 카드의 프롬프트로 보관하고, 태그를 최대 3개 얻기 위해 그 메시지(처음 4,000자만, 다른 것은 없음)를 도구 없이 요청 한 번으로 그 채팅의 모델에 더 보냅니다. 각 작업의 프롬프트, 태그, 시작 시각은 `$DSH_HOME/storages/dsh-composer-plus/board-chats.json`(소유자 전용 파일, 최신 2,000개)에 보관됩니다. **×** 버튼이나 **모두 빼기**로 보드에서 뺀 채팅의 ID(최신 5,000개)도 이 파일에 보관됩니다. 스위치는 그 옆의 `board-switch.json`에 있습니다. 프로젝트 폴더에는 아무것도 쓰지 않습니다. **답변**은 채팅 자체의 카드와 같은 방식으로 dsh 자체의 대기 중인 요청에 답변을 보냅니다. 이전 버전의 예전 작업 목록(`board.json`)은 디스크에 그대로 남으며 읽지 않습니다. **마우스를 올리면 진행 상황 표시**는 이 Mac에서 채팅 로그를 읽습니다. **빠름(AI 없음)**(기본값)에서는 아무것도 보내지 않습니다. **AI 요약**에서는 실행 중인 카드의 진행 상황 상자가 보이는 동안(또는 Tether의 보드가 열려 있는 동안, 실행 중인 카드 최대 8개에 대해) Host 쪽이 그 채팅의 가장 최근 부분(최대 약 6,000자: 사용자 메시지, 에이전트의 텍스트 답변, 도구 호출과 그 결과의 끝부분. 추론과 되돌린 메시지는 제외)을 도구 없는 요청 한 번으로 채팅의 모델에 보냅니다. 채팅이 진행된 뒤에만 다시 보내며, 채팅마다 최대 20초에 한 번입니다. 메모는 메모리에만 보관됩니다. 설정은 `$DSH_HOME/storages/dsh-composer-plus/board-progress.json`(소유자 전용 파일)에 있습니다.
- **어시스턴트:** 어시스턴트 채팅은 `~/Assistant`에 있는 일반 dsh 채팅입니다. 모델 호출은 다른 채팅처럼 dsh의 기본 모델로 갑니다. 도구는 이 Mac에서 다른 채팅의 로그(제목, 프로젝트, 상태, 그리고 chat_read로는 최신 메시지)를 읽고, 모델이 도구를 호출할 때만 그 내용을 모델에 넘깁니다. 채팅에 보내기, 시작, 중지, 보관은 각각 사용자의 승인을 기다립니다. 예외는 두 가지입니다. **자동 대기열 검토**(기본값: 켜짐)는 대기열의 작업을 위한 채팅을 Composer Plus의 승인 카드 없이 시작합니다. dsh 자체의 승인은 그대로 적용되며, 운영 환경 배포처럼 보이는 작업은 이 방식으로 시작하지 않습니다. 어시스턴트 채팅이 dsh의 자동 검토 접근 모드를 쓰면 이 카드 대신 자동 검토가 결정합니다. 대기열은 `assistant-auto-queue.json`에 있습니다(소유자 전용 파일). 채팅 ID는 `$DSH_HOME/storages/dsh-composer-plus/assistant.json`에, 스위치는 `assistant-switch.json`에 보관됩니다(소유자 전용 파일). 미리 알림과 자동화는 dsh 자체의 예약 작업입니다. 이 채팅이 보내는 모델 요청과 웹 검색 말고는 아무것도 이 Mac 밖으로 나가지 않습니다. 어시스턴트를 봇처럼 쓰는 스위치는 상태를 `assistant-free.json`과 `assistant-notify.json`에 보관합니다(소유자 전용 파일). **어시스턴트의 채팅 소식**은 다른 채팅에 대한 짧은 한 줄(제목, 프로젝트, 마지막 답변이나 오류의 최대 300자)을 어시스턴트 채팅에 넣으므로, 그 텍스트도 어시스턴트의 모델로 갑니다. 기다리는 소식은 메모리에만 있습니다.
- **Damon 가상 메모리:** 기본으로 켜져 있습니다. `corvidkv` 패키지가 있는 Python 3이 필요하며, 없으면 아무것도 하지 않습니다. Host 쪽은 어시스턴트 채팅의 사본을 로컬 아카이브 `$DSH_HOME/storages/dsh-composer-plus/corvid/`에 보관합니다. 사용자의 메시지와 답변(각각 최대 1,200자), 도구 결과(각각 최대 600자)가 들어가므로 아카이브는 그 채팅만큼 사적인 자료입니다. 첫 실행은 최신 이벤트 6,000개를 가져오고, 그 뒤에는 1분마다 새 이벤트를 추가합니다. 복사된 뒤에 되돌린 메시지는 모델에 전달되지 않으며, 다음 실행(1분마다) 때 아카이브에서 삭제됩니다. 어시스턴트 채팅의 한 턴에서 이전 내용 최대 3개(합쳐서 최대 3,000자)가 숨은 메모로 그 채팅의 모델에 전달됩니다. 스위치는 아카이브 옆의 `corvid-switch.json`에 있습니다. 끄면 복사와 메모가 바로 멈추고, 아카이브는 디스크에 남습니다.
- **감시 규칙과 영구 작업:** 기본으로 켜져 있지만 규칙을 추가하기 전에는 아무것도 하지 않습니다. GitHub 소스(워크플로 실행, 이슈, 풀 리퀘스트 댓글)에서는 Host 쪽이 사용자의 GitHub CLI와 `gh` 로그인으로 프로젝트의 `origin` 저장소에 읽기 전용 요청(`gh api --method GET`)을 보냅니다. 로컬 소스는 로컬 `main` 브랜치, 프로젝트의 `npm-audit.json`, 그리고 채팅에서 끝난 `npm test` 실행입니다. 규칙은 테스트를 시작하지 않습니다. 계획을 요청하는 규칙은 새 채팅을 시작하므로 그 채팅의 모델을 호출합니다. 규칙은 `$DSH_HOME/storages/dsh-composer-plus/watchers.json`에, 작업은 그 옆의 `jobs/`에 있습니다(소유자 전용 파일).
- **진단:** 기본으로 켜져 있습니다. 패널은 메타데이터만 보여 줍니다. Composer Plus 자체 설정 파일의 존재 여부, 크기와 권한, 스위치 상태, 개수입니다. 파일 내용, 채팅 텍스트, 비밀 정보, 절대 경로는 보여 주지 않으며 네트워크로 아무것도 보내지 않습니다. **JSON 내보내기**는 클릭할 때만 같은 보고서를 파일로 저장합니다. 스위치는 `$DSH_HOME/storages/dsh-composer-plus/diagnostics.json`에 있습니다.
- **보호된 파일:** 목록과 스위치는 `$DSH_HOME/storages/dsh-composer-plus/protected-files.json`(소유자 전용 파일)에 있습니다. 확인은 각 파일 도구 호출의 경로(와 실제 경로)만 읽으며, 파일 자체는 읽지 않습니다.
- **차단된 명령:** 규칙과 스위치는 `$DSH_HOME/storages/dsh-composer-plus/blocked-commands.json`(소유자 전용 파일)에 있습니다. 확인은 각 `bash`와 `pwsh` 호출의 명령 텍스트만 읽으며, 아무것도 실행하거나 보내지 않습니다.
- **비밀 값 입력:** 값은 답변 요청 안에서만 카드에서(또는 요청 본문을 기록하지 않는 게이트웨이를 거쳐 Tether에서) Host로 갑니다. Host는 값을 `$DSH_HOME/storages/dsh-composer-plus/secrets/<임의 이름>`에 씁니다(폴더 0700, 파일 0600). 프로젝트, 채팅 기록, 도구 결과에는 아무것도 들어가지 않습니다. Host는 그 채팅의 이후 도구 결과에서 값을 `[secret]`으로 바꾸기 위해 값을 메모리에 보관합니다. 파일과 이 사본은 그 채팅의 턴이 끝날 때와 dsh가 시작될 때 삭제됩니다. 스위치는 같은 위치의 `secrets.json`에 있습니다. 에이전트가 이 파일로 실행하는 명령은 그 명령이 보내는 곳으로 값을 보낼 수 있습니다. 그것이 이 기능의 목적입니다.
- **프로젝트 메모리:** 어시스턴트가 여기에 메모를 저장하기 때문에 기본값은 켜짐입니다. **설정 → Composer Plus**에서 끌 수 있습니다. 한 번 끄면 계속 꺼진 상태로 유지됩니다. **자동 메모리 제안** 기능은 턴이 완료된 뒤 메모를 저장할 수 있습니다. 메모는 `$DSH_HOME/storages/dsh-composer-plus/memory/` 아래의 Markdown 파일(소유자만 읽고 쓸 수 있음)입니다. 프로젝트 폴더마다 `projects/<id>/`(`<id>`는 폴더 실제 경로의 해시이며, `project.json`에 폴더가 적힙니다), `global/`, `journal.jsonl`(각 변경과 변경 전후의 줄), `reviewed.json`(채팅별 레거시 검토 커서, 이제 사용하지 않음)이 있습니다. 프로젝트 폴더에는 아무것도 쓰지 않습니다. 키, 토큰, 비밀번호, 신분증 번호처럼 보이는 메모는 거부합니다. 프로젝트의 메모는 그 폴더의 새 채팅마다 시스템 프롬프트에 들어가므로, 그 채팅의 모든 요청과 함께 모델에 전달됩니다. 스위치는 같은 위치의 `memory.json`에 있습니다. **메모리 열기**는 **변경 미리 보기**를 누르기 전에는 아무것도 보내지 않습니다. 누르면 보이는 메모와 사용자의 글을 도구 없는 한 번의 요청으로 dsh의 기본 모델에 보냅니다. 변경은 **적용**을 눌러야만 기록되며 저널에는 `editor`로 남습니다. Tether도 같은 경로로 메모를 읽고 바꿉니다. **메모리 버전 기록**(기본으로 켜짐)은 저장할 때마다 저장 전 메모리 파일의 사본을 옆의 `memory/history/`에 보관합니다(소유자 전용 파일, 메모리마다 최신 50개). 모델에는 아무것도 보내지 않습니다. **메모리를 AGENTS.md로 내보내기** 는 모델에 아무것도 보내지 않으며, **AGENTS.md 쓰기** 를 클릭할 때만 씁니다. 그 메모리의 프로젝트 폴더에 있는 `AGENTS.md` 만 읽고 쓰며(폴더 안의 일반 파일만, 폴더 밖으로 나가는 심볼릭 링크는 절대 따라가지 않음), 표시된 섹션만 바꿉니다. **오래된 메모리 메모 찾기** 는 모델에 아무것도 보내지 않고 아무것도 쓰지 않습니다. 프로젝트 폴더 안의 경로를 realpath로 확인하고(파일 내용은 읽지 않음), `package.json` 은 폴더 안의 일반 파일일 때만 읽으며, 그곳에서 `git for-each-ref` 를 한 번 실행합니다. **이 채팅에서는 메모리 사용 안 함** 은 끈 채팅을 옆의 `memory-chats.json` 에 저장합니다(소유자 전용 파일, 최신 500개). 그런 채팅은 모델에 메모리를 보내지 않습니다. **자동 메모리 제안** 기본값은 켜짐입니다. 프로젝트 메모리가 켜져 있어야 합니다. 턴이 완료될 때마다 채팅 자체의 모델이 사용자가 쓴 새 메시지를 읽고 오래 유지할 메모를 최대 10개까지 스스로 저장합니다. 창이 열리지 않고 질문도 나오지 않습니다. 각 메모에는 원래 채팅과 메시지의 링크가 있습니다. 새 메모는 먼저 시험 중 상태입니다(**메모리 열기** 에 **시험 중** 으로 표시). 이후 채팅의 프롬프트와 `AGENTS.md`에는 들어가지 않지만 에이전트가 `memory_recall`로 찾습니다. 다른 채팅이나 다른 날에 같은 내용을 다시 말하면 오래 유지되는 메모가 됩니다. 앞으로의 규칙(예: "지금부터")은 바로 오래 유지됩니다. 시험 중인 메모가 틀렸다고 말하면 그 메모는 삭제됩니다. 메모를 보거나 고치거나 삭제하려면 **메모리 열기** 를 사용하세요. 이 기능은 설정 → Composer Plus에서 끌 수 있습니다. 기본 채팅에서 사용자가 직접 쓴 새 메시지만 읽습니다. 작은 Python 검사(`memory-candidates.py`)가 오래 유지되는 사실을 담을 수 있는 메시지를 고릅니다. Python 3가 없거나 그런 메시지가 없으면 호출하지 않습니다. 모델은 그 메시지와 프로젝트 및 전역 메모를 도구 없는 한 번의 호출로 받습니다. 키나 비밀번호가 들어 있는 것처럼 보이는 메시지, 분기에서 복사된 기록, 철회한 메시지, 에이전트 답변, Damon이 맡긴 작업은 보내지 않습니다.
- **백업:** 아무것도 컴퓨터 밖으로 나가지 않습니다. 아카이브는 dsh 홈의 `backups` 폴더인 `~/.dsh/backups`에 저장됩니다(소유자 전용 파일이며, 아카이브에는 이 폴더가 들어가지 않습니다). 비밀 값은 아카이브에 들어가지 않습니다. 자격 증명 파일(`.credentials.yaml`, `.env`), 키 파일(`.pem`, `.key`, `.p12`, `.pfx`), yml 파일의 token, secret, password, API 키 설정 값은 마스킹되고, 실제 사본은 같은 폴더의 `composer-plus-vault/<archive>/`(소유자 전용)에, 이 컴퓨터에만 남습니다. **다른 컴퓨터용**은 vault를 복사하지 않습니다. 그 비밀 값은 새 컴퓨터에서 다시 입력하세요. 채팅 로그, 설정, dsh 홈의 나머지 내용은 그대로 아카이브에 들어갑니다. `$DSH_HOME` 자체처럼 이 폴더를 비공개로 두세요. 백업은 `O_NOFOLLOW | O_NONBLOCK`으로 파일을 읽습니다. 심볼릭 링크는 링크로 저장하고(따라가지 않음), FIFO나 장치는 건너뜁니다. 자동 백업 스위치와 설정은 `$DSH_HOME/storages/dsh-composer-plus/auto-backup.json`에, 복구 콘솔 스위치는 `rescue-console.json`에 있습니다. dsh가 실행되는 동안에는 `running/host-<pid>.json`이 각 dsh 프로세스를 나타냅니다(복구 콘솔은 이 파일들을 읽고 복원을 거부합니다).
- **복구 콘솔:** 터미널 메뉴이며, 네트워크 포트를 열지 않습니다. 복원은 dsh 홈 옆의 새 폴더에만 씁니다(파일은 `O_EXCL | O_NOFOLLOW`로 쓰고, 심볼릭 링크는 마지막에 만들며 따라가지 않음). 안전하지 않은 이름(`..`, 절대 경로), 장치나 FIFO, 둘 이상의 최상위 폴더, 링크 아래의 항목이 있는 아카이브는 거부합니다.

## 문제 해결

- **macOS에서 알림이 오지 않음:** 시스템 설정 → 알림 → DeepSeek Harness → 알림을 허용하세요. 알림을 화면에 계속 두려면 알림 스타일에서 알림을 선택하세요.
- **dsh 업데이트 후 ▶, 대기열 핸들, 프로젝트 상태, 최근 프로젝트 옵션, 모든 프로젝트 접기, 경로 복사, 프로젝트 검색 상자, 다음 메시지 예측, 입력 중 자동 완성, 이 채팅에서 허용 또는 오른쪽 클릭 메뉴가 보이지 않음:** 이 요소들은 dsh에 아직 전용 슬롯이 없어서 dsh의 현재 HTML에 붙습니다. dsh가 그 마크업을 바꾸면 이 요소들은 스스로 숨겨지며, 다른 기능은 망가지지 않습니다. [issue](https://github.com/furkancak1r/dsh-composer-plus/issues)를 열어 주세요.
- **"업데이트 실패" 또는 "npm에서 설치되지 않았으므로" 메시지:** 로컬 폴더에서 링크했거나 이름을 바꾼 사본은 스스로 업데이트할 수 없습니다. 설정 → 플러그인에서 `dsh-composer-plus`를 다시 설치하세요. 그 밖의 경우에는 메시지에 pnpm 오류의 첫 줄이 표시됩니다. **업데이트 확인**을 누르면 다시 시도합니다.
- **모바일 연결에 게이트웨이가 실행되고 있지 않다고 표시됨:** "no IPv4 address on en0"은 이 Mac에 Wi-Fi/이더넷 주소가 없다는 뜻입니다. "EADDRINUSE"는 다른 dsh(또는 앱)가 포트 19390 또는 19391을 쓰고 있다는 뜻입니다. 모바일 연결은 한 번에 dsh 하나에서만 실행할 수 있습니다.
- **모바일 연결, 재시작 후 이어서 실행, 내용 검색에 "dsh를 다시 시작하세요"가 표시됨:** dsh가 실행 중일 때 플러그인이 업데이트되었습니다(내용 검색은 스위치를 바꾼 경우에도 표시됩니다). 새 상태는 재시작 후 로드됩니다.
- **검색이 제목만 찾음:** 내용 검색이 꺼져 있거나, 켜거나 플러그인을 설치한 뒤 dsh를 다시 시작하지 않았거나, 그 단어가 도구 출력에만 있습니다([제한 사항](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/limits/ko.md) 참고).
- **내 메시지에 ↶ 버튼이 없음:** 턴 되돌리기가 꺼져 있거나, 하위 에이전트 채팅이거나, dsh-rewind-plugin이 설치되어 있습니다(그 플러그인의 ↶ 버튼을 쓰세요). 업데이트한 뒤에는 dsh를 다시 시작하세요.
- **채팅과 파일이 회색으로 비활성화됨:** 프로젝트가 git 저장소가 아니거나, 그 메시지 이전 스냅샷이 없거나(메시지가 플러그인보다 오래되었거나, 최신 스냅샷 50개가 그 스냅샷을 대체함), 바뀐 파일이 없습니다.
- **삭제할 때 다른 dsh가 이 채팅을 열고 있다고 표시됨:** 같은 dsh 홈을 쓰는 두 번째 dsh가 채팅 잠금을 잡고 있습니다. 그 창이나 dsh를 닫은 뒤 다시 삭제하세요. 그동안 채팅은 보관된 상태로 남습니다.
- **"Tailscale only"를 켠 뒤 iPhone이 연결되지 않음:** Mac과 iPhone 모두에서 Tailscale이 켜져 있어야 합니다. Mac에서 꺼져 있으면 모바일 연결 패널에 경고가 표시됩니다. 액세스 로그에서 거부된 각 시도와 그 이유를 볼 수 있습니다.
- **재시작 후 채팅이 이어지지 않음:** dsh를 종료할 때 재시작 후 이어서 실행이 꺼져 있었거나, 그 턴을 직접 중지했거나, 턴이 이미 끝났거나(완료 또는 실패), 채팅이 보관되었거나, 실행 중인 채팅이 20개보다 많았습니다(가장 최근 채팅 20개만 이어짐).
- **재시작 후 대기열이 비어 있음:** 대기열을 비우는 것은 dsh 자체의 종료입니다. 재시작 후 이어서 실행은 이어서 실행하는 채팅에서만 대기열을 되돌립니다. 다른 채팅에서는 메시지를 다시 보내세요. 종료 직전에 삭제한 메시지가 돌아올 수 있습니다. 그때는 다시 삭제하세요.
- **GitHub 이슈 열기에 "gh could not open the issue"가 표시됨:** 이 메시지는 `gh` 자체 출력의 첫 줄입니다. 터미널에서 `gh auth status`를 실행하고 `gh auth login`으로 로그인하세요. 채팅 폴더에 GitHub 원격 저장소가 있어야 합니다(`git remote -v`). "not installed or not on the PATH of dsh"는 dsh가 `gh`를 찾지 못했다는 뜻입니다. 설치하거나, `gh`가 작동하는 터미널에서 dsh를 시작하세요.
- **이슈 보고에 "gh could not open the issue"가 표시됨:** 이 메시지는 `gh` 자체 출력의 첫 줄입니다. 터미널에서 `gh auth status`를 실행하고 `gh auth login`으로 로그인하세요. 또는 **GitHub에서 대신 열기**를 클릭하세요. 초안이 채워진 GitHub 자체의 새 이슈 페이지가 열리고, 그곳에서 이슈를 제출하면 됩니다.
- **채팅 행에 브랜치 배지가 없음:** 사이드바가 “하나의 목록” 보기가 아니거나(“작업 공간”과 “작업 공간 트리”에서는 어떤 채팅 행에도 배지가 없음), 이 버전을 설치한 뒤 그 채팅에 턴이 없었거나, 폴더가 git 저장소가 아니거나, **채팅 행의 Git 브랜치**가 꺼져 있습니다. 업데이트한 뒤에는 dsh를 다시 시작하세요(브랜치는 Host 쪽이 기록합니다).
- **목표 확인에 테스트가 종료 코드 127 또는 "not found"로 끝났다고 표시됨:** Finder나 Dock에서 시작한 dsh는 터미널보다 PATH가 짧을 수 있어서 `npm`, `pnpm`, `cargo`를 찾지 못합니다. 터미널에서 dsh를 시작하거나, **목표 확인** → **편집**에서 전체 경로를 쓴 테스트 명령을 직접 정하세요. **지금 실행**을 누르면 결과가 바로 표시됩니다.
- **목표가 닫히지 않고 에이전트가 계속 작업함:** **목표 확인**이 실패한 테스트나 남은 작업을 찾았습니다. 목표 아래의 행에 이유가 표시됩니다(자세한 내용은 결과에 포인터를 올려 보세요). 원인이나 테스트 명령을 고치거나, `/goal` 또는 목표 바로 목표를 직접 완료하세요(이 완료는 확인하지 않습니다).
- **릴리스 직후 설치 실패:** 버전을 붙여서 설치하세요(`dsh-composer-plus@1.59.0`). 위의 설치 안내를 참고하세요.
- **지금 백업에서 "다른 백업 작업이 실행 중입니다"라고 표시됨:** 다른 dsh 창이나 복구 콘솔에서 작업이 실행 중입니다(둘은 백업 폴더의 잠금 파일 `.composer-plus.lock`을 함께 씁니다). 작업이 끝날 때까지 기다리세요. 실행 중인 작업이 없으면, 다음에 클릭할 때 종료된 프로세스의 잠금을 넘겨받습니다.
- **복구 콘솔에 "dsh is running"이라고 표시됨:** 먼저 dsh를 종료하세요. dsh가 정말 닫혀 있다면, 메시지에 나온 파일은 비정상 종료로 남은 것입니다. 그 파일을 삭제하고 다시 시도하세요.
- **복원 후 dsh가 시작되지 않거나 플러그인이 없음:** 프로필의 플러그인 패키지를 다시 설치해야 합니다. 복구 콘솔이 복원 후에 이를 제안합니다. 또는 콘솔이 나열하는 `$DSH_HOME/profiles/` 아래의 각 폴더에서 `pnpm install`을 실행하세요. vault에 없던 비밀 값(다른 컴퓨터)은 다시 입력해야 합니다. 콘솔이 그 목록을 보여 줍니다.

- **목표 계속**은 라운드가 끝나고 목표가 여전히 활성 상태이며 실행 중인 턴이 없을 때만 목표를 다시 준비합니다. 새 이벤트를 만들지 않는 라운드는 몇 번의 시도 후 중지됩니다. 기본값은 켜져 있으며 호스트가 goal-continue.json에 보관합니다.

## 제한 사항

각 기능의 알려진 제한 사항은 별도 페이지에 있습니다: [제한 사항](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/limits/ko.md).

## 자주 묻는 질문

### 병합한 뒤에도 작업 트리가 남는 이유는 무엇인가요?

**병합된 작업 트리 정리** — 기본값은 꺼짐입니다. 켠 후 Composer Plus가 만든 작업 트리와 로컬 브랜치만 대상입니다. 브랜치에 새 커밋이 생기고 이후 마지막 커밋이 체크아웃된 main 기록에 포함되면 변경 사항이 없는 작업 트리와 브랜치를 자동으로 제거합니다. 로컬 복구 사본은 남습니다. 스쿼시 병합 시 마지막 커밋이 main 기록에 없을 수 있습니다. 사용 중이거나 로컬 파일이 있거나 생성 주체가 불분명해도 정리가 차단될 수 있습니다. 원격 브랜치와 셸 권한을 변경하지 않으며 모델을 호출하지 않습니다.

### 다시 시작한 후 작업이 차단되는 이유는 무엇인가요?

동작이 적용되었는지 확인할 수 없으면 dsh가 재실행을 차단합니다. 먼저 기록과 대상 채팅 또는 작업을 확인하세요. 작업 생성에는 활성화된 PDOS와 루트가 일치하는 프로젝트가 정확히 하나 필요합니다. 영구 작업을 켜도 새 프롬프트가 승인되지 않습니다.

### 자동 시작을 켰는데 dsh가 바로 열리지 않는 이유는 무엇인가요?

다음 로그인부터 적용됩니다. 다른 인스턴스가 즉시 실행되지는 않습니다.

### 감시 규칙이 동작을 건너뛴 이유는 무엇인가요?

중지 시간대, 실행 시간대, 남은 횟수를 확인하세요. 작업 공간, 출처, 키, 이벤트가 같으면 실패해도 한 번만 계산합니다. 작업 생성에는 활성화된 PDOS와 루트가 같은 프로젝트가 정확히 하나 필요합니다. 계획 수립은 새 채팅에서 `/plan`이 성공한 뒤에만 변경 없이 계획을 제안하도록 요청합니다.

**Damon 패널에서 이전 항목이 보이지 않는 이유는 무엇인가요?** 모든 프로젝트를 선택하면 프로젝트가 지정되지 않은 이전 항목을 보고 전체 승인 요청을 처리할 수 있습니다. 보드와 Damon은 프로젝트 선택을 공유합니다. 선택한 프로젝트가 삭제되면 다른 프로젝트나 모든 프로젝트를 직접 선택할 때까지 보드가 비어 있고 새 작업을 만들 수 없습니다. 오늘은 보드의 선택을 따릅니다. 소속이 불분명한 작업은 모든 프로젝트에서 확인하세요.

### PDOS가 재시도를 막는 이유는 무엇인가요?

전송 여부가 불분명하면 연결된 채팅을 먼저 확인하세요. 요청이 도착했을 수 있습니다. 재시도하려면 최근 실행에서 검사 실패가 기록되고 에이전트가 실행 중이지 않아야 합니다. 자율 수준 3 이상에서 PDOS는 준비된 작업을 즉시 확인하고 차단된 작업을 건너뛰며 독립된 프로젝트 폴더에서 최대 두 작업을 동시에 자동 시작할 수 있습니다. 같거나 중첩된 폴더에서는 순서대로 실행합니다.

### 작업이 왜 대기열에 남아 있나요?

데스크톱에서 ‘자동 대기열 검토’를 켜진 상태(기본값)로 두고 프로젝트로 필터링한 뒤 입력란을 비워 두세요. 본인에게 할당된 적격 카드에서 ‘어시스턴트에게 넘기기’를 선택하고 2분간 유효한 권한이 만료되기 전에 초안을 그대로 보내세요. Damon의 추가 응답이나 별도의 시작 승인 없이 프로젝트 채팅이 바로 시작됩니다. 직접 입력한 명령과 모델의 도구 권한은 바뀌지 않습니다. 채팅은 읽기 전용 제한을 유지하고 승인을 요청합니다(ask). 권한이 만료되거나 요청이 실패하면 다시 시도하기 전에 작업을 확인하세요. Tether는 일반 채팅으로 초안을 보냅니다.

켜져 있는 동안 Damon의 새 대상 항목은 알림 없이 자동으로 대기열에 들어갑니다. 배치는 최대 8개의 정확한 작업을 시작하며(프로젝트는 branch:true가 있는 chat_new, 미할당은 subagent), 대기열이 정확히 승인한 호출에 대해 Composer Plus 자체 확인 카드만 건너뜁니다. 라이브 배포처럼 보이는 항목은 제외되며 여전히 명시적 승인이 필요합니다. 프로젝트가 있으면 `Queue: [workspaceId] title` 형식으로 작업 공간 ID와 정확한 제목을 보내세요. 미지정 항목은 `Queue: title` 형식을 사용하세요. 다른 프로젝트에 같은 제목이 있으면 작업 공간을 지정하세요. 대상이 모호하면 건너뜁니다. 대상 작업마다 시작을 최대 한 번 시도합니다. dsh 승인은 그대로 적용됩니다. 시작 시도가 완료를 뜻하지 않습니다. 검토를 중지하면 대기열은 비워지지만 이미 시작한 작업은 되돌리지 않습니다.

**DeepSeek Harness에 변경 사항 / git diff 패널을 추가하려면 어떻게 하나요?** `dsh-composer-plus`를 설치한 뒤 오른쪽 사이드바 → `+` → **변경 사항**을 여세요.

**dsh가 Tinder 카드를 넘기듯 내 프로젝트에 맞는 기능을 제안할 수 있나요?** 네. 오른쪽 사이드바 → `+` → **기능 아이디어** → **기능 제안**. 오른쪽으로 스와이프하면 그 기능을 계획하는 새 채팅이 시작되고, **▶ 바로 구현**을 클릭하면 계획 없이 그 기능을 바로 구현하는 채팅이 시작되며, 왼쪽으로 스와이프하면 건너뜁니다.

**dsh 사이드바 검색이 제목뿐 아니라 메시지 속 단어로도 채팅을 찾을 수 있나요?** 네, **내용 검색**(기본적으로 켜짐)으로 가능합니다. 플러그인을 설치한 뒤 dsh를 한 번 다시 시작하고, **작업 공간** 옆의 돋보기를 쓰세요. 일치하는 채팅에는 그 단어 주변의 텍스트가 표시됩니다.

**OpenCode나 Claude Code처럼 턴을 되돌리고 프롬프트를 고칠 수 있나요?** 네, **턴 되돌리기**로 가능합니다. 메시지의 **↶** 버튼을 클릭하고 **채팅과 파일**을 선택하세요. 그다음 입력란에 돌아온 텍스트를 고쳐서 보내세요.

**채팅을 보관하는 대신 삭제할 수 있나요?** 네, **채팅 삭제**로 가능합니다: **…** → **삭제…**. 기록은 휴지통으로 가므로 실수해도 되돌릴 수 있습니다.

**채팅이 어느 프로젝트에 속하는지 어떻게 알 수 있나요?** 입력란 아래 줄을 보세요. **입력창에 프로젝트 이름**(기본적으로 켜짐)이 켜져 있으면 그 줄이 프로젝트 이름으로 시작합니다. 포인터를 올리면 폴더 경로가 보입니다.

**dsh 입력란에서 ↑/↓ 메시지 기록을 쓰려면 어떻게 하나요?** 이 플러그인을 설치하세요. 빈 입력란에서 `↑` / `↓`로 보낸 메시지를 차례로 불러옵니다. dsh 0.2.3 이상에서는 dsh가 `↑` / `↓`로 이전 메시지를 직접 불러오므로 거기서는 **입력 기록**이 기본적으로 꺼져 있습니다. Composer Plus가 이 키를 처리하기를 원할 때만 **설정 → Composer Plus**에서 켜세요.

**"continue"를 입력하지 않고 중지되거나 실패한 dsh 턴을 이어 가려면 어떻게 하나요?** 이 플러그인을 쓰면 턴이 중지되거나, 실패하거나, 중간에 끊긴 뒤 보내기 버튼이 **▶**로 바뀝니다. 한 번 클릭하면 턴이 이어집니다.

**dsh를 종료했다가 다시 열면 실행 중이던 채팅이 이어지나요?** 저절로 이어지지는 않습니다. dsh는 이런 턴을 중단됨으로 표시하고 기다립니다(목표도 `/goal resume`을 기다립니다). **설정 → Composer Plus → 재시작 후 이어서 실행**은 기본값이 켜짐입니다. 그러면 dsh를 종료할 때 작업 중이던 채팅이 다음 시작 때 자동으로 이어집니다. 이 동작을 막으려면 그곳에서 끄세요.

**예측은 어떤 모델이 쓰나요?** **설정 → Composer Plus → 다음 메시지 예측 → 모델**에서 고른 모델입니다. 이 목록은 dsh 자체의 모델 목록입니다. **dsh 기본값**은 dsh의 기본 모델을 따릅니다. dsh 목록에서 고른 모델이 사라지면 예측은 기본 모델을 씁니다. **입력 중 자동 완성**에는 전용 **모델** 메뉴가 있습니다. **다음 메시지 예측과 같음**(기본값)은 예측의 모델을 따르고, 다른 모델을 고르면 그 모델은 자동 완성에만 사용됩니다. dsh 목록에서 그 모델이 사라지면 자동 완성은 예측의 모델을 씁니다.

**Roo Code나 Augment의 Enhance prompt 버튼처럼, 보내기 전에 dsh가 프롬프트를 개선할 수 있나요?** 네, **프롬프트 개선**(기본적으로 켜짐)으로 가능합니다. 대략적인 요청을 입력하고 모델 메뉴 옆의 요술봉을 클릭하세요. 이 채팅과 프로젝트를 컨텍스트로 삼아 사용 언어 그대로 텍스트를 다시 쓰며, 보내지는 않습니다. `Cmd/Ctrl+Z` 또는 **개선 실행 취소**로 원래 텍스트를 되돌립니다. 모델은 **설정 → Composer Plus → 프롬프트 개선 → 모델**에서 고르세요.

**loop engineering의 검증 루프처럼, 에이전트가 자기 작업을 스스로 완료로 표시하지 못하게 할 수 있나요?** 네, **목표 확인**(기본적으로 켜짐)으로 가능합니다. `/goal`로 목표를 시작하세요. 에이전트가 목표를 완료했다고 하면 프로젝트의 테스트가 실행되고, 독립적인 모델 호출이 채팅과 비교해 목표를 확인합니다. 둘 중 하나라도 실패하면 목표는 열린 상태로 남고 에이전트가 이유를 읽습니다. 목표 아래의 **목표 확인** 행에 있는 **편집**으로 직접 테스트 명령, 시간 제한, 토큰 제한을 정하세요.

**DS Bot의 메모리처럼 에이전트가 채팅이 바뀌어도 내 선호를 기억할 수 있나요?** 기본값은 켜짐입니다(어시스턴트가 여기에 메모를 저장합니다). **설정 → Composer Plus**에서 끌 수 있습니다. 한 번 끄면 계속 꺼진 상태로 유지됩니다. **자동 메모리 제안** 기능은 턴이 완료된 뒤 메모를 저장할 수 있습니다. 새 채팅은 저장된 프로젝트 메모를 읽습니다. 에이전트에게 무언가를 기억하라고 하면 바로 저장합니다. 메모를 보거나 바꾸려면 같은 줄의 **메모리 열기**를 누르고 바꿀 내용을 적으세요.

**제가 또는 AI가 메모리를 잘못 바꿨습니다. 이전 메모를 되돌릴 수 있나요?** 네, **메모리 버전 기록**(기본으로 켜짐)으로 할 수 있습니다. **메모리 열기** 에서 프로젝트를 선택한 다음 **기록** 을 누르세요. 변경 전 버전을 선택해 무엇이 돌아오는지 확인한 뒤 **복원** 을 누르세요.

**프로젝트 메모리를 팀이나 다른 에이전트 도구와 공유할 수 있나요?** 네, **메모리를 AGENTS.md로 내보내기**(기본으로 켜짐)로 할 수 있습니다. **메모리 열기** 에서 프로젝트를 선택한 다음 **AGENTS.md로 내보내기** 를 누르세요. diff를 확인하고 **AGENTS.md 쓰기** 를 누른 뒤 파일을 커밋하세요.

**AI가 긴 채팅에서 무엇을 남길지 제안할 수 있나요?** **자동 메모리 제안** 기본값은 켜짐입니다. 프로젝트 메모리가 켜져 있어야 합니다. 턴이 완료될 때마다 채팅 자체의 모델이 사용자가 쓴 새 메시지를 읽고 오래 유지할 메모를 최대 10개까지 스스로 저장합니다. 창이 열리지 않고 질문도 나오지 않습니다. 각 메모에는 원래 채팅과 메시지의 링크가 있습니다. 새 메모는 먼저 시험 중 상태입니다(**메모리 열기** 에 **시험 중** 으로 표시). 이후 채팅의 프롬프트와 `AGENTS.md`에는 들어가지 않지만 에이전트가 `memory_recall`로 찾습니다. 다른 채팅이나 다른 날에 같은 내용을 다시 말하면 오래 유지되는 메모가 됩니다. 앞으로의 규칙(예: "지금부터")은 바로 오래 유지됩니다. 시험 중인 메모가 틀렸다고 말하면 그 메모는 삭제됩니다. 메모를 보거나 고치거나 삭제하려면 **메모리 열기** 를 사용하세요. 이 기능은 설정 → Composer Plus에서 끌 수 있습니다.

**모든 채팅을 칸반 보드로 보고 거기서 새 채팅을 시작할 수 있나요?** 네, **작업 보드**(기본적으로 켜짐)로 가능합니다. 왼쪽 사이드바에서 여세요. 각 채팅은 **진행 중**, **검토**(사용자를 기다림) 또는 **완료**에 있는 카드입니다. **새 작업**은 프로젝트에서 dsh의 새 채팅을 열고, 첫 메시지를 보내면 보드로 돌아옵니다. 주황색 카드에서 **답변**을 클릭하면 채팅을 열지 않고 답할 수 있습니다. **완료**의 **모두 빼기**는 먼저 확인을 묻고, 읽은 끝난 카드를 보드에서 뺍니다. **실행 취소**와 **뺀 카드 (N)**로 카드를 되돌릴 수 있으며, 채팅은 dsh에 남습니다.

**알림을 주고 다른 채팅도 관리해 주는 개인 어시스턴트 채팅을 쓸 수 있나요?** 네, **어시스턴트**(기본적으로 켜짐)로 가능합니다. 왼쪽 사이드바에서 Damon을 클릭하세요. dsh의 예약 작업으로 미리 알림을 설정하고, 웹을 검색하고, 채팅을 나열하고 읽습니다. 채팅에 메시지를 보내거나 채팅을 시작, 중지, 보관하는 일은 사용자가 승인한 뒤에만 합니다. 예외는 두 가지입니다. **자동 대기열 검토**(기본값: 켜짐)는 대기열의 작업을 스스로 시작하고, dsh의 자동 검토 접근 모드에서는 자동 검토가 결정합니다. 프로필은 그 프로젝트 메모리에 “profil” 주제로 저장해 두세요.

**어시스턴트가 채팅 목록에서 빠져 봇처럼 일할 수 있나요?** 네. **채팅과 분리된 어시스턴트**는 어시스턴트 채팅을 사이드바 목록에서 빼고 그 상태를 Damon 행에 보여 줍니다(사용자를 기다리는 동안 주황색). **어시스턴트는 메시지만**은 작업 단계를 숨깁니다. **항상 여유 있는 어시스턴트**는 더 긴 단계를 모두 백그라운드 하위 에이전트에 넘기게 하므로, 어시스턴트가 바로 답합니다. **어시스턴트의 채팅 소식**(기본적으로 켜짐, 토큰을 씀)은 다른 채팅이 끝나거나, 실패하거나, 사용자를 기다릴 때 어시스턴트가 알려 주게 합니다. **설정 → Composer Plus**에서 끌 수 있습니다. 기본값(**자동화만**)에서는 예약 작업이 시작한 턴만(사용자가 시작한 채팅 안의 턴도 포함), 하위 에이전트가 보고하듯이 그 턴이 끝날 때마다 알려 줍니다. 모든 채팅의 소식을 받으려면 **알림 대상**에서 **모든 채팅**을 고르세요.

**dsh-backup처럼 dsh에서 채팅과 설정을 백업할 수 있나요?** 네. **설정 → Composer Plus → 백업 → 지금 백업**을 사용하세요. 같은 아카이브 형식으로 `~/.dsh/backups`에 씁니다. dsh를 닫은 상태에서 `~/Desktop/dsh-backups` 폴더 전체(dsh-backup이 비밀 값을 두는 `vault/` 폴더 포함)를 [백업의 제한 사항](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/limits/ko.md)에 나온 대로 `~/.dsh/backups`로 옮기면 dsh-backup의 아카이브도 표시되고 복원할 수 있습니다. 그런 다음 dsh-backup을 삭제하세요. dsh-backup은 dsh 홈 전체를 아카이브하므로 그 아카이브에 Composer Plus 아카이브도 모두 들어가게 됩니다. 정해진 일정으로 백업하려면 **자동 백업**을 켜세요.

**dsh가 더 이상 시작되지 않습니다. 백업을 어떻게 복원하나요?** 백업 폴더 `~/.dsh/backups`를 열고(숨김 폴더입니다. Finder에서는 이동 → 폴더로 이동을 선택하고 `~/.dsh/backups`를 입력하세요. Windows에서는 파일 탐색기 주소 표시줄에 `%USERPROFILE%\.dsh\backups`를 입력하세요) `Composer Plus Rescue.command`를 더블클릭하세요(Linux: `composer-plus-rescue.sh`, Windows: `Composer Plus Rescue.cmd`). `3) Restore a backup`을 선택하고, 백업 하나를 고른 뒤 `RESTORE`를 입력하세요. dsh 없이도 작동합니다.

**dsh를 새 컴퓨터로 옮기려면 어떻게 하나요?** 기존 컴퓨터에서: 백업 옆에 있는 **백업** → **다른 컴퓨터용**. 그 폴더를 새 컴퓨터에 복사하고, 그곳에 dsh를 설치한 뒤 종료하세요. 그다음 복사한 폴더에서 `Composer Plus Rescue`를 열고 복원하세요. API 키는 다시 입력하세요(API 키는 기존 컴퓨터에 남습니다).

**비정상 종료 후 채팅이 열리지 않습니다. 복구할 수 있나요?** **설정 → Composer Plus → 세션 로그 점검 → 세션 로그 검사**. 손상된 채팅은 **백업에서 복구**로 최신 백업에서 되돌릴 수 있습니다(그 백업 이후의 메시지는 사라집니다).

**dsh에서 대기 중인 메시지의 순서를 바꾸려면 어떻게 하나요?** 대기 중인 메시지의 ⠿ 핸들을 끌거나, 핸들에 포커스를 두고 `↑` / `↓`를 누르세요.

**대기 중인 메시지의 오타를 고치려면 어떻게 하나요?** 대기열에서 메시지를 두 번 클릭하고, 텍스트를 고친 뒤 `Enter`를 누르세요(`Esc`는 취소). 메시지는 대기열에서 제자리를 유지합니다. 그곳에서 이미지와 파일을 제거하거나 새로 추가할 수도 있습니다.

**프로젝트의 읽지 않음 점을 한 번에 모두 지우려면 어떻게 하나요?** 사이드바 → 프로젝트의 **…** 버튼 → **모두 읽음으로 표시**.

**긴 채팅의 메시지 하나에 링크할 수 있나요?** 네. 메시지 위에 포인터를 올리고 **🔗**를 클릭하세요. 그 링크를 채팅에서 보내세요. dsh 0.2.1 이상에서는 링크를 클릭하면 그 메시지 위치에서 채팅이 열립니다.

**실수로 턴을 되돌렸습니다. 다시 살릴 수 있나요?** 네. 되돌린 직후 입력란 위의 **다시 실행**을 쓰세요. 되돌리기 직전 시점부터 같은 메시지로 새 채팅을 시작하고, **채팅과 파일**로 되돌렸다면 파일도 다시 돌려놓습니다.

**어떤 채팅이 이 파일을 변경했나요?** 오른쪽 사이드바 → **변경 사항** → 파일의 **…** → **이 파일을 변경한 채팅**. 행을 클릭하면 변경을 만든 요청 위치에서 그 채팅이 열립니다.

**긴 채팅 하나 안에서 검색할 수 있나요?** 네. 채팅에서 Mac에서는 `Cmd+F`(Windows와 Linux에서는 `Ctrl+F`)를 누르세요. **채팅에서 찾기**가 모든 일치 항목을 강조 표시하고, `Enter`와 `Shift+Enter`로 그 사이를 이동합니다.

**한 채팅이 바꾼 파일만 보려면 어떻게 하나요?** 오른쪽 사이드바 → **변경 사항** → **이 채팅**. 공백만 바뀐 변경을 숨기려면 **␣**를 클릭하세요.

**에이전트가 `npm publish`나 `git push --force`를 실행하지 못하게 하려면 어떻게 하나요?** **설정 → Composer Plus → 차단된 명령**에서 `npm publish`를 입력하고 **차단** 또는 **먼저 묻기**를 고른 뒤 **추가**를 클릭하세요. **차단**은 명령을 거부하고 에이전트가 사용자에게 묻습니다. **먼저 묻기**는 매번 승인 카드를 표시합니다. 보호된 파일은 에이전트의 파일 도구를, 차단된 명령은 셸 명령을 다룹니다.

**도구 호출을 거부한 이유를 에이전트에게 알려 줄 수 있나요?** 네, **메모와 함께 거부**(기본적으로 켜짐)로 가능합니다. 승인 카드에서 **메모와 함께 거부…**를 클릭하고, 이유나 대신 할 일을 쓴 다음 **거부**를 클릭하세요. 에이전트는 같은 턴에서 거부와 메모를 함께 읽습니다.

**채팅에 쓰지 않고 비밀번호나 토큰을 에이전트에게 주려면?** **비밀 값 입력**(기본적으로 켜짐)을 사용하세요. 에이전트에게 `request_secret`을 사용하라고 하거나 에이전트가 요청할 때까지 기다리세요. 도구 행의 카드에 값을 입력하고 **저장**을 클릭하세요. 에이전트는 값이 담긴 파일의 경로만 받고, 파일은 턴이 끝나면 삭제됩니다. 하위 에이전트와, Damon이 시작했거나 맡긴 작업을 하는 채팅에는 카드가 표시되지 않으며, 에이전트는 필요한 비밀 값을 상위 에이전트(상위 에이전트가 사용자에게 묻습니다)나 Damon(Damon이 사용자에게 묻습니다)에게 알립니다.

**메시지 전체나 일부를 인용하려면 어떻게 하나요?** **답장에 인용** 내 메시지나 AI의 최종 답변 아래에 있는 인용 버튼을 누르면 커서 위치에 전체 텍스트가 삽입됩니다. 일부만 선택한 뒤 인용을 누르거나 마우스 오른쪽 버튼으로 클릭해 복사하기 또는 인용을 선택하세요.

**휠을 돌리면 확대되지 않고 목록이 움직이는 이유는 무엇인가요?** 긴 목록을 스크롤하면 다른 카드가 보입니다. 배경에서 휠을 돌리거나 + 및 − 키로 확대하거나 축소하세요.

**파일의 정확한 줄을 에이전트에게 보여 주려면?** 오른쪽 사이드바에서 파일을 열고(**작업 공간 파일**) 줄을 선택한 다음 선택 영역 위의 **인용**을 클릭하세요(**파일 미리 보기에서 인용**, 기본적으로 켜짐). 입력란에 경로와 줄 번호(예: `src/login.js:2-3`), 그리고 코드 블록으로 된 줄이 들어갑니다. 그 아래에 질문을 쓰면 됩니다.

**에이전트를 멈추지 않고 작업 중에 질문할 수 있나요?** 질문을 입력하고 입력란의 **사이드 채팅에서 질문**을 클릭하세요(**사이드 채팅**, 기본적으로 켜짐). 채팅의 읽기 전용 복사본이 답하고, 채팅은 계속 작업합니다. 사이드 채팅에서 **가져오기**를 누르면 답변이 채팅 입력란에 들어갑니다.

**에이전트에게 diff에서 무엇을 바꿀지 알려 주려면?** **변경 사항 패널**에서 파일의 diff를 열고 줄의 **+**를 클릭해 메모를 쓰세요(**diff 메모**, 기본적으로 켜짐). 그런 다음 **입력란으로 보내기**를 클릭하면 메모가 파일, 줄 번호, 줄과 함께 입력란에 들어갑니다.

**한 채팅에서 자동 검토가 같은 도구를 계속 묻지 않게 하려면 어떻게 하나요?** 승인 카드에서 **이 채팅에서 허용**을 클릭하세요. 이 허용은 그 채팅의 그 도구에만 적용되며, 기본값은 1시간입니다. 헤더 칩에서 취소할 수 있습니다. 시간은 **설정 → Composer Plus → 이 채팅에서 허용**에서 바꿉니다.

**iPhone을 잃어버렸습니다. 그 iPhone이 Mac에 접속하지 못하게 하려면 어떻게 하나요?** 사이드바 왼쪽 아래의 **모바일 연결**을 클릭하고, 그 iPhone 옆의 **Remove**를 클릭하세요. 그 iPhone의 키는 즉시 작동을 멈춥니다. 다시 연결하려면 Mac에서 승인하는 새 페어링이 필요합니다.

**다른 Mac의 채팅을 이 Mac에서 이어 가려면 어떻게 하나요?** 다른 Mac에서 **설정 → Composer Plus → 원격 컴퓨터**와 **다른 컴퓨터에서 이 Mac 열기 허용**을 켜고, **페어링 링크 만들기**를 클릭한 뒤 링크를 복사하세요(예: AirDrop이나 메모로 나에게 보내세요). 이 Mac에서도 **원격 컴퓨터**를 켜고, 왼쪽 사이드바의 선택 메뉴(브랜드 이름 아래, **새 세션** 위)에서 **컴퓨터 추가…** 항목을 고른 뒤 링크를 붙여 넣고, **이름**을 입력하고 **연결**을 클릭하세요. 그다음 다른 Mac에서 **승인**을 클릭하세요. 이후에는 선택 메뉴에서 그 컴퓨터의 이름을 클릭하면 됩니다. 그 컴퓨터가 이 창을 채웁니다. 돌아오려면 같은 위치에서 **이 Mac**을 클릭하세요. 그동안 이 Mac의 채팅은 계속 실행됩니다.

**Face ID로 Tether를 잠글 수 있나요?** 네. Tether에서 "Settings → Privacy → Lock with Face ID"를 켜세요. 그러면 Tether를 열 때와 Tether로 돌아올 때 Face ID(또는 암호)를 요구합니다.

**dsh 사이드바에 오늘 사용한 프로젝트만 표시하려면 어떻게 하나요?** 사이드바 → 보기 옵션(슬라이더 아이콘) → **최근 2시간 내 활성**. 모든 프로젝트를 다시 보려면 이 옵션을 다시 선택하세요.

**dsh에서 프로젝트 폴더 경로를 복사하려면 어떻게 하나요?** 사이드바에서 프로젝트를 마우스 오른쪽 버튼으로 클릭 → **경로 복사**.

**dsh 사이드바에서 프로젝트를 맨 위에 두려면 어떻게 하나요?** 사이드바에서 프로젝트를 마우스 오른쪽 버튼으로 클릭 → **프로젝트 고정**. 고정된 프로젝트는 모두 고정되지 않은 모든 프로젝트와 그룹보다 위에 표시됩니다(**작업 공간 트리**에서 그룹 안의 고정된 프로젝트는 그룹 안에서도 맨 앞에 남고, 맨 위 복제본에는 그룹 이름이 붙습니다). **프로젝트 고정 해제**를 선택하면 원래 자리로 돌아갑니다. dsh 0.2.0과 0.2.1에서는 마우스 오른쪽 버튼을 클릭하거나 Shift+F10을 눌러 Composer Plus 메뉴를 여세요. 0.2.2부터는 dsh의 기본 프로젝트 메뉴를 사용합니다(… 버튼으로도 열 수 있습니다). **어시스턴트 상태 패널**을 켜면 맨 위 복제본에도 프로젝트 대화 버튼이 표시됩니다.

**dsh 사이드바의 모든 프로젝트를 한 번에 접으려면 어떻게 하나요?** 보기 옵션(슬라이더 아이콘) 옆의 접기 버튼을 클릭하세요. 이 버튼은 열린 프로젝트가 하나 이상 있을 때 표시됩니다.

**dsh 작업이 끝나거나 승인이 필요할 때 macOS / Windows 알림을 받으려면 어떻게 하나요?** **백그라운드 알림**을 켜 두세요(기본값). 그리고 OS 설정에서 DeepSeek Harness의 알림을 허용하세요.

**dsh가 질문하는 채팅을 스스로 열 수 있나요?** 네, **유휴 상태일 때 대기 중인 채팅 열기**(기본으로 켜짐)를 사용하세요. 채팅이 답변, 승인, 계획 검토를 기다리고 있을 때 30초 동안 dsh를 사용하지 않으면 dsh가 그 채팅을 엽니다. 아직 읽지 않은 턴을 마친 채팅(초록색 점)도 주황색 채팅 다음에 같은 방식으로 열립니다. 입력하거나 스크롤하거나 마우스를 움직이는 동안에는 기다립니다.

**나를 기다리는 다음 채팅으로 바로 이동할 수 있나요?** 네, **다음 대기 중인 채팅**(기본값 켜짐)을 사용하세요. `Cmd+Shift+E`(Windows와 Linux에서는 `Ctrl+Shift+E`)를 누르거나 사이드바 헤더에 있는 숫자 버튼을 클릭합니다. 질문을 하거나 승인을 기다리는 채팅이 먼저이고, 그다음은 아직 읽지 않은 턴을 마친 채팅입니다.

**에이전트의 선택지에 클릭 한 번으로 답할 수 있나요?** 네, **선택지 버튼**(기본값 켜짐)을 사용하세요. 답변이 "선택지" 목록으로 끝나면 그 아래의 버튼을 클릭하세요. 버튼은 "Option N: …"을 내 메시지로 보냅니다. 에이전트의 질문 카드에서는 1–9 키를 누르세요.

**에이전트의 승인 문장을 입력하지 않고 보낼 수 있나요?** 네, **승인 버튼**(기본값 켜짐)을 사용하세요. 에이전트가 서면 승인이 필요하면 문장을 `onay` 블록에 씁니다. 답변 아래의 **승인** 을 클릭하면 그 문장이 그대로 내 메시지로 전송되어 자동 검토가 내 메시지로 봅니다. 한 답변에는 `onay` 블록이 최대 5개까지 있습니다. 안전한 문장이 두 개 이상이면 각 문장이 체크박스가 되며 처음에는 모두 선택되어 있습니다. 한 번 클릭하면 선택한 문장만 한 메시지로 보내고, 각 문장에 자신의 `onay-jetonu` 줄이 붙습니다. 토큰을 포함한 전체 메시지는 최대 500자입니다. 선택이 없거나 선택이 잘못되었거나 이 한도를 넘으면 전송이 꺼지고 짧은 안내가 이유를 말합니다. 안전한 블록이 하나뿐이면 예전 버튼을 유지합니다. 운영 배포, 운영 데이터베이스 또는 SAP 쓰기, 릴리스 또는 게시, 삭제, 개인에게 보내는 메시지는 별도의 블록과 버튼을 유지합니다. 묶는 규칙은 어휘 기반이라 의도적으로 넓으므로 불확실한 문장도 따로 남습니다. 한계: 로컬 자동 검토의 토큰 판독기는 사람이 입력한 메시지에서 토큰 줄을 한 줄만 받습니다. 생성된 토큰은 사람이 입력한 메시지에서 나온 것이 아니므로 검토자의 수용 여부는 확인되지 않았고 `NOT FOUND`가 나올 수 있습니다.

**DeepSeek Harness 인터페이스를 터키어, 스페인어, 일본어 등으로 바꾸려면 어떻게 하나요?** 설정 → Composer Plus → **애플리케이션 언어**.

**iPhone에서 dsh를 쓰려면 어떻게 하나요?** `tether/ios`에서 Tether 앱을 빌드하세요(Xcode). **설정 → Composer Plus → 모바일 연결(iPhone)**을 켜고, 왼쪽 아래의 **모바일 연결**을 클릭하세요. QR 코드를 스캔하고(iPhone 카메라 또는 Tether의 **Scan code**), **Connect**를 탭한 뒤 **Approve**를 클릭하세요. 집 밖에서는 두 기기 모두에서 Tailscale을 쓰세요.

**새 세션를 항상 같은 프로젝트에서 열려면 어떻게 하나요?** 설정 → Composer Plus → **새 세션의 기본 작업 공간** → **새 세션을 열 위치** → 프로젝트를 선택합니다. 다른 프로젝트 옆의 `+`는 계속 그 프로젝트를 엽니다.

**한 프로젝트의 여러 기능을 각각 자기 브랜치에서 동시에 진행하려면 어떻게 하나요?** **채팅별 브랜치**를 쓰세요. 새 채팅 화면의 브랜치 버튼에는 기본으로 **새 브랜치**가 표시됩니다. 첫 메시지를 보내세요. 채팅마다 자체 브랜치와 worktree 폴더가 생기고, `.worktreeinclude`에 나열되어 있으면 `.env`와 `node_modules`도 함께 복사됩니다. 채팅 헤더에 현재 브랜치가 표시됩니다.

**사이드바에 프로젝트의 각 브랜치를 보여 주고, 에이전트가 브랜치를 만들면 채팅을 옮길 수 있나요?** 네, **작업 공간 트리의 브랜치**(기본값은 꺼짐)으로 가능합니다. 설정 → Composer Plus에서 켜고, dsh의 **보기 옵션** → **작업 공간 트리**를 선택하세요. `<project>/.worktrees/`에 worktree가 있는 각 브랜치가 해당 프로젝트 안에 표시됩니다. 프로젝트 폴더의 에이전트에게 브랜치를 만들고 거기서 작업하라고 요청했을 때 폴더에 커밋되지 않은 변경이 없으면, 채팅이 저절로 그 브랜치로 옮겨집니다. 브랜치의 폴더를 삭제하면 목록에서 사라지고, 그 채팅은 **그룹 없음**로 이동합니다.

**iPhone에서 사진을 보낼 수 있나요?** 네. Tether 채팅에서 메시지 입력란 옆의 **+** → Camera, Photos(최대 4장) 또는 Paste image를 탭하세요. 사진은 메시지의 첨부 파일로 Mac의 채팅에 전달되므로 모델이 볼 수 있습니다.

**dsh가 모델에 다시 묻지 않고 다음 명령을 실행할 수 있나요?** 네, **계획된 단계**(기본적으로 켜짐)를 사용하세요. 설정 → Composer Plus에서 끌 수 있습니다. 그러면 모델이 조건과 함께 다음 명령을 계획할 수 있고(예: “빌드가 통과하면 테스트 실행”), 결과가 조건을 충족하면 Composer Plus가 새 모델 호출 없이 그 단계를 실행합니다. 승인과 샌드박스는 그대로입니다.

**에이전트가 작업 도중에 더 강한 모델에 물어볼 수 있나요?** 네, **어드바이저 모델**(기본적으로 꺼짐)을 사용하세요. 설정 → Composer Plus에서 켜고 **모델**을 고르세요. 그러면 에이전트가 판단하기 어려운 지점에서 `advisor` 도구를 호출할 수 있고, 고른 모델이 채팅을 읽고 같은 턴 안에 답합니다. 채팅마다 사용 횟수는 적습니다(기본 3회).

**터키어 스킬은 어디에서 오고, 제거할 수 있나요?** GitHub의 [yucezerey/turkish-anti-ai-skill](https://github.com/yucezerey/turkish-anti-ai-skill)(MIT)에서 옵니다. Composer Plus는 **애플리케이션 언어**가 Türkçe일 때만 설치하고, Markdown 파일만 남기며, 스크립트는 실행하지 않습니다. 제거하려면 설정 → Composer Plus에서 **터키어 스킬 팩**을 끄세요. 스킬과 내려받은 사본이 바로 삭제됩니다.

**Composer Plus의 버그를 보고하거나 기능을 요청하려면 어떻게 하나요?** 설정 → Composer Plus → **이슈 보고…**(또는 채팅의 **…** 메뉴 → **Composer Plus 이슈 보고…**). 유형을 고르고, 자신의 언어로 설명한 뒤 **초안 쓰기**를 클릭하세요. 영어 초안을 확인한 다음 **이슈 열기**를 클릭하세요.

**에이전트가 지저분한 코드베이스를 어떻게 정리하나요?** 채팅에 `/untangle-codebase`를 입력하세요(**코드베이스 정리**, 기본적으로 켜짐). 원하면 영역을 덧붙일 수 있습니다(예: `/untangle-codebase src/api`). 에이전트는 먼저 복사된 코드, 숨은 결합, 불필요한 래퍼, 죽은 코드, 특수 처리를 나열한 뒤, 목표로 수정하고 하위 에이전트로 다시 확인합니다. 작업이 별도 브랜치에 남도록 **채팅별 브랜치** 채팅에서 시작하세요.

**데스크톱 앱에서도 작동하나요?** 네. 설정 → 플러그인 → **플러그인 추가** → `dsh-composer-plus`. dsh 0.2.2-rc.5, 0.2.3-alpha.2, 0.2.3-alpha.3, 0.3.0-rc.2, 0.3.0-rc.5, 0.4.0-alpha.1(웹)에서 테스트했습니다. 데스크톱 앱은 이 버전에서 테스트하지 않았습니다.

**Composer Plus가 프로젝트의 지침 파일을 검사하나요?** 네, **지침 파일 검사**(기본값: 꺼짐)로 검사합니다. **설정 → Composer Plus**에서 켜고 프로젝트를 고르세요. 루트의 `AGENTS.md`, `CLAUDE.md`, `AGENTS.local.md`, `CLAUDE.local.md`를 읽고, 파일에 적힌 명령은 실행하지 않습니다. 없는 npm/pnpm/yarn/bun 스크립트, 코드 조각의 없는 상대 경로, 끊어진 상대 가져오기, 200줄을 넘는 파일, DSH의 프로젝트 한도 65,536바이트를 넘는 원본 UTF-8 총 크기, DSH가 무시하는 `@path` 줄을 알려 줍니다. 제한: 이 네 루트 파일만 읽습니다. 심볼릭 링크는 링크 대상이 프로젝트 안의 일반 파일일 때만 읽습니다. 그 밖의 심볼릭 링크와 FIFO는 건너뜁니다. 상대 경로와 `package.json`에 선언된 스크립트만 확인하며, 판단할 수 없는 경로나 명령은 알리지 않습니다. 데스크톱 전용이고 읽기 전용입니다.

**규칙이나 지침 파일이 사라지면 Composer Plus가 알려 주나요?** 네, **잃어버린 규칙 경고**(기본값: 켜짐)가 알려 줍니다. **설정 → Composer Plus**의 **잃어버린 규칙 경고**에서 프로젝트를 고르세요. 마지막 커밋과 현재 파일만 읽기 전용으로 비교하며, HEAD에 있던 `AGENTS.md`나 `CLAUDE.md` 파일이 지금 없거나 `.claude/settings.json` 또는 `.claude/settings.local.json`의 allow/ask/deny 규칙이 없어졌거나 약해졌을 때 경고합니다. 검사를 멈추려면 그 행의 스위치를 끄세요. 저장한 선택은 새로 고친 뒤에도 유지됩니다. 제한: 더 오래된 커밋과 다른 브랜치는 확인하지 않으며, 규칙은 텍스트와 엄격함만 비교합니다. 읽을 수 있는 git 기록이 없는 폴더는 경고 대신 안내만 보여 줍니다. 데스크톱 전용입니다.

**리뷰가 통과하지 않으면 Composer Plus가 병합을 막나요?** 네, **리뷰 잠금**(기본값: 꺼짐)이 막습니다. **설정 → Composer Plus**에서 켜세요. 작업에 after_review 병합 줄이 있는 채팅에서는 Host가 직접 실행되는 리뷰 담당 하위 에이전트의 실행 전후에 프로젝트 트리를 기록하고 최종 판정을 읽습니다. 리뷰 담당이 파일을 하나도 바꾸지 않고 분명한 판정(review-guard의 발견 없음 문장, review-guard 발견 줄, 또는 `Verdict: ready`)을 주었을 때만 main으로의 병합이나 push가 실행됩니다. 그 밖의 경우 명령은 실행 전에 거부되고, 모델은 이유를 읽고 그 턴을 끝내며 두 번째 리뷰는 시작되지 않습니다. 같은 명령을 다시 허용하려면 그 행의 스위치를 끄세요. P0, P1 또는 P2 발견이 있으면, 그 리뷰 뒤에 커밋이 파일을 바꾸었고 프로젝트의 테스트 게이트가 켜져 있을 때만 병합이 실행됩니다. 두 번째 리뷰는 필요 없습니다. 제한: 리뷰 담당 폴더에서 git이 보는 파일만 보므로, git 밖의 외부 편집기에서 바꾼 내용(무시된 파일 등)은 다루지 않습니다. git 별칭, 셸 변수, 다른 도구나 API, 텍스트 파서가 다루지 않는 명령 형식은 명령 텍스트 검사를 우회할 수 있습니다. 스위치가 켜져 있을 때 시작된 직접 after_review 하위 에이전트 실행만 세며, 다른 브랜치로의 병합이나 push, 다른 프로그램을 통한 병합은 이 잠금을 거치지 않습니다. 데스크톱 전용입니다.

**Composer Plus가 main에 병합하기 전에 내 프로젝트의 테스트를 실행할 수 있나요?** 네, **테스트 게이트**(기본값: 꺼짐)로 할 수 있습니다. **설정 → Composer Plus**에서 켜세요. 채팅이나 그 하위 에이전트가 `main` 또는 `master`에 병합하거나 push하기 전에, Host가 정확히 같은 파일이 있는 깨끗한 작업 트리에서 프로젝트의 테스트 명령을 실행합니다. 병합은 테스트가 통과한 뒤에만 실행되고, 채팅에 명령과 종료 코드가 표시됩니다. 그곳에서 프로젝트마다 테스트 명령, 시간 제한, **테스트 없이 병합** 옵션을 정할 수 있습니다. 테스트 명령이 없는 프로젝트는 둘 중 하나를 설정할 때까지 main에 병합할 수 없습니다. 제한: 이 컴퓨터의 bash와 pwsh 호출만 읽으므로 다른 프로그램, SSH, github.com을 통한 병합은 보지 못합니다.

## 개발

스크린샷은 가짜 모델과 지어낸 데모 프로젝트(`acme-web`, `weather-cli`, `docs-site`)를 쓰는 일회용 dsh에서 다시 만듭니다. 그래서 실제 데이터가 들어 있지 않습니다. 기능 썸네일은 `assets/features/`에 둡니다(패키지에 포함되며 설정에 표시됨). README에서만 쓰는 그림은 `docs/images/`에 둡니다(npm 패키지에 포함되지 않음):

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

**새 기능 규칙:** 설정 → Composer Plus의 모든 기능 행에는 스크린샷이 표시됩니다. 기능 ID를 `client.js`의 `SHOT_OF`와 `index.js`의 `SHOTS`에 추가하세요. 그리고 `assets/features/<id>.webp`를 함께 배포하세요(일회용 데모 dsh에서 영어 UI로 찍은 약 60 kB 이하 이미지). 같은 이미지로 기능을 `docs/features.json`에 추가하고 `npm run build:readme`를 실행하세요. 이 명령이 기능 페이지 `docs/features/<id>.md`, `README.md`와 번역된 각 `README.<id>.md`의 기능 목록, 그리고 `llms.txt`의 목록을 씁니다. 기능에 스크린샷이 없으면 `test/shots.test.mjs`가 실패합니다. `test/browser-settings-shots.mjs`는 실제 설정 페이지를 확인합니다. 모든 변경에 대한 전체 체크리스트는 [AGENTS.md](AGENTS.md)에 있습니다.

테스트는 실제 `client.js`를 가짜 React/DOM에서, 실제 `index.js`(Host 쪽)를 임시 git 저장소에서 실행합니다. Tether 게이트웨이 테스트(`test/tether-gateway.test.mjs`)는 모의 dsh 호스트와 실제 TLS 게이트웨이를 사용합니다. iPhone 앱은 `tether/ios`에 있습니다([tether/README.md](tether/README.md)와 [tether/AGENTS.md](tether/AGENTS.md) 참고). 각 Host 경로와 그 요청, Tether가 그 경로를 호출할 수 있는지는 [docs/ROUTES.md](docs/ROUTES.md)에 정리되어 있습니다. `PLAYWRIGHT=… node test/browser-history.mjs <dsh lib/bin.js>`는 실제 브라우저에서 입력 기록을 확인합니다. 이 확인은 자체 `DSH_HOME`을 쓰는 일회용 `dsh web`을 대상으로 실행됩니다. 실행 중인 `dsh web`의 URL(`'<dsh web URL with ?token=…>'`)을 주면 기능을 켠 단계만 확인합니다.

언어 팩은 `locales/<id>.json`에 있는 데이터 전용 JSON입니다. `npm run build:locales`가 이 파일들을 단일 클라이언트 엔트리에 포함합니다(번역 서비스나 런타임 다운로드 없음). `npm test`는 모든 팩에서 전체 키 포함 여부, 자리 표시자와 줄바꿈 일치, 시스템 언어/직접 선택 동작을 확인합니다. 로컬에 설치한 Playwright로 격리된 실제 앱을 확인하려면:

```sh
PLAYWRIGHT=/path/to/playwright node test/browser-language.mjs /path/to/dsh/lib/bin.js
```

## License

MIT

`assets/skills/untangle-codebase/SKILL.md`는 [caldoai/skills](https://github.com/caldoai/skills)의 `untangle-codebase` 스킬이며, © 2026 Maze, MIT 라이선스입니다([라이선스](assets/skills/untangle-codebase/LICENSE)).

보호 기능은 최근 결과와 줄 위치의 해시를 제한된 수만 저장합니다. 겹침 안내는 작업을 막지 않으며 결과가 변하지 않는 동일 호출만 거부할 수 있습니다. 알 수 없는 명령 형식은 정확히 비교합니다. 작업 완료를 증명하거나 모든 의미상 반복을 감지하지는 못합니다.
