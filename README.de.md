# dsh-composer-plus — Composer Plus für DeepSeek Harness

<div align="center">

[![npm](https://img.shields.io/npm/v/dsh-composer-plus)](https://www.npmjs.com/package/dsh-composer-plus)
[![test](https://github.com/furkancak1r/dsh-composer-plus/actions/workflows/test.yml/badge.svg)](https://github.com/furkancak1r/dsh-composer-plus/actions/workflows/test.yml)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

[English](README.md) · [中文](README.zh.md) · [Türkçe](README.tr.md) · [Español](README.es.md) · [Português (Brasil)](README.pt-BR.md) · [Français](README.fr.md) · **Deutsch** · [Русский](README.ru.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Bahasa Indonesia](README.id.md) · [Tiếng Việt](README.vi.md) · [हिन्दी](README.hi.md)

Dies ist eine Übersetzung. Maßgeblich ist die englische [README.md](README.md).

Komfortfunktionen im Stil von Codex für die Desktop- und Weboberfläche von [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (dsh): ein Änderungsbereich, Funktionsideen als Wischkarten, Suche im Nachrichtentext über die Seitenleiste, Zurücknehmen von Runden samt Wiederherstellung von Dateien, Löschen von Chats in den Papierkorb, der Projektname unter dem Eingabefeld, der Projektstatus in der Seitenleiste, ein Eingabeverlauf, ein Tastenkürzel für den Planmodus, Fortsetzen mit einem Klick, Fortsetzen laufender Chats nach einem Neustart, Drag-and-drop in der Warteschlange, Sitzungslinks, Export von Chats als Markdown, Freigaben der automatischen Prüfung pro Chat, Hintergrundbenachrichtigungen, Zugriff vom iPhone mit der Tether-App und automatische Updates.

**In einer Zeile:** ein einziges Plugin für DeepSeek Harness (npm `dsh-composer-plus`, unter Einstellungen → Plugins als **Composer Plus** angezeigt). Es bringt einen git-Änderungsbereich, Funktionsideen als Karten im Tinder-Stil, eine Seitenleisten-Suche, die auch Wörter in Nachrichten findet, ↶ Runde zurücknehmen (nur Chat oder Chat und Dateien), Chat löschen, den Projektnamen unter dem Eingabefeld, ↑/↓ Eingabeverlauf, einen Shift+Tab-Umschalter für `/plan`, ▶ Fortsetzen mit einem Klick, Nach Neustart fortsetzen, Neuordnen der Warteschlange per Drag-and-drop, Sitzungslink kopieren, Als Markdown exportieren, „Für diesen Chat zulassen“ bei der automatischen Prüfung, Hintergrundbenachrichtigungen, Zugriff vom iPhone (Mobile Verbindung, Tether-App), 11 zusätzliche Oberflächensprachen und automatische Updates.

<p align="center"><img src="docs/images/hero.webp" width="820" alt="DeepSeek Harness mit Composer Plus: Das laufende Projekt zeigt einen Spinner in der Seitenleiste, und der Änderungsbereich zeigt einen git-Diff"></p>
<p align="center"><img src="docs/images/damon.webp" width="820" alt="Damon-Chat mit Statusfeld (Beispieldaten)"></p>

</div>

<!-- BEGIN GENERATED CONTENTS: the links follow the headings of this file; run npm run build:readme -->

## Inhalt

- [Installation](#installation)
- [Funktionen](#funktionen)
- [Einstellungen](#einstellungen)
- [Tastenkürzel](#tastenkürzel)
- [Kompatibilität](#kompatibilität)
- [Datenschutz und Sicherheit](#datenschutz-und-sicherheit)
- [Fehlerbehebung](#fehlerbehebung)
- [Grenzen](#grenzen)
- [Häufige Fragen](#häufige-fragen)
- [Entwicklung](#entwicklung)
- [License](#license)

<!-- END GENERATED CONTENTS -->

Inoffizielles Community-Plugin. Die Update-Prüfung macht Netzwerkaufrufe (GitHub-Releases und die npm-Registry). Schalte **Automatische Updates** aus, um sie beim Start zu stoppen. **Türkisches Skill-Paket** (standardmäßig an) lädt turkish-anti-ai-skill von GitHub und sucht einmal am Tag nach einer neuen Version, nur solange **App-Sprache** Türkçe ist; schalte es in **Einstellungen → Composer Plus** aus, um diese Aufrufe zu stoppen. **Funktionsideen** ruft das eigene Modell deines Chats nur auf, wenn du auf **Funktionen vorschlagen** klickst. **Vorhersage der nächsten Nachricht** (standardmäßig an) ruft nach jeder beendeten Runde einmal das in den Einstellungen gewählte Modell auf (den dsh-Standard, wenn du kein anderes wählst), ohne Klick. Schalte sie unter **Einstellungen → Composer Plus** aus, um diese Aufrufe zu stoppen. **Beim Tippen vervollständigen** (standardmäßig aus) ruft bei jeder Pause beim Tippen das dafür gewählte Modell auf (standardmäßig das der Vorhersage), nachdem du die Funktion eingeschaltet hast. **Prompt verbessern** ruft ein Modell nur auf, wenn du auf seinen Zauberstab klickst. **Aufgabentafel** ruft für jede Aufgabe, die du auf der Tafel startest, einmal das Modell des neuen Chats für die Schlagwörter auf. Mit der Einstellung **KI-Zusammenfassung** (Standard ist **Schnell (ohne KI)**) ruft sie auch das Modell eines laufenden Chats für eine kurze Fortschrittsnotiz auf, während du den Fortschritt dieser Aufgabe auf der Tafel oder in Tether ansiehst. **Zielprüfung** (standardmäßig an) ruft jedes Mal einmal ein Modell auf, wenn der Agent ein `/goal` in einem automatischen Durchlauf als abgeschlossen markiert. **Mobile Verbindung** (standardmäßig aus) nimmt iPhone-Verbindungen aus deinem lokalen Netz oder Tailnet erst an, wenn du sie einschaltest.

## Installation

**Desktop-App:** Einstellungen → Plugins → **Plugin hinzufügen** → `dsh-composer-plus` eingeben → **Jetzt aktivieren**.
Du kannst statt des npm-Namens auch `https://github.com/furkancak1r/dsh-composer-plus` einfügen.

**Web-/CLI-Profil:**

```sh
dsh plugin --profile web add dsh-composer-plus
```

Starte dsh danach neu. (Die CLI kann nicht in das Desktop-Profil installieren; dieses Profil verwaltet die App.)

> Das pnpm von dsh überspringt Versionen, die jünger als 24 Stunden sind. Gib direkt nach einem Release die Version mit an: `dsh-composer-plus@1.53.0`.

## Funktionen

<!-- BEGIN GENERATED FEATURES: edit docs/features.json, then run npm run build:readme -->

- <a id="feature-changespanel"></a>[Änderungsbereich](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-changespanel)
- <a id="feature-featureideas"></a>[Funktionsideen](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-featureideas)
- <a id="feature-contentsearch"></a>[Inhaltssuche](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-contentsearch)
- <a id="feature-turnrollback"></a>[Runde zurücknehmen](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-turnrollback)
- <a id="feature-deletechat"></a>[Chat löschen](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-deletechat)
- <a id="feature-projectname"></a>[Projektname im Eingabefeld](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-projectname)
- <a id="feature-inputhistory"></a>[Eingabeverlauf](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-inputhistory)
- <a id="feature-plantoggle"></a>[Planmodus mit Shift+Tab](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-plantoggle)
- <a id="feature-keepfocus"></a>[Fokus im Eingabefeld behalten](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-keepfocus)
- <a id="feature-longpaste"></a>[Langes Einfügen als Datei](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-longpaste)
- <a id="feature-questionfit"></a>[Fragekarte an das Fenster anpassen](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-questionfit)
- <a id="feature-headerfit"></a>[Chat-Kopfzeile an Fenster anpassen](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-headerfit)
- <a id="feature-windowsize"></a>[Fenstergröße merken](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-windowsize)
- <a id="feature-codextheme"></a>[Dunkles Codex-Design](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-codextheme)
- <a id="feature-lightspinners"></a>[Leichte Lauf-Symbole](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-lightspinners)
- <a id="feature-uimotion"></a>[Oberflächenanimationen](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-uimotion)
- <a id="feature-subagentrunning"></a>[Laufende Subagents in der Chat-Kopfzeile](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-subagentrunning)
- <a id="feature-continuebutton"></a>[Fortsetzen mit einem Klick](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-continuebutton)
- <a id="feature-resumeafterrestart"></a>[Nach Neustart fortsetzen](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-resumeafterrestart)
- <a id="feature-outageresume"></a>[Nach AIProxy-Ausfall fortsetzen](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-outageresume)
- <a id="feature-queuereorder"></a>[Warteschlange per Drag-and-drop](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-queuereorder)
- <a id="feature-queueedit"></a>[Eingereihte Nachricht direkt bearbeiten](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-queueedit)
- <a id="feature-stopsendfirst"></a>[Neue Nachricht nach Stoppen zuerst](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-stopsendfirst)
- <a id="feature-copydeeplink"></a>[Sitzungslink kopieren](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-copydeeplink)
- <a id="feature-copymessagelink"></a>[Nachrichtenlink kopieren](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-copymessagelink)
- <a id="feature-exportmarkdown"></a>[Chat als Markdown exportieren](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-exportmarkdown)
- <a id="feature-copyprojectpath"></a>[Projektpfad kopieren](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-copyprojectpath)
- <a id="feature-projectpin"></a>[Projekte anheften](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-projectpin)
- <a id="feature-projectpicker"></a>[Projektsuche im neuen Chat](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-projectpicker)
- <a id="feature-defaultworkspace"></a>[Standard-Arbeitsbereich für Neue Sitzung](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-defaultworkspace)
- <a id="feature-findinchat"></a>[Im Chat suchen](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-findinchat)
- <a id="feature-worktreechats"></a>[Ein Branch pro Chat](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-worktreechats)
- <a id="feature-mergedworktreecleanup"></a>[Zusammengeführte Worktrees aufräumen](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-mergedworktreecleanup)
- <a id="feature-branchtree"></a>[Branches im Arbeitsbereichsbaum](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-branchtree)
- <a id="feature-nextprediction"></a>[Vorhersage der nächsten Nachricht](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-nextprediction)
- <a id="feature-typingcompletion"></a>[Beim Tippen vervollständigen](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-typingcompletion)
- <a id="feature-promptimprove"></a>[Prompt verbessern](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-promptimprove)
- <a id="feature-goalcheck"></a>[Zielprüfung](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-goalcheck)
- <a id="feature-goalcontinue"></a>[Ziel fortsetzen](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-goalcontinue)
- <a id="feature-handoffchat"></a>[In einem neuen Chat fortsetzen](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-handoffchat)
- <a id="feature-contextbreakdown"></a>[Kontextaufschlüsselung](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-contextbreakdown)
- <a id="feature-plannedsteps"></a>[Geplante Schritte](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-plannedsteps)
- <a id="feature-advisor"></a>[Berater-Modell](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-advisor)
- <a id="feature-turkishskill"></a>[Türkisches Skill-Paket](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-turkishskill)
- <a id="feature-untanglecodebase"></a>[Codebasis entwirren](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-untanglecodebase)
- <a id="feature-protectedfiles"></a>[Geschützte Dateien](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-protectedfiles)
- <a id="feature-blockedcommands"></a>[Blockierte Befehle](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-blockedcommands)
- <a id="feature-taskboard"></a>[Aufgabentafel](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-taskboard)
- <a id="feature-pdos"></a>[Heute und Aufgaben](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-pdos)
- <a id="feature-watchers"></a>[Überwachungsregeln](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-watchers)
- <a id="feature-durablejobs"></a>[Dauerhafte Aufträge](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-durablejobs)
- <a id="feature-loginrunner"></a>[dsh bei der Anmeldung starten](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-loginrunner)
- <a id="feature-virtualmemory"></a>[Virtuelles Damon-Gedächtnis](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-virtualmemory)
- <a id="feature-assistant"></a>[Assistent](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-assistant)
- <a id="feature-assistantapart"></a>[Assistent getrennt von Chats](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-assistantapart)
- <a id="feature-assistantchatview"></a>[Nur Nachrichten im Assistenten](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-assistantchatview)
- <a id="feature-assistantcallouts"></a>[Assistent-Hinweisboxen](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-assistantcallouts)
- <a id="feature-assistantfree"></a>[Assistent immer frei](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-assistantfree)
- <a id="feature-assistantnotify"></a>[Chat-Neuigkeiten im Assistenten](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-assistantnotify)
- <a id="feature-assistanttodos"></a>[Statusfeld des Assistenten](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-assistanttodos)
- <a id="feature-assistantautoqueue"></a>[Automatische Warteschlangenprüfung](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-assistantautoqueue)
- <a id="feature-assistantreplycards"></a>[Antwortkarten des Assistenten](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-assistantreplycards)
- <a id="feature-projectmemory"></a>[Projektgedächtnis](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-projectmemory)
- <a id="feature-memoryhistory"></a>[Versionsverlauf des Gedächtnisses](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-memoryhistory)
- <a id="feature-memoryexport"></a>[Gedächtnis nach AGENTS.md exportieren](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-memoryexport)
- <a id="feature-memorysource"></a>[Quellenlink für Gedächtnisnotizen](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-memorysource)
- <a id="feature-memorycopy"></a>[Gedächtnis in ein anderes Projekt kopieren](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-memorycopy)
- <a id="feature-memorystale"></a>[Veraltete Gedächtnisnotizen finden](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-memorystale)
- <a id="feature-memoryperchat"></a>[Gedächtnis in diesem Chat nicht nutzen](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-memoryperchat)
- <a id="feature-memorysuggest"></a>[Automatische Gedächtnisvorschläge](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-memorysuggest)
- <a id="feature-allowforchat"></a>[Für diesen Chat zulassen](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-allowforchat)
- <a id="feature-rejectnote"></a>[Mit Notiz ablehnen](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-rejectnote)
- <a id="feature-secretinput"></a>[Geheime Eingabe](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-secretinput)
- <a id="feature-quotereply"></a>[In Antwort zitieren](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-quotereply)
- <a id="feature-previewquote"></a>[Aus Dateivorschau zitieren](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-previewquote)
- <a id="feature-sidechat"></a>[Nebenchat](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-sidechat)
- <a id="feature-diffcomments"></a>[Diff-Notizen](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-diffcomments)
- <a id="feature-projectstatus"></a>[Projektstatus](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-projectstatus)
- <a id="feature-sessionbranch"></a>[Git-Branch in Chatzeilen](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-sessionbranch)
- <a id="feature-markprojectread"></a>[Alle als gelesen markieren](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-markprojectread)
- <a id="feature-activeprojectsfirst"></a>[Aktive Projekte zuerst](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-activeprojectsfirst)
- <a id="feature-recentprojects"></a>[Filter für aktuelle Projekte](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-recentprojects)
- <a id="feature-collapseprojects"></a>[Alle Projekte einklappen](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-collapseprojects)
- <a id="feature-statusorder"></a>[Nach Status sortieren](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-statusorder)
- <a id="feature-notifications"></a>[Hintergrundbenachrichtigungen](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-notifications)
- <a id="feature-idleswitch"></a>[Wartenden Chat bei Inaktivität öffnen](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-idleswitch)
- <a id="feature-nextwaiting"></a>[Nächster wartender Chat](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-nextwaiting)
- <a id="feature-optionpicks"></a>[Options-Schaltflächen](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-optionpicks)
- <a id="feature-approvebutton"></a>[Genehmigen-Schaltfläche](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-approvebutton)
- <a id="feature-language"></a>[App-Sprache](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-language)
- <a id="feature-mobileconnect"></a>[Mobile Verbindung (iPhone)](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-mobileconnect)
- <a id="feature-remotecomputers"></a>[Remote-Computer](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-remotecomputers)
- <a id="feature-autoupdate"></a>[Automatische Updates](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-autoupdate)
- <a id="feature-featurefilter"></a>[An/Aus-Filter](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-featurefilter)
- <a id="feature-categoryfilter"></a>[Kategoriefilter](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-categoryfilter)
- <a id="feature-issuereport"></a>[Issue melden](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-issuereport)
- <a id="feature-backup"></a>[Sicherung](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-backup)
- <a id="feature-autobackup"></a>[Automatische Sicherung](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-autobackup)
- <a id="feature-sessiondoctor"></a>[Sitzungsprotokoll-Prüfung](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-sessiondoctor)
- <a id="feature-rescueconsole"></a>[Rettungskonsole](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-rescueconsole)
- <a id="feature-agentprofiles"></a>[Agentenprofile](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-agentprofiles)
- <a id="feature-auditlog"></a>[Aktions-Auditprotokoll](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-auditlog)
- <a id="feature-diagnostics"></a>[Diagnose](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-diagnostics)
- <a id="feature-turnduration"></a>[Antwortdauer](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md#feature-turnduration)

<!-- END GENERATED FEATURES -->

Schaltflächen, Tooltips, Hinweise und Benachrichtigungen folgen der gewählten dsh-Sprache (siehe App-Sprache weiter unten).

## Einstellungen

Jede Funktion lässt sich einzeln ein- oder ausschalten: dsh **Einstellungen → Composer Plus**. Jede Zeile hat einen kleinen Screenshot: Fahre mit der Maus darüber für eine größere Vorschau, oder klicke darauf, um ihn in voller Größe zu öffnen (`Esc` schließt ihn). Das Feld **Funktionen suchen** oben filtert die Seite nach Name oder Beschreibung (in jeder Sprache, ohne Unterschied bei Groß- und Kleinschreibung oder Akzenten); `Esc` leert es. Daneben zeigen **Alle**, **An** und **Aus** alle Funktionen, nur die eingeschalteten oder nur die ausgeschalteten (schalte **An/Aus-Filter** aus, um sie auszublenden). Danach zeigt das Menü **Kategorie** nur die Funktionen eines Bereichs von dsh, zum Beispiel **Eingabefeld und Warteschlange** (schalte **Kategoriefilter** aus, um es auszublenden). Jede Zeile hat einen Schalter und eine kurze Beschreibung. Das kleine **?** nach dem Namen einer Zeile öffnet die Zeile dieser Funktion auf der [Funktionsseite](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/de.md) in der Oberflächensprache von dsh. Änderungen gelten sofort, ohne Neustart, und bleiben auf diesem Gerät gespeichert. Alles ist standardmäßig an, außer diesen 13 Funktionen: **Mobile Verbindung (iPhone)**, **Remote-Computer**, **Beim Tippen vervollständigen**, **Branches im Arbeitsbereichsbaum**, **Automatische Sicherung**, **Berater-Modell**, **Dunkles Codex-Design**, **Langes Einfügen als Datei**, **dsh bei der Anmeldung starten**, **Zusammengeführte Worktrees aufräumen**, **Agentenprofile**, **Aktions-Auditprotokoll** und **Diagnose**. Ein Schalter, den du ausgeschaltet hast, bleibt aus. Der Host von dsh speichert den Schalter jeder Funktion, deren Arbeit im Host läuft. Deshalb gilt dieser Schalter für jedes Fenster und bleibt nach einem Neustart erhalten. Der Host speichert auch die Wahl unter **Modell** für **Vorhersage der nächsten Nachricht**, die für **Beim Tippen vervollständigen** (standardmäßig **Wie Vorhersage der nächsten Nachricht**), die für **Prompt verbessern**, die für **Zielprüfung** (beide standardmäßig **Wie das Modell des Chats**) und das **Zeitlimit** von **Für diesen Chat zulassen** (standardmäßig 1 Stunde). **Inhaltssuche** ändert sich erst nach einem Neustart von dsh (dsh liest den Schalter beim Start). Bis dahin steht in ihrer Zeile **Starte dsh neu, damit diese Änderung gilt.**

<p align="center"><img src="docs/images/settings.webp" width="720" alt="Einstellungen → Composer Plus: Funktionssuche, Sprachauswahl, Update-Zeile und ein Schalter pro Funktion, mit Screenshot-Vorschau beim Darüberfahren"></p>

### App-Sprache

Öffne **Einstellungen → Composer Plus → App-Sprache** und wähle **Systemsprache** oder eine von 13 Sprachen:

English · 中文 · Türkçe · Español · Português (Brasil) · Français · Deutsch · Русский · 日本語 · 한국어 · Bahasa Indonesia · Tiếng Việt · हिन्दी

<p align="center"><img src="docs/images/language-tr.webp" width="720" alt="DeepSeek-Harness-Oberfläche auf Türkçe umgestellt"></p>

Die ganze App wechselt sofort. Die Auswahl ist die eigene gespeicherte `locale.preference` von dsh (dieselbe wie unter Allgemein → Sprache). Deshalb bleibt sie nach Neustarts erhalten. **Systemsprache** löscht diese Auswahl: Die Desktop-App folgt der Sprache des Betriebssystems, die Weboberfläche der Sprache des Browsers. Eine nicht unterstützte Sprache fällt auf Englisch zurück. Die Installation des Plugins überschreibt nie eine Sprache, die du schon gewählt hast.

Jedes Paket hat 6.576 Texte: jeden Oberflächentext von dsh `0.2.2-rc.5`, `0.2.3-alpha.2` und `0.2.3-alpha.3` (Chats, Seitenleiste, Einstellungen, Genehmigungen, Automatisierungsaufgaben, Dateivorschauen, Plugin-Verwaltung, Plugin-Marktplatz), die eigenen Bedienelemente des Plugins und das beliebte Plugin [dsh-rewind](https://github.com/SiriLee/dsh-rewind). Nicht übersetzt werden: deine Nachrichten, die Ausgabe des Modells, Code, Namen von Slash-Befehlen (`/plan`, `/compact`), Bezeichnungen der Anbieter wie die Reasoning-Stufe `High`, Texte anderer Plugins sowie die nativen Menüs und Update-Dialoge der Desktop-App (dsh liefert diese nur auf Englisch und Chinesisch aus). Texte, die eine neuere dsh-Version hinzufügt, erscheinen auf Englisch, bis die Pakete aktualisiert sind. Wenn ein anderes Plugin eine Sprache bereits bereitstellt, behält dieses Plugin die Sprache. Ab dsh 0.2.2 bringt dsh 日本語, Español, Français, Deutsch und Русский selbst mit: Für diese Sprachen werden die eigenen Texte von dsh verwendet, und das Paket ergänzt nur die Texte des Plugins (Português (Brasil) bleibt eine eigene Sprache neben dem Português von dsh).

## Tastenkürzel

| Taste | Wo | Aktion |
|---|---|---|
| `↑` / `↓` | leeres Eingabefeld | vorherige / nächste gesendete Nachricht |
| `Shift+Tab` | Eingabefeld | `/plan ` hinzufügen/entfernen oder Planmodus verlassen |
| `↑` / `↓` | fokussierter Griff in der Warteschlange | eingereihte Nachricht verschieben |
| `Esc` | beim Ziehen | Verschieben abbrechen |
| `→` / `←` | Seite Funktionsideen | oberste Karte umsetzen / überspringen |
| `↓` | Seite Funktionsideen | oberste Karte in der Liste „Später“ des Projekts merken |
| `↑` | Seite Funktionsideen | oberste Karte sofort umsetzen, ohne Plan |
| `Z` | Seite Funktionsideen | zuletzt übersprungene Karte zurückholen |
| `Enter` | Projektmenü eines neuen Chats, Suchfeld | ersten Treffer wählen |
| `↑` / `↓` | Projektmenü eines neuen Chats | durch die angezeigten Projekte gehen |
| `Esc` | Projektmenü eines neuen Chats, Suchfeld | Suche leeren (erneut drücken, um das Menü zu schließen) |
| `Tab` | leeres Eingabefeld mit einer Vorhersage | Vorhersage ins Eingabefeld setzen |
| `Tab` | graue Vervollständigung nach dem Cursor | Vervollständigung zur Nachricht hinzufügen |
| `Esc` | leeres Eingabefeld mit einer Vorhersage | Vorhersage ausblenden |
| `Cmd/Ctrl+Z` | Eingabefeld, nach **Prompt verbessern** | den Text zurückholen, den du getippt hast |
| `Esc` | Eingabefeld, während **Prompt verbessern** läuft | Verbesserung abbrechen |
| `Enter` / `Esc` | Editor der eingereihten Nachricht | Bearbeitung speichern / abbrechen |
| `Cmd+F` auf einem Mac, `Ctrl+F` unter Windows und Linux | geöffneter Chat | **Im Chat suchen** öffnen |
| `Enter` / `Shift+Enter`, `↓` / `↑` | Feld von **Im Chat suchen** | nächster / vorheriger Treffer |
| `Esc` | Feld von **Im Chat suchen** | Feld schließen |
| `Cmd+Shift+E` auf dem Mac, `Strg+Shift+E` unter Windows und Linux | überall in dsh | den **Nächster wartender Chat** öffnen (auf der Seite Tastenkürzel von dsh änderbar) |
| `Cmd+Shift+K` auf dem Mac, `Strg+Shift+K` unter Windows und Linux | überall in dsh | die **Aufgabentafel** öffnen (auf der Seite Tastenkürzel von dsh änderbar) |
| `1`–`9` | Fragekarte von dsh, nicht im Antwortfeld | diese Option wählen (**Options-Schaltflächen**) |

Ein geöffnetes `/`- oder `@`-Menü behält diese Tasten für sich.

## Kompatibilität

Getestet mit dsh `0.2.2-rc.5`, `0.2.3-alpha.2` und `0.2.3-alpha.3` (Web). Die Desktop-App wurde mit dieser Version nicht getestet. Die CI führt die Tests bei jedem Push aus. Mit `0.2.3-alpha.2` und `0.2.3-alpha.3` schlagen noch drei Browsertests fehl, die mit `0.2.2-rc.5` bestehen: der Sprung zu einem Nachrichtenlink in einem Chat aus Wiederholen, der Test der ausgeblendeten Aufgabenkarten und der Kopiertest der Seite der entfernten Computer (dsh 0.2.3 hat seinen Kopiercode geändert, und der Test findet ihn nicht). Im vollständigen Lauf mit `0.2.3-alpha.3` (2026-12-01, vor dem Merge von Version 1.36.0) bestanden 70 von 87 Browsertests; die 13 anderen fehlgeschlagenen Tests schlugen auch mit `0.2.2-rc.5` fehl (2026-11-30).

## Datenschutz und Sicherheit

- **Fortsetzen:** Der authentifizierte lokale Endpunkt setzt nur die letzte unterbrochene Runde fort, lehnt veraltete oder doppelte Anfragen ab und behält die vorhandenen Genehmigungs-Hooks bei. Er sendet keine neue Benutzernachricht.
- **Nach Neustart fortsetzen:** standardmäßig an. Schalte es unter **Einstellungen → Composer Plus** aus. Die Host-Hälfte speichert nur Chat-IDs und Startzeiten in `$DSH_HOME/storages/dsh-composer-plus/resume.json` (Rechte nur für den Besitzer), und nichts verlässt deinen Rechner. Sie setzt einen Chat nur fort, wenn das eigene Protokoll von dsh sagt, dass dsh (nicht du) seine letzte Runde gestoppt hat. Genehmigungen und die automatische Prüfung gelten für die fortgesetzte Runde wie gewohnt.

- **Änderungsbereich:** git läuft nur lesend auf deinem Rechner, im eigenen Ordner des Chats, über den authentifizierten `/api`-Kanal von dsh. Es führt nie Commits, Staging oder Fetches aus und zeigt nur Pfade, die git selbst aufgelistet hat. Der Baum listet bis zu 1000 lokale und entfernte Branches und zeigt die neuesten 300 Commits eines Branches: seine First-Parent-Linie, ein Merge-Commit steht also für die Commits, die er gebracht hat. Er wechselt nie den Branch (Checkout). **Dieser Chat** liest das eigene Protokoll des Chats, um die Dateien zu finden, die seine Datei-Tools geschrieben haben. Er vergleicht sie mit dem Snapshot von Runde zurücknehmen für diesen Chat, in einem temporären Ordner, der sofort gelöscht wird. Er schreibt nichts in dein Repository und nichts in den Snapshot-Speicher.
- **Funktionsideen:** Nichts läuft, bis du auf **Funktionen vorschlagen** klickst. Dann liest die Host-Hälfte nur den eigenen Ordner des Chats (der Browser sendet nie einen Pfad): die Namen der Einträge auf oberster Ebene, die ersten 6 kB von README, AGENTS.md und Manifest (`package.json`, `pyproject.toml`, `Cargo.toml`, `go.mod`, …), eine Gliederung des restlichen README (Überschriften, Tabellenzeilen, Listenpunkte; höchstens 6 kB) und die Titel der neuesten Commits (`git log --format=%s`, höchstens 6 kB), insgesamt höchstens 28 kB. Sie überspringt `.env*`, Schlüsseldateien und Ordner wie `node_modules`. Sie liest nur reguläre Dateien, die im Ordner bleiben: Ein Symlink, der aus dem Ordner hinauszeigt, ein FIFO oder ein Gerät wird übersprungen. Diese Zusammenfassung geht als eine einzige Anfrage an das Modell, das der Chat nutzt, über die eigenen Anbietereinstellungen von dsh. Sie wird keinem Chat hinzugefügt. Im Projekt wird nichts geschrieben. Eine nach rechts gewischte Idee startet einen neuen Chat im Planmodus, also gelten Genehmigungen und Planprüfung wie gewohnt. **Sofort umsetzen** startet den Chat ohne Planmodus: Das Modell kann sofort Dateien ändern, mit den üblichen Genehmigungen des Chats und der automatischen Prüfung. Für später gemerkte Ideen (Titel, Zusammenfassung, Begründung, Aufwand) werden mit dem Ordnerpfad des Projekts in `storages/dsh-composer-plus/later.json` im dsh-Home gespeichert (Datei nur für den Besitzer). Ins Projekt kommt nichts. Der Verlauf der vorgeschlagenen Ideen (Titel, Zusammenfassung, Begründung, Aufwand, Datum, ob gestartet) wird auf dieselbe Weise in `storages/dsh-composer-plus/idea-history.json` gespeichert, höchstens 200 pro Projekt (die ältesten fallen zuerst weg). Seine Titel gehen beim nächsten **Funktionen vorschlagen** oder **Vorschläge holen** in diesem Projekt an das Modell. Die Seite **Vorschläge holen** sendet die gleiche Zusammenfassung auf die gleiche Weise, nur wenn du auf **Vorschläge holen** klickst.
- **Inhaltssuche:** Kein neuer Code durchsucht deine Chats. Das Plugin schaltet nur den eigenen Nachrichtenindex von dsh ein (SQLite FTS5, `dsh-session-query-sqlite`) und gibt ihm eine Datei: `$DSH_HOME/cache/composer-plus/session-search.db` (Datei und Ordner nur für den Besitzer). Die Datei enthält den Text deiner Benutzer- und Assistentennachrichten. Sie ist also so privat wie die Chatprotokolle in `$DSH_HOME/sessions`. Nichts verlässt deinen Rechner. Die Datei ist eine Kopie, die dsh neu erstellen kann: Du kannst sie löschen, während dsh geschlossen ist. Der Schalter liegt in `$DSH_HOME/storages/dsh-composer-plus/content-search.json`.
- **Runde zurücknehmen:** Vor jeder deiner Nachrichten macht der Host einen git-Snapshot des Chat-Ordners in einem eigenen Speicher: `$DSH_HOME/cache/composer-plus/rollback/<chat>.git` (Ordner nur für den Besitzer). Er enthält Kopien der Dateien in diesem Ordner, die git sieht (keine ignorierten Dateien), und ist also so privat wie das Projekt. Er liest die Objekte deines Repositorys (keine Kopie dessen, was git schon hat) und schreibt nie in Index, `HEAD`, Branches, Tags, Stash oder Config deines Repositorys. Die einzige Änderung, die git dort macht, ist ein neuerer Zeitstempel an Objektdateien, die es wiederverwendet (das verzögert ihre Bereinigung durch `git gc`). Ein Zurücknehmen mit Dateien schreibt nur reguläre Dateien im Ordner des Chats. Es überspringt Symlinks, Pipes und alles außerhalb des Ordners. Nichts verlässt deinen Rechner. Du kannst den Speicher löschen, während dsh geschlossen ist (das Zurücknehmen funktioniert dann nur für den Chat, bis neue Nachrichten kommen). **Chat löschen** löscht auch den Speicher eines Chats. Der Schalter liegt in `$DSH_HOME/storages/dsh-composer-plus/rollback.json`. Ein Zurücknehmen mit Dateien behält auch die Dateien, wie sie direkt davor waren (`refs/r/…` im selben Speicher), für **Wiederholen**. Die wiederholten Rücknahmen stehen in `$DSH_HOME/storages/dsh-composer-plus/redone.json` (nur für den Besitzer).
- **GitHub-Issue öffnen** (Funktionsideen → Liste **Später**): läuft nur, wenn du darauf klickst. Die Host-Hälfte führt dein eigenes GitHub CLI (`gh issue create`) im Ordner des Chats aus, mit dem gespeicherten Titel und der Zusammenfassung der Idee (und warum sie wichtig ist). `gh` nutzt seine eigene Anmeldung und das GitHub-Remote des Ordners. Daher landet das Issue mit deinem Konto in diesem Repository, und GitHub zeigt es allen, die dieses Repository sehen können. dsh entfernt Variablen, deren Name wie ein Token aussieht, aus den Befehlen, die es startet. Wenn du `gh` ein Token über `GH_TOKEN` oder `GITHUB_TOKEN` gegeben hast, gibt das Plugin nur diese an `gh` weiter. Der Link zum Issue wird mit der Idee in `later.json` gespeichert.
- **Issue melden** (Einstellungen → Composer Plus → **Issue melden…** oder das Menü **…** eines Chats → **Issue zu Composer Plus melden…**): Nichts läuft, bis du klickst. **Entwurf schreiben** sendet nur den Typ und den Text, den du getippt hast (nicht den Chat, nicht das Projekt), in einem einzigen Aufruf an das Standardmodell von dsh. Der Host fügt eine Zeile mit den Versionen von Composer Plus, dsh und dem Betriebssystem hinzu und ersetzt den Pfad deines Home-Ordners durch `~`. **Issue öffnen** führt dein eigenes GitHub CLI (`gh issue create --repo furkancak1r/dsh-composer-plus`) mit deiner Anmeldung bei `gh` aus. Daher ist das Issue öffentlich und zeigt dein GitHub-Konto. Text, der wie ein Schlüssel, ein Token oder ein Passwort aussieht, wird abgelehnt und verlässt deinen Mac nicht.
- **Chats, die diese Datei geändert haben** (Änderungen, das Menü „…“ einer Datei): Die Host-Hälfte liest die Protokolle der Chats, deren Ordner im selben Repository liegt, so wie dsh sie speichert, und liefert den Titel jedes Chats, die Zeit und die erste Zeile der Anfrage. Die Datei selbst öffnet sie nie.
- **Git-Branch in Chatzeilen:** Die Host-Hälfte führt `git branch --show-current` (nur lesend) im Ordner des Chats aus, wenn eine Runde beginnt und wenn sie endet, und speichert nur die Chat-ID, den Branch-Namen und die Zeit in `$DSH_HOME/storages/dsh-composer-plus/session-branches.json` (Datei nur für den Besitzer, die neuesten 2000 Chats). Der Schalter liegt daneben in `branches.json`.
- **Im Chat suchen** läuft nur auf der Seite: Die Funktion liest den Text, den die Seite zeigt, und sendet nichts.
- **Chat als Markdown exportieren:** Die Host-Hälfte liest nur das eigene Protokoll des Chats (dieselben Nachrichten, die dsh zeigt) und gibt sie an die Seite. Sie liest keine Projektdatei und sendet nichts über das Netzwerk. Das Markdown geht nur in deine Zwischenablage oder in die Datei, die du speicherst.
- **Chat löschen:** verschiebt die eigenen Protokollordner des Chats (`$DSH_HOME/sessions/<project>/<chat>`) in den Papierkorb. Den Projektordner fasst es nicht an.
- **Für diesen Chat zulassen:** Freigaben werden mit dem Zeitpunkt, zu dem sie erteilt wurden, in `$DSH_HOME/storages/dsh-composer-plus/chat-grants.json` gespeichert (Rechte nur für den Besitzer). Eine Freigabe gilt für genau ein Tool in einem Chat, bis das Zeitlimit abläuft (standardmäßig 1 Stunde). Wenn dieses Tool schreiben kann, deckt die Freigabe auch jeden Schreibvorgang ab. Widerrufe sie über den Chip in der Kopfzeile.
- Die automatische Prüfung läuft weiterhin bei jedem Aufruf. Fehlgeschlagene Prüfungen werden nie automatisch erlaubt.
- **Mobile Verbindung:** aus, bis du sie einschaltest. Solange sie an ist, betreibt die Host-Hälfte das Tether-Gateway: HTTPS auf Port 19390, das nur dein WLAN-Subnetz und dein Tailnet (100.64.0.0/10) annimmt, und eine Kopplungsseite auf `127.0.0.1:19391` (nur dieser Mac). Ein Telefon braucht einen Einmalcode aus dem QR-Code (5 Minuten gültig) und deine Bestätigung mit **Approve** auf dem Mac. Das Telefon pinnt das Zertifikat des Gateways. Der Mac speichert von jedem Telefon-Token nur einen Hash (30 Tage, wird bei Nutzung verlängert). **Remove** schließt die Verbindungen dieses Telefons sofort. Telefone können nur dsh-Methoden aus einer Positivliste aufrufen (Chats, Prompts, Anhänge, Slash-Befehle, Genehmigungen, Fragen, Modelle, Agenten, Ziele), aber keine Einstellungen, Zugangsdaten, den Dateibrowser oder das Terminal. „Tailscale only“ lehnt jede Verbindung aus dem lokalen Netzwerk ab, auch bereits offene. Das Zugriffsprotokoll speichert die neuesten 200 Verbindungsversuche (Zeit, IP-Adresse, Gerätename, zugelassen oder abgelehnt und warum) in `access.json`. Es enthält nie ein Token oder einen Kopplungscode. Daten: `$DSH_HOME/storages/dsh-composer-plus/mobile/` (Dateien nur für den Besitzer). Details: [tether/README.md](tether/README.md).
- **Remote-Computer:** aus, bis du die Funktion auf jedem Mac einschaltest. **Anderen Computern erlauben, diesen Mac zu öffnen** öffnet einen zweiten HTTPS-Port (19392), nur auf der Tailscale-Adresse dieses Macs (nicht im WLAN, keine Ankündigung über Bonjour). Ein anderer Mac braucht einen einmaligen Kopplungslink (5 Minuten gültig), das passende Zertifikat (gepinnt) und deine Bestätigung mit **Genehmigen**. Dieser Mac speichert von seinem Token nur einen Hash. Ein gekoppelter Computer bekommt die volle Kontrolle über dsh auf diesem Mac, als ob du dsh hier benutzen würdest: Chats, Modelle, Tools, Dateien und Terminal. Entferne ihn im Einstellungsbereich, dann schließen sich seine Verbindungen sofort. Der Mac, der einen anderen öffnet, speichert das Token dieses Computers in `$DSH_HOME/storages/dsh-composer-plus/computers.json` (nur für den Besitzer). Er öffnet für jeden Computer, den du wählst, ein Relay auf `127.0.0.1`. Die Seite bekommt einen einmaligen Link (60 Sekunden gültig), und das Relay nimmt nur seine eigene Seite an (seine Adresse, keine andere Website). Die Seite des anderen Macs in diesem Fenster kann die Namen und den Status der Computer dieses Macs lesen (keine Adresse, kein Token) und dieses Fenster zwischen ihnen wechseln. Sie kann keinen Computer hinzufügen, umbenennen oder entfernen und keine Einstellungen dieses Macs ändern.
- **Updates:** Die Host-Hälfte fragt `api.github.com` nach dem neuesten Release und `registry.npmjs.org` nach genau dieser Version. Über dich oder deine Chats wird nichts gesendet. Die Installation nutzt die Plugin-Verwaltung von dsh (`pnpm add dsh-composer-plus@<version>`; wenn dsh 0.2.1 das für ein installiertes Plugin ablehnt, `pnpm add https://registry.npmjs.org/dsh-composer-plus/-/dsh-composer-plus-<version>.tgz`, und das Profil führt danach diese URL als Quelle des Plugins). Deshalb gelten die eigenen Prüfungen von dsh für Registry, Skripte und Versionskompatibilität. Pre-Release-Tags und ältere Versionen werden nie installiert.
- **Türkisches Skill-Paket:** standardmäßig an, und es arbeitet nur, solange die App-Sprache Türkçe ist: Der Browser teilt der Host-Hälfte die UI-Sprache von dsh mit. Dann fragt die Host-Hälfte höchstens einmal am Tag `api.github.com` nach dem neuesten Commit von `yucezerey/turkish-anti-ai-skill` und seiner Dateiliste und lädt die geänderten Markdown-Dateien von `raw.githubusercontent.com`. GitHub sieht deine IP-Adresse, wie bei jeder Update-Prüfung; nichts über dich oder deine Chats wird gesendet. Nur normale `.md`-Dateien des Ordners `skills/turkish-anti-ai-skill/` bleiben (höchstens 20 Dateien und 1 MB), und jede Datei muss zu ihrer ID in der Dateiliste von GitHub passen. Die Kopie liegt in `$DSH_HOME/cache/composer-plus/turkish-skill/<commit>` (nur für den Besitzer) und kommt in die Skill-Liste von dsh; kein Skript des Pakets läuft. Der Schalter und die zuletzt gemeldete Sprache stehen in `$DSH_HOME/storages/dsh-composer-plus/turkish-skill.json`. Ausschalten entfernt den Skill und löscht die Kopie.
- **Nutzungszählung:** Die Host-Hälfte fragt GitHub nach zwei kleinen Dateien im Release der installierten Version (`github.com/furkancak1r/dsh-composer-plus/releases/download/v<version>/<file>`): nach `active.txt` einmal am Tag und nach `installed.txt` nur einmal pro dsh-Home. GitHub zählt diese Anfragen pro Datei; der Autor sieht also nur, wie viele Kopien jeder Version an diesem Tag nach `active.txt` gefragt haben und wie viele Kopien insgesamt nach `installed.txt` gefragt haben (die Zahl der Kopien). Die Anfrage enthält keine ID, kein Cookie und keine Daten über dich oder deine Chats; GitHub sieht deine IP-Adresse, wie bei jeder Update-Prüfung. Der Tag der letzten `active.txt`-Anfrage steht in `$DSH_HOME/storages/dsh-composer-plus/active.json`, die Markierung, dass `installed.txt` gezählt wurde, in `$DSH_HOME/storages/dsh-composer-plus/installed.json`. Ein Git-Checkout dieses Repositorys und eine umbenannte Kopie senden nichts. Es gibt keinen Schalter dafür.
- **Vorhersage der nächsten Nachricht:** standardmäßig an. Schalte sie unter **Einstellungen → Composer Plus** aus, um diese Modellaufrufe zu stoppen. Nach jeder beendeten Runde sendet die Host-Hälfte deine eigenen Nachrichten im Chat und die Textantworten des Agenten (keine Werkzeugausgabe, kein verborgener Kontext, kein Reasoning), höchstens etwa 6.000 Zeichen (den neuesten Teil), an das gewählte Modell (den dsh-Standard, wenn du kein anderes wählst). Das geht als eine einzige Anfrage über die eigenen Anbietereinstellungen von dsh. Im Chat wird nichts gespeichert: Die Vermutung kommt nicht in den Chatverlauf. Der Schalter und die Modellwahl liegen in `$DSH_HOME/storages/dsh-composer-plus/predict.json` (Datei nur für den Besitzer).
- **Beim Tippen vervollständigen:** aus, bis du die Funktion einschaltest. Solange sie an ist, sendet die Host-Hälfte bei jeder Pause beim Tippen den bisher getippten Text sowie deine eigenen Nachrichten im Chat und die Textantworten des Agenten (keine Werkzeugausgabe, kein verborgener Kontext, kein Reasoning), höchstens etwa 3.000 Zeichen aus dem Chat, an das unter **Beim Tippen vervollständigen** gewählte Modell (standardmäßig das Modell von **Vorhersage der nächsten Nachricht**). Eine neuere Pause stoppt die ältere Anfrage. Im Chat wird nichts gespeichert. Der Schalter liegt in `$DSH_HOME/storages/dsh-composer-plus/complete.json` (Datei nur für den Besitzer).
- **Prompt verbessern:** Nichts läuft, bis du auf den Zauberstab klickst. Dann sendet die Host-Hälfte deinen Entwurf, deine eigenen Nachrichten im Chat und die Textantworten des Agenten (keine Werkzeugausgabe, kein verborgener Kontext, kein Reasoning, keine zurückgenommenen Nachrichten; höchstens etwa 6.000 Zeichen, den neuesten Teil), dieselbe Projektzusammenfassung wie **Funktionsideen** (mit denselben Dateiregeln: keine `.env*`- oder Schlüsseldateien, kein Symlink aus dem Ordner hinaus, kein FIFO), die Pfade, die `git status` als geändert listet, und bis zu 30 verfolgte oder unverfolgte (nicht ignorierte) Pfade, deren Namen Wörter mit deinem Entwurf teilen. Das geht als eine einzige Anfrage an das unter **Prompt verbessern** gewählte Modell (standardmäßig das eigene Modell des Chats). Andere Dateiinhalte als diese Zusammenfassung werden nicht gesendet. In den Chat und ins Projekt wird nichts geschrieben: Die Antwort ersetzt nur deinen Entwurf im Eingabefeld, und du entscheidest, ob du ihn sendest. Die Modellwahl liegt in `$DSH_HOME/storages/dsh-composer-plus/improve.json` (Datei nur für den Besitzer). Wenn **Projektgedächtnis** an ist (und für diesen Chat nicht ausgeschaltet), enthält dieselbe Anfrage auch bis zu etwa 4.000 Zeichen deiner Gedächtnisnotizen (Projekt- und globales Gedächtnis): zuerst die, die Wörter mit deinem Entwurf teilen, dann die neuesten. Eine Notiz oder Chatnachricht, die wie ein Schlüssel, Token oder Passwort aussieht, bleibt draußen, und nichts in einem Ordner namens `Gizli` wird gelesen oder gesendet.
- **Zielprüfung:** Sie läuft nur, wenn der Agent ein `/goal` in einem automatischen Durchlauf als abgeschlossen markiert (oder wenn du auf **Jetzt ausführen** klickst). Die Host-Hälfte führt den Testbefehl im Ordner des Chats im Sandbox-Modus des Chats aus (wie das eigene `bash`-Werkzeug von dsh: dieselbe Richtlinie für den Dateizugriff; kann diese Sandbox nicht starten, läuft der Test nicht und die Prüfung schlägt fehl). Um den Befehl zu finden, liest sie nur `package.json`, `Makefile`, `Cargo.toml`, `go.mod`, `pyproject.toml` und `pytest.ini`, als reguläre Dateien im Ordner (kein Symlink aus dem Ordner hinaus, kein FIFO). Dann sendet sie das Ziel, den Chat seit dem Start des Ziels (deine Nachrichten, die Antworten des Agenten, Werkzeugaufrufe gekürzt auf 1.000 Zeichen und die letzten 2.000 Zeichen jedes Werkzeugergebnisses; kein Reasoning, keine zurückgenommenen Schritte; höchstens etwa 60.000 Zeichen, den neuesten Teil), `git status --short` und das Ende der Testausgabe als eine einzige Anfrage ohne Werkzeuge an das unter **Zielprüfung** gewählte Modell (standardmäßig das eigene Modell des Chats). Werkzeugausgaben können enthalten, was der Agent gelesen hat. Daher kann diese Anfrage Teile deiner Dateien enthalten, so wie der Chat selbst. In den Chat und ins Projekt wird nichts geschrieben. Dein Testbefehl, die Limits, das letzte Ergebnis (mit dem Ende seiner Ausgabe) und die Modellwahl liegen in `$DSH_HOME/storages/dsh-composer-plus/goal-check.json` (Datei nur für den Besitzer, die neuesten 500 Chats).
- **In einem neuen Chat fortsetzen:** Nichts läuft, bis du darauf klickst. Dann sendet die Host-Hälfte den Chat (so, wie die Zielprüfung ihn liest: kein Reasoning, keine zurückgenommenen Schritte) an das eigene Modell des Chats und zeigt die Übergabenotiz. Nur **Neuen Chat starten** erstellt einen neuen Chat. Ins Projekt wird nichts geschrieben.
- **Kontextaufschlüsselung:** Die Host-Hälfte liest nur das Chatprotokoll. Kein Modellaufruf, keine Projektdatei.
- **Aufgabentafel:** Die Tafel zeigt die Chats von dsh aus den eigenen Listen von dsh in diesem Fenster; sie fügt keine eigenen Chatdaten hinzu. **Neue Aufgabe** öffnet den eigenen neuen Chat von dsh, und du schreibst die erste Nachricht im Eingabefeld von dsh; Freigaben, die Sandbox und das Modell des Chats gelten also wie sonst. Die Host-Hälfte behält die erste Nachricht dieses Chats als Prompt der Karte und sendet sie (ihre ersten 4.000 Zeichen, sonst nichts) in einer weiteren Anfrage ohne Tools an das Modell dieses Chats, um bis zu 3 Schlagwörter zu bekommen. Prompt, Schlagwörter und Startzeit jeder Aufgabe liegen in `$DSH_HOME/storages/dsh-composer-plus/board-chats.json` (Datei nur für den Besitzer, die neuesten 2.000), dazu die IDs der Chats, die du mit **×** oder **Alle entfernen** von der Tafel genommen hast (die neuesten 5.000); der Schalter liegt daneben in `board-switch.json`. Nichts wird in einen Projektordner geschrieben. **Antworten** sendet deine Antwort an die offene Anfrage von dsh, so wie es die Karte im Chat selbst tut. Die alte Aufgabenliste früherer Versionen (`board.json`) bleibt unverändert auf der Festplatte und wird nicht gelesen. **Fortschritt beim Darüberfahren** liest das Protokoll des Chats auf diesem Mac. Mit **Schnell (ohne KI)** (Standard) wird nichts gesendet. Mit **KI-Zusammenfassung** sendet die Host-Hälfte, solange das Fortschrittsfeld einer laufenden Karte zu sehen ist (oder solange die Tafel in Tether offen ist, für bis zu 8 laufende Karten), den neuesten Teil dieses Chats (höchstens etwa 6.000 Zeichen: deine Nachrichten, die Textantworten des Agenten, seine Werkzeugaufrufe und das Ende ihrer Ergebnisse; kein Reasoning, keine zurückgenommenen Nachrichten) als eine Anfrage ohne Werkzeuge an das Modell des Chats. Erneut sendet sie erst, wenn der Chat weitergekommen ist, höchstens alle 20 Sekunden pro Chat. Die Notiz bleibt nur im Speicher; die Einstellung liegt in `$DSH_HOME/storages/dsh-composer-plus/board-progress.json` (Datei nur für den Besitzer).
- **Assistent:** Der Assistenten-Chat ist ein gewöhnlicher dsh-Chat in `~/Assistant`; seine Modellaufrufe gehen wie in jedem Chat an das Standardmodell von dsh. Seine Tools lesen die Protokolle deiner anderen Chats auf diesem Mac (Titel, Projekte, Status und mit chat_read ihre neuesten Nachrichten) und geben sie diesem Modell nur, wenn es ein Tool aufruft. Senden, Starten, Stoppen und Archivieren eines Chats warten jeweils auf deine Genehmigung. Die Chat-ID liegt in `$DSH_HOME/storages/dsh-composer-plus/assistant.json` und der Schalter in `assistant-switch.json` (Dateien nur für den Besitzer). Erinnerungen und Automatisierungen sind die eigenen geplanten Aufgaben von dsh. Nichts verlässt diesen Mac außer den Modellanfragen und den Websuchen, die der Chat macht. Die Schalter für den Assistenten als Bot speichern ihren Zustand in `assistant-free.json` und `assistant-notify.json` (Dateien nur für den Besitzer). **Chat-Neuigkeiten im Assistenten** schreibt eine kurze Zeile über einen anderen Chat (Titel, Projekt und höchstens 300 Zeichen seiner letzten Antwort oder seines letzten Fehlers) in den Assistenten-Chat, daher geht dieser Text auch an das Modell des Assistenten; die Neuigkeiten warten nur im Speicher.
- **Geschützte Dateien:** Die Liste und der Schalter liegen in `$DSH_HOME/storages/dsh-composer-plus/protected-files.json` (Datei nur für den Besitzer). Die Prüfung liest nur den Pfad jedes Aufrufs eines Datei-Tools (und seinen echten Pfad), nie die Datei.
- **Blockierte Befehle:** Die Regeln und der Schalter liegen in `$DSH_HOME/storages/dsh-composer-plus/blocked-commands.json` (Datei nur für den Besitzer). Die Prüfung liest nur den Befehlstext jedes Aufrufs von `bash` und `pwsh`; sie führt nichts aus und sendet nichts.
- **Geheime Eingabe:** Der Wert geht von der Karte (oder von Tether über das Gateway, das keine Anfrageinhalte protokolliert) nur in der Antwortanfrage an den Host. Der Host schreibt ihn nach `$DSH_HOME/storages/dsh-composer-plus/secrets/<zufälliger Name>` (Ordner 0700, Datei 0600); nichts geht ins Projekt, ins Chatprotokoll oder ins Tool-Ergebnis. Der Host hält den Wert im Speicher, um ihn in späteren Tool-Ergebnissen dieses Chats durch `[secret]` zu ersetzen. Die Datei und diese Kopie werden am Ende des Durchgangs des Chats und beim Start von dsh gelöscht. Der Schalter liegt daneben in `secrets.json`. Ein Befehl, den der Agent mit der Datei ausführt, kann den Wert dorthin senden, wohin dieser Befehl sendet: Das ist der Zweck.
- **Projektgedächtnis:** standardmäßig an, weil der Assistent hier seine Notizen speichert. Schalte es unter **Einstellungen → Composer Plus** aus. Wenn du es ausgeschaltet hast, bleibt es aus. Am Ende eines Durchgangs werden keine Notizen automatisch gespeichert. Die Notizen sind Markdown-Dateien unter `$DSH_HOME/storages/dsh-composer-plus/memory/` (nur für den Eigentümer): `projects/<id>/` für jeden Projektordner (`<id>` ist ein Hash des echten Pfads des Ordners; `project.json` nennt den Ordner), `global/`, `journal.jsonl` (jede Änderung mit der Zeile davor und danach) und `reviewed.json` (ein alter Prüfzeiger je Chat, wird jetzt nicht mehr genutzt). In den Projektordner wird nichts geschrieben. Notizen, die wie ein Schlüssel, ein Token, ein Passwort oder eine Ausweisnummer aussehen, werden abgelehnt. Die Notizen eines Projekts kommen in den Systemprompt jedes neuen Chats in diesem Ordner und gehen so mit jeder Anfrage dieses Chats an das Modell. Der Schalter liegt in `memory.json` am selben Ort. **Gedächtnis öffnen** schickt nichts, bis du auf **Änderungen ansehen** klickst; dann schickt es die angezeigten Notizen und deinen Text als eine Anfrage ohne Werkzeuge an das Standardmodell von dsh. Die Änderungen werden erst mit **Anwenden** geschrieben, mit `editor` im Journal. Tether liest und ändert die Notizen über dieselbe Route. **Versionsverlauf des Gedächtnisses** (standardmäßig an) behält vor jedem Speichern eine Kopie der Gedächtnisdateien in `memory/history/` daneben (nur für den Besitzer, die neuesten 50 je Gedächtnis); er sendet nichts an ein Modell. **Gedächtnis nach AGENTS.md exportieren** sendet nichts an ein Modell und schreibt nur, wenn du auf **AGENTS.md schreiben** klickst: Es liest und schreibt `AGENTS.md` im Projektordner dieses Gedächtnisses (nur eine normale Datei darin, nie über einen symbolischen Link, der ihn verlässt) und ändert nur seinen markierten Abschnitt. **Veraltete Gedächtnisnotizen finden** sendet nichts an ein Modell und schreibt nichts: Es prüft Pfade im Projektordner mit realpath (keine Datei wird gelesen), liest `package.json` nur als normale Datei im Ordner und führt dort ein `git for-each-ref` aus. **Gedächtnis in diesem Chat nicht nutzen** speichert jeden Chat, den du ausschaltest, in `memory-chats.json` daneben (nur für den Besitzer, die neuesten 500); ein solcher Chat sendet kein Gedächtnis an sein Modell. **Automatische Gedächtnisvorschläge** Standardmäßig an. Schalte die Funktion unter Einstellungen → Composer Plus aus. Das Projektgedächtnis muss an sein. Prüfe die Vorschläge nach Abschluss eines Durchgangs im aktiven Chat. Nur angenommene Notizen werden mit einem Link zur Quelle gespeichert. Nur neue Nutzernachrichten im Hauptchat zählen. Ohne Python 3 oder eindeutige Kandidaten entfällt der automatische Aufruf. Sonst erhält das Chatmodell die ausgewählten Zeilen sowie Projekt- und globale Notizen in einem Aufruf ohne Werkzeuge. Übernommener Verlauf, zurückgezogene Nachrichten und Agentenantworten bleiben außen vor. Ein Vorschlag wird nur mit **Annehmen** gespeichert.
- **Sicherung:** Nichts verlässt deinen Rechner. Archive landen in `~/.dsh/backups`, dem Ordner `backups` des dsh-Homes (Dateien nur für den Besitzer; ein Archiv enthält diesen Ordner nicht). Geheimnisse sind nicht im Archiv: Dateien mit Anmeldedaten (`.credentials.yaml`, `.env`), Schlüsseldateien (`.pem`, `.key`, `.p12`, `.pfx`) und die Werte der Einstellungen token, secret, password und API-Schlüssel in den yml-Dateien werden maskiert. Ihre echten Kopien bleiben in `composer-plus-vault/<archive>/` im selben Ordner (nur für den Besitzer), nur auf diesem Computer. **Für einen anderen Computer** kopiert keinen vault: Gib diese Geheimnisse dort neu ein. Deine Chatprotokolle, Einstellungen und der Rest des dsh-Home liegen unverändert im Archiv: Halte den Ordner privat, so wie `$DSH_HOME` selbst. Die Sicherung liest Dateien mit `O_NOFOLLOW | O_NONBLOCK`. Ein Symlink wird als Link gespeichert (nie verfolgt), ein FIFO oder Gerät wird übersprungen. Schalter und Einstellungen der automatischen Sicherung liegen in `$DSH_HOME/storages/dsh-composer-plus/auto-backup.json`, der Schalter der Rettungskonsole in `rescue-console.json`. Solange dsh läuft, nennt `running/host-<pid>.json` jeden dsh-Prozess (die Rettungskonsole liest diese Dateien, um eine Wiederherstellung abzulehnen).
- **Rettungskonsole:** ein Menü im Terminal; sie öffnet keinen Netzwerkport. Eine Wiederherstellung schreibt nur in einen neuen Ordner neben dem dsh-Home (Dateien mit `O_EXCL | O_NOFOLLOW`, Symlinks zuletzt und nie verfolgt). Sie lehnt ein Archiv ab, das einen unsicheren Namen (`..`, einen absoluten Pfad), ein Gerät oder FIFO, mehr als einen obersten Ordner oder einen Eintrag unter einem Link enthält.

## Fehlerbehebung

- **Keine Benachrichtigungen unter macOS:** Systemeinstellungen → Mitteilungen → DeepSeek Harness → erlauben. Wähle Hinweise, damit die Benachrichtigungen auf dem Bildschirm bleiben.
- **▶, Griffe in der Warteschlange, Projektstatus, die Option für aktuelle Projekte, Alle Projekte einklappen, Pfad kopieren, das Suchfeld für Projekte, die Vorhersage der nächsten Nachricht, die Vervollständigung beim Tippen, Für diesen Chat zulassen oder der Rechtsklick fehlen nach einem dsh-Update:** Diese Elemente hängen sich an das aktuelle HTML von dsh, weil dsh noch keinen Platz für sie hat. Wenn dsh dieses Markup ändert, blenden sie sich selbst aus. Sonst geht nichts kaputt. Bitte eröffne ein [Issue](https://github.com/furkancak1r/dsh-composer-plus/issues).
- **„Update fehlgeschlagen“ oder „nicht über npm installiert“:** Eine Kopie, die aus einem lokalen Ordner verlinkt oder umbenannt wurde, kann sich nicht selbst aktualisieren. Installiere `dsh-composer-plus` über Einstellungen → Plugins neu. Sonst zeigt die Meldung die erste Zeile des pnpm-Fehlers; **Nach Updates suchen** versucht es erneut.
- **Mobile Verbindung meldet, dass das Gateway nicht läuft:** „no IPv4 address on en0“ heißt, dass dieser Mac keine WLAN- oder Ethernet-Adresse hat. „EADDRINUSE“ heißt, dass ein anderes dsh (oder eine andere App) Port 19390 oder 19391 nutzt. Nur ein dsh kann Mobile Verbindung gleichzeitig ausführen.
- **Mobile Verbindung, Nach Neustart fortsetzen oder Inhaltssuche meldet „Starte dsh neu“:** Das Plugin wurde aktualisiert, während dsh lief (oder du hast bei der Inhaltssuche den Schalter geändert). Der neue Zustand lädt nach einem Neustart.
- **Die Suche findet nur Titel:** Die Inhaltssuche ist aus, dsh wurde seit dem Einschalten oder seit der Installation des Plugins nicht neu gestartet, oder das Wort steht nur in einer Tool-Ausgabe (siehe [Grenzen](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/limits/de.md)).
- **Keine ↶-Schaltfläche an meinen Nachrichten:** Runde zurücknehmen ist aus, der Chat ist ein Subagent-Chat, oder dsh-rewind-plugin ist installiert (nutze dessen ↶-Schaltfläche). Starte dsh nach einem Update neu.
- **Chat und Dateien ist ausgegraut:** Das Projekt ist kein git-Repository, es gibt keinen Snapshot von vor dieser Nachricht (die Nachricht ist älter als das Plugin, oder einer der 50 neuesten Snapshots hat ihn ersetzt), oder keine Datei hat sich geändert.
- **Löschen meldet, dass ein anderes dsh diesen Chat geöffnet hat:** Ein zweites dsh mit demselben dsh-Home hält die Sperre des Chats. Schließe dieses Fenster oder dieses dsh und lösche dann erneut. Der Chat bleibt in der Zwischenzeit archiviert.
- **Mein iPhone verbindet sich nicht, seit ich „Tailscale only“ eingeschaltet habe:** Tailscale muss auf dem Mac und auf dem iPhone eingeschaltet sein. Das Panel Mobile Verbindung warnt, wenn es auf dem Mac aus ist. Das Zugriffsprotokoll zeigt jeden abgelehnten Versuch mit seinem Grund.
- **Ein Chat wurde nach einem Neustart nicht fortgesetzt:** Nach Neustart fortsetzen war aus, als dsh beendet wurde, du hast die Runde selbst gestoppt, die Runde war beendet (fertig oder fehlgeschlagen), der Chat war archiviert, oder mehr als 20 Chats liefen (die neuesten 20 werden fortgesetzt).
- **Die Warteschlange ist nach einem Neustart leer:** dsh selbst leert die Warteschlange beim Beenden. Nach Neustart fortsetzen stellt sie nur in einem Chat wieder her, den es fortsetzt; in anderen Chats sende die Nachrichten erneut. Eine Nachricht, die du kurz vor dem Beenden entfernt hast, kann zurückkommen: Entferne sie erneut.
- **GitHub-Issue öffnen meldet „gh could not open the issue“:** Die Meldung ist die erste Zeile von `gh` selbst. Führe `gh auth status` in einem Terminal aus und melde dich mit `gh auth login` an. Der Ordner des Chats muss ein GitHub-Remote haben (`git remote -v`). „not installed or not on the PATH of dsh“ bedeutet, dass dsh `gh` nicht gefunden hat: Installiere es oder starte dsh aus einem Terminal, in dem `gh` funktioniert.
- **Issue melden zeigt „gh could not open the issue“:** Die Meldung ist die erste Zeile von `gh` selbst. Führe `gh auth status` in einem Terminal aus und melde dich mit `gh auth login` an. Oder klicke auf **Stattdessen auf GitHub öffnen**: Die eigene Seite von GitHub für ein neues Issue öffnet sich mit dem ausgefüllten Entwurf, und du sendest es dort ab.
- **Kein Branch-Etikett an einer Chatzeile:** Die Seitenleiste ist nicht in „In einer Liste“ (in „Arbeitsbereich“ und „Arbeitsbereichsbaum“ zeigt keine Chatzeile ein Etikett), der Chat hatte seit der Installation dieser Version keine Runde, sein Ordner ist kein git-Repository, oder **Git-Branch in Chatzeilen** ist aus. Starte dsh nach einem Update neu (die Host-Hälfte zeichnet den Branch auf).
- **Zielprüfung meldet, dass der Test mit Code 127 oder „not found“ beendet wurde:** Ein dsh, das aus dem Finder oder dem Dock gestartet wurde, kann einen kürzeren PATH als dein Terminal haben und findet daher `npm`, `pnpm` oder `cargo` nicht. Starte dsh aus einem Terminal, oder lege unter **Zielprüfung** → **Bearbeiten** deinen eigenen Testbefehl mit dem vollständigen Pfad fest. **Jetzt ausführen** zeigt das Ergebnis sofort.
- **Das Ziel schließt sich nicht und der Agent arbeitet weiter:** **Zielprüfung** hat einen fehlschlagenden Test oder fehlende Arbeit gefunden. Die Zeile unter dem Ziel zeigt den Grund (fahre mit der Maus über das Ergebnis, um die Details zu sehen). Behebe die Ursache oder den Testbefehl, oder schließe das Ziel selbst mit `/goal` oder der Zielleiste ab (das wird nicht geprüft).
- **Die Installation schlägt direkt nach einem Release fehl:** Gib die Version mit an (`dsh-composer-plus@1.53.0`), siehe den Hinweis zur Installation oben.
- **Jetzt sichern meldet „Eine andere Sicherungsaktion läuft“:** Eine Aktion läuft in einem anderen dsh-Fenster oder in der Rettungskonsole (sie teilen sich eine Sperrdatei, `.composer-plus.lock`, im Sicherungsordner). Warte, bis sie fertig ist. Läuft keine Aktion, wird die Sperre eines beendeten Prozesses beim nächsten Klick übernommen.
- **Die Rettungskonsole meldet „dsh is running“:** Beende zuerst dsh. Ist dsh wirklich geschlossen, ist die in der Meldung genannte Datei von einem Absturz übrig: Entferne sie und versuche es erneut.
- **Nach einer Wiederherstellung startet dsh nicht oder ein Plugin fehlt:** Die Plugin-Pakete eines Profils müssen neu installiert werden. Die Rettungskonsole bietet das nach einer Wiederherstellung an; oder führe `pnpm install` in jedem Ordner unter `$DSH_HOME/profiles/` aus, den sie auflistet. Geheimnisse, die nicht im vault waren (anderer Computer), müssen neu eingegeben werden: Die Konsole listet sie auf.

- **Ziel fortsetzen** schaltet ein Ziel nur dann wieder scharf, wenn seine Runde endet, das Ziel noch aktiv ist und kein Lauf läuft; Runden ohne neue Ereignisse stoppen nach wenigen Versuchen. Standardmäßig an und vom Host in goal-continue.json gespeichert.

## Grenzen

Die bekannten Grenzen jeder Funktion stehen auf einer eigenen Seite: [Grenzen](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/limits/de.md).

## Häufige Fragen

### Warum bleibt der Worktree nach dem Merge erhalten?

**Zusammengeführte Worktrees aufräumen** — Standardmäßig aus. Entfernt einen sauberen Worktree und seinen lokalen Branch automatisch nur dann, wenn Composer Plus beide nach dem Einschalten erstellt hat, der Branch neue Commits erhielt und sein letzter Commit danach Teil der Historie des ausgecheckten main wurde. Eine lokale Sicherung bleibt erhalten. Bei einem Squash kann der letzte Commit in der Historie von main fehlen. Auch aktive Nutzung, lokale Dateien oder eine unklare Herkunft können das Aufräumen verhindern. Keine Änderungen an Remote-Branches oder Shell-Rechten und keine Modellaufrufe.

### Warum ist ein Auftrag nach dem Neustart blockiert?

Bei unklarer Wirkung einer Aktion verhindert dsh die Wiederholung. Zuerst Verlauf und Zielchat oder Aufgabe prüfen. Aufgaben erfordern aktives PDOS und genau ein Projekt mit passendem Stammverzeichnis. Das Einschalten erlaubt keine neuen Modellanfragen.

### Warum öffnet sich dsh beim Einschalten des Autostarts nicht sofort?

Die Änderung gilt ab der nächsten Anmeldung. Es startet keine zweite Instanz.

### Warum wurde eine Aktion übersprungen?

Ruhezeiten, Zeitfenster und Aktionslimit prüfen. Derselbe Arbeitsbereich, dieselbe Quelle, derselbe Schlüssel und dasselbe Ereignis zählen auch bei Fehlern nur einmal. Für Aufgaben muss PDOS aktiv sein und genau ein Projekt dasselbe Stammverzeichnis haben. Die Planung fordert erst nach erfolgreichem `/plan` in einem neuen Chat einen Vorschlag ohne Änderungen an.

**Warum fehlt ein älterer Eintrag in Damons Statusbereich?** Wählen Sie Alle Projekte, um ältere Einträge ohne Projekt zu sehen und globale Freigaben zu bearbeiten. Das Board und Damon übernehmen die Projektauswahl voneinander. Wird das gewählte Projekt entfernt, bleibt das Board leer und die Aufgabenerstellung gesperrt, bis Sie ein anderes Projekt oder ausdrücklich „Alle Projekte“ wählen. „Heute“ folgt dem Board. Unter „Alle Projekte“ sehen Sie auch Aufgaben ohne eindeutige Zuordnung.

### Warum blockiert PDOS einen erneuten Versuch?

Bei unklarer Zustellung zuerst den verknüpften Chat prüfen. Die Anfrage könnte angekommen sein. Ein neuer Versuch erfordert eine fehlgeschlagene Prüfung im letzten Lauf und einen inaktiven Agenten. Ab Autonomiestufe 3 prüft PDOS bereite Aufgaben sofort, überspringt blockierte und kann zwei parallel in unabhängigen Projektordnern automatisch starten. In gleichen oder verschachtelten Ordnern laufen sie nacheinander.

### Warum bleibt die Aufgabe in der Warteschlange?

Aktiviere am Computer „Automatische Warteschlangenprüfung“, filtere nach dem Projekt und lass das Eingabefeld leer. Wähle auf einer geeigneten dir zugewiesenen Karte „An den Assistenten abgeben“ und sende den Entwurf unverändert innerhalb der zweiminütigen Freigabe. Der Projektchat startet direkt, ohne weitere Damon-Runde oder erneute Startfreigabe. Eingetippte Befehle und Werkzeugrechte des Modells bleiben unverändert. Der Chat behält Lesebeschränkungen bei und fragt nach Zustimmung (ask). Prüfe bei abgelaufener Freigabe oder Fehlern vor einem neuen Versuch die Aufgabe. Tether sendet den Entwurf über den normalen Chat.

Solange aktiv, treten neue geeignete Einträge von Damon ohne Erinnerung von selbst in die Warteschlange ein; ein Stapel startet bis zu 8 exakte Aufgaben (chat_new mit branch:true für Projekte, subagent sonst) und überspringt nur Composer Plus’ eigene Rückfragekarte für den exakt von der Warteschlange freigegebenen Aufruf; Einträge, die nach Live-Deploy aussehen, bleiben außen vor und brauchen weiterhin ausdrückliche Genehmigung. Sende für ein Projekt `Queue: [workspaceId] title` mit der Arbeitsbereichs-ID und dem genauen Titel. Ohne Projekt gilt `Queue: title`. Bei gleichem Titel in zwei Projekten gib den Arbeitsbereich an. Mehrdeutige Treffer werden übersprungen. Pro geeigneter Aufgabe gibt es höchstens einen Startversuch. Die Freigaben von dsh gelten weiterhin. Ein Versuch bedeutet keinen Abschluss. Ein Stopp der Prüfung leert die Warteschlange, macht aber bereits begonnene Arbeit nicht rückgängig.

**Wie füge ich DeepSeek Harness einen Bereich für Änderungen / git-Diffs hinzu?** Installiere `dsh-composer-plus` und öffne dann rechte Seitenleiste → `+` → **Änderungen**.

**Kann dsh Funktionen für mein Projekt vorschlagen, mit Karten zum Wischen wie bei Tinder?** Ja: rechte Seitenleiste → `+` → **Funktionsideen** → **Funktionen vorschlagen**. Wische nach rechts, um einen neuen Chat zu starten, der die Funktion plant. Klicke auf **▶ Sofort umsetzen**, um einen Chat zu starten, der sie ohne Plan sofort umsetzt. Wische nach links, um sie zu überspringen.

**Kann die Seitenleisten-Suche von dsh einen Chat über ein Wort in seinen Nachrichten finden, nicht nur über den Titel?** Ja, mit **Inhaltssuche** (standardmäßig an): Starte dsh nach der Installation des Plugins einmal neu und nutze dann die Lupe neben **Arbeitsbereiche**. Passende Chats zeigen den Text um das Wort herum.

**Kann ich eine Runde rückgängig machen und meinen Prompt bearbeiten, wie in OpenCode oder Claude Code?** Ja, mit **Runde zurücknehmen**: Klicke an der Nachricht auf **↶**, wähle **Chat und Dateien**, bearbeite den Text, der ins Eingabefeld zurückkommt, und sende ihn.

**Kann ich einen Chat löschen, statt ihn zu archivieren?** Ja, mit **Chat löschen**: **…** → **Löschen…**. Der Verlauf kommt in den Papierkorb, also lässt sich ein Fehler rückgängig machen.

**Wie sehe ich, zu welchem Projekt ein Chat gehört?** Sieh auf die Zeile unter dem Eingabefeld: Mit **Projektname im Eingabefeld** (standardmäßig an) beginnt sie mit dem Projektnamen. Fahre mit der Maus darüber, um den Ordnerpfad zu sehen.

**Wie bekomme ich einen ↑/↓-Nachrichtenverlauf im Eingabefeld von dsh?** Installiere dieses Plugin. In einem leeren Eingabefeld gehst du mit `↑` / `↓` durch deine gesendeten Nachrichten. Ab dsh 0.2.3 ruft dsh frühere Nachrichten mit `↑` / `↓` selbst auf, daher ist **Eingabeverlauf** dort standardmäßig aus. Schalte ihn unter **Einstellungen → Composer Plus** nur ein, wenn Composer Plus diese Tasten übernehmen soll.

**Wie setze ich eine gestoppte oder fehlgeschlagene Runde in dsh fort, ohne „continue“ zu tippen?** Mit diesem Plugin wird die Senden-Schaltfläche nach einer gestoppten, fehlgeschlagenen oder abgebrochenen Runde zu **▶**. Ein Klick setzt die Runde fort.

**Setzt dsh laufende Chats fort, nachdem ich es beendet und wieder geöffnet habe?** Nicht von selbst: dsh markiert eine solche Runde als unterbrochen und wartet (ein Ziel wartet auch auf `/goal resume`). **Einstellungen → Composer Plus → Nach Neustart fortsetzen** ist standardmäßig an: Die Chats, die beim Beenden von dsh gearbeitet haben, machen dann beim nächsten Start von selbst weiter. Schalte es dort aus, um das zu stoppen.

**Welches Modell schreibt die Vorhersage?** Das Modell, das du unter **Einstellungen → Composer Plus → Vorhersage der nächsten Nachricht → Modell** wählst. Die Liste ist die eigene Modellliste von dsh. **dsh-Standard** folgt dem Standardmodell von dsh. Wenn dsh das gewählte Modell nicht mehr listet, nutzt die Vorhersage den Standard. **Beim Tippen vervollständigen** hat ein eigenes Menü **Modell**: **Wie Vorhersage der nächsten Nachricht** (der Standard) folgt dem Modell der Vorhersage. Eine andere Wahl gilt nur für Vervollständigungen. Wenn dsh dieses Modell nicht mehr listet, nutzen Vervollständigungen das Modell der Vorhersage.

**Kann dsh meinen Prompt vor dem Senden verbessern, wie die Schaltfläche Enhance prompt in Roo Code oder Augment?** Ja, mit **Prompt verbessern** (standardmäßig an): Tippe eine grobe Anfrage und klicke auf den Zauberstab neben dem Modellmenü. Die Funktion schreibt den Text mit diesem Chat und dem Projekt als Kontext neu, in deiner Sprache, und sendet ihn nicht. `Cmd/Ctrl+Z` oder **Verbesserung rückgängig machen** holt deinen Text zurück. Wähle ihr Modell unter **Einstellungen → Composer Plus → Prompt verbessern → Modell**.

**Kann der Agent aufhören, seine eigene Arbeit als fertig zu markieren, wie bei den Prüfschleifen im Loop Engineering?** Ja, mit **Zielprüfung** (standardmäßig an): Starte ein Ziel mit `/goal`. Wenn der Agent sagt, dass das Ziel abgeschlossen ist, laufen die Tests des Projekts, und ein unabhängiger Modellaufruf prüft das Ziel anhand des Chats; schlägt eins davon fehl, bleibt das Ziel offen und der Agent liest den Grund. Lege deinen eigenen Testbefehl, ein Zeitlimit oder ein Token-Limit mit **Bearbeiten** in der Zeile **Zielprüfung** unter dem Ziel fest.

**Kann sich der Agent meine Vorlieben über Chats hinweg merken, wie das Gedächtnis von DS Bot?** Standardmäßig an (der Assistent speichert hier seine Notizen). Schalte die Funktion unter **Einstellungen → Composer Plus** aus. Wenn du sie ausgeschaltet hast, bleibt sie aus. Am Ende eines Durchgangs werden keine Notizen automatisch gespeichert. Neue Chats lesen die gespeicherten Projektnotizen. Bitte den Agenten, sich etwas zu merken, dann speichert er es sofort. Um die Notizen zu sehen oder zu ändern, klicke in derselben Zeile auf **Gedächtnis öffnen** und schreibe, was sich ändern soll.

**Ich oder die KI haben das Gedächtnis falsch geändert. Kann ich die alten Notizen zurückholen?** Ja, mit **Versionsverlauf des Gedächtnisses** (standardmäßig an): Wähle in **Gedächtnis öffnen** das Projekt und dann **Verlauf**. Wähle die Version vor der Änderung, um zu sehen, was zurückkommt, dann **Wiederherstellen**.

**Kann ich das Projektgedächtnis mit meinem Team oder einem anderen Agent-Tool teilen?** Ja, mit **Gedächtnis nach AGENTS.md exportieren** (standardmäßig an): Wähle in **Gedächtnis öffnen** das Projekt und dann **Nach AGENTS.md exportieren**. Prüfe den Diff, dann **AGENTS.md schreiben**, und committe die Datei.

**Kann die KI vorschlagen, was aus einem langen Chat behalten werden soll?** **Automatische Gedächtnisvorschläge** Standardmäßig an. Schalte die Funktion unter Einstellungen → Composer Plus aus. Das Projektgedächtnis muss an sein. Prüfe die Vorschläge nach Abschluss eines Durchgangs im aktiven Chat. Nur angenommene Notizen werden mit einem Link zur Quelle gespeichert. Jeder Vorschlag nennt den Grund; **Annehmen** speichert ihn mit einem Link zum Chat und zur Nachricht, aus der er stammt, **Ablehnen** verwirft ihn.

**Kann ich alle meine Chats als Kanban-Tafel sehen und von dort neue starten?** Ja, mit **Aufgabentafel** (standardmäßig an): Öffne sie in der linken Seitenleiste. Jeder Chat ist eine Karte in **In Arbeit**, **In Prüfung** (er wartet auf dich) oder **Fertig**. **Neue Aufgabe** öffnet den neuen Chat von dsh im Projekt, und die Tafel kommt zurück, wenn deine erste Nachricht abgeht; klicke auf einer orangen Karte auf **Antworten**, um zu antworten, ohne den Chat zu öffnen. **Alle entfernen** in **Fertig** fragt zuerst und nimmt die fertigen Karten, die du gelesen hast, von der Tafel; **Rückgängig** und **Entfernt (N)** holen sie zurück, und die Chats bleiben in dsh.

**Kann ich einen persönlichen Assistenten-Chat haben, der mich erinnert und meine anderen Chats verwaltet?** Ja, mit **Assistent** (standardmäßig an): Klicke in der linken Seitenleiste auf Damon. Er legt Erinnerungen mit den geplanten Aufgaben von dsh an, sucht im Web, listet und liest deine Chats und sendet einem Chat eine Nachricht oder startet, stoppt oder archiviert einen Chat erst, nachdem du es genehmigt hast. Speichere dein Profil im Gedächtnis seines Projekts, Thema "profil".

**Kann der Assistent außerhalb meiner Chatliste bleiben und wie ein Bot arbeiten?** Ja. **Assistent getrennt von Chats** nimmt seinen Chat aus der Liste der Seitenleiste und zeigt seinen Zustand in der Zeile Damon (orange, während er auf dich wartet). **Nur Nachrichten im Assistenten** blendet seine Arbeitsschritte aus. **Assistent immer frei** lässt ihn jeden längeren Schritt an einen Subagenten im Hintergrund geben, daher antwortet er sofort. **Chat-Neuigkeiten im Assistenten** (standardmäßig an, verbraucht Tokens) lässt ihn dir Bescheid sagen, wenn ein anderer Chat fertig ist, fehlschlägt oder auf dich wartet. Schalte sie unter **Einstellungen → Composer Plus** aus. Standardmäßig (**Nur Automatisierungen**) meldet er nur die Runden, die eine geplante Aufgabe gestartet hat (auch in einem Chat, den du begonnen hast), nach jeder dieser Runden, so wie ein Subagent berichtet; wähle **Alle Chats** unter **Bescheid geben bei**, um von jedem Chat zu hören.

**Kann dsh meine Chats und Einstellungen sichern, so wie dsh-backup?** Ja: **Einstellungen → Composer Plus → Sicherung → Jetzt sichern**. Es schreibt dasselbe Archivformat in `~/.dsh/backups`. Verschiebe den ganzen Ordner `~/Desktop/dsh-backups` (mit seinem Ordner `vault/`, in dem dsh-backup die Geheimnisse ablegt) in `~/.dsh/backups`, solange dsh geschlossen ist, wie die [Grenzen der Sicherung](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/limits/de.md) es beschreiben: Dann erscheinen auch die Archive von dsh-backup und lassen sich wiederherstellen. Entferne danach dsh-backup: Es archiviert das ganze dsh-Home, daher würden seine Archive auch jedes Archiv von Composer Plus enthalten. Schalte **Automatische Sicherung** ein, um nach Zeitplan zu sichern.

**dsh startet nicht mehr. Wie stelle ich eine Sicherung wieder her?** Öffne den Sicherungsordner `~/.dsh/backups` (ein versteckter Ordner: Wähle im Finder Gehe zu → Gehe zu Ordner und gib `~/.dsh/backups` ein; gib unter Windows `%USERPROFILE%\.dsh\backups` in die Adressleiste des Datei-Explorers ein) und doppelklicke auf `Composer Plus Rescue.command` (Linux: `composer-plus-rescue.sh`, Windows: `Composer Plus Rescue.cmd`). Wähle `3) Restore a backup`, wähle eine Sicherung aus und tippe `RESTORE`. Das funktioniert ohne dsh.

**Wie ziehe ich dsh auf einen neuen Computer um?** Auf dem alten: **Sicherung** → **Für einen anderen Computer** neben einer Sicherung. Kopiere diesen Ordner auf den neuen Computer, installiere dort dsh, beende es, öffne `Composer Plus Rescue` im kopierten Ordner und stelle wieder her. Gib deine API-Schlüssel neu ein (sie bleiben auf dem alten Computer).

**Ein Chat öffnet sich nach einem Absturz nicht mehr. Kann ich ihn reparieren?** **Einstellungen → Composer Plus → Sitzungsprotokoll-Prüfung → Sitzungsprotokolle prüfen**. Ein beschädigter Chat kommt mit **Aus Sicherungen reparieren** aus der neuesten Sicherung zurück (die Nachrichten nach dieser Sicherung gehen verloren).

**Wie ordne ich eingereihte Nachrichten in dsh neu?** Ziehe den Griff ⠿ an einer eingereihten Nachricht, oder setze den Fokus darauf und drücke `↑` / `↓`.

**Wie korrigiere ich einen Tippfehler in einer eingereihten Nachricht?** Doppelklicke auf die Nachricht in der Warteschlange, ändere den Text und drücke `Enter` (`Esc` bricht ab). Sie behält ihren Platz in der Warteschlange. Dort kannst du auch ihre Bilder und Dateien entfernen oder neue hinzufügen.

**Wie entferne ich alle Ungelesen-Punkte eines Projekts auf einmal?** Seitenleiste → Schaltfläche **…** des Projekts → **Alle als gelesen markieren**.

**Kann ich auf eine einzelne Nachricht in einem langen Chat verlinken?** Ja: Fahre mit der Maus über die Nachricht und klicke auf **🔗**. Sende den Link in einem Chat: Ab dsh 0.2.1 öffnet ein Klick darauf den Chat an dieser Nachricht.

**Ich habe eine Runde aus Versehen zurückgenommen. Bekomme ich sie zurück?** Ja, mit **Wiederholen** über dem Eingabefeld, direkt nach dem Zurücknehmen: Es startet einen neuen Chat ab dem Moment direkt vor dem Zurücknehmen, mit denselben Nachrichten. Mit **Chat und Dateien** holt es auch die Dateien zurück.

**Welcher Chat hat diese Datei geändert?** Rechte Seitenleiste → **Änderungen** → **…** der Datei → **Chats, die diese Datei geändert haben**. Klicke auf eine Zeile, um diesen Chat bei der Anfrage zu öffnen, die die Änderung gemacht hat.

**Kann ich in einem langen Chat suchen?** Ja: Drücke im Chat `Cmd+F` auf einem Mac (`Ctrl+F` unter Windows und Linux). **Im Chat suchen** hebt jeden Treffer hervor und springt mit `Enter` und `Shift+Enter` zwischen ihnen.

**Wie sehe ich nur die Dateien, die ein Chat geändert hat?** Rechte Seitenleiste → **Änderungen** → **Dieser Chat**. Klicke auf **␣**, um Änderungen auszublenden, die nur Leerraum sind.

**Wie verhindere ich, dass der Agent `npm publish` oder `git push --force` ausführt?** **Einstellungen → Composer Plus → Blockierte Befehle**: Gib `npm publish` ein, wähle **blockieren** oder **zuerst fragen** und klicke dann auf **Hinzufügen**. Eine Regel mit **blockieren** lehnt den Befehl ab, und der Agent fragt dich; eine Regel mit **zuerst fragen** zeigt jedes Mal die Genehmigungskarte. „Geschützte Dateien“ deckt die Datei-Tools des Agenten ab, „Blockierte Befehle“ seine Shell-Befehle.

**Kann ich dem Agenten sagen, warum ich einen Tool-Aufruf abgelehnt habe?** Ja, mit **Mit Notiz ablehnen** (standardmäßig an): Klicke auf der Genehmigungskarte auf **Mit Notiz ablehnen…**, schreibe den Grund oder was stattdessen zu tun ist, und klicke auf **Ablehnen**. Der Agent liest die Ablehnung und deine Notiz in derselben Runde.

**Wie gebe ich dem Agenten ein Passwort oder einen Token, ohne es in den Chat zu schreiben?** Mit **Geheime Eingabe** (standardmäßig an): Bitte den Agenten, `request_secret` zu nutzen, oder warte, bis er fragt. Gib den Wert in der Karte in der Zeile des Tools ein und klicke auf **Speichern**. Der Agent bekommt nur den Pfad einer Datei mit dem Wert, und die Datei wird am Ende des Durchgangs gelöscht. Ein Subagent oder ein Chat, der an einer Aufgabe arbeitet, die Damon gestartet oder ihm gegeben hat, bekommt keine Karte: Der Agent meldet das nötige Geheimnis seinem übergeordneten Agenten, der dich fragt, oder Damon, der dich fragt.

**Wie zitiere ich eine ganze Nachricht oder einen Ausschnitt?** **In Antwort zitieren** Die Zitiertaste unter deiner Nachricht oder einer fertigen KI-Antwort fügt den ganzen Text am Cursor ein. Für einen Ausschnitt markiere Text und klicke auf Zitieren oder wähle per Rechtsklick Kopieren oder Zitieren.

**Warum scrollt das Mausrad, statt zu zoomen?** Scrolle über einer langen Liste, um weitere Karten zu sehen. Zum Zoomen scrolle über dem Hintergrund oder nutze + und −.

**Wie zeige ich dem Agenten genau die Zeilen einer Datei?** Öffne die Datei in der rechten Seitenleiste (**Dateien im Arbeitsbereich**), markiere die Zeilen und klicke auf **Zitieren** über der Markierung (**Aus Dateivorschau zitieren**, standardmäßig an). Das Eingabefeld bekommt den Pfad und die Zeilennummern (zum Beispiel `src/login.js:2-3`) und die Zeilen als Codeblock; schreibe deine Frage darunter.

**Kann ich etwas fragen, während der Agent arbeitet, ohne ihn anzuhalten?** Schreibe die Frage und klicke im Eingabefeld auf **Im Nebenchat fragen** (**Nebenchat**, standardmäßig an). Eine schreibgeschützte Kopie des Chats beantwortet sie, während der Chat weiterarbeitet. Im Nebenchat legt **Zurückholen** die Antwort in das Eingabefeld des Chats.

**Wie sage ich dem Agenten, was er in seinem Diff ändern soll?** Öffne im **Änderungsbereich** das Diff der Datei, klicke bei einer Zeile auf **+** und schreibe eine Notiz (**Diff-Notizen**, standardmäßig an). Klicke dann auf **In Eingabefeld senden**: Die Notizen kommen mit Datei, Zeilennummern und Zeilen ins Eingabefeld.

**Wie verhindere ich, dass die automatische Prüfung in einem Chat immer wieder nach demselben Tool fragt?** Klicke auf der Genehmigungskarte auf **Für diesen Chat zulassen**. Das gilt nur für genau dieses Tool in diesem Chat, standardmäßig für 1 Stunde. Widerrufe es über den Chip in der Kopfzeile. Ändere die Zeit unter **Einstellungen → Composer Plus → Für diesen Chat zulassen**.

**Ich habe mein iPhone verloren. Wie verhindere ich, dass es meinen Mac erreicht?** Klicke unten links in der Seitenleiste auf **Mobile Verbindung** und dann neben diesem iPhone auf **Remove**. Sein Schlüssel funktioniert sofort nicht mehr. Es kann nur mit einer neuen Kopplung zurückkommen, die du auf dem Mac bestätigst.

**Wie setze ich einen Chat meines anderen Macs auf diesem Mac fort?** Schalte auf dem anderen Mac **Einstellungen → Composer Plus → Remote-Computer** und **Anderen Computern erlauben, diesen Mac zu öffnen** ein, klicke auf **Kopplungslink erstellen** und kopiere den Link (schicke ihn dir selbst, zum Beispiel mit AirDrop oder Notizen). Schalte auf diesem Mac ebenfalls **Remote-Computer** ein, wähle in der Auswahl der linken Seitenleiste (unter dem Markennamen, über **Neue Sitzung**) **Computer hinzufügen…**, füge den Link ein, gib unter **Name** einen Namen ein und klicke auf **Verbinden**. Klicke dann auf dem anderen Mac auf **Genehmigen**. Danach klickst du in der Auswahl auf den Namen dieses Computers: Er füllt dieses Fenster. Klicke an derselben Stelle auf **Dieser Mac**, um zurückzukommen. Die Chats dieses Macs laufen in der Zwischenzeit weiter.

**Kann ich Tether mit Face ID sperren?** Ja: Schalte in Tether „Settings → Privacy → Lock with Face ID“ ein. Tether fragt dann beim Öffnen und bei der Rückkehr zur App nach Face ID (oder dem Code).

**Wie zeige ich in der Seitenleiste von dsh nur die Projekte, die ich heute genutzt habe?** Seitenleiste → Ansichtsoptionen (Schieberegler-Symbol) → **In den letzten 2 Stunden aktiv**. Wähle die Option erneut, um alle Projekte zu zeigen.

**Wie kopiere ich in dsh den Ordnerpfad eines Projekts?** Rechtsklick auf das Projekt in der Seitenleiste → **Pfad kopieren**.

**Wie halte ich ein Projekt oben in der dsh-Seitenleiste?** Rechtsklick auf das Projekt in der Seitenleiste → **Projekt anheften**. Jedes angeheftete Projekt steht über jedem nicht angehefteten Projekt und jeder Gruppe (im **Arbeitsbereichsbaum** bleibt ein angeheftetes Projekt innerhalb einer Gruppe auch dort zuerst, und seine Kopie oben trägt den Gruppennamen). **Projekt loslösen** stellt das Projekt wieder an seinen Platz zurück. In dsh 0.2.0 und 0.2.1 öffnen Sie das Menü von Composer Plus per Rechtsklick oder mit Shift+F10. Ab 0.2.2 verwenden Sie das Projektmenü von dsh (auch über … erreichbar). Ist **Statusfeld des Assistenten** aktiviert, hat die Kopie oben ebenfalls eine Schaltfläche für die Projektchats.

**Wie klappe ich alle Projekte in der Seitenleiste von dsh auf einmal ein?** Klicke auf die Einklapp-Schaltfläche neben den Ansichtsoptionen (Schieberegler-Symbol). Sie erscheint, solange mindestens ein Projekt geöffnet ist.

**Wie bekomme ich Benachrichtigungen unter macOS / Windows, wenn eine dsh-Aufgabe fertig ist oder eine Genehmigung braucht?** Lass **Hintergrundbenachrichtigungen** an (Standard) und erlaube Benachrichtigungen für DeepSeek Harness in den Einstellungen des Betriebssystems.

**Kann dsh den Chat, der mir eine Frage stellt, von selbst öffnen?** Ja, mit **Wartenden Chat bei Inaktivität öffnen** (standardmäßig an): Wartet ein Chat auf eine Antwort, eine Genehmigung oder eine Planprüfung und du benutzt dsh 30 Sekunden lang nicht, öffnet dsh ihn. Ein Chat, der eine Runde beendet hat, die du noch nicht gelesen hast (der grüne Punkt), öffnet sich genauso, nach den orangefarbenen. Solange du tippst, scrollst oder die Maus bewegst, wartet es.

**Kann ich direkt zum nächsten Chat springen, der auf mich wartet?** Ja, mit **Nächster wartender Chat** (standardmäßig an): Drücken Sie `Cmd+Shift+E` (`Strg+Shift+E` unter Windows und Linux) oder klicken Sie auf die Schaltfläche mit der Zahl in der Kopfzeile der Seitenleiste. Chats, die eine Frage stellen oder auf eine Genehmigung warten, kommen zuerst, danach Chats, die eine Runde beendet haben, die Sie noch nicht gelesen haben.

**Kann ich die Optionen eines Agenten mit einem Klick beantworten?** Ja, mit **Options-Schaltflächen** (standardmäßig an): Wenn eine Antwort mit einer Liste „Optionen“ endet, klicken Sie auf eine Schaltfläche darunter. Sie sendet „Option N: …“ als Ihre Nachricht. Drücken Sie auf einer Fragekarte des Agenten 1–9.

**Kann ich den Genehmigungssatz des Agenten senden, ohne ihn zu tippen?** Ja, mit **Genehmigen-Schaltfläche** (standardmäßig an): Braucht der Agent eine geschriebene Genehmigung, schreibt er den Satz in einen `onay`-Block. Klicke unter der Antwort auf **Genehmigen**: Der genaue Satz geht als deine Nachricht, sodass die Automatische Prüfung ihn als deinen sieht.

**Wie stelle ich die Oberfläche von DeepSeek Harness auf Türkisch, Spanisch, Japanisch … um?** Einstellungen → Composer Plus → **App-Sprache**.

**Wie nutze ich dsh von meinem iPhone aus?** Baue die Tether-App aus `tether/ios` (Xcode). Schalte **Einstellungen → Composer Plus → Mobile Verbindung (iPhone)** ein und klicke unten links auf **Mobile Verbindung**. Scanne den QR-Code (mit der iPhone-Kamera oder mit **Scan code** in Tether), tippe auf **Connect** und klicke auf **Approve**. Unterwegs nutzt du Tailscale auf beiden Geräten.

**Wie öffnet sich Neue Sitzung immer im selben Projekt?** Einstellungen → Composer Plus → **Standard-Arbeitsbereich für Neue Sitzung** → **Neue Sitzung öffnen in** → wähle das Projekt. Das `+` neben einem anderen Projekt öffnet weiterhin dieses Projekt.

**Wie arbeite ich gleichzeitig an mehreren Funktionen eines Projekts, jede auf ihrem eigenen Branch?** Mit **Ein Branch pro Chat**: Im Bildschirm „Neuer Chat“ zeigt die Branch-Schaltfläche standardmäßig **Neuer Branch**: Sende die erste Nachricht. Jeder Chat bekommt einen eigenen Branch und einen eigenen Worktree-Ordner, mit deiner `.env` und deinem `node_modules`, wenn `.worktreeinclude` sie auflistet. Die Kopfzeile des Chats zeigt, auf welchem Branch du bist.

**Kann die Seitenleiste jeden Branch eines Projekts zeigen und meinen Chat verschieben, wenn der Agent einen Branch erstellt?** Ja, mit **Branches im Arbeitsbereichsbaum** (standardmäßig aus): Schalte es in Einstellungen → Composer Plus ein und wähle in dsh **Ansichtsoptionen** → **Arbeitsbereichsbaum**. Jeder Branch mit einem Worktree in `<project>/.worktrees/` erscheint in seinem Projekt. Wenn du den Agenten im Projektordner bittest, einen Branch zu erstellen und dort zu arbeiten, und der Ordner keine nicht committeten Änderungen hat, zieht der Chat von selbst in den Branch um. Lösche den Ordner des Branches, dann verschwindet er aus der Liste; seine Chats kommen nach **Ohne Gruppe**.

**Kann ich ein Foto von meinem iPhone senden?** Ja. Tippe in einem Tether-Chat auf **+** neben dem Nachrichtenfeld → Camera, Photos (bis zu 4) oder Paste image. Die Fotos kommen als Anhänge deiner Nachricht in den Chat auf dem Mac, daher sieht das Modell sie.

**Kann dsh den nächsten Befehl ausführen, ohne das Modell erneut zu fragen?** Ja, mit **Geplante Schritte** (standardmäßig an): Schalte die Funktion unter Einstellungen → Composer Plus aus. Das Modell kann dann seine nächsten Befehle mit einer Bedingung planen, etwa „führe die Tests aus, wenn der Build gelingt“, und Composer Plus führt einen Schritt ohne neuen Modellaufruf aus, wenn das Ergebnis die Bedingung erfüllt. Freigaben und Sandbox bleiben, wie sie sind.

**Kann der Agent mitten in der Aufgabe ein stärkeres Modell fragen?** Ja, mit **Berater-Modell** (standardmäßig aus): Schalte es unter Einstellungen → Composer Plus ein und wähle sein **Modell**. Der Agent kann dann an einem schwierigen Entscheidungspunkt das Tool `advisor` aufrufen; das gewählte Modell liest den Chat und antwortet in derselben Runde. Jeder Chat hat nur wenige Nutzungen (standardmäßig 3).

**Woher kommt der türkische Skill, und kann ich ihn entfernen?** Aus [yucezerey/turkish-anti-ai-skill](https://github.com/yucezerey/turkish-anti-ai-skill) auf GitHub (MIT). Composer Plus installiert ihn nur, solange **App-Sprache** Türkçe ist, behält nur seine Markdown-Dateien und führt keines seiner Skripte aus. Zum Entfernen schalte **Türkisches Skill-Paket** in Einstellungen → Composer Plus aus: Der Skill und die geladene Kopie sind sofort weg.

**Wie melde ich in Composer Plus einen Fehler oder wünsche mir eine Funktion?** Einstellungen → Composer Plus → **Issue melden…** (oder das Menü **…** eines Chats → **Issue zu Composer Plus melden…**). Wähle einen Typ, beschreibe es in deiner eigenen Sprache und klicke auf **Entwurf schreiben**. Prüfe den englischen Entwurf und klicke dann auf **Issue öffnen**.

**Wie kann der Agent eine unordentliche Codebasis aufräumen?** Tippe `/untangle-codebase` in einen Chat (**Codebasis entwirren**, standardmäßig an), auf Wunsch mit einem Bereich, zum Beispiel `/untangle-codebase src/api`. Der Agent listet zuerst Kopien, versteckte Kopplungen, unnötige Wrapper, toten Code und Sonderfälle auf, behebt sie dann als Ziel und prüft mit Subagenten erneut. Starte ihn in einem Chat von **Ein Branch pro Chat**, damit die Arbeit in einem eigenen Branch bleibt.

**Funktioniert es mit der Desktop-App?** Ja: Einstellungen → Plugins → **Plugin hinzufügen** → `dsh-composer-plus`. Getestet mit dsh 0.2.2-rc.5, 0.2.3-alpha.2 und 0.2.3-alpha.3 (Web). Die Desktop-App wurde mit dieser Version nicht getestet.

## Entwicklung

Die Screenshots entstehen neu in einem Wegwerf-dsh mit einem Fake-Modell und erfundenen Demo-Projekten (`acme-web`, `weather-cli`, `docs-site`). Sie enthalten also keine echten Daten. Vorschaubilder der Funktionen kommen nach `assets/features/` (werden mit ausgeliefert und in den Einstellungen gezeigt). Bilder nur für die README kommen nach `docs/images/` (nicht im npm-Paket):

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

**Regel für neue Funktionen:** Jede Funktionszeile unter Einstellungen → Composer Plus zeigt einen Screenshot. Füge die ID der Funktion zu `SHOT_OF` in `client.js` und zu `SHOTS` in `index.js` hinzu, und liefere `assets/features/<id>.webp` mit aus (aufgenommen im Wegwerf-Demo-dsh, englische Oberfläche, etwa 60 kB oder weniger). Trage die Funktion mit demselben Bild in `docs/features.json` ein und führe `npm run build:readme` aus: Es schreibt die Funktionsseiten `docs/features/<id>.md`, die Funktionsliste von `README.md` und jeder übersetzten `README.<id>.md` sowie die Liste in `llms.txt`. `test/shots.test.mjs` schlägt fehl, wenn eine Funktion keinen Screenshot hat, und `test/browser-settings-shots.mjs` prüft die echte Einstellungsseite. Die vollständige Checkliste für jede Änderung steht in [AGENTS.md](AGENTS.md).

Die Tests führen das echte `client.js` gegen ein Fake-React/DOM aus und das echte `index.js` (Host-Hälfte) gegen ein temporäres git-Repository. Die Tests des Tether-Gateways (`test/tether-gateway.test.mjs`) nutzen einen Mock-dsh-Host und ein echtes TLS-Gateway. Die iPhone-App liegt in `tether/ios` (siehe [tether/README.md](tether/README.md) und [tether/AGENTS.md](tether/AGENTS.md)). [docs/ROUTES.md](docs/ROUTES.md) listet jede Host-Route, ihre Anfrage und ob Tether sie aufrufen kann. `PLAYWRIGHT=… node test/browser-history.mjs <dsh lib/bin.js>` prüft den Eingabeverlauf in einem echten Browser gegen ein Wegwerf-`dsh web` mit eigenem `DSH_HOME`; mit der URL eines laufenden `dsh web` (`'<dsh web URL with ?token=…>'`) prüft es nur den Schritt mit eingeschalteter Funktion.

Sprachpakete sind reine Daten-JSON-Dateien in `locales/<id>.json`. `npm run build:locales` bettet sie in den einzigen Client-Einstiegspunkt ein (kein Übersetzungsdienst, kein Download zur Laufzeit). `npm test` prüft jedes Paket auf vollständige Schlüsselabdeckung, identische Platzhalter und Zeilenumbrüche sowie auf das Verhalten von Systemsprache und manueller Auswahl. Für isolierte Prüfungen in der echten App mit einem lokal installierten Playwright:

```sh
PLAYWRIGHT=/path/to/playwright node test/browser-language.mjs /path/to/dsh/lib/bin.js
```

## License

MIT

`assets/skills/untangle-codebase/SKILL.md` ist der Skill `untangle-codebase` aus [caldoai/skills](https://github.com/caldoai/skills), © 2026 Maze, unter der MIT-Lizenz ([seine Lizenz](assets/skills/untangle-codebase/LICENSE)).

Der Schutz hält eine begrenzte Anzahl von Hashes für Ergebnisse und Zeilenpositionen. Hinweise auf Überschneidungen blockieren keine Aufgabe; nur identische Aufrufe mit unveränderten Ergebnissen können abgelehnt werden. Unbekannte Befehlsformen werden exakt verglichen. Er beweist keinen Aufgabenabschluss und erkennt nicht jede semantische Schleife.
