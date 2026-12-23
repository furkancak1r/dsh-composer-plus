# dsh-composer-plus — Composer Plus para DeepSeek Harness

<div align="center">

[![npm](https://img.shields.io/npm/v/dsh-composer-plus)](https://www.npmjs.com/package/dsh-composer-plus)
[![test](https://github.com/furkancak1r/dsh-composer-plus/actions/workflows/test.yml/badge.svg)](https://github.com/furkancak1r/dsh-composer-plus/actions/workflows/test.yml)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

[English](README.md) · [中文](README.zh.md) · [Türkçe](README.tr.md) · **Español** · [Português (Brasil)](README.pt-BR.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Bahasa Indonesia](README.id.md) · [Tiếng Việt](README.vi.md) · [हिन्दी](README.hi.md)

Esta es una traducción. La versión de referencia es el [README.md](README.md) en inglés.

Mejoras de comodidad al estilo de Codex para la interfaz de escritorio y web de [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (dsh): un panel de cambios, ideas de funciones en tarjetas que se deslizan, búsqueda en el texto de los mensajes desde la barra lateral, revertir turnos con restauración de archivos, eliminar chats a la Papelera, el nombre del proyecto debajo del editor, el estado del proyecto en la barra lateral, historial de entrada, un atajo para el modo plan, Continuar con un clic, reanudar los chats en ejecución tras un reinicio, arrastrar y soltar en la cola, enlaces directos a sesiones, exportar el chat como Markdown, permisos de la revisión automática por chat, notificaciones en segundo plano, acceso desde el iPhone con la app Tether y actualizaciones automáticas.

**En una línea:** un único plugin de DeepSeek Harness (npm `dsh-composer-plus`, que aparece como **Composer Plus** en Configuración → Plugins) que añade un panel de cambios de git, tarjetas de ideas de funciones al estilo de Tinder, una búsqueda en la barra lateral que también encuentra palabras dentro de los mensajes, la reversión de turnos con ↶ (solo el chat, o el chat y los archivos), Eliminar chat, el nombre del proyecto debajo del editor, el historial de entrada con ↑/↓, un interruptor de `/plan` con Shift+Tab, ▶ Continuar con un clic, Reanudar tras reiniciar, reordenar la cola arrastrando y soltando, Copiar enlace de sesión, Exportar como Markdown, “Permitir en este chat” para la revisión automática, notificaciones en segundo plano, acceso desde el iPhone (Conexión móvil, app Tether), 11 idiomas adicionales para la interfaz y actualizaciones automáticas.

<p align="center"><img src="docs/images/hero.webp" width="820" alt="DeepSeek Harness con Composer Plus: el proyecto en ejecución muestra un indicador de carga en la barra lateral y el panel de cambios muestra un diff de git"></p>
<p align="center"><img src="docs/images/damon.webp" width="820" alt="Chat de Damon con su panel de estado (datos de demostración)"></p>

</div>

<!-- BEGIN GENERATED CONTENTS: the links follow the headings of this file; run npm run build:readme -->

## Contenido

- [Instalación](#instalación)
- [Funciones](#funciones)
- [Configuración](#configuración)
- [Atajos de teclado](#atajos-de-teclado)
- [Compatibilidad](#compatibilidad)
- [Privacidad y seguridad](#privacidad-y-seguridad)
- [Solución de problemas](#solución-de-problemas)
- [Límites](#límites)
- [Preguntas frecuentes](#preguntas-frecuentes)
- [Desarrollo](#desarrollo)
- [License](#license)

<!-- END GENERATED CONTENTS -->

Plugin comunitario no oficial. La comprobación de actualizaciones hace llamadas de red (las versiones publicadas en GitHub y el registro de npm). Desactiva **Actualizaciones automáticas** para que no se hagan al iniciar. **Paquete de skill en turco** (activado por defecto) descarga turkish-anti-ai-skill de GitHub y busca una versión nueva una vez al día, solo mientras **Idioma de la aplicación** es Türkçe; desactívalo en **Configuración → Composer Plus** para detener estas llamadas. **Ideas de funciones** llama al modelo de tu propio chat solo cuando haces clic en **Sugerir funciones**. **Predicción del siguiente mensaje** (activada de forma predeterminada) llama al modelo elegido en Configuración (el predeterminado de dsh, salvo que elijas otro) una vez después de cada turno terminado, sin ningún clic. Desactívala en **Configuración → Composer Plus** para detener estas llamadas. **Completar al escribir** (desactivado de forma predeterminada) llama al modelo elegido para esta función (de forma predeterminada, el de la predicción) en cada pausa mientras escribes, después de que lo actives. **Mejorar prompt** solo llama a un modelo cuando haces clic en su varita mágica. **Tablero de tareas** llama una vez al modelo del chat nuevo para las etiquetas de cada tarea que inicias en el tablero. Con su ajuste **Resumen con IA** (el predeterminado es **Rápido (sin IA)**), también llama al modelo de un chat en curso para una breve nota de progreso mientras miras el progreso de esa tarea en el tablero o en Tether. **Comprobación del objetivo** (activada de forma predeterminada) llama a un modelo una vez cada vez que el agente marca un `/goal` como completado en una ronda automática. **Conexión móvil** (desactivada de forma predeterminada) acepta conexiones del iPhone desde tu red local o tu tailnet solo después de que la actives.

## Instalación

**App de escritorio:** Configuración → Plugins → **Añadir plugin** → escribe `dsh-composer-plus` → **Activar ahora**.
También puedes pegar `https://github.com/furkancak1r/dsh-composer-plus` en lugar del nombre de npm.

**Perfil web / CLI:**

```sh
dsh plugin --profile web add dsh-composer-plus
```

Después, reinicia dsh. (La CLI no puede instalar en el perfil de escritorio: de eso se encarga la app).

> El pnpm de dsh omite las versiones publicadas hace menos de 24 horas. Justo después de una versión nueva, añade la versión: `dsh-composer-plus@1.53.0`.

## Funciones

<!-- BEGIN GENERATED FEATURES: edit docs/features.json, then run npm run build:readme -->

- <a id="feature-changespanel"></a>[Panel de cambios](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-changespanel)
- <a id="feature-featureideas"></a>[Ideas de funciones](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-featureideas)
- <a id="feature-contentsearch"></a>[Búsqueda en el contenido](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-contentsearch)
- <a id="feature-turnrollback"></a>[Revertir turno](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-turnrollback)
- <a id="feature-deletechat"></a>[Eliminar chat](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-deletechat)
- <a id="feature-projectname"></a>[Nombre del proyecto en el compositor](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-projectname)
- <a id="feature-inputhistory"></a>[Historial de entrada](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-inputhistory)
- <a id="feature-plantoggle"></a>[Modo plan con Shift+Tab](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-plantoggle)
- <a id="feature-keepfocus"></a>[Mantener el foco en el editor](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-keepfocus)
- <a id="feature-longpaste"></a>[Pegado largo como archivo](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-longpaste)
- <a id="feature-questionfit"></a>[Ajustar la tarjeta de pregunta a la ventana](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-questionfit)
- <a id="feature-headerfit"></a>[Ajustar la cabecera del chat a la ventana](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-headerfit)
- <a id="feature-windowsize"></a>[Recordar el tamaño de la ventana](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-windowsize)
- <a id="feature-codextheme"></a>[Tema oscuro Codex](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-codextheme)
- <a id="feature-lightspinners"></a>[Indicadores de ejecución ligeros](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-lightspinners)
- <a id="feature-uimotion"></a>[Animaciones de la interfaz](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-uimotion)
- <a id="feature-subagentrunning"></a>[Subagentes en ejecución en la cabecera del chat](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-subagentrunning)
- <a id="feature-continuebutton"></a>[Continuar con un clic](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-continuebutton)
- <a id="feature-resumeafterrestart"></a>[Reanudar tras reiniciar](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-resumeafterrestart)
- <a id="feature-outageresume"></a>[Reanudar tras una caída de AIProxy](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-outageresume)
- <a id="feature-queuereorder"></a>[Arrastrar y soltar en la cola](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-queuereorder)
- <a id="feature-queueedit"></a>[Editar el mensaje en cola en su sitio](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-queueedit)
- <a id="feature-stopsendfirst"></a>[Prioridad al mensaje enviado tras Detener](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-stopsendfirst)
- <a id="feature-copydeeplink"></a>[Copiar enlace de sesión](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-copydeeplink)
- <a id="feature-copymessagelink"></a>[Copiar enlace del mensaje](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-copymessagelink)
- <a id="feature-exportmarkdown"></a>[Exportar chat como Markdown](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-exportmarkdown)
- <a id="feature-copyprojectpath"></a>[Copiar ruta del proyecto](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-copyprojectpath)
- <a id="feature-projectpin"></a>[Fijar proyectos](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-projectpin)
- <a id="feature-projectpicker"></a>[Búsqueda de proyectos en un chat nuevo](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-projectpicker)
- <a id="feature-defaultworkspace"></a>[Espacio de trabajo predeterminado para Nueva sesión](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-defaultworkspace)
- <a id="feature-findinchat"></a>[Buscar en el chat](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-findinchat)
- <a id="feature-worktreechats"></a>[Una rama por chat](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-worktreechats)
- <a id="feature-mergedworktreecleanup"></a>[Limpiar árboles de trabajo fusionados](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-mergedworktreecleanup)
- <a id="feature-branchtree"></a>[Ramas en el árbol de espacios de trabajo](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-branchtree)
- <a id="feature-nextprediction"></a>[Predicción del siguiente mensaje](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-nextprediction)
- <a id="feature-typingcompletion"></a>[Completar al escribir](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-typingcompletion)
- <a id="feature-promptimprove"></a>[Mejorar prompt](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-promptimprove)
- <a id="feature-goalcheck"></a>[Comprobación del objetivo](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-goalcheck)
- <a id="feature-goalcontinue"></a>[Continuación de objetivo](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-goalcontinue)
- <a id="feature-handoffchat"></a>[Continuar en un chat nuevo](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-handoffchat)
- <a id="feature-contextbreakdown"></a>[Desglose del contexto](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-contextbreakdown)
- <a id="feature-plannedsteps"></a>[Pasos planificados](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-plannedsteps)
- <a id="feature-advisor"></a>[Modelo asesor](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-advisor)
- <a id="feature-turkishskill"></a>[Paquete de skill en turco](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-turkishskill)
- <a id="feature-untanglecodebase"></a>[Desenredar el código](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-untanglecodebase)
- <a id="feature-protectedfiles"></a>[Archivos protegidos](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-protectedfiles)
- <a id="feature-blockedcommands"></a>[Comandos bloqueados](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-blockedcommands)
- <a id="feature-taskboard"></a>[Tablero de tareas](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-taskboard)
- <a id="feature-pdos"></a>[Hoy y tareas](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-pdos)
- <a id="feature-watchers"></a>[Monitores](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-watchers)
- <a id="feature-durablejobs"></a>[Trabajos persistentes](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-durablejobs)
- <a id="feature-loginrunner"></a>[Iniciar dsh al iniciar sesión](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-loginrunner)
- <a id="feature-virtualmemory"></a>[Memoria virtual de Damon](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-virtualmemory)
- <a id="feature-assistant"></a>[Asistente](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-assistant)
- <a id="feature-assistantapart"></a>[Asistente separado de los chats](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-assistantapart)
- <a id="feature-assistantchatview"></a>[Solo mensajes en el Asistente](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-assistantchatview)
- <a id="feature-assistantcallouts"></a>[Recuadros del asistente](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-assistantcallouts)
- <a id="feature-assistantfree"></a>[Asistente siempre libre](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-assistantfree)
- <a id="feature-assistantnotify"></a>[Avisos de chats en el Asistente](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-assistantnotify)
- <a id="feature-assistanttodos"></a>[Panel de estado del Asistente](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-assistanttodos)
- <a id="feature-assistantautoqueue"></a>[Revisión automática de la cola](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-assistantautoqueue)
- <a id="feature-assistantreplycards"></a>[Tarjetas de respuesta del asistente](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-assistantreplycards)
- <a id="feature-projectmemory"></a>[Memoria del proyecto](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-projectmemory)
- <a id="feature-memoryhistory"></a>[Historial de versiones de la memoria](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-memoryhistory)
- <a id="feature-memoryexport"></a>[Exportar la memoria a AGENTS.md](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-memoryexport)
- <a id="feature-memorysource"></a>[Enlace de origen de las notas de memoria](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-memorysource)
- <a id="feature-memorycopy"></a>[Copiar la memoria a otro proyecto](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-memorycopy)
- <a id="feature-memorystale"></a>[Buscar notas de memoria obsoletas](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-memorystale)
- <a id="feature-memoryperchat"></a>[No usar la memoria en este chat](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-memoryperchat)
- <a id="feature-memorysuggest"></a>[Sugerencias automáticas de memoria](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-memorysuggest)
- <a id="feature-allowforchat"></a>[Permitir en este chat](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-allowforchat)
- <a id="feature-rejectnote"></a>[Rechazar con nota](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-rejectnote)
- <a id="feature-secretinput"></a>[Entrada secreta](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-secretinput)
- <a id="feature-quotereply"></a>[Citar en la respuesta](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-quotereply)
- <a id="feature-previewquote"></a>[Citar desde la vista previa del archivo](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-previewquote)
- <a id="feature-sidechat"></a>[Chat lateral](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-sidechat)
- <a id="feature-diffcomments"></a>[Notas del diff](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-diffcomments)
- <a id="feature-projectstatus"></a>[Estado del proyecto](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-projectstatus)
- <a id="feature-sessionbranch"></a>[Rama de Git en las filas de chat](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-sessionbranch)
- <a id="feature-markprojectread"></a>[Marcar todo como leído](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-markprojectread)
- <a id="feature-activeprojectsfirst"></a>[Proyectos activos primero](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-activeprojectsfirst)
- <a id="feature-recentprojects"></a>[Filtro de proyectos recientes](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-recentprojects)
- <a id="feature-collapseprojects"></a>[Contraer todos los proyectos](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-collapseprojects)
- <a id="feature-statusorder"></a>[Ordenar por estado](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-statusorder)
- <a id="feature-notifications"></a>[Notificaciones en segundo plano](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-notifications)
- <a id="feature-idleswitch"></a>[Abrir el chat en espera si estás inactivo](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-idleswitch)
- <a id="feature-nextwaiting"></a>[Siguiente chat en espera](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-nextwaiting)
- <a id="feature-optionpicks"></a>[Botones de opciones](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-optionpicks)
- <a id="feature-approvebutton"></a>[Botón Aprobar](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-approvebutton)
- <a id="feature-language"></a>[Idioma de la aplicación](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-language)
- <a id="feature-mobileconnect"></a>[Conexión móvil (iPhone)](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-mobileconnect)
- <a id="feature-remotecomputers"></a>[Equipos remotos](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-remotecomputers)
- <a id="feature-autoupdate"></a>[Actualizaciones automáticas](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-autoupdate)
- <a id="feature-featurefilter"></a>[Filtro activadas/desactivadas](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-featurefilter)
- <a id="feature-categoryfilter"></a>[Filtro por categoría](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-categoryfilter)
- <a id="feature-issuereport"></a>[Informar de un problema](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-issuereport)
- <a id="feature-backup"></a>[Copia de seguridad](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-backup)
- <a id="feature-autobackup"></a>[Copia de seguridad automática](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-autobackup)
- <a id="feature-sessiondoctor"></a>[Comprobación de registros de sesión](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-sessiondoctor)
- <a id="feature-rescueconsole"></a>[Consola de rescate](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-rescueconsole)
- <a id="feature-agentprofiles"></a>[Perfiles de agente](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-agentprofiles)
- <a id="feature-auditlog"></a>[Registro de auditoría de acciones](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-auditlog)
- <a id="feature-diagnostics"></a>[Diagnóstico](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-diagnostics)
- <a id="feature-turnduration"></a>[Duración de la respuesta](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md#feature-turnduration)

<!-- END GENERATED FEATURES -->

Los botones, la información emergente, los avisos y las notificaciones siguen el idioma elegido en dsh (consulta Idioma de la aplicación más abajo).

## Configuración

Cada función se puede activar o desactivar por separado en **Configuración → Composer Plus** de dsh. Cada fila tiene una captura pequeña: pasa el puntero por encima para ver una vista previa más grande, o haz clic para abrirla a tamaño completo (`Esc` la cierra). El cuadro **Buscar funciones** de la parte superior filtra la página por nombre o descripción (en cualquier idioma, sin distinguir mayúsculas ni acentos); `Esc` lo vacía. A su lado, **Todas**, **Activadas** y **Desactivadas** muestran todas las funciones, solo las activadas o solo las desactivadas (desactiva **Filtro activadas/desactivadas** para ocultarlos). Después, el menú **Categoría** muestra solo las funciones de una parte de dsh, por ejemplo **Compositor y cola** (desactiva **Filtro por categoría** para ocultarlo). Cada fila tiene un interruptor y una breve descripción. El pequeño **?** junto al nombre de una fila abre la fila de esa función en la [página de funciones](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/es.md) del idioma de la interfaz de dsh. Los cambios se aplican de inmediato, sin reiniciar, y se recuerdan en ese dispositivo. Todo está activado de forma predeterminada, salvo estas 13 funciones: **Conexión móvil (iPhone)**, **Equipos remotos**, **Completar al escribir**, **Ramas en el árbol de espacios de trabajo**, **Copia de seguridad automática**, **Modelo asesor**, **Tema oscuro Codex**, **Pegado largo como archivo**, **Iniciar dsh al iniciar sesión**, **Limpiar árboles de trabajo fusionados**, **Perfiles de agente**, **Registro de auditoría de acciones** y **Diagnóstico**. Si desactivas una, sigue desactivada. El Host de dsh guarda el interruptor de cada función cuyo trabajo se ejecuta en el Host, así que ese interruptor se aplica a todas las ventanas y se mantiene tras un reinicio. El Host también guarda el **Modelo** elegido para **Predicción del siguiente mensaje**, el de **Completar al escribir** (por defecto **Igual que la predicción del siguiente mensaje**), el de **Mejorar prompt**, el de **Comprobación del objetivo** (ambos por defecto **Igual que el modelo del chat**) y el **Límite de tiempo** de **Permitir en este chat** (1 hora por defecto). **Búsqueda en el contenido** solo cambia después de reiniciar dsh (dsh la lee al iniciar); hasta entonces, su fila dice **Reinicia dsh para aplicar este cambio.**

<p align="center"><img src="docs/images/settings.webp" width="720" alt="Configuración → Composer Plus: búsqueda de funciones, selector de idioma, fila de actualizaciones y un interruptor por función, con una vista previa de la captura al pasar el puntero"></p>

### Idioma de la aplicación

Abre **Configuración → Composer Plus → Idioma de la aplicación** y elige **Idioma del sistema** o uno de los 13 idiomas:

English · 中文 · Türkçe · Español · Português (Brasil) · Français · Deutsch · Русский · 日本語 · 한국어 · Bahasa Indonesia · Tiếng Việt · हिन्दी

<p align="center"><img src="docs/images/language-tr.webp" width="720" alt="Interfaz de DeepSeek Harness cambiada a Türkçe"></p>

Toda la app cambia de inmediato. La elección es la propia preferencia guardada de dsh, `locale.preference` (la misma que General → Idioma), así que se mantiene tras los reinicios. **Idioma del sistema** borra esa elección: la app de escritorio sigue el idioma del sistema operativo, la interfaz web sigue el idioma del navegador, y un idioma no compatible pasa a inglés. Instalar el plugin nunca cambia un idioma que ya elegiste.

Cada paquete tiene 6576 textos: todos los textos de la interfaz de dsh `0.2.2-rc.5`, `0.2.3-alpha.2` y `0.2.3-alpha.3` (chats, barra lateral, configuración, aprobaciones, recordatorios, vistas previas de archivos, gestor de plugins, mercado de plugins), los controles propios del plugin y el popular plugin [dsh-rewind](https://github.com/SiriLee/dsh-rewind). No se traducen: tus mensajes, la salida del modelo, el código, los nombres de los comandos de barra (`/plan`, `/compact`), las etiquetas que pertenecen al proveedor, como el nivel de razonamiento `High`, los textos de otros plugins, ni los menús nativos y los diálogos de actualización de la app de escritorio (dsh solo los incluye en inglés y chino). Los textos que añada una versión más nueva de dsh aparecen en inglés hasta que se actualicen los paquetes. Si otro plugin ya ofrece un idioma, ese plugin lo mantiene. Desde dsh 0.2.2, dsh incluye por sí mismo 日本語, Español, Français, Deutsch y Русский: en estos idiomas se usan los textos propios de dsh y el paquete solo añade los textos del plugin (Português (Brasil) sigue siendo un idioma aparte junto al Português de dsh).

## Atajos de teclado

| Tecla | Dónde | Acción |
|---|---|---|
| `↑` / `↓` | editor vacío | mensaje enviado anterior / siguiente |
| `Shift+Tab` | editor | añadir o quitar `/plan `, o salir del modo plan |
| `↑` / `↓` | asa de la cola con el foco | mover el mensaje en cola |
| `Esc` | mientras arrastras | cancelar el movimiento |
| `→` / `←` | página Ideas de funciones | crear / omitir la tarjeta superior |
| `↓` | página Ideas de funciones | guardar la tarjeta superior en la lista Después del proyecto |
| `↑` | página Ideas de funciones | crear ahora la tarjeta superior, sin plan |
| `Z` | página Ideas de funciones | recuperar la última tarjeta omitida |
| `Enter` | menú de proyectos de un chat nuevo, cuadro de búsqueda | elegir la primera coincidencia |
| `↑` / `↓` | menú de proyectos de un chat nuevo | moverse por los proyectos que se muestran |
| `Esc` | menú de proyectos de un chat nuevo, cuadro de búsqueda | borrar la búsqueda (púlsala otra vez para cerrar el menú) |
| `Tab` | editor vacío con una predicción | poner la predicción en el editor |
| `Tab` | compleción gris tras el cursor | añadir la compleción al mensaje |
| `Esc` | editor vacío con una predicción | ocultar la predicción |
| `Cmd/Ctrl+Z` | editor, después de **Mejorar prompt** | recuperar el texto que escribiste |
| `Esc` | editor, mientras **Mejorar prompt** trabaja | cancelar la mejora |
| `Enter` / `Esc` | editor del mensaje en cola | guardar / cancelar la edición |
| `Cmd+F` en un Mac, `Ctrl+F` en Windows y Linux | chat abierto | abrir **Buscar en el chat** |
| `Enter` / `Shift+Enter`, `↓` / `↑` | cuadro de **Buscar en el chat** | coincidencia siguiente / anterior |
| `Esc` | cuadro de **Buscar en el chat** | cerrar el cuadro |
| `Cmd+Shift+E` en Mac, `Ctrl+Shift+E` en Windows y Linux | en cualquier lugar de dsh | abrir el **Siguiente chat en espera** (se cambia en la página de atajos de teclado de dsh) |
| `Cmd+Shift+K` en Mac, `Ctrl+Shift+K` en Windows y Linux | en cualquier lugar de dsh | abrir el **Tablero de tareas** (se cambia en la página de atajos de teclado de dsh) |
| `1`–`9` | tarjeta de pregunta de dsh, no en su campo de respuesta | elegir esa opción (**Botones de opciones**) |

Un menú `/` o `@` abierto se queda con estas teclas.

## Compatibilidad

Probado en dsh `0.2.2-rc.5`, `0.2.3-alpha.2` y `0.2.3-alpha.3` (web). La app de escritorio no se probó en esta versión. La CI ejecuta las pruebas en cada push. En `0.2.3-alpha.2` y `0.2.3-alpha.3` aún fallan tres pruebas de navegador que pasan en `0.2.2-rc.5`: el salto a un enlace de mensaje en un chat creado con Rehacer, la prueba de las tarjetas de tareas descartadas y la prueba de copia de la página de equipos remotos (dsh 0.2.3 cambió su código de copia y la prueba no lo encuentra). En la ejecución completa en `0.2.3-alpha.3` (2026-12-01, antes de la fusión de la versión 1.36.0) pasaron 70 de 87 pruebas de navegador; las otras 13 pruebas que fallaron también fallaron en `0.2.2-rc.5` (2026-11-30).

## Privacidad y seguridad

- **Continuar:** el endpoint local autenticado solo reanuda el último turno interrumpido, rechaza las peticiones obsoletas o duplicadas y mantiene los hooks de aprobación existentes. No envía un nuevo mensaje del usuario.
- **Reanudar tras reiniciar:** activada de forma predeterminada. Desactívala en **Configuración → Composer Plus**. La parte Host solo guarda los ids de los chats y sus horas de inicio en `$DSH_HOME/storages/dsh-composer-plus/resume.json` (permisos solo para el propietario), y nada sale de tu equipo. Solo continúa un chat cuando el propio registro de dsh indica que fue dsh (no tú) quien detuvo su último turno. Las aprobaciones y la revisión automática se aplican al turno continuado como siempre.

- **Panel de cambios:** git se ejecuta en modo de solo lectura en tu equipo, en la carpeta del propio chat, a través del canal `/api` autenticado de dsh. Nunca hace commits, nunca prepara archivos ni ejecuta fetch, y solo muestra las rutas que el propio git listó. El árbol lista hasta 1000 ramas locales y remotas y muestra los 300 commits más recientes de una rama: su línea de primer padre, así que un commit de merge representa los commits que trajo. Nunca cambia de rama (checkout). **Este chat** lee el registro propio del chat para saber qué archivos escribieron sus herramientas de archivos, y los compara con la instantánea de Revertir turno del chat en una carpeta temporal que se elimina al momento; no escribe nada en tu repositorio ni en el almacén de instantáneas.
- **Ideas de funciones:** no se ejecuta nada hasta que haces clic en **Sugerir funciones**. Entonces la parte Host lee solo la carpeta del propio chat (el navegador nunca envía una ruta): los nombres de las entradas del nivel superior, los primeros 6 kB del README, de AGENTS.md y del manifiesto (`package.json`, `pyproject.toml`, `Cargo.toml`, `go.mod`, …), un esquema del resto del README (títulos, filas de tablas, elementos de listas; 6 kB como máximo) y los títulos de los commits más recientes (`git log --format=%s`, 6 kB como máximo), con un máximo de 28 kB en total. Omite `.env*`, los archivos de claves y carpetas como `node_modules`, y solo lee archivos normales que estén dentro de la carpeta: omite los enlaces simbólicos que apuntan fuera de la carpeta, los FIFO y los dispositivos. Este resumen va al modelo que usa el chat, con los ajustes de proveedor propios de dsh, en una sola petición; no se añade a ningún chat. No se escribe nada en el proyecto. Una idea deslizada a la derecha inicia un nuevo chat en modo plan, así que las aprobaciones y la revisión del plan se aplican como siempre. **Crear ahora** inicia el chat sin modo plan: el modelo puede cambiar archivos enseguida, con las aprobaciones habituales del chat y la revisión automática. Las ideas guardadas para después (título, resumen, motivo, esfuerzo) se guardan junto con la ruta de la carpeta del proyecto en `storages/dsh-composer-plus/later.json`, dentro del directorio home de dsh (archivo solo para el propietario); nada va al proyecto. El historial de ideas sugeridas (título, resumen, motivo, esfuerzo, fecha, si se inició) se guarda de la misma forma en `storages/dsh-composer-plus/idea-history.json`, como máximo 200 por proyecto (las más antiguas salen primero); sus títulos van al modelo con el siguiente **Sugerir funciones** u **Obtener sugerencias** de ese proyecto. La página **Obtener sugerencias** envía el mismo resumen del mismo modo, solo cuando haces clic en **Obtener sugerencias**.
- **Búsqueda en el contenido:** ningún código nuevo busca en tus chats: el plugin solo activa el índice de mensajes propio de dsh (SQLite FTS5, `dsh-session-query-sqlite`) y le da un archivo, `$DSH_HOME/cache/composer-plus/session-search.db` (archivo y carpeta solo para el propietario). El archivo contiene el texto de tus mensajes y de los del asistente, así que es tan privado como los registros de chat de `$DSH_HOME/sessions`. Nada sale de tu equipo. Es una copia que dsh puede volver a crear: puedes eliminarla mientras dsh está cerrado. El interruptor está en `$DSH_HOME/storages/dsh-composer-plus/content-search.json`.
- **Revertir turno:** antes de cada uno de tus mensajes, el Host toma una instantánea git de la carpeta del chat en su propio almacén, `$DSH_HOME/cache/composer-plus/rollback/<chat>.git` (carpeta solo para el propietario). Contiene copias de los archivos de esa carpeta que git ve (no de los archivos ignorados), así que es tan privado como el proyecto. Lee los objetos de tu repositorio (no copia lo que git ya tiene) y nunca escribe en el índice, el `HEAD`, las ramas, las etiquetas, el stash ni la configuración de tu repositorio; el único cambio que git hace allí es una marca de tiempo más reciente en los archivos de objetos que reutiliza (esto retrasa su limpieza con `git gc`). Una reversión con archivos solo escribe archivos normales dentro de la carpeta del chat; omite los enlaces simbólicos, las tuberías y todo lo que esté fuera de la carpeta. Nada sale de tu equipo. Puedes eliminar el almacén mientras dsh está cerrado (entonces la reversión solo funciona para el chat, hasta que haya mensajes nuevos). **Eliminar chat** también elimina el almacén de ese chat. El interruptor está en `$DSH_HOME/storages/dsh-composer-plus/rollback.json`. Una reversión con archivos también guarda los archivos tal como estaban justo antes de ella (`refs/r/…` en el mismo almacén), para **Rehacer**; las reversiones rehechas se listan en `$DSH_HOME/storages/dsh-composer-plus/redone.json` (solo para el propietario).
- **Abrir issue en GitHub** (Ideas de funciones → lista **Después**): solo se ejecuta cuando haces clic. La parte Host ejecuta tu propio GitHub CLI (`gh issue create`) en la carpeta del chat, con el título y el resumen guardados de la idea (y por qué importa); `gh` usa su propio inicio de sesión y el remoto de GitHub de la carpeta, así que la issue va a ese repositorio con tu cuenta, y GitHub la muestra a todos los que pueden ver ese repositorio. dsh quita de los comandos que inicia las variables con nombre de token; si le diste a `gh` un token mediante `GH_TOKEN` o `GITHUB_TOKEN`, el plugin solo le pasa esas variables a `gh`. El enlace de la issue se guarda con la idea en `later.json`.
- **Informar de un problema** (Configuración → Composer Plus → **Informar de un problema…**, o menú **…** de un chat → **Informar de un problema de Composer Plus…**): no se ejecuta nada hasta que haces clic. **Escribir borrador** envía solo el tipo y el texto que escribiste (no el chat ni el proyecto) al modelo predeterminado de dsh, en una sola llamada. El Host añade una línea con las versiones de Composer Plus, de dsh y del sistema operativo, y sustituye la ruta de tu carpeta de inicio por `~`. **Abrir issue** ejecuta tu propio GitHub CLI (`gh issue create --repo furkancak1r/dsh-composer-plus`) con tu sesión de `gh`, así que la issue es pública y muestra tu cuenta de GitHub. Se rechaza el texto que parece una clave, un token o una contraseña, y ese texto no sale de tu Mac.
- **Chats que cambiaron este archivo** (Cambios, menú «…» de un archivo): la parte Host lee los registros de los chats cuya carpeta está en el mismo repositorio, tal como los guarda dsh, y devuelve el título de cada chat, la hora y la primera línea de la petición; nunca abre el archivo en sí.
- **Rama de Git en las filas de chat:** la parte Host ejecuta `git branch --show-current` (solo lectura) en la carpeta del chat cuando un turno empieza y cuando termina, y solo guarda el id del chat, el nombre de la rama y la hora en `$DSH_HOME/storages/dsh-composer-plus/session-branches.json` (archivo solo para el propietario, los 2000 chats más recientes). El interruptor está en `branches.json`, junto a él.
- **Buscar en el chat** solo se ejecuta en la página: lee el texto que muestra la página y no envía nada.
- **Exportar chat como Markdown:** la parte Host lee solo el registro propio del chat (los mismos mensajes que muestra dsh) y se los pasa a la página; no lee ningún archivo del proyecto y no envía nada por la red. El Markdown va solo a tu portapapeles o al archivo que guardas.
- **Eliminar chat:** mueve a la Papelera las carpetas de registro propias del chat (`$DSH_HOME/sessions/<project>/<chat>`). No toca la carpeta del proyecto.
- **Permitir en este chat:** los permisos concedidos se guardan, con la hora en que se concedieron, en `$DSH_HOME/storages/dsh-composer-plus/chat-grants.json` (archivo con permisos solo para el propietario). Un permiso cubre una herramienta exacta en un chat, hasta que termina el límite de tiempo (1 hora por defecto). Si esa herramienta puede escribir, el permiso también cubre cualquier escritura. Revócalo desde el chip de la cabecera.
- La revisión automática sigue ejecutándose en cada llamada; los fallos de la revisión nunca se permiten automáticamente.
- **Conexión móvil:** desactivada hasta que la actives. Mientras está activada, la parte Host ejecuta la pasarela de Tether: HTTPS en el puerto 19390, que solo acepta tu subred Wi-Fi y tu tailnet (100.64.0.0/10), y una página de emparejamiento en `127.0.0.1:19391` (solo este Mac). Un teléfono necesita un código de un solo uso del código QR (válido 5 minutos) y que hagas clic en **Approve** en el Mac. El teléfono fija el certificado de la pasarela. El Mac solo guarda un hash del token de cada teléfono (30 días, se renueva mientras se usa); **Remove** cierra de inmediato las conexiones de ese teléfono. Los teléfonos solo pueden llamar a una lista permitida de métodos de dsh (chats, prompts, adjuntos, comandos de barra, aprobaciones, preguntas, modelos, agentes, objetivos), no a la configuración, las credenciales, el explorador de archivos ni la terminal. «Tailscale only» rechaza todas las conexiones desde la red local, también las que ya están abiertas. El registro de accesos guarda los 200 intentos de conexión más recientes (hora, dirección IP, nombre del dispositivo, permitido o rechazado, y el motivo) en `access.json`; nunca guarda un token ni un código de emparejamiento. Datos: `$DSH_HOME/storages/dsh-composer-plus/mobile/` (archivos solo para el propietario). Detalles: [tether/README.md](tether/README.md).
- **Equipos remotos:** la función está desactivada hasta que la actives, en cada Mac. **Permitir que otros equipos abran este Mac** abre un segundo puerto HTTPS (19392) solo en la dirección de Tailscale de este Mac (no en la red Wi-Fi, y sin anunciarlo con Bonjour). Otro Mac necesita un enlace de emparejamiento de un solo uso (válido 5 minutos), el certificado correspondiente (fijado) y que hagas clic en **Aprobar**. Este Mac solo guarda un hash de su token. Un equipo emparejado obtiene el control total de dsh en este Mac, como si lo usaras aquí: sus chats, modelos, herramientas, archivos y terminal. Quítalo en el panel de Configuración y sus conexiones se cierran al instante. El Mac que abre otro guarda el token de ese equipo en `$DSH_HOME/storages/dsh-composer-plus/computers.json` (solo para el propietario). Abre un relé en `127.0.0.1` para cada equipo que eliges. La página recibe un enlace de un solo uso (válido 60 segundos), y el relé solo acepta su propia página (su dirección, ningún otro sitio). La página del otro Mac en esta ventana puede leer los nombres y los estados de los equipos de este Mac (sin direcciones ni tokens) y puede cambiar esta ventana de uno a otro. No puede añadir, renombrar ni quitar un equipo, ni cambiar la configuración de este Mac.
- **Actualizaciones:** la parte Host pide a `api.github.com` la última versión publicada y a `registry.npmjs.org` esa versión exacta; no se envía nada sobre ti ni sobre tus chats. La instalación usa el gestor de plugins de dsh (`pnpm add dsh-composer-plus@<version>`; cuando dsh 0.2.1 lo rechaza para un plugin ya instalado, `pnpm add https://registry.npmjs.org/dsh-composer-plus/-/dsh-composer-plus-<version>.tgz`, y después el perfil indica esa URL como origen del plugin), así que se aplican las comprobaciones propias de dsh del registro, de los scripts y de la compatibilidad de versiones. Nunca se instalan etiquetas de prerelease ni versiones anteriores.
- **Paquete de skill en turco:** activado por defecto, y solo funciona mientras el idioma de la app es Türkçe: el navegador le dice a la parte Host el idioma de la interfaz de dsh. Entonces, como mucho una vez al día, la parte Host pide a `api.github.com` el commit más reciente de `yucezerey/turkish-anti-ai-skill` y su lista de archivos, y descarga de `raw.githubusercontent.com` los archivos Markdown que cambiaron. GitHub ve tu dirección IP, como en cada comprobación de actualizaciones; no se envía nada sobre ti ni sobre tus chats. Solo se guardan los archivos `.md` normales de la carpeta `skills/turkish-anti-ai-skill/` (como mucho 20 archivos y 1 MB), y cada archivo debe coincidir con su id en la lista de archivos de GitHub. La copia está en `$DSH_HOME/cache/composer-plus/turkish-skill/<commit>` (solo para el propietario) y entra en la lista de skills de dsh; ningún script del paquete se ejecuta. El interruptor y el último idioma informado están en `$DSH_HOME/storages/dsh-composer-plus/turkish-skill.json`. Al desactivarlo se quita el skill y se borra la copia.
- **Recuento de uso:** la parte Host pide a GitHub dos pequeños archivos de la versión publicada que tienes instalada (`github.com/furkancak1r/dsh-composer-plus/releases/download/v<version>/<file>`): `active.txt` una vez al día e `installed.txt` solo una vez por cada directorio home de dsh. GitHub cuenta estas peticiones por archivo, así que el autor solo ve cuántas copias de cada versión pidieron `active.txt` ese día y cuántas copias pidieron `installed.txt` en total (el número de copias). La petición no lleva ningún id, cookie ni dato sobre ti o tus chats; GitHub ve tu dirección IP, igual que en cada comprobación de actualizaciones. El día de la última petición de `active.txt` se guarda en `$DSH_HOME/storages/dsh-composer-plus/active.json`, y la marca de que `installed.txt` ya se contó, en `$DSH_HOME/storages/dsh-composer-plus/installed.json`. Una copia git de este repositorio y una copia renombrada no envían nada. No hay ningún interruptor para esto.
- **Predicción del siguiente mensaje:** activada de forma predeterminada; desactívala en **Configuración → Composer Plus** para detener estas llamadas al modelo. Después de cada turno terminado, la parte Host envía tus propios mensajes del chat y las respuestas de texto del agente (sin salida de herramientas, sin contexto oculto ni razonamiento), como máximo unos 6.000 caracteres (la parte más reciente), al modelo elegido (el predeterminado de dsh, salvo que elijas otro). Va con los ajustes de proveedor propios de dsh, en una sola petición. No se guarda nada en el chat: la predicción no se añade al historial del chat. El interruptor y el modelo elegido están en `$DSH_HOME/storages/dsh-composer-plus/predict.json` (archivo solo para el propietario).
- **Completar al escribir:** desactivado hasta que lo actives. Mientras está activado, en cada pausa mientras escribes, la parte Host envía el texto que llevas escrito y tus propios mensajes del chat y las respuestas de texto del agente (sin salida de herramientas, sin contexto oculto ni razonamiento), como máximo unos 3.000 caracteres del chat, al modelo elegido en **Completar al escribir** (de forma predeterminada, el modelo de **Predicción del siguiente mensaje**). Una pausa más reciente detiene la petición anterior. No se guarda nada en el chat. El interruptor está en `$DSH_HOME/storages/dsh-composer-plus/complete.json` (archivo solo para el propietario).
- **Mejorar prompt:** no se ejecuta nada hasta que haces clic en la varita mágica. Entonces la parte Host envía tu borrador, tus propios mensajes del chat y las respuestas de texto del agente (sin salida de herramientas, sin contexto oculto, sin razonamiento ni mensajes revertidos; como máximo unos 6.000 caracteres, la parte más reciente), el mismo resumen del proyecto que **Ideas de funciones** (con las mismas reglas de archivos: sin `.env*` ni archivos de claves, sin enlaces simbólicos que salgan de la carpeta, sin FIFO), las rutas que `git status` muestra como modificadas y hasta 30 rutas con seguimiento o sin seguimiento (no ignoradas) cuyos nombres comparten palabras con tu borrador, al modelo elegido en **Mejorar prompt** (de forma predeterminada, el modelo del propio chat), en una sola petición. No se envía el contenido de ningún archivo aparte de ese resumen. No se escribe nada en el chat ni en el proyecto: la respuesta solo sustituye tu borrador en el editor, y tú decides si lo envías. El modelo elegido está en `$DSH_HOME/storages/dsh-composer-plus/improve.json` (archivo solo para el propietario). Con **Memoria del proyecto** activada (y no desactivada en este chat), la misma petición incluye también hasta unos 4000 caracteres de tus notas de memoria (la del proyecto y la global): primero las que comparten palabras con tu borrador y luego las más recientes. Una nota o un mensaje del chat que parece una clave, un token o una contraseña se deja fuera, y nunca se lee ni se envía nada dentro de una carpeta llamada `Gizli`.
- **Comprobación del objetivo:** solo se ejecuta cuando el agente marca un `/goal` como completado en una ronda automática (o cuando haces clic en **Ejecutar ahora**). La parte Host ejecuta el comando de prueba en la carpeta del chat con el modo sandbox del chat (como la propia herramienta `bash` de dsh: la misma política de acceso a archivos; si ese sandbox no puede iniciarse, la prueba no se ejecuta y la comprobación falla). Para encontrar el comando solo lee `package.json`, `Makefile`, `Cargo.toml`, `go.mod`, `pyproject.toml` y `pytest.ini`, como archivos normales dentro de la carpeta (sin enlaces simbólicos que salgan de ella, sin FIFO). Después envía el objetivo, el chat desde que empezó el objetivo (tus mensajes, las respuestas del agente, las llamadas a herramientas recortadas a 1.000 caracteres y los últimos 2.000 caracteres de cada resultado de herramienta; sin razonamiento ni pasos revertidos; como máximo unos 60.000 caracteres, la parte más reciente), `git status --short` y el final de la salida de la prueba al modelo elegido en **Comprobación del objetivo** (de forma predeterminada, el modelo del propio chat), en una sola petición sin herramientas. La salida de las herramientas puede contener lo que leyó el agente, así que esta petición puede incluir partes de tus archivos, igual que el propio chat. No se escribe nada en el chat ni en el proyecto. Tu comando de prueba, los límites, el último resultado (con el final de su salida) y el modelo elegido están en `$DSH_HOME/storages/dsh-composer-plus/goal-check.json` (archivo solo para el propietario, los 500 chats más recientes).
- **Continuar en un chat nuevo:** no se ejecuta nada hasta que haces clic. Entonces la parte Host envía el chat (tal como lo lee la Comprobación del objetivo: sin razonamiento ni pasos revertidos) al modelo del propio chat y muestra la nota de traspaso; solo **Iniciar chat nuevo** crea un chat nuevo. No se escribe nada en el proyecto.
- **Desglose del contexto:** la parte Host solo lee el registro del chat; ninguna llamada al modelo, ningún archivo del proyecto.
- **Tablero de tareas:** el tablero muestra los propios chats de dsh a partir de las propias listas de dsh en esta ventana; no añade datos de chat propios. **Nueva tarea** abre el propio chat nuevo de dsh, y tú escribes el primer mensaje en el editor de dsh, así que las aprobaciones, el sandbox y el modelo del chat se aplican como siempre. La parte Host guarda el primer mensaje de ese chat como el prompt de la tarjeta y lo envía (sus primeros 4.000 caracteres, nada más) al modelo de ese chat en una petición más, sin herramientas, para obtener hasta 3 etiquetas. El prompt, las etiquetas y la hora de inicio de cada tarea se guardan en `$DSH_HOME/storages/dsh-composer-plus/board-chats.json` (archivo solo para el propietario, las 2.000 más recientes), junto con los ID de los chats que quitaste del tablero con **×** o **Limpiar todo** (los 5.000 más recientes); el interruptor está en `board-switch.json`, junto a él. No se escribe nada en ninguna carpeta de proyecto. **Responder** envía tu respuesta a la propia solicitud pendiente de dsh, igual que la tarjeta del propio chat. La antigua lista de tareas de versiones anteriores (`board.json`) se queda en el disco tal como estaba y no se lee. **Progreso al pasar el cursor** lee el registro del chat en este Mac. Con **Rápido (sin IA)** (el predeterminado), no se envía nada. Con **Resumen con IA**, mientras se ve el cuadro de progreso de una tarjeta en curso (o mientras el tablero de Tether está abierto, para hasta 8 tarjetas en curso), la parte Host envía la parte más reciente de ese chat (como máximo unos 6.000 caracteres: tus mensajes, las respuestas de texto del agente, sus llamadas a herramientas y el final de sus resultados; sin razonamiento ni mensajes revertidos) al modelo del chat, en una sola solicitud sin herramientas. Solo vuelve a enviar cuando el chat avanzó, como máximo una vez cada 20 segundos por chat. La nota solo se guarda en memoria; el ajuste está en `$DSH_HOME/storages/dsh-composer-plus/board-progress.json` (archivo solo para el propietario).
- **Asistente:** el chat del asistente es un chat normal de dsh en `~/Assistant`; sus llamadas al modelo van al modelo predeterminado de dsh, como en cualquier chat. Sus herramientas leen los registros de tus otros chats en este Mac (títulos, proyectos, estado y, con chat_read, sus mensajes más recientes) y se los dan a ese modelo solo cuando llama a una herramienta. Enviar, iniciar, detener y archivar un chat esperan cada uno tu aprobación. El ID del chat se guarda en `$DSH_HOME/storages/dsh-composer-plus/assistant.json` y el interruptor en `assistant-switch.json` (archivos solo para el propietario). Los recordatorios y las automatizaciones son las propias tareas programadas de dsh. Nada sale de este Mac, excepto las peticiones al modelo y las búsquedas web que hace el chat. Los interruptores del asistente como bot guardan su estado en `assistant-free.json` y `assistant-notify.json` (archivos solo para el propietario). **Avisos de chats en el Asistente** pone en el chat del asistente una línea corta sobre otro chat (su título, su proyecto y como máximo 300 caracteres de su última respuesta o error), así que ese texto también va al modelo del asistente; los avisos solo esperan en memoria.
- **Archivos protegidos:** la lista y el interruptor están en `$DSH_HOME/storages/dsh-composer-plus/protected-files.json` (archivo solo para el propietario). La comprobación solo lee la ruta de cada llamada a una herramienta de archivos (y su ruta real), nunca el archivo.
- **Comandos bloqueados:** las reglas y el interruptor están en `$DSH_HOME/storages/dsh-composer-plus/blocked-commands.json` (archivo solo para el propietario). La comprobación solo lee el texto del comando de cada llamada a `bash` y `pwsh`; no ejecuta nada y no envía nada.
- **Entrada secreta:** el valor va de la tarjeta (o de Tether, a través del gateway, que no registra el cuerpo de las solicitudes) al Host solo en la solicitud de respuesta. El Host lo escribe en `$DSH_HOME/storages/dsh-composer-plus/secrets/<nombre aleatorio>` (carpeta 0700, archivo 0600); nada va al proyecto, al registro del chat ni al resultado de la herramienta. El Host guarda el valor en memoria para reemplazarlo por `[secret]` en los resultados de herramienta posteriores de ese chat. El archivo y esa copia se borran al terminar el turno del chat y al iniciar dsh. El interruptor está en `secrets.json`, a su lado. Un comando que el agente ejecuta con el archivo puede enviar el valor adonde ese comando lo envíe: ese es su propósito.
- **Memoria del proyecto:** activada de forma predeterminada, porque el Asistente guarda sus notas aquí. Desactívala en **Configuración → Composer Plus**. Si la desactivas, sigue desactivada. Al terminar un turno no se guardan notas automáticamente. Las notas son archivos Markdown en `$DSH_HOME/storages/dsh-composer-plus/memory/` (archivos solo para el propietario): `projects/<id>/` para cada carpeta de proyecto (`<id>` es un hash de la ruta real de la carpeta; `project.json` nombra la carpeta), `global/`, `journal.jsonl` (cada cambio con la línea anterior y la posterior) y `reviewed.json` (un cursor de revisión heredado por chat, ya no se usa). No se escribe nada en la carpeta del proyecto. Se rechazan las notas que parecen una clave, un token, una contraseña o un número de identificación. Las notas de un proyecto entran en el prompt de sistema de cada chat nuevo en esa carpeta, así que llegan al modelo con cada petición de ese chat. El interruptor está en `memory.json`, en la misma carpeta. **Abrir memoria** no envía nada hasta que pulsas **Vista previa de los cambios**; entonces envía las notas que muestra y tu texto al modelo predeterminado de dsh, en una sola petición sin herramientas. Sus cambios se escriben solo con **Aplicar**, con `editor` en el registro. Tether lee y cambia las notas por la misma ruta. **Historial de versiones de la memoria** (activado por defecto) guarda una copia de los archivos de la memoria antes de cada guardado en `memory/history/`, junto a ellos (archivos solo del propietario, las 50 más recientes por memoria); no envía nada a ningún modelo. **Exportar la memoria a AGENTS.md** no envía nada a ningún modelo y solo escribe cuando haces clic en **Escribir AGENTS.md**: lee y escribe `AGENTS.md` en la carpeta del proyecto de esa memoria (solo un archivo normal dentro de ella, nunca a través de un enlace simbólico que salga de ella) y solo cambia su sección marcada. **Buscar notas de memoria obsoletas** no envía nada a ningún modelo y no escribe nada: comprueba las rutas dentro de la carpeta del proyecto con realpath (no lee ningún archivo), lee `package.json` solo como archivo normal dentro de la carpeta y ejecuta allí un `git for-each-ref`. **No usar la memoria en este chat** guarda cada chat que desactivas en `memory-chats.json`, junto a los demás archivos (solo del propietario, los 500 más recientes); ese chat no envía ninguna memoria a su modelo. **Sugerencias automáticas de memoria** Activadas de forma predeterminada. Desactívalas en Ajustes → Composer Plus. La memoria del proyecto debe estar activa. Revisa las sugerencias en el chat activo al terminar el turno. Solo las notas que aceptes se guardan con un enlace al origen. Solo se evalúan mensajes nuevos del usuario en el chat principal. Sin Python 3 o candidatos claros no hay llamada automática. En caso contrario, el modelo del chat recibe las líneas candidatas y las notas globales y del proyecto en una llamada sin herramientas. Se excluyen el historial heredado, los mensajes retirados y las respuestas del agente. Una sugerencia solo se guarda con **Aceptar**.
- **Copia de seguridad:** nada sale de tu equipo. Los archivos comprimidos van a `~/.dsh/backups`, la carpeta `backups` del directorio home de dsh (archivos solo para el propietario; un archivo comprimido no incluye esta carpeta). Los secretos no están en un archivo comprimido: los archivos de credenciales (`.credentials.yaml`, `.env`), los archivos de claves (`.pem`, `.key`, `.p12`, `.pfx`) y los valores de los ajustes token, secret, password y API key de los archivos yml se ocultan; sus copias reales se quedan en `composer-plus-vault/<archive>/`, en la misma carpeta (solo para el propietario), solo en este equipo. **Para otro equipo** no copia ningún vault: vuelve a introducir esos secretos allí. Tus registros de chat, tus ajustes y el resto del directorio home de dsh están tal cual en el archivo comprimido: mantén la carpeta privada, igual que el propio `$DSH_HOME`. La copia de seguridad lee los archivos con `O_NOFOLLOW | O_NONBLOCK`; un enlace simbólico se guarda como enlace (nunca se sigue) y un FIFO o un dispositivo se omite. El interruptor y los ajustes de la copia de seguridad automática están en `$DSH_HOME/storages/dsh-composer-plus/auto-backup.json`, el interruptor de la consola de rescate en `rescue-console.json` y, mientras dsh se ejecuta, `running/host-<pid>.json` nombra cada proceso de dsh (la consola de rescate los lee para rechazar una restauración).
- **Consola de rescate:** un menú de terminal; no abre ningún puerto de red. Una restauración solo escribe en una carpeta nueva junto al directorio home de dsh (archivos con `O_EXCL | O_NOFOLLOW`, enlaces simbólicos al final y nunca seguidos) y rechaza un archivo comprimido con un nombre inseguro (`..`, una ruta absoluta), un dispositivo o FIFO, más de una carpeta superior o una entrada bajo un enlace.

## Solución de problemas

- **No hay notificaciones en macOS:** Ajustes del Sistema → Notificaciones → DeepSeek Harness → permitir. Elige Alertas para que se queden en pantalla.
- **Faltan ▶, las asas de la cola, el estado del proyecto, la opción de proyectos recientes, Contraer todos los proyectos, Copiar ruta, el cuadro de búsqueda de proyectos, la predicción del siguiente mensaje, la compleción al escribir, Permitir en este chat o el clic derecho después de actualizar dsh:** estos elementos se enganchan al HTML actual de dsh, porque dsh aún no tiene un espacio para ellos. Si dsh cambia ese marcado, se ocultan solos; nada más se rompe. Por favor, abre una [incidencia](https://github.com/furkancak1r/dsh-composer-plus/issues).
- **«Error al actualizar» o «no se instaló desde npm»:** una copia enlazada desde una carpeta local o renombrada no puede actualizarse sola; reinstala `dsh-composer-plus` desde Configuración → Plugins. En los demás casos, el mensaje muestra la primera línea del error de pnpm; **Buscar actualizaciones** lo vuelve a intentar.
- **Conexión móvil dice que la pasarela no está en ejecución:** "no IPv4 address on en0" significa que este Mac no tiene dirección Wi-Fi ni Ethernet; "EADDRINUSE" significa que otro dsh (u otra app) usa el puerto 19390 o 19391. Solo un dsh a la vez puede ejecutar Conexión móvil.
- **Conexión móvil, Reanudar tras reiniciar o Búsqueda en el contenido dicen «Reinicia dsh»:** el plugin se actualizó mientras dsh estaba en ejecución (o, en el caso de Búsqueda en el contenido, cambiaste el interruptor); el nuevo estado se carga tras reiniciar.
- **La búsqueda solo encuentra títulos:** Búsqueda en el contenido está desactivada, dsh no se ha reiniciado desde que la activaste o instalaste el plugin, o la palabra solo está en la salida de una herramienta (consulta [Límites](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/limits/es.md)).
- **No hay botón ↶ en mis mensajes:** Revertir turno está desactivado, el chat es un chat de subagente, o dsh-rewind-plugin está instalado (usa su botón ↶). Después de una actualización, reinicia dsh.
- **Chat y archivos aparece en gris:** el proyecto no es un repositorio git, no hay ninguna instantánea de antes de ese mensaje (el mensaje es anterior al plugin, o una de las 50 instantáneas más recientes la sustituyó), o no cambió ningún archivo.
- **Eliminar dice que otro dsh tiene abierto este chat:** un segundo dsh que usa el mismo directorio home de dsh tiene el bloqueo del chat. Cierra esa ventana o ese dsh y vuelve a eliminarlo. Mientras tanto, el chat sigue archivado.
- **Mi iPhone no puede conectarse después de activar «Tailscale only»:** Tailscale debe estar activado en el Mac y en el iPhone. El panel Conexión móvil avisa cuando está desactivado en el Mac. El registro de accesos muestra cada intento rechazado con su motivo.
- **Un chat no continuó tras un reinicio:** Reanudar tras reiniciar estaba desactivado cuando dsh se cerró, detuviste tú mismo ese turno, el turno ya había terminado (completado o fallido), el chat estaba archivado, o había más de 20 chats en ejecución (continúan los 20 más recientes).
- **La cola está vacía tras un reinicio:** el propio dsh vacía la cola al cerrarse. Reanudar tras reiniciar solo la devuelve en un chat que continúa; en los demás chats, envía los mensajes de nuevo. Un mensaje que quitaste justo antes del cierre puede volver: quítalo de nuevo.
- **Abrir issue en GitHub dice «gh could not open the issue»:** el mensaje es la primera línea del propio `gh`. Ejecuta `gh auth status` en una terminal e inicia sesión con `gh auth login`; la carpeta del chat debe tener un remoto de GitHub (`git remote -v`). «not installed or not on the PATH of dsh» significa que dsh no encontró `gh`: instálalo o inicia dsh desde una terminal donde `gh` funcione.
- **Informar de un problema dice «gh could not open the issue»:** el mensaje es la primera línea del propio `gh`. Ejecuta `gh auth status` en una terminal e inicia sesión con `gh auth login`. O haz clic en **Abrir en GitHub en su lugar**: se abre la propia página de nueva issue de GitHub con el borrador ya rellenado, y la envías allí.
- **No hay etiqueta de rama en una fila de chat:** la barra lateral no está en «En una sola lista» (en «Espacio de trabajo» y «Árbol de espacios de trabajo», ninguna fila de chat muestra una etiqueta), el chat no tuvo ningún turno desde que instalaste esta versión, su carpeta no es un repositorio git o **Rama de Git en las filas de chat** está desactivada. Después de una actualización, reinicia dsh (la parte Host registra la rama).
- **Comprobación del objetivo dice que la prueba terminó con el código 127 o «not found»:** dsh iniciado desde el Finder o el Dock puede tener un PATH más corto que tu terminal, así que no encuentra `npm`, `pnpm` ni `cargo`. Inicia dsh desde una terminal, o define tu propio comando de prueba con la ruta completa en **Comprobación del objetivo** → **Editar**. **Ejecutar ahora** muestra el resultado al momento.
- **El objetivo no se cierra y el agente sigue trabajando:** **Comprobación del objetivo** encontró una prueba fallida o trabajo pendiente; la fila bajo el objetivo muestra el motivo (pasa el puntero por el resultado para ver los detalles). Corrige la causa o el comando de prueba, o completa el objetivo tú mismo con `/goal` o con la barra del objetivo (eso no se comprueba).
- **La instalación falla justo después de una versión nueva:** añade la versión (`dsh-composer-plus@1.53.0`); consulta la nota de instalación de más arriba.
- **Hacer copia ahora dice «Ya hay otra acción de copia de seguridad en curso»:** hay una acción en marcha en otra ventana de dsh o en la consola de rescate (comparten un archivo de bloqueo, `.composer-plus.lock`, en la carpeta de copias de seguridad). Espera a que termine. Si no hay ninguna acción en marcha, el siguiente clic toma el bloqueo de un proceso cerrado.
- **La consola de rescate dice «dsh is running»:** primero sal de dsh. Si dsh está realmente cerrado, el archivo que nombra el mensaje quedó de un cierre inesperado: elimínalo y vuelve a intentarlo.
- **Después de una restauración, dsh no se inicia o falta un plugin:** hay que volver a instalar los paquetes de plugins de un perfil. La consola de rescate lo ofrece después de una restauración; o ejecuta `pnpm install` en cada carpeta de `$DSH_HOME/profiles/` que indique. Los secretos que no estaban en el vault (otro equipo) hay que introducirlos de nuevo: la consola los enumera.

- **Continuación de objetivo** vuelve a armar un objetivo solo cuando su ronda terminó, el objetivo sigue activo y no hay ningún turno en curso; las rondas sin eventos nuevos se detienen tras unos intentos. Está activado de forma predeterminada y el Host lo guarda en goal-continue.json.

## Límites

Los límites conocidos de cada función están en una página aparte: [Límites](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/limits/es.md).

## Preguntas frecuentes

### ¿Por qué sigue ahí el árbol después de la fusión?

**Limpiar árboles de trabajo fusionados** — Desactivado por defecto. Retira automáticamente un árbol limpio y su rama local solo si Composer Plus los creó tras activar la opción, la rama recibió commits y después main, la rama activa, incorporó el último commit a su historial. Conserva una copia local recuperable. Una fusión squash puede dejar el último commit fuera del historial de main. El uso activo, archivos locales o un origen incierto también pueden impedir la limpieza. No cambia ramas remotas ni permisos de shell ni llama al modelo.

### ¿Por qué se bloqueó un trabajo tras reiniciar?

Si dsh no puede confirmar el efecto de una acción, impide repetirla. Revisa el historial y el chat o la tarea de destino. Crear tareas requiere PDOS activo y un único proyecto con la misma raíz. Activar los trabajos persistentes no autoriza nuevas solicitudes al modelo.

### ¿Por qué no se abrió dsh al activar el inicio automático?

El cambio se aplica al volver a iniciar sesión. No se abre otra instancia de inmediato.

### ¿Por qué se omitió una acción del monitor?

Revisa las horas de silencio, la franja horaria y el límite. La misma combinación de espacio de trabajo, origen, clave y evento cuenta una vez aunque falle la acción. Crear tareas requiere PDOS activo y un único proyecto con la misma raíz. La planificación solo solicita una propuesta de solo lectura tras ejecutar `/plan` con éxito en un chat nuevo.

**¿Por qué falta un elemento antiguo en el panel de Damon?** Elige Todos los proyectos para ver elementos antiguos sin proyecto y gestionar aprobaciones globales. El tablero y Damon comparten la selección de proyecto. Si se elimina el proyecto seleccionado, el tablero queda vacío y no puedes crear tareas hasta elegir otro proyecto o seleccionar expresamente Todos los proyectos. Hoy sigue al tablero. Elige Todos los proyectos para ver tareas sin asignación clara.

### ¿Por qué PDOS bloqueó el reintento?

Si el envío es incierto, revisa el chat vinculado. La solicitud pudo llegar. Para reintentar debe constar una comprobación fallida de la última ejecución y el agente debe estar inactivo. Desde el nivel de autonomía 3, PDOS comprueba de inmediato las tareas listas, omite las bloqueadas y puede iniciar automáticamente dos en paralelo en carpetas independientes. En carpetas idénticas o anidadas se ejecutan en serie.

### ¿Por qué sigue la tarea en cola?

En el escritorio, activa Revisión automática de la cola, filtra por proyecto y deja vacío el cuadro de mensaje. En una tarjeta apta asignada a ti, elige «Dar al asistente» y envía el borrador sin cambios durante los dos minutos de validez del permiso. El chat del proyecto se inicia directamente, sin otro turno de Damon ni otra aprobación para abrirlo. Los comandos escritos y los permisos de las herramientas del modelo no cambian. El chat conserva las restricciones de solo lectura y pide aprobación (ask). Si el permiso caduca o la solicitud falla, revisa la tarea antes de reintentar. Tether envía el borrador por el chat habitual.

Mientras está activado, los nuevos elementos elegibles de Damon entran solos en la cola sin recordatorio; cada lote inicia hasta 8 tareas exactas (chat_new con branch:true para proyectos, subagent para no asignadas) y solo omite la tarjeta de pregunta propia de Composer Plus para la llamada exacta autorizada por la cola; los elementos que parecen un despliegue en vivo quedan fuera y siguen necesitando aprobación explícita. Para un proyecto, envía `Queue: [workspaceId] title` con el ID del espacio de trabajo y el título exacto. Usa `Queue: title` si no hay proyecto. Si dos proyectos tienen el mismo título, indica el espacio de trabajo. Se omiten las coincidencias ambiguas. Se permite un intento de inicio por tarea apta. Siguen vigentes las aprobaciones de dsh. Un intento no implica que la tarea haya terminado. Detener la revisión vacía la cola pendiente sin deshacer lo iniciado.

**¿Cómo añado un panel de cambios / diff de git a DeepSeek Harness?** Instala `dsh-composer-plus` y luego ve a barra lateral derecha → `+` → **Cambios**.

**¿Puede dsh sugerir funciones para mi proyecto, deslizando tarjetas como en Tinder?** Sí: barra lateral derecha → `+` → **Ideas de funciones** → **Sugerir funciones**. Desliza a la derecha para iniciar un nuevo chat que planifique la función, haz clic en **▶ Crear ahora** para iniciar un chat que la cree enseguida sin plan, o desliza a la izquierda para omitirla.

**¿Puede la búsqueda de la barra lateral de dsh encontrar un chat por una palabra de sus mensajes, no solo por su título?** Sí, con **Búsqueda en el contenido** (activada de forma predeterminada): reinicia dsh una vez después de instalar el plugin y usa la lupa junto a **Espacios de trabajo**. Los chats que coinciden muestran el texto alrededor de la palabra.

**¿Puedo deshacer un turno y editar mi prompt, como en OpenCode o Claude Code?** Sí, con **Revertir turno**: haz clic en **↶** en el mensaje, elige **Chat y archivos**, edita el texto que vuelve al editor y envíalo.

**¿Puedo eliminar un chat en lugar de archivarlo?** Sí, con **Eliminar chat**: **…** → **Eliminar…**. El historial va a la Papelera, así que un error se puede deshacer.

**¿Cómo veo a qué proyecto pertenece un chat?** Mira la fila que hay debajo del editor: con **Nombre del proyecto en el compositor** (activada de forma predeterminada) empieza con el nombre del proyecto. Pasa el puntero por encima para ver la ruta de la carpeta.

**¿Cómo tengo historial de mensajes con ↑/↓ en el editor de dsh?** Instala este plugin; con el editor vacío, `↑` / `↓` recorren los mensajes que enviaste. dsh 0.2.3 y posteriores recuperan los mensajes anteriores con `↑` / `↓` por sí mismos, así que allí **Historial de entrada** está desactivado por defecto: actívalo en **Configuración → Composer Plus** solo si quieres que Composer Plus use estas teclas.

**¿Cómo continúo un turno de dsh detenido o fallido sin escribir «continúa»?** Con este plugin, el botón de enviar se convierte en **▶** después de un turno detenido, fallido o cortado; un clic lo reanuda.

**¿dsh sigue con los chats en ejecución después de cerrarlo y volver a abrirlo?** No por sí solo: dsh marca ese turno como interrumpido y espera (un objetivo también espera a `/goal resume`). **Configuración → Composer Plus → Reanudar tras reiniciar** está activado de forma predeterminada: los chats que estaban trabajando cuando dsh se cierra continúan solos en el siguiente inicio. Desactívalo allí para evitarlo.

**¿Qué modelo escribe la predicción?** El modelo que eliges en **Configuración → Composer Plus → Predicción del siguiente mensaje → Modelo**. La lista es la propia lista de modelos de dsh. **Predeterminado de dsh** sigue el modelo predeterminado de dsh. Si dsh ya no muestra el modelo elegido, la predicción usa el predeterminado. **Completar al escribir** tiene su propio menú **Modelo**: **Igual que la predicción del siguiente mensaje** (la opción predeterminada) sigue el modelo de la predicción; otra opción se usa solo para las compleciones. Si dsh ya no muestra ese modelo, las compleciones usan el modelo de la predicción.

**¿Puede dsh mejorar mi prompt antes de enviarlo, como el botón Enhance prompt de Roo Code o Augment?** Sí, con **Mejorar prompt** (activado de forma predeterminada): escribe una petición aproximada y haz clic en la varita mágica junto al menú de modelos. Reescribe el texto con este chat y el proyecto como contexto, en tu idioma, y no lo envía. `Cmd/Ctrl+Z` o **Deshacer mejora** recuperan tu texto. Elige su modelo en **Configuración → Composer Plus → Mejorar prompt → Modelo**.

**¿Puede el agente dejar de dar por terminado su propio trabajo, como en los bucles de verificación de la loop engineering?** Sí, con **Comprobación del objetivo** (activada de forma predeterminada): empieza un objetivo con `/goal`. Cuando el agente dice que el objetivo está completado, se ejecutan las pruebas del proyecto y una llamada independiente al modelo comprueba el objetivo frente al chat; si alguna falla, el objetivo sigue abierto y el agente lee el motivo. Define tu propio comando de prueba, un límite de tiempo o un límite de tokens con **Editar** en la fila **Comprobación del objetivo** bajo el objetivo.

**¿Puede el agente recordar mis preferencias entre chats, como la memoria de DS Bot?** Activada de forma predeterminada (el Asistente guarda sus notas aquí). Desactívala en **Configuración → Composer Plus**. Si la desactivas, sigue desactivada. Al terminar un turno no se guardan notas automáticamente. Los chats nuevos leen las notas guardadas del proyecto. Pide al agente que recuerde algo y lo guarda al momento. Para ver o cambiar las notas, pulsa **Abrir memoria** en la misma fila y escribe qué cambiar.

**Yo o la IA hicimos un cambio incorrecto en la memoria. ¿Puedo recuperar las notas anteriores?** Sí, con **Historial de versiones de la memoria** (activado por defecto): en **Abrir memoria**, selecciona el proyecto y luego **Historial**. Selecciona la versión anterior al cambio para ver qué vuelve y luego **Restaurar**.

**¿Puedo compartir la memoria del proyecto con mi equipo u otra herramienta de agentes?** Sí, con **Exportar la memoria a AGENTS.md** (activado por defecto): en **Abrir memoria**, selecciona el proyecto y luego **Exportar a AGENTS.md**. Revisa el diff, luego **Escribir AGENTS.md**, y confirma el archivo en git.

**¿Puede la IA sugerir qué guardar de un chat largo?** **Sugerencias automáticas de memoria** Activadas de forma predeterminada. Desactívalas en Ajustes → Composer Plus. La memoria del proyecto debe estar activa. Revisa las sugerencias en el chat activo al terminar el turno. Solo las notas que aceptes se guardan con un enlace al origen. Cada sugerencia muestra el porqué; **Aceptar** la guarda con un enlace al chat y al mensaje de donde vino, **Rechazar** la descarta.

**¿Puedo ver todos mis chats como un tablero kanban e iniciar chats nuevos desde él?** Sí, con **Tablero de tareas** (activado de forma predeterminada): ábrelo en la barra lateral izquierda. Cada chat es una tarjeta en **En curso**, **En revisión** (te espera) o **Hecho**. **Nueva tarea** abre el chat nuevo de dsh en el proyecto, y el tablero vuelve cuando se envía tu primer mensaje; haz clic en **Responder** en una tarjeta naranja para responderla sin abrir el chat. **Limpiar todo**, en **Hecho**, pregunta primero y quita del tablero las tarjetas terminadas que ya leíste; **Deshacer** y **Quitadas (N)** las devuelven, y los chats siguen en dsh.

**¿Puedo tener un chat de asistente personal que me haga recordatorios y gestione mis otros chats?** Sí, con **Asistente** (activado de forma predeterminada): haz clic en Damon en la barra lateral izquierda. Crea recordatorios con las tareas programadas de dsh, busca en la web, lista y lee tus chats, y envía un mensaje a un chat o inicia, detiene o archiva uno solo después de que lo apruebes. Guarda tu perfil en la memoria de su proyecto, tema "profil".

**¿Puede el asistente quedar fuera de mi lista de chats y funcionar como un bot?** Sí. **Asistente separado de los chats** saca su chat de la lista de la barra lateral y muestra su estado en la fila Damon (naranja mientras te espera). **Solo mensajes en el Asistente** oculta sus pasos de trabajo. **Asistente siempre libre** hace que dé cada paso más largo a un subagente en segundo plano, así que responde al instante. **Avisos de chats en el Asistente** (activado de forma predeterminada y usa tokens) hace que te avise cuando otro chat termina, falla o te espera. Desactívalo en **Configuración → Composer Plus**. De forma predeterminada (**Solo automatizaciones**) solo avisa de los turnos que inició una tarea programada (también en un chat que iniciaste tú), después de cada uno de esos turnos, como informa un subagente; elige **Todos los chats** en **Avisarme de** para saber de todos los chats.

**¿Puede dsh hacer copias de seguridad de mis chats y ajustes, como dsh-backup?** Sí: **Configuración → Composer Plus → Copia de seguridad → Hacer copia ahora**. Escribe el mismo formato de archivo comprimido en `~/.dsh/backups`. Mueve toda la carpeta `~/Desktop/dsh-backups` (con su carpeta `vault/`, donde dsh-backup guarda los secretos) dentro de `~/.dsh/backups` mientras dsh está cerrado, como indican los [límites de la copia de seguridad](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/limits/es.md): entonces los archivos comprimidos de dsh-backup también aparecen y se pueden restaurar. Después quita dsh-backup: archiva todo el directorio home de dsh, así que sus archivos comprimidos también contendrían cada archivo comprimido de Composer Plus. Activa **Copia de seguridad automática** para hacer copias según un horario.

**dsh ya no se inicia. ¿Cómo restauro una copia de seguridad?** Abre la carpeta de copias de seguridad `~/.dsh/backups` (es una carpeta oculta: en el Finder, elige Ir → Ir a la carpeta y escribe `~/.dsh/backups`; en Windows, escribe `%USERPROFILE%\.dsh\backups` en la barra de direcciones del Explorador de archivos) y haz doble clic en `Composer Plus Rescue.command` (Linux: `composer-plus-rescue.sh`, Windows: `Composer Plus Rescue.cmd`). Elige `3) Restore a backup`, selecciona una y escribe `RESTORE`. Funciona sin dsh.

**¿Cómo muevo dsh a un equipo nuevo?** En el antiguo: **Copia de seguridad** → **Para otro equipo** junto a una copia de seguridad. Copia esa carpeta al equipo nuevo, instala dsh allí, ciérralo, abre `Composer Plus Rescue` en la carpeta copiada y restaura. Vuelve a introducir tus claves de API (se quedan en el equipo antiguo).

**Un chat no se abre después de un cierre inesperado. ¿Puedo repararlo?** **Configuración → Composer Plus → Comprobación de registros de sesión → Comprobar registros de sesión**. Un chat dañado vuelve desde la copia de seguridad más reciente con **Reparar desde copias de seguridad** (se pierden los mensajes posteriores a esa copia de seguridad).

**¿Cómo reordeno los mensajes en cola en dsh?** Arrastra el asa ⠿ de un mensaje en cola, o pon el foco en ella y pulsa `↑` / `↓`.

**¿Cómo corrijo una errata en un mensaje en cola?** Haz doble clic en el mensaje en la cola, cambia el texto y pulsa `Enter` (`Esc` cancela). El mensaje mantiene su lugar en la cola. Ahí también puedes quitar sus imágenes y archivos, o añadir otros nuevos.

**¿Cómo quito a la vez todos los puntos de no leído de un proyecto?** Barra lateral → botón **…** del proyecto → **Marcar todo como leído**.

**¿Puedo enlazar a un solo mensaje de un chat largo?** Sí: pasa el puntero por encima del mensaje y haz clic en **🔗**. Envía el enlace en un chat: en dsh 0.2.1 y posteriores, un clic en él abre el chat en ese mensaje.

**Revertí un turno por error. ¿Puedo recuperarlo?** Sí, con **Rehacer** encima del editor, justo después de revertir: inicia un chat nuevo desde justo antes de la reversión con los mismos mensajes, y con **Chat y archivos** también devuelve los archivos.

**¿Qué chat cambió este archivo?** Barra lateral derecha → **Cambios** → **…** del archivo → **Chats que cambiaron este archivo**. Haz clic en una fila para abrir ese chat en la petición que hizo el cambio.

**¿Puedo buscar dentro de un chat largo?** Sí: pulsa `Cmd+F` en un Mac (`Ctrl+F` en Windows y Linux) en el chat. **Buscar en el chat** resalta todas las coincidencias y salta entre ellas con `Enter` y `Shift+Enter`.

**¿Cómo veo solo los archivos que cambió un chat?** Barra lateral derecha → **Cambios** → **Este chat**. Haz clic en **␣** para ocultar los cambios que solo son espacios en blanco.

**¿Cómo evito que el agente ejecute `npm publish` o `git push --force`?** **Configuración → Composer Plus → Comandos bloqueados**: escribe `npm publish`, elige **bloquear** o **preguntar antes** y luego haz clic en **Añadir**. **bloquear** rechaza el comando y el agente te pregunta; **preguntar antes** muestra la tarjeta de aprobación cada vez. Archivos protegidos cubre las herramientas de archivos del agente; Comandos bloqueados cubre sus comandos de shell.

**¿Puedo decirle al agente por qué rechacé una llamada a herramienta?** Sí, con **Rechazar con nota** (activado de forma predeterminada): haz clic en **Rechazar con nota…** en la tarjeta de aprobación, escribe el motivo o qué hacer en su lugar y haz clic en **Rechazar**. El agente lee el rechazo y tu nota en el mismo turno.

**¿Cómo le doy al agente una contraseña o un token sin escribirlo en el chat?** Con **Entrada secreta** (activada de forma predeterminada): pide al agente que use `request_secret`, o espera a que lo pida. Escribe el valor en la tarjeta de la fila de la herramienta y haz clic en **Guardar**. El agente recibe solo la ruta de un archivo que contiene el valor, y el archivo se borra al terminar el turno. Un subagente, o un chat que trabaja en una tarea que Damon inició o le dio, no recibe tarjeta: el agente informa del secreto necesario a su agente principal, que te lo pide, o a Damon, que te lo pide.

**¿Cómo cito un mensaje entero o un fragmento?** **Citar en la respuesta** El botón de cita bajo tu mensaje o una respuesta final de la IA inserta todo el texto en el cursor. Para citar un fragmento, selecciónalo y pulsa Citar o haz clic derecho y elige Copiar o Citar.

**¿Por qué la rueda desplaza la lista en vez de cambiar el zoom?** Desplázate por una lista larga para ver más tarjetas. Para cambiar el zoom, usa la rueda sobre el fondo o pulsa + y −.

**¿Cómo le muestro al agente las líneas exactas de un archivo?** Abre el archivo en la barra lateral derecha (**Archivos del espacio de trabajo**), selecciona las líneas y haz clic en **Citar** sobre la selección (**Citar desde la vista previa del archivo**, activada de forma predeterminada). El campo de texto recibe la ruta y los números de línea (por ejemplo `src/login.js:2-3`) y las líneas como bloque de código; escribe tu pregunta debajo.

**¿Puedo preguntar algo mientras el agente trabaja, sin detenerlo?** Escribe la pregunta y haz clic en **Preguntar en un chat lateral** en el campo de texto (**Chat lateral**, activado de forma predeterminada). Una copia de solo lectura del chat la responde mientras el chat sigue. En el chat lateral, **Traer de vuelta** pone la respuesta en el campo de texto del chat.

**¿Cómo le digo al agente qué cambiar en su diff?** En **Panel de cambios**, abre el diff del archivo, haz clic en **+** en una línea y escribe una nota (**Notas del diff**, activado de forma predeterminada). Luego haz clic en **Enviar al campo de texto**: las notas van al campo de texto con el archivo, los números de línea y las líneas.

**¿Cómo evito que la revisión automática pregunte por la misma herramienta en un chat?** Haz clic en **Permitir en este chat** en la tarjeta de aprobación. Solo cubre esa herramienta exacta en ese chat, durante 1 hora por defecto; revoca el permiso desde el chip de la cabecera. Cambia el tiempo en **Configuración → Composer Plus → Permitir en este chat**.

**Perdí mi iPhone. ¿Cómo evito que llegue a mi Mac?** Haz clic en **Conexión móvil**, abajo a la izquierda de la barra lateral, y haz clic en **Remove** junto a ese iPhone. Su clave deja de funcionar al instante; solo puede volver con un nuevo emparejamiento que apruebes en el Mac.

**¿Cómo continúo un chat de mi otro Mac desde este?** En el otro Mac, activa **Configuración → Composer Plus → Equipos remotos** y **Permitir que otros equipos abran este Mac**, haz clic en **Crear enlace de emparejamiento** y copia el enlace (envíatelo, por ejemplo con AirDrop o Notas). En este Mac, activa también **Equipos remotos**, elige **Añadir un equipo…** en el selector de la barra lateral izquierda (debajo del nombre de la marca, encima de **Nueva sesión**), pega el enlace, escribe un **Nombre** y haz clic en **Conectar**. Después haz clic en **Aprobar** en el otro Mac. Desde entonces, haz clic en el nombre de ese equipo en el selector: ocupa esta ventana. Haz clic en **Este Mac** en el mismo lugar para volver. Mientras tanto, los chats de este Mac siguen funcionando.

**¿Puedo bloquear Tether con Face ID?** Sí: en Tether, activa «Settings → Privacy → Lock with Face ID». Después, Tether pide Face ID (o el código) al abrirse y cuando vuelves a la app.

**¿Cómo muestro en la barra lateral de dsh solo los proyectos que usé hoy?** Barra lateral → opciones de vista (icono de controles deslizantes) → **Activos en las últimas 2 horas**. Selecciónalo otra vez para mostrar todos los proyectos.

**¿Cómo copio la ruta de la carpeta de un proyecto en dsh?** Haz clic derecho en el proyecto en la barra lateral → **Copiar ruta**.

**¿Cómo mantengo un proyecto en la parte superior de la barra lateral de dsh?** Haz clic derecho en el proyecto en la barra lateral → **Fijar proyecto**. Cada proyecto fijado aparece por encima de todo proyecto y grupo sin fijar (en **Árbol de espacios de trabajo**, un proyecto fijado dentro de un grupo también queda primero dentro de su grupo, y su copia superior lleva el nombre del grupo). **Desfijar proyecto** lo devuelve a su lugar. En dsh 0.2.0 y 0.2.1, haz clic derecho o pulsa Shift+F10 para abrir el menú de Composer Plus. Desde la versión 0.2.2 se usa el menú de proyecto de dsh, también accesible desde el botón «…». Con **Panel de estado del Asistente** activado, la copia superior también incluye un botón para las conversaciones del proyecto.

**¿Cómo contraigo a la vez todos los proyectos de la barra lateral de dsh?** Haz clic en el botón de contraer, junto a las opciones de vista (icono de controles deslizantes). Aparece mientras hay al menos un proyecto abierto.

**¿Cómo recibo notificaciones de macOS / Windows cuando una tarea de dsh termina o necesita aprobación?** Deja activada **Notificaciones en segundo plano** (lo está de forma predeterminada) y permite las notificaciones de DeepSeek Harness en los ajustes del sistema operativo.

**¿Puede dsh abrir por sí solo el chat que me hace una pregunta?** Sí, con **Abrir el chat en espera si estás inactivo** (activado por defecto): cuando un chat espera una respuesta, una aprobación o una revisión del plan y no usas dsh durante 30 segundos, dsh lo abre. Un chat que terminó un turno que aún no has leído (el punto verde) se abre de la misma forma, después de los naranjas. Mientras escribes, te desplazas o mueves el ratón, espera.

**¿Puedo ir directamente al siguiente chat que me espera?** Sí, con **Siguiente chat en espera** (activado por defecto): pulsa `Cmd+Shift+E` (`Ctrl+Shift+E` en Windows y Linux) o haz clic en el botón con el número en la cabecera de la barra lateral. Primero van los chats que hacen una pregunta o esperan una aprobación, después los que terminaron un turno que aún no has leído.

**¿Puedo responder a las opciones de un agente con un clic?** Sí, con **Botones de opciones** (activado por defecto): cuando una respuesta termina con una lista "Opciones", haz clic en un botón debajo de ella. Envía "Option N: …" como tu mensaje. En una tarjeta de pregunta del agente, pulsa 1–9.

**¿Puedo enviar la frase de aprobación del agente sin escribirla?** Sí, con **Botón Aprobar** (activado por defecto): cuando el agente necesita una aprobación escrita, escribe la frase en un bloque `onay`. Haz clic en **Aprobar** bajo la respuesta: la frase exacta se envía como tu mensaje, y Revisión automática la ve como tuya.

**¿Cómo cambio la interfaz de DeepSeek Harness a turco, español, japonés…?** Configuración → Composer Plus → **Idioma de la aplicación**.

**¿Cómo uso dsh desde mi iPhone?** Compila la app Tether desde `tether/ios` (Xcode), activa **Configuración → Composer Plus → Conexión móvil (iPhone)**, haz clic en **Conexión móvil** abajo a la izquierda, escanea el código QR (con la Cámara del iPhone o con **Scan code** en Tether), toca **Connect** y haz clic en **Approve**. Fuera de casa, usa Tailscale en los dos dispositivos.

**¿Cómo hago que Nueva sesión se abra siempre en el mismo proyecto?** Configuración → Composer Plus → **Espacio de trabajo predeterminado para Nueva sesión** → **Abrir Nueva sesión en** → elige el proyecto. El `+` junto a otro proyecto sigue abriendo ese proyecto.

**¿Cómo trabajo en varias funciones de un proyecto a la vez, cada una en su propia rama?** Con **Una rama por chat**: en la pantalla de chat nuevo, el botón de rama muestra **Nueva rama** de forma predeterminada: envía el primer mensaje. Cada chat tiene su propia rama y su carpeta de worktree, con tu `.env` y tu `node_modules` cuando `.worktreeinclude` los lista. La cabecera del chat muestra en qué rama estás.

**¿Puede la barra lateral mostrar cada rama de un proyecto y mover mi chat cuando el agente crea una rama?** Sí, con **Ramas en el árbol de espacios de trabajo** (desactivado por defecto): actívalo en Configuración → Composer Plus y elige **Opciones de vista** → **Árbol de espacios de trabajo** de dsh. Cada rama con un worktree en `<project>/.worktrees/` aparece dentro de su proyecto. Cuando pides al agente de la carpeta del proyecto que cree una rama y trabaje allí, y la carpeta no tiene cambios sin confirmar, el chat se mueve solo a la rama. Si borras la carpeta de la rama, sale de la lista; sus chats pasan a **Sin agrupar**.

**¿Puedo enviar una foto desde mi iPhone?** Sí. En un chat de Tether, toca **+** junto al campo de mensaje → Camera, Photos (hasta 4) o Paste image. Las fotos llegan al chat del Mac como adjuntos de tu mensaje, así que el modelo las ve.

**¿Puede dsh ejecutar el siguiente comando sin volver a preguntar al modelo?** Sí, con **Pasos planificados** (activada de forma predeterminada): desactívala en Configuración → Composer Plus. El modelo puede entonces planificar sus próximos comandos con una condición, por ejemplo «ejecuta las pruebas cuando la compilación pase», y Composer Plus ejecuta un paso sin una nueva llamada al modelo cuando el resultado cumple la condición. Las aprobaciones y el sandbox siguen igual.

**¿Puede el agente consultar a un modelo más potente a mitad de una tarea?** Sí, con **Modelo asesor** (desactivado de forma predeterminada): actívalo en Configuración → Composer Plus y elige su **Modelo**. El agente puede entonces llamar a la herramienta `advisor` en un punto de decisión difícil; el modelo que elegiste lee el chat y responde en el mismo turno. Cada chat tiene un número pequeño de usos (3 de forma predeterminada).

**¿De dónde viene el skill en turco y puedo quitarlo?** De [yucezerey/turkish-anti-ai-skill](https://github.com/yucezerey/turkish-anti-ai-skill) en GitHub (MIT). Composer Plus lo instala solo mientras **Idioma de la aplicación** es Türkçe, guarda solo sus archivos Markdown y no ejecuta ninguno de sus scripts. Para quitarlo, desactiva **Paquete de skill en turco** en Configuración → Composer Plus: el skill y la copia descargada se borran al momento.

**¿Cómo informo de un error o pido una función en Composer Plus?** Configuración → Composer Plus → **Informar de un problema…** (o menú **…** de un chat → **Informar de un problema de Composer Plus…**). Elige un tipo, descríbelo en tu propio idioma y haz clic en **Escribir borrador**. Revisa el borrador en inglés y luego haz clic en **Abrir issue**.

**¿Cómo puede el agente ordenar un código desordenado?** Escribe `/untangle-codebase` en un chat (**Desenredar el código**, activada de forma predeterminada), si quieres con un área, por ejemplo `/untangle-codebase src/api`. Primero el agente enumera las copias, los vínculos ocultos, los envoltorios innecesarios, el código muerto y los casos especiales; luego los corrige como un objetivo y vuelve a comprobar con subagentes. Iníciala en un chat de **Una rama por chat** para que el trabajo quede en su propia rama.

**¿Funciona con la app de escritorio?** Sí: Configuración → Plugins → **Añadir plugin** → `dsh-composer-plus`. Probado en dsh 0.2.2-rc.5, 0.2.3-alpha.2 y 0.2.3-alpha.3 (web). La app de escritorio no se probó en esta versión.

## Desarrollo

Las capturas se regeneran desde un dsh desechable con un modelo falso y proyectos de demostración inventados (`acme-web`, `weather-cli`, `docs-site`), así que no contienen datos reales. Las miniaturas de las funciones van a `assets/features/` (se incluyen en el paquete y se muestran en Configuración); las imágenes que solo usa el README van a `docs/images/` (no están en el paquete de npm):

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

**Regla para las funciones nuevas:** cada fila de función en Configuración → Composer Plus muestra una captura. Añade el id de la función a `SHOT_OF` en `client.js` y a `SHOTS` en `index.js`, e incluye `assets/features/<id>.webp` (tomada del dsh de demostración desechable, con la interfaz en inglés, de unos 60 kB o menos). Añade la función, con la misma imagen, a `docs/features.json` y ejecuta `npm run build:readme`: escribe las páginas de funciones `docs/features/<id>.md`, la lista de funciones de `README.md` y de cada `README.<id>.md` traducido, y la lista de `llms.txt`. `test/shots.test.mjs` falla cuando una función no tiene captura, y `test/browser-settings-shots.mjs` comprueba la página de Configuración real. La lista completa de comprobaciones para cada cambio está en [AGENTS.md](AGENTS.md).

Las pruebas ejecutan el `client.js` real contra un React/DOM falso, y el `index.js` real (la parte Host) contra un repositorio git temporal. Las pruebas de la pasarela de Tether (`test/tether-gateway.test.mjs`) usan un host de dsh simulado y una pasarela TLS real. La app de iPhone está en `tether/ios` (consulta [tether/README.md](tether/README.md) y [tether/AGENTS.md](tether/AGENTS.md)). El archivo [docs/ROUTES.md](docs/ROUTES.md) muestra cada ruta del Host, su petición y si Tether puede llamarla. `PLAYWRIGHT=… node test/browser-history.mjs <dsh lib/bin.js>` comprueba el historial de entrada en un navegador real contra un `dsh web` desechable con su propio `DSH_HOME`; con la URL de un `dsh web` en marcha (`'<dsh web URL with ?token=…>'`) comprueba solo el paso con la función activada.

Los paquetes de idioma son archivos JSON solo de datos en `locales/<id>.json`, que `npm run build:locales` incrusta en la única entrada del cliente (sin servicio de traducción ni descarga en tiempo de ejecución). `npm test` comprueba en cada paquete que estén todas las claves, que los marcadores de posición y los saltos de línea sean idénticos, y el comportamiento del idioma del sistema y de la elección manual. Para comprobaciones aisladas en la app real con un Playwright instalado localmente:

```sh
PLAYWRIGHT=/path/to/playwright node test/browser-language.mjs /path/to/dsh/lib/bin.js
```

## License

MIT

`assets/skills/untangle-codebase/SKILL.md` es la skill `untangle-codebase` de [caldoai/skills](https://github.com/caldoai/skills), © 2026 Maze, con licencia MIT ([su licencia](assets/skills/untangle-codebase/LICENSE)).

El control conserva una cantidad limitada de huellas de resultados y posiciones de líneas. La orientación sobre solapamientos nunca bloquea la tarea; solo pueden rechazarse llamadas idénticas con resultados sin cambios. Los comandos desconocidos se comparan exactamente. No demuestra la finalización ni detecta todos los bucles semánticos.
