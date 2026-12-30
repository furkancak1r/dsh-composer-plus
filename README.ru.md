# dsh-composer-plus — Composer Plus для DeepSeek Harness

<div align="center">

[![npm](https://img.shields.io/npm/v/dsh-composer-plus)](https://www.npmjs.com/package/dsh-composer-plus)
[![test](https://github.com/furkancak1r/dsh-composer-plus/actions/workflows/test.yml/badge.svg)](https://github.com/furkancak1r/dsh-composer-plus/actions/workflows/test.yml)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

[English](README.md) · [中文](README.zh.md) · [Türkçe](README.tr.md) · [Español](README.es.md) · [Português (Brasil)](README.pt-BR.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · **Русский** · [日本語](README.ja.md) · [한국어](README.ko.md) · [Bahasa Indonesia](README.id.md) · [Tiếng Việt](README.vi.md) · [हिन्दी](README.hi.md)

Это перевод. Эталонная версия — английский [README.md](README.md).

Удобные функции в стиле Codex для настольного и веб-интерфейса [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (dsh): панель изменений, идеи функций в виде карточек, которые можно смахивать, поиск по тексту сообщений на боковой панели, откат хода с восстановлением файлов, удаление чата в Корзину, название проекта под полем ввода, статус проекта на боковой панели, история ввода, быстрое переключение режима плана, продолжение в один клик, продолжение работающих чатов после перезапуска, перетаскивание в очереди, ссылки на сеансы, экспорт чата в Markdown, разрешения автопроверки для отдельного чата, фоновые уведомления, чат ассистента Damon, доска задач для чатов, память проекта, доступ с iPhone через приложение Tether и автоматические обновления.

**Коротко:** это один плагин для DeepSeek Harness (npm `dsh-composer-plus`, в разделе Настройки → Плагины он называется **Composer Plus**). Он добавляет панель изменений git, карточки идей функций в стиле Tinder, поиск на боковой панели, который находит и слова в сообщениях, откат хода ↶ (только чат или чат и файлы), удаление чата, название проекта под полем ввода, историю ввода по ↑/↓, переключатель `/plan` по Shift+Tab, кнопку ▶ «Продолжить» в один клик, продолжение после перезапуска, изменение порядка очереди перетаскиванием, копирование ссылки на сеанс, экспорт в Markdown, «Разрешить для этого чата» для автопроверки, фоновые уведомления, чат ассистента Damon, доску задач для чатов, память проекта, доступ с iPhone (мобильное подключение, приложение Tether), 11 дополнительных языков интерфейса и автоматические обновления.

<p align="center"><img src="docs/images/hero.webp" width="820" alt="DeepSeek Harness с Composer Plus: у работающего проекта на боковой панели крутится индикатор, а панель изменений показывает git diff"></p>
<p align="center"><img src="docs/images/damon.webp" width="820" alt="Чат Damon с панелью статуса (демонстрационные данные)"></p>

</div>

<!-- BEGIN GENERATED CONTENTS: the links follow the headings of this file; run npm run build:readme -->

## Содержание

- [Установка](#установка)
- [Функции](#функции)
- [Настройки](#настройки)
- [Сочетания клавиш](#сочетания-клавиш)
- [Совместимость](#совместимость)
- [Конфиденциальность и безопасность](#конфиденциальность-и-безопасность)
- [Устранение неполадок](#устранение-неполадок)
- [Ограничения](#ограничения)
- [Частые вопросы](#частые-вопросы)
- [Разработка](#разработка)
- [License](#license)

<!-- END GENERATED CONTENTS -->

Неофициальный плагин сообщества. Проверка обновлений делает сетевые запросы (выпуски GitHub и реестр npm). Чтобы при запуске их не было, выключите **Автоматические обновления**. **Пакет навыка для турецкого** (включён по умолчанию) загружает turkish-anti-ai-skill с GitHub и раз в день проверяет новую версию, только пока **Язык приложения** — Türkçe; выключите его в **Настройки → Composer Plus**, чтобы остановить эти запросы. **Идеи функций** обращается к модели вашего чата, только когда вы нажимаете **Предложить функции**. **Предсказание следующего сообщения** (по умолчанию включено) обращается к модели, выбранной в настройках (по умолчанию это модель dsh, если вы не выберете другую), один раз после каждого завершённого хода, без нажатия. Чтобы остановить эти запросы, выключите его в **Настройки → Composer Plus**. **Дополнение при вводе** (по умолчанию выключено) после включения обращается к выбранной для него модели (по умолчанию это модель предсказания) при каждой паузе в наборе. **Улучшить промпт** обращается к модели, только когда вы нажимаете волшебную палочку. **Доска задач** обращается к модели нового чата один раз для тегов каждой задачи, которую вы начинаете на доске. В режиме **Сводка ИИ** (по умолчанию **Быстро (без ИИ)**) она также обращается к модели работающего чата за короткой заметкой о ходе работы, пока вы смотрите ход этой задачи на доске или в Tether. **Проверка цели** (по умолчанию включена) обращается к модели один раз каждый раз, когда агент в автоматическом раунде отмечает `/goal` как выполненную. Эти функции по умолчанию включены и обращаются к модели без нажатия: **Новости чатов от ассистента** (один ход чата ассистента на каждую группу новостей), **Автоматические предложения для памяти** (не более одного запроса после завершённого хода), **Автопроверка очереди** (запускает до 8 задач из очереди Damon за раз), **Продолжение цели** (dsh начинает следующий раунд активной `/goal`) и **Продолжать после перезапуска** (чаты, прерванные закрытием dsh). **Продолжать после сбоя AIProxy** (по умолчанию включено) тоже продолжает чаты, прерванные сбоем AIProxy, не более двух раз в час в каждом чате. Если язык приложения не английский, **Панель статуса ассистента** (по умолчанию включена) обращается к модели dsh по умолчанию, чтобы перевести новые строки результатов задач субагентов. **Запланированные шаги** (по умолчанию включены) добавляют к запросам чата около 500 токенов. Каждую из этих функций можно выключить в **Настройки → Composer Plus**. **Мобильное подключение** (по умолчанию выключено) принимает подключения iPhone из вашей локальной сети или tailnet только после того, как вы его включите.

## Установка

**Настольное приложение:** Настройки → Плагины → **Добавить плагин** → введите `dsh-composer-plus` → **Включить сейчас**.
Вместо имени npm-пакета можно вставить `https://github.com/furkancak1r/dsh-composer-plus`.

**Профиль Web / CLI:**

```sh
dsh plugin --profile web add dsh-composer-plus
```

Затем перезапустите dsh. (CLI не может устанавливать плагины в профиль настольного приложения: им управляет само приложение.)

> pnpm в dsh пропускает версии, которые вышли меньше 24 часов назад. Сразу после выпуска укажите версию: `dsh-composer-plus@1.58.0`.

## Функции

<!-- BEGIN GENERATED FEATURES: edit docs/features.json, then run npm run build:readme -->

- <a id="feature-changespanel"></a>[Панель изменений](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-changespanel)
- <a id="feature-featureideas"></a>[Идеи функций](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-featureideas)
- <a id="feature-contentsearch"></a>[Поиск по содержимому](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-contentsearch)
- <a id="feature-turnrollback"></a>[Откат хода](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-turnrollback)
- <a id="feature-deletechat"></a>[Удалить чат](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-deletechat)
- <a id="feature-projectname"></a>[Название проекта в поле ввода](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-projectname)
- <a id="feature-inputhistory"></a>[История ввода](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-inputhistory)
- <a id="feature-plantoggle"></a>[Режим плана по Shift+Tab](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-plantoggle)
- <a id="feature-keepfocus"></a>[Сохранять фокус в поле ввода](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-keepfocus)
- <a id="feature-longpaste"></a>[Длинная вставка как файл](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-longpaste)
- <a id="feature-questionfit"></a>[Подгонять карточку вопроса под окно](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-questionfit)
- <a id="feature-headerfit"></a>[Подогнать заголовок чата под окно](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-headerfit)
- <a id="feature-windowsize"></a>[Запоминать размер окна](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-windowsize)
- <a id="feature-codextheme"></a>[Тёмная тема Codex](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-codextheme)
- <a id="feature-lightspinners"></a>[Лёгкие значки работы](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-lightspinners)
- <a id="feature-uimotion"></a>[Анимации интерфейса](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-uimotion)
- <a id="feature-subagentrunning"></a>[Работающие субагенты в заголовке чата](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-subagentrunning)
- <a id="feature-continuebutton"></a>[Продолжение в один клик](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-continuebutton)
- <a id="feature-resumeafterrestart"></a>[Продолжать после перезапуска](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-resumeafterrestart)
- <a id="feature-outageresume"></a>[Продолжать после сбоя AIProxy](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-outageresume)
- <a id="feature-queuereorder"></a>[Перетаскивание в очереди](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-queuereorder)
- <a id="feature-queueedit"></a>[Правка сообщения в очереди на месте](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-queueedit)
- <a id="feature-stopsendfirst"></a>[Приоритет сообщения после остановки](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-stopsendfirst)
- <a id="feature-copydeeplink"></a>[Копировать ссылку на сеанс](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-copydeeplink)
- <a id="feature-copymessagelink"></a>[Копировать ссылку на сообщение](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-copymessagelink)
- <a id="feature-exportmarkdown"></a>[Экспорт чата в Markdown](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-exportmarkdown)
- <a id="feature-copyprojectpath"></a>[Копировать путь проекта](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-copyprojectpath)
- <a id="feature-projectpin"></a>[Закрепление проектов](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-projectpin)
- <a id="feature-projectpicker"></a>[Поиск проекта в новом чате](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-projectpicker)
- <a id="feature-defaultworkspace"></a>[Рабочая область по умолчанию для нового сеанса](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-defaultworkspace)
- <a id="feature-findinchat"></a>[Поиск в чате](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-findinchat)
- <a id="feature-worktreechats"></a>[Ветка для каждого чата](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-worktreechats)
- <a id="feature-mergedworktreecleanup"></a>[Очищать рабочие деревья после слияния](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-mergedworktreecleanup)
- <a id="feature-branchtree"></a>[Ветки в дереве рабочих областей](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-branchtree)
- <a id="feature-nextprediction"></a>[Предсказание следующего сообщения](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-nextprediction)
- <a id="feature-typingcompletion"></a>[Дополнение при вводе](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-typingcompletion)
- <a id="feature-promptimprove"></a>[Улучшить промпт](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-promptimprove)
- <a id="feature-goalcheck"></a>[Проверка цели](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-goalcheck)
- <a id="feature-goalcontinue"></a>[Продолжение цели](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-goalcontinue)
- <a id="feature-handoffchat"></a>[Продолжить в новом чате](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-handoffchat)
- <a id="feature-contextbreakdown"></a>[Состав контекста](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-contextbreakdown)
- <a id="feature-plannedsteps"></a>[Запланированные шаги](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-plannedsteps)
- <a id="feature-advisor"></a>[Модель-советник](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-advisor)
- <a id="feature-turkishskill"></a>[Пакет навыка для турецкого](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-turkishskill)
- <a id="feature-untanglecodebase"></a>[Распутать кодовую базу](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-untanglecodebase)
- <a id="feature-protectedfiles"></a>[Защищённые файлы](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-protectedfiles)
- <a id="feature-blockedcommands"></a>[Заблокированные команды](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-blockedcommands)
- <a id="feature-taskboard"></a>[Доска задач](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-taskboard)
- <a id="feature-pdos"></a>[Сегодня и задачи](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-pdos)
- <a id="feature-watchers"></a>[Наблюдатели](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-watchers)
- <a id="feature-durablejobs"></a>[Сохраняемые задания](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-durablejobs)
- <a id="feature-loginrunner"></a>[Запускать dsh при входе](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-loginrunner)
- <a id="feature-virtualmemory"></a>[Виртуальная память Damon](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-virtualmemory)
- <a id="feature-assistant"></a>[Ассистент](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-assistant)
- <a id="feature-assistantapart"></a>[Ассистент отдельно от чатов](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-assistantapart)
- <a id="feature-assistantchatview"></a>[Только сообщения в чате ассистента](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-assistantchatview)
- <a id="feature-assistantcallouts"></a>[Блоки ассистента](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-assistantcallouts)
- <a id="feature-assistantfree"></a>[Ассистент всегда свободен](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-assistantfree)
- <a id="feature-assistantnotify"></a>[Новости чатов от ассистента](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-assistantnotify)
- <a id="feature-assistanttodos"></a>[Панель статуса ассистента](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-assistanttodos)
- <a id="feature-assistantautoqueue"></a>[Автопроверка очереди](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-assistantautoqueue)
- <a id="feature-assistantreplycards"></a>[Карточки ответов ассистента](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-assistantreplycards)
- <a id="feature-projectmemory"></a>[Память проекта](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-projectmemory)
- <a id="feature-memoryhistory"></a>[История версий памяти](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-memoryhistory)
- <a id="feature-memoryexport"></a>[Экспорт памяти в AGENTS.md](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-memoryexport)
- <a id="feature-memorysource"></a>[Ссылка на источник заметки памяти](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-memorysource)
- <a id="feature-memorycopy"></a>[Копировать память в другой проект](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-memorycopy)
- <a id="feature-memorystale"></a>[Поиск устаревших заметок памяти](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-memorystale)
- <a id="feature-memoryperchat"></a>[Не использовать память в этом чате](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-memoryperchat)
- <a id="feature-memorysuggest"></a>[Автоматические предложения для памяти](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-memorysuggest)
- <a id="feature-allowforchat"></a>[Разрешить для этого чата](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-allowforchat)
- <a id="feature-rejectnote"></a>[Отклонить с примечанием](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-rejectnote)
- <a id="feature-secretinput"></a>[Ввод секрета](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-secretinput)
- <a id="feature-quotereply"></a>[Цитата в ответе](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-quotereply)
- <a id="feature-previewquote"></a>[Цитата из предпросмотра файла](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-previewquote)
- <a id="feature-sidechat"></a>[Побочный чат](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-sidechat)
- <a id="feature-diffcomments"></a>[Заметки к diff](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-diffcomments)
- <a id="feature-projectstatus"></a>[Статус проекта](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-projectstatus)
- <a id="feature-sessionbranch"></a>[Ветка Git в строках чатов](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-sessionbranch)
- <a id="feature-markprojectread"></a>[Отметить все как прочитанные](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-markprojectread)
- <a id="feature-activeprojectsfirst"></a>[Активные проекты сверху](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-activeprojectsfirst)
- <a id="feature-recentprojects"></a>[Фильтр недавних проектов](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-recentprojects)
- <a id="feature-collapseprojects"></a>[Свернуть все проекты](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-collapseprojects)
- <a id="feature-statusorder"></a>[Сортировка по состоянию](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-statusorder)
- <a id="feature-notifications"></a>[Фоновые уведомления](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-notifications)
- <a id="feature-idleswitch"></a>[Открывать ожидающий чат при бездействии](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-idleswitch)
- <a id="feature-nextwaiting"></a>[Следующий ожидающий чат](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-nextwaiting)
- <a id="feature-optionpicks"></a>[Кнопки вариантов](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-optionpicks)
- <a id="feature-approvebutton"></a>[Кнопка «Одобрить»](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-approvebutton)
- <a id="feature-language"></a>[Язык приложения](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-language)
- <a id="feature-mobileconnect"></a>[Мобильное подключение (iPhone)](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-mobileconnect)
- <a id="feature-remotecomputers"></a>[Удалённые компьютеры](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-remotecomputers)
- <a id="feature-autoupdate"></a>[Автоматические обновления](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-autoupdate)
- <a id="feature-featurefilter"></a>[Фильтр «вкл./выкл.»](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-featurefilter)
- <a id="feature-categoryfilter"></a>[Фильтр по категориям](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-categoryfilter)
- <a id="feature-issuereport"></a>[Сообщить о проблеме](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-issuereport)
- <a id="feature-backup"></a>[Резервное копирование](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-backup)
- <a id="feature-autobackup"></a>[Автоматическое резервное копирование](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-autobackup)
- <a id="feature-sessiondoctor"></a>[Проверка журналов сеансов](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-sessiondoctor)
- <a id="feature-rescueconsole"></a>[Аварийная консоль](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-rescueconsole)
- <a id="feature-agentprofiles"></a>[Профили агента](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-agentprofiles)
- <a id="feature-auditlog"></a>[Журнал аудита действий](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-auditlog)
- <a id="feature-diagnostics"></a>[Диагностика](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-diagnostics)
- <a id="feature-turnduration"></a>[Длительность ответа](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-turnduration)
- <a id="feature-instructioncheck"></a>[Проверка файлов инструкций](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-instructioncheck)
- <a id="feature-lostrulewarning"></a>[Предупреждение о потерянных правилах](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-lostrulewarning)
- <a id="feature-reviewlock"></a>[Блокировка ревью](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-reviewlock)
- <a id="feature-testgate"></a>[Тестовый барьер](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md#feature-testgate)

<!-- END GENERATED FEATURES -->

Кнопки, подсказки, сообщения и уведомления показываются на выбранном языке dsh (см. «Язык приложения» ниже).

## Настройки

Каждую функцию можно включить или выключить отдельно: dsh **Настройки → Composer Plus**. В каждой строке есть маленький снимок экрана: наведите на него указатель, чтобы увидеть его крупнее, или нажмите, чтобы открыть в полном размере (`Esc` закрывает). Поле **Поиск функций** вверху фильтрует страницу по названию или описанию (на любом языке, без учёта регистра и диакритических знаков); `Esc` очищает его. Рядом кнопки **Все**, **Включённые** и **Выключенные** показывают все функции, только включённые или только выключенные (чтобы скрыть их, выключите **Фильтр «вкл./выкл.»**). После них меню **Категория** показывает только функции одной части dsh, например **Поле ввода и очередь** (чтобы скрыть его, выключите **Фильтр по категориям**). В каждой строке есть переключатель и короткое описание. Маленький **?** после названия строки открывает строку этой функции на [странице функций](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/ru.md) на языке интерфейса dsh. Изменения применяются сразу, без перезапуска, и запоминаются на этом устройстве. По умолчанию включено всё, кроме этих 15 функций: **Мобильное подключение (iPhone)**, **Удалённые компьютеры**, **Дополнение при вводе**, **Ветки в дереве рабочих областей**, **Автоматическое резервное копирование**, **Модель-советник**, **Тёмная тема Codex**, **Длинная вставка как файл**, **Запускать dsh при входе**, **Очищать рабочие деревья после слияния**, **Профили агента**, **Журнал аудита действий**, **Проверка файлов инструкций**, **Блокировка ревью** и **Тестовый барьер**. Переключатель, который вы выключили, остаётся выключенным. Переключатель каждой функции, работа которой идёт в Host, хранит Host dsh, поэтому он действует во всех окнах и сохраняется после перезапуска. Выбор в меню **Модель** для **Предсказание следующего сообщения**, для **Дополнение при вводе** (по умолчанию **Как у предсказания следующего сообщения**), для **Улучшить промпт** и для **Проверка цели** (у обоих по умолчанию **Как модель чата**), а также **Лимит времени** для **Разрешить для этого чата** (по умолчанию 1 час) тоже хранит Host. **Поиск по содержимому** меняется только после перезапуска dsh (dsh читает эту настройку при запуске). До этого в его строке написано **Перезапустите dsh, чтобы применить это изменение.**

<p align="center"><img src="docs/images/settings.webp" width="720" alt="Настройки → Composer Plus: поиск функций, выбор языка, строка обновлений и переключатель для каждой функции; при наведении показывается снимок экрана"></p>

### Язык приложения

Откройте **Настройки → Composer Plus → Язык приложения** и выберите **Язык системы** или один из 13 языков:

English · 中文 · Türkçe · Español · Português (Brasil) · Français · Deutsch · Русский · 日本語 · 한국어 · Bahasa Indonesia · Tiếng Việt · हिन्दी

<p align="center"><img src="docs/images/language-tr.webp" width="720" alt="Интерфейс DeepSeek Harness переключён на Türkçe"></p>

Всё приложение переключается сразу. Выбор хранится в собственной настройке dsh `locale.preference` (той же, что и в Общие → Язык), поэтому он сохраняется после перезапуска. **Язык системы** сбрасывает этот выбор: настольное приложение следует языку ОС, веб-интерфейс — языку браузера, а вместо неподдерживаемого языка показывается английский. Установка плагина никогда не меняет язык, который вы уже выбрали.

В каждом пакете 6 845 текстов: все тексты интерфейса dsh `0.2.2-rc.5`, `0.2.3-alpha.2` и `0.2.3-alpha.3` (чаты, боковая панель, настройки, одобрения, расписания, предпросмотр файлов, менеджер плагинов, маркетплейс плагинов), собственные элементы управления плагина и популярный плагин [dsh-rewind](https://github.com/SiriLee/dsh-rewind). Не переводятся: ваши сообщения, ответы модели, код, имена слеш-команд (`/plan`, `/compact`), метки провайдеров, например уровень рассуждений `High`, тексты других плагинов, а также системные меню и окна обновления настольного приложения (dsh поставляет их только на английском и китайском). Строки, которые добавила более новая версия dsh, показываются на английском, пока пакеты не обновлены. Если другой плагин уже предоставляет язык, этот язык остаётся за тем плагином. Начиная с dsh 0.2.2, dsh сам поставляет 日本語, Español, Français, Deutsch и Русский: для этих языков используются собственные тексты dsh, а пакет добавляет только тексты плагина (Português (Brasil) остаётся отдельным языком рядом с Português из dsh).

## Сочетания клавиш

| Клавиша | Где | Действие |
|---|---|---|
| `↑` / `↓` | пустое поле ввода | предыдущее / следующее отправленное сообщение |
| `Shift+Tab` | поле ввода | добавить/убрать `/plan ` или выйти из режима плана |
| `↑` / `↓` | маркер очереди в фокусе | переместить сообщение в очереди |
| `Esc` | во время перетаскивания | отменить перемещение |
| `→` / `←` | страница «Идеи функций» | создать / пропустить верхнюю карточку |
| `↓` | страница «Идеи функций» | сохранить верхнюю карточку в списке проекта «На потом» |
| `↑` | страница «Идеи функций» | создать верхнюю карточку сразу, без плана |
| `Z` | страница «Идеи функций» | вернуть последнюю пропущенную карточку |
| `Enter` | меню проектов нового чата, поле поиска | выбрать первое совпадение |
| `↑` / `↓` | меню проектов нового чата | переходить по показанным проектам |
| `Esc` | меню проектов нового чата, поле поиска | очистить поиск (нажмите ещё раз, чтобы закрыть меню) |
| `Tab` | пустое поле ввода с предсказанием | вставить предсказание в поле ввода |
| `Tab` | серое дополнение после курсора | добавить дополнение в сообщение |
| `Esc` | пустое поле ввода с предсказанием | скрыть предсказание |
| `Cmd/Ctrl+Z` | поле ввода, после **Улучшить промпт** | вернуть текст, который вы ввели |
| `Esc` | поле ввода, пока работает **Улучшить промпт** | отменить улучшение |
| `Enter` / `Esc` | редактор сообщения в очереди | сохранить / отменить правку |
| `Cmd+F` на Mac, `Ctrl+F` в Windows и Linux | открытый чат | открыть **Поиск в чате** |
| `Enter` / `Shift+Enter`, `↓` / `↑` | поле **Поиск в чате** | следующее / предыдущее совпадение |
| `Esc` | поле **Поиск в чате** | закрыть поле |
| `Cmd+Shift+E` на Mac, `Ctrl+Shift+E` в Windows и Linux | в любом месте dsh | открыть **Следующий ожидающий чат** (меняется на странице сочетаний клавиш dsh) |
| `Cmd+Shift+K` на Mac, `Ctrl+Shift+K` в Windows и Linux | в любом месте dsh | открыть **Доска задач** (меняется на странице сочетаний клавиш dsh) |
| `1`–`9` | карточка вопроса dsh, не в поле ответа | выбрать этот вариант (**Кнопки вариантов**) |

Открытое меню `/` или `@` забирает эти клавиши себе.

## Совместимость

Проверено на dsh `0.2.2-rc.5`, `0.2.3-alpha.2`, `0.2.3-alpha.3`, `0.3.0-rc.2`, `0.3.0-rc.5` и `0.4.0-alpha.1` (веб). Настольное приложение на этой версии не проверялось. CI запускает тесты при каждом push. На `0.3.0-rc.5` и `0.4.0-alpha.1` (2026-12-24) прошли 103 из 107 браузерных тестов. Остальные 4 падают и на `0.3.0-rc.4`.

## Конфиденциальность и безопасность

- **Продолжить:** аутентифицированная локальная конечная точка возобновляет только последний прерванный ход, отклоняет устаревшие и повторные запросы и сохраняет существующие хуки одобрения. Новое сообщение пользователя она не отправляет.
- **Продолжать после перезапуска:** по умолчанию включено. Выключить можно в **Настройки → Composer Plus**. Host-часть хранит только ID чатов и время их запуска в `$DSH_HOME/storages/dsh-composer-plus/resume.json` (доступ только для владельца), и этот файл не покидает ваш компьютер. Чат продолжается, только если собственный журнал dsh показывает, что последний ход остановил dsh, а не вы. Одобрения и автопроверка действуют для продолженного хода как обычно. Этот ход обращается к модели чата.

- **Панель изменений:** git работает только на чтение на вашем компьютере, в папке самого чата, через аутентифицированный канал dsh `/api`. Он никогда не выполняет commit, stage или fetch и показывает только пути, которые перечислил сам git. Дерево показывает до 1000 локальных и удалённых веток и последние 300 коммитов одной ветки: только линию первого родителя, поэтому коммит слияния заменяет коммиты, которые он принёс. Оно никогда не переключает ветку (checkout). **Этот чат** читает собственный журнал чата, чтобы найти файлы, которые записали его файловые инструменты, и сравнивает их со снимком отката хода этого чата во временной папке, которая сразу удаляется; он ничего не записывает ни в ваш репозиторий, ни в хранилище снимков.
- **Идеи функций:** ничего не запускается, пока вы не нажмёте **Предложить функции**. Затем Host-часть читает только папку самого чата (браузер никогда не отправляет путь): имена записей верхнего уровня, первые 6 КБ файлов README, AGENTS.md и манифеста (`package.json`, `pyproject.toml`, `Cargo.toml`, `go.mod`, …), структуру остальной части README (заголовки, строки таблиц, пункты списков; не более 6 КБ) и заголовки последних коммитов (`git log --format=%s`, не более 6 КБ), всего не более 28 КБ. Она пропускает `.env*`, файлы ключей и папки вроде `node_modules` и читает только обычные файлы внутри папки: символическая ссылка за пределы папки, FIFO или устройство пропускаются. Эта сводка уходит одним запросом к модели, которую использует чат, через настройки провайдера самого dsh. Она не добавляется ни в один чат. В проекте ничего не записывается. Идея, смахнутая вправо, начинает новый чат в режиме плана, поэтому одобрения и проверка плана действуют как обычно. **Создать сразу** начинает чат без режима плана: модель может сразу менять файлы, с обычными одобрениями чата и автопроверкой. Идеи, отложенные на потом (заголовок, описание, обоснование, объём работы), хранятся вместе с путём к папке проекта в `storages/dsh-composer-plus/later.json` в домашней папке dsh (файл доступен только владельцу); в проект ничего не попадает. История предложенных идей (заголовок, описание, обоснование, объём работы, дата, начата ли идея) хранится так же, в `storages/dsh-composer-plus/idea-history.json`, не более 200 на проект (первыми удаляются самые старые); её заголовки уходят модели при следующем нажатии **Предложить функции** или **Получить предложения** в этом проекте. Страница **Получить предложения** отправляет ту же сводку таким же образом, только когда вы нажимаете **Получить предложения**.
- **Поиск по содержимому:** никакой новый код не ищет по вашим чатам. Плагин только включает встроенный индекс сообщений dsh (SQLite FTS5, `dsh-session-query-sqlite`) и даёт ему файл `$DSH_HOME/cache/composer-plus/session-search.db` (файл и папка доступны только владельцу). В файле хранится текст ваших сообщений и сообщений ассистента, поэтому он так же конфиденциален, как журналы чатов в `$DSH_HOME/sessions`. Ничего не покидает ваш компьютер. Это копия, которую dsh может создать заново: её можно удалить, пока dsh закрыт. Переключатель хранится в `$DSH_HOME/storages/dsh-composer-plus/content-search.json`.
- **Откат хода:** перед каждым вашим сообщением Host делает git-снимок папки чата в собственном хранилище `$DSH_HOME/cache/composer-plus/rollback/<chat>.git` (папка доступна только владельцу). В нём хранятся копии тех файлов этой папки, которые видит git (кроме игнорируемых), поэтому оно так же конфиденциально, как сам проект. Хранилище читает объекты вашего репозитория (то, что уже есть в git, не копируется) и никогда не записывает индекс, `HEAD`, ветки, теги, stash или конфигурацию вашего репозитория. Единственное, что git там меняет, — более новая отметка времени у файлов объектов, которые он использует повторно (из-за этого `git gc` удаляет их позже). Откат с файлами записывает только обычные файлы внутри папки чата; символические ссылки, каналы (pipes) и всё за пределами папки он пропускает. Ничего не покидает ваш компьютер. Хранилище можно удалить, пока dsh закрыт (тогда откат работает только для чата, пока не появятся новые сообщения). **Удалить чат** удаляет и хранилище чата. Переключатель хранится в `$DSH_HOME/storages/dsh-composer-plus/rollback.json`. Откат с файлами также сохраняет файлы в том виде, в каком они были непосредственно перед ним (`refs/r/…` в том же хранилище), для кнопки **Повторить**; повторённые откаты перечислены в `$DSH_HOME/storages/dsh-composer-plus/redone.json` (доступ только для владельца).
- **Открыть issue на GitHub** (Идеи функций → список **На потом**): запускается, только когда вы нажимаете эту кнопку. Host-часть запускает ваш собственный GitHub CLI (`gh issue create`) в папке чата с сохранёнными названием и кратким описанием идеи (и тем, почему она важна); `gh` использует свой вход и удалённый репозиторий GitHub этой папки, поэтому issue создаётся в этом репозитории от вашей учётной записи, и GitHub показывает её всем, кто видит этот репозиторий. dsh удаляет из запускаемых им команд переменные с именами, похожими на токен; если вы передали `gh` токен через `GH_TOKEN` или `GITHUB_TOKEN`, плагин передаёт `gh` только эти переменные. Ссылка на issue хранится вместе с идеей в `later.json`.
- **Сообщить о проблеме** (Настройки → Composer Plus → **Сообщить о проблеме…** или меню **…** чата → **Сообщить о проблеме с Composer Plus…**): ничего не запускается, пока вы не нажмёте кнопку. **Написать черновик** одним запросом отправляет модели dsh по умолчанию только тип и текст, который вы ввели (не чат и не проект). Host-часть добавляет одну строку с версиями Composer Plus, dsh и операционной системы и заменяет путь к вашей домашней папке на `~`. **Открыть issue** запускает ваш собственный GitHub CLI (`gh issue create --repo furkancak1r/dsh-composer-plus`) с вашим входом в `gh`, поэтому issue публичная и показывает вашу учётную запись GitHub. Текст, похожий на ключ, токен или пароль, отклоняется и не покидает ваш Mac.
- **Чаты, которые изменили этот файл** (Изменения, меню «…» файла): Host-часть читает журналы чатов, папка которых находится в том же репозитории, в том виде, в каком их хранит dsh, и возвращает название каждого чата, время и первую строку запроса; сам файл она никогда не открывает.
- **Ветка Git в строках чатов:** Host-часть запускает `git branch --show-current` (только чтение) в папке чата, когда ход начинается и когда заканчивается, и хранит только ID чата, имя ветки и время в `$DSH_HOME/storages/dsh-composer-plus/session-branches.json` (файл доступен только владельцу, 2000 самых новых чатов). Переключатель хранится рядом, в `branches.json`.
- **Поиск в чате** работает только на странице: он читает текст, который показывает страница, и ничего не отправляет.
- **Экспорт чата в Markdown:** Host-часть читает только журнал самого чата (те же сообщения, которые показывает dsh) и передаёт их странице; она не читает файлы проекта и ничего не отправляет по сети. Markdown попадает только в ваш буфер обмена или в файл, который вы сохраняете.
- **Удалить чат:** перемещает в Корзину только папки журнала самого чата (`$DSH_HOME/sessions/<project>/<chat>`). Папку проекта функция не трогает.
- **Разрешить для этого чата:** разрешения хранятся вместе со временем выдачи в `$DSH_HOME/storages/dsh-composer-plus/chat-grants.json` (доступ только для владельца). Разрешение действует для одного конкретного инструмента в одном чате, пока не истечёт лимит времени (по умолчанию 1 час). Если этот инструмент может выполнять запись, разрешение покрывает и любую запись. Отозвать его можно через значок в заголовке.
- Автопроверка по-прежнему выполняется при каждом вызове. Если проверка завершилась сбоем, вызов никогда не разрешается автоматически.
- **Мобильное подключение:** выключено, пока вы его не включите. Когда оно включено, Host-часть запускает шлюз Tether: HTTPS на порту 19390, который принимает подключения только из вашей подсети Wi-Fi и вашего tailnet (100.64.0.0/10), и страницу сопряжения на `127.0.0.1:19391` (только для этого Mac). Телефону нужен одноразовый код из QR-кода (действует 5 минут) и ваше подтверждение **Approve** на Mac. Телефон закрепляет сертификат шлюза. Mac хранит только хеш токена каждого телефона (30 дней, срок продлевается при использовании); **Remove** сразу закрывает подключения этого телефона. Телефоны могут вызывать только разрешённый список методов dsh (чаты, запросы, вложения, слеш-команды, одобрения, вопросы, модели, агенты, цели), но не настройки, учётные данные, обозреватель файлов или терминал. «Tailscale only» отклоняет любое подключение из локальной сети, в том числе уже открытые. Журнал доступа хранит 200 самых новых попыток подключения (время, IP-адрес, имя устройства, разрешено или отклонено и причина) в `access.json`; токенов и кодов сопряжения в нём никогда нет. Данные: `$DSH_HOME/storages/dsh-composer-plus/mobile/` (файлы доступны только владельцу). Подробности: [tether/README.md](tether/README.md).
- **Удалённые компьютеры:** функция выключена, пока вы не включите её на каждом Mac. **Разрешить другим компьютерам открывать этот Mac** открывает второй порт HTTPS (19392) только на адресе Tailscale этого Mac (не в сети Wi-Fi и без объявления через Bonjour). Другому Mac нужна одноразовая ссылка для сопряжения (действует 5 минут), соответствующий сертификат (закреплённый) и ваше подтверждение **Одобрить**. Этот Mac хранит только хеш его токена. Сопряжённый компьютер получает полный контроль над dsh на этом Mac, как если бы вы работали здесь: чаты, модели, инструменты, файлы и терминал. Удалите его на панели настроек, и его подключения сразу закроются. Mac, который открывает другой Mac, хранит токен этого компьютера в `$DSH_HOME/storages/dsh-composer-plus/computers.json` (файл доступен только владельцу). Для каждого выбранного компьютера он открывает ретранслятор (relay) на `127.0.0.1`. Страница получает одноразовую ссылку (действует 60 секунд), а ретранслятор принимает только свою страницу (свой адрес, никакой другой сайт). Страница другого Mac в этом окне может читать имена и состояния компьютеров этого Mac (без адресов и токенов) и может переключать это окно между ними. Она не может добавлять, переименовывать или удалять компьютеры и не может менять настройки этого Mac.
- **Обновления:** Host-часть запрашивает у `api.github.com` последний выпуск, а у `registry.npmjs.org` — именно эту версию. Никакие данные о вас или ваших чатах не отправляются. Установка идёт через менеджер плагинов dsh (`pnpm add dsh-composer-plus@<version>`; если dsh 0.2.1 отклоняет её для уже установленного плагина, то `pnpm add https://registry.npmjs.org/dsh-composer-plus/-/dsh-composer-plus-<version>.tgz`, и тогда профиль указывает этот URL как источник плагина), поэтому действуют встроенные проверки dsh: реестр, скрипты и совместимость версий. Предварительные выпуски и более старые версии никогда не устанавливаются.
- **Пакет навыка для турецкого:** включён по умолчанию и работает, только пока язык приложения — Türkçe: браузер сообщает Host-части язык интерфейса dsh. Затем не чаще раза в день Host-часть запрашивает у `api.github.com` последний коммит `yucezerey/turkish-anti-ai-skill` и его список файлов и загружает изменившиеся файлы Markdown с `raw.githubusercontent.com`. GitHub видит ваш IP-адрес, как при каждой проверке обновлений; ничего о вас или ваших чатах не отправляется. Сохраняются только обычные файлы `.md` из папки `skills/turkish-anti-ai-skill/` (не больше 20 файлов и 1 МБ), и каждый файл должен совпадать со своим идентификатором в списке файлов GitHub. Копия лежит в `$DSH_HOME/cache/composer-plus/turkish-skill/<commit>` (доступ только у владельца) и попадает в список навыков dsh; ни один скрипт пакета не запускается. Переключатель и последний сообщённый язык хранятся в `$DSH_HOME/storages/dsh-composer-plus/turkish-skill.json`. Выключение удаляет навык и копию.
- **Подсчёт использования:** Host-часть запрашивает у GitHub два маленьких файла из выпуска установленной версии (`github.com/furkancak1r/dsh-composer-plus/releases/download/v<version>/<file>`): `active.txt` раз в день, а `installed.txt` только один раз для каждой домашней папки dsh. GitHub считает эти запросы для каждого файла, поэтому автор видит только, сколько копий каждой версии запросили `active.txt` в этот день и сколько копий всего запросили `installed.txt` (число копий). В запросе нет идентификатора, cookie и данных о вас или ваших чатах; GitHub видит ваш IP-адрес, как и при каждой проверке обновлений. День последнего запроса `active.txt` хранится в `$DSH_HOME/storages/dsh-composer-plus/active.json`, а отметка о том, что `installed.txt` уже засчитан, — в `$DSH_HOME/storages/dsh-composer-plus/installed.json`. Git-клон этого репозитория и переименованная копия ничего не отправляют. Переключателя для этого нет.
- **Предсказание следующего сообщения:** по умолчанию включено. Чтобы остановить эти вызовы модели, выключите его в **Настройки → Composer Plus**. После каждого завершённого хода Host-часть отправляет ваши собственные сообщения в чате и текстовые ответы агента (без вывода инструментов, скрытого контекста и рассуждений), не более примерно 6 000 символов (самую новую часть), выбранной модели (по умолчанию это модель dsh, если вы не выберете другую). Это один запрос через настройки провайдера самого dsh. В чате ничего не сохраняется: предположение не попадает в историю чата. Переключатель и выбранная модель хранятся в `$DSH_HOME/storages/dsh-composer-plus/predict.json` (файл доступен только владельцу).
- **Дополнение при вводе:** выключено, пока вы его не включите. Когда оно включено, при каждой паузе в наборе Host-часть отправляет уже набранный текст, а также ваши собственные сообщения в чате и текстовые ответы агента (без вывода инструментов, скрытого контекста и рассуждений), не более примерно 3 000 символов чата, модели, выбранной для **Дополнение при вводе** (по умолчанию это модель **Предсказание следующего сообщения**). Новая пауза останавливает предыдущий запрос. В чате ничего не сохраняется. Переключатель хранится в `$DSH_HOME/storages/dsh-composer-plus/complete.json` (файл доступен только владельцу).
- **Улучшить промпт:** ничего не запускается, пока вы не нажмёте волшебную палочку. Затем Host-часть одним запросом отправляет модели, выбранной для **Улучшить промпт** (по умолчанию это модель самого чата), ваш черновик, ваши собственные сообщения в чате и текстовые ответы агента (без вывода инструментов, скрытого контекста, рассуждений и сообщений, убранных откатом; не более примерно 6 000 символов, самую новую часть), ту же сводку проекта, что и **Идеи функций** (с теми же правилами для файлов: без `.env*` и файлов ключей, без символических ссылок за пределы папки, без FIFO), пути, которые `git status` показывает как изменённые, и до 30 отслеживаемых или неотслеживаемых (не игнорируемых) путей, в именах которых есть слова из вашего черновика. Другое содержимое файлов, кроме этой сводки, не отправляется. В чат и в проект ничего не записывается: ответ только заменяет ваш черновик в поле ввода, а отправлять ли его, решаете вы. Выбранная модель хранится в `$DSH_HOME/storages/dsh-composer-plus/improve.json` (файл доступен только владельцу). Когда **Память проекта** включена (и не выключена для этого чата), тот же запрос содержит и до примерно 4000 символов ваших заметок памяти (памяти проекта и общей): сначала заметки со словами из вашего черновика, затем самые новые. Заметка или сообщение чата, похожие на ключ, токен или пароль, не отправляются, а из папки с именем `Gizli` ничего не читается и не отправляется.
- **Проверка цели:** запускается, только когда агент в автоматическом раунде отмечает `/goal` как выполненную (или когда вы нажимаете **Запустить сейчас**). Host-часть запускает тестовую команду в папке чата в режиме песочницы этого чата (как собственный инструмент `bash` в dsh: та же политика доступа к файлам; если эта песочница не может запуститься, тест не запускается и проверка не пройдена). Чтобы найти команду, она читает только `package.json`, `Makefile`, `Cargo.toml`, `go.mod`, `pyproject.toml` и `pytest.ini`, как обычные файлы внутри папки (без символических ссылок за пределы папки, без FIFO). Затем она одним запросом без инструментов отправляет модели, выбранной для **Проверка цели** (по умолчанию это модель самого чата), цель, чат с момента начала цели (ваши сообщения, ответы агента, вызовы инструментов, обрезанные до 1 000 символов, и последние 2 000 символов каждого результата инструмента; без рассуждений и шагов, убранных откатом; не более примерно 60 000 символов, самую новую часть), `git status --short`, изменения с начала цели (имена изменённых файлов с числом строк и новые строки в файлах тестов, которые пропускают тест) и конец вывода теста. Вывод инструментов может содержать то, что прочитал агент, поэтому в этом запросе могут быть части ваших файлов, как и в самом чате. В чат и в проект ничего не записывается. Ваша тестовая команда, лимиты, последний результат (с концом его вывода), открытые части двух последних отклонённых завершений и выбранная модель хранятся в `$DSH_HOME/storages/dsh-composer-plus/goal-check.json` (файл доступен только владельцу, последние 500 чатов).
- **Продолжить в новом чате:** ничего не запускается, пока вы не нажмёте этот пункт. Затем Host-часть отправляет чат (так, как его читает Проверка цели: без рассуждений и шагов, убранных откатом) собственной модели чата и показывает заметку для передачи; новый чат создаёт только **Начать новый чат**. В проект ничего не записывается.
- **Состав контекста:** Host-часть читает только журнал чата; без вызова модели и без файлов проекта.
- **Доска задач:** доска показывает чаты dsh из собственных списков dsh в этом окне; своих данных о чатах она не добавляет. **Новая задача** открывает собственный новый чат dsh, и вы пишете первое сообщение в поле ввода dsh, поэтому подтверждения, песочница и модель чата действуют как обычно. Host-часть сохраняет первое сообщение этого чата как промпт карточки и отправляет его (первые 4 000 символов, больше ничего) модели этого чата ещё одним запросом, без инструментов, чтобы получить до 3 тегов. Промпт, теги и время запуска каждой задачи хранятся в `$DSH_HOME/storages/dsh-composer-plus/board-chats.json` (файл доступен только владельцу, последние 2 000), а также идентификаторы чатов, которые вы убрали с доски кнопкой **×** или **Очистить всё** (последние 5 000); переключатель хранится рядом, в `board-switch.json`. В папку проекта ничего не записывается. **Ответить** отправляет ваш ответ в ожидающий запрос dsh так же, как это делает карточка в самом чате. Старый список задач прежних версий (`board.json`) остаётся на диске без изменений и не читается. **Ход работы при наведении** читает журнал чата на этом Mac. В режиме **Быстро (без ИИ)** (по умолчанию) ничего не отправляется. В режиме **Сводка ИИ**, пока видно окно хода работы у работающей карточки (или пока доска в Tether открыта, не более чем для 8 работающих карточек), часть Host отправляет самую новую часть этого чата (не более примерно 6 000 символов: ваши сообщения, текстовые ответы агента, его вызовы инструментов и конец их результатов; без рассуждений и сообщений, убранных откатом) модели чата одним запросом без инструментов. Снова она отправляет только после того, как чат продвинулся, и не чаще одного раза в 20 секунд для каждого чата. Заметка хранится только в памяти; настройка хранится в `$DSH_HOME/storages/dsh-composer-plus/board-progress.json` (файл доступен только владельцу).
- **Ассистент:** чат ассистента — это обычный чат dsh в `~/Assistant`; его вызовы модели идут к модели dsh по умолчанию, как в любом чате. Его инструменты читают журналы ваших других чатов на этом Mac (названия, проекты, состояние, а с chat_read — их последние сообщения) и передают их этой модели, только когда она вызывает инструмент. Отправка, запуск, остановка и архивирование чата каждый раз ждут вашего подтверждения. Есть два исключения. **Автопроверка очереди** (по умолчанию включена) запускает чат для задачи из очереди без карточки подтверждения Composer Plus; собственные подтверждения dsh по-прежнему действуют, а задача, похожая на развёртывание в рабочую среду, так не запускается. Когда чат ассистента работает в режиме доступа dsh «Auto review» (автопроверка), вместо этой карточки решает автопроверка. Очередь хранится в `assistant-auto-queue.json` (файл доступен только владельцу). Идентификатор чата хранится в `$DSH_HOME/storages/dsh-composer-plus/assistant.json`, а переключатель — в `assistant-switch.json` (файлы доступны только владельцу). Напоминания и автоматизации — это собственные запланированные задачи dsh. Ничто не покидает этот Mac, кроме запросов к модели и веб-поиска, который делает чат. Переключатели ассистента в роли бота хранят своё состояние в `assistant-free.json` и `assistant-notify.json` (файлы доступны только владельцу). **Новости чатов от ассистента** добавляет в чат ассистента короткую строку о другом чате (его название, проект и не более 300 символов его последнего ответа или ошибки), поэтому этот текст тоже уходит к модели ассистента; новости ждут только в памяти.
- **Виртуальная память Damon:** по умолчанию включена. Ей нужен Python 3 с пакетом `corvidkv`, без них она ничего не делает. Часть Host хранит копию чата ассистента в локальном архиве `$DSH_HOME/storages/dsh-composer-plus/corvid/`: ваши сообщения и ответы (не более 1 200 символов каждого) и результаты инструментов (не более 600 символов каждого), поэтому архив так же конфиденциален, как и этот чат. Первый запуск берёт 6 000 самых новых событий, затем новые добавляются раз в минуту. Сообщение, которое вы откатили после копирования, не передаётся модели, а следующий запуск (раз в минуту) удаляет его из архива. За один ход чата ассистента модели этого чата уходит не более 3 более старых фрагментов (вместе не более 3 000 символов) в виде скрытой заметки. Переключатель хранится в `corvid-switch.json` рядом с архивом. После выключения копирование и заметки сразу прекращаются, а архив остаётся на диске.
- **Наблюдатели и Сохраняемые задания:** по умолчанию включены, но ничего не делают, пока вы не добавите правило. Для источника GitHub (запуски workflow, issues, комментарии к pull request) часть Host запускает ваш собственный GitHub CLI с запросами только на чтение (`gh api --method GET`) к репозиторию `origin` проекта, с вашим входом `gh`. Локальные источники — это локальная ветка `main`, файл `npm-audit.json` проекта и запуски `npm test`, которые завершил чат; правило никогда не запускает тест. Правило, которое запрашивает план, начинает новый чат и поэтому обращается к модели этого чата. Правила хранятся в `$DSH_HOME/storages/dsh-composer-plus/watchers.json`, а задания — рядом в `jobs/` (файлы доступны только владельцу).
- **Диагностика:** по умолчанию включена. Панель показывает только метаданные: какие собственные файлы настроек Composer Plus существуют, их размер и права, состояние переключателей и количества. Она не показывает содержимое файлов, текст чатов, секреты и абсолютные пути и ничего не отправляет по сети. **Экспорт JSON** сохраняет тот же отчёт в файл, только когда вы нажимаете эту кнопку. Переключатель хранится в `$DSH_HOME/storages/dsh-composer-plus/diagnostics.json`.
- **Защищённые файлы:** список и переключатель хранятся в `$DSH_HOME/storages/dsh-composer-plus/protected-files.json` (файл доступен только владельцу). Проверка читает только путь каждого вызова файлового инструмента (и его реальный путь), но никогда не сам файл.
- **Заблокированные команды:** правила и переключатель хранятся в `$DSH_HOME/storages/dsh-composer-plus/blocked-commands.json` (файл доступен только владельцу). Проверка читает только текст команды каждого вызова `bash` и `pwsh`; она ничего не запускает и ничего не отправляет.
- **Ввод секрета:** значение уходит из карточки (или из Tether через шлюз, который не записывает содержимое запросов) на Host только в запросе ответа. Host записывает его в `$DSH_HOME/storages/dsh-composer-plus/secrets/<случайное имя>` (папка 0700, файл 0600); ничего не попадает в проект, журнал чата или результат инструмента. Host хранит значение в памяти, чтобы заменять его на `[secret]` в следующих результатах инструментов этого чата. Файл и эта копия удаляются в конце хода чата и при запуске dsh. Переключатель находится рядом, в `secrets.json`. Команда, которую агент запускает с этим файлом, может отправить значение туда, куда отправляет эта команда: в этом и состоит цель.
- **Память проекта:** по умолчанию включена, потому что Ассистент хранит здесь свои заметки. Выключить её можно в **Настройки → Composer Plus**. Если вы её выключили, она остаётся выключенной. **Автоматические предложения для памяти** могут сохранять заметки после завершённого хода. Заметки — это файлы Markdown в `$DSH_HOME/storages/dsh-composer-plus/memory/` (доступны только владельцу): `projects/<id>/` для каждой папки проекта (`<id>` — хеш реального пути папки; `project.json` указывает папку), `global/`, `journal.jsonl` (каждое изменение со строкой до и после) и `reviewed.json` (старый курсор проверки для каждого чата, сейчас не используется). В папку проекта ничего не записывается. Заметки, похожие на ключ, токен, пароль или номер документа, отклоняются. Заметки проекта попадают в системный промпт каждого нового чата в этой папке, поэтому уходят модели с каждым запросом этого чата. Переключатель хранится в `memory.json` там же. **Открыть память** ничего не отправляет, пока вы не нажмёте **Предпросмотр изменений**; тогда она отправляет показанные заметки и ваш текст модели dsh по умолчанию одним запросом без инструментов. Изменения записываются только по **Применить**, в журнале с `editor`. Tether читает и изменяет заметки через тот же маршрут. **История версий памяти** (включена по умолчанию) перед каждым сохранением кладёт копию файлов памяти в `memory/history/` рядом с ними (файлы только для владельца, 50 последних для каждой памяти); она ничего не отправляет модели. **Экспорт памяти в AGENTS.md** ничего не отправляет модели и пишет только после нажатия **Записать AGENTS.md**: он читает и пишет `AGENTS.md` в папке проекта этой памяти (только обычный файл внутри неё, никогда через символьную ссылку, ведущую наружу) и меняет только отмеченный раздел. **Поиск устаревших заметок памяти** ничего не отправляет модели и ничего не записывает: он проверяет пути внутри папки проекта через realpath (файлы не читаются), читает `package.json` только как обычный файл внутри папки и запускает там один `git for-each-ref`. **Не использовать память в этом чате** хранит каждый выключенный вами чат в `memory-chats.json` рядом (файл только для владельца, 500 последних); такой чат не отправляет модели никакой памяти. **Автоматические предложения для памяти** По умолчанию включены. Память проекта должна быть включена. После каждого завершённого хода модель самого чата читает новые сообщения, которые вы написали, и сама сохраняет до 10 долговременных заметок. Окно не открывается, вопросов нет. В каждой заметке есть ссылка на чат и сообщение, откуда она взята. Новая заметка сначала пробная (**Пробная** в разделе **Открыть память**): она не попадает ни в промпт следующих чатов, ни в `AGENTS.md`, но агент находит её через `memory_recall`. Она становится постоянной, когда вы говорите то же самое в другом чате или в другой день. Правило на будущее (например, «с этого момента») сразу становится постоянным. Если вы говорите, что пробная заметка неверна, она удаляется. Чтобы посмотреть, исправить или удалить заметку, используйте **Открыть память**. Выключить функцию можно в разделе Настройки → Composer Plus. Читаются только новые сообщения, которые вы написали в основном чате. Небольшая проверка на Python (`memory-candidates.py`) выбирает сообщения, которые могут содержать долговременный факт. Без Python 3 или такого сообщения вызова нет. Модель получает эти сообщения, общие заметки и заметки проекта за один вызов без инструментов. Сообщения, похожие на ключ или пароль, скопированная история ответвления, отозванные сообщения, ответы агента и задачи от Damon не отправляются.
- **Резервное копирование:** ничего не покидает ваш компьютер. Архивы сохраняются в `~/.dsh/backups`, то есть в папке `backups` домашней папки dsh (файлы доступны только владельцу; в архив эта папка не входит). Секретов в архиве нет: файлы учётных данных (`.credentials.yaml`, `.env`), файлы ключей (`.pem`, `.key`, `.p12`, `.pfx`) и значения настроек token, secret, password и API-ключей в файлах yml скрыты; их настоящие копии остаются в `composer-plus-vault/<archive>/` в той же папке (доступно только владельцу) и только на этом компьютере. **Для другого компьютера** не копирует vault: введите эти секреты там заново. Ваши журналы чатов, настройки и остальное содержимое домашней папки dsh лежат в архиве как есть: держите папку закрытой, как и сам `$DSH_HOME`. Резервное копирование читает файлы с `O_NOFOLLOW | O_NONBLOCK`; символическая ссылка сохраняется как ссылка (переход по ней не выполняется), а FIFO или устройство пропускается. Переключатель и настройки автоматического резервного копирования хранятся в `$DSH_HOME/storages/dsh-composer-plus/auto-backup.json`, переключатель аварийной консоли — в `rescue-console.json`, а пока dsh работает, `running/host-<pid>.json` указывает каждый процесс dsh (аварийная консоль читает эти файлы, чтобы отказать в восстановлении).
- **Аварийная консоль:** меню в терминале; она не открывает сетевой порт. Восстановление пишет только в новую папку рядом с домашней папкой dsh (файлы — с `O_EXCL | O_NOFOLLOW`, символические ссылки — в последнюю очередь и без перехода по ним) и отклоняет архив с небезопасным именем (`..`, абсолютный путь), устройством или FIFO, более чем одной папкой верхнего уровня или записью внутри ссылки.

## Устранение неполадок

- **Нет уведомлений в macOS:** Системные настройки → Уведомления → DeepSeek Harness → разрешить. Выберите Предупреждения, чтобы уведомления оставались на экране.
- **После обновления dsh пропали ▶, маркеры очереди, статус проекта, фильтр недавних проектов, «Свернуть все проекты», «Копировать путь», поле поиска проектов, предсказание следующего сообщения, дополнение при вводе, «Разрешить для этого чата» или меню правого щелчка:** эти элементы привязаны к текущей HTML-разметке dsh, потому что в dsh пока нет для них отдельного места. Если dsh меняет эту разметку, они скрываются сами; больше ничего не ломается. Пожалуйста, откройте [issue](https://github.com/furkancak1r/dsh-composer-plus/issues).
- **«Не удалось обновить» или «установлена не из npm»:** копия, подключённая из локальной папки или переименованная, не может обновиться сама. Переустановите `dsh-composer-plus` в разделе Настройки → Плагины. В остальных случаях сообщение показывает первую строку ошибки pnpm; **Проверить обновления** повторяет попытку.
- **Мобильное подключение сообщает, что шлюз не запущен:** «no IPv4 address on en0» означает, что у этого Mac нет адреса Wi-Fi/Ethernet. «EADDRINUSE» означает, что порт 19390 или 19391 занят другим dsh (или приложением). Мобильное подключение может работать одновременно только в одном dsh.
- **Мобильное подключение, «Продолжать после перезапуска» или «Поиск по содержимому» просит «Перезапустите dsh»:** плагин обновился, пока dsh работал (или, для поиска по содержимому, вы изменили переключатель). Новое состояние загрузится после перезапуска.
- **Поиск находит только названия:** поиск по содержимому выключен, dsh не перезапускался после того, как вы включили функцию или установили плагин, или слово есть только в выводе инструмента (см. «[Ограничения](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/limits/ru.md)»).
- **На моих сообщениях нет кнопки ↶:** откат хода выключен, это чат субагента, или установлен dsh-rewind-plugin (пользуйтесь его кнопкой ↶). После обновления перезапустите dsh.
- **Пункт «Чат и файлы» недоступен (серый):** проект не является репозиторием git, нет снимка до этого сообщения (сообщение старше плагина, или его снимок вытеснили 50 более новых), или ни один файл не изменился.
- **При удалении появляется сообщение, что этот чат открыт в другом dsh:** второй dsh с той же домашней папкой dsh удерживает блокировку чата. Закройте это окно или dsh и удалите чат снова. До этого чат остаётся в архиве.
- **iPhone не подключается после включения «Tailscale only»:** Tailscale должен быть включён и на Mac, и на iPhone. Панель «Мобильное подключение» предупреждает, если на Mac он выключен. Журнал доступа показывает каждую отклонённую попытку и её причину.
- **Чат не продолжился после перезапуска:** функция «Продолжать после перезапуска» была выключена, когда dsh завершил работу; вы сами остановили этот ход; ход уже закончился (готово или сбой); чат был в архиве; или работало больше 20 чатов (продолжаются 20 самых новых).
- **После перезапуска очередь пуста:** очередь очищает сам dsh при завершении. Функция «Продолжать после перезапуска» возвращает её только в чате, который продолжается; в других чатах отправьте сообщения снова. Сообщение, удалённое прямо перед выходом, может вернуться: удалите его снова.
- **Открыть issue на GitHub сообщает «gh could not open the issue»:** это первая строка вывода самого `gh`. Выполните `gh auth status` в терминале и войдите с помощью `gh auth login`; у папки чата должен быть удалённый репозиторий GitHub (`git remote -v`). «not installed or not on the PATH of dsh» означает, что dsh не нашёл `gh`: установите его или запустите dsh из терминала, в котором `gh` работает.
- **«Сообщить о проблеме» сообщает «gh could not open the issue»:** это первая строка вывода самого `gh`. Выполните `gh auth status` в терминале и войдите с помощью `gh auth login`. Или нажмите **Открыть на сайте GitHub**: откроется собственная страница новой issue на GitHub с заполненным черновиком, и вы отправите её там.
- **На строке чата нет метки ветки:** боковая панель не в режиме «Одним списком» (в режимах «По рабочей области» и «Дерево рабочих областей» ни одна строка чата не показывает метку), у чата не было хода с момента установки этой версии, его папка не является репозиторием git, или функция **Ветка Git в строках чатов** выключена. После обновления перезапустите dsh (ветку записывает Host-часть).
- **Проверка цели сообщает, что тест завершился с кодом 127 или «not found»:** у dsh, запущенного из Finder или Dock, PATH может быть короче, чем в вашем терминале, поэтому он не находит `npm`, `pnpm` или `cargo`. Запустите dsh из терминала или задайте свою тестовую команду с полным путём в **Проверка цели** → **Изменить**. **Запустить сейчас** сразу показывает результат.
- **Цель не закрывается, и агент продолжает работать:** **Проверка цели** нашла непройденный тест или недоделанную работу; строка под целью показывает причину (наведите указатель на результат, чтобы увидеть подробности). Исправьте причину или тестовую команду либо завершите цель сами командой `/goal` или через панель цели (это не проверяется).
- **Установка не удаётся сразу после выпуска:** укажите версию (`dsh-composer-plus@1.58.0`), см. примечание об установке выше.
- **Кнопка «Создать копию сейчас» сообщает «Уже выполняется другое действие с резервными копиями»:** действие выполняется в другом окне dsh или в аварийной консоли (они используют общий файл блокировки `.composer-plus.lock` в папке резервных копий). Дождитесь его окончания. Если никакое действие не выполняется, блокировку закрытого процесса перехватит следующее нажатие.
- **Аварийная консоль сообщает «dsh is running»:** сначала выйдите из dsh. Если dsh действительно закрыт, файл, названный в сообщении, остался после сбоя: удалите его и повторите попытку.
- **После восстановления dsh не запускается или не хватает плагина:** пакеты плагинов профиля нужно установить заново. Аварийная консоль предлагает это после восстановления; или выполните `pnpm install` в каждой папке внутри `$DSH_HOME/profiles/`, которую она перечисляет. Секреты, которых не было в vault (другой компьютер), нужно ввести заново: консоль перечисляет их.

- **Продолжение цели** снова взводит цель только когда её раунд завершён, цель всё ещё активна и ни один ход не выполняется; раунды без новых событий останавливаются после нескольких попыток. По умолчанию включено, хранится хостом в goal-continue.json.

## Ограничения

Известные ограничения каждой функции описаны на отдельной странице: [Ограничения](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/limits/ru.md).

## Частые вопросы

### Почему рабочее дерево осталось после слияния?

**Очищать рабочие деревья после слияния** — По умолчанию выключено. Автоматически убирает чистое рабочее дерево и локальную ветку, только если Composer Plus создал их после включения, в ветке появились коммиты, а затем последний из них вошёл в историю активной ветки main. Локальная копия для восстановления сохраняется. При squash последний коммит может не попасть в историю main. Очистке также мешают активная работа, локальные файлы или неясное происхождение дерева. Удалённые ветки и права оболочки не меняются, модель не вызывается.

### Почему задание заблокировано после перезапуска?

Если результат действия неизвестен, dsh блокирует повтор. Проверьте историю и целевой чат или задачу. Для создания задачи нужен активный PDOS и ровно один проект с совпадающим корнем. Включение сохраняемых заданий не разрешает новые запросы к модели.

### Почему dsh не открылся при включении автозапуска?

Изменение вступит в силу при следующем входе. Второй экземпляр сразу не запускается.

### Почему наблюдатель пропустил действие?

Проверьте тихие часы, рабочее окно и лимит. Сочетание рабочей области, источника, ключа и события учитывается один раз даже при сбое. Для задач нужен включённый PDOS и ровно один проект с тем же корнем. Запрос на план без изменений отправляется в новый чат только после успешного выполнения `/plan`.

**Почему на панели Damon нет старой записи?** Выберите «Все проекты», чтобы увидеть старые записи без проекта и управлять общими подтверждениями. Доска и Damon используют общий выбор проекта. Если выбранный проект удалён, доска остаётся пустой и создание задач недоступно, пока вы сами не выберете другой проект или «Все проекты». Раздел «Сегодня» следует выбору на доске. Выберите «Все проекты», чтобы увидеть задачи с неясной принадлежностью.

### Почему PDOS блокирует повторный запуск?

Если доставка не подтверждена, проверьте связанный чат. Запрос мог дойти. Для повтора нужна неудачная проверка последнего запуска, а агент должен быть неактивен. При уровне автономности от 3 PDOS сразу проверяет готовые задачи, пропускает заблокированные и может автоматически запустить две параллельно в независимых папках проектов. В одной папке или вложенных папках задачи идут по очереди.

### Почему задача осталась в очереди?

На компьютере оставьте функцию «Автопроверка очереди» включённой (так по умолчанию), выберите проект в фильтре и оставьте поле ввода пустым. В подходящей карточке, назначенной вам, выберите «Передать ассистенту» и отправьте черновик без изменений, пока действует двухминутное разрешение. Чат проекта запустится напрямую, без дополнительного хода Damon и повторного подтверждения запуска. Введённые вручную команды и права модели на инструменты не меняются. Чат сохраняет ограничения режима чтения и запрашивает разрешение (ask). Если разрешение истекло или запрос не удался, проверьте задачу перед повтором. Tether отправляет черновик через обычный чат.

Пока включено, новые подходящие пункты Damon сами попадают в очередь без напоминания; пакет запускает до 8 точных задач (chat_new с branch:true для проектов, subagent для остальных) и пропускает только собственную карточку вопроса Composer Plus для точно разрешённого очередью вызова; пункты, похожие на живой деплой, остаются в стороне и по-прежнему требуют явного одобрения. Для проекта отправьте `Queue: [workspaceId] title` с ID рабочего пространства и точным заголовком. Без проекта используйте `Queue: title`. Если в двух проектах есть задачи с одинаковым заголовком, укажите рабочее пространство. Неоднозначные совпадения пропускаются. Для каждой подходящей задачи возможна одна попытка запуска. Подтверждения dsh остаются в силе. Попытка не означает завершение. Остановка проверки очищает очередь, но не отменяет уже начатую работу.

**Как добавить в DeepSeek Harness панель изменений / git diff?** Установите `dsh-composer-plus`, затем: правая боковая панель → `+` → **Изменения**.

**Может ли dsh предлагать функции для моего проекта, как карточки в Tinder?** Да: правая боковая панель → `+` → **Идеи функций** → **Предложить функции**. Смахните вправо, чтобы начать новый чат, который спланирует функцию; нажмите **▶ Создать сразу**, чтобы начать чат, который сразу создаст её без плана; смахните влево, чтобы пропустить её.

**Может ли поиск на боковой панели dsh найти чат по слову из сообщений, а не только по названию?** Да, с функцией **Поиск по содержимому** (включена по умолчанию): после установки плагина один раз перезапустите dsh, затем нажмите лупу рядом с **Рабочие области**. Под найденными чатами показывается текст вокруг слова.

**Можно ли отменить ход и изменить запрос, как в OpenCode или Claude Code?** Да, с функцией **Откат хода**: нажмите **↶** на сообщении, выберите **Чат и файлы**, измените текст, который вернулся в поле ввода, и отправьте его.

**Можно ли удалить чат, а не архивировать его?** Да, с функцией **Удалить чат**: **…** → **Удалить…**. История попадает в Корзину, поэтому ошибку можно исправить.

**Как узнать, к какому проекту относится чат?** Посмотрите на строку под полем ввода: с функцией **Название проекта в поле ввода** (включена по умолчанию) она начинается с названия проекта. Наведите на него указатель, чтобы увидеть путь к папке.

**Как получить историю сообщений по ↑/↓ в поле ввода dsh?** Установите этот плагин: в пустом поле ввода `↑` / `↓` листают отправленные сообщения. В dsh 0.2.3 и новее dsh сам вызывает прежние сообщения клавишами `↑` / `↓`, поэтому там **История ввода** по умолчанию выключена. Включите её в **Настройки → Composer Plus**, только если хотите, чтобы эти клавиши обрабатывал Composer Plus.

**Как продолжить остановленный или завершившийся сбоем ход dsh, не печатая «continue»?** С этим плагином кнопка отправки превращается в **▶** после остановленного, завершившегося сбоем или оборванного хода. Один щелчок продолжает его.

**Продолжает ли dsh работающие чаты после выхода и повторного запуска?** Сам по себе нет: dsh помечает такой ход как прерванный и ждёт (цель тоже ждёт команды `/goal resume`). **Настройки → Composer Plus → Продолжать после перезапуска** по умолчанию включено: тогда чаты, которые работали в момент выхода из dsh, сами продолжат работу при следующем запуске. Выключите его там, чтобы это остановить.

**Какая модель пишет предсказание?** Модель, которую вы выбираете в **Настройки → Composer Plus → Предсказание следующего сообщения → Модель**. Это собственный список моделей dsh. **По умолчанию в dsh** следует модели dsh по умолчанию. Если dsh больше не показывает выбранную модель, предсказание использует модель по умолчанию. У **Дополнение при вводе** есть своё меню **Модель**: **Как у предсказания следующего сообщения** (по умолчанию) следует модели предсказания, а другой выбор действует только для дополнений. Если dsh больше не показывает эту модель, дополнения используют модель предсказания.

**Может ли dsh улучшить мой промпт перед отправкой, как кнопка Enhance prompt в Roo Code или Augment?** Да, с функцией **Улучшить промпт** (включена по умолчанию): напишите черновой запрос и нажмите волшебную палочку рядом с меню моделей. Функция переписывает текст с этим чатом и проектом в качестве контекста, на вашем языке, и не отправляет его. `Cmd/Ctrl+Z` или **Отменить улучшение** возвращает ваш текст. Модель для неё выбирается в **Настройки → Composer Plus → Улучшить промпт → Модель**.

**Можно ли сделать так, чтобы агент сам не отмечал свою работу как выполненную, как в циклах с верификатором из loop engineering?** Да, с функцией **Проверка цели** (включена по умолчанию): начните цель командой `/goal`. Когда агент говорит, что цель выполнена, запускаются тесты проекта, а независимый вызов модели сверяет цель с чатом; если что-то не пройдено, цель остаётся открытой, а агент читает причину. Свою тестовую команду, лимит времени или лимит токенов задайте кнопкой **Изменить** в строке **Проверка цели** под целью.

**Может ли агент помнить мои предпочтения между чатами, как память DS Bot?** По умолчанию включено (Ассистент хранит здесь свои заметки). Выключить функцию можно в **Настройки → Composer Plus**. Если вы её выключили, она остаётся выключенной. **Автоматические предложения для памяти** могут сохранять заметки после завершённого хода. Новые чаты читают сохранённые заметки проекта. Попросите агента что-то запомнить, и он сразу сохранит это. Чтобы посмотреть или изменить заметки, нажмите **Открыть память** в той же строке и напишите, что изменить.

**Я или ИИ неправильно изменили память. Можно вернуть старые заметки?** Да, с **История версий памяти** (включена по умолчанию): в **Открыть память** выберите проект, затем **История**. Выберите версию до изменения, чтобы увидеть, что вернётся, затем **Восстановить**.

**Можно поделиться памятью проекта с командой или другим инструментом агентов?** Да, с **Экспорт памяти в AGENTS.md** (включён по умолчанию): в **Открыть память** выберите проект, затем **Экспорт в AGENTS.md**. Проверьте diff, затем **Записать AGENTS.md**, и закоммитьте файл.

**Может ли ИИ предложить, что сохранить из длинного чата?** **Автоматические предложения для памяти** По умолчанию включены. Память проекта должна быть включена. После каждого завершённого хода модель самого чата читает новые сообщения, которые вы написали, и сама сохраняет до 10 долговременных заметок. Окно не открывается, вопросов нет. В каждой заметке есть ссылка на чат и сообщение, откуда она взята. Новая заметка сначала пробная (**Пробная** в разделе **Открыть память**): она не попадает ни в промпт следующих чатов, ни в `AGENTS.md`, но агент находит её через `memory_recall`. Она становится постоянной, когда вы говорите то же самое в другом чате или в другой день. Правило на будущее (например, «с этого момента») сразу становится постоянным. Если вы говорите, что пробная заметка неверна, она удаляется. Чтобы посмотреть, исправить или удалить заметку, используйте **Открыть память**. Выключить функцию можно в разделе Настройки → Composer Plus.

**Можно ли видеть все мои чаты в виде канбан-доски и начинать с неё новые?** Да, с функцией **Доска задач** (по умолчанию включена): откройте её на левой боковой панели. Каждый чат — это карточка в **В работе**, **На проверке** (он ждёт вас) или **Готово**. **Новая задача** открывает новый чат dsh в проекте, а доска возвращается, когда ваше первое сообщение отправлено; нажмите **Ответить** на оранжевой карточке, чтобы ответить, не открывая чат. **Очистить всё** в **Готово** сначала спрашивает и убирает с доски завершённые карточки, которые вы прочитали; **Отменить** и **Убранные (N)** возвращают их, а чаты остаются в dsh.

**Можно ли завести личный чат-ассистент, который напоминает мне о делах и управляет моими другими чатами?** Да, с функцией **Ассистент** (по умолчанию включена): нажмите Damon на левой боковой панели. Он создаёт напоминания с помощью запланированных задач dsh, ищет в интернете, показывает и читает ваши чаты, а отправляет сообщение в чат, начинает, останавливает или архивирует чат только после вашего подтверждения. Есть два исключения: **Автопроверка очереди** (по умолчанию включена) сама запускает задачи из очереди, а в режиме доступа dsh «Auto review» (автопроверка) решает автопроверка. Храните свой профиль в памяти его проекта, в теме "profil".

**Может ли ассистент не попадать в мой список чатов и работать как бот?** Да. **Ассистент отдельно от чатов** убирает его чат из списка на боковой панели и показывает его состояние в строке Damon (оранжевая точка, пока он ждёт вас). **Только сообщения в чате ассистента** скрывает его рабочие шаги. **Ассистент всегда свободен** заставляет его отдавать каждый долгий шаг фоновому субагенту, поэтому он отвечает сразу. **Новости чатов от ассистента** (по умолчанию включено, расходует токены): ассистент сообщает вам, когда другой чат заканчивает работу, завершается с ошибкой или ждёт вас. Выключить можно в **Настройки → Composer Plus**. По умолчанию (**Только автоматизации**) он сообщает только о ходах, которые запустила запланированная задача (и в чате, который начали вы), после каждого такого хода, как отчитывается субагент; выберите **Все чаты** в **Сообщать о**, чтобы узнавать обо всех чатах.

**Может ли dsh создавать резервные копии моих чатов и настроек, как dsh-backup?** Да: **Настройки → Composer Plus → Резервное копирование → Создать копию сейчас**. Он записывает архив того же формата в `~/.dsh/backups`. Переместите всю папку `~/Desktop/dsh-backups` (вместе с её папкой `vault/`, где dsh-backup хранит секреты) в `~/.dsh/backups`, пока dsh закрыт, как описано в [ограничениях резервного копирования](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/limits/ru.md): тогда архивы dsh-backup тоже показываются и восстанавливаются. Затем удалите dsh-backup: он архивирует всю домашнюю папку dsh, поэтому его архивы содержали бы и каждый архив Composer Plus. Чтобы копии создавались по расписанию, включите **Автоматическое резервное копирование**.

**dsh больше не запускается. Как восстановить резервную копию?** Откройте папку резервных копий `~/.dsh/backups` (это скрытая папка: в Finder выберите Переход → Перейти к папке и введите `~/.dsh/backups`; в Windows введите `%USERPROFILE%\.dsh\backups` в адресной строке Проводника) и дважды щёлкните `Composer Plus Rescue.command` (Linux: `composer-plus-rescue.sh`, Windows: `Composer Plus Rescue.cmd`). Выберите `3) Restore a backup`, выберите копию и введите `RESTORE`. Это работает без dsh.

**Как перенести dsh на новый компьютер?** На старом: **Резервное копирование** → **Для другого компьютера** рядом с резервной копией. Скопируйте эту папку на новый компьютер, установите там dsh, выйдите из него, откройте `Composer Plus Rescue` в скопированной папке и выполните восстановление. Введите свои API-ключи заново (они остаются на старом компьютере).

**Чат не открывается после сбоя. Можно ли его исправить?** **Настройки → Composer Plus → Проверка журналов сеансов → Проверить журналы сеансов**. Повреждённый чат возвращается из самой новой резервной копии кнопкой **Исправить из резервных копий** (сообщения после этой резервной копии теряются).

**Как изменить порядок сообщений в очереди dsh?** Перетащите маркер ⠿ на сообщении в очереди или переведите на него фокус и нажмите `↑` / `↓`.

**Как исправить опечатку в сообщении в очереди?** Дважды щёлкните сообщение в очереди, измените текст и нажмите `Enter` (`Esc` отменяет). Сообщение остаётся на своём месте в очереди. Там же можно удалить его изображения и файлы или добавить новые.

**Как сразу убрать все точки непрочитанного в проекте?** Боковая панель → кнопка **…** проекта → **Отметить все как прочитанные**.

**Можно ли дать ссылку на одно сообщение в длинном чате?** Да: наведите указатель на сообщение и нажмите **🔗**. Отправьте ссылку в чате: в dsh 0.2.1 и новее щелчок по ней открывает чат на этом сообщении.

**Я откатил ход по ошибке. Можно его вернуть?** Да, кнопкой **Повторить** над полем ввода сразу после отката: она начинает новый чат с момента непосредственно перед откатом с теми же сообщениями, а после отката с вариантом **Чат и файлы** возвращает и файлы.

**Какой чат изменил этот файл?** Правая боковая панель → **Изменения** → **…** файла → **Чаты, которые изменили этот файл**. Нажмите на строку, чтобы открыть этот чат на запросе, который сделал изменение.

**Можно ли искать внутри одного длинного чата?** Да: нажмите `Cmd+F` на Mac (`Ctrl+F` в Windows и Linux) в чате. **Поиск в чате** подсвечивает каждое совпадение и переходит между ними по `Enter` и `Shift+Enter`.

**Как увидеть только файлы, которые изменил один чат?** Правая боковая панель → **Изменения** → **Этот чат**. Нажмите **␣**, чтобы скрыть изменения, которые состоят только из пробелов.

**Как запретить агенту запускать `npm publish` или `git push --force`?** **Настройки → Composer Plus → Заблокированные команды**: введите `npm publish`, выберите **блокировать** или **сначала спросить** и нажмите **Добавить**. Правило **блокировать** отклоняет команду, и агент спрашивает вас; правило **сначала спросить** каждый раз показывает карточку одобрения. «Защищённые файлы» охватывают файловые инструменты агента, а «Заблокированные команды» — его команды оболочки.

**Можно ли объяснить агенту, почему я отклонил вызов инструмента?** Да, с функцией **Отклонить с примечанием** (включена по умолчанию): нажмите **Отклонить с примечанием…** на карточке одобрения, напишите причину или что сделать вместо этого и нажмите **Отклонить**. Агент прочитает отказ и ваше примечание в том же ходе.

**Как передать агенту пароль или токен, не вводя его в чат?** С помощью функции **Ввод секрета** (включена по умолчанию): попросите агента использовать `request_secret` или дождитесь, когда он сам попросит. Введите значение в карточке в строке инструмента и нажмите **Сохранить**. Агент получает только путь к файлу со значением, а файл удаляется в конце хода. Субагент или чат, который работает над задачей, начатой или переданной Damon, не получает карточку: агент сообщает нужный секрет своему родительскому агенту, который спрашивает вас, или Damon, который спрашивает вас.

**Как процитировать сообщение целиком или частично?** **Цитата в ответе** Кнопка цитирования под вашим сообщением или готовым ответом ИИ вставляет весь текст в позицию курсора. Чтобы процитировать отрывок, выделите его и нажмите «Цитировать» или выберите «Копировать» либо «Цитировать» в контекстном меню.

**Почему колёсико прокручивает список вместо изменения масштаба?** Прокрутите длинный список, чтобы увидеть остальные карточки. Чтобы изменить масштаб, крутите колёсико над фоном или нажимайте + и −.

**Как показать агенту точные строки файла?** Откройте файл на правой боковой панели (**Файлы рабочей области**), выделите строки и нажмите **Цитировать** над выделением (**Цитата из предпросмотра файла**, включена по умолчанию). В поле ввода попадут путь и номера строк (например, `src/login.js:2-3`) и сами строки как блок кода; напишите свой вопрос ниже.

**Можно ли спросить что-то, пока агент работает, не останавливая его?** Напишите вопрос и нажмите **Спросить в побочном чате** в поле ввода (**Побочный чат**, включено по умолчанию). Копия чата только для чтения ответит, а чат продолжит работу. В побочном чате **Вернуть** помещает ответ в поле ввода чата.

**Как сказать агенту, что изменить в его diff?** В разделе **Панель изменений** откройте diff файла, нажмите **+** у строки и напишите заметку (**Заметки к diff**, включено по умолчанию). Затем нажмите **Отправить в поле ввода**: заметки попадут в поле ввода вместе с файлом, номерами строк и самими строками.

**Как сделать, чтобы автопроверка не спрашивала об одном и том же инструменте в одном чате?** Нажмите **Разрешить для этого чата** на карточке одобрения. Разрешение действует только для этого инструмента в этом чате, по умолчанию 1 час; отозвать его можно через значок в заголовке. Изменить время можно в **Настройки → Composer Plus → Разрешить для этого чата**.

**Я потерял iPhone. Как не дать ему подключаться к моему Mac?** Нажмите **Мобильное подключение** внизу слева на боковой панели и нажмите **Remove** рядом с этим iPhone. Его ключ сразу перестаёт работать; вернуться он сможет только после нового сопряжения, которое вы подтвердите на Mac.

**Как продолжить на этом Mac чат с другого моего Mac?** На другом Mac включите **Настройки → Composer Plus → Удалённые компьютеры** и **Разрешить другим компьютерам открывать этот Mac**, нажмите **Создать ссылку для сопряжения** и скопируйте ссылку (отправьте её себе, например через AirDrop или «Заметки»). На этом Mac тоже включите **Удалённые компьютеры**, выберите **Добавить компьютер…** в меню выбора на левой боковой панели (под названием приложения, над **Новый сеанс**), вставьте ссылку, введите **Имя** и нажмите **Подключить**. Затем нажмите **Одобрить** на другом Mac. После этого нажимайте на имя этого компьютера в меню выбора: он займёт это окно. Чтобы вернуться, нажмите **Этот Mac** в том же месте. Тем временем чаты этого Mac продолжают работать.

**Можно ли заблокировать Tether с помощью Face ID?** Да: в Tether включите «Settings → Privacy → Lock with Face ID». После этого Tether запрашивает Face ID (или код-пароль) при открытии и при возврате в приложение.

**Как показать на боковой панели dsh только проекты, с которыми я работал сегодня?** Боковая панель → параметры просмотра (значок с ползунками) → **Активные за последние 2 часа**. Выберите пункт ещё раз, чтобы показать все проекты.

**Как скопировать путь к папке проекта в dsh?** Правый щелчок по проекту на боковой панели → **Копировать путь**.

**Как закрепить проект вверху боковой панели dsh?** Правый щелчок по проекту на боковой панели → **Закрепить проект**. Каждый закреплённый проект виден выше всех незакреплённых проектов и групп (в режиме **Дерево рабочих областей** закреплённый проект внутри группы также остаётся первым в своей группе, а его верхняя копия носит имя группы). **Открепить проект** возвращает проект на его место. В dsh 0.2.0 и 0.2.1 откройте меню Composer Plus правой кнопкой мыши или сочетанием Shift+F10. Начиная с 0.2.2 используйте меню проекта dsh (также доступно через …). Если включена функция **Панель статуса ассистента**, у копии вверху тоже есть кнопка бесед проекта.

**Как свернуть сразу все проекты на боковой панели dsh?** Нажмите кнопку сворачивания рядом с параметрами просмотра (значок с ползунками). Она видна, пока открыт хотя бы один проект.

**Как получать уведомления macOS / Windows, когда задача dsh завершилась или ждёт одобрения?** Оставьте включёнными **Фоновые уведомления** (по умолчанию) и разрешите уведомления для DeepSeek Harness в настройках ОС.

**Может ли dsh сам открыть чат, который задаёт мне вопрос?** Да, с функцией **Открывать ожидающий чат при бездействии** (включена по умолчанию): когда чат ждёт ответа, одобрения или проверки плана, а вы не пользуетесь dsh 30 секунд, dsh открывает его. Чат, который завершил ход, который вы ещё не прочитали (зелёная точка), открывается так же, после оранжевых. Пока вы печатаете, прокручиваете или двигаете мышь, функция ждёт.

**Можно ли сразу перейти к следующему чату, который ждёт меня?** Да, с **Следующий ожидающий чат** (включено по умолчанию): нажмите `Cmd+Shift+E` (`Ctrl+Shift+E` в Windows и Linux) или кнопку с числом в заголовке боковой панели. Сначала идут чаты, которые задают вопрос или ждут одобрения, затем чаты, завершившие ход, который вы ещё не прочитали.

**Можно ли ответить на варианты агента одним нажатием?** Да, с **Кнопки вариантов** (включено по умолчанию): когда ответ заканчивается списком «Варианты», нажмите кнопку под ним. Она отправляет «Option N: …» как ваше сообщение. На карточке вопроса агента нажмите 1–9.

**Можно ли отправить фразу одобрения агента, не набирая её?** Да, с **Кнопка «Одобрить»** (включено по умолчанию): когда агенту нужно письменное одобрение, он пишет фразу в блоке `onay`. Нажмите **Одобрить** под ответом: точная фраза уходит как ваше сообщение, и автопроверка видит её от вас. В ответе может быть до пяти блоков `onay`. Если безопасных фраз две или больше, каждая — это флажок, сначала все отмечены; один щелчок отправляет только отмеченные фразы одним сообщением, каждая со своей строкой `onay-jetonu`. Всё сообщение вместе с токенами содержит не более 500 символов. Без отметок, при недопустимом выборе или превышении этого предела отправка отключается, а короткая заметка объясняет причину. Один безопасный блок сохраняет прежнюю кнопку. Развёртывание в рабочей среде, запись в рабочую базу данных или SAP, выпуск или публикация, удаление и сообщение человеку сохраняют собственный блок и кнопку. Правило группировки лексическое и намеренно широкое, поэтому сомнительная фраза тоже остаётся отдельной. Ограничение: локальный читатель токенов Автоматической проверки принимает в набранном человеческом сообщении только одну строку токена; сгенерированные токены не происходят из набранного человеком сообщения, поэтому принятие проверяющим не проверено и возможен ответ `NOT FOUND`.

**Как переключить интерфейс DeepSeek Harness на турецкий, испанский, японский…?** Настройки → Composer Plus → **Язык приложения**.

**Как пользоваться dsh с iPhone?** Соберите приложение Tether из `tether/ios` (Xcode), включите **Настройки → Composer Plus → Мобильное подключение (iPhone)**, нажмите **Мобильное подключение** внизу слева, отсканируйте QR-код (камерой iPhone или кнопкой **Scan code** в Tether), коснитесь **Connect** и нажмите **Approve**. Вне дома используйте Tailscale на обоих устройствах.

**Как сделать, чтобы Новый сеанс всегда открывался в одном проекте?** Настройки → Composer Plus → **Рабочая область по умолчанию для нового сеанса** → **Открывать «Новый сеанс» в** → выберите проект. «`+`» рядом с другим проектом по-прежнему открывает этот проект.

**Как работать над несколькими функциями одного проекта одновременно, каждой в своей ветке?** С функцией **Ветка для каждого чата**: на экране нового чата кнопка ветки по умолчанию показывает **Новая ветка**: отправьте первое сообщение. Каждый чат получает свою ветку и папку worktree, а также ваши `.env` и `node_modules`, если они перечислены в `.worktreeinclude`. Заголовок чата показывает, в какой ветке вы находитесь.

**Может ли боковая панель показывать каждую ветку проекта и переносить мой чат, когда агент создаёт ветку?** Да, с помощью **Ветки в дереве рабочих областей** (по умолчанию выключено): включите его в Настройки → Composer Plus, затем выберите в dsh **Параметры просмотра** → **Дерево рабочих областей**. Каждая ветка с worktree в `<project>/.worktrees/` показывается внутри своего проекта. Если вы попросите агента в папке проекта создать ветку и работать в ней, а в папке нет незакоммиченных изменений, чат сам перейдёт в эту ветку. Удалите папку ветки — и она уйдёт из списка; её чаты окажутся в **Без группы**.

**Можно ли отправить фото с iPhone?** Да. В чате Tether коснитесь **+** рядом с полем сообщения → Camera, Photos (до 4) или Paste image. Фотографии попадают в чат на Mac как вложения вашего сообщения, поэтому модель их видит.

**Может ли dsh выполнить следующую команду, не спрашивая модель снова?** Да, с помощью **Запланированные шаги** (по умолчанию включено): выключить функцию можно в Настройки → Composer Plus. Тогда модель может планировать следующие команды с условием, например «запусти тесты, если сборка прошла», и Composer Plus выполняет шаг без нового вызова модели, когда результат выполняет условие. Подтверждения и песочница остаются как есть.

**Может ли агент посреди задачи спросить более сильную модель?** Да, с помощью **Модель-советник** (по умолчанию выключено): включите её в Настройки → Composer Plus и выберите её **Модель**. Тогда агент может вызвать инструмент `advisor` в трудной точке решения; выбранная вами модель читает чат и отвечает в том же ходе. У каждого чата есть небольшое число обращений (по умолчанию 3).

**Откуда берётся турецкий навык и можно ли его удалить?** Из [yucezerey/turkish-anti-ai-skill](https://github.com/yucezerey/turkish-anti-ai-skill) на GitHub (MIT). Composer Plus устанавливает его, только пока **Язык приложения** — Türkçe, хранит только его файлы Markdown и не запускает ни одного его скрипта. Чтобы удалить его, выключите **Пакет навыка для турецкого** в Настройки → Composer Plus: навык и загруженная копия сразу удаляются.

**Как сообщить об ошибке в Composer Plus или попросить новую функцию?** Настройки → Composer Plus → **Сообщить о проблеме…** (или меню **…** чата → **Сообщить о проблеме с Composer Plus…**). Выберите тип, напишите описание на своём языке и нажмите **Написать черновик**. Проверьте черновик на английском, затем нажмите **Открыть issue**.

**Как агенту навести порядок в запутанном коде?** Введите `/untangle-codebase` в чате (**Распутать кодовую базу**, включено по умолчанию), при желании с областью, например `/untangle-codebase src/api`. Сначала агент перечисляет копии, скрытые связи, лишние обёртки, мёртвый код и особые случаи, затем исправляет их как цель и снова проверяет с помощью субагентов. Запускайте его в чате функции **Ветка для каждого чата**, чтобы работа осталась в отдельной ветке.

**Работает ли плагин с настольным приложением?** Да: Настройки → Плагины → **Добавить плагин** → `dsh-composer-plus`. Проверено на dsh 0.2.2-rc.5, 0.2.3-alpha.2, 0.2.3-alpha.3, 0.3.0-rc.2, 0.3.0-rc.5 и 0.4.0-alpha.1 (веб). Настольное приложение на этой версии не проверялось.

**Проверяет ли Composer Plus файлы инструкций моего проекта?** Да, с помощью **Проверка файлов инструкций** (по умолчанию выключена). Включите её в **Настройки → Composer Plus** и выберите проект. Она читает корневые файлы `AGENTS.md`, `CLAUDE.md`, `AGENTS.local.md` и `CLAUDE.local.md`, не выполняя ни одной упомянутой в них команды. Она сообщает об отсутствующих скриптах npm/pnpm/yarn/bun, отсутствующих относительных путях в блоках кода, мёртвых относительных импортах, файлах длиннее 200 строк, общем необработанном размере UTF-8 больше лимита проекта DSH 65 536 байт и строках `@path`, которые DSH игнорирует. Ограничения: она читает только эти четыре корневых файла. Символическая ссылка читается, только если её цель — обычный файл внутри проекта; остальные символические ссылки и FIFO пропускаются. Проверяются только относительные пути и скрипты, объявленные в `package.json`; неопределимые пути и команды не сообщаются. Только для настольного приложения, только чтение.

**Может ли Composer Plus предупредить, когда правило или файл инструкций исчез?** Да, с помощью **Предупреждение о потерянных правилах** (по умолчанию включено). В **Настройки → Composer Plus** откройте **Предупреждение о потерянных правилах** и выберите проект. Он только сравнивает последний коммит с текущими файлами в режиме чтения и предупреждает, когда файл `AGENTS.md` или `CLAUDE.md` из HEAD теперь отсутствует или правило allow/ask/deny в `.claude/settings.json` либо `.claude/settings.local.json` отсутствует или ослаблено. Выключите переключатель этой строки, чтобы остановить проверку; сохранённый выбор остаётся после перезагрузки. Ограничения: более старые коммиты и другие ветки не проверяются; правила сравниваются только по тексту и строгости; папка без читаемой истории git показывает примечание, а не предупреждение. Только для настольного приложения.

**Блокирует ли Composer Plus слияние, если ревью не прошло?** Да, с помощью **Блокировка ревью** (по умолчанию выключена). Включите её в **Настройки → Composer Plus**. В чате, задача которого содержит строку слияния after_review, Host записывает дерево проекта до и после каждого прямого запуска субагента-ревьюера и читает его итоговый вердикт. Слияние или push в main выполняются только тогда, когда ревьюер не изменил ни одного файла и дал ясный вердикт (фраза review-guard об отсутствии находок, строки находок review-guard или `Verdict: ready`). Иначе команда отклоняется до запуска, модель читает причину и завершает ход, а второй раунд ревью не начинается. Выключите переключатель этой строки, чтобы снова разрешить ту же команду. Ограничения: она видит только файлы, видимые git в папке ревьюера, поэтому правка во внешнем редакторе вне git (например, игнорируемый файл) не учитывается; псевдоним git, переменная оболочки, другой инструмент или API либо форма команды, которую не разбирает текстовый анализатор, могут обойти проверку текста команды. Учитываются только прямые запуски субагента after_review, начатые при включённом переключателе; слияния и push в другие ветки и слияния через другую программу не проверяются. Только для настольного приложения.

**Может ли Composer Plus запустить тест моего проекта перед слиянием в main?** Да, с помощью **Тестовый барьер** (по умолчанию выключен). Включите его в **Настройки → Composer Plus**. Прежде чем чат или его субагент сделает merge или push в `main` или `master`, Host запускает тестовую команду проекта в чистом рабочем дереве ровно с теми же файлами. Слияние выполняется только после успешного теста, а чат показывает команду и код выхода. Там у каждого проекта есть своя тестовая команда, лимит времени и параметр **Merge без теста**. Проект без тестовой команды не может попасть в main, пока вы не зададите что-то одно. Ограничения: он читает только вызовы bash и pwsh на этом компьютере, поэтому не видит слияние через другую программу, SSH или на github.com.

## Разработка

Снимки экрана создаются заново в одноразовом dsh с фальшивой моделью и выдуманными демо-проектами (`acme-web`, `weather-cli`, `docs-site`), поэтому в них нет реальных данных. Миниатюры функций лежат в `assets/features/` (входят в пакет и показываются в настройках); картинки только для README лежат в `docs/images/` (не входят в npm-пакет):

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

**Правило для новых функций:** каждая строка функции в Настройки → Composer Plus показывает снимок экрана. Добавьте id функции в `SHOT_OF` в `client.js` и в `SHOTS` в `index.js` и включите в пакет `assets/features/<id>.webp` (снимок из одноразового демо-dsh с английским интерфейсом, около 60 КБ или меньше). Добавьте функцию с тем же изображением в `docs/features.json` и запустите `npm run build:readme`: он записывает страницы функций `docs/features/<id>.md`, список функций в `README.md` и в каждом переведённом `README.<id>.md`, а также список в `llms.txt`. `test/shots.test.mjs` завершается ошибкой, если у функции нет снимка экрана, а `test/browser-settings-shots.mjs` проверяет настоящую страницу настроек. Полный список проверок для каждого изменения находится в [AGENTS.md](AGENTS.md).

Тесты запускают настоящий `client.js` с фальшивым React/DOM и настоящий `index.js` (Host-часть) с временным репозиторием git. Тесты шлюза Tether (`test/tether-gateway.test.mjs`) используют имитацию хоста dsh и настоящий TLS-шлюз. Приложение для iPhone находится в `tether/ios` (см. [tether/README.md](tether/README.md) и [tether/AGENTS.md](tether/AGENTS.md)). Каждый маршрут Host, его запрос и то, может ли Tether его вызвать, перечислены в [docs/ROUTES.md](docs/ROUTES.md). `PLAYWRIGHT=… node test/browser-history.mjs <dsh lib/bin.js>` проверяет историю ввода в настоящем браузере с одноразовым `dsh web`, у которого свой `DSH_HOME`; с адресом запущенного `dsh web` (`'<dsh web URL with ?token=…>'`) он проверяет только шаг с включённой функцией.

Языковые пакеты — это JSON-файлы только с данными в `locales/<id>.json`. `npm run build:locales` встраивает их в единственную клиентскую точку входа (без сервиса перевода и без загрузки во время работы). `npm test` проверяет, что каждый пакет покрывает все ключи и сохраняет те же подстановки и переносы строк, а также проверяет работу системного языка и ручного выбора. Для изолированных проверок в настоящем приложении с локально установленным Playwright:

```sh
PLAYWRIGHT=/path/to/playwright node test/browser-language.mjs /path/to/dsh/lib/bin.js
```

## License

MIT

`assets/skills/untangle-codebase/SKILL.md` — это навык `untangle-codebase` из [caldoai/skills](https://github.com/caldoai/skills), © 2026 Maze, лицензия MIT ([его лицензия](assets/skills/untangle-codebase/LICENSE)).

Защита хранит ограниченное число хешей результатов и позиций строк. Подсказка о перекрытии не блокирует задачу; отказ возможен только для одинаковых вызовов с неизменными результатами. Неизвестные формы команд сравниваются точно. Защита не доказывает завершение и не обнаруживает все смысловые циклы.
