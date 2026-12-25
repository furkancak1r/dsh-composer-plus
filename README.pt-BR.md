# dsh-composer-plus — Composer Plus para DeepSeek Harness

<div align="center">

[![npm](https://img.shields.io/npm/v/dsh-composer-plus)](https://www.npmjs.com/package/dsh-composer-plus)
[![test](https://github.com/furkancak1r/dsh-composer-plus/actions/workflows/test.yml/badge.svg)](https://github.com/furkancak1r/dsh-composer-plus/actions/workflows/test.yml)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

[English](README.md) · [中文](README.zh.md) · [Türkçe](README.tr.md) · [Español](README.es.md) · **Português (Brasil)** · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Bahasa Indonesia](README.id.md) · [Tiếng Việt](README.vi.md) · [हिन्दी](README.hi.md)

Esta é uma tradução. A versão de referência é o [README.md](README.md) em inglês.

Recursos práticos no estilo do Codex para a interface desktop e web do [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (dsh): um painel de alterações, ideias de recursos em cartões para deslizar, pesquisa na barra lateral pelo texto das mensagens, reversão de turnos com restauração de arquivos, exclusão de chats para o Lixo, o nome do projeto abaixo do editor de mensagens, status do projeto na barra lateral, histórico de entrada, um atalho para o modo de plano, Continuar com um clique, retomada dos chats em execução depois de reiniciar, arrastar e soltar na fila, deeplinks de sessão, exportação do chat como Markdown, autorizações da Revisão automática por chat, notificações em segundo plano, o chat do assistente Damon, um quadro de tarefas para os chats, memória do projeto, acesso pelo iPhone com o app Tether e atualizações automáticas.

**Em uma linha:** um único plugin do DeepSeek Harness (npm `dsh-composer-plus`, exibido como **Composer Plus** em Configurações → Plugins) que adiciona um painel de alterações do git, cartões de ideias de recursos no estilo Tinder, pesquisa na barra lateral que também encontra palavras nas mensagens, ↶ Reverter turno (apenas o chat, ou chat e arquivos), Excluir chat, o nome do projeto abaixo do editor de mensagens, histórico de entrada com ↑/↓, alternância de `/plan` com Shift+Tab, ▶ Continuar com um clique, Retomar após reiniciar, reordenação da fila com arrastar e soltar, Copiar link da sessão, Exportar como Markdown, “Permitir neste chat” na Revisão automática, notificações em segundo plano, o chat do assistente Damon, um quadro de tarefas para os chats, memória do projeto, acesso pelo iPhone (Conexão móvel, app Tether), 11 idiomas extras na interface e atualizações automáticas.

<p align="center"><img src="docs/images/hero.webp" width="820" alt="DeepSeek Harness com o Composer Plus: o projeto em execução mostra um indicador de carregamento na barra lateral e o painel de alterações mostra um diff do git"></p>
<p align="center"><img src="docs/images/damon.webp" width="820" alt="Chat do Damon com seu painel de status (dados de demonstração)"></p>

</div>

<!-- BEGIN GENERATED CONTENTS: the links follow the headings of this file; run npm run build:readme -->

## Índice

- [Instalação](#instalação)
- [Recursos](#recursos)
- [Configurações](#configurações)
- [Atalhos de teclado](#atalhos-de-teclado)
- [Compatibilidade](#compatibilidade)
- [Privacidade e segurança](#privacidade-e-segurança)
- [Solução de problemas](#solução-de-problemas)
- [Limites](#limites)
- [Perguntas frequentes](#perguntas-frequentes)
- [Desenvolvimento](#desenvolvimento)
- [License](#license)

<!-- END GENERATED CONTENTS -->

Plugin não oficial da comunidade. A verificação de atualizações faz chamadas de rede (releases do GitHub e registro do npm); desative **Atualizações automáticas** para que elas não aconteçam ao iniciar. **Pacote de skill em turco** (ligado por padrão) baixa o turkish-anti-ai-skill do GitHub e procura uma versão nova uma vez por dia, somente enquanto **Idioma do aplicativo** for Türkçe; desligue-o em **Configurações → Composer Plus** para parar essas chamadas. **Ideias de recursos** chama o próprio modelo do seu chat só quando você clica em **Sugerir recursos**. **Previsão da próxima mensagem** (ativada por padrão) chama o modelo escolhido nas Configurações (o padrão do dsh, a menos que você escolha outro) uma vez após cada turno concluído, sem nenhum clique. Desative-a em **Configurações → Composer Plus** para parar essas chamadas. **Completar ao digitar** (desativado por padrão) chama o modelo escolhido para ele (por padrão, o da previsão) a cada pausa enquanto você digita, depois que você o ativa. **Melhorar prompt** só chama um modelo quando você clica na varinha mágica dele. **Quadro de tarefas** chama o modelo do novo chat uma vez para as etiquetas de cada tarefa que você inicia no quadro. Com a configuração **Resumo com IA** (o padrão é **Rápido (sem IA)**), ele também chama o modelo de um chat em andamento para uma nota curta de progresso enquanto você olha o progresso dessa tarefa no quadro ou no Tether. **Verificação da meta** (ativada por padrão) chama um modelo uma vez cada vez que o agente marca uma `/goal` como concluída em uma rodada automática. Estes recursos vêm ativados por padrão e chamam um modelo sem nenhum clique: **Avisos de chats no Assistente** (um turno do chat do assistente para cada grupo de avisos), **Sugestões automáticas de memória** (no máximo uma chamada depois de um turno concluído), **Revisão automática da fila** (inicia até 8 tarefas da fila do Damon por vez), **Continuação de meta** (o dsh inicia a próxima rodada de uma `/goal` ativa) e **Retomar após reiniciar** (os chats interrompidos quando o dsh fechou). **Retomar após uma queda do AIProxy** (ativado por padrão) também continua os chats interrompidos por uma queda do AIProxy, no máximo duas vezes por hora em cada chat. Quando o idioma do aplicativo não é o inglês, **Painel de status do Assistente** (ativado por padrão) chama o modelo padrão do dsh para traduzir as novas linhas de resultado das tarefas de subagentes. **Etapas planejadas** (ativado por padrão) acrescenta cerca de 500 tokens às solicitações de um chat. Você pode desativar cada um em **Configurações → Composer Plus**. **Conexão móvel** (desativada por padrão) só aceita conexões do iPhone vindas da sua rede local ou da sua tailnet depois que você a ativa.

## Instalação

**App desktop:** Configurações → Plugins → **Adicionar plugin** → digite `dsh-composer-plus` → **Ativar agora**.
Você também pode colar `https://github.com/furkancak1r/dsh-composer-plus` em vez do nome do npm.

**Perfil web / CLI:**

```sh
dsh plugin --profile web add dsh-composer-plus
```

Depois, reinicie o dsh. (A CLI não consegue instalar no perfil desktop; quem gerencia esse perfil é o app.)

> O pnpm do dsh ignora versões publicadas há menos de 24 horas. Logo depois de uma nova versão, informe a versão: `dsh-composer-plus@1.54.0`.

## Recursos

<!-- BEGIN GENERATED FEATURES: edit docs/features.json, then run npm run build:readme -->

- <a id="feature-changespanel"></a>[Painel de alterações](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-changespanel)
- <a id="feature-featureideas"></a>[Ideias de recursos](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-featureideas)
- <a id="feature-contentsearch"></a>[Pesquisa no conteúdo](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-contentsearch)
- <a id="feature-turnrollback"></a>[Reverter turno](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-turnrollback)
- <a id="feature-deletechat"></a>[Excluir chat](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-deletechat)
- <a id="feature-projectname"></a>[Nome do projeto no compositor](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-projectname)
- <a id="feature-inputhistory"></a>[Histórico de entrada](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-inputhistory)
- <a id="feature-plantoggle"></a>[Modo de plano com Shift+Tab](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-plantoggle)
- <a id="feature-keepfocus"></a>[Manter o foco no editor](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-keepfocus)
- <a id="feature-longpaste"></a>[Colagem longa como arquivo](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-longpaste)
- <a id="feature-questionfit"></a>[Ajustar o cartão de pergunta à janela](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-questionfit)
- <a id="feature-headerfit"></a>[Ajustar o cabeçalho do chat à janela](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-headerfit)
- <a id="feature-windowsize"></a>[Lembrar o tamanho da janela](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-windowsize)
- <a id="feature-codextheme"></a>[Tema escuro Codex](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-codextheme)
- <a id="feature-lightspinners"></a>[Indicadores de execução leves](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-lightspinners)
- <a id="feature-uimotion"></a>[Animações da interface](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-uimotion)
- <a id="feature-subagentrunning"></a>[Subagentes em execução no cabeçalho do chat](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-subagentrunning)
- <a id="feature-continuebutton"></a>[Continuar com um clique](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-continuebutton)
- <a id="feature-resumeafterrestart"></a>[Retomar após reiniciar](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-resumeafterrestart)
- <a id="feature-outageresume"></a>[Retomar após uma queda do AIProxy](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-outageresume)
- <a id="feature-queuereorder"></a>[Arrastar e soltar na fila](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-queuereorder)
- <a id="feature-queueedit"></a>[Editar mensagem na fila no lugar](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-queueedit)
- <a id="feature-stopsendfirst"></a>[Prioridade à mensagem enviada após Parar](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-stopsendfirst)
- <a id="feature-copydeeplink"></a>[Copiar link da sessão](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-copydeeplink)
- <a id="feature-copymessagelink"></a>[Copiar link da mensagem](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-copymessagelink)
- <a id="feature-exportmarkdown"></a>[Exportar chat como Markdown](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-exportmarkdown)
- <a id="feature-copyprojectpath"></a>[Copiar caminho do projeto](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-copyprojectpath)
- <a id="feature-projectpin"></a>[Fixar projetos](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-projectpin)
- <a id="feature-projectpicker"></a>[Busca de projetos em um novo chat](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-projectpicker)
- <a id="feature-defaultworkspace"></a>[Espaço de trabalho padrão para Nova sessão](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-defaultworkspace)
- <a id="feature-findinchat"></a>[Buscar no chat](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-findinchat)
- <a id="feature-worktreechats"></a>[Um branch por chat](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-worktreechats)
- <a id="feature-mergedworktreecleanup"></a>[Limpar árvores de trabalho mescladas](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-mergedworktreecleanup)
- <a id="feature-branchtree"></a>[Branches na árvore de workspaces](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-branchtree)
- <a id="feature-nextprediction"></a>[Previsão da próxima mensagem](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-nextprediction)
- <a id="feature-typingcompletion"></a>[Completar ao digitar](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-typingcompletion)
- <a id="feature-promptimprove"></a>[Melhorar prompt](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-promptimprove)
- <a id="feature-goalcheck"></a>[Verificação da meta](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-goalcheck)
- <a id="feature-goalcontinue"></a>[Continuação de meta](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-goalcontinue)
- <a id="feature-handoffchat"></a>[Continuar em um novo chat](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-handoffchat)
- <a id="feature-contextbreakdown"></a>[Detalhamento do contexto](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-contextbreakdown)
- <a id="feature-plannedsteps"></a>[Etapas planejadas](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-plannedsteps)
- <a id="feature-advisor"></a>[Modelo consultor](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-advisor)
- <a id="feature-turkishskill"></a>[Pacote de skill em turco](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-turkishskill)
- <a id="feature-untanglecodebase"></a>[Desembaraçar o código](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-untanglecodebase)
- <a id="feature-protectedfiles"></a>[Arquivos protegidos](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-protectedfiles)
- <a id="feature-blockedcommands"></a>[Comandos bloqueados](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-blockedcommands)
- <a id="feature-taskboard"></a>[Quadro de tarefas](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-taskboard)
- <a id="feature-pdos"></a>[Hoje e tarefas](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-pdos)
- <a id="feature-watchers"></a>[Monitores](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-watchers)
- <a id="feature-durablejobs"></a>[Trabalhos persistentes](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-durablejobs)
- <a id="feature-loginrunner"></a>[Iniciar o dsh ao fazer login](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-loginrunner)
- <a id="feature-virtualmemory"></a>[Memória virtual do Damon](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-virtualmemory)
- <a id="feature-assistant"></a>[Assistente](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-assistant)
- <a id="feature-assistantapart"></a>[Assistente separado dos chats](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-assistantapart)
- <a id="feature-assistantchatview"></a>[Só mensagens no Assistente](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-assistantchatview)
- <a id="feature-assistantcallouts"></a>[Caixas do assistente](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-assistantcallouts)
- <a id="feature-assistantfree"></a>[Assistente sempre livre](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-assistantfree)
- <a id="feature-assistantnotify"></a>[Avisos de chats no Assistente](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-assistantnotify)
- <a id="feature-assistanttodos"></a>[Painel de status do Assistente](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-assistanttodos)
- <a id="feature-assistantautoqueue"></a>[Revisão automática da fila](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-assistantautoqueue)
- <a id="feature-assistantreplycards"></a>[Cartões de resposta do assistente](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-assistantreplycards)
- <a id="feature-projectmemory"></a>[Memória do projeto](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-projectmemory)
- <a id="feature-memoryhistory"></a>[Histórico de versões da memória](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-memoryhistory)
- <a id="feature-memoryexport"></a>[Exportar a memória para AGENTS.md](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-memoryexport)
- <a id="feature-memorysource"></a>[Link de origem das notas da memória](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-memorysource)
- <a id="feature-memorycopy"></a>[Copiar a memória para outro projeto](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-memorycopy)
- <a id="feature-memorystale"></a>[Encontrar notas de memória desatualizadas](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-memorystale)
- <a id="feature-memoryperchat"></a>[Não usar a memória neste chat](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-memoryperchat)
- <a id="feature-memorysuggest"></a>[Sugestões automáticas de memória](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-memorysuggest)
- <a id="feature-allowforchat"></a>[Permitir neste chat](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-allowforchat)
- <a id="feature-rejectnote"></a>[Rejeitar com nota](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-rejectnote)
- <a id="feature-secretinput"></a>[Entrada secreta](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-secretinput)
- <a id="feature-quotereply"></a>[Citar na resposta](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-quotereply)
- <a id="feature-previewquote"></a>[Citar da prévia do arquivo](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-previewquote)
- <a id="feature-sidechat"></a>[Chat paralelo](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-sidechat)
- <a id="feature-diffcomments"></a>[Notas no diff](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-diffcomments)
- <a id="feature-projectstatus"></a>[Status do projeto](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-projectstatus)
- <a id="feature-sessionbranch"></a>[Branch do Git nas linhas de chat](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-sessionbranch)
- <a id="feature-markprojectread"></a>[Marcar tudo como lido](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-markprojectread)
- <a id="feature-activeprojectsfirst"></a>[Projetos ativos primeiro](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-activeprojectsfirst)
- <a id="feature-recentprojects"></a>[Filtro de projetos recentes](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-recentprojects)
- <a id="feature-collapseprojects"></a>[Recolher todos os projetos](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-collapseprojects)
- <a id="feature-statusorder"></a>[Ordenar por status](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-statusorder)
- <a id="feature-notifications"></a>[Notificações em segundo plano](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-notifications)
- <a id="feature-idleswitch"></a>[Abrir o chat em espera quando ocioso](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-idleswitch)
- <a id="feature-nextwaiting"></a>[Próximo chat em espera](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-nextwaiting)
- <a id="feature-optionpicks"></a>[Botões de opções](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-optionpicks)
- <a id="feature-approvebutton"></a>[Botão Aprovar](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-approvebutton)
- <a id="feature-language"></a>[Idioma do aplicativo](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-language)
- <a id="feature-mobileconnect"></a>[Conexão móvel (iPhone)](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-mobileconnect)
- <a id="feature-remotecomputers"></a>[Computadores remotos](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-remotecomputers)
- <a id="feature-autoupdate"></a>[Atualizações automáticas](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-autoupdate)
- <a id="feature-featurefilter"></a>[Filtro ativados/desativados](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-featurefilter)
- <a id="feature-categoryfilter"></a>[Filtro por categoria](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-categoryfilter)
- <a id="feature-issuereport"></a>[Relatar uma issue](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-issuereport)
- <a id="feature-backup"></a>[Backup](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-backup)
- <a id="feature-autobackup"></a>[Backup automático](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-autobackup)
- <a id="feature-sessiondoctor"></a>[Verificação de logs de sessão](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-sessiondoctor)
- <a id="feature-rescueconsole"></a>[Console de resgate](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-rescueconsole)
- <a id="feature-agentprofiles"></a>[Perfis de agente](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-agentprofiles)
- <a id="feature-auditlog"></a>[Log de auditoria de ações](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-auditlog)
- <a id="feature-diagnostics"></a>[Diagnóstico](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-diagnostics)
- <a id="feature-turnduration"></a>[Duração da resposta](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-turnduration)
- <a id="feature-instructioncheck"></a>[Verificação de arquivos de instruções](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-instructioncheck)
- <a id="feature-lostrulewarning"></a>[Aviso de regras perdidas](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-lostrulewarning)
- <a id="feature-reviewlock"></a>[Trava de revisão](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md#feature-reviewlock)

<!-- END GENERATED FEATURES -->

Botões, dicas, avisos e notificações seguem o idioma selecionado no dsh (veja Idioma do aplicativo abaixo).

## Configurações

Cada recurso pode ser ativado ou desativado separadamente em **Configurações → Composer Plus** do dsh. Cada linha tem uma pequena captura de tela: passe o mouse sobre ela para ver uma prévia maior e clique para abri-la em tamanho real (`Esc` fecha). A caixa **Pesquisar recursos** no topo filtra a página por nome ou descrição (em qualquer idioma, sem diferenciar maiúsculas, minúsculas e acentos); `Esc` limpa a caixa. Ao lado, **Todos**, **Ativados** e **Desativados** mostram todos os recursos, só os ativados ou só os desativados (desative **Filtro ativados/desativados** para ocultá-los). Depois deles, o menu **Categoria** mostra só os recursos de uma parte do dsh, por exemplo **Compositor e fila** (desative **Filtro por categoria** para ocultá-lo). Cada linha tem uma chave e uma breve descrição; as alterações valem na hora, sem reiniciar, e ficam salvas naquele dispositivo. O pequeno **?** ao lado do nome de uma linha abre a linha desse recurso na [página de recursos](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/pt-BR.md) no idioma da interface do dsh. Tudo vem ativado por padrão, exceto estes 14 recursos: **Conexão móvel (iPhone)**, **Computadores remotos**, **Completar ao digitar**, **Branches na árvore de workspaces**, **Backup automático**, **Modelo consultor**, **Tema escuro Codex**, **Colagem longa como arquivo**, **Iniciar o dsh ao fazer login**, **Limpar árvores de trabalho mescladas**, **Perfis de agente**, **Log de auditoria de ações**, **Verificação de arquivos de instruções** e **Trava de revisão**. Uma chave que você desativou continua desativada. O Host do dsh guarda a chave de cada recurso cujo trabalho roda no Host, então essa chave vale para todas as janelas e continua depois de reiniciar. O Host também guarda o **Modelo** escolhido para a **Previsão da próxima mensagem**, o de **Completar ao digitar** (por padrão **Igual à previsão da próxima mensagem**), o de **Melhorar prompt**, o de **Verificação da meta** (ambos por padrão **Igual ao modelo do chat**) e o **Limite de tempo** de **Permitir neste chat** (1 hora por padrão). **Pesquisa no conteúdo** só muda depois de reiniciar o dsh (o dsh lê essa chave ao iniciar); até lá, a linha dela diz **Reinicie o dsh para aplicar esta alteração.**

<p align="center"><img src="docs/images/settings.webp" width="720" alt="Configurações → Composer Plus: pesquisa de recursos, seletor de idioma, linha de atualização e uma chave para cada recurso, com prévia da captura de tela ao passar o mouse"></p>

### Idioma do aplicativo

Abra **Configurações → Composer Plus → Idioma do aplicativo** e escolha **Idioma do sistema** ou um dos 13 idiomas:

English · 中文 · Türkçe · Español · Português (Brasil) · Français · Deutsch · Русский · 日本語 · 한국어 · Bahasa Indonesia · Tiếng Việt · हिन्दी

<p align="center"><img src="docs/images/language-tr.webp" width="720" alt="Interface do DeepSeek Harness em Türkçe"></p>

O app inteiro muda na hora. A escolha é a própria `locale.preference` salva do dsh (a mesma de Geral → Idioma), então ela continua depois de reiniciar. **Idioma do sistema** limpa essa escolha: o app desktop segue o idioma do sistema operacional, a interface web segue o idioma do navegador, e um idioma sem suporte volta para o inglês. Instalar o plugin nunca substitui um idioma que você já escolheu.

Cada pacote tem 6.845 textos: todos os textos da interface do dsh `0.2.2-rc.5`, `0.2.3-alpha.2` e `0.2.3-alpha.3` (chats, barra lateral, configurações, aprovações, agendamentos, prévias de arquivos, gerenciador de plugins, mercado de plugins), os controles do próprio plugin e o popular plugin [dsh-rewind](https://github.com/SiriLee/dsh-rewind). Não são traduzidos: suas mensagens, a saída do modelo, o código, os nomes dos comandos de barra (`/plan`, `/compact`), rótulos definidos pelo provedor, como o esforço de raciocínio `High`, os textos de outros plugins e os menus nativos e caixas de diálogo de atualização do app desktop (o dsh só os oferece em inglês e chinês). Textos adicionados por uma versão mais nova do dsh aparecem em inglês até que os pacotes sejam atualizados. Se outro plugin já fornece um idioma, esse plugin continua com ele. A partir do dsh 0.2.2, o próprio dsh traz 日本語, Español, Français, Deutsch e Русский: nesses idiomas são usados os textos do próprio dsh, e o pacote adiciona só os textos do plugin (Português (Brasil) continua um idioma separado, ao lado do Português do dsh).

## Atalhos de teclado

| Tecla | Onde | Ação |
|---|---|---|
| `↑` / `↓` | editor de mensagens vazio | mensagem enviada anterior / seguinte |
| `Shift+Tab` | editor de mensagens | adicionar/remover `/plan `, ou sair do modo de plano |
| `↑` / `↓` | alça da fila com foco | mover a mensagem na fila |
| `Esc` | ao arrastar | cancelar a movimentação |
| `→` / `←` | página Ideias de recursos | criar / pular o cartão do topo |
| `↓` | página Ideias de recursos | salvar o cartão do topo na lista Depois do projeto |
| `↑` | página Ideias de recursos | criar agora o cartão do topo, sem plano |
| `Z` | página Ideias de recursos | trazer de volta o último cartão pulado |
| `Enter` | menu de projetos de um novo chat, caixa de busca | escolher o primeiro resultado |
| `↑` / `↓` | menu de projetos de um novo chat | passar pelos projetos exibidos |
| `Esc` | menu de projetos de um novo chat, caixa de busca | limpar a busca (pressione de novo para fechar o menu) |
| `Tab` | editor de mensagens vazio com uma previsão | colocar a previsão no editor |
| `Tab` | complemento cinza após o cursor | adicionar o complemento à mensagem |
| `Esc` | editor de mensagens vazio com uma previsão | esconder a previsão |
| `Cmd/Ctrl+Z` | editor de mensagens, depois de **Melhorar prompt** | trazer de volta o texto que você digitou |
| `Esc` | editor de mensagens, enquanto **Melhorar prompt** trabalha | cancelar a melhoria |
| `Enter` / `Esc` | editor da mensagem na fila | salvar / cancelar a edição |
| `Cmd+F` no Mac, `Ctrl+F` no Windows e no Linux | chat aberto | abrir **Buscar no chat** |
| `Enter` / `Shift+Enter`, `↓` / `↑` | caixa do **Buscar no chat** | próxima / anterior ocorrência |
| `Esc` | caixa do **Buscar no chat** | fechar a caixa |
| `Cmd+Shift+E` no Mac, `Ctrl+Shift+E` no Windows e no Linux | em qualquer lugar do dsh | abrir o **Próximo chat em espera** (mude na página de atalhos de teclado do dsh) |
| `Cmd+Shift+K` no Mac, `Ctrl+Shift+K` no Windows e no Linux | em qualquer lugar do dsh | abrir o **Quadro de tarefas** (mude na página de atalhos de teclado do dsh) |
| `1`–`9` | cartão de pergunta do dsh, fora do campo de resposta | escolher essa opção (**Botões de opções**) |

Um menu `/` ou `@` aberto fica com essas teclas para ele.

## Compatibilidade

Testado no dsh `0.2.2-rc.5`, `0.2.3-alpha.2`, `0.2.3-alpha.3`, `0.3.0-rc.2`, `0.3.0-rc.5` e `0.4.0-alpha.1` (web). O app desktop não foi testado nesta versão. A CI executa os testes a cada push. No `0.3.0-rc.5` e no `0.4.0-alpha.1` (2026-12-24), 103 de 107 testes de navegador passaram. Os outros 4 também falham no `0.3.0-rc.4`.

## Privacidade e segurança

- **Continuar:** o endpoint local autenticado só retoma o último turno interrompido, rejeita pedidos antigos ou duplicados e mantém os hooks de aprovação existentes. Ele não envia uma nova mensagem do usuário.
- **Retomar após reiniciar:** ativado por padrão. Desative em **Configurações → Composer Plus**. A parte Host guarda só os IDs dos chats e os horários de início em `$DSH_HOME/storages/dsh-composer-plus/resume.json` (acesso só para o dono), e esse arquivo não sai do seu computador. Ela só continua um chat quando o próprio log do dsh indica que foi o dsh (e não você) que interrompeu o último turno. As aprovações e a Revisão automática valem para o turno retomado, como de costume. Esse turno chama o modelo do chat.

- **Painel de alterações:** o git roda somente leitura no seu computador, na própria pasta do chat, pelo canal `/api` autenticado do dsh. Ele nunca faz commit, stage ou fetch, e só mostra caminhos que o próprio git listou. A árvore lista até 1000 branches locais e remotos e mostra os 300 commits mais recentes de um branch: a linha do primeiro pai, então um commit de merge representa os commits que ele trouxe. Ela nunca troca de branch (checkout). **Este chat** lê o log do próprio chat para achar os arquivos que as ferramentas de arquivo dele gravaram e os compara com o snapshot de Reverter turno do chat em uma pasta temporária que é excluída na hora; ele não grava nada no seu repositório nem no armazenamento de snapshots.
- **Ideias de recursos:** nada é executado até você clicar em **Sugerir recursos**. Então a parte Host lê só a própria pasta do chat (o navegador nunca envia um caminho): os nomes das entradas do nível superior, os primeiros 6 kB do README, do AGENTS.md e do manifesto (`package.json`, `pyproject.toml`, `Cargo.toml`, `go.mod`, …), um esboço do resto do README (títulos, linhas de tabela, itens de lista; no máximo 6 kB) e os títulos dos commits mais recentes (`git log --format=%s`, no máximo 6 kB), no máximo 28 kB no total. Ela ignora `.env*`, arquivos de chave e pastas como `node_modules`, e só lê arquivos comuns que ficam dentro da pasta: um symlink que aponta para fora da pasta, um FIFO ou um dispositivo é ignorado. Esse resumo vai para o modelo que o chat usa, pelas próprias configurações de provedor do dsh, como uma única solicitação; ele não é adicionado a nenhum chat. Nada no projeto é gravado. Uma ideia deslizada para a direita inicia um novo chat no modo de plano, então as aprovações e a revisão do plano valem como de costume. **Criar agora** inicia o chat sem o modo de plano: o modelo pode alterar arquivos na hora, com as aprovações de costume do chat e a Revisão automática. As ideias salvas para depois (título, resumo, motivo, esforço) ficam guardadas com o caminho da pasta do projeto em `storages/dsh-composer-plus/later.json`, dentro da pasta home do dsh (arquivo só para o dono); nada vai para o projeto. O histórico de ideias sugeridas (título, resumo, motivo, esforço, data, se foi iniciada) fica guardado da mesma forma em `storages/dsh-composer-plus/idea-history.json`, no máximo 200 por projeto (as mais antigas saem primeiro); os títulos dele vão para o modelo no próximo **Sugerir recursos** ou **Obter sugestões** desse projeto. A página **Obter sugestões** envia o mesmo resumo do mesmo modo, só quando você clica em **Obter sugestões**.
- **Pesquisa no conteúdo:** nenhum código novo pesquisa seus chats: o plugin só ativa o índice de mensagens do próprio dsh (SQLite FTS5, `dsh-session-query-sqlite`) e dá a ele um arquivo, `$DSH_HOME/cache/composer-plus/session-search.db` (arquivo e pasta só para o dono). O arquivo guarda o texto das suas mensagens e das mensagens do assistente, então é tão privado quanto os logs de chat em `$DSH_HOME/sessions`. Nada sai do seu computador. Ele é uma cópia que o dsh consegue refazer: você pode excluí-lo enquanto o dsh estiver fechado. A chave fica em `$DSH_HOME/storages/dsh-composer-plus/content-search.json`.
- **Reverter turno:** antes de cada mensagem sua, o Host tira um snapshot git da pasta do chat em um armazenamento próprio, `$DSH_HOME/cache/composer-plus/rollback/<chat>.git` (pasta só para o dono). Ele guarda cópias dos arquivos dessa pasta que o git enxerga (não os arquivos ignorados), então é tão privado quanto o projeto. Ele lê os objetos do seu repositório (sem copiar o que o git já tem) e nunca grava no index, no `HEAD`, nos branches, nas tags, no stash ou na configuração do seu repositório; a única mudança que o git faz ali é atualizar a data e hora dos arquivos de objeto que ele reaproveita (isso adia a limpeza deles pelo `git gc`). Uma reversão com arquivos só grava arquivos comuns dentro da pasta do chat; ela ignora symlinks, pipes e qualquer coisa fora da pasta. Nada sai do seu computador. Você pode excluir o armazenamento enquanto o dsh estiver fechado (aí a reversão só funciona para o chat, até haver novas mensagens). **Excluir chat** também exclui o armazenamento de um chat. A chave fica em `$DSH_HOME/storages/dsh-composer-plus/rollback.json`. Uma reversão com arquivos também guarda os arquivos como estavam logo antes dela (`refs/r/…` no mesmo armazenamento), para **Refazer**; as reversões refeitas ficam listadas em `$DSH_HOME/storages/dsh-composer-plus/redone.json` (acesso só para o dono).
- **Abrir issue no GitHub** (Ideias de recursos → lista **Depois**): só é executado quando você clica. A parte Host executa o seu próprio GitHub CLI (`gh issue create`) na pasta do chat, com o título e o resumo salvos da ideia (e por que ela importa); o `gh` usa o próprio login e o remoto do GitHub da pasta, então a issue vai para esse repositório com a sua conta, e o GitHub a mostra para todos que podem ver esse repositório. O dsh remove dos comandos que inicia as variáveis com nome de token; se você deu um token ao `gh` por `GH_TOKEN` ou `GITHUB_TOKEN`, o plugin passa só essas variáveis ao `gh`. O link da issue fica guardado com a ideia em `later.json`.
- **Relatar uma issue** (Configurações → Composer Plus → **Relatar uma issue…**, ou o menu **…** de um chat → **Relatar uma issue do Composer Plus…**): nada é executado até você clicar. **Escrever rascunho** envia só o tipo e o texto que você digitou (não o chat, não o projeto) para o modelo padrão do dsh, como uma única solicitação. A parte Host adiciona uma linha com as versões do Composer Plus, do dsh e do sistema operacional e troca o caminho da sua pasta home por `~`. **Abrir issue** executa o seu próprio GitHub CLI (`gh issue create --repo furkancak1r/dsh-composer-plus`) com o seu login do `gh`, então a issue é pública e mostra a sua conta do GitHub. Um texto que parece uma chave, um token ou uma senha é recusado e não sai do seu Mac.
- **Chats que alteraram este arquivo** (Alterações, menu "…" de um arquivo): a parte Host lê os registros dos chats cuja pasta está no mesmo repositório, do jeito que o dsh os guarda, e responde com o título de cada chat, o horário e a primeira linha do pedido; ela nunca abre o arquivo em si.
- **Branch do Git nas linhas de chat:** a parte Host executa `git branch --show-current` (somente leitura) na pasta do chat quando um turno começa e quando termina, e guarda só o ID do chat, o nome do branch e o horário em `$DSH_HOME/storages/dsh-composer-plus/session-branches.json` (arquivo só para o dono, os 2000 chats mais recentes). A chave fica em `branches.json`, ao lado dele.
- **Buscar no chat** roda só na página: ele lê o texto que a página mostra e não envia nada.
- **Exportar chat como Markdown:** a parte Host lê só o próprio log do chat (as mesmas mensagens que o dsh mostra) e as entrega à página; ela não lê nenhum arquivo do projeto e não envia nada pela rede. O Markdown vai só para a sua área de transferência ou para o arquivo que você salva.
- **Excluir chat:** move as pastas de log do próprio chat (`$DSH_HOME/sessions/<project>/<chat>`) para o Lixo. A pasta do projeto não é tocada.
- **Permitir neste chat:** as autorizações ficam guardadas, com o horário em que foram dadas, em `$DSH_HOME/storages/dsh-composer-plus/chat-grants.json` (acesso só para o dono). Uma autorização cobre uma ferramenta exata em um chat, até o fim do limite de tempo (1 hora por padrão). Se essa ferramenta pode gravar, a autorização também cobre qualquer gravação. Revogue-a pelo chip no cabeçalho.
- A Revisão automática continua sendo executada em toda chamada; falhas de revisão nunca são permitidas automaticamente.
- **Conexão móvel:** fica desativada até você ativar. Enquanto está ativada, a parte Host executa o gateway do Tether: HTTPS na porta 19390, que só aceita a sua sub-rede Wi-Fi e a sua tailnet (100.64.0.0/10), e uma página de pareamento em `127.0.0.1:19391` (só neste Mac). Um celular precisa de um código de uso único do código QR (válido por 5 minutos) e de você clicar em **Approve** no Mac. O celular fixa o certificado do gateway. O Mac guarda só um hash do token de cada celular (30 dias, renovado enquanto estiver em uso); **Remove** fecha na hora as conexões daquele celular. Os celulares só podem chamar uma lista permitida de métodos do dsh (chats, prompts, anexos, comandos de barra, aprovações, perguntas, modelos, agentes, metas), não configurações, credenciais, o navegador de arquivos ou o terminal. "Tailscale only" recusa toda conexão vinda da rede local, inclusive as que já estão abertas. O registro de acesso guarda as 200 tentativas de conexão mais recentes (horário, endereço IP, nome do aparelho, permitida ou recusada, e o motivo) em `access.json`; ele nunca guarda um token nem um código de pareamento. Dados: `$DSH_HOME/storages/dsh-composer-plus/mobile/` (arquivos só para o dono). Detalhes: [tether/README.md](tether/README.md).
- **Computadores remotos:** o recurso fica desativado até você ativá-lo em cada Mac. **Permitir que outros computadores abram este Mac** abre uma segunda porta HTTPS (19392) só no endereço do Tailscale deste Mac (não no Wi-Fi, e sem anúncio pelo Bonjour). Outro Mac precisa de um link de pareamento de uso único (válido por 5 minutos), do certificado correspondente (fixado) e de você clicar em **Aprovar**. Este Mac guarda só um hash do token dele. Um computador pareado ganha controle total do dsh neste Mac, como se você o usasse aqui: chats, modelos, ferramentas, arquivos e terminal. Remova-o no painel de Configurações, e as conexões dele fecham na hora. O Mac que abre outro guarda o token desse computador em `$DSH_HOME/storages/dsh-composer-plus/computers.json` (só para o dono). Ele abre um relay em `127.0.0.1` para cada computador que você escolhe. A página recebe um link de uso único (válido por 60 segundos), e o relay só aceita a própria página (o endereço dela, nenhum outro site). A página do outro Mac nesta janela pode ler os nomes e os estados dos computadores deste Mac (sem endereço e sem token) e pode trocar esta janela entre eles. Ela não pode adicionar, renomear nem remover um computador, nem mudar as configurações deste Mac.
- **Atualizações:** a parte Host pede a `api.github.com` a versão mais recente e a `registry.npmjs.org` exatamente essa versão; nada sobre você ou seus chats é enviado. A instalação usa o gerenciador de plugins do dsh (`pnpm add dsh-composer-plus@<version>`; quando o dsh 0.2.1 recusa isso para um plugin já instalado, `pnpm add https://registry.npmjs.org/dsh-composer-plus/-/dsh-composer-plus-<version>.tgz`, e o perfil passa a listar essa URL como a origem do plugin), então valem as verificações de registro, de scripts e de compatibilidade de versão do próprio dsh. Tags de pré-lançamento e versões mais antigas nunca são instaladas.
- **Pacote de skill em turco:** ligado por padrão, e só funciona enquanto o idioma do app for Türkçe: o navegador informa à parte Host o idioma da interface do dsh. Então, no máximo uma vez por dia, a parte Host pede a `api.github.com` o commit mais recente de `yucezerey/turkish-anti-ai-skill` e sua lista de arquivos, e baixa de `raw.githubusercontent.com` os arquivos Markdown que mudaram. O GitHub vê seu endereço IP, como em cada verificação de atualizações; nada sobre você ou suas conversas é enviado. Só os arquivos `.md` comuns da pasta `skills/turkish-anti-ai-skill/` ficam (no máximo 20 arquivos e 1 MB), e cada arquivo deve bater com seu id na lista de arquivos do GitHub. A cópia fica em `$DSH_HOME/cache/composer-plus/turkish-skill/<commit>` (só o dono acessa) e entra na lista de skills do dsh; nenhum script do pacote é executado. A chave e o último idioma informado ficam em `$DSH_HOME/storages/dsh-composer-plus/turkish-skill.json`. Desligar remove o skill e apaga a cópia.
- **Contagem de uso:** a parte Host pede ao GitHub dois pequenos arquivos da versão publicada que você tem instalada (`github.com/furkancak1r/dsh-composer-plus/releases/download/v<version>/<file>`): `active.txt` uma vez por dia e `installed.txt` só uma vez para cada dsh home. O GitHub conta esses pedidos por arquivo, então o autor só vê quantas cópias de cada versão pediram `active.txt` naquele dia e quantas cópias pediram `installed.txt` no total (o número de cópias). O pedido não tem id, cookie nem dados sobre você ou seus chats; o GitHub vê seu endereço IP, como em cada verificação de atualização. O dia do último pedido de `active.txt` fica em `$DSH_HOME/storages/dsh-composer-plus/active.json`, e a marca de que `installed.txt` já foi contado fica em `$DSH_HOME/storages/dsh-composer-plus/installed.json`. Uma cópia git deste repositório e uma cópia renomeada não enviam nada. Não há chave para isso.
- **Previsão da próxima mensagem:** vem ativada por padrão; desative-a em **Configurações → Composer Plus** para parar essas chamadas ao modelo. Após cada turno concluído, a parte Host envia as suas próprias mensagens do chat e as respostas em texto do agente (sem saída de ferramentas, sem contexto oculto e sem raciocínio), no máximo cerca de 6.000 caracteres (a parte mais recente), para o modelo escolhido (o padrão do dsh, a menos que você escolha outro). O envio usa as próprias configurações de provedor do dsh, como uma única solicitação. Nada é salvo no chat: o palpite não entra no histórico do chat. A chave e o modelo escolhido ficam em `$DSH_HOME/storages/dsh-composer-plus/predict.json` (arquivo só para o dono).
- **Completar ao digitar:** fica desativado até você ativar. Enquanto está ativado, a cada pausa enquanto você digita, a parte Host envia o texto que você digitou até ali e as suas próprias mensagens do chat e as respostas em texto do agente (sem saída de ferramentas, sem contexto oculto e sem raciocínio), no máximo cerca de 3.000 caracteres do chat, para o modelo escolhido em **Completar ao digitar** (por padrão, o modelo da **Previsão da próxima mensagem**). Uma pausa mais nova interrompe a solicitação anterior. Nada é salvo no chat. A chave fica em `$DSH_HOME/storages/dsh-composer-plus/complete.json` (arquivo só para o dono).
- **Melhorar prompt:** nada é executado até você clicar na varinha mágica. Então a parte Host envia o seu rascunho, as suas próprias mensagens do chat e as respostas em texto do agente (sem saída de ferramentas, sem contexto oculto, sem raciocínio e sem mensagens revertidas; no máximo cerca de 6.000 caracteres, a parte mais recente), o mesmo resumo do projeto usado em **Ideias de recursos** (com as mesmas regras de arquivos: sem `.env*` nem arquivos de chave, sem symlink para fora da pasta, sem FIFO), os caminhos que o `git status` lista como alterados e até 30 caminhos rastreados ou não rastreados (não ignorados) cujos nomes têm palavras em comum com o seu rascunho, para o modelo escolhido em **Melhorar prompt** (por padrão, o próprio modelo do chat), como uma única solicitação. Nenhum outro conteúdo de arquivo além desse resumo é enviado. Nada é gravado no chat nem no projeto: a resposta só substitui o seu rascunho no editor de mensagens, e você decide se vai enviá-lo. O modelo escolhido fica em `$DSH_HOME/storages/dsh-composer-plus/improve.json` (arquivo só para o dono). Com **Memória do projeto** ativada (e não desligada neste chat), a mesma solicitação também leva até cerca de 4.000 caracteres das suas notas de memória (do projeto e global): primeiro as que têm palavras em comum com o seu rascunho, depois as mais recentes. Uma nota ou mensagem do chat que parece uma chave, um token ou uma senha fica de fora, e nada dentro de uma pasta chamada `Gizli` é lido ou enviado.
- **Verificação da meta:** só é executada quando o agente marca uma `/goal` como concluída em uma rodada automática (ou quando você clica em **Executar agora**). A parte Host executa o comando de teste na pasta do chat, no modo sandbox do chat (como a própria ferramenta `bash` do dsh: a mesma política de acesso a arquivos; quando esse sandbox não consegue iniciar, o teste não é executado e a verificação falha). Para encontrar o comando, ela lê só `package.json`, `Makefile`, `Cargo.toml`, `go.mod`, `pyproject.toml` e `pytest.ini`, como arquivos comuns dentro da pasta (sem symlink para fora dela, sem FIFO). Depois envia a meta, o chat desde o início da meta (as suas mensagens, as respostas do agente, as chamadas de ferramentas cortadas em 1.000 caracteres e os últimos 2.000 caracteres de cada resultado de ferramenta; sem raciocínio e sem passos revertidos; no máximo cerca de 60.000 caracteres, a parte mais recente), o `git status --short` e o fim da saída do teste para o modelo escolhido em **Verificação da meta** (por padrão, o próprio modelo do chat), como uma única solicitação sem ferramentas. A saída das ferramentas pode conter o que o agente leu, então essa solicitação pode ter partes dos seus arquivos, como o próprio chat. Nada é gravado no chat nem no projeto. O seu comando de teste, os limites, o último resultado (com o fim da saída) e o modelo escolhido ficam em `$DSH_HOME/storages/dsh-composer-plus/goal-check.json` (arquivo só para o dono, os 500 chats mais recentes).
- **Continuar em um novo chat:** nada é executado até você clicar. Então a parte Host envia o chat (como a Verificação da meta o lê: sem raciocínio e sem passos revertidos) para o próprio modelo do chat e mostra a nota de passagem; só **Iniciar novo chat** cria um novo chat. Nada é gravado no projeto.
- **Detalhamento do contexto:** a parte Host lê só o log do chat; nenhuma chamada ao modelo, nenhum arquivo do projeto.
- **Quadro de tarefas:** o quadro mostra os próprios chats do dsh, a partir das próprias listas do dsh nesta janela; ele não adiciona dados de chat próprios. **Nova tarefa** abre o próprio novo chat do dsh, e você escreve a primeira mensagem no editor de mensagens do dsh, então as aprovações, o sandbox e o modelo do chat valem como de costume. A parte Host guarda a primeira mensagem desse chat como o prompt do cartão e a envia (os primeiros 4.000 caracteres dela, nada mais) ao modelo desse chat em mais uma solicitação, sem ferramentas, para obter até 3 etiquetas. O prompt, as etiquetas e a hora de início de cada tarefa ficam em `$DSH_HOME/storages/dsh-composer-plus/board-chats.json` (arquivo só para o dono, as 2.000 mais recentes), junto com os IDs dos chats que você tirou do quadro com **×** ou **Limpar tudo** (os 5.000 mais recentes); a chave fica em `board-switch.json`, ao lado. Nada é gravado em uma pasta de projeto. **Responder** envia a sua resposta para a solicitação pendente do próprio dsh, do mesmo jeito que o cartão do próprio chat. A lista de tarefas antiga das versões anteriores (`board.json`) fica no disco como estava e não é lida. **Progresso ao passar o cursor** lê o registro do chat neste Mac. Com **Rápido (sem IA)** (o padrão), nada é enviado. Com **Resumo com IA**, enquanto a caixa de progresso de um cartão em andamento aparece (ou enquanto o quadro do Tether está aberto, para até 8 cartões em andamento), a parte Host envia a parte mais recente desse chat (no máximo cerca de 6.000 caracteres: suas mensagens, as respostas em texto do agente, as chamadas de ferramentas e o fim dos resultados delas; sem raciocínio e sem mensagens revertidas) ao modelo do chat, em uma única solicitação sem ferramentas. Ela só envia de novo depois que o chat avançou, no máximo uma vez a cada 20 segundos por chat. A nota fica só na memória; a configuração fica em `$DSH_HOME/storages/dsh-composer-plus/board-progress.json` (arquivo só para o dono).
- **Assistente:** o chat do assistente é um chat comum do dsh em `~/Assistant`; as chamadas de modelo dele vão para o modelo padrão do dsh, como em qualquer chat. As ferramentas dele leem os registros dos seus outros chats neste Mac (títulos, projetos, status e, com chat_read, as mensagens mais recentes) e os passam a esse modelo só quando ele chama uma ferramenta. Enviar, iniciar, parar e arquivar um chat esperam, cada um, a sua aprovação. Há duas exceções. **Revisão automática da fila** (ativada por padrão) inicia um chat para uma tarefa da fila sem o cartão de aprovação do Composer Plus; as aprovações do próprio dsh continuam valendo, e uma tarefa que parece um deploy em produção não começa assim. Quando o chat do assistente usa o modo de acesso Revisão automática do dsh, a Revisão automática decide no lugar desse cartão. A fila fica em `assistant-auto-queue.json` (arquivo só para o dono). O ID do chat fica em `$DSH_HOME/storages/dsh-composer-plus/assistant.json` e a chave em `assistant-switch.json` (arquivos só para o dono). Lembretes e automações são as próprias tarefas agendadas do dsh. Nada sai deste Mac, exceto as solicitações ao modelo e as pesquisas na web que o chat faz. As chaves do assistente como bot guardam o estado em `assistant-free.json` e `assistant-notify.json` (arquivos só para o dono). **Avisos de chats no Assistente** coloca no chat do assistente uma linha curta sobre outro chat (o título, o projeto e no máximo 300 caracteres da última resposta ou do último erro dele), então esse texto também vai para o modelo do assistente; os avisos esperam só na memória.
- **Memória virtual do Damon:** ativada por padrão. Ela precisa do Python 3 com o pacote `corvidkv` e não faz nada sem eles. A parte Host guarda uma cópia do chat do assistente em um arquivo local, `$DSH_HOME/storages/dsh-composer-plus/corvid/`: suas mensagens e as respostas (no máximo 1.200 caracteres de cada uma) e os resultados de ferramentas (no máximo 600 caracteres de cada um), então esse arquivo é tão privado quanto o chat. A primeira execução pega os 6.000 eventos mais recentes; depois, os novos são acrescentados uma vez por minuto. Uma mensagem que você reverte depois da cópia não vai para o modelo, e a próxima execução (uma vez por minuto) a apaga do arquivo local. Em um turno do chat do assistente, no máximo 3 trechos mais antigos (no máximo 3.000 caracteres no total) vão para o modelo desse chat como uma nota oculta. A chave fica em `corvid-switch.json`, ao lado do arquivo local. Quando você a desativa, as cópias e as notas param na hora, e o arquivo local continua no disco.
- **Monitores e Trabalhos persistentes:** ativados por padrão, mas não fazem nada até você adicionar uma regra. Para uma fonte do GitHub (execuções de workflows, issues, comentários de pull requests), a parte Host executa o seu próprio GitHub CLI com solicitações somente de leitura (`gh api --method GET`) ao repositório `origin` do projeto, com o seu login do `gh`. As fontes locais são o branch local `main`, o `npm-audit.json` do projeto e as execuções de `npm test` que um chat concluiu; uma regra nunca inicia um teste. Uma regra que pede um plano inicia um novo chat, então chama o modelo desse chat. As regras ficam em `$DSH_HOME/storages/dsh-composer-plus/watchers.json` e os trabalhos em `jobs/`, ao lado dele (arquivos só para o dono).
- **Diagnóstico:** ativado por padrão. O painel mostra só metadados: quais arquivos de configuração do próprio Composer Plus existem, o tamanho e as permissões deles, o estado das chaves e contagens. Ele não mostra conteúdo de arquivos, texto de chats, segredos nem caminhos absolutos, e não envia nada pela rede. **Exportar JSON** salva o mesmo relatório em um arquivo, só quando você clica. A chave fica em `$DSH_HOME/storages/dsh-composer-plus/diagnostics.json`.
- **Arquivos protegidos:** a lista e a chave ficam em `$DSH_HOME/storages/dsh-composer-plus/protected-files.json` (arquivo só para o dono). A verificação lê só o caminho de cada chamada de ferramenta de arquivo (e o caminho real dele), nunca o arquivo.
- **Comandos bloqueados:** as regras e a chave ficam em `$DSH_HOME/storages/dsh-composer-plus/blocked-commands.json` (arquivo só para o dono). A verificação lê só o texto do comando de cada chamada de `bash` e `pwsh`; não executa nada e não envia nada.
- **Entrada secreta:** o valor vai do cartão (ou do Tether, pelo gateway, que não registra o corpo das solicitações) para o Host só na solicitação de resposta. O Host o grava em `$DSH_HOME/storages/dsh-composer-plus/secrets/<nome aleatório>` (pasta 0700, arquivo 0600); nada vai para o projeto, o registro do chat ou o resultado da ferramenta. O Host mantém o valor na memória para substituí-lo por `[secret]` nos resultados de ferramenta posteriores desse chat. O arquivo e essa cópia são apagados quando o turno do chat termina e quando o dsh inicia. A chave fica em `secrets.json`, ao lado. Um comando que o agente executa com o arquivo pode enviar o valor para onde esse comando envia: esse é o propósito.
- **Memória do projeto:** ativada por padrão, porque o Assistente guarda as notas dele aqui. Desative em **Configurações → Composer Plus**. Se você desativar, ela continua desativada. **Sugestões automáticas de memória** pode salvar notas depois de um turno concluído. As notas são arquivos Markdown em `$DSH_HOME/storages/dsh-composer-plus/memory/` (arquivos só do proprietário): `projects/<id>/` para cada pasta de projeto (`<id>` é um hash do caminho real da pasta; `project.json` nomeia a pasta), `global/`, `journal.jsonl` (cada mudança com a linha antes e depois) e `reviewed.json` (um cursor de revisão legado por chat, não é mais usado). Nada é escrito na pasta do projeto. Notas que parecem uma chave, um token, uma senha ou um número de documento são recusadas. As notas de um projeto entram no prompt de sistema de cada chat novo nessa pasta, então chegam ao modelo com cada solicitação desse chat. A chave fica em `memory.json`, na mesma pasta. **Abrir memória** não envia nada até você tocar em **Ver prévia das mudanças**; então envia as notas que mostra e o seu texto ao modelo padrão do dsh, em uma única solicitação sem ferramentas. As mudanças só são gravadas em **Aplicar**, com `editor` no registro. O Tether lê e muda as notas pela mesma rota. **Histórico de versões da memória** (ativado por padrão) guarda uma cópia dos arquivos da memória antes de cada gravação em `memory/history/`, ao lado deles (arquivos só do dono, as 50 mais recentes por memória); não envia nada a nenhum modelo. **Exportar a memória para AGENTS.md** não envia nada a nenhum modelo e só grava quando você clica em **Gravar AGENTS.md**: lê e grava `AGENTS.md` na pasta do projeto dessa memória (só um arquivo comum dentro dela, nunca por um link simbólico que saia dela) e só muda a seção marcada. **Encontrar notas de memória desatualizadas** não envia nada a nenhum modelo e não grava nada: verifica os caminhos dentro da pasta do projeto com realpath (nenhum arquivo é lido), lê `package.json` só como arquivo comum dentro da pasta e roda ali um `git for-each-ref`. **Não usar a memória neste chat** guarda cada chat que você desativa em `memory-chats.json`, ao lado dos outros arquivos (só do dono, os 500 mais recentes); esse chat não envia nenhuma memória ao modelo. **Sugestões automáticas de memória** Ativadas por padrão. A memória do projeto precisa estar ativa. Depois de cada turno concluído, o próprio modelo do chat lê as mensagens novas que você escreveu e salva sozinho até 10 notas duradouras. Nenhuma janela se abre e nenhuma pergunta aparece. Cada nota tem um link para o chat e a mensagem de onde veio. Uma nota nova começa em teste (**Em teste** em **Abrir memória**): ela não entra no prompt dos chats seguintes nem no `AGENTS.md`, mas o agente a encontra com `memory_recall`. Ela passa a ser duradoura quando você diz a mesma coisa de novo em outro chat ou em outro dia. Uma regra para o futuro (por exemplo, "de agora em diante") é duradoura na hora. Quando você diz que uma nota em teste está errada, ela é removida. Use **Abrir memória** para ver, corrigir ou remover uma nota. Desative o recurso em Configurações → Composer Plus. Só são lidas as mensagens novas que você escreveu no chat principal. Uma pequena verificação em Python (`memory-candidates.py`) escolhe as mensagens que podem conter um fato duradouro. Sem Python 3 ou sem uma mensagem assim, não há chamada. O modelo recebe essas mensagens e as notas globais e do projeto em uma única chamada sem ferramentas. Mensagens que parecem conter uma chave ou senha, o histórico copiado de uma ramificação, mensagens retiradas, respostas do agente e tarefas do Damon não são enviadas.
- **Backup:** nada sai do seu computador. Os arquivos compactados vão para `~/.dsh/backups`, a pasta `backups` da pasta home do dsh (arquivos só para o dono; um arquivo compactado não inclui essa pasta). Os segredos não ficam no arquivo compactado: arquivos de credenciais (`.credentials.yaml`, `.env`), arquivos de chave (`.pem`, `.key`, `.p12`, `.pfx`) e os valores das configurações token, secret, password e API key nos arquivos yml são mascarados; as cópias reais ficam em `composer-plus-vault/<archive>/`, na mesma pasta (só para o dono), só neste computador. **Para outro computador** não copia nenhum vault: informe esses segredos de novo lá. Os seus logs de chat, as suas configurações e o resto do dsh home ficam no arquivo compactado como estão: mantenha a pasta privada, como o próprio `$DSH_HOME`. O backup lê os arquivos com `O_NOFOLLOW | O_NONBLOCK`; um symlink é guardado como link (nunca é seguido) e um FIFO ou dispositivo é ignorado. A chave e as opções do backup automático ficam em `$DSH_HOME/storages/dsh-composer-plus/auto-backup.json`, a chave do console de resgate em `rescue-console.json` e, enquanto o dsh está em execução, `running/host-<pid>.json` identifica cada processo do dsh (o console de resgate os lê para recusar uma restauração).
- **Console de resgate:** um menu de terminal; ele não abre nenhuma porta de rede. Uma restauração grava só em uma pasta nova ao lado do dsh home (arquivos com `O_EXCL | O_NOFOLLOW`, symlinks por último e nunca seguidos) e recusa um arquivo compactado com um nome inseguro (`..`, um caminho absoluto), um dispositivo ou FIFO, mais de uma pasta de nível superior ou uma entrada abaixo de um link.

## Solução de problemas

- **Sem notificações no macOS:** Ajustes do Sistema → Notificações → DeepSeek Harness → permita. Escolha Alertas para que elas fiquem na tela.
- **▶, as alças da fila, o status do projeto, a opção de projetos recentes, Recolher todos os projetos, Copiar caminho, a caixa de busca de projetos, a previsão da próxima mensagem, o complemento ao digitar, Permitir neste chat ou o clique com o botão direito sumiram depois de uma atualização do dsh:** esses recursos se prendem ao HTML atual do dsh, porque o dsh ainda não tem um espaço para eles. Se o dsh mudar essa marcação, eles se escondem sozinhos; nada mais quebra. Abra uma [issue](https://github.com/furkancak1r/dsh-composer-plus/issues).
- **"Falha na atualização" ou "não foi instalada pelo npm":** uma cópia vinculada a partir de uma pasta local ou renomeada não consegue se atualizar sozinha; reinstale `dsh-composer-plus` em Configurações → Plugins. Nos outros casos, a mensagem mostra a primeira linha do erro do pnpm; **Verificar atualizações** tenta de novo.
- **A Conexão móvel diz que o gateway não está em execução:** "no IPv4 address on en0" significa que este Mac não tem endereço de Wi-Fi/Ethernet; "EADDRINUSE" significa que outro dsh (ou outro app) usa a porta 19390 ou 19391. Só um dsh pode executar a Conexão móvel por vez.
- **Conexão móvel, Retomar após reiniciar ou Pesquisa no conteúdo diz "Reinicie o dsh":** o plugin foi atualizado enquanto o dsh estava em execução (ou, no caso da Pesquisa no conteúdo, você mudou a chave); o novo estado é carregado depois de reiniciar.
- **A pesquisa só encontra títulos:** a Pesquisa no conteúdo está desativada, o dsh não foi reiniciado desde que você a ativou ou instalou o plugin, ou a palavra só aparece na saída de uma ferramenta (veja [Limites](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/limits/pt-BR.md)).
- **Não há botão ↶ nas minhas mensagens:** Reverter turno está desativado, o chat é um chat de subagente, ou o dsh-rewind-plugin está instalado (use o botão ↶ dele). Depois de uma atualização, reinicie o dsh.
- **Chat e arquivos está acinzentado:** o projeto não é um repositório git, não há snapshot de antes daquela mensagem (a mensagem é mais antiga que o plugin, ou um dos 50 snapshots mais novos a substituiu), ou nenhum arquivo mudou.
- **Excluir diz que outro dsh está com este chat aberto:** um segundo dsh no mesmo dsh home está com o bloqueio do chat. Feche essa janela ou esse dsh e exclua de novo. Enquanto isso, o chat continua arquivado.
- **Meu iPhone não consegue se conectar depois que ativei "Tailscale only":** o Tailscale precisa estar ativado no Mac e no iPhone. O painel da Conexão móvel avisa quando ele está desativado no Mac. O registro de acesso mostra cada tentativa recusada com o motivo.
- **Um chat não continuou depois de reiniciar:** Retomar após reiniciar estava desativado quando o dsh fechou, você mesmo interrompeu aquele turno, o turno já tinha terminado (concluído ou com falha), o chat foi arquivado, ou mais de 20 chats estavam em execução (os 20 mais novos continuam).
- **A fila está vazia depois de reiniciar:** o próprio dsh esvazia a fila quando fecha. Retomar após reiniciar só a devolve em um chat que continua; nos outros chats, envie as mensagens de novo. Uma mensagem que você removeu logo antes do fechamento pode voltar: remova-a de novo.
- **Abrir issue no GitHub diz "gh could not open the issue":** a mensagem é a primeira linha do próprio `gh`. Execute `gh auth status` em um terminal e faça login com `gh auth login`; a pasta do chat precisa ter um remoto do GitHub (`git remote -v`). "not installed or not on the PATH of dsh" significa que o dsh não encontrou o `gh`: instale-o ou inicie o dsh a partir de um terminal em que o `gh` funcione.
- **Relatar uma issue diz "gh could not open the issue":** a mensagem é a primeira linha do próprio `gh`. Execute `gh auth status` em um terminal e faça login com `gh auth login`. Ou clique em **Abrir no GitHub em vez disso**: a própria página de nova issue do GitHub abre com o rascunho preenchido, e você a envia lá.
- **Nenhuma etiqueta de branch em uma linha de chat:** a barra lateral não está em “Em uma única lista” (em “Workspace” e “Árvore de workspaces”, nenhuma linha de chat mostra uma etiqueta), o chat não teve nenhum turno desde que você instalou esta versão, a pasta dele não é um repositório git, ou **Branch do Git nas linhas de chat** está desativado. Depois de uma atualização, reinicie o dsh (a parte Host registra o branch).
- **Verificação da meta diz que o teste saiu com o código 127 ou "not found":** o dsh iniciado pelo Finder ou pelo Dock pode ter um PATH mais curto que o do seu terminal, então ele não encontra `npm`, `pnpm` ou `cargo`. Inicie o dsh a partir de um terminal ou defina o seu próprio comando de teste com o caminho completo em **Verificação da meta** → **Editar**. **Executar agora** mostra o resultado na hora.
- **A meta não fecha e o agente continua trabalhando:** **Verificação da meta** encontrou um teste com falha ou trabalho faltando; a linha abaixo da meta mostra o motivo (passe o mouse sobre o resultado para ver os detalhes). Corrija a causa ou o comando de teste, ou conclua a meta você mesmo com `/goal` ou com a barra da meta (isso não é verificado).
- **A instalação falha logo depois de uma nova versão:** informe a versão (`dsh-composer-plus@1.54.0`); veja a nota de instalação acima.
- **Fazer backup agora diz "Outra ação de backup está em andamento":** uma ação está em execução em outra janela do dsh ou no console de resgate (eles compartilham um arquivo de bloqueio, `.composer-plus.lock`, na pasta de backups). Aguarde até ela terminar. Se nenhuma ação estiver em execução, o próximo clique assume o bloqueio de um processo encerrado.
- **O console de resgate diz "dsh is running":** feche o dsh primeiro. Se o dsh estiver mesmo fechado, o arquivo citado na mensagem sobrou de uma falha: remova-o e tente de novo.
- **Depois de uma restauração, o dsh não inicia ou falta um plugin:** os pacotes de plugin de um perfil precisam ser instalados de novo. O console de resgate oferece isso depois de uma restauração; ou execute `pnpm install` em cada pasta de `$DSH_HOME/profiles/` que ele listar. Os segredos que não estavam no vault (outro computador) precisam ser informados de novo: o console os lista.

- **Continuação de meta** rearma uma meta só quando sua rodada termina, a meta continua ativa e nenhum turno está em execução; rodadas sem novos eventos param após algumas tentativas. Vem ligado por padrão e o Host o guarda em goal-continue.json.

## Limites

Os limites conhecidos de cada recurso ficam em uma página separada: [Limites](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/limits/pt-BR.md).

## Perguntas frequentes

### Por que a árvore continua lá após a mesclagem?

**Limpar árvores de trabalho mescladas** — Desativado por padrão. Remove automaticamente uma árvore limpa e sua branch local apenas se o Composer Plus as criou após a ativação, a branch recebeu commits e depois a main ativa incluiu o último commit no histórico. Mantém uma cópia local para recuperação. Uma mesclagem squash pode deixar o último commit fora do histórico da main. Uso ativo, arquivos locais ou origem incerta também podem impedir a limpeza. Não altera branches remotas nem permissões do shell e não chama o modelo.

### Por que o trabalho foi bloqueado após a reinicialização?

Se o dsh não puder confirmar o efeito de uma ação, ele impede a repetição. Confira o histórico e o chat ou a tarefa de destino. Criar tarefas exige PDOS ativo e um único projeto com a mesma raiz. Ativar trabalhos persistentes não autoriza novas solicitações ao modelo.

### Por que o dsh não abriu ao ativar a inicialização automática?

A mudança vale a partir do próximo login. Nenhuma outra instância é iniciada imediatamente.

### Por que o monitor pulou uma ação?

Confira o horário de silêncio, a janela e o limite. A mesma combinação de espaço de trabalho, origem, chave e evento conta uma vez mesmo se a ação falhar. Tarefas exigem PDOS ativo e um único projeto com a mesma raiz. O planejamento só solicita uma proposta em modo de leitura após o sucesso de `/plan` em um novo chat.

**Por que um item antigo sumiu do painel do Damon?** Escolha Todos os projetos para ver itens antigos sem projeto e gerenciar aprovações globais. O quadro e o Damon compartilham a seleção de projeto. Se o projeto selecionado for removido, o quadro fica vazio e a criação de tarefas fica desativada até você escolher outro projeto ou selecionar explicitamente Todos os projetos. Hoje segue o quadro. Escolha Todos os projetos para ver tarefas sem vínculo claro.

### Por que o PDOS bloqueou a nova tentativa?

Se houver dúvida sobre o envio, confira o chat vinculado. A solicitação pode ter chegado. Tentar de novo exige uma verificação com falha na última execução e o agente inativo. A partir do nível de autonomia 3, o PDOS verifica imediatamente as tarefas prontas, pula as bloqueadas e pode iniciar duas automaticamente em paralelo em pastas independentes. Pastas iguais ou aninhadas exigem execução em série.

### Por que a tarefa continua na fila?

No computador, deixe Revisão automática da fila ativada (é o padrão), filtre pelo projeto e deixe a caixa de mensagem vazia. Em um cartão elegível atribuído a você, escolha “Dar ao assistente” e envie o rascunho sem alterações durante os dois minutos de validade da autorização. O chat do projeto começa diretamente, sem outro turno do Damon nem nova aprovação para abri-lo. Os comandos digitados e as permissões das ferramentas do modelo não mudam. O chat mantém as restrições de somente leitura e pede aprovação (ask). Se a autorização expirar ou o pedido falhar, confira a tarefa antes de tentar de novo. O Tether envia o rascunho pelo chat normal.

Enquanto ativado, novos itens elegíveis do Damon entram sozinhos na fila sem lembrete; cada lote inicia até 8 tarefas exatas (chat_new com branch:true para projetos, subagent para não atribuídas) e pula apenas o cartão de pergunta do próprio Composer Plus para a chamada exata autorizada pela fila; itens que parecem deploy ao vivo ficam de fora e ainda exigem aprovação explícita. Para um projeto, envie `Queue: [workspaceId] title` com o ID do espaço de trabalho e o título exato. Sem projeto, use `Queue: title`. Se dois projetos tiverem tarefas com o mesmo título, indique o espaço de trabalho. Correspondências ambíguas são ignoradas. Há no máximo uma tentativa de início por tarefa elegível. As aprovações do dsh continuam valendo. Uma tentativa não significa conclusão. Parar a revisão limpa a fila pendente sem desfazer o que já começou.

**Como adiciono um painel de alterações / git diff ao DeepSeek Harness?** Instale `dsh-composer-plus` e depois use barra lateral direita → `+` → **Alterações**.

**O dsh pode sugerir recursos para o meu projeto, como ao deslizar cartões no Tinder?** Sim: barra lateral direita → `+` → **Ideias de recursos** → **Sugerir recursos**. Deslize para a direita para iniciar um novo chat que planeja o recurso; clique em **▶ Criar agora** para iniciar um chat que o cria na hora, sem plano; deslize para a esquerda para pular.

**A pesquisa da barra lateral do dsh consegue encontrar um chat por uma palavra das mensagens, e não só pelo título?** Sim, com **Pesquisa no conteúdo** (ativada por padrão): reinicie o dsh uma vez depois de instalar o plugin e use a lupa ao lado de **Workspaces**. Os chats encontrados mostram o texto ao redor da palavra.

**Posso desfazer um turno e editar meu prompt, como no OpenCode ou no Claude Code?** Sim, com **Reverter turno**: clique em **↶** na mensagem, escolha **Chat e arquivos**, edite o texto que volta para o editor de mensagens e envie.

**Posso excluir um chat em vez de arquivá-lo?** Sim, com **Excluir chat**: **…** → **Excluir…**. O histórico vai para o Lixo, então um erro pode ser desfeito.

**Como vejo a qual projeto um chat pertence?** Olhe a linha abaixo do editor de mensagens: com **Nome do projeto no compositor** (ativado por padrão), ela começa com o nome do projeto. Passe o mouse sobre ele para ver o caminho da pasta.

**Como tenho histórico de mensagens com ↑/↓ no editor de mensagens do dsh?** Instale este plugin; com o editor de mensagens vazio, `↑` / `↓` percorrem as mensagens que você enviou. O dsh 0.2.3 e posteriores recuperam as mensagens anteriores com `↑` / `↓` por conta própria, então lá o **Histórico de entrada** fica desativado por padrão: ative-o em **Configurações → Composer Plus** só se quiser que o Composer Plus use essas teclas.

**Como continuo um turno interrompido ou com falha no dsh sem digitar "continue"?** Com este plugin, o botão de enviar vira **▶** depois de um turno interrompido, com falha ou cortado; um clique retoma o turno.

**O dsh continua os chats em execução depois que eu fecho e abro o app de novo?** Não por conta própria: o dsh marca esse turno como interrompido e espera (uma meta também espera por `/goal resume`). **Configurações → Composer Plus → Retomar após reiniciar** vem ativado por padrão: assim, os chats que estavam trabalhando quando o dsh fecha continuam sozinhos na próxima inicialização. Desative lá para impedir isso.

**Qual modelo escreve a previsão?** O modelo que você escolhe em **Configurações → Composer Plus → Previsão da próxima mensagem → Modelo**. A lista é a própria lista de modelos do dsh. **Padrão do dsh** segue o modelo padrão do dsh. Se o dsh não listar mais o modelo escolhido, a previsão usa o padrão. **Completar ao digitar** tem o próprio menu **Modelo**: **Igual à previsão da próxima mensagem** (o padrão) segue o modelo da previsão; outra escolha é usada só para os complementos. Se o dsh não listar mais esse modelo, os complementos usam o modelo da previsão.

**O dsh pode melhorar meu prompt antes de eu enviá-lo, como o botão Enhance prompt do Roo Code ou do Augment?** Sim, com **Melhorar prompt** (ativado por padrão): digite um pedido aproximado e clique na varinha mágica ao lado do menu de modelos. Ele reescreve o texto com este chat e o projeto como contexto, no seu idioma, e não o envia. `Cmd/Ctrl+Z` ou **Desfazer melhoria** traz o seu texto de volta. Escolha o modelo dele em **Configurações → Composer Plus → Melhorar prompt → Modelo**.

**O agente pode parar de marcar o próprio trabalho como concluído, como nos loops de verificação da loop engineering?** Sim, com **Verificação da meta** (ativada por padrão): comece uma meta com `/goal`. Quando o agente diz que a meta foi concluída, os testes do projeto são executados e uma chamada independente ao modelo confere a meta com o chat; se algum dos dois falhar, a meta continua aberta e o agente lê o motivo. Defina o seu próprio comando de teste, um limite de tempo ou um limite de tokens com **Editar** na linha **Verificação da meta** abaixo da meta.

**O agente pode lembrar minhas preferências entre chats, como a memória do DS Bot?** Ativado por padrão (o Assistente guarda as notas dele aqui). Desative em **Configurações → Composer Plus**. Se você desativar, continua desativado. **Sugestões automáticas de memória** pode salvar notas depois de um turno concluído. Novos chats leem as notas salvas do projeto. Peça ao agente para lembrar algo e ele salva na hora. Para ver ou mudar as notas, clique em **Abrir memória** na mesma linha e escreva o que mudar.

**Eu ou a IA fizemos uma mudança errada na memória. Posso recuperar as notas antigas?** Sim, com **Histórico de versões da memória** (ativado por padrão): em **Abrir memória**, selecione o projeto e depois **Histórico**. Selecione a versão de antes da mudança para ver o que volta e depois **Restaurar**.

**Posso compartilhar a memória do projeto com minha equipe ou outra ferramenta de agentes?** Sim, com **Exportar a memória para AGENTS.md** (ativado por padrão): em **Abrir memória**, selecione o projeto e depois **Exportar para AGENTS.md**. Confira o diff, depois **Gravar AGENTS.md**, e faça commit do arquivo.

**A IA pode sugerir o que guardar de um chat longo?** **Sugestões automáticas de memória** Ativadas por padrão. A memória do projeto precisa estar ativa. Depois de cada turno concluído, o próprio modelo do chat lê as mensagens novas que você escreveu e salva sozinho até 10 notas duradouras. Nenhuma janela se abre e nenhuma pergunta aparece. Cada nota tem um link para o chat e a mensagem de onde veio. Uma nota nova começa em teste (**Em teste** em **Abrir memória**): ela não entra no prompt dos chats seguintes nem no `AGENTS.md`, mas o agente a encontra com `memory_recall`. Ela passa a ser duradoura quando você diz a mesma coisa de novo em outro chat ou em outro dia. Uma regra para o futuro (por exemplo, "de agora em diante") é duradoura na hora. Quando você diz que uma nota em teste está errada, ela é removida. Use **Abrir memória** para ver, corrigir ou remover uma nota. Desative o recurso em Configurações → Composer Plus.

**Posso ver todos os meus chats como um quadro kanban e iniciar novos chats a partir dele?** Sim, com **Quadro de tarefas** (ativado por padrão): abra-o na barra lateral esquerda. Cada chat é um cartão em **Fazendo**, **Em revisão** (ele espera por você) ou **Concluído**. **Nova tarefa** abre o novo chat do dsh no projeto, e o quadro volta quando a sua primeira mensagem é enviada; clique em **Responder** em um cartão laranja para responder sem abrir o chat. **Limpar tudo**, em **Concluído**, pergunta antes e tira do quadro os cartões concluídos que você leu; **Desfazer** e **Retirados (N)** os trazem de volta, e os chats continuam no dsh.

**Posso ter um chat de assistente pessoal que me lembra de coisas e gerencia meus outros chats?** Sim, com **Assistente** (ativado por padrão): clique em Damon na barra lateral esquerda. Ele cria lembretes com as tarefas agendadas do dsh, pesquisa na web, lista e lê seus chats, e envia uma mensagem a um chat ou inicia, para ou arquiva um só depois que você aprova. Há duas exceções: **Revisão automática da fila** (ativada por padrão) inicia sozinha as tarefas da fila, e no modo de acesso Revisão automática do dsh quem decide é a Revisão automática. Guarde seu perfil na memória do projeto dele, tema "profil".

**O assistente pode ficar fora da minha lista de chats e funcionar como um bot?** Sim. **Assistente separado dos chats** tira o chat dele da lista da barra lateral e mostra o estado na linha Damon (laranja enquanto espera por você). **Só mensagens no Assistente** oculta as etapas de trabalho dele. **Assistente sempre livre** faz com que ele passe cada etapa mais longa a um subagente em segundo plano, então ele responde na hora. **Avisos de chats no Assistente** (ativado por padrão e usa tokens) faz com que ele avise você quando outro chat termina, falha ou espera por você. Desative em **Configurações → Composer Plus**. Por padrão (**Só automações**), ele avisa só dos turnos que uma tarefa agendada iniciou (também em um chat que você iniciou), depois de cada um desses turnos, como um subagente informa; escolha **Todos os chats** em **Avisar sobre** para saber de todos os chats.

**O dsh consegue fazer backup dos meus chats e configurações, como o dsh-backup?** Sim: **Configurações → Composer Plus → Backup → Fazer backup agora**. Ele grava o mesmo formato de arquivo compactado em `~/.dsh/backups`. Mova a pasta `~/Desktop/dsh-backups` inteira (com a pasta `vault/`, onde o dsh-backup guarda os segredos) para dentro de `~/.dsh/backups` com o dsh fechado, como dizem os [limites do backup](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/limits/pt-BR.md): então os arquivos compactados do dsh-backup também aparecem e podem ser restaurados. Depois remova o dsh-backup: ele arquiva toda a pasta home do dsh, então os arquivos compactados dele também conteriam cada arquivo compactado do Composer Plus. Ative **Backup automático** para ter backups agendados.

**O dsh não inicia mais. Como restauro um backup?** Abra a pasta de backups `~/.dsh/backups` (é uma pasta oculta: no Finder, escolha Ir → Ir para a Pasta e digite `~/.dsh/backups`; no Windows, digite `%USERPROFILE%\.dsh\backups` na barra de endereços do Explorador de Arquivos) e clique duas vezes em `Composer Plus Rescue.command` (Linux: `composer-plus-rescue.sh`, Windows: `Composer Plus Rescue.cmd`). Escolha `3) Restore a backup`, selecione um e digite `RESTORE`. Funciona sem o dsh.

**Como levo o dsh para um computador novo?** No antigo: **Backup** → **Para outro computador** ao lado de um backup. Copie essa pasta para o computador novo, instale o dsh lá, feche-o, abra `Composer Plus Rescue` na pasta copiada e restaure. Informe as suas chaves de API de novo (elas ficam no computador antigo).

**Um chat não abre depois de uma falha. Posso repará-lo?** **Configurações → Composer Plus → Verificação de logs de sessão → Verificar logs de sessão**. Um chat danificado volta do backup mais recente com **Reparar a partir dos backups** (as mensagens depois desse backup se perdem).

**Como reordeno as mensagens na fila do dsh?** Arraste a alça ⠿ de uma mensagem na fila, ou coloque o foco nela e pressione `↑` / `↓`.

**Como corrijo um erro de digitação em uma mensagem na fila?** Dê um clique duplo na mensagem na fila, altere o texto e pressione `Enter` (`Esc` cancela). Ela mantém o lugar na fila. Ali você também pode remover as imagens e os arquivos dela, ou adicionar novos.

**Como limpo de uma vez todos os pontos de não lido de um projeto?** Barra lateral → botão **…** do projeto → **Marcar tudo como lido**.

**Posso criar um link para uma única mensagem em um chat longo?** Sim: passe o mouse sobre a mensagem e clique em **🔗**. Envie o link em um chat: no dsh 0.2.1 ou mais recente, um clique nele abre o chat naquela mensagem.

**Reverti um turno por engano. Posso recuperá-lo?** Sim, com **Refazer** acima do editor de mensagens, logo depois da reversão: ele inicia um novo chat a partir de logo antes da reversão com as mesmas mensagens, e com **Chat e arquivos** também traz os arquivos de volta.

**Qual chat alterou este arquivo?** Barra lateral direita → **Alterações** → **…** do arquivo → **Chats que alteraram este arquivo**. Clique em uma linha para abrir esse chat no pedido que fez a alteração.

**Posso buscar dentro de um chat longo?** Sim: pressione `Cmd+F` no Mac (`Ctrl+F` no Windows e no Linux) no chat. **Buscar no chat** destaca todas as ocorrências e passa de uma para outra com `Enter` e `Shift+Enter`.

**Como vejo só os arquivos que um chat alterou?** Barra lateral direita → **Alterações** → **Este chat**. Clique em **␣** para ocultar alterações que são só espaço em branco.

**Como impeço o agente de executar `npm publish` ou `git push --force`?** **Configurações → Composer Plus → Comandos bloqueados**: digite `npm publish`, escolha **bloquear** ou **perguntar antes** e depois clique em **Adicionar**. **bloquear** recusa o comando e o agente pergunta a você; **perguntar antes** mostra o cartão de aprovação toda vez. Arquivos protegidos cobre as ferramentas de arquivo do agente; Comandos bloqueados cobre os comandos de shell dele.

**Posso dizer ao agente por que rejeitei uma chamada de ferramenta?** Sim, com **Rejeitar com nota** (ativado por padrão): clique em **Rejeitar com nota…** no cartão de aprovação, escreva o motivo ou o que fazer no lugar e clique em **Rejeitar**. O agente lê a rejeição e a sua nota no mesmo turno.

**Como dou ao agente uma senha ou um token sem escrever no chat?** Com **Entrada secreta** (ativada por padrão): peça ao agente que use `request_secret`, ou espere que ele peça. Digite o valor no cartão da linha da ferramenta e clique em **Salvar**. O agente recebe só o caminho de um arquivo que contém o valor, e o arquivo é apagado quando o turno termina. Um subagente, ou um chat que trabalha em uma tarefa que o Damon iniciou ou deu a ele, não recebe cartão: o agente informa o segredo necessário ao agente principal, que pede a você, ou ao Damon, que pede a você.

**Como cito uma mensagem inteira ou um trecho?** **Citar na resposta** O botão de citação abaixo da sua mensagem ou de uma resposta final da IA insere todo o texto na posição do cursor. Para um trecho, selecione-o e clique em Citar ou clique com o botão direito e escolha Copiar ou Citar.

**Por que a roda do mouse rola a lista em vez de ajustar o zoom?** Role a lista longa para ver mais cartões. Para ajustar o zoom, use a roda do mouse sobre o fundo ou pressione + e −.

**Como mostro ao agente as linhas exatas de um arquivo?** Abra o arquivo na barra lateral direita (**Arquivos do workspace**), selecione as linhas e clique em **Citar** acima da seleção (**Citar da prévia do arquivo**, ativado por padrão). O campo de texto recebe o caminho e os números de linha (por exemplo `src/login.js:2-3`) e as linhas como bloco de código; escreva sua pergunta abaixo delas.

**Posso perguntar algo enquanto o agente trabalha, sem pará-lo?** Digite a pergunta e clique em **Perguntar em um chat paralelo** no campo de texto (**Chat paralelo**, ativado por padrão). Uma cópia somente leitura do chat responde enquanto o chat continua. No chat paralelo, **Trazer de volta** coloca a resposta no campo de texto do chat.

**Como digo ao agente o que mudar no diff dele?** No **Painel de alterações**, abra o diff do arquivo, clique em **+** em uma linha e escreva uma nota (**Notas no diff**, ativado por padrão). Depois clique em **Enviar ao campo de texto**: as notas vão para o campo de texto com o arquivo, os números de linha e as linhas.

**Como faço a Revisão automática parar de perguntar sobre a mesma ferramenta em um chat?** Clique em **Permitir neste chat** no cartão de aprovação. Isso cobre só aquela ferramenta exata naquele chat, por 1 hora por padrão; revogue pelo chip no cabeçalho. Mude o tempo em **Configurações → Composer Plus → Permitir neste chat**.

**Perdi meu iPhone. Como impeço que ele acesse meu Mac?** Clique em **Conexão móvel** no canto inferior esquerdo da barra lateral e clique em **Remove** ao lado desse iPhone. A chave dele para de funcionar na hora; ele só volta com um novo pareamento que você aprove no Mac.

**Como continuo um chat do meu outro Mac a partir deste?** No outro Mac, ative **Configurações → Composer Plus → Computadores remotos** e **Permitir que outros computadores abram este Mac**, clique em **Criar link de pareamento** e copie o link (envie o link para você mesmo, por exemplo pelo AirDrop ou pelo Notas). Neste Mac, ative também **Computadores remotos**, escolha **Adicionar um computador…** no seletor da barra lateral esquerda (abaixo do nome da marca, acima de **Nova sessão**), cole o link, digite um **Nome** e clique em **Conectar**. Depois, clique em **Aprovar** no outro Mac. A partir daí, clique no nome desse computador no seletor: ele ocupa esta janela. Clique em **Este Mac** no mesmo lugar para voltar. Enquanto isso, os chats deste Mac continuam em execução.

**Posso bloquear o Tether com o Face ID?** Sim: no Tether, ative "Settings → Privacy → Lock with Face ID". Depois disso, o Tether pede o Face ID (ou o código) quando abre e quando você volta para ele.

**Como mostro na barra lateral do dsh só os projetos que usei hoje?** Barra lateral → opções de exibição (ícone de controles deslizantes) → **Ativos nas últimas 2 horas**. Selecione de novo para mostrar todos os projetos.

**Como copio o caminho da pasta de um projeto no dsh?** Clique com o botão direito no projeto na barra lateral → **Copiar caminho**.

**Como mantenho um projeto no topo da barra lateral do dsh?** Clique com o botão direito no projeto na barra lateral → **Fixar projeto**. Cada projeto fixado aparece acima de todo projeto e grupo não fixado (em **Árvore de workspaces**, um projeto fixado dentro de um grupo também fica primeiro dentro do grupo, e sua cópia no topo traz o nome do grupo). **Desafixar projeto** devolve o projeto ao seu lugar. No dsh 0.2.0 e 0.2.1, clique com o botão direito ou pressione Shift+F10 para abrir o menu do Composer Plus. A partir da versão 0.2.2, use o menu de projeto do dsh (também disponível em …). Com **Painel de status do Assistente** ativado, a cópia no topo também tem um botão para as conversas do projeto.

**Como recolho todos os projetos da barra lateral do dsh de uma vez?** Clique no botão de recolher ao lado das opções de exibição (ícone de controles deslizantes). Ele aparece enquanto pelo menos um projeto estiver aberto.

**Como recebo notificações do macOS / Windows quando uma tarefa do dsh termina ou precisa de aprovação?** Mantenha **Notificações em segundo plano** ativado (padrão) e permita notificações para o DeepSeek Harness nas configurações do sistema operacional.

**O dsh pode abrir sozinho o chat que me faz uma pergunta?** Sim, com **Abrir o chat em espera quando ocioso** (ativado por padrão): quando um chat aguarda uma resposta, uma aprovação ou uma revisão do plano e você não usa o dsh por 30 segundos, o dsh o abre. Um chat que concluiu um turno que você ainda não leu (o ponto verde) abre do mesmo jeito, depois dos laranja. Enquanto você digita, rola a tela ou move o mouse, ele espera.

**Posso ir direto para o próximo chat que está esperando por mim?** Sim, com **Próximo chat em espera** (ativado por padrão): pressione `Cmd+Shift+E` (`Ctrl+Shift+E` no Windows e no Linux) ou clique no botão com o número no cabeçalho da barra lateral. Primeiro vêm os chats que fazem uma pergunta ou aguardam uma aprovação, depois os que terminaram um turno que você ainda não leu.

**Posso responder às opções de um agente com um clique?** Sim, com **Botões de opções** (ativado por padrão): quando uma resposta termina com uma lista "Opções", clique em um botão abaixo dela. Ele envia "Option N: …" como sua mensagem. Em um cartão de pergunta do agente, pressione 1–9.

**Posso enviar a frase de aprovação do agente sem digitá-la?** Sim, com **Botão Aprovar** (ativado por padrão): quando o agente precisa de uma aprovação escrita, ele escreve a frase em um bloco `onay`. Clique em **Aprovar** abaixo da resposta: a frase exata vai como sua mensagem, e a Revisão automática a vê como sua.

**Como mudo a interface do DeepSeek Harness para turco, espanhol, japonês…?** Configurações → Composer Plus → **Idioma do aplicativo**.

**Como uso o dsh no meu iPhone?** Compile o app Tether a partir de `tether/ios` (Xcode), ative **Configurações → Composer Plus → Conexão móvel (iPhone)**, clique em **Conexão móvel** no canto inferior esquerdo, leia o código QR (com a Câmera do iPhone ou com **Scan code** no Tether), toque em **Connect** e clique em **Approve**. Longe de casa, use o Tailscale nos dois aparelhos.

**Como faço Nova sessão abrir sempre no mesmo projeto?** Configurações → Composer Plus → **Espaço de trabalho padrão para Nova sessão** → **Abrir Nova sessão em** → escolha o projeto. O `+` ao lado de outro projeto continua abrindo esse projeto.

**Como trabalho em vários recursos de um projeto ao mesmo tempo, cada um no seu próprio branch?** Com **Um branch por chat**: na tela de novo chat, o botão de branch mostra **Novo branch** por padrão: envie a primeira mensagem. Cada chat ganha o próprio branch e a própria pasta de worktree, com o seu `.env` e o seu `node_modules` quando o `.worktreeinclude` os lista. O cabeçalho do chat mostra em qual branch você está.

**A barra lateral pode mostrar cada branch de um projeto e mover meu chat quando o agente cria um branch?** Sim, com **Branches na árvore de workspaces** (desligado por padrão): ligue em Configurações → Composer Plus e escolha **Opções de exibição** → **Árvore de workspaces** do dsh. Cada branch com um worktree em `<project>/.worktrees/` aparece dentro do seu projeto. Quando você pede ao agente da pasta do projeto que crie um branch e trabalhe nele, e a pasta não tem alterações não commitadas, o chat vai sozinho para o branch. Apague a pasta do branch e ele sai da lista; os chats dele vão para **Sem grupo**.

**Posso enviar uma foto do meu iPhone?** Sim. Em um chat do Tether, toque em **+** ao lado do campo de mensagem → Camera, Photos (até 4) ou Paste image. As fotos vão para o chat no Mac como anexos da sua mensagem, então o modelo as vê.

**O dsh pode rodar o próximo comando sem perguntar de novo ao modelo?** Sim, com **Etapas planejadas** (ativado por padrão): desative em Configurações → Composer Plus. O modelo pode então planejar os próximos comandos com uma condição, por exemplo “rode os testes quando o build passar”, e o Composer Plus executa uma etapa sem nova chamada ao modelo quando o resultado atende à condição. Aprovações e sandbox continuam iguais.

**O agente pode consultar um modelo mais forte no meio de uma tarefa?** Sim, com **Modelo consultor** (desativado por padrão): ative em Configurações → Composer Plus e escolha o **Modelo** dele. O agente pode então chamar a ferramenta `advisor` em um ponto de decisão difícil; o modelo que você escolheu lê o chat e responde no mesmo turno. Cada chat tem um pequeno número de usos (3 por padrão).

**De onde vem o skill em turco e posso removê-lo?** De [yucezerey/turkish-anti-ai-skill](https://github.com/yucezerey/turkish-anti-ai-skill) no GitHub (MIT). O Composer Plus o instala só enquanto **Idioma do aplicativo** for Türkçe, guarda só os arquivos Markdown e não executa nenhum script dele. Para removê-lo, desligue **Pacote de skill em turco** em Configurações → Composer Plus: o skill e a cópia baixada são apagados na hora.

**Como relato um bug ou peço um recurso no Composer Plus?** Configurações → Composer Plus → **Relatar uma issue…** (ou o menu **…** de um chat → **Relatar uma issue do Composer Plus…**). Escolha um tipo, descreva-o no seu idioma e clique em **Escrever rascunho**. Confira o rascunho em inglês e depois clique em **Abrir issue**.

**Como o agente pode organizar um código bagunçado?** Digite `/untangle-codebase` em um chat (**Desembaraçar o código**, ativado por padrão), se quiser com uma área, por exemplo `/untangle-codebase src/api`. Primeiro o agente lista as cópias, os vínculos ocultos, os wrappers desnecessários, o código morto e os casos especiais; depois corrige tudo como uma meta e verifica de novo com subagentes. Inicie-a em um chat de **Um branch por chat** para que o trabalho fique no próprio branch.

**Funciona com o app desktop?** Sim: Configurações → Plugins → **Adicionar plugin** → `dsh-composer-plus`. Testado no dsh 0.2.2-rc.5, 0.2.3-alpha.2, 0.2.3-alpha.3, 0.3.0-rc.2, 0.3.0-rc.5 e 0.4.0-alpha.1 (web). O app desktop não foi testado nesta versão.

## Desenvolvimento

As capturas de tela são geradas de novo a partir de um dsh descartável, com um modelo falso e projetos de demonstração inventados (`acme-web`, `weather-cli`, `docs-site`), então não contêm dados reais. As miniaturas dos recursos vão para `assets/features/` (incluídas no pacote e exibidas nas Configurações); as imagens usadas só no README vão para `docs/images/` (fora do pacote npm):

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

**Regra para novos recursos:** toda linha de recurso em Configurações → Composer Plus mostra uma captura de tela. Adicione o id do recurso a `SHOT_OF` em `client.js` e a `SHOTS` em `index.js`, e inclua `assets/features/<id>.webp` (feita no dsh de demonstração descartável, com a interface em inglês, com cerca de 60 kB ou menos). Adicione o recurso, com a mesma imagem, ao `docs/features.json` e execute `npm run build:readme`: ele escreve as páginas de recursos `docs/features/<id>.md`, a lista de recursos do `README.md` e de cada `README.<id>.md` traduzido, e a lista do `llms.txt`. `test/shots.test.mjs` falha quando um recurso não tem captura de tela, e `test/browser-settings-shots.mjs` verifica a página real de Configurações. A lista de verificação completa para cada alteração está em [AGENTS.md](AGENTS.md).

Os testes executam o `client.js` real contra um React/DOM falso e o `index.js` real (parte Host) contra um repositório git temporário. Os testes do gateway do Tether (`test/tether-gateway.test.mjs`) usam um host dsh simulado e um gateway TLS real. O app para iPhone está em `tether/ios` (veja [tether/README.md](tether/README.md) e [tether/AGENTS.md](tether/AGENTS.md)). O [docs/ROUTES.md](docs/ROUTES.md) lista cada rota do Host, a requisição dela e se o Tether pode chamá-la. `PLAYWRIGHT=… node test/browser-history.mjs <dsh lib/bin.js>` verifica o histórico de entrada em um navegador real, contra um `dsh web` descartável com seu próprio `DSH_HOME`; com a URL de um `dsh web` em execução (`'<dsh web URL with ?token=…>'`), verifica só a etapa com o recurso ativado.

Os pacotes de idioma são arquivos JSON só com dados em `locales/<id>.json`, embutidos na entrada única do cliente por `npm run build:locales` (sem serviço de tradução nem download em tempo de execução). `npm test` verifica em cada pacote a cobertura completa das chaves, os placeholders e as quebras de linha idênticos, e o comportamento de idioma do sistema/substituição. Para verificações isoladas no app real com um Playwright instalado localmente:

```sh
PLAYWRIGHT=/path/to/playwright node test/browser-language.mjs /path/to/dsh/lib/bin.js
```

## License

MIT

`assets/skills/untangle-codebase/SKILL.md` é a skill `untangle-codebase` de [caldoai/skills](https://github.com/caldoai/skills), © 2026 Maze, sob a licença MIT ([sua licença](assets/skills/untangle-codebase/LICENSE)).

A proteção guarda uma quantidade limitada de hashes de resultados e posições de linhas. A orientação sobre sobreposição nunca bloqueia a tarefa; apenas chamadas idênticas com resultados inalterados podem ser recusadas. Comandos desconhecidos usam comparação exata. Não comprova a conclusão nem detecta todos os ciclos semânticos.
