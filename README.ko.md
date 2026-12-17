# dsh-composer-plus — DeepSeek Harness용 Composer Plus

<div align="center">

[![npm](https://img.shields.io/npm/v/dsh-composer-plus)](https://www.npmjs.com/package/dsh-composer-plus)
[![test](https://github.com/furkancak1r/dsh-composer-plus/actions/workflows/test.yml/badge.svg)](https://github.com/furkancak1r/dsh-composer-plus/actions/workflows/test.yml)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

[English](README.md) · [中文](README.zh.md) · [Türkçe](README.tr.md) · [Español](README.es.md) · [Português (Brasil)](README.pt-BR.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md) · [日本語](README.ja.md) · **한국어** · [Bahasa Indonesia](README.id.md) · [Tiếng Việt](README.vi.md) · [हिन्दी](README.hi.md)

이 문서는 번역본입니다. 기준 문서는 영어 [README.md](README.md)입니다.

[DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)(dsh) 데스크톱 앱과 웹 UI를 위한 Codex 스타일 편의 기능 모음입니다. 변경 사항 패널, 스와이프 카드로 보는 기능 아이디어, 메시지 본문까지 찾는 사이드바 검색, 파일 복원을 포함한 턴 되돌리기, 휴지통으로 보내는 채팅 삭제, 입력란 아래의 프로젝트 이름, 사이드바의 프로젝트 상태, 입력 기록, 계획 모드 단축키, 원클릭 계속, 재시작 후 실행 중이던 채팅 이어서 실행, 대기열 끌어서 놓기, 세션 딥링크, Markdown으로 채팅 내보내기, 채팅별 자동 검토 허용, 백그라운드 알림, Tether 앱을 통한 iPhone 접속, 자동 업데이트를 제공합니다.

**한 줄 요약:** DeepSeek Harness 플러그인 하나(npm `dsh-composer-plus`, 설정 → 플러그인에서 **Composer Plus**로 표시)로 다음 기능을 추가합니다. git 변경 사항 패널, Tinder 스타일 기능 아이디어 카드, 메시지 속 단어도 찾는 사이드바 검색, ↶ 턴 되돌리기(채팅만 또는 채팅과 파일), 채팅 삭제, 입력란 아래의 프로젝트 이름, ↑/↓ 입력 기록, Shift+Tab `/plan` 전환, 원클릭 ▶ 계속, 재시작 후 이어서 실행, 끌어서 놓는 대기열 순서 변경, 세션 링크 복사, Markdown으로 내보내기, 자동 검토의 “이 채팅에서 허용”, 백그라운드 알림, iPhone 접속(모바일 연결, Tether 앱), 11개 추가 인터페이스 언어, 자동 업데이트.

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

비공식 커뮤니티 플러그인입니다. 업데이트 확인은 네트워크를 호출합니다(GitHub 릴리스와 npm 레지스트리). 시작할 때 이 호출을 막으려면 **자동 업데이트**를 끄세요. **터키어 스킬 팩**(기본값은 켜짐)은 **애플리케이션 언어**가 Türkçe일 때만 GitHub에서 turkish-anti-ai-skill을 내려받고 하루에 한 번 새 버전을 확인합니다. 이 호출을 멈추려면 **설정 → Composer Plus**에서 끄세요. **기능 아이디어**는 **기능 제안**을 클릭할 때만 채팅 자체의 모델을 호출합니다. **다음 메시지 예측**(기본값: 켜짐)은 턴이 끝날 때마다 설정에서 고른 모델(다른 모델을 고르지 않으면 dsh의 기본 모델)을 클릭 없이 한 번 호출합니다. 이 호출을 막으려면 **설정 → Composer Plus**에서 끄세요. **입력 중 자동 완성**(기본값: 꺼짐)은 사용자가 켠 뒤에 입력을 멈출 때마다 이 기능에서 고른 모델(기본값: 예측의 모델)을 호출합니다. **프롬프트 개선**은 요술봉을 클릭할 때만 모델을 호출합니다. **작업 보드**는 보드에서 시작한 각 작업의 태그를 만들 때 새 채팅의 모델을 한 번 호출합니다. **AI 요약** 설정에서는(기본값은 **빠름(AI 없음)**) 보드나 Tether에서 실행 중인 작업의 진행 상황을 볼 때 짧은 진행 메모를 위해 그 채팅의 모델도 호출합니다. **목표 확인**(기본값: 켜짐)은 에이전트가 자동 라운드에서 `/goal`을 완료로 표시할 때마다 모델을 한 번 호출합니다. **모바일 연결**(기본값: 꺼짐)은 사용자가 켠 뒤에만 로컬 네트워크나 tailnet에서 오는 iPhone 연결을 받습니다.

## 설치

**데스크톱 앱:** 설정 → 플러그인 → **플러그인 추가** → `dsh-composer-plus` 입력 → **지금 활성화**.
npm 이름 대신 `https://github.com/furkancak1r/dsh-composer-plus`를 붙여 넣어도 됩니다.

**웹 / CLI 프로필:**

```sh
dsh plugin --profile web add dsh-composer-plus
```

그런 다음 dsh를 다시 시작하세요. (CLI는 데스크톱 프로필에 설치할 수 없습니다. 데스크톱 프로필은 앱이 관리합니다.)

> dsh의 pnpm은 게시된 지 24시간이 지나지 않은 버전을 건너뜁니다. 릴리스 직후에는 버전을 붙여서 설치하세요: `dsh-composer-plus@1.44.0`.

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
- <a id="feature-virtualmemory"></a>[Damon 가상 메모리](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-virtualmemory)
- <a id="feature-assistant"></a>[어시스턴트](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-assistant)
- <a id="feature-assistantapart"></a>[채팅과 분리된 어시스턴트](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-assistantapart)
- <a id="feature-assistantchatview"></a>[어시스턴트는 메시지만](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-assistantchatview)
- <a id="feature-assistantcallouts"></a>[어시스턴트 강조 상자](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-assistantcallouts)
- <a id="feature-assistantfree"></a>[항상 여유 있는 어시스턴트](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-assistantfree)
- <a id="feature-assistantnotify"></a>[어시스턴트의 채팅 소식](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-assistantnotify)
- <a id="feature-assistanttodos"></a>[어시스턴트 상태 패널](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-assistanttodos)
- <a id="feature-assistantreplycards"></a>[어시스턴트 답장 카드](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-assistantreplycards)
- <a id="feature-projectmemory"></a>[프로젝트 메모리](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-projectmemory)
- <a id="feature-memoryhistory"></a>[메모리 버전 기록](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-memoryhistory)
- <a id="feature-memoryexport"></a>[메모리를 AGENTS.md로 내보내기](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-memoryexport)
- <a id="feature-memorysource"></a>[메모리 메모 출처 링크](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-memorysource)
- <a id="feature-memorycopy"></a>[메모리를 다른 프로젝트로 복사](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-memorycopy)
- <a id="feature-memorystale"></a>[오래된 메모리 메모 찾기](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-memorystale)
- <a id="feature-memoryperchat"></a>[이 채팅에서는 메모리 사용 안 함](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-memoryperchat)
- <a id="feature-memorysuggest"></a>[채팅에서 메모리 메모 제안](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md#feature-memorysuggest)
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

<!-- END GENERATED FEATURES -->

버튼, 툴팁, 안내 메시지, 알림은 선택한 dsh 언어를 따릅니다(아래 애플리케이션 언어 참고).

## 설정

모든 기능은 dsh **설정 → Composer Plus**에서 하나씩 켜거나 끌 수 있습니다. 각 행에는 작은 스크린샷이 있습니다. 포인터를 올리면 크게 미리 보고, 클릭하면 원래 크기로 엽니다(`Esc`로 닫기). 맨 위의 **기능 검색** 상자는 이름이나 설명으로 페이지를 걸러 냅니다(모든 언어, 대소문자와 악센트 구분 없음). `Esc`를 누르면 검색어가 지워집니다. 그 옆의 **전체**, **켬**, **끔**은 모든 기능, 켜진 기능만, 또는 꺼진 기능만 보여 줍니다(**켬/끔 필터**를 끄면 숨겨집니다). 그 뒤의 **카테고리** 메뉴는 dsh의 한 부분에 속한 기능만 보여 줍니다. 예: **입력창과 대기열**(**카테고리 필터**를 끄면 숨겨집니다). 각 행에는 스위치와 짧은 설명이 있습니다. 행 이름 뒤의 작은 **?**는 dsh 인터페이스 언어의 [기능 페이지](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ko.md)에서 그 기능의 행을 엽니다. 변경 사항은 재시작 없이 바로 적용되고 그 기기에 저장됩니다. **모바일 연결**, **재시작 후 이어서 실행**, **입력 중 자동 완성**을 빼고 모든 기능이 기본적으로 켜져 있습니다. 이 세 기능과 **내용 검색**, **턴 되돌리기**, **다음 메시지 예측**, **목표 확인**의 스위치는 dsh의 Host가 보관합니다. 그래서 모든 창에 적용되고 재시작 후에도 유지됩니다. **다음 메시지 예측**에서 고른 **모델**, **입력 중 자동 완성**에서 고른 모델(기본값 **다음 메시지 예측과 같음**), **프롬프트 개선**과 **목표 확인**에서 고른 모델(둘 다 기본값 **채팅의 모델과 같음**), **이 채팅에서 허용**의 **시간 제한**(기본값 1시간)도 Host가 보관합니다. **내용 검색**은 dsh를 다시 시작한 뒤에만 바뀝니다(dsh가 시작할 때 이 값을 읽기 때문입니다). 그 전까지 해당 행에 **이 변경 사항을 적용하려면 dsh를 다시 시작하세요.**가 표시됩니다.

<p align="center"><img src="docs/images/settings.webp" width="720" alt="설정 → Composer Plus: 기능 검색, 언어 선택, 업데이트 행, 기능별 스위치, 포인터를 올리면 나타나는 스크린샷 미리 보기"></p>

### 애플리케이션 언어

**설정 → Composer Plus → 애플리케이션 언어**를 열고 **시스템 언어** 또는 13개 언어 중 하나를 선택하세요.

English · 中文 · Türkçe · Español · Português (Brasil) · Français · Deutsch · Русский · 日本語 · 한국어 · Bahasa Indonesia · Tiếng Việt · हिन्दी

<p align="center"><img src="docs/images/language-tr.webp" width="720" alt="Türkçe(터키어)로 바뀐 DeepSeek Harness 인터페이스"></p>

앱 전체가 바로 바뀝니다. 이 선택은 dsh 자체에 저장되는 `locale.preference`(일반 → 언어와 같은 설정)이므로 재시작 후에도 유지됩니다. **시스템 언어**는 이 선택을 지웁니다. 그러면 데스크톱 앱은 OS 언어를, 웹 UI는 브라우저 언어를 따릅니다. 지원하지 않는 언어이면 영어로 표시됩니다. 플러그인을 설치해도 이미 고른 언어는 절대 바뀌지 않습니다.

각 언어 팩에는 텍스트 6,576개가 있습니다. dsh `0.2.2-rc.5`, `0.2.3-alpha.2`, `0.2.3-alpha.3`의 모든 UI 텍스트(채팅, 사이드바, 설정, 승인, 예약, 파일 미리 보기, 플러그인 관리자, 플러그인 마켓), 플러그인 자체의 컨트롤, 인기 있는 [dsh-rewind](https://github.com/SiriLee/dsh-rewind) 플러그인의 텍스트가 포함됩니다. 번역하지 않는 것: 내 메시지, 모델 출력, 코드, 슬래시 명령 이름(`/plan`, `/compact`), `High` 추론 강도처럼 제공자가 정한 레이블, 다른 플러그인의 텍스트, 데스크톱 앱의 네이티브 메뉴와 업데이트 대화 상자(dsh가 영어/중국어로만 제공). 더 새로운 dsh가 추가한 문자열은 팩이 업데이트될 때까지 영어로 표시됩니다. 다른 플러그인이 이미 어떤 언어를 제공하면, 그 언어는 해당 플러그인의 것이 유지됩니다. dsh 0.2.2부터 dsh가 日本語, Español, Français, Deutsch, Русский를 직접 제공합니다. 이 언어에서는 dsh 자체 텍스트를 사용하고, 언어 팩은 플러그인 자체 텍스트만 추가합니다(Português (Brasil)는 dsh의 Português와 별개의 언어로 남습니다).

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

dsh `0.2.2-rc.5`, `0.2.3-alpha.2`, `0.2.3-alpha.3`(웹)에서 테스트했습니다. 데스크톱 앱은 이 버전에서 테스트하지 않았습니다. CI는 푸시할 때마다 테스트를 실행합니다. `0.2.3-alpha.2`와 `0.2.3-alpha.3`에서는 `0.2.2-rc.5`에서 통과하는 브라우저 테스트 3개가 아직 실패합니다: 다시 실행으로 만든 채팅의 메시지 링크로 이동, 닫은 작업 카드 테스트, 그리고 원격 컴퓨터 페이지의 복사 테스트(dsh 0.2.3이 복사 코드를 바꿔 테스트가 찾지 못합니다)입니다. `0.2.3-alpha.3`에서의 전체 실행(2026-12-01, 1.36.0 버전 병합 전)에서는 브라우저 테스트 87개 중 70개가 통과했습니다. 실패한 나머지 13개 테스트는 `0.2.2-rc.5`에서도 실패했습니다(2026-11-30).

## 개인정보 보호와 보안

- **계속:** 인증된 로컬 엔드포인트는 마지막으로 중단된 턴만 재개합니다. 오래되었거나 중복된 요청은 거부하고, 기존 승인 훅은 그대로 유지합니다. 새 사용자 메시지는 보내지 않습니다.
- **재시작 후 이어서 실행:** 켜기 전까지 꺼져 있습니다. Host 쪽은 채팅 ID와 시작 시각만 `$DSH_HOME/storages/dsh-composer-plus/resume.json`(소유자 전용 권한)에 보관합니다. 아무것도 컴퓨터 밖으로 나가지 않습니다. 마지막 턴을 사용자가 아니라 dsh가 멈췄다고 dsh 자체 로그에 기록된 경우에만 채팅을 이어 갑니다. 이어지는 턴에도 승인과 자동 검토가 평소대로 적용됩니다.

- **변경 사항 패널:** git은 dsh의 인증된 `/api` 채널을 거쳐, 내 컴퓨터의 채팅 폴더 안에서 읽기 전용으로 실행됩니다. 커밋, 스테이징, fetch는 절대 하지 않으며, git 자체가 나열한 경로만 보여 줍니다. 트리는 로컬 및 원격 브랜치를 최대 1000개까지 나열하고, 한 브랜치의 최신 커밋 300개를 보여 줍니다. 첫 번째 부모 줄기만 따라가므로 병합 커밋이 그 커밋이 가져온 커밋들을 대신합니다. 브랜치를 전환(checkout)하지 않습니다. **이 채팅**은 채팅 자체의 로그에서 파일 도구가 쓴 파일을 찾고, 곧바로 삭제되는 임시 폴더에서 그 파일을 채팅의 턴 되돌리기 스냅샷과 비교합니다. 내 저장소나 스냅샷 저장소에는 아무것도 쓰지 않습니다.
- **기능 아이디어:** **기능 제안**을 클릭하기 전에는 아무것도 실행되지 않습니다. 클릭하면 Host 쪽이 채팅 자체의 폴더만 읽습니다(브라우저는 경로를 보내지 않습니다). 읽는 내용은 최상위 항목 이름, README·AGENTS.md·매니페스트(`package.json`, `pyproject.toml`, `Cargo.toml`, `go.mod`, …)의 처음 6 kB, README 나머지 부분의 개요(제목, 표의 행, 목록 항목, 최대 6 kB), 최근 커밋 제목(`git log --format=%s`, 최대 6 kB)이며, 합계 최대 28 kB입니다. `.env*`, 키 파일, `node_modules` 같은 폴더는 건너뜁니다. 폴더 안에 있는 일반 파일만 읽으며, 폴더 밖을 가리키는 심볼릭 링크, FIFO, 장치는 건너뜁니다. 이 요약은 dsh 자체 제공자 설정을 거쳐 채팅이 쓰는 모델에 요청 한 번으로 전달됩니다. 어떤 채팅에도 추가되지 않습니다. 프로젝트에는 아무것도 쓰지 않습니다. 오른쪽으로 스와이프한 아이디어는 계획 모드로 새 채팅을 시작하므로, 승인과 계획 검토가 평소대로 적용됩니다. **바로 구현**은 계획 모드 없이 채팅을 시작합니다. 모델이 바로 파일을 바꿀 수 있으며, 채팅의 평소 승인과 자동 검토가 적용됩니다. 나중을 위해 저장한 아이디어(제목, 요약, 이유, 작업량)는 프로젝트 폴더 경로와 함께 dsh 홈 아래 `storages/dsh-composer-plus/later.json`(소유자 전용 파일)에 보관됩니다. 프로젝트에는 아무것도 들어가지 않습니다. 제안된 아이디어의 기록(제목, 요약, 이유, 작업량, 날짜, 시작 여부)도 같은 방식으로 `storages/dsh-composer-plus/idea-history.json`에 보관되며, 프로젝트당 최대 200개입니다(가장 오래된 것부터 지워집니다). 그 제목들은 그 프로젝트에서 다음에 **기능 제안**을 누를 때 모델에 전달됩니다.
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
- **목표 확인:** 에이전트가 자동 라운드에서 `/goal`을 완료로 표시할 때(또는 **지금 실행**을 클릭할 때)만 실행됩니다. Host 쪽은 테스트 명령을 채팅 폴더에서 채팅의 샌드박스 모드로 실행합니다(dsh 자체의 `bash` 도구와 같음: 같은 파일 접근 정책. 그 샌드박스를 시작할 수 없으면 테스트를 실행하지 않고 확인은 실패합니다). 명령을 찾으려고 `package.json`, `Makefile`, `Cargo.toml`, `go.mod`, `pyproject.toml`, `pytest.ini`만 폴더 안의 일반 파일로 읽습니다(폴더 밖을 가리키는 심볼릭 링크 없음, FIFO 없음). 그다음 목표, 목표가 시작된 뒤의 채팅(사용자의 메시지, 에이전트의 답변, 1,000자로 자른 도구 호출, 각 도구 결과의 마지막 2,000자. 추론과 되돌린 단계 제외. 최대 약 60,000자, 가장 최근 부분), `git status --short`, 테스트 출력의 끝부분을 **목표 확인**에서 고른 모델(기본값: 채팅 자체의 모델)에 도구 없는 요청 한 번으로 보냅니다. 도구 출력에는 에이전트가 읽은 내용이 들어 있을 수 있으므로, 채팅 자체와 마찬가지로 이 요청에 파일의 일부가 들어갈 수 있습니다. 채팅과 프로젝트에는 아무것도 쓰지 않습니다. 직접 정한 테스트 명령, 제한, 마지막 결과(출력의 끝부분 포함), 고른 모델은 `$DSH_HOME/storages/dsh-composer-plus/goal-check.json`(소유자 전용 파일, 최신 채팅 500개)에 보관됩니다.
- **새 채팅에서 계속:** 클릭하기 전에는 아무것도 실행되지 않습니다. 클릭하면 Host 쪽은 채팅(목표 확인이 읽는 방식과 같음: 추론과 되돌린 단계 제외)을 채팅 자체의 모델에 보내고 인계 메모를 보여 줍니다. 새 채팅을 만드는 것은 **새 채팅 시작**뿐입니다. 프로젝트에는 아무것도 쓰지 않습니다.
- **컨텍스트 구성:** Host에서 채팅 로그만 읽습니다. 모델 호출도 프로젝트 파일도 없습니다.
- **작업 보드:** 보드는 이 창에 있는 dsh 자체 목록에서 dsh 자체 채팅을 보여 주며, 자체 채팅 데이터를 추가하지 않습니다. **새 작업**은 dsh 자체의 새 채팅을 열고, 첫 메시지는 사용자가 dsh의 입력란에 씁니다. 그래서 승인, 샌드박스, 채팅의 모델이 평소처럼 적용됩니다. Host 쪽은 그 채팅의 첫 메시지를 카드의 프롬프트로 보관하고, 태그를 최대 3개 얻기 위해 그 메시지(처음 4,000자만, 다른 것은 없음)를 도구 없이 요청 한 번으로 그 채팅의 모델에 더 보냅니다. 각 작업의 프롬프트, 태그, 시작 시각은 `$DSH_HOME/storages/dsh-composer-plus/board-chats.json`(소유자 전용 파일, 최신 2,000개)에 보관됩니다. **×** 버튼이나 **모두 빼기**로 보드에서 뺀 채팅의 ID(최신 5,000개)도 이 파일에 보관됩니다. 스위치는 그 옆의 `board-switch.json`에 있습니다. 프로젝트 폴더에는 아무것도 쓰지 않습니다. **답변**은 채팅 자체의 카드와 같은 방식으로 dsh 자체의 대기 중인 요청에 답변을 보냅니다. 이전 버전의 예전 작업 목록(`board.json`)은 디스크에 그대로 남으며 읽지 않습니다. **마우스를 올리면 진행 상황 표시**는 이 Mac에서 채팅 로그를 읽습니다. **빠름(AI 없음)**(기본값)에서는 아무것도 보내지 않습니다. **AI 요약**에서는 실행 중인 카드의 진행 상황 상자가 보이는 동안(또는 Tether의 보드가 열려 있는 동안, 실행 중인 카드 최대 8개에 대해) Host 쪽이 그 채팅의 가장 최근 부분(최대 약 6,000자: 사용자 메시지, 에이전트의 텍스트 답변, 도구 호출과 그 결과의 끝부분. 추론과 되돌린 메시지는 제외)을 도구 없는 요청 한 번으로 채팅의 모델에 보냅니다. 채팅이 진행된 뒤에만 다시 보내며, 채팅마다 최대 20초에 한 번입니다. 메모는 메모리에만 보관됩니다. 설정은 `$DSH_HOME/storages/dsh-composer-plus/board-progress.json`(소유자 전용 파일)에 있습니다.
- **어시스턴트:** 어시스턴트 채팅은 `~/Assistant`에 있는 일반 dsh 채팅입니다. 모델 호출은 다른 채팅처럼 dsh의 기본 모델로 갑니다. 도구는 이 Mac에서 다른 채팅의 로그(제목, 프로젝트, 상태, 그리고 chat_read로는 최신 메시지)를 읽고, 모델이 도구를 호출할 때만 그 내용을 모델에 넘깁니다. 채팅에 보내기, 시작, 중지, 보관은 각각 사용자의 승인을 기다립니다. 채팅 ID는 `$DSH_HOME/storages/dsh-composer-plus/assistant.json`에, 스위치는 `assistant-switch.json`에 보관됩니다(소유자 전용 파일). 미리 알림과 자동화는 dsh 자체의 예약 작업입니다. 이 채팅이 보내는 모델 요청과 웹 검색 말고는 아무것도 이 Mac 밖으로 나가지 않습니다. 어시스턴트를 봇처럼 쓰는 스위치는 상태를 `assistant-free.json`과 `assistant-notify.json`에 보관합니다(소유자 전용 파일). **어시스턴트의 채팅 소식**은 다른 채팅에 대한 짧은 한 줄(제목, 프로젝트, 마지막 답변이나 오류의 최대 300자)을 어시스턴트 채팅에 넣으므로, 그 텍스트도 어시스턴트의 모델로 갑니다. 기다리는 소식은 메모리에만 있습니다.
- **보호된 파일:** 목록과 스위치는 `$DSH_HOME/storages/dsh-composer-plus/protected-files.json`(소유자 전용 파일)에 있습니다. 확인은 각 파일 도구 호출의 경로(와 실제 경로)만 읽으며, 파일 자체는 읽지 않습니다.
- **차단된 명령:** 규칙과 스위치는 `$DSH_HOME/storages/dsh-composer-plus/blocked-commands.json`(소유자 전용 파일)에 있습니다. 확인은 각 `bash`와 `pwsh` 호출의 명령 텍스트만 읽으며, 아무것도 실행하거나 보내지 않습니다.
- **비밀 값 입력:** 값은 답변 요청 안에서만 카드에서(또는 요청 본문을 기록하지 않는 게이트웨이를 거쳐 Tether에서) Host로 갑니다. Host는 값을 `$DSH_HOME/storages/dsh-composer-plus/secrets/<임의 이름>`에 씁니다(폴더 0700, 파일 0600). 프로젝트, 채팅 기록, 도구 결과에는 아무것도 들어가지 않습니다. Host는 그 채팅의 이후 도구 결과에서 값을 `[secret]`으로 바꾸기 위해 값을 메모리에 보관합니다. 파일과 이 사본은 그 채팅의 턴이 끝날 때와 dsh가 시작될 때 삭제됩니다. 스위치는 같은 위치의 `secrets.json`에 있습니다. 에이전트가 이 파일로 실행하는 명령은 그 명령이 보내는 곳으로 값을 보낼 수 있습니다. 그것이 이 기능의 목적입니다.
- **프로젝트 메모리:** 새 사용자(dsh 홈 폴더에서 Composer Plus를 처음 시작할 때)는 켜진 상태로 시작합니다. 어시스턴트가 여기에 메모를 저장하기 때문입니다. 업데이트 후에는 기존 설정이 유지됩니다(직접 켜기 전까지는 꺼져 있습니다). **설정 → Composer Plus**에서 끌 수 있습니다. 켜져 있는 동안 최상위 채팅의 턴이 끝날 때마다 Host 쪽이 지난 검토 이후 그 채팅의 새 메시지(사용자 메시지와 에이전트의 텍스트 답변. 도구 출력, 추론, 숨은 컨텍스트, 되돌린 메시지는 제외. 분기한 채팅에서는 부모 채팅의 복사본 제외. 최대 약 16,000자)와 저장된 메모를, 도구 없는 요청 한 번으로 채팅 자체의 모델에 보냅니다. 메모는 `$DSH_HOME/storages/dsh-composer-plus/memory/` 아래의 Markdown 파일(소유자만 읽고 쓸 수 있음)입니다. 프로젝트 폴더마다 `projects/<id>/`(`<id>`는 폴더 실제 경로의 해시이며, `project.json`에 폴더가 적힙니다), `global/`, `journal.jsonl`(각 변경과 변경 전후의 줄), `reviewed.json`(각 채팅을 어디까지 읽었는지)이 있습니다. 프로젝트 폴더에는 아무것도 쓰지 않습니다. 키, 토큰, 비밀번호, 신분증 번호처럼 보이는 메모는 거부합니다. 프로젝트의 메모는 그 폴더의 새 채팅마다 시스템 프롬프트에 들어가므로, 그 채팅의 모든 요청과 함께 모델에 전달됩니다. 스위치는 같은 위치의 `memory.json`에 있습니다. **메모리 열기**는 **변경 미리 보기**를 누르기 전에는 아무것도 보내지 않습니다. 누르면 보이는 메모와 사용자의 글을 도구 없는 한 번의 요청으로 dsh의 기본 모델에 보냅니다. 변경은 **적용**을 눌러야만 기록되며 저널에는 `editor`로 남습니다. Tether도 같은 경로로 메모를 읽고 바꿉니다. **메모리 버전 기록**(기본으로 켜짐)은 저장할 때마다 저장 전 메모리 파일의 사본을 옆의 `memory/history/`에 보관합니다(소유자 전용 파일, 메모리마다 최신 50개). 모델에는 아무것도 보내지 않습니다. **메모리를 AGENTS.md로 내보내기** 는 모델에 아무것도 보내지 않으며, **AGENTS.md 쓰기** 를 클릭할 때만 씁니다. 그 메모리의 프로젝트 폴더에 있는 `AGENTS.md` 만 읽고 쓰며(폴더 안의 일반 파일만, 폴더 밖으로 나가는 심볼릭 링크는 절대 따라가지 않음), 표시된 섹션만 바꿉니다. **오래된 메모리 메모 찾기** 는 모델에 아무것도 보내지 않고 아무것도 쓰지 않습니다. 프로젝트 폴더 안의 경로를 realpath로 확인하고(파일 내용은 읽지 않음), `package.json` 은 폴더 안의 일반 파일일 때만 읽으며, 그곳에서 `git for-each-ref` 를 한 번 실행합니다. **이 채팅에서는 메모리 사용 안 함** 은 끈 채팅을 옆의 `memory-chats.json` 에 저장합니다(소유자 전용 파일, 최신 500개). 그런 채팅은 모델에 메모리를 보내지 않습니다. **채팅에서 메모리 메모 제안** 은 **메모리에 제안** 을 누르기 전에는 아무것도 보내지 않습니다. 누르면 채팅의 프로젝트에 저장된 메모와 전역 메모, 그리고 채팅 자체의 메시지와 텍스트 답변(도구 출력과 롤백된 메시지 제외, 포크의 부모 복사본 제외, 최대 약 24,000자)을 도구 없는 요청 한 번으로 채팅 자체의 모델에 보냅니다. 제안은 **수락** 할 때만 저장됩니다.
- **백업:** 아무것도 컴퓨터 밖으로 나가지 않습니다. 아카이브는 dsh 홈의 `backups` 폴더인 `~/.dsh/backups`에 저장됩니다(소유자 전용 파일이며, 아카이브에는 이 폴더가 들어가지 않습니다). 비밀 값은 아카이브에 들어가지 않습니다. 자격 증명 파일(`.credentials.yaml`, `.env`), 키 파일(`.pem`, `.key`, `.p12`, `.pfx`), yml 파일의 token, secret, password, API 키 설정 값은 마스킹되고, 실제 사본은 같은 폴더의 `composer-plus-vault/<archive>/`(소유자 전용)에, 이 컴퓨터에만 남습니다. **다른 컴퓨터용**은 vault를 복사하지 않습니다. 그 비밀 값은 새 컴퓨터에서 다시 입력하세요. 채팅 로그, 설정, dsh 홈의 나머지 내용은 그대로 아카이브에 들어갑니다. `$DSH_HOME` 자체처럼 이 폴더를 비공개로 두세요. 백업은 `O_NOFOLLOW | O_NONBLOCK`으로 파일을 읽습니다. 심볼릭 링크는 링크로 저장하고(따라가지 않음), FIFO나 장치는 건너뜁니다. 자동 백업 스위치와 설정은 `$DSH_HOME/storages/dsh-composer-plus/auto-backup.json`에, 복구 콘솔 스위치는 `rescue-console.json`에 있습니다. dsh가 실행되는 동안에는 `running/host-<pid>.json`이 각 dsh 프로세스를 나타냅니다(복구 콘솔은 이 파일들을 읽고 복원을 거부합니다).
- **복구 콘솔:** 터미널 메뉴이며, 네트워크 포트를 열지 않습니다. 복원은 dsh 홈 옆의 새 폴더에만 씁니다(파일은 `O_EXCL | O_NOFOLLOW`로 쓰고, 심볼릭 링크는 마지막에 만들며 따라가지 않음). 안전하지 않은 이름(`..`, 절대 경로), 장치나 FIFO, 둘 이상의 최상위 폴더, 링크 아래의 항목이 있는 아카이브는 거부합니다.

## 문제 해결

- **macOS에서 알림이 오지 않음:** 시스템 설정 → 알림 → DeepSeek Harness → 알림을 허용하세요. 알림을 화면에 계속 두려면 알림 스타일에서 알림을 선택하세요.
- **dsh 업데이트 후 ▶, 대기열 핸들, 프로젝트 상태, 최근 프로젝트 옵션, 모든 프로젝트 접기, 경로 복사, 프로젝트 검색 상자, 다음 메시지 예측, 입력 중 자동 완성, 이 채팅에서 허용 또는 오른쪽 클릭 메뉴가 보이지 않음:** 이 요소들은 dsh에 아직 전용 슬롯이 없어서 dsh의 현재 HTML에 붙습니다. dsh가 그 마크업을 바꾸면 이 요소들은 스스로 숨겨지며, 다른 기능은 망가지지 않습니다. [issue](https://github.com/furkancak1r/dsh-composer-plus/issues)를 열어 주세요.
- **"업데이트 실패" 또는 "npm에서 설치되지 않았으므로" 메시지:** 로컬 폴더에서 링크했거나 이름을 바꾼 사본은 스스로 업데이트할 수 없습니다. 설정 → 플러그인에서 `dsh-composer-plus`를 다시 설치하세요. 그 밖의 경우에는 메시지에 pnpm 오류의 첫 줄이 표시됩니다. **업데이트 확인**을 누르면 다시 시도합니다.
- **모바일 연결에 게이트웨이가 실행되고 있지 않다고 표시됨:** "no IPv4 address on en0"은 이 Mac에 Wi-Fi/이더넷 주소가 없다는 뜻입니다. "EADDRINUSE"는 다른 dsh(또는 앱)가 포트 19390 또는 19391을 쓰고 있다는 뜻입니다. 모바일 연결은 한 번에 dsh 하나에서만 실행할 수 있습니다.
- **모바일 연결, 재시작 후 이어서 실행, 내용 검색에 "dsh를 다시 시작하세요"가 표시됨:** dsh가 실행 중일 때 플러그인이 업데이트되었습니다(내용 검색은 스위치를 바꾼 경우에도 표시됩니다). 새 상태는 재시작 후 로드됩니다.
- **검색이 제목만 찾음:** 내용 검색이 꺼져 있거나, 켜거나 플러그인을 설치한 뒤 dsh를 다시 시작하지 않았거나, 그 단어가 도구 출력에만 있습니다(제한 사항 참고).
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
- **릴리스 직후 설치 실패:** 버전을 붙여서 설치하세요(`dsh-composer-plus@1.44.0`). 위의 설치 안내를 참고하세요.
- **지금 백업에서 "다른 백업 작업이 실행 중입니다"라고 표시됨:** 다른 dsh 창이나 복구 콘솔에서 작업이 실행 중입니다(둘은 백업 폴더의 잠금 파일 `.composer-plus.lock`을 함께 씁니다). 작업이 끝날 때까지 기다리세요. 실행 중인 작업이 없으면, 다음에 클릭할 때 종료된 프로세스의 잠금을 넘겨받습니다.
- **복구 콘솔에 "dsh is running"이라고 표시됨:** 먼저 dsh를 종료하세요. dsh가 정말 닫혀 있다면, 메시지에 나온 파일은 비정상 종료로 남은 것입니다. 그 파일을 삭제하고 다시 시도하세요.
- **복원 후 dsh가 시작되지 않거나 플러그인이 없음:** 프로필의 플러그인 패키지를 다시 설치해야 합니다. 복구 콘솔이 복원 후에 이를 제안합니다. 또는 콘솔이 나열하는 `$DSH_HOME/profiles/` 아래의 각 폴더에서 `pnpm install`을 실행하세요. vault에 없던 비밀 값(다른 컴퓨터)은 다시 입력해야 합니다. 콘솔이 그 목록을 보여 줍니다.

- **목표 계속**은 라운드가 끝나고 목표가 여전히 활성 상태이며 실행 중인 턴이 없을 때만 목표를 다시 준비합니다. 새 이벤트를 만들지 않는 라운드는 몇 번의 시도 후 중지됩니다. 기본값은 꺼져 있으며 호스트가 goal-continue.json에 보관합니다.

## 제한 사항

오늘 및 작업 (PDOS). 이 버전은 읽기 전용입니다: "오늘" 띠와 작업 시트는 Host가 저장한 내용을 보여 주며, UI에서 작업을 바꾸는 기능은 아직 없습니다. 스위치는 기본적으로 꺼져 있고 Host가 저장합니다. 작업은 프로젝트가 아니라 dsh home 아래에 저장되며, 채팅을 삭제해도 사라지지 않습니다. 작업은 기록된 검증이 있을 때만 완료됩니다. 큰 보드는 25개씩 가져오므로 몇 분 걸릴 수 있습니다.

- 메시지 없는 계속은 dsh의 `agent/pre-step` → `agent/request` 수명 주기에 의존합니다. dsh를 업그레이드할 때 호환성을 다시 확인하세요.
- **Damon 가상 메모리**에는 corvidkv 패키지가 있는 Python 3(또는 COMPOSER_PLUS_CORVIDKV_HOME)이 필요합니다. 없으면 패널 행이 사용할 수 없다고 표시하고 아무것도 인덱싱하지 않습니다. 아카이브는 Mac에 로컬로 유지됩니다.
- **Codex 어두운 테마**는 dsh가 색상 토큰으로 그리는 부분만 바꿉니다. macOS 창 버튼, 반투명 사이드바 아래의 배경화면, 파일 형식 아이콘, 차트 색은 원래 색을 유지하며, 고정된 자체 색을 쓰는 플러그인도 바뀌지 않습니다. dsh의 어두운 팔레트에서만 작동합니다. 브랜치 맵의 main 브랜치는 범례가 그 색을 가리키므로 dsh의 파란색을 유지합니다.
- **기능 아이디어**는 dsh나 페이지를 다시 로드할 때까지 채팅마다 카드를 메모리에 둡니다. 그 뒤 **기능 제안**은 모델에 다시 묻습니다. 카드는 클릭한 시점의 dsh UI 언어로 나옵니다. 언어를 바꿔도 이미 쌓인 카드는 원래 언어를 유지하고, **아이디어 더 받기**는 새 언어를 씁니다. 모델은 코드가 아니라 짧은 프로젝트 요약만 봅니다. 그래서 프로젝트에 이미 있는 기능을 제안할 수도 있습니다. 그럴 때는 건너뛰세요. 새 채팅은 프로필에 dsh의 `/plan` 명령이 있을 때만 계획 모드로 실행됩니다. 없으면 아이디어가 일반 첫 메시지로 전달됩니다. **나중에** 목록은 채팅의 폴더 경로에 속합니다. 같은 폴더를 심볼릭 링크로 열면 별도 목록이 생깁니다. 프로젝트당 최대 50개 아이디어를 보관하며(더 추가하려면 하나를 제거하세요), 같은 제목은 한 번만 보관합니다. 카드를 끌면 왼쪽 또는 오른쪽만 결정됩니다. 저장하려면 **↓**를, 바로 구현하려면 **▶**를 쓰세요. 반복은 제목으로만 찾습니다. 그래서 모델이 이전 아이디어를 새 이름으로 다시 제안할 수 있습니다. 그럴 때는 건너뛰세요. 모델이 이전 아이디어만 답하면 새로 보이는 것이 없습니다. 다시 클릭하세요. 집중 주제가 좁으면 이런 일이 더 자주 생깁니다. 더 넓은 주제를 쓰거나 주제를 지우세요. 집중 주제는 dsh나 페이지를 다시 로드할 때까지 채팅마다 입력란에 남아 있습니다.
- **채팅을 Markdown으로 내보내기**에는 사용자 자신의 메시지와 어시스턴트의 텍스트 답변만 들어갑니다. 도구 호출과 그 출력, 생각, 이미지(`[image]` 줄로 표시됩니다), 숨겨진 컨텍스트, 턴 되돌리기나 dsh-rewind-plugin로 뺀 메시지는 빠집니다. 한 턴의 답변은 섹션 하나로 합쳐집니다. 내보내기 한 번에는 최대 약 400만 자가 들어갑니다. 더 긴 채팅은 앞부분과 안내 문구만 내보냅니다.
- **재시작 후 이어서 실행**은 턴을 이어 갈 뿐, 처음부터 다시 실행하지 않습니다. 종료 시점에 실행 중이던 도구 호출은 dsh의 “결과 알 수 없음” 결과로 끝납니다. 모델에게는 끝난 작업을 반복하지 말라고 알리지만, 두 번 실행하면 안전하지 않은 명령이 다시 실행될 수 있습니다. 열려 있던 하위 에이전트, 승인, 질문은 복원되지 않습니다. 대신 부모 채팅이 이어지면서 다시 묻습니다. 한 번 시작할 때 최대 20개 채팅만 이어집니다.
- **재시작 후 이어서 실행**과 대기열: dsh는 종료할 때 채팅의 대기열을 비웁니다. 플러그인은 대기 중이던 메시지를 채팅 로그에서 되돌리며, 순서, 편집 내용, 이미지와 파일도 그대로입니다. 되돌린 메시지는 이어서 실행한 턴 다음에 실행됩니다. 대기열이 돌아오는 채팅은 이어서 실행되는 채팅뿐입니다(스위치가 켜져 있고 턴 실행 중에 종료된 경우). dsh는 대기열의 마지막 메시지를 직접 삭제한 것도 같은 방식으로 기록합니다. 삭제한 뒤 다음 단계가 시작되기 전에 dsh가 종료되면 그 메시지가 돌아옵니다.
- **AIProxy 장애 후 이어서 실행**은 `GET http://127.0.0.1:21028/health`(AIProxy 자체 주소. 다른 주소를 쓰려면 `COMPOSER_PLUS_HEALTH_URL`을 설정하세요)에 요청합니다. 실패 뒤에 이 확인이 한 번 이상 실패했거나 오류가 `Connection error.`였을 때만 채팅을 이어 갑니다. AIProxy가 실행 중일 때 AIProxy 자체 창에서 취소한 요청은 이어지지 않습니다. **재시작 후 이어서 실행**처럼 턴을 이어 갈 뿐 처음부터 다시 실행하지 않으므로, 실행 중이던 명령이 다시 실행될 수 있습니다. 제한(장애 한 번에 메시지 1개, 1시간에 2개)과 상태 패널의 목록은 메모리에만 보관되며, dsh를 다시 시작하면 초기화됩니다. `429`, `500` 또는 `503` `upstream_rejected`, `504` `upstream_timeout` 또는 `409` `session_busy`는 상태 확인 없이 3분 후 한 번 더 시도합니다. 답변 스트리밍이 시작된 뒤에 AIProxy가 이 오류를 쓰면 이어지지 않습니다.

- **내용 검색**은 dsh 자체 검색이므로 dsh의 제한을 그대로 가집니다. 사용자와 어시스턴트 메시지만 검색합니다. 도구 출력(명령, 파일 내용, 결과)과 추론은 검색하지 않으며, 사용자, 어시스턴트, 도구 메시지를 고르는 필터도 없습니다. 단어 일부가 아니라 단어 전체가 일치해야 합니다(`deploy`로는 `deployment`를 찾을 수 없음). 악센트가 있는 글자는 악센트 없이도 일치합니다(`seker`로 `şeker`를 찾음). 채팅마다 한 행에 dsh의 240자 발췌가 표시되며, 최대 20행입니다.
- **내용 검색**의 비용은 실제 채팅 로그 247개의 사본으로 측정했습니다(159 MB, dsh 0.2.1-rc.2, Apple Silicon, 32 GB). 시작 후 첫 검색에서 약 15초 동안 색인을 만듭니다. 그중 약 7초 동안 dsh의 Host가 아무 응답도 하지 않으므로, 다른 채팅의 스트리밍이 그 순간 멈춥니다(페이지 자체는 멈추지 않습니다). Host의 메모리는 최고 약 1.1 GB 늘어납니다. 1분 뒤에도 시작 때보다 약 0.5–0.6 GB 많은 상태가 dsh를 종료할 때까지 유지됩니다. 색인 파일은 약 165 MB입니다. 이후 검색은 약 0.5초 걸립니다. 재시작 후 첫 검색은 약 1초 걸리고(새 채팅이나 바뀐 채팅만 추가) 메모리가 약 70 MB 늘어납니다. 컴퓨터 메모리가 적다면 이 기능을 끄세요.
- **내용 검색**은 dsh를 다시 시작한 뒤에만 적용됩니다. 같은 dsh 홈을 쓰는 모든 dsh가 색인 파일을 함께 쓰므로, 이런 dsh는 한 번에 하나만 실행하세요(dsh는 색인 파일 하나에 소유자 하나만 허용합니다).
- **턴 되돌리기**는 git 저장소에서만, 그리고 채팅 폴더 안에서만 파일을 되돌립니다. 채팅마다 최신 스냅샷 50개를 보관합니다. 무시된 파일(`.gitignore`, `info/exclude`, 전역 ignore 파일), 빈 폴더, 심볼릭 링크, 서브모듈은 되돌리지 않습니다. 스냅샷을 만들 때 무시되던 파일은 턴이 ignore 규칙을 바꾸었더라도 절대 삭제하지 않습니다. git이 읽을 수 없는 파일은 스냅샷에서 빠집니다. 메시지를 보낼 때마다 채팅 폴더에 `git add --all`을 한 번 실행해 비공개 저장소에 넣습니다. 추적되지 않는 파일이 많은 아주 큰 폴더에서는 몇 초 걸릴 수 있고, 다음 도구 호출이 이를 기다립니다(최대 10초. 그 뒤 스냅샷은 백그라운드에서 마무리됩니다). 내 저장소의 `git gc`가 오래된 스냅샷에 필요한 객체를 지우면, 그 파일은 되돌리지 못한 파일로 표시됩니다. 입력란에는 메시지의 텍스트만 돌아옵니다. 이미지나 파일은 다시 추가하세요. 하위 에이전트 채팅에는 ↶가 없습니다(하위 에이전트의 파일 변경은 그 하위 에이전트를 시작한 채팅의 변경으로 칩니다). 내보낸 채팅(`/export`)에는 철회한 메시지가 그대로 남아 있습니다. 숨겨진 표시 하나로 채팅 일부를 철회하는 아이디어는 SiriLee의 [dsh-rewind-plugin](https://github.com/SiriLee/dsh-rewind)(MIT)에서 가져왔습니다. Composer Plus는 그 코드를 전혀 쓰지 않습니다.
- **채팅 삭제**에는 dsh의 보관 기능(dsh 0.2.0 이상)이 필요합니다. 15초 안에 멈추지 않거나 다른 dsh가 잡고 있는 채팅(또는 그 하위 에이전트 채팅 중 하나)은 보관된 상태로 남고, 아무것도 이동하지 않습니다. macOS가 아닌 시스템에서는 휴지통 폴더가 채팅 기록과 같은 디스크에 있어야 합니다. 열려 있는 채팅을 삭제하면, 그 채팅은 dsh를 다시 시작할 때까지 dsh 메모리에 보관되고 숨겨진 상태로 남습니다. 휴지통은 직접 비우세요. dsh는 휴지통을 비우지 않습니다.
- dsh의 대기열에는 `move` 동작이 없습니다. 그래서 플러그인의 Host 쪽이 dsh의 대기열 안에서 대기 중인 메시지 자체를 옮깁니다(한 번의 변경, 같은 메시지). 이미지나 파일이 있는 메시지도 이동할 수 있습니다. 내 메시지만 이동할 수 있습니다. 대기열에 있는 목표 라운드나 질문에 대한 답변은 제자리에 남습니다. 끄는 중에 메시지 전송이 시작되면 아무것도 이동하지 않고, 알림으로 이를 알려 줍니다.
- 새 버전이 dsh 설정을 하나도 바꾸지 않으면 dsh 0.2.1은 업데이트를 바로 로드합니다. 그 밖의 경우와 dsh 0.2.0에서는 업데이트를 로드하려면 dsh를 다시 시작하세요. 플러그인은 dsh를 대신 재시작하지 않습니다. dsh 플러그인 관리자가 없는 웹/CLI 프로필은 새 버전을 알리기만 합니다.
- **Composer Plus N의 새로운 기능**은 **애플리케이션 언어**의 언어로 노트를 보여 줍니다. 다른 지역이 붙은 UI 언어는 기본 언어의 노트를 받습니다(`en-GB`는 영어 노트, `zh-TW`는 `zh`의 중국어 노트). 노트가 없는 언어(다른 언어 팩이 추가한 언어, 또는 `pt-BR`이 아닌 `pt-PT`)에서는 영어 노트를 보여 줍니다. 노트는 새 버전에 함께 들어 있습니다. 실행 중인 사본에 읽을 수 있는 노트 파일(`release-notes.json`)이 없으면 GitHub의 영어 노트를 보여 줍니다.
- dsh가 실행 중일 때 설치된 버전(설정 → 플러그인 이나 복사한 폴더로 한 업데이트)은 dsh를 다시 시작해야 로드됩니다. 그때까지 **Composer Plus 업데이트** 는 실행 중인 버전을 보여 주고 다시 시작하라고 합니다. 그 버전의 **Composer Plus N의 새로운 기능** 창은 그 버전의 첫 시작 때 한 번 표시됩니다. 이 플러그인을 처음 설치한 뒤의 첫 시작에는 창이 표시되지 않습니다. **이 버전의 새로운 기능** 은 실행 중인 버전의 노트를 엽니다.
- 노트 아래의 GitHub 별표 줄은 저장소에 별표를 주었는지 알 수 없습니다. 플러그인은 이를 위해 네트워크를 호출하지 않습니다. 브라우저(와 데스크톱 앱)마다 기록을 따로 저장하므로, 다른 브라우저에서는 이 줄이 한 번 더 표시될 수 있습니다.
- **메모와 함께 거부**는 메모를 대기 중인 턴에 메시지로 보낸 다음 요청을 거부합니다. dsh는 메모를 채팅에 사용자의 메시지로 표시합니다. 메모 입력란이 열려 있는 동안 카드에는 **취소**와 **거부**만 표시되므로, 실수로 클릭해도 요청이 허용되지 않습니다. `Esc` 또는 **취소**를 누르면 dsh의 버튼이 다시 나타납니다. 빈 메모는 아무것도 보내지 않습니다(dsh 자체의 **거부**를 쓰세요). 메모를 보낸 뒤 거부가 실패하면(예를 들어 그사이에 요청이 다른 곳에서 응답된 경우) 메모는 채팅에 남고, 모델은 다음 단계에서 메모를 읽습니다. dsh에는 카드 동작용 슬롯이 없어서 버튼을 dsh의 승인 카드 마크업(`data-approval-key`)에 넣습니다. dsh 업데이트로 그 마크업이 바뀌면 버튼은 표시되지 않고, dsh 자체의 **거부**는 전과 같이 동작합니다. 메모는 최대 4,000자까지 쓸 수 있습니다.
- **비밀 값 입력**은 값의 정확한 문자열만 숨깁니다. 같은 채팅의 이후 도구 결과에서는 값이 `[secret]`으로 바뀝니다. 하지만 에이전트는 셸 명령으로 파일을 읽고 값을 다른 형태(base64, 일부분, 공백을 넣은 형태)로 출력할 수 있으며, 그 형태는 모델에 전달됩니다. 에이전트 자체의 파일 도구(read, grep, write, edit, apply_patch)는 비밀 값 폴더를 열 수 없습니다. 값이 흔한 단어이기도 하면 그 채팅의 다른 결과에도 `[secret]`이 표시됩니다. 파일은 턴이 끝날 때까지 남습니다. 턴 도중 dsh가 종료되면 다음 시작 시 삭제됩니다. 한 채팅에는 한 번에 하나의 요청만 열려 있을 수 있습니다. 이 도구는 모델 요청마다 약 870자(추정 약 220토큰)를 더합니다. 사용하지 않을 때는 끄세요. 하위 에이전트와, Damon이 시작했거나 맡긴 작업을 하는 채팅에는 카드가 표시되지 않으며, 에이전트는 필요한 비밀 값을 상위 에이전트(상위 에이전트가 사용자에게 묻습니다)나 Damon(Damon이 사용자에게 묻습니다)에게 알립니다.
- **답장에 인용**은 페이지에 보이는 그대로 텍스트를 인용합니다. 코드 블록, 표, 목록은 Markdown 기호 없이 일반 줄로 들어갑니다. 선택이 한 메시지에서 시작해 다른 메시지에서 끝나거나 도구 행에 걸치면(dsh 0.2.0과 0.2.1에서는 생각 과정이나 본인 메시지에 걸쳐도) 마우스 오른쪽 클릭으로 브라우저나 데스크톱 앱의 일반 메뉴가 열립니다. 선택 영역 밖을 마우스 오른쪽 버튼으로 클릭해도 같습니다. 한 메시지 안에서 선택한 다음 선택 영역을 마우스 오른쪽 버튼으로 클릭하세요. dsh에는 선택한 메시지 텍스트용 메뉴 슬롯이 없어서 메뉴는 dsh의 채팅 구조로 메시지를 찾습니다. dsh 업데이트로 이 구조가 바뀌면 일반 메뉴가 열립니다. dsh 0.2.2 이상에서는 이 기능이 켜져 있는 동안 선택 영역 위에 나오는 dsh 자체의 인용 버튼이 나타나지 않습니다. dsh 0.2.0과 0.2.1에서는 인용이 입력란 끝에 들어가면 다음에 입력하는 줄이 그 아래에서 시작하도록 빈 줄이 하나 더 들어갑니다. dsh는 보낼 때 끝의 빈 줄을 지웁니다.
- **파일 미리 보기에서 인용**은 dsh 자체의 파일 미리 보기를 읽습니다. 줄 번호는 미리 보기의 각 줄에서 가져오므로 코드와 텍스트 파일에서는 정확합니다. Markdown 파일은 서식이 적용된 페이지로 보이므로, 그 인용은 Markdown 기호가 없는 텍스트이고 줄 번호도 없습니다. PDF 인용에는 줄이 아니라 페이지가 들어갑니다. 선택이 경로 헤더에 있거나, 다른 뷰어(스프레드시트, Office 파일, 이미지)에 있거나, 열린 두 파일에 걸치면 버튼이 나타나지 않습니다. 오른쪽 사이드바가 전체 화면일 때도 나타나지 않습니다(그때는 입력란이 화면에 없습니다). dsh에는 그곳의 선택용 슬롯이 없어서 버튼은 dsh의 마크업으로 미리 보기를 찾습니다. dsh 업데이트로 이 마크업이 바뀌면 버튼이 나타나지 않습니다. 입력란에는 선택한 텍스트만 들어갑니다. 나중에 파일이 바뀌어도 인용은 바뀌지 않습니다.
- **사이드 채팅**의 읽기 전용은 dsh 자체의 읽기 전용 모드에 의한 것입니다. 파일 도구는 쓸 수 없고, 셸 명령은 쓰기가 없는 dsh 샌드박스에서 실행됩니다(샌드박스를 시작할 수 없으면 실행되지 않습니다). 그래도 에이전트는 dsh 승인 카드로 더 많은 권한을 요청할 수 있고, 네트워크 호출(예: API 요청)은 컴퓨터 밖의 무언가를 바꿀 수 있습니다. 복사본은 대기열에 기다리는 메시지가 없던 가장 최근 시점에 만들어집니다. 그래서 대기열에 메시지가 기다리는 동안 한 질문은 그 뒤에 일어난 일을 보지 못합니다. 채팅에서 실행 중인 단계는 복사본에서 닫히므로, 사이드 채팅은 그 단계의 시작은 알지만 결과는 모릅니다. 사이드 채팅은 일반 채팅입니다. 사이드바에 남고 모델 사용량에 포함되니 거기서 보관하세요. 가져오기는 사이드 채팅 자신의 메시지만(최대 12,000자), 각 질문의 마지막 답변만 가져옵니다. 도구 호출 사이의 에이전트 메모는 포함되지 않습니다. dsh는 플러그인이 오른쪽 사이드바에 채팅을 표시할 슬롯을 제공하지 않으므로 사이드 채팅은 메인 화면에서 열립니다.
- **diff 메모**는 변경 사항 패널에서만 동작하며 dsh 자체의 마지막 턴 보기에서는 동작하지 않습니다. 범위는 diff의 한 블록(한 `@@` 부분) 안에 있어야 합니다. 메모는 이 브라우저의 저장소에 보관되므로 다른 브라우저나 다른 컴퓨터의 dsh에서는 보이지 않습니다. Tether는 자체 메모를 메모리에 보관합니다. 메모는 클릭할 때의 줄을 그대로 보관하므로, 에이전트가 나중에 파일을 바꿔도 메모에는 이전 줄과 번호가 남습니다. 채팅당 최대 50개, 메모당 최대 2,000자, 40줄입니다(넘으면 `…` 줄).
- **이 채팅에서 허용**은 허용한 순간부터 시간 제한을 셉니다. 새 시간 제한은 유효한 허용에 즉시 적용되므로, 더 짧은 시간 제한은 허용을 즉시 끝낼 수 있습니다. 버전 1.12 이하의 허용에는 시간 정보가 없습니다. 업데이트 후 에이전트가 그 도구들에 대해 한 번 더 묻습니다.
- **긴 붙여넣기를 파일로**는 채팅 입력란에 5,000자보다 긴 일반 텍스트를 붙여넣을 때만 작동하며, 이 한도는 고정입니다. dsh는 붙여넣는 즉시 파일을 프로젝트 폴더가 아니라 dsh 폴더 안의 자체 첨부 파일 저장소에 업로드하고 삭제하지 않습니다. 카드를 제거하거나 보내지 않아도 파일은 남습니다. 페이지를 다시 불러오면 파일 카드는 남지 않습니다(dsh는 초안 텍스트만 보관합니다). 그때는 텍스트를 다시 붙여넣으세요. 모델은 파일 경로를 받아 파일 도구로 읽습니다. 이미지나 파일이 포함된 붙여넣기, `/`로 시작하는 초안(명령), 서브에이전트 채팅, 파일을 받을 수 없는 입력란에서는 일반 붙여넣기가 유지됩니다. Tether(iPhone)에는 이 기능이 없습니다.
- **입력란 포커스 유지**는 `/` 명령이나 스킬을 보낸 뒤에만 포커스를 돌려줍니다. dsh가 명령을 처리하는 몇 밀리초 동안 입력란이 읽기 전용이므로, 그동안 누른 키는 사라집니다. dsh의 `/` 메뉴가 아직 열려 있으면 `Enter`는 강조된 행을 선택하고 메시지를 보내지 않습니다.
- **입력 기록**은 dsh 0.2.3 이상에서 기본적으로 꺼져 있습니다. 거기서는 dsh가 `↑` / `↓`로 이전 메시지를 직접 불러옵니다. 사용하려면 **설정 → Composer Plus**에서 켜세요. 켜면 dsh 자체 기능 대신 Composer Plus가 이 키를 처리합니다.
- **질문 카드를 창에 맞추기**는 dsh의 질문 카드만 바꾸고 계획 검토 카드는 바꾸지 않습니다. 카드는 dsh의 마크업(`data-question-key`, `data-question-scroll`)으로 찾습니다. dsh 업데이트로 이 마크업이 바뀌면 카드는 dsh가 그리는 대로 보입니다. 카드 높이는 채팅이 아니라 창을 따릅니다. 좁은 사이드 패널 안의 채팅에서는 높은 카드가 채팅 위로 넘칠 수 있습니다.
- **채팅 헤더를 창에 맞추기**는 dsh가 생성한 클래스 이름(`_titleRow`, `_titleCluster`, `_crumbs`, `_headerActions`, `_headerUtilities`)으로 채팅 헤더를 찾습니다. dsh에 헤더 레이아웃용 훅이 없기 때문입니다. dsh 업데이트로 이 이름이 바뀌면 헤더는 dsh가 그리는 그대로 보입니다. 아주 좁은 채팅 열에서는 헤더가 두세 줄을 차지할 수 있어 메시지 위의 공간이 줄어듭니다.
- **채팅 헤더에 실행 중인 하위 에이전트 표시**는 dsh 자체 카운터의 글자와 목록 순서(실행 중인 하위 에이전트 먼저)만 바꿉니다. 하위 에이전트 채팅에서 채팅 제목 옆의 목록은 dsh의 순서를 유지합니다. 채팅의 직접 하위 에이전트(dsh와 같은 수)를 세며, 하위 에이전트의 하위 에이전트는 세지 않습니다. dsh는 열린 목록을 플러그인용 자리 없이 그리므로, 전체 수 줄은 dsh 목록 구조(`role="tree"`) 위에 들어갑니다. dsh 업데이트로 이 구조가 바뀌면 목록에 전체 수 줄이 없고, 헤더는 계속 실행 중인 수를 보여 줍니다.
- **모바일 연결**은 macOS에서만 작동합니다(`en0`, `openssl`, `swift`, `dns-sd` 사용). 고정 포트 19390과 19391을 쓰므로, Mac마다 한 번에 dsh 하나에서만 실행할 수 있습니다(각 Mac은 휴대폰의 Mac 목록에서 항목 하나입니다). `apns.json`에 APNs 키가 있으면(`tether/README.md` 참고) Mac이 Apple 푸시 서비스로 알림을 보내므로 Tether가 닫혀 있어도 알림이 옵니다. Mac은 깨어 있고 dsh가 열려 있어야 합니다. 키가 없으면 휴대폰은 Tether가 열려 있거나 막 백그라운드로 간 동안에만 알림을 받습니다. Tether에서 "Settings → Notifications → Send notifications"를 켜기 전에는 Tether가 알림을 보내지 않습니다. Tether는 이 설정과 시간대를 페어링된 Mac마다 따로 저장합니다. 이 설정은 Mac마다 기본적으로 꺼져 있으며, 켤 때 iOS가 권한을 요청합니다. iOS 앱은 아직 App Store에 없습니다. Xcode로 `tether/ios`에서 빌드하세요. "Tailscale only"를 켜도 Mac에 Wi-Fi 또는 이더넷 주소가 있어야 합니다(게이트웨이는 그런 주소가 있을 때만 시작됩니다). 액세스 로그는 Mac마다 따로 있으며, 가장 최근의 시도 200개만 보관합니다. 1분 안에 반복된 시도는 새 행을 만들지 않고 같은 행의 횟수를 하나 늘립니다. 각 알림에는 Mac과 채팅의 프로젝트(`Studio Mac · recipe-box`), 채팅 제목, 본문이 표시됩니다. Turn finished에는 에이전트의 마지막 답변이 표시됩니다. APNs 키가 있으면 이 본문은 Apple의 푸시 서비스를 거칩니다. Tether의 앱 잠금은 iPhone 잠금 화면의 알림 미리보기를 숨기지 않습니다. iOS 설정에서 끄세요. Tether의 초록 점은 Mac을 따릅니다. dsh에서 연 채팅은 휴대폰에서도 점이 사라집니다. Tether에서 연 채팅은 dsh에서도 점이 사라집니다(dsh 창이 열려 있으면 약 3초 안에). 그래서 휴대폰과 dsh의 개수가 같습니다. 이를 위해 dsh 창은 **모두 읽음으로 표시**와 같은 dsh 부분(공개 API가 아님)으로 dsh의 읽지 않음 목록을 바꿉니다. 보관된 채팅은 dsh처럼 휴대폰에서도 점이 없습니다. Composer Plus에 이 목록이 없는 Mac(이전 버전)은 Tether에 초록 점을 표시하지 않습니다.
- **원격 컴퓨터**를 쓰려면 두 Mac 모두에 Tailscale이 있어야 하고, 여는 대상 Mac에 이 기능을 켠 Composer Plus가 있어야 합니다. 그 Mac은 잠자기 상태가 아니어야 하며 dsh가 실행 중이어야 합니다. 선택 메뉴는 왼쪽 사이드바가 열려 있을 때만 표시됩니다(아이콘만 보이는 상태에서는 표시되지 않습니다). 다른 Mac의 페이지에 자체 선택 메뉴가 없으면(그쪽 Composer Plus가 1.23.0보다 오래된 경우) 이 Mac의 선택 메뉴가 같은 위치에서 그 페이지 위에 표시됩니다. 그쪽이 1.23.0 이상이면 그 Mac의 페이지에 그쪽 Composer Plus 버전의 선택 메뉴가 표시됩니다(이전 버전은 두 부분 대신 버튼 하나를 표시합니다). 연 컴퓨터마다 그 페이지가 메모리에 남으며, 이 기능을 끄거나 dsh를 다시 시작할 때까지 유지됩니다. 컴퓨터가 응답하지 않았다면(잠자기 상태였거나 Tailscale이 꺼져 있었다면) 그 페이지는 남지 않습니다. 다시 선택하면 페이지를 다시 불러옵니다. 데스크톱 앱에서 다른 Mac의 페이지는 임베드된 페이지입니다. dsh 자체의 키보드 단축키(예: 새 채팅)는 그 안에서 작동하지 않으며, 파일 다운로드, 마이크, 알림도 그곳에서 작동하지 않습니다. 그곳의 **복사** 버튼은 페이지의 복사 명령으로 텍스트를 복사합니다. 데스크톱 앱이 그 페이지에 클립보드 권한을 주지 않기 때문입니다. 그곳에서는 이미지 복사, 버튼으로 붙여넣기, 텍스트 준비에 5초보다 오래 걸리는 복사(예: 매우 긴 채팅의 **세션을 Markdown으로 복사**)가 작동하지 않습니다. 그 페이지의 dsh **브라우저** 탭은 dsh의 웹 버전(임베드된 프레임)을 씁니다. 많은 사이트(예: GitHub, Google)가 프레임 안에 표시되기를 거부하며, 탭은 오류 없이 빈 채로 남습니다. 그곳에서 연 `localhost` 주소는 다른 Mac이 아니라 이 Mac에서 열립니다. **시스템 브라우저에서 열기**를 쓰거나, **이 Mac**을 클릭한 뒤 그곳에서 **브라우저** 탭을 여세요. macOS에서는 그 페이지가 창 전체를 채우고, 이 Mac의 페이지처럼 자체 제목 표시줄 줄을 그립니다. 창을 옮기려면 신호등 버튼 옆 영역을 드래그하세요. 포트 19392를 씁니다(Mac마다 다른 컴퓨터를 받아들일 수 있는 dsh는 하나뿐입니다). 다른 Mac의 페이지에서 선택 메뉴는 이 Mac의 컴퓨터들 사이에서만 전환하므로, 다른 Mac을 거쳐 세 번째 Mac을 열 수 없습니다. 두 부분은 페어링되어 있고 연결할 수 있는 컴퓨터만 셉니다(다시 페어링해야 하는 컴퓨터는 세지 않습니다). 그런 컴퓨터가 한 대뿐이면 **컴퓨터 추가…**는 오른쪽 클릭(터치스크린에서는 길게 누르기)으로 여는 메뉴나 **설정 → Composer Plus → 원격 컴퓨터**에 있습니다. 다른 Mac의 페이지가 15초 안에 아무것도 표시하지 않으면(로드되지 않았거나, 비어 있거나, 그쪽 dsh가 닫혀 있거나 아직 시작 중이거나 다른 버전이면) **이 Mac으로 돌아가기**와 **다시 시도**가 있는 메시지가 그 페이지를 덮습니다. 데스크톱 앱에서 15초보다 오래 걸리는 페이지에는 메시지가 먼저 표시되고, 페이지에 무언가 표시되면 메시지가 사라집니다. dsh web에서는 이 Mac이 다른 Mac의 페이지를 읽을 수 없으므로, 로드되었지만 비어 있는 페이지에는 메시지가 표시되지 않습니다. 데스크톱 앱에서는 다른 Mac의 페이지가 자체 선택 메뉴를 표시하지 않는 동안(예: 그 사이드바가 아이콘만 보이는 상태일 때) 이 Mac의 선택 메뉴도 그 페이지 위에 표시됩니다.
- 세션 링크는 채팅 안에서 작동하지만, 클릭해도 채팅이 열리지는 않습니다. **메시지 링크 복사**로 만든 링크는 dsh 0.2.1 이상에서만, 그리고 채팅 안의 메시지에서만 그 메시지를 엽니다(dsh 0.2.0에는 사용자 텍스트 규칙이 없으므로, 링크는 복사되지만 일반 텍스트로 보입니다). 되돌리기로 빠진 메시지나, 압축으로 dsh가 불러오는 기록에서 빠진 메시지는 보여 줄 수 없습니다. 이때 링크가 그렇다고 알려 줍니다. 🔗 버튼은 dsh의 메시지 행에 붙습니다. dsh 업데이트로 그 마크업이 바뀌면 버튼이 표시되지 않습니다.
- **모두 읽음으로 표시**는 공개 API가 아닌 dsh의 일부(dsh 세션 상태의 `completionUnread` 목록)를 통해 dsh 자체의 읽지 않음 점을 바꿉니다. dsh 업데이트로 이 이름이 바뀌면 항목이 표시되지 않습니다. 이 항목은 dsh의 프로젝트 "…" 메뉴에 들어가는데, 이 메뉴에는 플러그인용 슬롯이 없습니다. dsh가 이 메뉴를 바꾸면 이 항목도 표시되지 않습니다.
- **대기 중인 메시지 제자리 편집**은 그사이 전송이 시작된 메시지를 바꾸지 않고, 그사이 바뀐 메시지(예: iPhone의 Tether에서 바꾼 메시지)를 덮어쓰지 않으며, 알림으로 이를 알려 줍니다. 새 이미지에는 이미지를 받는 모델이 필요하고(dsh 자체의 이미지 제한이 적용됩니다), 새 파일은 업로드가 끝나야 저장할 수 있습니다. 내 대기 중인 메시지만 편집할 수 있고, 대기열의 목표 라운드나 질문에 대한 답변은 편집할 수 없습니다. 플러그인을 업데이트한 뒤에는 텍스트만 바꾸는 편집만 바로 되며, 이미지나 파일이 있는 메시지를 저장하려면 먼저 dsh를 다시 시작해야 합니다(Host 쪽은 시작할 때 로드됩니다).
- **다시 실행**은 되돌린 채팅을 절대 바꾸지 않습니다. 되돌리기 직전 시점부터 새 채팅을 시작하므로(dsh 자체 포크, 같은 모델 컨텍스트), 새 채팅은 새 ID와 제목을 가집니다. 채팅의 가장 최근 되돌리기만, 한 번만, 그리고 그 뒤에 아무것도 없을 때만 다시 실행할 수 있습니다(새 메시지를 보내면 이 선택지가 사라집니다). 되돌린 뒤 내가 바꾼 파일은 덮어쓰기 상자를 체크하지 않는 한 유지됩니다. 다시 실행에는 되돌리기가 보관한 스냅샷이 필요합니다(같은 50개 범위). 이 버전 이전에 한 되돌리기나 **채팅만**으로 한 되돌리기는 메시지만 다시 가져옵니다.
- **트리** 브랜치 맵은 각 화살표가 어디로 가는지 추측합니다. git은 브랜치가 어느 브랜치로 병합되었는지 저장하지 않기 때문입니다. 병합된 브랜치는 병합 커밋으로 그 브랜치를 처음 받아들인 브랜치를 가리킵니다. 대기 중인 브랜치는 그 브랜치가 시작된 가장 가까운 브랜치(메인 브랜치 우선)를 가리킵니다. 두 브랜치가 같은 커밋에서 시작되었으면 맵이 잘못된 브랜치를 고를 수 있습니다. fast-forward로 앞으로 이동한 브랜치에는 병합 커밋이 없으므로, 그 브랜치의 **병합됨** 라벨을 클릭해도 아무것도 열리지 않습니다. 메인 브랜치는 `origin`의 기본 브랜치이고, 없으면 `main` 또는 `master`, 그것도 없으면 열려 있는 브랜치입니다. 맵은 최신 커밋 20,000개를 읽고 브랜치를 최대 60개까지 보여 줍니다. 기록이 더 길면 일부 화살표가 틀릴 수 있다고 알려 줍니다. squash나 rebase로 병합한 브랜치(예: GitHub에서)는 **대기 중**으로 표시됩니다. git이 그 커밋과의 연결을 저장하지 않기 때문입니다.
- **이 채팅**은 dsh의 파일 도구(`write`, `edit`, `str_replace_editor`, `apply_patch`)가 쓴 파일만 셉니다. 명령(`bash`)이 바꾼 파일은 이 보기에 없고, **커밋 안 됨**에 표시됩니다. 채팅의 턴 되돌리기 스냅샷이 없으면(턴 되돌리기 꺼짐, dsh-rewind-plugin 설치됨, 또는 플러그인보다 오래된 채팅) 보기는 마지막 커밋과 비교하고 그렇다고 알려 줍니다. 턴 되돌리기는 채팅마다 최신 스냅샷 50개를 보관합니다. 더 긴 채팅에서는 보기가 보관된 가장 오래된 스냅샷과 비교하고, 어느 메시지부터인지 알려 주며, 그 이전의 변경은 세지 않습니다. **공백 변경 숨기기**는 `git diff -w`입니다. 줄 안의 공백만 바뀐 줄도 숨겨집니다.
- **GitHub 이슈 열기**에는 dsh의 PATH에 있는 GitHub CLI(`gh`)와 채팅 폴더의 GitHub 원격 저장소가 필요합니다. 최대 60초 동안 실행됩니다. `gh`가 더 오래 걸리면, 이슈가 GitHub에는 만들어졌지만 목록에는 링크가 없을 수 있습니다(다시 클릭하기 전에 GitHub를 확인하세요. 목록은 끝난 실행에서만 링크를 읽으므로, 다시 클릭하면 두 번째 이슈가 열릴 수 있습니다). GitHub 원격 저장소가 둘 이상인 폴더는 `gh` 자체의 기본값(`gh repo set-default`)을 씁니다.
- **이슈 보고**는 Composer Plus 저장소(`furkancak1r/dsh-composer-plus`)에만 이슈를 열며, 사용자의 프로젝트에는 열지 않습니다(프로젝트에 열려면 기능 아이디어의 **나중에** 목록에서 **GitHub 이슈 열기**를 사용하세요). 초안을 쓰려면 dsh에 기본 모델이 있어야 하고, 이슈를 열려면 로그인된 GitHub CLI(`gh`)가 있어야 합니다. 초안은 항상 영어입니다. 모델이 세부 사항을 틀릴 수 있으므로, **이슈 열기**를 클릭하기 전에 초안을 읽어 보세요. 이슈를 여는 작업은 최대 60초 동안 실행됩니다. 한 시간 안에 같은 제목과 텍스트로 다시 열면 복사본 대신 이전 이슈를 보여 줍니다. **GitHub에서 대신 열기**는 링크를 짧게 유지하려고 아주 긴 설명을 자릅니다.
- **이 파일을 변경한 채팅**은 **이 채팅**처럼 dsh의 파일 도구(`write`, `edit`, `str_replace_editor`, `apply_patch`)만 압니다. 명령(`bash`)으로 만든 변경은 목록에 나오지 않습니다. 저장소의 최신 채팅 300개(만든 시점 기준)를 읽고, 더 있으면 그렇다고 알려 줍니다. 최대 100행을 보여 줍니다. 이름이 바뀐 파일은 도구가 쓴 이름으로 표시됩니다. 폴더가 저장소 밖에 있는 채팅(같은 파일로 가는 다른 경로를 통한 경우도 포함)은 세지 않습니다. dsh를 시작한 뒤 처음 열 때는 저장소의 모든 채팅 로그를 읽습니다(채팅 275개에 약 4초). 그 뒤로 열 때는 그 이후에 바뀐 채팅만 읽습니다.
- **채팅 행의 Git 브랜치**는 현재 브랜치가 아니라, 마지막 턴이 시작되거나 끝날 때 채팅 폴더가 있던 브랜치를 보여 줍니다. 턴 밖에서 브랜치를 바꾸면 다음 턴 뒤에 표시됩니다. 이 버전 이전의 채팅에는 다음 턴까지 배지가 표시되지 않습니다. 배지는 dsh의 채팅 행 마크업 안에 들어갑니다(dsh에는 그곳에 슬롯이 없습니다). dsh 업데이트로 그 마크업이 바뀌면 배지가 표시되지 않습니다. 배지는 “하나의 목록”에서만 표시됩니다.
- **채팅별 브랜치**를 계획 모드에서 쓸 때: dsh는 `/plan <메시지>`를 메시지가 아니라 명령으로 보냅니다. 그래서 Composer Plus가 dsh 입력란에서 명령 전송을 가로챕니다(공개 API가 아님). dsh 업데이트로 이것이 바뀌면, **새 브랜치**를 고른 상태의 `/plan <메시지>`는 열린 새 채팅에서 dsh 자체 명령으로 실행됩니다. Host가 새 채팅에서 계획 모드를 켜지 못하면 브랜치 폴더는 남고 메시지는 보내지지 않습니다. 따라서 새 채팅이 기본 모드에서 파일을 바꾸지 않습니다.
- **채팅별 브랜치**: 채팅의 브랜치 폴더(`<project>/.worktrees/<name>`)가 삭제되면(예: 채팅 자신의 에이전트가 worktree를 제거하고 브랜치를 삭제할 때) 채팅의 다음 단계에서 채팅이 그 폴더 밖으로 옮겨집니다. 브랜치 폴더의 프로젝트는 사이드바에서 사라지고, 채팅은 그룹 없음 아래에 표시되며 열린 상태로 유지됩니다. dsh 0.2.1 이상에서는 채팅이 프로젝트의 기본 폴더에서 계속되고, 모델은 새 폴더에 대한 안내를 받습니다. dsh 0.2.0에서는 채팅이 삭제된 폴더를 그대로 사용합니다. 그곳에서 실행하는 명령은 새 채팅을 시작할 때까지 실패합니다. 어떤 채팅도 사용하지 않는 삭제된 브랜치의 프로젝트도 사이드바에서 사라집니다. Composer Plus는 시작할 때와 30초마다 브랜치 폴더를 확인하며, 사이드바 필터가 없어도 됩니다. 채팅이 옮겨지는 동안 같은 저장소의 **새 브랜치**는 "다시 시도하세요"라고 답합니다. 스위치를 끄면 dsh 자체 오류("working-directory: directory does not exist")가 다시 표시됩니다.
- **작업 공간 트리의 브랜치**은(는) 클릭 없이 git에 씁니다. 채팅을 옮길 때 프로젝트 폴더를 이전 브랜치로 되돌리고(`git switch`) worktree를 추가합니다(`git worktree add`). 브랜치, worktree, 파일은 절대 삭제하지 않습니다. dsh는 채팅의 폴더를 바꿀 수 없으므로, 옮겨진 채팅은 복사본(새 id를 가진 dsh 자체 포크)이고 이전 채팅은 보관됩니다. 복사본은 멈춘 작업을 이어서 합니다. 브랜치가 생겼을 때 실행 중이던 도구 호출은 거부로 끝나고, 에이전트는 새 폴더에서 그것을 다시 실행합니다. 이전 채팅의 목표는 함께 옮겨지지 않습니다. 폴더가 저장소의 메인 폴더인 채팅만 옮겨지며, 그 턴에서 만들고 전환한 브랜치(`git switch -c`, `git checkout -b`)일 때만 옮겨집니다. `git branch`만으로 만든 브랜치, 커밋되지 않은 변경이 있는 폴더, 연결된 worktree, 하위 폴더는 아무것도 옮기지 않습니다. 트리에는 `<project>/.worktrees/` 바로 아래에 있고 브랜치가 있는 worktree만 표시됩니다. 분리된(detached) worktree나 다른 위치의 worktree는 표시되지 않습니다. 복사본은 원래 채팅이 열려 있던 채팅일 때만 저절로 열립니다(플러그인은 dsh의 사이드바 행에서 이를 읽습니다). 그 외에는 브랜치 프로젝트에 있습니다.
- **채팅에서 찾기**는 페이지가 보여 주는 것만 검색합니다. 불러온 메시지와 답변이 대상이며(이전 것은 위로 스크롤하거나 **이전 기록 로드**를 클릭하세요), 닫힌 도구 단계와 도구 출력 안의 접힌 텍스트는 검색하지 않습니다. 일치 항목은 최대 2,000개까지 셉니다(그 뒤에는 "2000+"). 브라우저의 하이라이트 API를 씁니다(Chromium 105 이상, 데스크톱 앱에는 있습니다). 더 오래된 브라우저에서는 개수와 이동은 작동하지만 색은 표시되지 않습니다. Mac에서는 `Cmd+F`(Windows와 Linux에서는 `Ctrl+F`)가 화면에 채팅이 있을 때만 이것을 엽니다. 다른 곳에서는 브라우저 자체의 찾기가 전처럼 작동합니다. Mac에서 `Ctrl+F`는 텍스트 필드에서 macOS 기능(커서를 한 글자 앞으로 이동)을 그대로 유지합니다.
- **유휴 상태일 때 대기 중인 채팅 열기**는 dsh 창이 보는 동작만 압니다. 다른 앱에서 하는 작업은 세지 않으므로, dsh가 백그라운드에 있으면 30초 뒤에 대기 중인 채팅을 열 수 있습니다. dsh를 앞으로 가져오지는 않습니다. 키 입력, 클릭, 마우스 이동 없이 읽기만 하면 유휴 상태로 봅니다. dsh의 주황색 점(질문, 승인, 계획 검토) 또는 초록색 점(아직 열지 않은 완료된 턴)이 있는 채팅만 봅니다. 주황색 채팅이 먼저 열립니다. 초록색 채팅을 열면 그 점이 사라지므로, 다음 초록색 채팅의 30초는 다음 키 입력, 클릭, 마우스 이동, 스크롤 휠, 터치 뒤에 시작됩니다. 돌아왔을 때 다른 초록색 점은 그대로 있습니다. 서브에이전트의 요청은 부모 채팅에 표시됩니다. 기다리는 채팅이 화면에 있는 동안에는 다른 채팅을 열지 않습니다. 답하지 않고 떠난 채팅은 다음에 30초 동안 사용하지 않으면 다시 열릴 수 있습니다. 30초는 바꿀 수 없습니다.
- **다음 대기 중인 채팅** 은 **유휴 상태일 때 대기 중인 채팅 열기** 와 같은 채팅을 셉니다. dsh의 주황색 점(여기서 답할 수 있는 질문, 승인 또는 계획 검토)과 초록색 점(아직 열지 않은 완료된 턴)입니다. 하위 에이전트의 요청은 상위 채팅에 표시됩니다. dsh는 채팅이 기다리기 시작한 시각을 기록하지 않으므로, 순서는 이 창이 그 채팅을 본 순간부터 셉니다. 새로고침한 뒤에는 이미 기다리던 채팅이 dsh의 순서를 유지합니다. 이 키는 dsh 단축키입니다. Linux의 브라우저에서는 dsh의 키보드 단축키 페이지에서 지정하기 전까지 키가 없으며, 브라우저 확장 프로그램이나 다른 앱이 `Cmd+Shift+E`를 먼저 가져갈 수 있습니다. dsh의 사이드바 헤더에는 확장 슬롯이 없어서 버튼을 헤더 구조에 넣습니다. dsh 업데이트로 그 구조가 바뀌면 버튼은 표시되지 않지만 키는 계속 동작합니다. 좁은 사이드바에는 버튼이 없습니다.
- **선택지 버튼** 은 선택지 목록으로 끝나는 답변만 읽습니다. 이 목록은 1부터 번호가 매겨진 1~9개 항목의 번호 목록이며, 답변의 마지막 부분에 있고, "선택지" 또는 "다음 단계"라는 제목이나 굵은 줄 바로 아래에 있습니다(영어 "Options", "Choices", "Next steps"와 앱의 다른 언어에 있는 같은 단어도 포함). 답변 중간의 목록, 코드 블록 안의 목록, 다른 제목 아래의 목록에는 버튼이 표시되지 않습니다. Composer Plus는 에이전트에게 이런 목록을 쓰라고 요청하지 않습니다. 버튼은 최신 답변 아래에만, 채팅이 대기 중이고 입력란이 비어 있을 때 표시되며, 롤백으로 철회된 답변이 무엇인지 Composer Plus가 알게 된 뒤에만 표시됩니다. dsh의 질문 카드에서는 질문이 나타난 뒤 처음 0.8초 동안 1–9 키가 아무 일도 하지 않습니다. 그래서 다른 일을 하려고 누른 키가 아직 읽지 않은 선택지를 고르지 않습니다. dsh의 질문 카드에는 키 API가 없어서, 키는 dsh의 마크업에서 카드의 버튼을 찾습니다. dsh 업데이트로 이 마크업이 바뀌면 키는 아무 일도 하지 않습니다.
- **승인 버튼** 는 모델이 규칙을 따라 문장을 `onay` 블록에 쓸 때만 작동합니다. 그렇지 않으면 예전처럼 문장을 복사해 붙여 넣으세요. 자동 검토는 여전히 모든 도구 호출을 확인합니다. 버튼은 입력 수고만 덜어 줍니다. 버튼은 최신 턴에만 나오고 내 최신 메시지 이후의 답변만 대상이므로 오래된 승인 문장으로 나중 단계를 승인할 수 없습니다. 영어와 터키어 알파벳 이외의 글자가 있는 문장에는 버튼이 없습니다. 코드 블록 숨김은 dsh의 채팅 마크업에 의존합니다. 이를 바꾸는 dsh 업데이트 후에는 문장이 다시 코드 블록으로 표시됩니다(버튼은 계속 작동합니다). 같은 답변에서 같은 문장을 담은 다른 언어의 코드 블록도 숨겨지거나 회색이 됩니다.
- **승인 버튼** 은 기본적으로 엄격한 "CANLI DEPLOY <PRODUCT> <SHA> ŞİMDİ" 줄에서 모든 제품 단어를 받습니다. 자동 검토가 일부 제품만 안다면 프로필의 `cordis.patch.yml`에서 플러그인 행에 그 제품을 적으세요(가상의 예: `- { id: composer-plus, config: { deployProducts: [shop, acme-web] } }`; 로컬 사본의 행 id는 다를 수 있습니다). 그러면 이 이름에만 버튼이 나오고, 프롬프트 규칙과 알림도 이 이름을 적습니다. dsh는 시작할 때 설정을 읽고, 패치는 행의 `config` 전체를 바꿉니다.
- **승인 버튼** 은 블록의 어느 위치에든 자동 검토의 중지 단어 목록에 있는 단어(예: dur, bekle, iptal, silme, yok, "geri al", -masın 형태)가 있으면 버튼을 표시하지 않습니다. "Stop butonu"나 "silme koruması" 같은 이름 안의 단어도 마찬가지입니다. 자동 검토는 이런 단어가 있는 직접 입력한 승인을 철회일 수 있다고 읽기 때문입니다. "canlı değil", "deploy ayrı onayla", "yalnız yerel" 같은 비라이브 문구를 뺀 뒤에도 deploy, canlı 또는 yayın을 언급하는 블록은 자동 검토 배포 게이트의 보류 단어(예: bekleyin, "deploy … olmaz")가 있어도 버튼이 없습니다. 그러면 에이전트는 그 단어를 적은 알림을 받고 다른 단어로 블록을 다시 씁니다. 이것은 의미 검사가 아니라 단어 목록입니다. "durum"이나 "bekleme" 같은 단어는 버튼을 유지하고, 중지 단어 목록에 없는 보류 단어는 deploy, canlı, yayın이 없는 블록에서 버튼을 유지합니다(이런 블록을 클릭해도 대기 중인 배포가 보류될 수 있습니다).
- **어시스턴트 강조 상자**는 모델이 규칙을 따를 때만 작동합니다. 다른 채팅, Tether 앱, 이전 Composer Plus가 설치된 Mac, 다른 Markdown 뷰어에서는 상자가 표시로 시작하는 일반 인용으로 보입니다(예: `[!PROBLEM]`).
- 재시작 전에 보낸 알림을 클릭하면 dsh를 앞으로 가져오기만 합니다.
- 활성 프로젝트는 dsh에 저장되는 프로젝트 순서로 이동하므로, 새 순서는 재시작 후에도 유지됩니다. 어느 프로젝트에도 속하지 않은 채팅("그룹 없음")은 이동할 수 없습니다. dsh는 이 채팅을 항상 맨 마지막에 나열합니다.
- dsh의 사이드바 보기 옵션 메뉴에는 확장 지점이 없습니다. 그래서 최근 프로젝트 옵션은 dsh 자체 메뉴에 추가됩니다. dsh 업데이트로 이 메뉴가 바뀌면 옵션이 표시되지 않고 모든 프로젝트가 계속 보입니다. 필터는 프로젝트 행에 적용되므로 **하나의 목록**은 걸러지지 않습니다. **작업 공간 트리**에서는 안에 있는 프로젝트가 활성인 동안 상위 폴더도 계속 보이고, 최근 2시간 동안 활성이 아니었던 채팅 행도 숨겨집니다. **작업 공간**에서는 프로젝트 행만 걸러집니다. 필터는 dsh가 저장한 보기 설정(공개 API가 아님)에서 지금 어떤 보기인지 읽습니다. dsh 업데이트로 그 이름이 바뀌면 **작업 공간 트리**는 **작업 공간**처럼 걸러집니다. 프로젝트 상태도 같은 설정을 읽습니다. **작업 공간 트리**에서는 상위 폴더 행이 그 안에 있는 프로젝트의 채팅도 셉니다. dsh가 이 설정의 이름을 바꾸면 각 행은 자기 채팅만 표시합니다. **상태별**에도 같은 종류의 제한이 있습니다. dsh에는 정렬 슬롯이 없으므로, 항목과 행 순서가 dsh의 메뉴와 목록 마크업에 붙습니다.
- dsh에는 프로젝트 행 메뉴나 작업 공간 헤더 슬롯도 없습니다. **경로 복사**는 dsh의 행 마크업으로 프로젝트 행을 찾습니다. **모든 프로젝트 접기**는 dsh 헤더에 들어가서, 프로젝트 행을 클릭하는 것과 같은 방식으로 열린 프로젝트를 하나씩 닫습니다. dsh 업데이트로 이 마크업이 바뀌면 오른쪽 클릭 시 브라우저 메뉴가 나오고 버튼은 표시되지 않습니다.
- **프로젝트 고정**은 보이는 순서만 바꿉니다(CSS `order`). Tab 키, 화면 읽기 프로그램, 끌어서 놓기는 dsh 순서를 그대로 따릅니다. 고정 상태는 Host가 아니라 이 브라우저(`localStorage`)에 저장되므로 다른 브라우저, 다른 기기, Tether에서는 보이지 않습니다. 메뉴 항목에는 dsh 0.2.2 이상(dsh의 프로젝트 메뉴)이 필요합니다. **하나의 목록**에는 프로젝트 행이 없으므로 고정이 표시되지 않습니다. dsh에는 프로젝트 행 순서를 위한 슬롯이 없어서 순서와 핀 표시는 dsh 사이드바 마크업에 의존합니다. dsh 업데이트로 이 마크업이 바뀌면 고정한 프로젝트는 dsh 순서를 유지합니다. 그룹 안의 고정된 프로젝트는 그룹 안에서도 맨 앞에 남습니다. 목록 맨 위에는 그룹 이름이 붙은 시각 전용 복제본도 보입니다(복제본을 클릭하면 프로젝트 행을 클릭한 것과 같습니다. 그룹이 접혀 있으면 그룹을 펼칩니다).
- dsh에는 새 채팅의 프로젝트 메뉴에도 확장 지점이 없습니다. 그래서 **프로젝트 검색** 상자와 A–Z 순서는 dsh의 메뉴 마크업에 붙습니다. dsh 업데이트로 이 마크업이 바뀌면 메뉴는 dsh가 그리는 그대로 표시됩니다. 즉, 저장된 순서로 표시되고 검색 상자는 없습니다. A–Z 순서는 보기일 뿐이며, dsh에 저장된 프로젝트 순서를 바꾸지 않습니다.
- dsh에는 **새 세션**를 열 위치를 고르는 확장 지점도 없습니다. **새 세션의 기본 작업 공간**은 공개 API가 아닌 dsh 메서드(dsh 작업 공간 서비스의 `startSession`)를 감쌉니다. dsh 업데이트로 이 이름이 바뀌면 **새 세션**는 dsh가 고른 위치(열린 프로젝트 또는 최근 프로젝트)에서 열립니다. 프로젝트를 지정하지 않는 모든 호출이 기본값을 사용합니다: 사이드바 버튼, 그 단축키, 로고, 그리고 **자동화 작업** 페이지의 **새로 만들기**도 마찬가지입니다. dsh는 시작할 때 여전히 마지막 채팅을 엽니다. 일반 폴더는 처음 사용할 때 만들어지고 프로젝트에 추가됩니다. Windows나 Linux에서 Documents 폴더를 옮겼다면 dsh 자체 폴더와 다른 폴더일 수 있습니다.
- dsh에는 입력란 힌트를 위한 확장 지점도 없습니다. 그래서 **다음 메시지 예측** 텍스트는 dsh 자체의 플레이스홀더(`[data-composer-placeholder]`) 위에 겹쳐 표시됩니다. dsh 업데이트로 이 마크업이 바뀌면 예측이 표시되지 않습니다. 켜져 있는 동안에는 턴이 끝날 때마다 짧은 모델 호출이 한 번 일어납니다.
- **입력 중 자동 완성**은 dsh 자체의 입력란 힌트(dsh가 슬래시 명령의 인수 힌트에 쓰는 `--dsh-composer-hint` 스타일)로 텍스트를 표시합니다. 슬래시 명령, 파일 칩이나 기호 칩이 있는 메시지, 커서가 메시지 끝에 있지 않을 때는 실행되지 않습니다. dsh 업데이트로 이 스타일이 바뀌면 완성 텍스트가 표시되지 않습니다. 입력을 멈출 때마다 모델 호출이 한 번 일어납니다.
- **프롬프트 개선**은 짧은 프로젝트 요약, 변경된 경로, 이름이 입력한 단어와 일치하는 경로만 보며, 코드 자체는 보지 않습니다. 그래서 맞는 파일을 놓칠 수 있고, 전달받은 경로만 언급합니다. 보내기 전에 새 텍스트를 읽어 보세요. `/goal <목표>` 외의 슬래시 명령, `/goal` 제어어(`clear`, `pause`, `resume`), 파일 칩이나 기호 칩이 있는 메시지에서는 실행되지 않습니다(새 텍스트는 일반 텍스트라서 칩이 사라지기 때문입니다). `/goal` 목표에서는 초안과 컨텍스트만으로 조건을 씁니다. 너무 엄격한 조건은 목표 라운드를 더 쓰게 할 수 있으므로, 보내기 전에 읽어 보세요. 메시지는 최대 8,000자까지 가능합니다. 이미지는 그대로 첨부되어 있고, 텍스트만 바뀝니다. 클릭할 때마다 모델 호출이 한 번 일어나며, 성능이 높은 모델은 1분쯤 걸릴 수 있습니다(`Esc`로 취소). 초안에 인용이 있으면(dsh 0.2.2 이상에서는 칩) **개선 실행 취소**는 인용을 일반 `> ` 줄로 되돌립니다. `Cmd/Ctrl+Z`는 칩을 되돌립니다.
- **목표 확인**은 에이전트가 자동 목표 라운드에서 한 완료만 확인합니다. 채팅에서 사용자가 요청한 완료, `/goal`, 목표 바는 확인하지 않습니다. 에이전트는 테스트나 테스트 명령의 파일을 스스로 바꿀 수 있습니다. 검증 모델은 채팅을 읽으므로 이를 알아챌 수 있지만, 양쪽 방향으로 틀릴 수 있습니다(잘못된 "완료되지 않음"은 라운드를 한 번 더 쓰고, 잘못된 "완료"는 목표를 닫습니다). 검증 모델은 채팅과 `git status`를 보며, 코드 자체는 보지 않습니다. 테스트 실행은 파일을 바꿀 수 있는 에이전트의 최신 단계가 같은 폴더에서 정확히 같은 명령을 성공적으로 실행한 에이전트 자신의 `bash` 실행일 때만 재사용합니다. 파이프(`| tail`)나 `&&`가 있는 명령은 재사용하지 않습니다. 예산은 턴이 끝날 때 측정하므로, 한 턴이 예산을 넘을 수 있습니다. 토큰 예산은 그 채팅의 하위 에이전트 채팅의 호출도 셉니다(턴이 끝날 때마다 저장된 로그에서 읽으므로, 하위 에이전트가 많은 채팅은 확인이 조금 더 오래 걸립니다). 근거 표는 검증 모델이 채팅을 직접 읽은 결과입니다. 검증됨이라고 한 부분도 중요하다면 직접 확인하세요. 확인이 실행되는 동안 `update_goal`은 기다립니다(테스트는 최대 15분, 검증은 최대 3분). 포크한 채팅은 새 채팅 ID를 받으므로, 부모 채팅 자체의 테스트 명령과 제한 없이 시작합니다. 검증까지 간 완료마다 모델 호출이 한 번 일어납니다.
- **보호된 파일**은 가드레일이며 샌드박스가 아닙니다. dsh 자체의 파일 도구(`read`, `read_image`, 파일에 대한 `grep`, `write`, `edit`, `str_replace_editor`, `apply_patch`)만 다룹니다. 셸 명령(`cat .env`), 에이전트가 쓴 스크립트, 하위 에이전트의 셸, MCP 도구, `glob` 목록, 폴더 전체에 대한 `grep`은 여전히 보호된 파일에 접근할 수 있습니다. 실제로 제한하려면 dsh의 샌드박스 모드를 쓰거나 비밀 값을 프로젝트 폴더 밖에 두세요. 패턴은 `*`, `**`, `?`를 알지만 `{a,b}`나 `[ab]`는 모르며, 대소문자를 구분하지 않습니다. `.env*`의 환경 템플릿 예외는 정확한 소문자 이름(`.env.example`, `.env.<name>.example`)에만 적용됩니다. 에이전트가 이 파일을 읽으므로 실제 값을 넣지 마세요.
- **차단된 명령**은 가드레일이며 샌드박스가 아닙니다. dsh의 `bash`와 `pwsh` 도구의 명령 텍스트만 읽습니다. 명령을 가리키는 변수나 별칭(`CMD=npm; $CMD publish`), 셸 함수, 에이전트가 쓴 스크립트 파일, 다른 프로그램(`python -c`, `node -e`, `make`), MCP 도구, 사용자 자신의 터미널은 여전히 그 명령을 실행할 수 있습니다. 규칙은 원하는 것보다 더 많이 일치할 수 있습니다. 명령의 어느 단어든 명령 이름이 될 수 있고(`echo npm publish`는 `npm publish`와 일치), 규칙의 단어 사이에 다른 단어가 와도 됩니다(`git push --force`는 `git push origin main --force`와도 일치). 너무 많이 일치하면 규칙을 더 길게 만드세요. **먼저 묻기** 규칙에는 물어볼 수 있는 채팅이 필요합니다. 승인 정책이 never인 채팅(예: 위임된 하위 에이전트)에서는 dsh가 카드를 표시할 수 없으므로 호출이 이유와 함께 거부됩니다. 승인 카드는 이유를 영어로 표시합니다. **이 채팅에서 허용**으로는 **먼저 묻기** 카드에 답할 수 없습니다.
- **새 채팅에서 계속**은 채팅(메시지, 도구 호출, 각 도구 결과의 끝부분. 최대 약 60,000자, 가장 최근 부분)을 채팅 자체의 모델에 보냅니다. 인계 메모는 결정이나 파일을 빠뜨릴 수 있으므로, 시작하기 전에 읽어 보세요. 새 채팅은 메모와 링크된 채팅만 압니다(dsh는 이전 채팅을 읽기 전용 컨텍스트로 첨부합니다). 새 채팅의 모델 컨텍스트는 작게 시작하고, 이전 채팅은 그대로 남습니다. 채팅마다 한 번에 메모 작성이나 시작 하나만 실행됩니다.
- **컨텍스트 구성**은 dsh 자체의 규칙(토큰당 약 4자)으로 추정값을 보여 줍니다. dsh의 컨텍스트 링과 같은 규칙이며, 모델 자체의 계산과 다를 수 있습니다. 도구 정의는 가장 최근 요청의 것입니다. 채팅 로그에 있는 그대로의 컨텍스트를 보여 주며, 지금 실행 중인 턴은 다음 단계 뒤에 나타납니다.
- **계획된 단계**는 모델이 실제로 계획할 때만 토큰을 절약합니다. 켜져 있는 동안에는 모델이 계획하지 않는 채팅에서도 모든 요청에 `plan_next_steps` 도구와 짧은 지침(약 500토큰)이 포함됩니다. 조건은 적힌 내용만 증명합니다(예: 빌드 종료 코드가 0이었음). 작업이 올바르다는 것은 증명하지 않습니다. `ok`는 dsh 자체의 결과 표시(`[exit code: N]`, 시간 초과, 샌드박스 거부)를 읽습니다. 0이 아닌 종료 코드 없이 실패한 명령은 통과로 처리됩니다. 단계는 한 번에 하나씩 실행되며, 동시에 준비된 두 단계는 모델에게 돌아갑니다. 단계의 메시지는 채팅 모델의 어시스턴트 메시지로 저장됩니다(dsh에는 플러그인이 쓴 메시지를 나타내는 표시가 없습니다). 그래서 그 텍스트에 Composer Plus가 실행했다고 적혀 있습니다. AIProxy를 쓰는 채팅에는 이 도구가 제공되지 않습니다. 0.2.2 이전 dsh에서는 모델이 여전히 도구를 보지만 호출은 거부되고 어떤 단계도 실행되지 않습니다. Tether에는 없습니다.
- **어드바이저 모델**은 에이전트가 호출할 때마다 이 채팅을 다른 모델에 보냅니다. 채팅이 dsh를 떠나 그 제공자에게 가며, 사용할 때마다 그 모델의 입력 및 출력 토큰 비용이 듭니다. dsh 자체의 사용량 측정기는 이 토큰을 세지 않습니다(Composer Plus는 측정기에 더할 수 없습니다). **조언** 행에서 확인할 수 있습니다. Composer Plus는 제공자에게 프롬프트 캐시를 요청하지 않으므로, 사용할 때마다 전체 텍스트 비용을 냅니다. 어드바이저가 읽는 것은 텍스트이며 모델 요청이 아닙니다. 시스템 프롬프트의 앞부분(6,000자), 도구 이름, 채팅(최대 100,000자, 가장 최근 부분이며 긴 도구 결과는 앞부분이 생략됩니다)을 볼 수 있고, 이미지, 파일 첨부, 추론은 볼 수 없습니다. 키나 비밀번호처럼 보이는 줄은 제외하지만, 다른 형태의 비밀은 여전히 어드바이저에게 갈 수 있습니다. 언제 호출할지는 모델이 정하며, Composer Plus가 스스로 호출하지 않습니다. 어드바이저 모델이 채팅의 모델보다 강한지는 확인하지 않습니다. 고르는 것은 사용자입니다. 사용 횟수 한도는 채팅이 받은 조언을 세며, 실패한 호출은 세지 않습니다. 한 채팅에서 끄면 그 채팅의 하위 에이전트에도 적용됩니다.
- **터키어 스킬 팩**은 서드파티 스킬을 설치합니다. 규칙은 Composer Plus가 아니라 작성자의 GitHub 저장소에서 오며, 새 버전은 우리가 검토하지 않은 채 다음 일일 확인부터 사용됩니다. 확인은 파일이 GitHub가 해당 커밋에 나열한 파일과 같다는 것만 증명하며, 규칙이 좋다는 것을 증명하지는 않습니다. 스킬을 언제 불러올지는 모델이 정합니다(이름으로 직접 부를 수도 있습니다). 규칙은 터키어 글에만 적용됩니다. Host 쪽은 브라우저가 마지막으로 알린 언어를 사용합니다. 두 브라우저가 서로 다른 언어를 쓰면 가장 최근 것이 적용됩니다. GitHub는 로그인 없이 시간당 60회의 API 호출만 허용합니다. 확인이 거부되면 설치된 사본을 유지하고 설정에 이유를 표시합니다.
- **코드베이스 정리**에는 스킬의 고정된 사본(caldoai/skills, 커밋 f3cf477)이 들어 있습니다. 원본의 변경은 새 Composer Plus 버전으로만 들어옵니다. 이 스킬은 많은 파일을 바꿀 수 있는 긴 목표를 실행하며, 하위 에이전트와 확인 작업이 많은 토큰을 씁니다. 테스트가 없는 부분에서는 모르는 사이에 동작이 바뀔 수 있습니다. 별도 브랜치에서 시작하고 병합 전에 diff를 읽으세요. 프로젝트, 사용자 지정 스킬 폴더 또는 `~/.dsh/skills`에 같은 이름의 스킬이 있으면 그 스킬이 대신 쓰입니다. 스위치가 꺼져 있으면 `/untangle-codebase`는 일반 텍스트로 모델에 전달됩니다.
- **작업 보드**는 dsh가 이 창에 나열하는 채팅을 보여 줍니다. 프로젝트 밖의 채팅은 **모든 프로젝트**에만 표시되고, 채팅별 브랜치 폴더(`<project>/.worktrees/<name>`)는 해당 프로젝트로 취급됩니다. 카드의 열은 채팅의 실시간 상태이므로 카드를 끌어 옮길 수 없습니다. 채팅은 턴이 끝나면(오류나 중지 후에도) **완료**로 가고, 다시 실행되면 **진행 중**으로 돌아갑니다. 초록색 점은 dsh 자체의 완료 점이며, dsh는 이 점을 이 창에만 보관합니다. 페이지를 다시 불러오면 끝난 채팅이 이 점 없이 표시됩니다. **완료**에는 최신 채팅 50개가 표시됩니다(나머지는 **이전 작업 N개 보기**로 볼 수 있습니다). **프로젝트 검색**은 프로젝트를 이름으로만 찾고, 폴더 경로로는 찾지 않습니다. **최근 2시간 내 활성**은 프로젝트의 모든 채팅이 2시간보다 오래되었고 유휴 상태이며 읽은 상태일 때 그 프로젝트를 숨깁니다. 선택한 프로젝트는 보드에 계속 표시됩니다. **새 작업**은 이 창의 가장 최근 새 채팅만 기억합니다. 첫 메시지 전에 다른 채팅을 열면, 그 채팅은 사용자가 거기에 쓸 때까지 **진행 중**의 맨 위에 **새 작업**으로 남지만, 자동으로 보드로 돌아오는 것은 가장 최근 채팅뿐입니다. 페이지를 다시 불러오면 메시지가 없는 새 채팅은 보드에 없습니다(dsh는 그 채팅을 빈 새 세션으로 보관합니다). 태그는 작업마다 그 첫 메시지를 바탕으로 한 모델 호출 한 번으로 만들어지므로 틀릴 수 있으며, 보드에서 시작하지 않은 채팅에는 태그가 없습니다. 제목은 dsh 자체의 채팅 제목입니다(dsh의 제목 서비스가 채팅의 모델로 만듭니다). 제목이 오기 전까지 카드에는 첫 메시지의 첫 줄이 표시됩니다. **×** 버튼과 **모두 빼기**는 카드를 보드에서 빼기만 합니다. 채팅은 삭제되지 않습니다. **실행 취소**는 이 창에서 8초 동안만 표시됩니다. 그 뒤에는 **뺀 카드 (N)** → **보드에 되돌리기**로 카드를 되돌릴 수 있고, 다시 실행되는 채팅은 자동으로 돌아옵니다. **모두 빼기**는 먼저 확인을 묻고, 표시된 프로젝트에서 읽은 끝난 카드를 뺍니다(**모든 프로젝트**에서는 모든 프로젝트의 카드). **이전 작업 N개 보기** 뒤에 있는 카드도 뺍니다. 읽지 않은(초록색) 카드는 남습니다. dsh는 초록색 점을 이 창에만 보관하므로, 페이지를 다시 불러온 뒤에는 모두 빼기가 아직 답변을 읽지 않은 카드도 뺄 수 있습니다. 이 목록은 이 Mac에 보관되며 모든 창과 Tether에 적용됩니다. 목록이 채팅 5,000개에 이르면 가장 오래된 채팅이 돌아옵니다. **답변**은 채팅의 가장 최근 요청에만 답합니다. 그 요청이 다른 곳(다른 창, Tether, 자동 검토)에서 이미 답변되었거나 채팅이 새로운 것을 물으면, 패널이 그렇게 알려 주고 아무것도 보내지 않습니다. 이전 버전에는 댓글과 에이전트 도구가 있는 작업 목록이 있었지만 이제 없어졌으며, 예전 `board.json`은 표시되지 않습니다. 아이디어와 디자인은 emanuele-em의 [Kanzo](https://github.com/emanuele-em/kanzo)(AGPL-3.0)에서 왔습니다. Composer Plus는 그 코드를 쓰지 않습니다. `Cmd+Shift+K`는 dsh 단축키입니다. Linux의 브라우저에서는 기본 키가 없으므로 dsh의 키보드 단축키 페이지에서 설정하세요. 브라우저 확장 프로그램이나 다른 앱이 이 키를 먼저 사용할 수도 있습니다. 카드는 dsh 자체의 초록색 점이 사라질 때(채팅을 열었을 때) **완료**에서 빠집니다. 보드 뒤에서 열린 채팅으로 끝난 채팅은 그 채팅이 위에 패널 없이 보일 때 빠집니다. 이 읽음 상태는 dsh 자체의 점처럼 이 dsh 창 안에만 있습니다. 다시 불러오거나 다른 창에서는 끝난 채팅이 모두 읽은 것으로 보이므로 **최근 완료**에 있습니다.
- **어시스턴트**는 이 Mac의 모든 창에서 채팅 하나를 씁니다. workspace-write 권한 모드로 실행됩니다. 파일은 `~/Assistant` 안에만 쓰고, 그 밖에서 실행하는 명령은 먼저 묻습니다. 채팅을 승인이 없는 모드(전체 액세스)로 바꾸면 dsh가 모든 승인을 거부하므로, 어시스턴트는 채팅에 보내기, 시작, 중지, 보관을 할 수 없습니다. 승인 카드는 이 여섯 도구만 지킵니다. 그 모드의 다른 채팅과 마찬가지로, 어시스턴트의 셸 명령은 여전히 네트워크에 접근할 수 있습니다. dsh 0.2.0과 0.2.1에서 dsh의 예약 도구는 어시스턴트 채팅 자신의 미리 알림만 보고, 다른 채팅의 자동화는 보지 못합니다. dsh 0.2.2부터는 모든 예약 작업을 나열하고 바꿉니다. chats_list는 보관된 채팅, 빈 채팅, 하위 에이전트 채팅과 어시스턴트 채팅 자신을 빼고 보여 줍니다. “사용자를 기다림”은 실행 중인 채팅에 열린 승인, 질문 또는 계획 검토가 있다는 뜻입니다. chat_read는 사용자의 메시지와 에이전트의 답변(도구 출력 제외)을 최대 50개 메시지, 약 24,000자까지 돌려줍니다. chat_archive는 아직 실행 중이거나 활성 미리 알림이 있는 채팅을 거부합니다. 모델은 읽은 텍스트에 여전히 속을 수 있습니다. 승인 카드가 마지막 확인이므로, **한 번 허용**을 클릭하기 전에 읽어 보세요. dsh의 Auto 권한 모드에서는 카드 대신 자동 검토가 마지막 확인입니다. 판단은 사용자가 아니라 검토 모델이 합니다. 병렬 주제는 dsh의 하위 에이전트 도구를 씁니다. 이 도구가 없는 프로필이나 권한 모드에서는 이전 방식이 유지됩니다(한 번에 주제 하나, 다음 메시지는 대기열에서 기다리거나 실행 중인 턴에 끼어듭니다). 무엇이 긴 작업인지는 모델이 정하므로, 짧은 질문도 한 턴을 차지할 수 있습니다. 각 주제의 하위 에이전트는 자기 토큰으로 실행됩니다. dsh가 다시 시작되면 실행 중인 주제는 멈춥니다(그 결과는 돌아오지 않습니다). 결과는 어시스턴트 채팅의 새 턴으로 돌아오므로, 턴 중간에 입력하는 동안에는 기다립니다. chat_send가 질문 카드에서 기다리는 채팅에 닿으면, 같은 텍스트가 그 카드의 모든 질문에 답합니다(선택형 질문도 마찬가지로 텍스트가 자유 답변이 되고 선택지는 고르지 않습니다). 카드는 모든 화면에서 닫히고, 승인 카드와 계획 검토 카드는 계속 사용자를 기다립니다. 이미 시간이 지난 시간 제한 질문과 **어시스턴트**가 꺼져 있을 때 열린 카드에는 답하지 않습니다. 메시지는 이전처럼 대기열에서 기다립니다. 실행 중인 채팅으로 가는 chat_send는 그 턴의 다음 단계에 들어가므로, 채팅은 현재 단계(긴 명령이나 기다리는 하위 에이전트)가 끝난 뒤에야 메시지를 봅니다. main으로의 병합이나 push를 언급하는 메시지나 새 채팅(정해진 영어와 터키어 단어, 예: merge-main, merge … into/to/onto main, push … origin main, main'e birleştir)은 review-guard 스킬이 설치되어 있으면 merge_main 설정이 필요합니다. "none"은 병합을 금지하는 한 줄을, "after_review"는 review-guard 단계를 추가합니다. 검사는 의도를 읽지 않으므로 "do not merge into main"과 "already merged into main"에도 설정이 필요하며, 다른 표현("merge into master", "merge in main")은 검사하지 않습니다. main 근처의 단어가 병합 요청일 수 있으면 검사는 merge_main을 요구합니다(예: "Push the changes, then update main"). 그 메시지의 본문만 검사하며, 같은 채팅에 이전에 보낸 메시지는 보지 않습니다. 예외: 작업에서 리뷰 후 병합을 요청한 채팅으로 merge_main이 "none"인 chat_send를 보내면 거부됩니다. 단, 본문에 "The user withdrew the merge into main." 또는 "The merge into main is already done." 줄이 있으면 거부되지 않습니다. 하위 에이전트 모델: dsh는 하위 에이전트 모델 설정(`subagent-model-selection-settings`)의 모델을 새 채팅에만 줍니다. 어시스턴트 채팅은 항상 같은 채팅이므로, Composer Plus는 dsh가 시작된 뒤 그 채팅이 처음 실행될 때 이 모델들을 한 번 기록합니다. 허용 모델을 나중에 바꿔도 어시스턴트 채팅에는 반영되지 않습니다(dsh는 채팅의 첫 목록을 유지합니다). 다른 오래된 채팅은 여전히 자신의 모델만 고를 수 있습니다. 어시스턴트의 작업 채팅과 Damon의 승인 전달에 대한 방어는 텍스트 확인입니다. 다른 도구가 실행하는 스크립트(npx나 make 등)는 찾지 못하고, `$( … )` 안의 cd는 명령의 나머지에도 적용됩니다. 어떤 중지 단어든 다른 주제에 대한 것이어도 전달을 거부하며, 다른 채팅의 자동 검토가 마지막 확인으로 남습니다.
- **어시스턴트**에는 Obsidian이 필요하지 않습니다. Obsidian이 없으면 어시스턴트 채팅은 메모를 일반 프로젝트 메모리 폴더에 저장합니다. Obsidian은 선택 사항이며, Composer Plus는 Obsidian을 설치하지 않습니다. 확인 기능은 앱을 일반적인 폴더(macOS: /Applications 및 ~/Applications; Windows: %LOCALAPPDATA%\Programs 및 %ProgramFiles%; Linux: /usr/bin, /opt, Snap 및 Flatpak)에서 찾거나 Obsidian의 설정 파일을 찾고, 그 파일(obsidian.json)의 보관함 목록을 읽습니다. **설정하기**를 클릭할 때까지 메모는 그곳에 남습니다. **설정하기**는 다음 dsh 시작부터 메모리 폴더를 어시스턴트 폴더로 옮기며, Obsidian이 없어도 마찬가지입니다. **숨기기**는 이 기기에서만 설정 카드를 닫습니다. **설정하기**는 이미 있는 AGENTS.md를 절대 바꾸지 않습니다. 새 메모리 폴더는 다음 dsh 시작부터 적용되며, 그 하위 폴더에는 UI 언어의 이름이 붙습니다.
- **이전 메모리 가져오기**는 dsh 프로젝트 폴더에 있는 각 에이전트의 문서화된 메모리 파일과 사용자 자신의 ~/.dsh/AGENTS.md, ~/.claude/CLAUDE.md(Claude Code의 자동 메모리 포함), ~/.codex/AGENTS.md, ~/.gemini/GEMINI.md만 읽습니다. .env, 키, 자격 증명 파일은 절대 읽지 않으며, 모델이 텍스트를 보기 전에 비밀번호, 토큰, 키, 연결 문자열처럼 보이는 줄을 잘라 내지만, 다른 형태의 비밀은 여전히 모델에 전달될 수 있습니다. 이전 가져오기가 읽은 뒤 바뀌지 않은 파일은 다시 읽지 않습니다. 브랜치의 worktree 폴더(.worktrees)는 별도의 프로젝트로 읽지 않습니다. 무엇을 오래 유지할 사실로 볼지는 모델이 정합니다.
- **이전 메모리 가져오기** 카드의 **시작** 또는 **숨기기** 선택은 Mac마다 따로 저장됩니다. **원격 컴퓨터**가 이 창에 다른 Mac을 표시하면, 그 Mac에서 **시작** 또는 **숨기기**를 한 번 클릭할 때까지 그 Mac의 카드가 표시됩니다. 그 Mac에도 이 버전의 Composer Plus가 필요합니다. 이전 버전은 선택을 페이지에만 저장하므로 dsh를 시작할 때마다 카드가 다시 나타납니다.
- **채팅과 분리된 어시스턴트**와 **어시스턴트는 메시지만**은 dsh 자체의 행을 스타일 규칙으로 숨깁니다. 행은 dsh의 사이드바와 채팅 마크업(`data-row-key`, `data-chat-flow-kind`)으로 찾습니다. dsh 업데이트로 이 마크업이 바뀌면 어시스턴트 채팅이 목록에 다시 보이거나 작업 단계가 다시 보입니다. 행은 삭제되지 않고 숨겨질 뿐입니다. 사이드바에서 dsh의 키보드 탐색은 숨겨진 행에도 닿을 수 있습니다. **항상 여유 있는 어시스턴트**는 어시스턴트 채팅의 도구 호출 중 짧은 도구가 아닌 것을 모두 거부합니다. 그러면 모델은 그 단계를 하위 에이전트에 넘기지만, 거부된 호출을 먼저 시도할 수 있어 모델 단계를 한 번 더 씁니다. 승인 카드가 사용자를 기다리는 동안 어시스턴트 채팅은 여전히 바쁜 상태로 셉니다. 최신 요청에 하위 에이전트 도구가 없으면(그 도구가 없는 권한 모드나 프로필) 이 규칙은 아무것도 하지 않습니다. **항상 여유 있는 어시스턴트**가 켜져 있으면, 작업 중에 보낸 메시지는 다음 단계에서 현재 턴에 들어가므로 입력란 아래 대기열에는 잠깐만 보입니다. 질문 카드가 기다리는 동안에는 같은 텍스트가 그 카드의 모든 질문에 대한 답이 됩니다. 하위 에이전트의 "완료" 알림이 두 번째 턴을 시작하지 않는 것은 dsh 0.2.2 이상에서만입니다(이전 dsh는 하위 에이전트가 결과를 이미 보냈다고 표시하지 않습니다).**어시스턴트의 채팅 소식**은 소식 묶음마다 어시스턴트 채팅의 모델 턴을 시작하므로 토큰을 씁니다. **모바일 연결(iPhone)** 기능이 켜져 있으면 끝난 채팅 하나에 대해 휴대폰에 알림이 두 개 올 수 있습니다(채팅 자신의 알림과 어시스턴트의 알림). 기다리는 소식은 dsh가 다시 시작되면 사라집니다. 이 Mac의 채팅만 봅니다.
- **어시스턴트**는 Damon 행을 왼쪽 사이드바에 계속 둡니다. dsh 0.2.2 이상은 사이드바의 각 행(플러그인 제외) 오른쪽 끝에 고정 해제 버튼을 보여 주는데, 플러그인은 스타일 규칙으로 Damon 행에서만 이 버튼을 숨깁니다. 이 규칙은 dsh가 만드는 클래스 이름(`_panelEntry`, `_panelUnpin`)으로 버튼을 찾습니다. dsh 업데이트로 이름이 바뀌면 버튼이 다시 보입니다.
- **어시스턴트 상태 패널**은 카드 묶음을 기본적으로 dsh의 채팅 본문 안, 채팅 오른쪽에 표시하며, dsh의 채팅 마크업(`data-conversation-content`, 오른쪽에서는 패널이 거기서 너비 300 px의 열이고 채팅 위에서는 첫 번째 flex 항목입니다)으로 위치를 찾습니다. dsh 업데이트로 이 표시가 바뀌면 카드 묶음이 보이지 않으며(목록과 에이전트 도구는 계속 작동합니다), 어시스턴트 채팅의 승인 버튼이 답변 아래에 다시 표시됩니다. 헤더의 “…” 메뉴에 있는 위치 행으로 카드 묶음을 채팅 위로 옮기고 다시 되돌릴 수 있습니다(**채팅 위에 표시**, **채팅 오른쪽에 표시**). 선택은 이 브라우저에 저장됩니다. 채팅 위에서는 카드 묶음이 창 높이의 최대 40%를 차지합니다. 오른쪽에서는 채팅 본문 높이에서 180 px을 뺀 높이까지 차지합니다. 두 위치 모두 안에서 스크롤됩니다. 너비가 1000 px보다 좁은 창에서는 카드 묶음이 항상 채팅 위에 표시되고 메뉴에 위치 행이 없습니다. 패널 이름을 클릭하면 접을 수 있습니다. 패널은 어시스턴트가 작업하는 동안 5초마다, 각 턴이 끝날 때, 그리고 클릭한 뒤에 목록을 다시 읽으므로, 어시스턴트가 추가한 항목은 조금 늦게 표시됩니다. dsh의 UI 언어가 영어가 아니면 각 하위 에이전트 작업의 결과 줄이 그 언어로 표시됩니다. dsh의 기본 모델이 새 줄을 한 번씩 번역하며(한 번의 읽기에서 새 줄에 대해 한 번 호출, 도구 없음), dsh가 실행되는 동안 같은 줄은 다시 보내지 않습니다. 번역이 오기 전과 호출이 실패하면 작업에 결과 줄이 표시되지 않습니다. 하위 에이전트는 계속 영어로 쓰고 읽습니다. “나중에”는 활성 항목을 목록 맨 뒤로 보내며, 이 페이지에서만 작동합니다. **제안 가져오기**(**메모** 탭의 **결정** 버튼 아래)는 가장 최근 카드만 자체 창에 보관합니다(카드가 도착하면 저절로 열립니다). dsh를 다시 시작해도 카드는 유지됩니다. 카드가 있거나 요청이 실행 중일 때는 행을 클릭하면 창만 열립니다. 창의 **새 제안 가져오기**(카드가 없을 때는 **제안 가져오기**)가 다시 요청하며, ×로 삭제한 카드(이미 표시된 카드)는 다시 나오지 않습니다. 패널은 Damon의 메모 하위 에이전트가 실행되는 동안 기다리며, 창의 **중지**로 이를 멈출 수 있습니다. Damon이 그 하위 에이전트에 다른 이름을 붙였다면 계속 실행되지만 그 제안은 오지 않습니다. 요청 후, 또는 하위 에이전트가 마지막으로 실행된 후 15분이 지나면 패널은 기다리기를 멈추고 제안이 오지 않았다고 알려 줍니다. dsh를 다시 시작하면 진행 중인 요청은 끝나지만 카드는 남습니다. 이름이 Gizli인 폴더를 읽지 않는다는 규칙은 모델에 주는 지시일 뿐 차단 장치가 아닙니다. **보호된 파일**로도 강제 규칙이 되지 않습니다. 이 기능은 dsh 자체 파일 도구의 경로만 확인하며, 셸 명령, `glob` 목록, 폴더 전체에 대한 `grep`은 확인하지 않습니다(위의 제한 참조).
- **캔버스 열기** 는 데스크톱에서만 동작합니다(Tether에는 캔버스가 없습니다). dsh의 채팅 본문을 그 마크업(`data-conversation-content`)으로 덮습니다. dsh 업데이트로 이 마크업이 바뀌면 캔버스는 표시되지 않습니다. 섬의 위치는 고정이라 카드를 옮길 수 없습니다. 이 브라우저는 보기(위치와 확대 비율)만 저장하며, 여기에만 저장됩니다(다른 Mac이나 브라우저에는 저장되지 않음). 캔버스는 열어 둔 채로 떠난 채팅에서만 다시 열리며, 페이지를 새로 고치면 채팅이 보입니다.
- **어시스턴트 답장 카드** 는 데스크톱에서 동작합니다. Tether도 Damon 채팅의 각 답장을 카드(제목, 시각, “나에게” 줄, 승인 및 선택지 버튼, 가장 최근 것이 맨 아래)로 보여 주고 Mac마다 자체 읽음 표시를 따로 저장하지만 **채팅 보기** 는 없습니다. dsh의 마크업(`[data-conversation-scroll]`)과 dsh의 채팅 노드로 채팅을 찾습니다. dsh 업데이트로 이것들이 바뀌면 채팅은 전과 같이 표시됩니다. 읽음 표시와 **채팅 보기** 선택은 이 브라우저에만 저장됩니다(다른 Mac, 다른 브라우저, Tether에는 저장되지 않음). 카드가 되는 것은 최근 답장 40개뿐이며, 더 오래된 답장은 채팅에 있습니다. **이전 기록 로드**로 추가한 카드는 채팅을 떠날 때까지 남습니다. 채팅을 다시 열면 먼저 최근 답장 8개의 카드가 보입니다. 이 버튼에는 사용 중인 언어로 된 dsh 자체의 **이전 기록 로드** 버튼과 같은 레이블이 붙습니다. 카드에서 파일 경로의 이미지는 png, jpg, jpeg, webp, gif일 때만 표시됩니다. 다른 파일이나 불러오지 못한 이미지는 대체 텍스트로 표시되며, 선택지 버튼은 대체 텍스트만 보여 줍니다. Tether는 답장이 가리키는 Damon 폴더 안의 파일이고, Gizli 폴더나 숨김 폴더에 있지 않으며, 20 MB 이하인 이미지만 보여 주고, 그 밖에는 대체 텍스트를 보여 줍니다.
- **아침 요약**에는 dsh 자체의 자동화 작업(일정 서비스)이 필요합니다. 없으면 꺼진 상태로 남고 이유를 표시합니다. 켜거나 시간을 바꿀 때의 이 Mac 시간대를 사용합니다. 다른 시간대로 옮긴 뒤에는 시간을 다시 설정하세요. 자동화 작업 페이지에서 그 작업을 삭제했다면 껐다가 다시 켜서 새 작업을 만드세요. dsh 0.2.0에서는 자동화 작업이 선택 플러그인입니다. 먼저 플러그인에서 켜세요. **어시스턴트** 또는 **어시스턴트 상태 패널**을 끄면 Composer Plus가 그 작업을 삭제하고 아침 요약을 끕니다. 새 작업을 만들려면 다시 켜세요. 이 스위치는 **어시스턴트 상태 패널**이 꺼져 있을 때도 설정에 남아 있지만, **어시스턴트**와 **어시스턴트 상태 패널**이 모두 켜져 있을 때만 켤 수 있습니다.
- **중지 후 보낸 메시지 먼저 실행**은 채팅을 중지한 뒤에만 동작합니다(또는 실패한 턴 뒤, 아직 대기열이 있는 채팅을 열 때). 턴이 실행되는 중에 보낸 메시지는 여전히 대기열 끝에서 기다립니다. 내가 대기열에 넣은 메시지만 앞지릅니다. 대기열에 목표 라운드나 질문 답변이 기다리고 있으면 dsh 자체 순서가 유지됩니다. 공개 API가 아닌 dsh의 일부(중지된 턴이 아직 끝나는 중인지)를 읽습니다. dsh 업데이트로 그 이름이 바뀌면, 메시지는 그 턴이 끝난 뒤에만 앞으로 옮겨집니다. 서브에이전트 채팅은 dsh 자체 순서를 유지합니다.
- **프로젝트 메모리**는 채팅의 첫 폴더(dsh의 프로젝트 폴더)에 속합니다. `cd`로 폴더를 바꾼 채팅은 첫 프로젝트의 메모리를 계속 씁니다. 같은 파일로 가는 다른 경로로 연 같은 폴더는 메모리를 공유합니다. 채팅은 시작할 때 메모리 섹션을 고정하므로, 나중에 저장한 메모는 다음 채팅부터 보입니다(`memory_recall`은 바로 찾습니다). 검토는 모델이 남기기로 정한 것만 남깁니다. 사실을 놓치거나 틀린 것을 남길 수 있으니, **메모리 열기**에서 확인하고 그곳에서 바꾸거나, dsh가 닫혀 있을 때 파일을 직접 고치세요. **메모리 열기**는 선택한 프로젝트의 메모와 전역 메모(모든 메모를 선택하면 모든 프로젝트, 최대 약 60,000자이며 나머지는 개수만 표시되고 그 요청에서는 바꿀 수 없음)와 사용자의 글을 채팅의 모델이 아니라 dsh의 기본 모델로 보냅니다. 미리 보기는 Mac에 30분 동안, dsh를 다시 시작할 때까지 보관됩니다. 그사이 검토나 에이전트가 메모를 바꾸면 **적용**이 거부되므로 다시 미리 보기를 하세요. **적용**은 미리 보기의 변경을 모두 저장하거나 하나도 저장하지 않습니다. 저장할 수 없는 변경이 하나라도 있으면(예: 바꿀 메모가 이미 없는 경우) 메모는 그대로 남고 이유가 표시됩니다. 후보 줄이나 의심 줄을 사용자 메시지에 담은 턴이 끝날 때마다 모델 호출이 한 번 듭니다. 둘 다 없으면 호출이 없고, Python 3가 없으면 검토는 전처럼 동작합니다. 호출이 실패하면 다음 턴 뒤에 같은 줄을 다시 읽습니다. 서브에이전트 채팅은 검토하지 않지만, 메모를 컨텍스트로 받습니다. 서브에이전트는 작업하는 폴더(작업의 폴더)의 메모리를 쓰고, 자신을 시작한 채팅의 폴더 메모리는 쓰지 않습니다. 검토는 질문 카드에 남긴 답도 읽습니다. 검토가 실패하거나 저장할 수 없는 메모가 있으면 `journal.jsonl`에 `"actor":"review-error"`가 들어간 줄이 남습니다. 아이디어와 파일 형식은 [DS Bot](https://github.com/Fei2411/DS-Bot)(Apache-2.0)에서 왔습니다. Composer Plus는 그 코드를 쓰지 않으며, DS Bot 자체의 메모리를 읽거나 쓰지 않습니다.
- **메모리 폴더** 는 다음에 dsh를 시작할 때 적용됩니다. 하위 폴더는 `Genel`(전역 메모)과 `Projeler`(프로젝트)입니다. 어시스턴트의 **설정하기**가 만드는 새 메모리 폴더에는 UI 언어의 이름(예: `공통`, `프로젝트`)이 붙습니다. 이미 하위 폴더가 있는 폴더는 그 이름을 유지하며, Composer Plus는 이름을 절대 바꾸지 않습니다. 이 하위 폴더가 없는 폴더로 처음 시작하면 모든 메모가 그곳으로 한 번, 전부 아니면 전무로 복사됩니다. dsh 폴더의 예전 메모는 그대로 남고, 이후 변경은 그 폴더에만 기록됩니다. 복사가 실패하면 프로젝트 메모리는 다음 시작까지 꺼진 상태로 남고(어떤 메모도 잘못된 곳에 가지 않습니다) 이유는 dsh 로그에 남습니다. 메모 길이와 주제 수에는 제한이 없습니다. 각 채팅의 프롬프트에는 각 메인 파일(`<프로젝트> memory.md`)의 최신 메모가 8,000자까지 들어가고, 나머지는 에이전트가 `memory_recall`로 찾습니다. 직접 쓰는 메모는 `## Index` 밖의 `- `로 시작하는 한 줄이어야 하고, 주제 파일 이름은 소문자에 공백 대신 `-`를 써야 합니다(`health-records.md`). 폴더의 다른 파일은 읽지 않습니다. 폴더나 두 하위 폴더 중 하나 대신 놓인 심볼릭 링크는 거부되고, 심볼릭 링크인 메모 파일은 빈 것으로 읽힙니다. 이 폴더를 동기화하거나 백업하는 모든 것(iCloud, Git, Obsidian Sync)도 메모를 받습니다.
- **메모리 버전 기록** 은 메모리(각 프로젝트와 전역 메모리)마다 최신 50개 버전을 보관하고, 더 오래된 것은 지웁니다. 한 버전은 메모 하나가 아니라 그 프로젝트의 메모리 전체입니다. **복원** 은 그 버전의 모든 파일(주제 포함)을 되돌리며, 버전을 연 뒤에 메모리가 바뀌었으면 거부합니다. 복원 전의 메모리는 새 버전이 되므로 복원을 되돌릴 수 있습니다. 스위치가 꺼져 있는 동안에는 새 버전을 보관하지 않고 **복원** 도 거부됩니다. 보관된 버전은 남습니다. 이 기능 이전의 버전은 없습니다. 기록은 설치 후 첫 저장부터 시작합니다.
- **메모리를 AGENTS.md로 내보내기** 는 한 프로젝트 메모리의 메모만 씁니다. 전역 메모, 출처, 날짜는 넣지 않습니다. 다음 내보내기는 표시된 섹션 전체를 바꾸므로, 섹션 안에서 직접 바꾼 내용은 사라집니다(diff가 먼저 보여 줍니다). 표시 밖의 글은 그대로 남습니다. 표시가 깨져 있으면(하나가 없거나 두 번 있으면) 고칠 때까지 내보내기를 거부합니다. 512 kB를 넘는 AGENTS.md, 프로젝트 폴더 밖으로 나가는 심볼릭 링크, 일반 파일이 아닌 것은 모두 거부됩니다. 미리 보기 뒤에 AGENTS.md나 메모가 바뀌면 **AGENTS.md 쓰기** 를 거부하므로 다시 내보내세요.
- **메모리 메모 출처 링크** 는 이 버전을 설치한 뒤에 저장한 메모에서 동작합니다. 그보다 오래된 메모는 채팅만 가리키거나 아무것도 가리키지 않으므로, **출처** 는 채팅만 열거나 표시되지 않습니다. 메시지가 없으면(롤백으로 철회되었거나 채팅이 삭제됨) 채팅이 열리고 메시지가 없다는 알림이 나옵니다.
- **메모리를 다른 프로젝트로 복사** 는 한 번에 최대 100개 메모를, dsh 목록에 있는 프로젝트로만 복사합니다(dsh 자체 프로젝트 목록을 읽으며 창에서 경로를 받지 않습니다). 복사본은 각각 독립적이라, 나중에 한 프로젝트의 메모를 바꿔도 복사본은 바뀌지 않습니다. 선택한 메모 하나라도 복사할 수 없으면(원본에 더 이상 없거나 파일을 쓸 수 없는 경우) 아무것도 복사하지 않습니다. 대상에 같은 글과 주제의 메모가 있으면 건너뛰고 그 개수를 알려 줍니다.
- **오래된 메모리 메모 찾기** 는 메모가 아는 형식으로 쓴 것만 찾습니다. 코드 조각 안의 경로(`src/cart.ts`), `npm run` 뒤의 npm 스크립트(또는 `npm test`, `pnpm lint`), "브랜치"라는 단어 옆 코드 조각 안의 브랜치 이름입니다. 프로젝트 폴더 밖으로 나가는 경로는 보고하지 않습니다. 스크립트는 프로젝트에 `package.json` 이 있을 때만, 브랜치는 git 저장소에서만 검사합니다. 한 번에 최대 200개 항목을 검사합니다. 경고는 "틀림"이 아니라 "지금 찾을 수 없음"이라는 뜻입니다. 나중에 빌드가 만드는 파일도 보고됩니다.
- **이 채팅에서는 메모리 사용 안 함** 은 그 채팅의 다음 모델 요청부터 적용됩니다. 이미 실행 중인 요청은 그대로입니다. 실행 중인 채팅에서 바꾸면 시스템 프롬프트가 한 번 바뀌므로, 그 한 번의 요청은 모델 제공자의 캐시를 쓸 수 없습니다. 하위 에이전트는 루트 채팅을 따릅니다. 메모리가 꺼져 있는 동안 채팅이 받은 메시지는 나중에 다시 켜도 검토가 읽지 않습니다. dsh 0.2.0에서는 새 채팅 화면에 버튼을 둘 자리가 없어, 첫 메시지 뒤에 채팅 헤더에 나타납니다.
- **채팅에서 메모리 메모 제안** 은 제안을 최대 10개 보여 주며 30분 동안, 그리고 dsh가 다시 시작될 때까지만 보관합니다. 그 뒤에 수락하면 다시 제안을 받으라고 안내합니다. 긴 채팅은 최신 메시지를 보내며, 가장 오래된 에이전트 답변부터 뺍니다. 제안은 틀릴 수 있으니 수락 전에 읽고, 나중에 메모를 바꾸려면 **메모리 열기** 를 사용하세요. 거부한 제안은 다음 클릭에서 다시 나올 수 있습니다.
- **백업**은 고정된 폴더 하나, dsh 홈의 `backups`만 씁니다(`~/.dsh/backups`, 숨김 폴더이며 **폴더 보기**로 열 수 있습니다). 다른 폴더를 고르는 설정은 없습니다. 1.29.2 버전까지는 폴더가 `~/Desktop/dsh-backups`였습니다(dsh-backup의 기본 폴더). Composer Plus는 이 폴더를 옮기거나 삭제하지 않습니다. 그 아카이브는 그대로 남아 있고 목록에는 표시되지 않습니다. 목록에서 보려면 dsh를 종료하고 `vault/`와 `composer-plus-vault/` 폴더를 포함해 폴더 전체를 옮기려면 `~/.dsh/backups`가 아직 없으면 `mv ~/Desktop/dsh-backups ~/.dsh/backups`를 실행하고, 이미 있으면 `rsync -a --ignore-existing ~/Desktop/dsh-backups/ ~/.dsh/backups/`를 실행한 다음(오래된 파일을 추가하고 새 파일은 하나도 바꾸지 않습니다. 오래된 폴더는 목록에 그 아카이브가 표시된 뒤에만 삭제하세요. Windows에서는 파일 탐색기에서 파일을 옮기세요) dsh를 시작하세요. 그때까지는 옛 폴더의 `Composer Plus Rescue`가 그 아카이브를 계속 나열, 검사, 복원할 수 있습니다. 아카이브 크기는 `cache/`와 `dsh-runtimes/`를 뺀 dsh 홈과 거의 같습니다(측정: Apple Silicon에서 1.6 GB의 파일이 약 30초 만에 830 MB 아카이브가 되었고, 그동안 dsh는 계속 응답했습니다). 읽는 동안 바뀐 파일은 백업이 그 파일을 열었을 때의 상태로 저장됩니다. 그래서 열려 있는 채팅의 로그가 잘린 레코드로 끝날 수 있으며, dsh가 다음에 쓸 때 이를 복구합니다. 마스킹은 yml 파일의 비밀 값을 한 줄에 있는 키 이름(`token:`, `apiKey:`, …)으로 찾습니다. 플로 맵(`{token: x}`) 안, 그런 키 아래의 목록 안, JSON 파일 안(예: `.json` 파일에 있는 MCP 서버의 `apiKey`), 또는 다른 이름 아래에 있는 비밀 값은 아카이브에 남습니다. dsh-backup의 유형별 아카이브(`dsh-t-…`)는 목록에 나오지 않습니다. **다른 컴퓨터용**은 아카이브를 복사합니다(APFS에서는 클론이므로 추가 공간이 들지 않음). vault는 함께 복사되지 않습니다. **지금 백업**은 어떤 백업도 삭제하지 않습니다. 단, **자동 백업**이 켜져 있고 **보관**이 2이면 예외입니다. 이때는 백업할 때마다(**지금 백업**과 스냅샷 포함) 가장 최신 Composer Plus 백업 2개만 남습니다. 자동 백업은 Composer Plus가 만든 최신 백업을 보관하고(**자동 백업**의 **보관** 설정), 자신이 만든 더 오래된 백업을 삭제합니다. 업그레이드 전 스냅샷은 따로 셉니다(최신 2개가 남음). dsh-backup의 아카이브는 삭제되지 않습니다. **삭제**로 지우세요. Composer Plus 백업을 쓸 때는 dsh-backup을 삭제하세요. dsh-backup은 dsh 홈 전체를 아카이브하므로 그 아카이브에 Composer Plus 아카이브도 모두 들어가게 됩니다(또는 `backups`를 dsh-backup의 제외 목록에 추가하세요).
- **복원**은 dsh가 닫혀 있을 때 복구 콘솔에서만 실행되며, dsh 홈 전체를 바꿉니다. 기존 홈은 직접 삭제할 때까지 옆에 `.dsh.pre-restore-<time>`으로 남으므로, 디스크에 둘 다 들어갈 공간이 필요합니다. 채팅은 프로젝트 경로를 그대로 유지합니다. 다른 컴퓨터에서 다른 경로에 있는 프로젝트는 다시 추가할 때까지 없는 것으로 표시됩니다. dsh 홈 밖을 가리키는 심볼릭 링크(예: 다른 폴더에서 링크한 스킬)는 링크로 돌아오며, 그 대상은 그 컴퓨터에 있어야 합니다.
- **세션 로그 점검**은 무엇이 열리는지에 대한 dsh 자체 규칙으로 각 채팅의 최신 로그를 읽습니다. JSON이 아니거나 순서가 어긋난 행은 그 뒤에 턴 종료가 있을 때만 손상으로 칩니다(그렇지 않으면 dsh는 그 행부터의 내용을 빼고 채팅을 열기 때문에 목록에 나오지 않습니다). 로그의 이벤트를 dsh 자체의 이벤트 규칙과 비교하지는 않으므로, 정상으로 판정한 로그도 dsh 업그레이드 후에 열리지 않을 수 있습니다. 복구는 백업에서 사본을 가져옵니다. 그 백업 이후의 메시지는 그 채팅에서 사라집니다(손상된 파일은 옆에 남음). 이 dsh에서 열려 있는 채팅은 설정에서 복구되지 않습니다. dsh가 그 채팅을 잡고 있기 때문입니다.
- **자동 백업**은 dsh가 실행 중일 때만 실행됩니다. dsh가 닫혀 있는 동안 예정되었던 백업은 다음 시작 후 약 45초 뒤에 실행됩니다. 새 버전의 스냅샷은 업데이트 전이 아니라 그 시작 후에 만들어집니다.
- **창 크기 기억하기** 는 데스크톱 앱에서만 작동합니다. 시작할 때마다 dsh는 먼저 창을 1280 × 820으로 표시하고, 플러그인이 로드되면 창이 저장된 크기로 바뀝니다. 페이지에는 창 이동 이벤트가 없으므로 플러그인은 1초마다 창을 읽습니다. dsh를 종료하기 전 마지막 2초 동안의 변경은 저장되지 않습니다. 크기는 컴퓨터마다 앱 자체 저장소에 보관됩니다.
- **사용 수 집계:** 사람이 아니라 사본을 셉니다. dsh 홈 하나가 사본 하나입니다. 고유 사본 수(`installed.txt`)에는 이 파일이 있는 첫 버전이나 그보다 새 버전으로 업데이트한 사본만 들어갑니다. 더 오래된 버전에 머문 사본은 세지 않습니다. `storages` 폴더를 지운 사본은 다시 셉니다. GitHub는 같은 IP 주소(예: NAT 라우터 하나 뒤의 여러 컴퓨터)에서 약 10분 안에 온 요청을 한 번으로 셀 수 있습니다.
- 기본 지원은 업스트림에 요청해 두었습니다: 대기열 `move`는 [#773](https://github.com/deepseek-ai/deepseek-harness/discussions/773), 계속 상태는 [#9269](https://github.com/deepseek-ai/deepseek-harness/discussions/9269).

## 자주 묻는 질문

**DeepSeek Harness에 변경 사항 / git diff 패널을 추가하려면 어떻게 하나요?** `dsh-composer-plus`를 설치한 뒤 오른쪽 사이드바 → `+` → **변경 사항**을 여세요.

**dsh가 Tinder 카드를 넘기듯 내 프로젝트에 맞는 기능을 제안할 수 있나요?** 네. 오른쪽 사이드바 → `+` → **기능 아이디어** → **기능 제안**. 오른쪽으로 스와이프하면 그 기능을 계획하는 새 채팅이 시작되고, **▶ 바로 구현**을 클릭하면 계획 없이 그 기능을 바로 구현하는 채팅이 시작되며, 왼쪽으로 스와이프하면 건너뜁니다.

**dsh 사이드바 검색이 제목뿐 아니라 메시지 속 단어로도 채팅을 찾을 수 있나요?** 네, **내용 검색**(기본적으로 켜짐)으로 가능합니다. 플러그인을 설치한 뒤 dsh를 한 번 다시 시작하고, **작업 공간** 옆의 돋보기를 쓰세요. 일치하는 채팅에는 그 단어 주변의 텍스트가 표시됩니다.

**OpenCode나 Claude Code처럼 턴을 되돌리고 프롬프트를 고칠 수 있나요?** 네, **턴 되돌리기**로 가능합니다. 메시지의 **↶** 버튼을 클릭하고 **채팅과 파일**을 선택하세요. 그다음 입력란에 돌아온 텍스트를 고쳐서 보내세요.

**채팅을 보관하는 대신 삭제할 수 있나요?** 네, **채팅 삭제**로 가능합니다: **…** → **삭제…**. 기록은 휴지통으로 가므로 실수해도 되돌릴 수 있습니다.

**채팅이 어느 프로젝트에 속하는지 어떻게 알 수 있나요?** 입력란 아래 줄을 보세요. **입력창에 프로젝트 이름**(기본적으로 켜짐)이 켜져 있으면 그 줄이 프로젝트 이름으로 시작합니다. 포인터를 올리면 폴더 경로가 보입니다.

**dsh 입력란에서 ↑/↓ 메시지 기록을 쓰려면 어떻게 하나요?** 이 플러그인을 설치하세요. 빈 입력란에서 `↑` / `↓`로 보낸 메시지를 차례로 불러옵니다. dsh 0.2.3 이상에서는 dsh가 `↑` / `↓`로 이전 메시지를 직접 불러오므로 거기서는 **입력 기록**이 기본적으로 꺼져 있습니다. Composer Plus가 이 키를 처리하기를 원할 때만 **설정 → Composer Plus**에서 켜세요.

**"continue"를 입력하지 않고 중지되거나 실패한 dsh 턴을 이어 가려면 어떻게 하나요?** 이 플러그인을 쓰면 턴이 중지되거나, 실패하거나, 중간에 끊긴 뒤 보내기 버튼이 **▶**로 바뀝니다. 한 번 클릭하면 턴이 이어집니다.

**dsh를 종료했다가 다시 열면 실행 중이던 채팅이 이어지나요?** 저절로 이어지지는 않습니다. dsh는 이런 턴을 중단됨으로 표시하고 기다립니다(목표도 `/goal resume`을 기다립니다). **설정 → Composer Plus → 재시작 후 이어서 실행**을 켜세요. 그러면 dsh를 종료할 때 작업 중이던 채팅이 다음 시작 때 자동으로 이어집니다.

**예측은 어떤 모델이 쓰나요?** **설정 → Composer Plus → 다음 메시지 예측 → 모델**에서 고른 모델입니다. 이 목록은 dsh 자체의 모델 목록입니다. **dsh 기본값**은 dsh의 기본 모델을 따릅니다. dsh 목록에서 고른 모델이 사라지면 예측은 기본 모델을 씁니다. **입력 중 자동 완성**에는 전용 **모델** 메뉴가 있습니다. **다음 메시지 예측과 같음**(기본값)은 예측의 모델을 따르고, 다른 모델을 고르면 그 모델은 자동 완성에만 사용됩니다. dsh 목록에서 그 모델이 사라지면 자동 완성은 예측의 모델을 씁니다.

**Roo Code나 Augment의 Enhance prompt 버튼처럼, 보내기 전에 dsh가 프롬프트를 개선할 수 있나요?** 네, **프롬프트 개선**(기본적으로 켜짐)으로 가능합니다. 대략적인 요청을 입력하고 모델 메뉴 옆의 요술봉을 클릭하세요. 이 채팅과 프로젝트를 컨텍스트로 삼아 사용 언어 그대로 텍스트를 다시 쓰며, 보내지는 않습니다. `Cmd/Ctrl+Z` 또는 **개선 실행 취소**로 원래 텍스트를 되돌립니다. 모델은 **설정 → Composer Plus → 프롬프트 개선 → 모델**에서 고르세요.

**loop engineering의 검증 루프처럼, 에이전트가 자기 작업을 스스로 완료로 표시하지 못하게 할 수 있나요?** 네, **목표 확인**(기본적으로 켜짐)으로 가능합니다. `/goal`로 목표를 시작하세요. 에이전트가 목표를 완료했다고 하면 프로젝트의 테스트가 실행되고, 독립적인 모델 호출이 채팅과 비교해 목표를 확인합니다. 둘 중 하나라도 실패하면 목표는 열린 상태로 남고 에이전트가 이유를 읽습니다. 목표 아래의 **목표 확인** 행에 있는 **편집**으로 직접 테스트 명령, 시간 제한, 토큰 제한을 정하세요.

**DS Bot의 메모리처럼 에이전트가 채팅이 바뀌어도 내 선호를 기억할 수 있나요?** 네, **프로젝트 메모리**(기본적으로 꺼짐)로 가능합니다. **설정 → Composer Plus**에서 켜세요. 턴이 끝날 때마다 오래 유지되는 선호와 결정이 채팅 프로젝트의 짧은 메모로 저장되고, 그 프로젝트의 새 채팅마다 이를 읽습니다. 에이전트에게 무언가를 기억하라고 하면 바로 저장합니다. 메모를 보거나 바꾸려면 같은 줄의 **메모리 열기**를 누르고 바꿀 내용을 적으세요.

**제가 또는 AI가 메모리를 잘못 바꿨습니다. 이전 메모를 되돌릴 수 있나요?** 네, **메모리 버전 기록**(기본으로 켜짐)으로 할 수 있습니다. **메모리 열기** 에서 프로젝트를 선택한 다음 **기록** 을 누르세요. 변경 전 버전을 선택해 무엇이 돌아오는지 확인한 뒤 **복원** 을 누르세요.

**프로젝트 메모리를 팀이나 다른 에이전트 도구와 공유할 수 있나요?** 네, **메모리를 AGENTS.md로 내보내기**(기본으로 켜짐)로 할 수 있습니다. **메모리 열기** 에서 프로젝트를 선택한 다음 **AGENTS.md로 내보내기** 를 누르세요. diff를 확인하고 **AGENTS.md 쓰기** 를 누른 뒤 파일을 커밋하세요.

**AI가 긴 채팅에서 무엇을 남길지 제안할 수 있나요?** 네, **채팅에서 메모리 메모 제안**(**프로젝트 메모리** 가 켜져 있으면 기본으로 켜짐)으로 할 수 있습니다. 채팅 헤더에서 **메모리에 제안** 을 누른 뒤 남길 만한 메모를 **수락** 하세요.

**모든 채팅을 칸반 보드로 보고 거기서 새 채팅을 시작할 수 있나요?** 네, **작업 보드**(기본적으로 켜짐)로 가능합니다. 왼쪽 사이드바에서 여세요. 각 채팅은 **진행 중**, **검토**(사용자를 기다림) 또는 **완료**에 있는 카드입니다. **새 작업**은 프로젝트에서 dsh의 새 채팅을 열고, 첫 메시지를 보내면 보드로 돌아옵니다. 주황색 카드에서 **답변**을 클릭하면 채팅을 열지 않고 답할 수 있습니다. **완료**의 **모두 빼기**는 먼저 확인을 묻고, 읽은 끝난 카드를 보드에서 뺍니다. **실행 취소**와 **뺀 카드 (N)**로 카드를 되돌릴 수 있으며, 채팅은 dsh에 남습니다.

**알림을 주고 다른 채팅도 관리해 주는 개인 어시스턴트 채팅을 쓸 수 있나요?** 네, **어시스턴트**(기본적으로 켜짐)로 가능합니다. 왼쪽 사이드바에서 Damon을 클릭하세요. dsh의 예약 작업으로 미리 알림을 설정하고, 웹을 검색하고, 채팅을 나열하고 읽습니다. 채팅에 메시지를 보내거나 채팅을 시작, 중지, 보관하는 일은 사용자가 승인한 뒤에만 합니다. 프로필은 그 프로젝트 메모리에 “profil” 주제로 저장해 두세요.

**어시스턴트가 채팅 목록에서 빠져 봇처럼 일할 수 있나요?** 네. **채팅과 분리된 어시스턴트**는 어시스턴트 채팅을 사이드바 목록에서 빼고 그 상태를 Damon 행에 보여 줍니다(사용자를 기다리는 동안 주황색). **어시스턴트는 메시지만**은 작업 단계를 숨깁니다. **항상 여유 있는 어시스턴트**는 더 긴 단계를 모두 백그라운드 하위 에이전트에 넘기게 하므로, 어시스턴트가 바로 답합니다. **어시스턴트의 채팅 소식**(기본적으로 꺼짐, 토큰을 씀)은 다른 채팅이 끝나거나, 실패하거나, 사용자를 기다릴 때 어시스턴트가 알려 주게 합니다. 기본값(**자동화만**)에서는 예약 작업이 시작한 턴만(사용자가 시작한 채팅 안의 턴도 포함), 하위 에이전트가 보고하듯이 그 턴이 끝날 때마다 알려 줍니다. 모든 채팅의 소식을 받으려면 **알림 대상**에서 **모든 채팅**을 고르세요.

**dsh-backup처럼 dsh에서 채팅과 설정을 백업할 수 있나요?** 네. **설정 → Composer Plus → 백업 → 지금 백업**을 사용하세요. 같은 아카이브 형식으로 `~/.dsh/backups`에 씁니다. dsh를 닫은 상태에서 `~/Desktop/dsh-backups` 폴더 전체(dsh-backup이 비밀 값을 두는 `vault/` 폴더 포함)를 백업의 제한 사항에 나온 대로 `~/.dsh/backups`로 옮기면 dsh-backup의 아카이브도 표시되고 복원할 수 있습니다. 그런 다음 dsh-backup을 삭제하세요. dsh-backup은 dsh 홈 전체를 아카이브하므로 그 아카이브에 Composer Plus 아카이브도 모두 들어가게 됩니다. 정해진 일정으로 백업하려면 **자동 백업**을 켜세요.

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

**긴 답변의 일부에만 답하려면?** 그 부분을 선택하고 마우스 오른쪽 버튼으로 클릭한 다음 **인용**을 고르세요(**답장에 인용**, 기본적으로 켜짐). 그 부분이 `> …` 인용으로 입력란에 들어가고, 그 아래에 답장을 쓰면 됩니다.

**파일의 정확한 줄을 에이전트에게 보여 주려면?** 오른쪽 사이드바에서 파일을 열고(**작업 공간 파일**) 줄을 선택한 다음 선택 영역 위의 **인용**을 클릭하세요(**파일 미리 보기에서 인용**, 기본적으로 켜짐). 입력란에 경로와 줄 번호(예: `src/login.js:2-3`), 그리고 코드 블록으로 된 줄이 들어갑니다. 그 아래에 질문을 쓰면 됩니다.

**에이전트를 멈추지 않고 작업 중에 질문할 수 있나요?** 질문을 입력하고 입력란의 **사이드 채팅에서 질문**을 클릭하세요(**사이드 채팅**, 기본적으로 켜짐). 채팅의 읽기 전용 복사본이 답하고, 채팅은 계속 작업합니다. 사이드 채팅에서 **가져오기**를 누르면 답변이 채팅 입력란에 들어갑니다.

**에이전트에게 diff에서 무엇을 바꿀지 알려 주려면?** **변경 사항 패널**에서 파일의 diff를 열고 줄의 **+**를 클릭해 메모를 쓰세요(**diff 메모**, 기본적으로 켜짐). 그런 다음 **입력란으로 보내기**를 클릭하면 메모가 파일, 줄 번호, 줄과 함께 입력란에 들어갑니다.

**한 채팅에서 자동 검토가 같은 도구를 계속 묻지 않게 하려면 어떻게 하나요?** 승인 카드에서 **이 채팅에서 허용**을 클릭하세요. 이 허용은 그 채팅의 그 도구에만 적용되며, 기본값은 1시간입니다. 헤더 칩에서 취소할 수 있습니다. 시간은 **설정 → Composer Plus → 이 채팅에서 허용**에서 바꿉니다.

**iPhone을 잃어버렸습니다. 그 iPhone이 Mac에 접속하지 못하게 하려면 어떻게 하나요?** 사이드바 왼쪽 아래의 **모바일 연결**을 클릭하고, 그 iPhone 옆의 **Remove**를 클릭하세요. 그 iPhone의 키는 즉시 작동을 멈춥니다. 다시 연결하려면 Mac에서 승인하는 새 페어링이 필요합니다.

**다른 Mac의 채팅을 이 Mac에서 이어 가려면 어떻게 하나요?** 다른 Mac에서 **설정 → Composer Plus → 원격 컴퓨터**와 **다른 컴퓨터에서 이 Mac 열기 허용**을 켜고, **페어링 링크 만들기**를 클릭한 뒤 링크를 복사하세요(예: AirDrop이나 메모로 나에게 보내세요). 이 Mac에서도 **원격 컴퓨터**를 켜고, 왼쪽 사이드바의 선택 메뉴(브랜드 이름 아래, **새 세션** 위)에서 **컴퓨터 추가…** 항목을 고른 뒤 링크를 붙여 넣고, **이름**을 입력하고 **연결**을 클릭하세요. 그다음 다른 Mac에서 **승인**을 클릭하세요. 이후에는 선택 메뉴에서 그 컴퓨터의 이름을 클릭하면 됩니다. 그 컴퓨터가 이 창을 채웁니다. 돌아오려면 같은 위치에서 **이 Mac**을 클릭하세요. 그동안 이 Mac의 채팅은 계속 실행됩니다.

**Face ID로 Tether를 잠글 수 있나요?** 네. Tether에서 "Settings → Privacy → Lock with Face ID"를 켜세요. 그러면 Tether를 열 때와 Tether로 돌아올 때 Face ID(또는 암호)를 요구합니다.

**dsh 사이드바에 오늘 사용한 프로젝트만 표시하려면 어떻게 하나요?** 사이드바 → 보기 옵션(슬라이더 아이콘) → **최근 2시간 내 활성**. 모든 프로젝트를 다시 보려면 이 옵션을 다시 선택하세요.

**dsh에서 프로젝트 폴더 경로를 복사하려면 어떻게 하나요?** 사이드바에서 프로젝트를 마우스 오른쪽 버튼으로 클릭 → **경로 복사**.

**dsh 사이드바에서 프로젝트를 맨 위에 두려면 어떻게 하나요?** 사이드바에서 프로젝트를 마우스 오른쪽 버튼으로 클릭 → **프로젝트 고정**. 고정된 프로젝트는 모두 고정되지 않은 모든 프로젝트와 그룹보다 위에 표시됩니다(**작업 공간 트리**에서 그룹 안의 고정된 프로젝트는 그룹 안에서도 맨 앞에 남고, 맨 위 복제본에는 그룹 이름이 붙습니다). **프로젝트 고정 해제**를 선택하면 원래 자리로 돌아갑니다.

**dsh 사이드바의 모든 프로젝트를 한 번에 접으려면 어떻게 하나요?** 보기 옵션(슬라이더 아이콘) 옆의 접기 버튼을 클릭하세요. 이 버튼은 열린 프로젝트가 하나 이상 있을 때 표시됩니다.

**dsh 작업이 끝나거나 승인이 필요할 때 macOS / Windows 알림을 받으려면 어떻게 하나요?** **백그라운드 알림**을 켜 두세요(기본값). 그리고 OS 설정에서 DeepSeek Harness의 알림을 허용하세요.

**dsh가 질문하는 채팅을 스스로 열 수 있나요?** 네, **유휴 상태일 때 대기 중인 채팅 열기**(기본으로 켜짐)를 사용하세요. 채팅이 답변, 승인, 계획 검토를 기다리고 있을 때 30초 동안 dsh를 사용하지 않으면 dsh가 그 채팅을 엽니다. 아직 읽지 않은 턴을 마친 채팅(초록색 점)도 주황색 채팅 다음에 같은 방식으로 열립니다. 입력하거나 스크롤하거나 마우스를 움직이는 동안에는 기다립니다.

**나를 기다리는 다음 채팅으로 바로 이동할 수 있나요?** 네, **다음 대기 중인 채팅**(기본값 켜짐)을 사용하세요. `Cmd+Shift+E`(Windows와 Linux에서는 `Ctrl+Shift+E`)를 누르거나 사이드바 헤더에 있는 숫자 버튼을 클릭합니다. 질문을 하거나 승인을 기다리는 채팅이 먼저이고, 그다음은 아직 읽지 않은 턴을 마친 채팅입니다.

**에이전트의 선택지에 클릭 한 번으로 답할 수 있나요?** 네, **선택지 버튼**(기본값 켜짐)을 사용하세요. 답변이 "선택지" 목록으로 끝나면 그 아래의 버튼을 클릭하세요. 버튼은 "Option N: …"을 내 메시지로 보냅니다. 에이전트의 질문 카드에서는 1–9 키를 누르세요.

**에이전트의 승인 문장을 입력하지 않고 보낼 수 있나요?** 네, **승인 버튼**(기본값 켜짐)을 사용하세요. 에이전트가 서면 승인이 필요하면 문장을 `onay` 블록에 씁니다. 답변 아래의 **승인** 을 클릭하면 그 문장이 그대로 내 메시지로 전송되어 자동 검토가 내 메시지로 봅니다.

**DeepSeek Harness 인터페이스를 터키어, 스페인어, 일본어 등으로 바꾸려면 어떻게 하나요?** 설정 → Composer Plus → **애플리케이션 언어**.

**iPhone에서 dsh를 쓰려면 어떻게 하나요?** `tether/ios`에서 Tether 앱을 빌드하세요(Xcode). **설정 → Composer Plus → 모바일 연결(iPhone)**을 켜고, 왼쪽 아래의 **모바일 연결**을 클릭하세요. QR 코드를 스캔하고(iPhone 카메라 또는 Tether의 **Scan code**), **Connect**를 탭한 뒤 **Approve**를 클릭하세요. 집 밖에서는 두 기기 모두에서 Tailscale을 쓰세요.

**새 세션를 항상 같은 프로젝트에서 열려면 어떻게 하나요?** 설정 → Composer Plus → **새 세션의 기본 작업 공간** → **새 세션을 열 위치** → 프로젝트를 선택합니다. 다른 프로젝트 옆의 `+`는 계속 그 프로젝트를 엽니다.

**한 프로젝트의 여러 기능을 각각 자기 브랜치에서 동시에 진행하려면 어떻게 하나요?** **채팅별 브랜치**를 쓰세요. 새 채팅 화면의 브랜치 버튼에는 기본으로 **새 브랜치**가 표시됩니다. 첫 메시지를 보내세요. 채팅마다 자체 브랜치와 worktree 폴더가 생기고, `.worktreeinclude`에 나열되어 있으면 `.env`와 `node_modules`도 함께 복사됩니다. 채팅 헤더에 현재 브랜치가 표시됩니다.

**사이드바에 프로젝트의 각 브랜치를 보여 주고, 에이전트가 브랜치를 만들면 채팅을 옮길 수 있나요?** 네, **작업 공간 트리의 브랜치**(기본값은 꺼짐)으로 가능합니다. 설정 → Composer Plus에서 켜고, dsh의 **보기 옵션** → **작업 공간 트리**를 선택하세요. `<project>/.worktrees/`에 worktree가 있는 각 브랜치가 해당 프로젝트 안에 표시됩니다. 프로젝트 폴더의 에이전트에게 브랜치를 만들고 거기서 작업하라고 요청했을 때 폴더에 커밋되지 않은 변경이 없으면, 채팅이 저절로 그 브랜치로 옮겨집니다. 브랜치의 폴더를 삭제하면 목록에서 사라지고, 그 채팅은 **그룹 없음**로 이동합니다.

**iPhone에서 사진을 보낼 수 있나요?** 네. Tether 채팅에서 메시지 입력란 옆의 **+** → Camera, Photos(최대 4장) 또는 Paste image를 탭하세요. 사진은 메시지의 첨부 파일로 Mac의 채팅에 전달되므로 모델이 볼 수 있습니다.

**dsh가 모델에 다시 묻지 않고 다음 명령을 실행할 수 있나요?** 네, **계획된 단계**(기본적으로 꺼짐)를 사용하세요. 설정 → Composer Plus에서 켜세요. 그러면 모델이 조건과 함께 다음 명령을 계획할 수 있고(예: “빌드가 통과하면 테스트 실행”), 결과가 조건을 충족하면 Composer Plus가 새 모델 호출 없이 그 단계를 실행합니다. 승인과 샌드박스는 그대로입니다.

**에이전트가 작업 도중에 더 강한 모델에 물어볼 수 있나요?** 네, **어드바이저 모델**(기본적으로 꺼짐)을 사용하세요. 설정 → Composer Plus에서 켜고 **모델**을 고르세요. 그러면 에이전트가 판단하기 어려운 지점에서 `advisor` 도구를 호출할 수 있고, 고른 모델이 채팅을 읽고 같은 턴 안에 답합니다. 채팅마다 사용 횟수는 적습니다(기본 3회).

**터키어 스킬은 어디에서 오고, 제거할 수 있나요?** GitHub의 [yucezerey/turkish-anti-ai-skill](https://github.com/yucezerey/turkish-anti-ai-skill)(MIT)에서 옵니다. Composer Plus는 **애플리케이션 언어**가 Türkçe일 때만 설치하고, Markdown 파일만 남기며, 스크립트는 실행하지 않습니다. 제거하려면 설정 → Composer Plus에서 **터키어 스킬 팩**을 끄세요. 스킬과 내려받은 사본이 바로 삭제됩니다.

**Composer Plus의 버그를 보고하거나 기능을 요청하려면 어떻게 하나요?** 설정 → Composer Plus → **이슈 보고…**(또는 채팅의 **…** 메뉴 → **Composer Plus 이슈 보고…**). 유형을 고르고, 자신의 언어로 설명한 뒤 **초안 쓰기**를 클릭하세요. 영어 초안을 확인한 다음 **이슈 열기**를 클릭하세요.

**에이전트가 지저분한 코드베이스를 어떻게 정리하나요?** 채팅에 `/untangle-codebase`를 입력하세요(**코드베이스 정리**, 기본적으로 켜짐). 원하면 영역을 덧붙일 수 있습니다(예: `/untangle-codebase src/api`). 에이전트는 먼저 복사된 코드, 숨은 결합, 불필요한 래퍼, 죽은 코드, 특수 처리를 나열한 뒤, 목표로 수정하고 하위 에이전트로 다시 확인합니다. 작업이 별도 브랜치에 남도록 **채팅별 브랜치** 채팅에서 시작하세요.

**데스크톱 앱에서도 작동하나요?** 네. 설정 → 플러그인 → **플러그인 추가** → `dsh-composer-plus`. dsh 0.2.2-rc.5, 0.2.3-alpha.2, 0.2.3-alpha.3(웹)에서 테스트했습니다. 데스크톱 앱은 이 버전에서 테스트하지 않았습니다.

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
