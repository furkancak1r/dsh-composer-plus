  factory(require) {
    const React = require('react');

    /** Human-sent message texts in transcript order, newest last, repeats collapsed. */
    function sentTexts(order, nodes) {
      const list = [];
      for (const key of order) {
        const node = nodes.get(key);
        if (node === undefined || (node.kind !== 'user' && node.kind !== 'steering')) continue;
        const { content, source } = node.data;
        // Skip parent-agent, schedule and other non-human inputs.
        if ((source !== undefined && source.kind !== 'user') || !Array.isArray(content)) continue;
        const text = content
          .filter((block) => block.type === 'text' && typeof block.text === 'string')
          .map((block) => block.text)
          .join('')
          .trim();
        if (text !== '' && list[list.length - 1] !== text) list.push(text);
      }
      return list;
    }

    /** The chat's project name: dsh's own project title, else the last folder name of the chat's working directory. */
    function projectNameOf(sessionId, workspaces, sessions) {
      const workspace = workspaces?.items?.find((w) => w.sessionIds?.includes(sessionId));
      if (typeof workspace?.title === 'string' && workspace.title.trim() !== '') return workspace.title;
      const cwd = sessions?.byId?.[sessionId]?.cwd ?? workspace?.path;
      return typeof cwd === 'string' ? cwd.replace(/[\\/]+$/, '').split(/[\\/]/).at(-1) || null : null;
    }
    const FolderIcon = () => React.createElement('svg', { width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true },
      React.createElement('path', { d: 'M1.75 4.25c0-.83.67-1.5 1.5-1.5h3l1.5 1.75h5c.83 0 1.5.67 1.5 1.5v6.25c0 .83-.67 1.5-1.5 1.5H3.25c-.83 0-1.5-.67-1.5-1.5V4.25Z', stroke: 'currentColor', strokeWidth: 1.1, strokeLinejoin: 'round' }));
    /** Find the chat's row in dsh's sidebar, in any view (list, project, project tree): open the left sidebar, then the
     * project's parents, then the project, then "Show more" until the row is drawn; scroll to it and let it blink for 5 s.
     * Returns a stop function. A new search stops the old one (one at a time for every entry point).
     * ponytail: dsh has no "reveal chat" API for plugins (its own search keeps one inside the sidebar). This clicks dsh's
     * own rows, found by `data-row-key` (`workspace:<id>`, `overflow:<id>`, `session:<id>`); if dsh changes them, the click
     * scrolls nothing. Upgrade when dsh adds a reveal action. */
    const LOCATE = 'data-composer-plus-locate';
    const LOCATE_MS = 5000;
    // The blink of the located row; each feature that locates a chat adds it with its own style tag.
    const LOCATE_CSS = '@keyframes cp-locate{0%,100%{box-shadow:none}50%{box-shadow:inset 0 0 0 2px var(--dsw-alias-state-business-primary,#3b6cf6);background:var(--dsw-alias-interactive-bg-hover)}}'
      + `[${LOCATE}]{animation:cp-locate 1s ease-in-out 5;border-radius:var(--dsw-radius-md,8px)}`
      + `@media (prefers-reduced-motion:reduce){[${LOCATE}]{animation:none;box-shadow:inset 0 0 0 2px var(--dsw-alias-state-business-primary,#3b6cf6)}}`;
    let stopLocate = () => {};
    function locateChat(sessionId, workspaces, doc = document, wait = (fn) => setTimeout(fn, 120)) {
      stopLocate();
      let stopped = false; let timer;
      const items = workspaces?.items ?? [];
      const own = items.find((w) => w.sessionIds?.includes(sessionId));
      const key = own?.workspaceId ?? '';
      // Windows paths compare with "/" too, as dsh's own project tree does.
      const trim = (p) => String(p ?? '').replaceAll('\\', '/').replace(/\/+$/, '');
      // Project tree view: a project inside another project's folder is drawn inside that project, outermost first.
      const parents = own === undefined ? [] : items.filter((w) => w !== own && trim(w.path) !== '' && trim(own.path).startsWith(`${trim(w.path)}/`))
        .sort((a, b) => trim(a.path).length - trim(b.path).length);
      const row = (k) => doc.querySelector(`[data-row-key=${JSON.stringify(k)}]`);
      const closed = (el) => el !== null && el.getAttribute('aria-expanded') === 'false';
      // Only its own row: the stop of an older search (a pill that unmounts later) must not end a newer blink.
      let shown = null;
      const stop = () => { stopped = true; clearTimeout(timer); if (stopLocate === stop) shown?.removeAttribute(LOCATE); };
      let tries = 0; let toggled = false;
      const step = () => {
        if (stopped) return;
        const target = row(`session:${sessionId}`);
        if (target !== null) {
          target.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
          target.setAttribute(LOCATE, ''); shown = target;
          timer = setTimeout(() => target.removeAttribute(LOCATE), LOCATE_MS);
          return;
        }
        if (++tries > 40) return; // the chat is not in this view (for example an archived-only filter): nothing to show
        const project = row(`workspace:${key}`);
        const more = row(`overflow:${key}`);
        const hiddenParent = parents.map((w) => row(`workspace:${w.workspaceId}`)).find(closed);
        if (closed(project)) project.click();
        else if (project !== null && more !== null && more.getAttribute('aria-expanded') !== 'true') more.click();
        else if (project === null && hiddenParent !== undefined) hiddenParent.click();
        else if (!toggled && doc.querySelector('[data-row-key]') === null) {
          // No sidebar row at all: the left sidebar is closed. Open it once with dsh's own toggle (the panel icon next to
          // the logo); an open sidebar that shows search results or an empty filter is never toggled.
          toggled = true;
          doc.querySelector('[class*="_panelIcon"]')?.closest('button')?.click();
        }
        wait(step);
      };
      step();
      stopLocate = stop;
      return stop;
    }
    /** Project name in the composer's stats row (left of the turn and token counts), with dsh's own pill look. The full
     * folder path is its tooltip. A click shows the chat in the sidebar (see `locateChat`). */
    function ProjectNamePill({ sessionId, useWorkspaces, useSessions, t }) {
      const workspaces = useWorkspaces((state) => state);
      // Only this chat's folder: the whole list changes with each status change of every chat and its subagents.
      const cwd = useSessions((state) => state?.byId?.[sessionId]?.cwd);
      const sessions = cwd === undefined ? undefined : { byId: { [sessionId]: { cwd } } };
      const located = React.useRef(() => {});
      React.useEffect(() => () => located.current(), []); // switched off or unmounted: its own blinking row stops
      const name = projectNameOf(sessionId, workspaces, sessions);
      if (name === null) return null;
      const path = sessions?.byId?.[sessionId]?.cwd ?? workspaces?.items?.find((w) => w.sessionIds?.includes(sessionId))?.path;
      const hint = t?.('projectName.locate') ?? 'Show this chat in the sidebar';
      return React.createElement('button', { type: 'button', className: 'cp-project-name', 'data-composer-plus-project': '', title: `${path ?? name}\n${hint}`, 'aria-label': `${name}: ${hint}`,
        onClick: () => { located.current = locateChat(sessionId, workspaces); } },
        React.createElement('style', null, PROJECT_NAME_CSS),
        React.createElement(FolderIcon), React.createElement('span', { className: 'cp-project-name-label' }, name));
    }
    // dsh's stats pills (13 px tertiary label, 14 px icon, 6 px gap) as a button; the located sidebar row blinks 5 times.
    const PROJECT_NAME_CSS = '.cp-project-name{display:inline-flex;align-items:center;gap:6px;min-width:0;max-width:240px;padding:1px 8px;color:var(--dsw-alias-label-tertiary);'
      + 'font:inherit;font-size:calc(var(--dsh-content-font-size-secondary,13px) - 1px);line-height:calc(20px + var(--dsh-content-font-delta-secondary,0px));white-space:nowrap;'
      + 'background:none;border:0;border-radius:var(--dsw-radius-sm,6px);cursor:pointer}'
      + '.cp-project-name:hover{color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-interactive-bg-hover)}'
      + '.cp-project-name:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary,#3b6cf6);outline-offset:-2px}'
      + '.cp-project-name svg{flex:none}.cp-project-name-label{min-width:0;overflow:hidden;text-overflow:ellipsis}' + LOCATE_CSS;

    function ComposerHistory({ useChat, useInput, inputActions }) {
      // Hooks run only here, during render; the key handler reads their latest values from `live`.
      const order = useChat((snapshot) => snapshot.order);
      const nodes = useChat((snapshot) => snapshot.nodes);
      const draft = useInput((state) => state.draft);
      const live = React.useRef(null);
      live.current = { order, nodes, draft, inputActions };
      /** Last recalled entry; browsing lasts only while the draft still equals its text. */
      const recalled = React.useRef(null);
      const anchor = React.useRef(null);

      React.useEffect(() => {
        const seat = anchor.current.closest('[data-composer-seat]');
        if (seat === null) return undefined;

        const onKeyDown = (event) => {
          const up = event.key === 'ArrowUp';
          if (!up && event.key !== 'ArrowDown') return;
          if (event.shiftKey || event.altKey || event.ctrlKey || event.metaKey || event.isComposing || event.keyCode === 229) return;
          const input = event.target instanceof Element ? event.target.closest('[data-composer-input]') : null;
          if (input === null || !input.isContentEditable || input.closest('[data-composer-seat]') !== seat) return;
          if (seat.querySelector('[data-trigger-menu]') !== null) return; // an open slash/@ menu owns the arrows

          const { order, nodes, draft, inputActions } = live.current;
          const history = sentTexts(order, nodes);
          const last = recalled.current;
          // Browsing position; re-found by text when older history was prepended.
          const at = last === null || draft !== last.text ? -1
            : history[last.index] === draft ? last.index : history.lastIndexOf(draft);
          if (at === -1 && (!up || draft !== '')) return; // not browsing: normal caret keys
          // ponytail: lines are '\n' paragraphs; a soft-wrapped long line counts as one line.
          // Like zsh, the caret first walks a multi-line entry and switches entries from its first/last line.
          const { start, end } = inputActions.captureInsertion();
          if (up ? draft.slice(0, start).includes('\n') : draft.slice(end).includes('\n')) return;

          const next = up ? (at === -1 ? history.length - 1 : at - 1) : at + 1;
          if (next < 0 && at === -1) return; // nothing sent yet
          event.preventDefault();
          event.stopPropagation();
          if (next < 0) return; // already at the oldest entry
          // Past the newest entry: back to the empty prompt.
          const text = next < history.length ? history[next] : '';
          recalled.current = text === '' ? null : { index: next, text };
          inputActions.setDraft(text);
        };

        // Capture on the seat runs before the editor's own keydown handling.
        seat.addEventListener('keydown', onKeyDown, true);
        return () => {
          seat.removeEventListener('keydown', onKeyDown, true);
        };
      }, []);

      return React.createElement('span', { ref: anchor, hidden: true });
    }

    /** `/plan` at the very start (not `/planning`) plus at most one following space/tab. */
    const PLAN_PREFIX = /^\/plan(?=$|\s)[ \t]?/;
    /** Shift+Tab edit: drop a leading `/plan` command, otherwise prepend one. */
    function planToggle(draft) {
      const match = PLAN_PREFIX.exec(draft);
      return match === null ? { start: 0, end: 0, text: '/plan ' } : { start: 0, end: match[0].length, text: '' };
    }

    /** Shift+Tab on every platform. */
    const isPlanKey = (event) => event.key === 'Tab' && event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey;

    /** The plan key leaves plan mode when the chat is in it (as dsh's plan chip does: `/plan off`); otherwise it
     * toggles a leading `/plan` and leaves the caret at the end. Rides `conversation.input.right` because, unlike
     * the composer dock, it also renders on a blank chat. */
    function PlanToggle({ useInput, inputActions, useProjection, exitPlanMode, notify }) {
      const draft = useInput((state) => (state === undefined ? '' : state.draft));
      const plan = typeof useProjection === 'function' ? useProjection('plan') : undefined;
      // Same effective target as dsh's PlanChip: a pending switch flips the folded host value.
      const planOn = plan !== undefined && (plan.pending ? !plan.active : plan.active);
      const live = React.useRef(null);
      live.current = { draft, inputActions, planOn, exitPlanMode, notify };
      const anchor = React.useRef(null);

      React.useEffect(() => {
        const seat = anchor.current === null ? null : anchor.current.closest('[data-composer-seat]');
        if (seat === null) return undefined;
        const onKeyDown = (event) => {
          if (!isPlanKey(event)) return;
          const input = event.target instanceof Element ? event.target.closest('[data-composer-input]') : null;
          if (input === null || !input.isContentEditable || input.closest('[data-composer-seat]') !== seat) return;
          if (seat.querySelector('[data-trigger-menu]') !== null) return; // Shift+Tab closes an open slash/@ menu
          event.preventDefault();
          event.stopPropagation();
          const { draft, inputActions, planOn, exitPlanMode, notify } = live.current;
          if (event.repeat || event.isComposing || event.keyCode === 229) return;
          if (planOn && exitPlanMode !== undefined) {
            exitPlanMode().then((failure) => { if (failure !== null && notify !== undefined) notify('error', failure); },
              (reason) => { if (notify !== undefined) notify('error', reason instanceof Error ? reason.message : String(reason)); });
            return;
          }
          if (inputActions === undefined) return;
          const { start, end, text } = planToggle(draft);
          // Edit only the prefix so the rest of the draft, its file chips and attachments stay intact.
          if (!inputActions.insertText(text, { ...inputActions.captureInsertion(), start, end })) return;
          // Lexical commits the edit and its own caret asynchronously; move the caret after that commit.
          requestAnimationFrame(() => {
            if (!input.isConnected) return;
            const range = document.createRange();
            range.selectNodeContents(input);
            range.collapse(false);
            const selection = window.getSelection();
            selection.removeAllRanges();
            selection.addRange(range);
          });
        };
        seat.addEventListener('keydown', onKeyDown, true);
        return () => {
          seat.removeEventListener('keydown', onKeyDown, true);
        };
      }, []);

      return React.createElement('span', { ref: anchor, hidden: true });
    }

    /** ponytail: use dsh's chat rows until it offers a message action slot. */
    const QUOTE_MAX = 2000;
    /** A Damon reply card in the feed over the chat (`REPLY_FEED_ATTR`). Not in the canvas's side panel: the message box is
     * hidden while the canvas is open. */
    const QUOTE_CARD = '[data-composer-plus-reply-feed] article.cp-rc';
    const QUOTE_SOURCE = `[data-text-interaction-source], [data-chat-flow-kind="assistant-step"] [data-slot="conversation.chat.node"], [data-chat-flow-kind="user"], [data-chat-flow-kind="steering"], ${QUOTE_CARD}`;
    /** dsh 0.2.2 and later render their own floating selection pill (Quote text + the selection-actions slot, which on
     * 0.3.0 also carries the harness Copy action). Composer Plus lets that pill show (Furkan, 2026-12-22: "Seçimde
     * alıntılama yine çıksın. Eklentinin ve harness'in görünümü aynı olsun") and only keeps its own floating button for
     * older dsh and file-preview selections (no native surface there). */
    const NATIVE_QUOTE_PILL = '[data-text-interaction-surface] button';
    /** The parts of a message that dsh's own Quote leaves out (dsh-client-ui-chat `excluded`): a code block's language
     * label, KaTeX's MathML copy, hidden text, a button that is not in code. */
    const QUOTE_SKIP = '[data-text-interaction-exclude], .katex-mathml, [hidden], .sr-only, [aria-hidden="true"]:not(.katex-html), :not(code) > button';
    /** The selection's text without those parts of `target`: they are hidden while the browser reads the text (in one task,
     * so nothing paints in between), then shown again. The browser keeps the line breaks of paragraphs and code. */
    function withSelectedText(target, run) {
      const hidden = [...(target.querySelectorAll?.(QUOTE_SKIP) ?? [])].map((el) => [el, el.getAttribute('style')]);
      // Attribute writes only: after a CSSOM write, Chrome keeps an empty style attribute when it is removed.
      for (const [el, style] of hidden) el.setAttribute('style', `${style ?? ''};display:none!important`);
      try { return run(); } finally {
        for (const [el, style] of hidden) { if (style === null) el.removeAttribute('style'); else el.setAttribute('style', style); }
      }
    }
    function quoteSelectionText(selection, target) {
      return withSelectedText(target, () => selection.toString());
    }
    /** The quote of `text` to insert between `before` and `after` (the draft around the caret): `> ` lines, with an empty
     * line before and after it. ponytail: in the real dsh, the text typed after a quote that ends the draft with "\n\n"
     * lost one line break and joined the quote (dsh inserts raw line breaks; a trailing one draws no line). So at the end
     * of the draft one more line break goes in; dsh trims the end of a message when it sends. Upgrade when dsh's
     * insertText makes line nodes. */
    function quoteText(text, before = '', after = '') {
      const t = quoteCut(String(text).replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ').trim());
      return t === '' ? '' : quoteSpaced(quoteLines(t), before, after);
    }
    const quoteCut = (t) => ([...t].length > QUOTE_MAX ? `${[...t].slice(0, QUOTE_MAX - 1).join('').trimEnd()}…` : t);
    const quoteLines = (t) => t.split('\n').map((line) => (line.trim() === '' ? '>' : `> ${line}`)).join('\n');
    /** `body` with an empty line before and after it, as the draft around the caret (`before`, `after`) needs. */
    function quoteSpaced(body, before, after) {
      const lead = before === '' || before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n';
      const tail = after === '' ? '\n\n\n' : after.startsWith('\n\n') ? '' : after.startsWith('\n') ? '\n' : '\n\n';
      return `${lead}${body}${tail}`;
    }
    const inConversation = (el, id) => el.closest('[data-conversation-session]')?.getAttribute('data-conversation-session') === id;
    /** The reply card that `range` starts in, when no text after the card is selected; else null. A triple click on the last
     * paragraph of a card ends at the start of the next block, outside the card: the next card, or below the newest card the
     * status panel or a layer of dsh. The text in between that the browser does not select (a <style>, a hidden panel,
     * `user-select: none`) does not count. */
    function quoteCardOf(range) {
      const start = range.startContainer;
      const card = (start?.nodeType === 1 ? start : start?.parentElement)?.closest?.(QUOTE_CARD) ?? null;
      if (card === null) return null;
      const walker = document.createTreeWalker(document.body, 4 /* NodeFilter.SHOW_TEXT */);
      let last = card; while (last.lastChild) last = last.lastChild;
      walker.currentNode = last;
      for (let node = walker.nextNode(); node !== null && range.comparePoint(node, 0) <= 0; node = walker.nextNode()) {
        const text = node === range.endContainer ? node.data.slice(0, range.endOffset) : node.data;
        const el = node.parentElement;
        if (text.trim() !== '' && el.checkVisibility?.({ visibilityProperty: true }) !== false && getComputedStyle(el).userSelect !== 'none') return null;
      }
      return card;
    }
    /** The part of `range` in `target`: only its boxes place the button and the menu. */
    function quoteRange(range, target) {
      const part = range.cloneRange();
      if (!target.contains(part.endContainer)) part.setEnd(target, target.childNodes.length);
      return part;
    }
    /** The message node (or the reply card) that holds the whole selection, when it is in this chat's body; else null. */
    function quoteTarget(selection, sessionId) {
      if (selection === null || selection === undefined || selection.rangeCount !== 1 || selection.isCollapsed) return null;
      const el = (node) => (node?.nodeType === 1 ? node : node?.parentElement ?? null);
      const sourceOf = (node) => el(node)?.closest?.(QUOTE_SOURCE) ?? null;
      let a = sourceOf(selection.anchorNode); let b = sourceOf(selection.focusNode);
      const card = a === b ? null : quoteCardOf(selection.getRangeAt(0));
      if (card !== null) a = card;
      else if (a !== null && a !== b) {
        // A selection over two Markdown blocks of one message (0.2.2+/0.3.0 puts data-text-interaction-source on each
        // block): accept it when both ends are in the same chat row.
        const rowOf = (node) => el(node)?.closest?.('[data-chat-anchor-key], [data-chat-node-key], [data-chat-flow-kind="assistant-step"]') ?? null;
        const ra = rowOf(selection.anchorNode); const rb = rowOf(selection.focusNode);
        a = ra !== null && ra === rb && ra.querySelector?.('[data-text-interaction-source], [data-slot="conversation.chat.node"]') ? ra : null;
      }
      if (a === null) return null;
      if (a.closest('[data-cp-rolled-back], [data-pending-steering], [data-submission-echo]') || a.matches?.('[class*="thinkBody"]') || a.closest?.('[class*="thinkBody"]')) return null;
      if (!inConversation(a, sessionId)) return null;
      return selection.toString().trim() === '' ? null : a;
    }
    /** The text position at the viewport point (x, y) is in `range`, its ends included (Chromium's `FrameSelection::Contains`).
     * ponytail: a browser without `caretPositionFromPoint` (Chromium before 128, Safari before 26.2) answers false: only the
     * box rule applies there. The dsh desktop app has Chromium 152. */
    function pointInRange(range, x, y) {
      const at = document.caretPositionFromPoint?.(x, y);
      try { return at != null && range.isPointInRange(at.offsetNode, at.offset); } catch { return false; }
    }
    /** dsh's Menu at a point (x, y in the viewport), under <body>. dsh 0.2.2-rc.2 and later place it with `anchorPoint` (its
     * root becomes `position: fixed` there, so no box around it may hold it); older dsh with `getAnchorRect`. Each dsh
     * ignores the other prop. The Menu's root box sits in a fixed box, out of the page's flow (no scrollable line under it). */
    function pointMenu(point, props) {
      const at = point === null ? undefined : { x: point.x, y: point.y };
      const menu = React.createElement(primitives.Menu, { ...props, anchor: React.createElement('span', { hidden: true }), portal: true,
        getAnchorRect: () => (at === undefined ? null : { left: at.x, right: at.x, top: at.y, bottom: at.y }), anchorPoint: at });
      return createPortal === undefined ? menu
        : createPortal(React.createElement('div', { style: { position: 'fixed', left: 0, top: 0, width: 0, height: 0 } }, menu), document.body);
    }
    /** Also the row of Quote from file preview: `pick` finds the selection's target (else null), `format` makes the text.
     * `menu` also enables the right-click menu and whole-message actions. */
    function QuoteReply({ sessionId, chatOf, rollback, check, useInput, inputActions, focusComposer, notify, t, pick = quoteTarget, format = quoteFormat, mark = 'data-composer-plus-quote', title, menu = false }) {
      const draft = useInput((s) => (s === undefined ? '' : s.draft));
      const [at, setAt] = React.useState(null); // { x, y, text, target, range } of the selection in this chat
      const live = React.useRef(null);
      live.current = { draft, inputActions, focusComposer, notify, at, t, format };
      const insert = React.useCallback((message) => {
        const { draft, inputActions, focusComposer, notify, t, format } = live.current;
        const at = message ?? live.current.at;
        if (at === null || inputActions === undefined) return false;
        if (menu && !at.whole && rollback) {
          // A reply card has the seq of its message; it is no chat row.
          const card = at.target.dataset?.reply;
          const row = card === undefined ? at.target.closest('[data-chat-node-key], [data-chat-anchor-key]') : at.target;
          const chat = chatOf(sessionId);
          const node = chat?.nodes.get(row?.dataset.chatNodeKey ?? row?.dataset.chatAnchorKey);
          const seq = card === undefined ? node?.data?.closing?.finalNode?.seq ?? node?.data?.finalNode?.seq ?? node?.data?.seq ?? node?.anchorSeq : Number(card);
          if (!row?.isConnected || !inConversation(row, sessionId) || !check.ready(sessionId, chatStateKey(chat))
            || !Number.isSafeInteger(seq) || seq < 0 || inSpans(rollback.of(sessionId).withdrawn, seq)) { setAt(null); return false; }
        }
        let done;
        // dsh 0.2.2+ has its own quote chip in the composer (QuotePreview); use it for selections and whole messages so
        // the composer and sent message look like the harness. Older dsh and file-preview quotes use `> ` Markdown.
        if (menu && typeof inputActions.insertQuote === 'function') done = inputActions.insertQuote(at.whole ? at.text.replace(/\r\n?/g, '\n') : quoteCut(at.text.trim()));
        else {
          const span = inputActions.captureInsertion();
          // ponytail: the span counts a file chip as one character, the draft as its text: with a chip before the caret the
          // empty lines around the quote can be one off (the quote itself is right). Upgrade: dsh's detect text in InputState.
          const text = format(at, draft.slice(0, Math.min(span.start, span.end)), draft.slice(Math.max(span.start, span.end)));
          if (text === '') return false;
          done = inputActions.insertText(text, span);
        }
        if (!done) { notify?.('info', t('quote.changed')); return false; }
        window.getSelection?.()?.removeAllRanges();
        setAt(null);
        focusComposer?.();
        return true;
      }, [sessionId, menu, chatOf, rollback, check]);
      /** Copy of the menu: the selection, as the browser's Copy copies it (with its formatting). */
      const copy = React.useCallback(() => {
        const { at } = live.current;
        if (at === null) return;
        const selection = window.getSelection?.();
        selection?.removeAllRanges(); selection?.addRange(at.range); // the menu took the focus: select the same text again
        let copied = false;
        // A callout label, an option tag and the other chrome stay out, as for Quote in reply. The browser still copies
        // the selection's formatting; the excluded parts are hidden only during the copy command.
        withSelectedText(at.target, () => { try { copied = document.execCommand('copy'); } catch { /* no copy command: the plain text below */ } });
        if (!copied) primitives.writeClipboard?.(at.text);
      }, []);
      React.useEffect(() => {
        let cleanupMenu;
        if (menu) {
          // A right-click on a link or a button keeps the browser's menu, and so does a part that drew its own menu.
          const onContextMenu = (event) => {
            if (event.defaultPrevented || event.target?.closest?.('a[href], button') != null) return;
            const selection = window.getSelection?.() ?? null;
            const target = pick(selection, sessionId);
            if (target === null) return;
            const range = quoteRange(selection.getRangeAt(0), target);
            // On the selected text: in the message, a pointer in one of its boxes (dsh's own rule; the menu key has no
            // pointer), or the text position under the pointer in the selection (the browser's rule: it keeps the selection
            // and shows its own Copy). A drag ends past the last selected letter, outside its box: a right-click there at once.
            const key = event.clientX === 0 && event.clientY === 0;
            const onBox = target.contains?.(event.target) === true
              && (key || [...(range.getClientRects?.() ?? [])].some((b) => event.clientX >= b.left && event.clientX <= b.right && event.clientY >= b.top && event.clientY <= b.bottom));
            if (!onBox && (key || !pointInRange(selection.getRangeAt(0), event.clientX, event.clientY))) return;
            // Only left-out parts selected (a code block's language label): nothing to quote, the browser's menu.
            const text = quoteSelectionText(selection, target);
            if (text.trim() === '') return;
            event.preventDefault();
            // The menu key: the menu at the start of the selection.
            const r = key ? range.getBoundingClientRect() : { left: event.clientX, bottom: event.clientY };
            setAt({ x: r.left, y: r.bottom, text, target, range, menu: true });
          };
          document.addEventListener('contextmenu', onContextMenu);
          cleanupMenu = () => document.removeEventListener('contextmenu', onContextMenu);
        }
        const read = () => {
          if (live.current.at?.menu) return;
          const selection = window.getSelection?.() ?? null;
          const target = pick(selection, sessionId);
          if (target === null) { setAt(null); return; }
          const range = menu ? quoteRange(selection.getRangeAt(0), target) : selection.getRangeAt(0);
          const rect = range.getBoundingClientRect();
          const text = quoteSelectionText(selection, target);
          if (!text.trim() || rect.bottom < 0 || rect.top > window.innerHeight) { setAt(null); return; }
          setAt({ x: rect.right, y: rect.top, text, target, range: range.cloneRange?.() ?? range });
        };
        // The chat scrolls under a fixed button: place it again (or hide it when the selection left the view).
        document.addEventListener('selectionchange', read);
        window.addEventListener('scroll', read, true);
        return () => {
          cleanupMenu?.();
          document.removeEventListener('selectionchange', read);
          window.removeEventListener('scroll', read, true);
        };
      }, [sessionId, pick]);
      if (inputActions === undefined) return null;
      const actions = menu && chatOf ? React.createElement(MessageLinks, { sessionId, chatOf, rollback, check, quote: insert, t }) : null;
      const opened = at?.menu === true;
      // The closed menu stays mounted beside the floating button. A Menu that mounts open puts its list into <body> before
      // the box that it is anchored to, and dsh 0.3.0 (CSS anchors) then shows it in the bottom right corner.
      const menuPart = !menu || primitives.Menu === undefined ? null : pointMenu(opened ? at : null, {
        open: opened, autoFocus: true, dense: true,
        // ponytail: Copy has the label of the other Mac's menu (`computers.edit.copy`, 13 languages); one word, one key.
        items: [{ id: 'copy', label: t('computers.edit.copy') }, { id: 'quote', label: t('quote.button') }],
        onClose: () => setAt(null),
        onSelect: (id) => { if (id === 'copy') copy(); else insert(); setAt(null); },
      });
      const button = at === null || opened || createPortal === undefined ? null : createPortal(React.createElement('button', {
        type: 'button', className: 'cp-quote', [mark]: '', title: t(title ?? 'quote.button'),
        style: { position: 'fixed', left: Math.max(8, Math.min(at.x - 40, (window.innerWidth ?? 1280) - 96)), top: Math.max(8, at.y - 38), zIndex: 50 },
        // mousedown would clear the selection before the click: keep it.
        onMouseDown: (event) => event.preventDefault(),
        onClick: () => insert(),
      }, React.createElement('style', null, QUOTE_CSS), t('quote.button')), document.body);
      return menu ? React.createElement(React.Fragment, null, actions, menuPart, button) : button;
    }
    /** Quote in reply's text: the selection as `> ` lines. */
    const quoteFormat = (at, before, after) => at.whole ? quoteSpaced(quoteLines(at.text), before, after) : quoteText(at.text, before, after);

    /** Quote from file preview: select lines in dsh's file preview (right sidebar) → **Quote** puts the file path, the line
     * numbers and the lines at the composer's caret. ponytail: dsh has no selection slot in its preview; the preview is found
     * by dsh's markup (the same in 0.2.0-rc.2 and 0.2.1-rc.2): the root `[data-textpreview-state="text"][data-document-preview=
     * …/text|code|markdown|pdf]` with its `data-textpreview-url` (a `dsh-resource://file/…` address), text pages
     * `[data-textpreview-page]` (the first line's number) with one line per row, code in one `pre`, PDF pages `[data-pdf-page]`,
     * the panel's `data-sidebar-right-session`. dsh 0.4 shows code in CodeMirror (`[data-code-viewer]`, or text pages when that
     * cannot load) and a PDF in PDF.js (`.page[data-page-number]`). The new file preview of dsh 0.3 (a setting, off by default)
     * has CodeMirror in `[data-code-preview]`. If dsh changes it, the button does not show. Upgrade when dsh gives a slot. */
    const PREVIEW_ROOT = '[data-textpreview-state="text"][data-document-preview]';
    const PREVIEW_BLOCK = { text: '[data-textpreview-page]', code: '[data-code-preview] pre, [data-code-preview] .cm-content, [data-code-viewer] .cm-content, [data-textpreview-page]', markdown: '[data-document-markdown]', pdf: '[data-pdf-page], [data-pdf-preview] .page' };
    /** The file path of dsh's `dsh-resource://file/session/<id>/<path>` (only for this chat) or `…/absolute/<path>` address
     * (dsh-api-workspace-files `parseFileAddress`), else null. A session path is relative to the chat's folder. */
    function filePathOf(address, sessionId) {
      const m = /^dsh-resource:\/\/file\/(?:session\/([^/?#]+)|(absolute))\/([^?#]+)/.exec(String(address ?? ''));
      if (m === null) return null;
      try {
        if (m[1] !== undefined && decodeURIComponent(m[1]) !== sessionId) return null;
        const path = m[3].split('/').map(decodeURIComponent).join('/');
        return m[2] !== undefined && !/^[A-Za-z]:/.test(path) ? `/${path}` : path;
      } catch { return null; }
    }
    /** `path` relative to the chat's folder `cwd` when it is inside it; a path outside stays absolute. */
    function relativePath(path, cwd) {
      if (!/^([\\/]|[A-Za-z]:[\\/])/.test(path)) return path.replace(/^\.\//, '');
      const base = typeof cwd === 'string' ? cwd.replace(/[\\/]+$/, '') : '';
      return base !== '' && (path.startsWith(`${base}/`) || path.startsWith(`${base}\\`)) ? path.slice(base.length + 1) : path;
    }
    const longestRun = (s, ch) => { let best = 0; let run = 0; for (const c of s) { run = c === ch ? run + 1 : 0; if (run > best) best = run; } return best; };
    /** `s` as Markdown inline code, also when it holds backticks. */
    const codeSpan = (s) => { const d = '`'.repeat(longestRun(s, '`') + 1); const pad = s.startsWith('`') || s.endsWith('`') ? ' ' : ''; return `${d}${pad}${s}${pad}${d}`; };
    /** The selection's file preview of this chat: `{ kind, path }`, else null (another viewer, the header, another chat, a
     * full-screen panel that covers the composer, a blank selection). */
    function previewTarget(selection, sessionId) {
      if (selection === null || selection === undefined || selection.rangeCount !== 1 || selection.isCollapsed) return null;
      const el = (node) => (node?.nodeType === 1 ? node : node?.parentElement ?? null);
      const a = el(selection.anchorNode); const f = el(selection.focusNode);
      const root = a?.closest?.(PREVIEW_ROOT) ?? null;
      if (root === null || root !== f?.closest?.(PREVIEW_ROOT)) return null;
      if (root.closest('[data-sidebar-right-session]')?.getAttribute('data-sidebar-right-session') !== sessionId) return null;
      if (root.closest('[data-sidebar-right-panel="fullscreen"]') !== null) return null;
      const kind = String(root.getAttribute('data-document-preview') ?? '').split('/').at(-1);
      const block = PREVIEW_BLOCK[kind];
      if (block === undefined || a.closest(block) === null || f.closest(block) === null) return null;
      const path = filePathOf(root.getAttribute('data-textpreview-url'), sessionId) ?? root.querySelector('[data-textpreview-path]')?.getAttribute('title') ?? null;
      if (typeof path !== 'string' || path === '' || selection.toString().trim() === '') return null;
      return { kind, path };
    }
    /** Where the range starts: `{ line }` (text and code: the line of its start) or `{ pages }` (PDF), else {}. */
    function previewSpan(kind, range) {
      const el = (node) => (node?.nodeType === 1 ? node : node?.parentElement ?? null);
      const start = el(range?.startContainer);
      if (kind === 'pdf') {
        const page = (node) => { const p = el(node)?.closest(PREVIEW_BLOCK.pdf); return Number(p?.getAttribute('data-pdf-page') ?? p?.getAttribute('data-page-number')); };
        const p = [page(range?.startContainer), page(range?.endContainer)];
        return p.every((n) => Number.isSafeInteger(n) && n > 0) ? { pages: p } : {};
      }
      if (kind !== 'text' && kind !== 'code') return {};
      const block = start?.closest(PREVIEW_BLOCK[kind]);
      const base = Number(block?.getAttribute('data-textpreview-page') ?? (kind === 'code' ? 1 : NaN));
      // CodeMirror's rows hold no line breaks to count: see codeMirrorPick.
      if (!block || !Number.isSafeInteger(base) || start.closest('.cm-content') !== null) return {};
      // The line breaks between the block's start and the range's start (each row of text and code ends with one).
      const r = document.createRange(); r.setStart(block, 0); r.setEnd(range.startContainer, range.startOffset);
      return { line: base + (r.toString().match(/\n/g)?.length ?? 0) };
    }
    /** `{ line, text }` of a range in a CodeMirror preview (see PREVIEW_ROOT), else null. CodeMirror draws only
     * the lines on screen and the two ends of the selection, so the lines between come from its document, not from the page. ponytail: `cmTile` is CodeMirror's
     * own mark on its content element; without it, the quote has the drawn lines and the path with no line number. */
    function codeMirrorPick(range) {
      const at = range?.startContainer;
      const view = (at?.nodeType === 1 ? at : at?.parentElement)?.closest('.cm-content')?.cmTile?.view;
      if (view === undefined) return null;
      try {
        const from = view.posAtDOM(range.startContainer, range.startOffset); const to = view.posAtDOM(range.endContainer, range.endOffset);
        return { line: view.state.doc.lineAt(from).number, text: view.state.sliceDoc(from, to) };
      } catch { return null; }
    }
    /** The text that Quote from file preview inserts: `path:from-to` and the lines as a code block (text, code), else the path
     * (`#page=N` for a PDF) and `> ` lines; with the empty lines that the caret needs. '' for a blank selection. */
    function previewText({ kind, path, line, pages }, text, before = '', after = '') {
      let t = String(text).replace(/\r\n?/g, '\n');
      if (kind === 'text' || kind === 'code') {
        let from = line;
        // A start at the end of a line, or an end at the start of the next one (a triple-click), is not one more line.
        if (t.startsWith('\n')) { t = t.slice(1); if (from !== undefined) from += 1; }
        if (t.endsWith('\n')) t = t.slice(0, -1);
        if (t.trim() === '') return '';
        const count = t.split('\n').length;
        t = quoteCut(t);
        const ref = from === undefined ? path : `${path}:${from}${count > 1 ? `-${from + count - 1}` : ''}`;
        const fence = '`'.repeat(Math.max(3, longestRun(t, '`') + 1));
        return quoteSpaced(`${codeSpan(ref)}\n${fence}\n${t}\n${fence}`, before, after);
      }
      t = quoteCut(t.replace(/\u00a0/g, ' ').trim());
      if (t === '') return '';
      const ref = kind === 'pdf' && pages !== undefined ? `${path}#page=${pages[0]}${pages[1] > pages[0] ? `-${pages[1]}` : ''}` : path;
      return quoteSpaced(`${codeSpan(ref)}\n${quoteLines(t)}`, before, after);
    }
    const previewFormat = (at, before, after, cwd) => {
      const { text = at.text, ...span } = codeMirrorPick(at.range) ?? previewSpan(at.target.kind, at.range);
      return previewText({ kind: at.target.kind, path: relativePath(at.target.path, cwd), ...span }, text, before, after);
    };
    const QUOTE_CSS = '.cp-quote{padding:5px 10px;border:0;border-radius:999px;corner-shape:round;background:var(--dsw-alias-button-floating-fill,var(--dsw-alias-bg-l1,#fff));color:var(--dsw-alias-label-primary,#111);font:var(--dsw-font-xs-13,13px);box-shadow:var(--dsw-elevation-panel,0 2px 8px rgba(0,0,0,.12));--dsw-elevation-stroke-color:var(--dsw-alias-border-l3);cursor:pointer}'
      + '.cp-quote:hover,.cp-quote:focus-visible{background:var(--dsw-alias-button-floating-hover,var(--dsw-alias-bg-l2,#f4f4f5))}'
      // The harness's own selection pill (dsh 0.2.2+): one Quote control on screen, with the harness look.
      + `body:has(${NATIVE_QUOTE_PILL}) .cp-quote{display:none}`;

    /** Input phases in which dsh makes the composer read-only: it resolves or runs a slash command. */
    const BUSY_PHASES = ['adjudicating', 'submitting'];
    /** While a slash command or skill resolves, dsh makes the composer read-only. The browser then moves the keyboard
     * focus to the page, so the next keystrokes go nowhere; dsh focuses the composer again only for a new session or
     * lock change. When the command settles, give the focus back, unless a field, popup or dialog took it. */
    function KeepFocus({ useInput, focusComposer }) {
      const phase = useInput((state) => (state === undefined ? undefined : state.phase));
      const previous = React.useRef(phase);
      React.useEffect(() => {
        const settled = BUSY_PHASES.includes(previous.current) && !BUSY_PHASES.includes(phase);
        previous.current = phase;
        if (!settled || typeof focusComposer !== 'function') return undefined;
        // One frame later dsh has made the composer editable again.
        const frame = requestAnimationFrame(() => {
          const active = document.activeElement;
          if (active !== null && active !== document.body) return;
          if (document.querySelector('[aria-modal="true"], dialog[open]:not([data-peek])') !== null) return;
          focusComposer();
        });
        return () => { cancelAnimationFrame(frame); };
      }, [phase]);
      return null;
    }

    /** Long paste as file (issue #10): a plain-text paste of more than LONG_PASTE characters in a chat's composer does not
     * go into the draft. It becomes one .txt file draft through dsh's own file drafts (the file card above the composer;
     * its ✕ removes it). dsh uploads it like a picked file, and the model gets one line with the saved file's path and
     * reads the file only when it needs it. The listener runs in the capture phase on the composer seat, so dsh's editor
     * (its paste command) does not get the event. The normal paste stays: up to LONG_PASTE characters, a paste that also
     * has a file (dsh attaches it), a draft that starts with `/` (a command can refuse attachments), a subagent chat (dsh
     * refuses generic files there), no upload right, or a dsh without file drafts (then a note says so). A read-only
     * composer (dsh resolves, sends or locks it) gets nothing, as with dsh's own paste.
     * ponytail: a fixed limit, no setting, counted in UTF-16 units (an emoji counts as two). Upgrade: a number field in
     * Settings when someone needs another limit. */
    const LONG_PASTE = 5000;
    const pastedName = (d = new Date()) => { const p = (n, w = 2) => String(n).padStart(w, '0'); return `pasted-text-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}-${p(d.getMilliseconds(), 3)}.txt`; };
    function LongPaste({ sessionId, useSession, useInput, useAccess, inputActions, conversation, notify, t }) {
      const ordinary = useSession((s) => s !== undefined && s.subagent === null);
      const command = useInput((s) => s?.draft?.trimStart().startsWith('/') === true);
      const uploadDenied = typeof useAccess === 'function' && useAccess('fileUploads/upload') === false;
      const live = React.useRef(null);
      live.current = { sessionId, ordinary, command, uploadDenied, inputActions, conversation, notify, t };
      const anchor = React.useRef(null);
      React.useEffect(() => {
        const seat = anchor.current === null ? null : anchor.current.closest('[data-composer-seat]');
        if (seat === null) return undefined;
        const onPaste = (event) => {
          if (event.defaultPrevented) return;
          const input = event.target instanceof Element ? event.target.closest('[data-composer-input]') : null;
          if (input === null || !input.isContentEditable || input.closest('[data-composer-seat]') !== seat) return;
          const data = event.clipboardData;
          if (data == null || [...(data.items ?? [])].some((item) => item.kind === 'file')) return;
          const text = data.getData('text/plain');
          if (text.length <= LONG_PASTE) return;
          const { sessionId, ordinary, command, uploadDenied, inputActions, conversation, notify, t } = live.current;
          if (command) return;
          const fallback = () => { notify?.('info', t('longPaste.fallback')); };
          if (!ordinary || uploadDenied || typeof conversation?.createDrafts !== 'function' || typeof inputActions?.addAttachments !== 'function') { fallback(); return; }
          let drafts;
          try { drafts = conversation.createDrafts(sessionId, [new File([text], pastedName(), { type: 'text/plain' })], true); } catch { fallback(); return; }
          // Refused only while dsh resolves or sends the draft: dsh's own paste then drops the text too.
          if (drafts.length !== 1 || !inputActions.addAttachments(drafts.map((draft) => draft.id))) {
            try { conversation.releaseDraftAttachments?.(drafts); } catch { /* dsh frees it later */ }
            return;
          }
          event.preventDefault();
          event.stopPropagation();
        };
        seat.addEventListener('paste', onPaste, true);
        return () => { seat.removeEventListener('paste', onPaste, true); };
      }, []);
      return React.createElement('span', { ref: anchor, hidden: true });
    }

    /** Fit question card to window. dsh caps its ask_user_question card at min(60vh, 520px) and scrolls only the answers
     * below the question, so a long question pushes its own end, the answers and Skip/Submit out of the card. This style
     * scrolls the question and the answers together in the card, keeps the Skip/Submit row in view at the bottom, and
     * lets the card use the window's height less 200 px (dsh's chat header and a strip of the chat above the card).
     * Only dsh's markup attributes and tags, no generated class names; the plan review card is not changed.
     * ponytail: vh is the window, as in dsh's own cap. A chat in a short side panel can still cut the card's top. */
    const QUESTION_FIT_CSS = `[data-question-key] > section { max-height: max(200px, calc(100vh - 200px)); overflow-y: auto; overscroll-behavior: contain; padding-bottom: 0; scroll-padding-bottom: 64px; }
[data-question-key] > section > [data-question-scroll] { flex: none; overflow: visible; }
[data-question-key] > section > footer { position: sticky; bottom: 0; z-index: 1; background: inherit; padding-bottom: 10px; }`;
    /** One `<style>` in the page's head (attribute `attr` = `value`) until the returned disposer runs. */
    function installStyle(doc, attr, css, value = '') {
      if (typeof doc?.createElement !== 'function' || typeof doc.head?.append !== 'function') return undefined; // no page (tests)
      const style = doc.createElement('style');
      style.setAttribute(attr, value);
      style.textContent = css;
      doc.head.append(style);
      return () => style.remove();
    }
    const installQuestionFit = (doc) => installStyle(doc, 'data-composer-plus-question-fit', QUESTION_FIT_CSS);
    /** Light running spinners: dsh's StateDot spinner (`<svg data-state="ongoing"><g><circle track/><circle arc/></g></svg>`)
     * animates the arc's stroke-dasharray, which costs a style and layout pass on the main thread at each frame. This keeps the
     * arc still in the shape of dsh's own reduced-motion rule; dsh's rotation of the `<g>` stays, so the icon still turns.
     * dsh 0.2.3-alpha.4 and later draw the same spinner with spans: the rotor turns, and two clipped arc spans breathe
     * (dsh-state-dot-breathe-left/right transform animations). The second rule stops only those two arc animations, so the
     * arcs rest in dsh's reduced-motion shape while the rotor still turns.
     * ponytail: found by markup, not by hashed class names; when dsh changes the spinner's markup, the rules stop matching. */
    const LIGHT_SPINNERS_CSS = 'svg[data-state="ongoing"][viewBox="0 0 24 24"] > g > circle:last-child { animation: none; stroke-dasharray: 18 150; stroke-dashoffset: -3; }'
      + ' span[data-state="ongoing"] span[data-side] > span[class] { animation: none; }';
    /** Codex dark theme: while dsh shows its dark palette (body[data-ds-dark-theme]), its --dsw-* color tokens get a
     * neutral anthracite and off-white set (no blue). Only colors: no size, space, font or layout property. `:not(#cp-codex)`
     * outranks dsh's macOS rules (html[data-platform] body[...]). The sidebar keeps its macOS vibrancy with a stronger tint.
     * ponytail: the selected panel row, the Send/Stop glyph and the older macOS sidebar tint are found by dsh's hashed class
     * names (`_panelEntry`, `_primary`, `_frame`/`_sidebarCol`); when dsh renames them, only those rules stop working. */
    const DARK = 'body[data-ds-dark-theme]:not(#cp-codex)';
    const CODEX_THEME_CSS = `${DARK}{--dsw-alias-bg-base:#141414;--dsw-alias-bg-layer-1:#1c1c1c;--dsw-alias-bg-layer-2:#262626;--dsw-alias-bg-layer-3:#303030;--dsw-alias-bg-module-platform:#262626;--dsw-alias-bg-multi-select:#222;--dsw-alias-bg-document-preview:#141414;--dsw-alias-bg-document-selection:rgba(234,232,228,.25);`
      + '--dsw-specific-sidebar-fill:#1c1c1c;--dsw-specific-bubble:#292929;--dsw-specific-bubble-highlight:#333;--dsw-specific-input-major:#292929;--dsw-specific-selector:#303030;--dsw-specific-sidebar-nav-item-active:#303030;--dsw-specific-sidebar-nav-item-active-accent:#2a2a2a;'
      + '--dsw-alias-button-elevated-fill:#252525;--dsw-specific-sidebar-glass-fill:#252525;--dsw-specific-sidebar-glass-hover:#2e2e2e;--dsw-alias-button-floating-fill:#262626;--dsw-alias-button-floating-hover:#2e2e2e;--dsw-alias-button-ghost-active-fill:#303030;--dsw-alias-button-ghost-active-hover:#363636;--dsw-alias-button-primary-dimmed:#333;--dsw-alias-card-fill:#1f1f1f;--dsw-alias-card-fill-hover:#292929;'
      + '--dsw-alias-border-l1:#222;--dsw-alias-border-l2:#2b2b2b;--dsw-alias-border-l3:#2b2b2b;--dsw-alias-border-l4:#3a3a3a;'
      // Text: #777773 (the reference's muted gray) is under 4.5:1 on #141414, so muted text is #a3a29e: 4.5:1 or more on every
      // surface of the theme and its hover fills (up to #363636, the lightest one).
      // Disabled text is a neutral dim gray.
      + '--dsw-alias-label-primary:#eae8e4;--dsw-alias-label-primary-bluish:#eae8e4;--dsw-alias-label-primary-dimmed:#d6d4cf;--dsw-alias-label-secondary:#a09f9b;--dsw-alias-label-tertiary:#a3a29e;--dsw-alias-label-caption:#a3a29e;--dsw-alias-label-dimmed:#5f5e5b;'
      + '--dsw-alias-brand-primary:#eae8e4;--dsw-alias-brand-text:#eae8e4;--dsw-alias-brand-primary-invert:#eae8e4;--dsw-alias-button-primary-hover:#d6d4cf;--dsw-alias-label-primary-foreground:#141414;--dsw-alias-label-primary-inverted:#303030;'
      // The blue accents (active tab, caret, focus rings, links, the Stop circle) become off-white.
      + '--dsw-alias-state-business-primary:#eae8e4;--dsw-alias-state-business-tertiary:#303030;--dsw-alias-brand-primary-new-colorprimary-new-color:#eae8e4;--dsw-alias-interactive-border-focus:#eae8e4;--dsw-alias-link:#eae8e4;--dsw-alias-toast-action:#eae8e4;--dsw-alias-trajectory-accent:#eae8e4;'
      + '--dsw-alias-button-info-fill:#eae8e4;--dsw-alias-button-info-hover:#d6d4cf;--dsw-alias-label-on-color:#262626;--dsw-alias-label-deep-diving:#b8b6b1;--dsw-alias-label-deep-diving-shimmer:#eae8e4;'
      + '--dsw-alias-interactive-bg-hover:rgba(255,255,255,.06);--dsw-alias-interactive-bg-hover-solid:#363636;--dsw-alias-interactive-bg-active:rgba(255,255,255,.1);'
      // Done is sage, warnings amber, waiting pale sand (below); errors keep dsh's red.
      + '--dsw-alias-state-success-primary:#a3b68c;--dsw-alias-state-success-secondary:#b4c4a1;--dsw-alias-state-success-tertiary:#262c21;--dsw-alias-state-success-label:#a3b68c;--dsw-alias-state-warn-primary:#dcae66;--dsw-alias-state-warn-secondary:#e3c08a;--dsw-alias-state-warn-label:#dcae66;--dsw-alias-state-warn-tertiary:#2e2920;--dsw-alias-state-error-label:var(--dsw-alias-state-error-primary);'
      + '--dsw-menu-surface-fill:rgba(38,38,38,.64);--dsw-alias-menu-group-header-fill:rgba(38,38,38,.94);--dsw-alias-tooltip-bg:#3a3a3a;--dsw-alias-hovercard-bg:#2a2a2a;--dsw-alias-toast-bg:#333;'
      + '--dsw-alias-markdown-code-block:#1a1a1a;--dsw-alias-markdown-code-block-banner:#222;--dsw-alias-markdown-citation:#2a2a2a;--dsw-alias-markdown-tag:#262626;--dsw-alias-markdown-placeholder:#262626;--dsw-alias-markdown-code-segment-selected:#303030;--dsw-alias-markdown-code-segment-unselected:#1a1a1a}'
      // macOS: the sidebar stays semi-transparent; a stronger neutral tint and no blue or violet wash.
      + `html[data-platform='darwin'] ${DARK}{--dsw-specific-menu:rgba(38,38,38,.94);--dsw-specific-sidebar-tint:color-mix(in srgb,#1c1c1c 82%,transparent);--dsw-specific-sidebar-wash-top:rgb(28 28 28/0);--dsw-specific-sidebar-wash-bottom:rgb(28 28 28/0)}`
      // Before 0.2.2-rc.3 dsh writes that tint and its blue wash as fixed values on the column: the same tint, no wash.
      // dsh's reduced-transparency fill (90%) stays.
      + `@media (prefers-reduced-transparency:no-preference){html[data-platform='darwin'] ${DARK} [class*="_frame"]:not([data-sidebar-drawer]) > [class*="_sidebarCol"]{background:var(--dsw-specific-sidebar-tint)}}`
      + `${DARK} [data-row-key^="session:"][aria-selected="true"],${DARK} [data-row-key^="session:"][aria-selected="true"]:hover,${DARK} [class*="_panelEntry"]:has([aria-current="page"]){background-color:#303030}`
      + `${DARK} [data-rightbar-col],${DARK} [data-composer-plus-todos]{background-color:#181818}`
      + `${DARK} [data-composer-plus-todos] [data-state="running"]{color:#b8b6b1}${DARK} [data-composer-plus-todos] [data-state="waiting"],${DARK} .cpb-wait{color:#e2d9bc}${DARK} .cpb-wait button{background:#e2d9bc}${DARK} .cpb-card[data-cpb-state=waiting]{box-shadow:inset 0 0 0 1px rgba(226,217,188,.55)}`
      + `${DARK} [data-cpb-status-icon=doing] circle{stroke:#eae8e4}${DARK} [data-cpb-status-icon=doing] path{fill:#eae8e4}${DARK} [data-cpb-status-icon=done] circle{fill:#a3b68c}`
      // Our other fixed accents: the violet Questions callout and the blue marked branch row become neutral. The branch map keeps
      // dsh's blue for the main branch: it is a data color that its legend names ("Blue: main branch"), not an accent.
      + `${DARK} blockquote[data-cp-callout="questions"]{--cp-co:#b9b2c4}${DARK}{--cp-marked-row:rgba(234,232,228,.1);--cp-map-main:var(--dsw-static-deepseek-400)}`
      // Our white text on the accent (now off-white or sage) becomes dark; a dark ring on our off-white buttons.
      + `${DARK} [data-composer-plus-issue-type][aria-pressed=true],${DARK} .cpi-primary,${DARK} .cpi-chip[aria-pressed=true],${DARK} .cp-mem-op,${DARK} [data-composer-plus-todos] .cp-cs-act[data-primary]{color:#141414!important}${DARK} .cpb-primary:focus-visible,${DARK} .cpb-undo:focus-visible,${DARK} .cpb-wait button:focus-visible,${DARK} [data-composer-plus-todos] .cp-cs-act[data-primary]:focus-visible{outline-color:#141414}`
      + `${DARK} :is(.cpi-btn,.cpi-chip,.cp-mem-btn,[data-composer-plus-issue-type]):focus-visible{outline-offset:2px}`
      // Links are the text color now: a faint underline keeps them apart from the text.
      + `${DARK} [data-conversation-scroll] a[href]{text-decoration-line:underline;text-decoration-color:rgba(234,232,228,.35);text-underline-offset:3px}${DARK} [data-conversation-scroll] a[href]:is(:hover,:focus-visible){text-decoration-color:currentColor}`
      // dsh's off-white buttons (Stop, Send, primary buttons, active chips, the attachment remove dot): the off-white ring sits
      // 2 px outside, so it stays visible.
      // Before 0.2.2-rc.3 dsh paints the Send/Stop glyph #fff, not with --dsw-alias-label-on-color.
      + `${DARK} [data-composer-card] button[class*="_primary"]{color:var(--dsw-alias-label-on-color)}`
      + `${DARK} button:is([class*="_primary"],[class*="_chipActive"],[class*="_remove"]):focus-visible{outline-offset:2px}${DARK} ::selection{background:rgba(234,232,228,.28)}`;
    /** Header fit. dsh's chat header keeps its options (`_headerActions`: mode, subagents, background jobs) and its
     * utilities (Open in, our branch pill and grants chip, More actions) at full width and shrinks only the title. In a
     * narrow window our wide utility item pushes the title to nothing and dsh's options slide over the utilities. While an
     * item of ours (`marker`) is in the utilities, this style lets the row wrap instead: the title keeps at least 120 px,
     * the options and then the utilities move to the next line (right-aligned), the branch pill shortens with "…" and
     * the grants chip stays on one line.
     * When the one line leaves the title 120 px or more, the header is exactly dsh's.
     * Without `marker` (Fit chat header to window) the same rules apply to dsh's own header: with many options (a
     * subagent and background jobs) in a narrow chat column dsh's options slide over its own buttons too.
     * ponytail: dsh has no layout hook for its header. The selectors use dsh's hashed `_titleRow`, `_titleCluster`,
     * `_crumbs`, `_headerActions` and `_headerUtilities` classes (same in 0.2.0-rc.2 and 0.2.1-rc.2); if dsh renames
     * them, the header is drawn as dsh draws it. With a marker, dsh's header without that item is not changed. */
    const headerFitCss = (marker) => {
      const row = marker === undefined ? '[class*="_titleRow"]:has(> [class*="_titleCluster"])' : `[class*="_titleRow"]:has(> [class*="_headerUtilities"] [${marker}])`;
      return `${row} { flex-wrap: wrap; justify-content: flex-end; row-gap: 4px; }
${row} > [class*="_titleCluster"] { flex: 1 1 auto; flex-wrap: wrap; row-gap: 4px; }
${row} > [class*="_titleCluster"] > [class*="_crumbs"] { width: 120px; flex-grow: 1; max-width: max-content; }
${row} > [class*="_titleCluster"] > [class*="_headerActions"] { flex-shrink: 1; flex-wrap: wrap; row-gap: 4px; min-width: 0; }
${row} > [class*="_headerUtilities"] { flex-shrink: 1; min-width: 0; }
${row} [data-composer-plus-grants] { flex: none; white-space: nowrap; }`;
    };
    const installHeaderFit = (doc, id, marker) => installStyle(doc, 'data-composer-plus-header-fit', headerFitCss(marker), id);
    /** Running subagents in the header. dsh's subagent counter (dsh-client-ui-subagent, entry `subagent-catalog` of
     * `conversation.session.header.actions`) shows all the subagents that the chat ever had. This entry shadows dsh's
     * entry (same id, lower priority: a slot cell renders its lowest priority) and draws dsh's own component with two
     * changes: the count is the subagents that run now (0 too), and the open list shows them first (`runningFirst`). The
     * total is the first line of the open list.
     * Switched off, dsh's entry renders again.
     * ponytail: dsh draws the open list in a portal under <body> with no plugin seat. The line goes into the newest
     * `body > div` whose first child is dsh's `[role="tree"]` with dsh's own tree label, while dsh's button has
     * aria-expanded="true". If dsh changes that markup, the list has no total line and the header keeps the running count. */
    const SUBAGENT_SLOT = 'conversation.session.header.actions';
    const SUBAGENT_FOOTER = `${SUBAGENT_SLOT}.subagent.footer`; // dsh 0.2.2-rc.2: the Agent Team task board
    const isTotalKey = (key) => key === 'count.total.one' || key === 'count.total.other';
    /** Issue #7: dsh lists the subagents in their start order, so in a long list the running ones are at the end. This
     * gives dsh's session list with each subagent list sorted: the running subagents first (dsh's rule: status, else
     * summary), then the others, each group in dsh's order. dsh's own state when no list changes. */
    function runningFirst(s, st) {
      const runs = (id) => (st?.get?.(id)?.running ?? s?.byId?.[id]?.running) === true;
      let changed = false;
      const projections = Object.fromEntries(Object.entries(s?.projectionsBySession ?? {}).map(([id, p]) => {
        const list = p?.values?.subagentCatalog;
        if (!Array.isArray(list)) return [id, p];
        const sorted = [...list.filter((e) => runs(e?.id)), ...list.filter((e) => !runs(e?.id))];
        if (sorted.every((e, i) => e === list[i])) return [id, p];
        changed = true;
        return [id, { ...p, values: { ...p.values, subagentCatalog: sorted } }];
      }));
      return changed ? { ...s, projectionsBySession: projections } : s;
    }
    function SubagentRunningCount(props) {
      const { sessionId, useSessions, useSessionStatus, t, shippedOf, totalText } = props;
      const shipped = shippedOf();
      // The same rule as dsh's list: a subagent runs when its status (else its summary) says so.
      const kids = useSessions((s) => (s?.projectionsBySession?.[sessionId]?.values?.subagentCatalog ?? []).map((e) => `${e.id}:${s.byId?.[e.id]?.running === true ? 1 : 0}`).join(' '));
      const running = useSessionStatus((st) => kids.split(' ').filter((k) => k !== '' && (st?.get?.(k.slice(0, k.lastIndexOf(':')))?.running ?? k.endsWith(':1')) === true).length);
      const total = kids === '' ? 0 : kids.split(' ').length;
      const tRunning = React.useCallback((key, params) => (isTotalKey(key) ? t(running === 1 ? 'count.running.one' : 'count.running.other', { count: running }) : t(key, params)), [t, running]);
      // dsh's component reads its lists with useSessions: it gets them running first (two hooks in each call, always).
      const sortedSessions = React.useCallback((select, eq) => {
        const st = useSessionStatus((v) => v);
        return useSessions((s) => select(runningFirst(s, st)), eq);
      }, [useSessions, useSessionStatus]);
      // dsh 0.2.2-rc.2's inject also gives `hooks` (`footerAvailable`): dsh's slot renderer turns each into a `use<Name>`
      // selector hook, and its component calls `useFooterAvailable`. The same here.
      const actions = React.useMemo(() => {
        const { hooks, ...face } = shipped?.inject?.(sessionId) ?? {};
        for (const [name, source] of Object.entries(hooks ?? {})) {
          face[`use${name[0].toUpperCase()}${name.slice(1)}`] = (select) => React.useSyncExternalStore(source.subscribe, () => select(source.getSnapshot()));
        }
        return face;
      }, [shipped, sessionId]);
      const ref = React.useRef(null);
      const [open, setOpen] = React.useState(false);
      React.useLayoutEffect(() => {
        const root = ref.current;
        if (root == null || typeof MutationObserver !== 'function') return undefined;
        // dsh 0.2.2-rc.2 and later: aria-haspopup="dialog"; before: "tree".
        const read = () => setOpen(root.querySelector('[aria-haspopup="tree"][aria-expanded="true"], [aria-haspopup="dialog"][aria-expanded="true"]') !== null);
        const observer = new MutationObserver(read);
        observer.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-expanded'] });
        read();
        return () => observer.disconnect();
      }, [shipped]);
      const label = totalText(total);
      const treeLabel = t('tree.aria');
      React.useLayoutEffect(() => {
        if (!open) return undefined;
        // Before 0.2.2-rc.2: `body > div > [role=tree]`. 0.2.2-rc.2: `body > [role=dialog][data-subagent-panel] > div >
        // [role=tree]`, after the panel's backdrop div (the line goes in the tree's div, above the tree, as before).
        const isTree = (c) => c.getAttribute('role') === 'tree' && c.getAttribute('aria-label') === treeLabel;
        const menu = [...document.body.children].flatMap((el) => (el.hasAttribute('data-subagent-panel') ? [...el.children] : [el]))
          .filter((el) => [...(el?.children ?? [])].some(isTree)).at(-1);
        if (menu === undefined) return undefined;
        const line = document.createElement('div');
        line.setAttribute('data-composer-plus-subagent-total', '');
        line.style.cssText = 'flex:none;padding:6px 10px 4px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary)';
        line.textContent = label;
        menu.prepend(line);
        return () => line.remove();
      }, [open, label, treeLabel]);
      if (shipped === undefined) return null; // no dsh subagent plugin: dsh shows no counter either
      // dsh 0.2.2-rc.2's component renders its child slot (the Agent Team task board under the list) with `renderSlot`,
      // which dsh gives only to the entry that declares the slot (its own entry; a second declaration throws). This one
      // draws the slot's entries (`footerOf`) with this entry's props and each entry's own texts.
      // ponytail: no dsh error boundary per footer entry: one that throws takes this entry down, and dsh's counter is back.
      const renderSlot = (key) => (key !== SUBAGENT_FOOTER ? null : props.footerOf().map((e, i) =>
        React.createElement(e.component, { key: e.options?.id ?? i, ...props, ...e.inject?.(sessionId), t: props.tOf(e.locale) ?? t })));
      return React.createElement('span', { ref, style: { display: 'contents' }, 'data-composer-plus-subagent-running': running },
        React.createElement(shipped.component, { ...props, ...actions, renderSlot, t: tRunning, useSessions: sortedSessions }));
    }
    /** Remember window size. dsh's desktop app opens its window at 1280 × 820 at each start (it keeps no window bounds).
     * This saves the window's place and size in the app's own browser storage and, at the page start (`restore`), puts
     * the window back with `moveTo`/`resizeTo`: Electron applies them to the app's own window and keeps it on a screen
     * (a saved place on a display that is gone comes back on the main display). Only the desktop app (`dsh-app:` page): a
     * browser tab cannot size its window. A hidden, minimized or full-screen window is not saved, and a new size is saved
     * only when two reads 1 s apart agree (not a frame of the full-screen animation).
     * ponytail: a page has no event for a move, so a 1 s timer reads the bounds: a change in the last 2 s before dsh quits
     * is lost. dsh shows the window at its own size first; it moves when the plugin loads. */
    const WINDOW_SIZE_KEY = 'dsh-composer-plus.windowSize';
    function installWindowSize(win, restore) {
      if (win?.location?.protocol !== 'dsh-app:' || typeof win.setInterval !== 'function') return undefined;
      const read = () => {
        try { const b = JSON.parse(win.localStorage.getItem(WINDOW_SIZE_KEY)); return [b.x, b.y, b.w, b.h].every(Number.isFinite) && b.w > 0 && b.h > 0 ? b : null; } catch { return null; }
      };
      const saved = read();
      // Move, size, move: the first move keeps the new size on the screen, the second puts it at its place.
      if (restore && saved !== null) { win.moveTo(saved.x, saved.y); win.resizeTo(saved.w, saved.h); win.moveTo(saved.x, saved.y); }
      let last = JSON.stringify(saved); let seen = null;
      const timer = win.setInterval(() => {
        const doc = win.document;
        if (doc?.visibilityState === 'hidden' || doc?.documentElement?.dataset?.fullscreen === 'true') { seen = null; return; }
        const now = JSON.stringify({ x: win.screenX, y: win.screenY, w: win.outerWidth, h: win.outerHeight });
        if (now === seen && now !== last) {
          last = now;
          try { win.localStorage.setItem(WINDOW_SIZE_KEY, now); } catch { /* storage full or blocked: the next start keeps dsh's size */ }
        }
        seen = now;
      }, 1000);
      return () => win.clearInterval(timer);
    }
    /** Approval card fit. dsh's card keeps its button row on one line (`display: flex`, no wrap). With our two buttons
     * (Allow for this chat, Reject with note…) in a narrow chat, the four buttons shrink and each label breaks over
     * several lines, out of its button (owner report). While one of our buttons is in the row, the row wraps and each
     * button keeps its label on one line. Only dsh's markup attribute, no generated class names.
     * dsh 0.3.0 puts Reject and Allow in their own box that keeps its full width (`.actions`, `flex-shrink: 0`); our row
     * may shrink to the card there, or it stays on one line and the first button leaves the card at the left.
     * ponytail: a single label wider than the whole card still overflows; then the card's own `overflow: hidden` cuts it. */
    const APPROVAL_FIT_CSS = `[data-approval-key] :has(> [data-composer-plus-approval-action]) { flex-wrap: wrap; row-gap: 8px; flex-shrink: 1; min-width: 0; }
[data-approval-key] :has(> [data-composer-plus-approval-action]) > button { flex: none; white-space: nowrap; }`;
    const installApprovalFit = (doc, id) => installStyle(doc, 'data-composer-plus-approval-fit', APPROVAL_FIT_CSS, id);

    const primitives = require('@deepseek-ai/dsh-client-ui-primitives');
    /** Copy text with dsh's own clipboard helper; true when it worked. Call it inside the user's click. */
    async function copyText(text) {
      try { return (await primitives.writeClipboard(text)) !== false; } catch { return false; }
    }
    /** dsh's canonical session URI: `dsh-session:` + base64url of the JSON-encoded id (as `dsh-session-reference`
     * encodes it). Pasted into another chat, dsh attaches that session as read-only context. */
    function sessionDeeplink(sessionId) {
      let binary = '';
      for (const byte of new TextEncoder().encode(JSON.stringify(sessionId))) binary += String.fromCharCode(byte);
      return `dsh-session:${btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
    }

    /** Copy message link: the session link plus the message's event seq, `dsh-session:<payload>#<seq>`. dsh's own session
     * reference reads the part before `#`, so pasted into another chat it still attaches that chat as context. */
    function messageLink(sessionId, seq) { return `${sessionDeeplink(sessionId)}#${seq}`; }
    /** The chat id and message seq of a message link, or undefined. Only a canonical session link (as dsh writes it)
     * and a whole-number seq count. */
    function parseMessageLink(text) {
      const m = /^dsh-session:([A-Za-z0-9_-]+)#(\d{1,15})$/.exec(String(text ?? ''));
      if (m === null) return undefined;
      let sessionId;
      try {
        const bytes = Uint8Array.from(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
        sessionId = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
      } catch { return undefined; }
      if (typeof sessionId !== 'string' || sessionId === '' || sessionDeeplink(sessionId) !== `dsh-session:${m[1]}`) return undefined;
      return { sessionId, seq: Number(m[2]) };
    }
    /** A message link inside a user message: a user-text rule for dsh 0.2.1+ (`uiConversation.userText`), drawn as a chip
     * that opens it. The text as typed (a bare link or an `@[label](link)` mention) matches, and so does the form that dsh
     * stores after it sends the message: dsh's session reference replaces `dsh-session:…` with `@<label>`, so a sent link
     * reads `@<chat id>#<seq>` (the label is the chat id unless the mention gave one; then only a chat id counts). */
    const MESSAGE_LINK_RULE_ID = 'composer-plus-message-link';
    const MESSAGE_LINK_RE = /@\[([^\]\n]+)\]\((dsh-session:[A-Za-z0-9_-]+#\d{1,15})\)|(dsh-session:[A-Za-z0-9_-]+#\d{1,15})|@(session-[A-Za-z0-9-]{1,100})#(\d{1,15})(?![\w#])/y;
    const messageLinkRule = {
      id: MESSAGE_LINK_RULE_ID,
      order: 5, // before dsh's own session rule (10), which would take the part before `#`
      match(text, from) {
        // Each search goes forward only: the next `dsh-session:` and the next `@` are found again only when passed.
        let bare = -2; let mention = -2;
        for (let at = from; ;) {
          if (bare !== -1 && bare < at) bare = text.indexOf('dsh-session:', at);
          if (mention !== -1 && mention < at) mention = text.indexOf('@', at);
          const next = bare === -1 ? mention : mention === -1 ? bare : Math.min(bare, mention);
          if (next === -1) return undefined;
          MESSAGE_LINK_RE.lastIndex = next;
          const m = MESSAGE_LINK_RE.exec(text);
          const link = m === null ? undefined : m[4] !== undefined ? { sessionId: m[4], seq: Number(m[5]) } : parseMessageLink(m[2] ?? m[3]);
          if (link !== undefined) return { id: MESSAGE_LINK_RULE_ID, start: next, end: next + m[0].length, data: { ...link, label: m[1] ?? null } };
          at = next + 1;
        }
      },
    };
    /** Open a message link: show that chat, load its history back to the message, scroll the message to the middle and
     * let it blink for 2 s. One jump at a time: a new one stops the old one. `notify(key)` tells why it did not work. */
    const JUMP = 'data-composer-plus-jump';
    let stopJump = () => {};
    function jumpToMessage({ sessionId, seq }, { openSession, chatOf, loadThrough, notify, doc = document, wait = (fn) => setTimeout(fn, 150) }) {
      stopJump();
      let stopped = false; let timer;
      const stop = () => { stopped = true; clearTimeout(timer); for (const el of doc.querySelectorAll(`[${JUMP}]`)) el.removeAttribute(JUMP); };
      stopJump = stop;
      try { openSession(sessionId); } catch { notify('messageLink.notFound'); return stop; }
      let tries = 0; let loading = false;
      const step = () => {
        if (stopped) return;
        const chat = chatOf(sessionId);
        // The chat row whose node anchors at or nearest before the seq: a tool call or step inside a closed group lands on
        // the group's visible row.
        let best = null; let bestSeq = -1;
        if (chat !== undefined) {
          for (const el of doc.querySelectorAll('[data-chat-anchor-key]')) {
            // The rows of the chat before can stay for a moment, and two chats can have the same keys (`9:turn-tail1`).
            if (!inConversation(el, sessionId)) continue;
            if (el.offsetParent === null && el.getClientRects?.().length === 0) continue; // hidden (a closed group, a withdrawn row)
            const node = chat.nodes.get(el.dataset.chatAnchorKey) ?? chat.nodes.get(el.dataset.chatNodeKey);
            const at = node?.data?.seq ?? node?.anchorSeq;
            if (typeof at === 'number' && at <= seq && at > bestSeq) { best = el; bestSeq = at; }
          }
        }
        const first = chat === undefined ? undefined : Math.min(...[...chat.nodes.values()].map((n) => n.anchorSeq).filter((x) => typeof x === 'number'));
        if (best !== null && (first === undefined || first <= seq || tries > 30)) {
          best.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
          best.setAttribute(JUMP, '');
          timer = setTimeout(() => best.removeAttribute(JUMP), 2000);
          return;
        }
        if (chat !== undefined && !loading && first !== undefined && first > seq) { loading = true; Promise.resolve(loadThrough(sessionId, seq)).finally(() => { loading = false; }); }
        if (++tries > 60) { notify('messageLink.notFound'); return; }
        timer = wait(step);
      };
      step();
      return stop;
    }
    const MESSAGE_ACTION_CSS = '.cp-ml-btn{display:inline-flex;align-items:center;justify-content:center;width:calc(28px + var(--dsh-content-font-delta,0px));height:calc(28px + var(--dsh-content-font-delta,0px));padding:6px;border:0;border-radius:var(--dsw-radius-sm,6px);background:transparent;color:var(--dsw-alias-label-tertiary);cursor:pointer}'
      + '.cp-ml-btn svg{width:calc(16px + var(--dsh-content-font-delta,0px));height:calc(16px + var(--dsh-content-font-delta,0px))}'
      + '.cp-ml-btn:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary)}';
    const JUMP_CSS = `@keyframes cp-jump{0%,100%{box-shadow:none}50%{box-shadow:0 0 0 2px var(--dsw-alias-state-business-primary,#3b6cf6);background:var(--dsw-alias-interactive-bg-hover)}}`
      + `[${JUMP}]{animation:cp-jump 1s ease-in-out 2;border-radius:var(--dsw-radius-md,8px)}`
      + `@media (prefers-reduced-motion:reduce){[${JUMP}]{animation:none;box-shadow:0 0 0 2px var(--dsw-alias-state-business-primary,#3b6cf6)}}`
      + MESSAGE_ACTION_CSS
      + '.cp-ml-chip{display:inline;padding:0 4px;border:0;border-radius:4px;background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.15));color:inherit;font:inherit;cursor:pointer;text-decoration:underline dotted}';
    const LinkIcon = () => React.createElement('svg', { width: 15, height: 15, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true },
      React.createElement('path', { d: 'M6.5 9.5a2.5 2.5 0 0 0 3.54 0l2.12-2.12a2.5 2.5 0 0 0-3.54-3.54l-.7.7M9.5 6.5a2.5 2.5 0 0 0-3.54 0L3.84 8.62a2.5 2.5 0 0 0 3.54 3.54l.7-.7', stroke: 'currentColor', strokeWidth: 1.25, strokeLinecap: 'round' }));
    /** The 🔗 button of one message: copies its link; "Copied" for a second. */
    function MessageLinkButton({ sessionId, seq, t }) {
      const [copied, setCopied] = React.useState(false);
      React.useEffect(() => { if (!copied) return undefined; const timer = setTimeout(() => setCopied(false), 1000); return () => clearTimeout(timer); }, [copied]);
      const label = copied ? t('messageLink.copied') : t('messageLink.copy');
      return React.createElement('button', { type: 'button', className: 'cp-ml-btn', title: label, 'aria-label': label, 'data-composer-plus-message-link': String(seq),
        onClick: async (event) => { event.stopPropagation(); if (inConversation(event.currentTarget, sessionId) && await copyText(messageLink(sessionId, seq))) setCopied(true); } }, React.createElement(LinkIcon));
    }
    function quoteMessageText(node) {
      const user = node?.kind === 'user' || node?.kind === 'steering';
      if (!user && node?.kind !== 'turn-tail') return '';
      const blocks = user ? node.data?.content : node.data?.closing?.blocks;
      if (!Array.isArray(blocks)) return '';
      return blocks.filter((b) => (user ? b?.type : b?.kind) === 'text' && typeof b.text === 'string')
        .map((b) => b.text).join('').replace(/\r\n?/g, '\n');
    }
    /** Both switches portal into dsh's action rows. The finished answer's actions live on its turn tail. */
    function MessageLinks({ sessionId, chatOf, t, quote, rollback, check }) {
      const [targets, setTargets] = React.useState([]);
      const poke = useChatRows(sessionId, chatOf, (chat) => {
        if (quote) {
          const key = chatStateKey(chat);
          check.ask(sessionId, key);
          if (!check.ready(sessionId, key)) chat = undefined;
        }
        if (chat === undefined) { setTargets((now) => (now.length === 0 ? now : [])); return; }
        const next = [];
        // Your messages (also one that went into a running turn: dsh's `steering` row) and finished answers.
        for (const row of document.querySelectorAll('[data-chat-flow-kind="user"][data-chat-anchor-key], [data-chat-flow-kind="steering"][data-chat-anchor-key], [data-chat-flow-kind="turn-tail"][data-chat-anchor-key]')) {
          if (!inConversation(row, sessionId)) continue;
          const node = chat.nodes.get(row.dataset.chatAnchorKey);
          const seq = node?.kind === 'user' || node?.kind === 'steering' ? node.data?.seq : node?.kind === 'turn-tail' ? node.data?.closing?.finalNode?.seq : undefined;
          if (!Number.isSafeInteger(seq) || seq < 0 || row.dataset.cpRolledBack !== undefined) continue;
          if (quote && (inSpans(rollback.of(sessionId).withdrawn, seq) || !quoteMessageText(node).trim())) continue;
          const host = actionHostOf(row, ['cp-rb-btn', 'cp-ml-btn']);
          if (host !== null) next.push({ key: row.dataset.chatAnchorKey, seq, host });
        }
        setTargets((now) => (sameTargets(now, next) ? now : next));
      });
      React.useEffect(() => {
        if (!quote) return;
        const stop = check.subscribe(poke); const off = rollback.subscribe(poke);
        return () => { stop(); off(); };
      }, [sessionId, check, rollback]);
      if (quote) {
        const label = t('quote.button');
        return React.createElement(React.Fragment, null, React.createElement('style', null, MESSAGE_ACTION_CSS),
          targets.map(({ key, seq, host }) => createPortal(React.createElement('button', {
            type: 'button', className: 'cp-ml-btn', title: label, 'aria-label': label, 'data-composer-plus-quote-message': String(seq),
            onMouseDown: (event) => event.preventDefault(),
            onClick: (event) => {
              event.stopPropagation();
              const chat = chatOf(sessionId);
              if (!inConversation(event.currentTarget, sessionId) || !check.ready(sessionId, chatStateKey(chat)) || inSpans(rollback.of(sessionId).withdrawn, seq)) return;
              const node = chat?.nodes.get(key);
              if ((node?.kind === 'turn-tail' ? node.data?.closing?.finalNode?.seq : node?.data?.seq) !== seq) return;
              const text = quoteMessageText(node);
              if (text.trim()) quote({ text, whole: true });
            },
          }, React.createElement('svg', { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': true },
            React.createElement('path', { d: 'M4 5h7v8l-4 6H4l3-6H4zm10 0h7v8l-4 6h-3l3-6h-3z' }))), host, key)));
      }
      return React.createElement(React.Fragment, null, React.createElement('style', null, JUMP_CSS),
        targets.map((target) => createPortal(React.createElement(MessageLinkButton, { key: target.key, sessionId, seq: target.seq, t }), target.host, target.key)));
    }
    /** The chip of a message link inside a user message (dsh 0.2.1+): a click opens it. */
    function MessageLinkChip({ node, raw, open, t }) {
      const { sessionId, seq, label } = node.data;
      return React.createElement('button', { type: 'button', className: 'cp-ml-chip', title: `${raw}\n${t('messageLink.open')}`, 'data-composer-plus-message-chip': String(seq),
        onClick: (event) => { if (event.detail > 1) return; event.stopPropagation(); open({ sessionId, seq }); } },
      label === null ? t('messageLink.chip', { seq: String(seq) }) : `@${label} · #${seq}`);
    }

    /** Turn rollback (client half). The Host route does the work; this store keeps, per chat, the hidden spans and the one
     * rollback that may run at a time. Every entry point (button, popover keys) goes through `run`, which refuses a second
     * rollback of the same chat while one runs. */
    const ROLLBACK_ROUTE = '/api/composer-plus.rollback';
    /** One Host read per key for the callers of one synchronous run (the effects of one React commit, the listeners of one
     * store change): they saw the same state, so they share the read that the first one started. A caller after that run
     * starts a new read, as before. With `follow` (Turn rollback's state, read again by three parts of the chat at a turn
     * edge): a caller while a read runs gets the next read instead, which starts when that read ends, and every caller
     * until then shares it; each still gets an answer that the Host read after its call. A read that does not end holds
     * the next one at most FOLLOW_WAIT_MS. */
    const FOLLOW_WAIT_MS = 2000;
    function freshRead(reads, key, start, follow = false) {
      const now = reads.get(key);
      if (now?.open) return now.run;
      if (now !== undefined && follow) {
        return (now.next ??= new Promise((resolve) => {
          const timer = setTimeout(resolve, FOLLOW_WAIT_MS);
          const done = () => { clearTimeout(timer); resolve(); };
          now.run.then(done, done);
        }).then(() => { if (reads.get(key) === now) reads.delete(key); return freshRead(reads, key, start, follow); }));
      }
      const entry = { open: true, run: start(), next: undefined };
      reads.set(key, entry);
      queueMicrotask(() => { entry.open = false; });
      const end = () => { if (reads.get(key) === entry) reads.delete(key); };
      entry.run.then(end, end);
      return entry.run;
    }
    function createRollback(call = (init, query = '') => fetch(`${ROLLBACK_ROUTE}${query}`, init)) {
      // sessionId → { spans (ours), withdrawn (ours and dsh-rewind-plugin's), rewind, busy, error, redo, inherited (a fork's
      // inherited event count), moved (the time when the chat's work moved to another chat, or 0: the Approve button) }
      const chats = new Map();
      const listeners = new Set();
      const changed = () => { for (const fn of [...listeners]) fn(); };
      // One frozen empty state: useSyncExternalStore needs the same object back until something changes.
      const EMPTY = Object.freeze({ spans: Object.freeze([]), withdrawn: Object.freeze([]), rewind: false, busy: false, error: null, redo: null, inherited: 0, moved: 0 });
      const of = (id) => chats.get(id) ?? EMPTY;
      const patch = (id, next) => { chats.set(id, { ...of(id), ...next }); changed(); };
      const ask = async (init, query) => {
        const response = await call(init, query);
        const data = await response.json().catch(() => ({}));
        if (response.status === 404 && data?.error === undefined) throw new Error('restart dsh to load the new Composer Plus');
        if (!response.ok) throw new Error(data?.error ?? `HTTP ${response.status}`);
        return data;
      };
      const post = (body) => ask({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      const revs = new Map(); // sessionId → count of finished rollbacks and redos (an older GET answer then loses)
      const bump = (id) => revs.set(id, (revs.get(id) ?? 0) + 1);
      const loads = new Map(); // sessionId → the GET of this run (Turn rollback, Redo and Option picks load at the same time)
      const cuts = new Map(); // sessionId → the light GET of this run
      const whole = new Set(); // chats that `load` answered at least once
      // Merge: a rollback that ended while a GET ran keeps its span.
      const merge = (now, more) => { const out = [...now]; for (const span of Array.isArray(more) ? more : []) if (!out.some(([a, b]) => a === span[0] && b === span[1])) out.push(span); return out; };
      const countOf = (n) => (Number.isSafeInteger(n) && n > 0 ? n : 0);
      // The newest move stays: an answer that started before it does not bring an ended approval back. A time that is still
      // to come (the clock went back, endedByMove) does not stay: it would hide a later move from this window.
      const movedOf = (sessionId, data) => { const { moved } = of(sessionId); return Math.max(moved <= Date.now() ? moved : 0, countOf(data.moved)); };
      /** Load the chat's hidden spans (after a reload they come from its log); true when the Host answered. */
      const load = (sessionId) => freshRead(loads, sessionId, async () => {
        try {
          const rev = revs.get(sessionId) ?? 0;
          const data = await ask(undefined, `?sessionId=${encodeURIComponent(sessionId)}`);
          if (!Array.isArray(data?.spans) || (data.withdrawn !== undefined && !Array.isArray(data.withdrawn))) return false;
          const spans = merge(of(sessionId).spans, data.spans);
          const withdrawn = merge(of(sessionId).withdrawn, data.withdrawn ?? data.spans);
          // The Redo offer from a GET that started before a rollback or a redo ended is old: that action's answer wins.
          const redo = rev === (revs.get(sessionId) ?? 0) ? (Number.isSafeInteger(data.redo) ? data.redo : null) : of(sessionId).redo;
          whole.add(sessionId);
          patch(sessionId, { spans, withdrawn, rewind: data.rewind === true, redo, inherited: countOf(data.inherited), moved: movedOf(sessionId, data) });
          return true;
        } catch { return false; /* no spans: nothing hidden */ }
      }, true);
      return {
        of,
        subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
        load,
        /** Only `withdrawn`, `inherited` and `moved`, for the reply cards, Option picks and the other readers of an answer. The first
         * `load` of a chat after a dsh start waits until the Host started the chat's agent; this GET starts none, so the cards
         * do not wait for that. It has its own reads (`cuts`), and it never sets the state of ↶ and Redo. After the first
         * `load` answer the agent runs, and one GET serves all. An older Host answers with all fields: that works too. */
        loadWithdrawn: (sessionId) => (whole.has(sessionId) ? load(sessionId) : freshRead(cuts, sessionId, async () => {
          try {
            const data = await ask(undefined, `?sessionId=${encodeURIComponent(sessionId)}&withdrawn=1`);
            const withdrawn = data?.withdrawn ?? data?.spans;
            if (!Array.isArray(withdrawn)) return false;
            patch(sessionId, { withdrawn: merge(of(sessionId).withdrawn, withdrawn), inherited: countOf(data.inherited), moved: movedOf(sessionId, data) });
            return true;
          } catch { return false; }
        }, true)),
        preview: (sessionId, seq) => post({ sessionId, seq, preview: true }),
        /** Roll back to before message `seq`; returns the Host answer, or undefined when refused or already running. */
        async run(sessionId, seq, files) {
          if (of(sessionId).busy) return undefined;
          patch(sessionId, { busy: true, error: null });
          try {
            const data = await post({ sessionId, seq, files });
            bump(sessionId);
            patch(sessionId, { busy: false, spans: [...of(sessionId).spans, data.span], withdrawn: [...of(sessionId).withdrawn, data.span], redo: Number.isSafeInteger(data.markerSeq) ? data.markerSeq : null });
            return data;
          } catch (error) { patch(sessionId, { busy: false, error: String(error?.message ?? error) }); return undefined; }
        },
        redoPreview: (sessionId, markerSeq) => post({ sessionId, redo: markerSeq, preview: true }),
        /** Redo the newest rollback: a new chat from just before it, and (files) the files back. Refused while a rollback or
         * a redo of the chat runs (button, key and a second window's click alike). */
        async runRedo(sessionId, markerSeq, files, overwrite) {
          if (of(sessionId).busy || of(sessionId).redo !== markerSeq) return undefined;
          patch(sessionId, { busy: true, error: null });
          try {
            const data = await post({ sessionId, redo: markerSeq, files, overwrite });
            bump(sessionId);
            patch(sessionId, { busy: false, redo: null });
            return data;
          } catch (error) { patch(sessionId, { busy: false, error: String(error?.message ?? error) }); return undefined; }
        },
        /** Hide the offer (a new message of the user ends it on the Host too). */
        dismissRedo: (sessionId) => { if (of(sessionId).redo !== null) patch(sessionId, { redo: null }); },
      };
    }
    const inSpans = (spans, seq) => typeof seq === 'number' && spans.some(([start, end]) => seq >= start && seq <= end);
    /** The rows that get ↶: your messages, also one that went into a running turn (dsh's `steering` row; in the Damon chat,
     * Assistant always free sends each message that you type while Damon works that way). */
    const ROLLBACK_ROWS = '[data-chat-flow-kind="user"][data-chat-anchor-key], [data-chat-flow-kind="steering"][data-chat-anchor-key]';
    /** The message seq that ↶ of this chat node rolls back to, or undefined (not your message, or a rollback withdrew it). */
    const rollbackSeqOf = (node, spans) => ((node?.kind === 'user' || node?.kind === 'steering') && typeof node.data?.seq === 'number'
      && !inSpans(spans, node.anchorSeq) ? node.data.seq : undefined);
    const ROLLBACK_CSS = `
.cp-rb-btn{display:inline-flex;align-items:center;justify-content:center;width:calc(28px + var(--dsh-content-font-delta,0px));height:calc(28px + var(--dsh-content-font-delta,0px));padding:6px;border:0;border-radius:var(--dsw-radius-sm,6px);background:transparent;color:var(--dsw-alias-label-tertiary);cursor:pointer}
.cp-rb-btn:hover,.cp-rb-btn[aria-expanded=true]{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.cp-rb-btn:disabled{opacity:.5;cursor:default}
.cp-rb-pop{position:fixed;z-index:40;isolation:isolate;width:340px;max-width:calc(100vw - 24px);padding:10px;border-radius:12px;box-shadow:var(--dsw-elevation-prominent);font-size:13px;line-height:18px;color:var(--dsw-alias-label-primary)}
.cp-rb-pop:before{z-index:-1;border-radius:inherit;background:var(--dsw-specific-menu,#fff);backdrop-filter:var(--dsw-menu-backdrop-filter,blur(24px));content:"";pointer-events:none;position:absolute;inset:0}
.cp-rb-pop h3{margin:0 0 6px;font-size:13px;font-weight:600}
.cp-rb-opt{display:block;width:100%;text-align:left;padding:7px 8px;margin:2px 0;border:0;border-radius:8px;background:transparent;color:inherit;font:inherit;cursor:pointer}
.cp-rb-opt:hover,.cp-rb-opt:focus-visible{background:var(--dsw-alias-interactive-bg-hover);outline:none}
.cp-rb-opt small{display:block;color:var(--dsw-alias-label-secondary)}
.cp-rb-opt:disabled{opacity:.5;cursor:default}
.cp-rb-files{max-height:140px;overflow:auto;margin:4px 0;padding:0 0 0 8px;list-style:none;font-family:var(--dsw-font-mono,monospace);font-size:12px;color:var(--dsw-alias-label-secondary)}
.cp-rb-note{margin:6px 0 0;color:var(--dsw-alias-label-secondary)}
.cp-rb-err{margin:6px 0 0;color:var(--dsw-alias-state-error-label,#d92d20)}`;
    const RollbackIcon = () => React.createElement('svg', { width: 15, height: 15, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true },
      React.createElement('path', { d: 'M6.5 2.5 2.5 6.5l4 4', stroke: 'currentColor', strokeWidth: 1.25, strokeLinecap: 'round', strokeLinejoin: 'round' }),
      React.createElement('path', { d: 'M2.5 6.5h7a4 4 0 0 1 4 4v1.5', stroke: 'currentColor', strokeWidth: 1.25, strokeLinecap: 'round' }));
    /** The rollback popover: Chat only, or Chat and files (the files are listed first). Esc closes it. */
    function RollbackPopover({ sessionId, seq, anchor, rollback, onDone, onClose, t }) {
      const [preview, setPreview] = React.useState(null); // null: loading; { files } | { git: false } | { error }
      const state = React.useSyncExternalStore(rollback.subscribe, () => rollback.of(sessionId));
      const rootRef = React.useRef(null);
      React.useEffect(() => {
        let live = true;
        rollback.preview(sessionId, seq).then((p) => { if (live) setPreview(p); }, (error) => { if (live) setPreview({ error: String(error?.message ?? error) }); });
        return () => { live = false; };
      }, [sessionId, seq]);
      React.useEffect(() => {
        const onKey = (event) => { if (event.key === 'Escape') { event.stopPropagation(); onClose(); } };
        document.addEventListener('keydown', onKey, true);
        rootRef.current?.querySelector('button')?.focus();
        return () => document.removeEventListener('keydown', onKey, true);
      }, []);
      primitives.useDismissOnOutsidePointer?.(rootRef, true, (open) => { if (!open) onClose(); });
      const rect = anchor.getBoundingClientRect();
      const style = { top: Math.min(rect.bottom + 6, window.innerHeight - 240), left: Math.max(12, Math.min(rect.right - 340, window.innerWidth - 352)) };
      const go = async (files) => { const done = await rollback.run(sessionId, seq, files); if (done !== undefined) onDone(done); };
      const files = preview?.files;
      const canFiles = Array.isArray(files) && files.length > 0;
      const filesNote = preview === null ? t('rollback.loading') : preview.error !== undefined ? t('rollback.failed', { error: preview.error })
        : preview.git === false ? t('rollback.noGit') : preview.snapshot === false ? t('rollback.noSnapshot') : files.length === 0 ? t('rollback.noChanges') : null;
      return createPortal(React.createElement('div', { ref: rootRef, className: 'cp-rb-pop', role: 'dialog', 'aria-label': t('rollback.title'), style, 'data-composer-plus-rollback': '' },
        React.createElement('h3', null, t('rollback.title')),
        React.createElement('button', { type: 'button', className: 'cp-rb-opt', disabled: state.busy, onClick: () => go(false) },
          t('rollback.chat'), React.createElement('small', null, t('rollback.chat.hint'))),
        React.createElement('button', { type: 'button', className: 'cp-rb-opt', disabled: state.busy || !canFiles, onClick: () => go(true) },
          t('rollback.files'), React.createElement('small', null, canFiles ? t('rollback.files.hint', { count: String(files.length) }) : filesNote)),
        canFiles ? React.createElement('ul', { className: 'cp-rb-files', 'aria-label': t('rollback.files') },
          files.slice(0, 50).map((f) => React.createElement('li', { key: f.path }, `${t(`rollback.action.${f.action}`)} ${f.path}`)),
          files.length > 50 ? React.createElement('li', null, '…') : null) : null,
        state.busy ? React.createElement('p', { className: 'cp-rb-note', role: 'status' }, t('rollback.running')) : null,
        state.error === null ? null : React.createElement('p', { className: 'cp-rb-err', role: 'alert' }, t('rollback.failed', { error: state.error }))), document.body);
    }
    /** Watch the open chat's rows: `onRows(chat)` runs on mount, after each change of dsh's chat flow (at most once per
     * frame: a streamed reply changes the page many times a second) and when `poke` is called; `chat` is the chat view's
     * own snapshot (node key → node with `anchorSeq`), or undefined while it loads. Returns `poke`. The cleanup of
     * `onRows`'s caller runs through the returned effect. Shared by Turn rollback and Copy message link.
     * A change that adds or removes only text (a streamed reply) runs nothing: the rows and their buttons are elements.
     * Element changes run `onRows` on the next frame, then at most once per CHAT_ROWS_MS: each run reads every row of the
     * window, and a long chat with many subagents changes its rows many times a second. */
    const CHAT_ROWS_MS = 250;
    /** False while the window is hidden (minimized, another tab): the pollers of the page skip their work then. */
    const pageShown = () => globalThis.document?.visibilityState !== 'hidden';
    const changesElements = (record) => [...(record.addedNodes ?? []), ...(record.removedNodes ?? [])].some((node) => node.nodeType === 1);
    /** The same limit for the observers that read every row of a chat (Assistant callouts, Approve button): `queue()` runs
     * `fn` on the next frame (before the browser paints), then at most once per CHAT_ROWS_MS while the chat goes on
     * changing (the calls in between wait for one run at the end). `run()` runs it now; `stop()` drops a waiting run and
     * ends the queue (the disposer: a late observer call runs nothing). */
    function throttleRows(fn) {
      let timer = 0; let frame = 0; let last = -Infinity; let stopped = false;
      const run = () => { timer = 0; frame = 0; last = Date.now(); fn(); };
      return {
        run,
        queue() {
          if (stopped || timer !== 0 || frame !== 0) return;
          const wait = last + CHAT_ROWS_MS - Date.now();
          if (wait > 0 || typeof requestAnimationFrame !== 'function') timer = setTimeout(run, Math.max(0, wait)); else frame = requestAnimationFrame(run);
        },
        stop() { stopped = true; clearTimeout(timer); if (frame !== 0) cancelAnimationFrame(frame); timer = 0; frame = 0; },
      };
    }
    function useChatRows(sessionId, chatOf, onRows, cleanup = () => {}) {
      const live = React.useRef(onRows); live.current = onRows;
      const poke = React.useRef(() => {});
      React.useEffect(() => {
        if (createPortal === undefined) return undefined;
        const rows = throttleRows(() => live.current(chatOf(sessionId)));
        poke.current = rows.queue;
        rows.run();
        const observer = new MutationObserver((records) => { if (!Array.isArray(records) || records.some(changesElements)) rows.queue(); });
        // dsh's chat flow container (`data-chat-flow`) holds every row; before it exists, the body (the chat is still loading).
        let watched = null;
        const watch = () => {
          const flow = document.querySelector(`[data-conversation-session=${JSON.stringify(sessionId)}] [data-chat-flow]`) ?? document.body;
          if (flow !== watched) { observer.disconnect(); observer.observe(flow, { childList: true, subtree: true }); watched = flow; }
        };
        watch();
        const reattach = setInterval(watch, 2000); // the flow is replaced when the chat view mounts again
        return () => { observer.disconnect(); clearInterval(reattach); rows.stop(); poke.current = () => {}; cleanup(); };
      }, [sessionId]);
      return () => poke.current();
    }
    /** The action row of a chat row: the parent of its last dsh button (not ours). */
    const actionHostOf = (row, own) => { const buttons = [...row.querySelectorAll('button')].filter((b) => !own.some((c) => b.classList.contains(c))); const host = buttons.at(-1)?.parentElement; return host instanceof HTMLElement ? host : null; };
    const sameTargets = (now, next) => now.length === next.length && now.every((x, i) => x.key === next[i].key && x.seq === next[i].seq && x.host === next[i].host);

    /** One per open chat (header slot): a ↶ button in the action row of each of the user's messages, and the hiding of the
     * rows that rollbacks withdrew. Rows come from the chat view's own snapshot (node key → message seq).
     * shortcut: the buttons are portaled into the message rows found by `data-chat-anchor-key`, and withdrawn rows are hidden
     * with `display: none`; if a dsh update changes that markup the buttons stop appearing and the rows stay visible (the
     * model still does not see them). Upgrade when dsh adds a user-message action slot. */
    function TurnRollback({ sessionId, chatOf, rollback, setDraft, draftOf, notify, t }) {
      const state = React.useSyncExternalStore(rollback.subscribe, () => rollback.of(sessionId));
      const [targets, setTargets] = React.useState([]);
      const [open, setOpen] = React.useState(null); // { seq, anchor }
      React.useEffect(() => { rollback.load(sessionId); }, [sessionId]);
      const hidden = React.useRef(new Set()).current;
      const poke = useChatRows(sessionId, chatOf, (chat) => {
        if (chat === undefined) { setTargets((now) => (now.length === 0 ? now : [])); return; }
        const spans = rollback.of(sessionId).spans;
        for (const el of document.querySelectorAll('[data-chat-anchor-key]')) {
          const node = chat.nodes.get(el.dataset.chatAnchorKey) ?? chat.nodes.get(el.dataset.chatNodeKey);
          const withdrawn = node !== undefined && inSpans(spans, node.anchorSeq);
          if (withdrawn && el.dataset.cpRolledBack === undefined) { el.dataset.cpRolledBack = ''; el.style.display = 'none'; hidden.add(el); }
          else if (!withdrawn && hidden.has(el)) { delete el.dataset.cpRolledBack; el.style.display = ''; hidden.delete(el); }
        }
        const next = [];
        if (!rollback.of(sessionId).rewind) {
          for (const row of document.querySelectorAll(ROLLBACK_ROWS)) {
            const seq = rollbackSeqOf(chat.nodes.get(row.dataset.chatAnchorKey), spans);
            if (seq === undefined) continue;
            const host = actionHostOf(row, ['cp-rb-btn', 'cp-ml-btn']);
            if (host !== null) next.push({ key: row.dataset.chatAnchorKey, seq, host });
          }
        }
        setTargets((now) => (sameTargets(now, next) ? now : next));
      }, () => { for (const el of hidden) { delete el.dataset.cpRolledBack; el.style.display = ''; } hidden.clear(); });
      React.useEffect(() => rollback.subscribe(poke), [sessionId]);
      const done = (data) => {
        setOpen(null);
        // The text goes back only into an empty composer, so a draft the user typed meanwhile is never lost.
        if (typeof data.text === 'string' && data.text !== '' && (draftOf(sessionId) ?? '').trim() === '') setDraft(sessionId, data.text);
        // dsh's composer shows `info` notices inline and `error` ones as a toast; other levels are dropped.
        const f = data.files;
        if (f !== undefined && f.skipped.length > 0) notify(sessionId, 'error', t('rollback.skipped', { count: String(f.skipped.length), files: f.skipped.slice(0, 5).map((s) => s.path).join(', ') }));
        else if (data.attachments > 0) notify(sessionId, 'info', t('rollback.attachments'));
      };
      return React.createElement(React.Fragment, null, React.createElement('style', null, ROLLBACK_CSS),
        targets.map((target) => createPortal(React.createElement('button', {
          key: target.key, type: 'button', className: 'cp-rb-btn', title: t('rollback.button'), 'aria-label': t('rollback.button'),
          'aria-expanded': open?.seq === target.seq, disabled: state.busy,
          onClick: (event) => { event.stopPropagation(); setOpen(open?.seq === target.seq ? null : { seq: target.seq, anchor: event.currentTarget }); },
        }, React.createElement(RollbackIcon)), target.host, target.key)),
        open === null ? null : React.createElement(RollbackPopover, { sessionId, seq: open.seq, anchor: open.anchor, rollback, onDone: done, onClose: () => setOpen(null), t }));
    }

    /** Redo after a rollback: a bar above the composer while the chat's newest rollback can be redone. "Redo" opens a small
     * dialog: "Chat only" or "Chat and files" (the files listed first; a file edited after the rollback is marked and kept
     * unless "Also overwrite the files changed since" is on). It starts a new chat from the moment just before the
     * rollback (dsh's own fork: the same model context), opens it, and puts the files back. The rolled-back chat stays. */
    function RedoBar({ sessionId, useSession, rollback, openSession, notify, t }) {
      const state = React.useSyncExternalStore(rollback.subscribe, () => rollback.of(sessionId));
      // A new message (the chat runs again) ends the offer on the Host: ask again when a run starts or ends.
      const running = useSession?.((s) => s?.running === true) ?? false;
      React.useEffect(() => { rollback.load(sessionId); }, [sessionId, running]);
      const [open, setOpen] = React.useState(false);
      const [preview, setPreview] = React.useState(null); // null: loading; { files } | { error }
      const [overwrite, setOverwrite] = React.useState(false);
      const rootRef = React.useRef(null);
      const marker = state.redo;
      React.useEffect(() => { setOpen(false); setOverwrite(false); }, [sessionId, marker]);
      React.useEffect(() => {
        if (!open || marker === null) return undefined;
        let live = true; setPreview(null);
        rollback.redoPreview(sessionId, marker).then((p) => { if (live) setPreview(p); }, (error) => { if (live) setPreview({ error: String(error?.message ?? error) }); });
        const onKey = (event) => { if (event.key === 'Escape') { event.stopPropagation(); setOpen(false); } };
        document.addEventListener('keydown', onKey, true);
        return () => { live = false; document.removeEventListener('keydown', onKey, true); };
      }, [open, sessionId, marker]);
      primitives.useDismissOnOutsidePointer?.(rootRef, open, (next) => { if (!next) setOpen(false); });
      if (marker === null || state.rewind) return null;
      const files = Array.isArray(preview?.files) ? preview.files : [];
      const changed = files.filter((f) => f.changed);
      const go = async (withFiles) => {
        const data = await rollback.runRedo(sessionId, marker, withFiles, withFiles && overwrite);
        if (data === undefined) return;
        setOpen(false);
        const f = data.files;
        if (f !== undefined && f !== false && (f.skipped?.length > 0 || f.changed?.length > 0)) {
          const kept = [...(f.changed ?? []), ...(f.skipped ?? []).map((x) => x.path)];
          notify(sessionId, 'error', t('redo.kept', { count: String(kept.length), files: kept.slice(0, 5).join(', ') }));
        }
        if (typeof data.sessionId === 'string') openSession(data.sessionId);
      };
      const note = preview === null ? t('rollback.loading') : preview.error !== undefined ? t('rollback.failed', { error: preview.error })
        : preview.files === false ? t('redo.noFiles') : files.length === 0 ? t('redo.noChanges') : null;
      return React.createElement('div', { ref: rootRef, 'data-composer-plus-redo': String(marker), role: 'status',
        style: { position: 'relative', display: 'flex', alignItems: 'center', gap: 8, margin: '0 0 6px', padding: '4px 6px 4px 12px', borderRadius: 10, fontSize: 13,
          background: 'var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.12))', color: 'var(--dsw-alias-label-secondary)' } },
        React.createElement('style', null, ROLLBACK_CSS),
        React.createElement('span', { style: { flex: 1, minWidth: 0 } }, t('redo.bar')),
        React.createElement('button', { type: 'button', className: 'cp-rb-opt', style: { width: 'auto', margin: 0, padding: '4px 10px', fontWeight: 600 }, disabled: state.busy,
          'aria-expanded': open, onClick: () => setOpen((v) => !v) }, t('redo.button')),
        React.createElement('button', { type: 'button', className: 'cp-rb-btn', title: t('redo.dismiss'), 'aria-label': t('redo.dismiss'), onClick: () => rollback.dismissRedo(sessionId) }, '✕'),
        open ? React.createElement('div', { className: 'cp-rb-pop', role: 'dialog', 'aria-label': t('redo.title'), style: { position: 'absolute', bottom: 'calc(100% + 6px)', right: 0 } },
          React.createElement('h3', null, t('redo.title')),
          React.createElement('p', { className: 'cp-rb-note', style: { margin: '0 0 6px' } }, t('redo.hint')),
          React.createElement('button', { type: 'button', className: 'cp-rb-opt', disabled: state.busy, onClick: () => go(false) },
            t('rollback.chat'), React.createElement('small', null, t('redo.chat.hint'))),
          React.createElement('button', { type: 'button', className: 'cp-rb-opt', disabled: state.busy || files.length === 0, onClick: () => go(true) },
            t('rollback.files'), React.createElement('small', null, files.length > 0 ? t('redo.files.hint', { count: String(files.length) }) : note)),
          files.length > 0 ? React.createElement('ul', { className: 'cp-rb-files', 'aria-label': t('rollback.files') },
            files.slice(0, 50).map((f) => React.createElement('li', { key: f.path, 'data-changed': f.changed ? '' : undefined },
              `${t(`rollback.action.${f.action}`)} ${f.path}${f.changed ? ` — ${t('redo.changed')}` : ''}`)),
            files.length > 50 ? React.createElement('li', null, '…') : null) : null,
          changed.length > 0 ? React.createElement('label', { className: 'cp-rb-note', role: 'alert', style: { display: 'flex', gap: 6, alignItems: 'flex-start', color: 'var(--dsw-alias-state-warn-label, #b25000)' } },
            React.createElement('input', { type: 'checkbox', checked: overwrite, onChange: (event) => setOverwrite(event.target.checked) }),
            t('redo.overwrite', { count: String(changed.length) })) : null,
          state.busy ? React.createElement('p', { className: 'cp-rb-note', role: 'status' }, t('redo.running')) : null,
          state.error === null ? null : React.createElement('p', { className: 'cp-rb-err', role: 'alert' }, t('rollback.failed', { error: state.error }))) : null);
    }

    /** Delete chat: one request at a time per chat. The menu item opens the confirm dialog; the dialog asks the Host. */
    const DELETE_CHAT_ROUTE = '/api/composer-plus.delete-chat';
    function createDeleteChat(post = (body) => fetch(DELETE_CHAT_ROUTE, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })) {
      let state = { request: null, busy: false, error: null };
      const listeners = new Set();
      const set = (patch) => { state = { ...state, ...patch }; for (const fn of [...listeners]) fn(); };
      return {
        getSnapshot: () => state,
        subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
        /** Open the dialog for one chat; ignored while a delete runs. */
        ask: (sessionId, title) => { if (!state.busy) set({ request: { sessionId, title }, error: null }); },
        close: () => { if (!state.busy) set({ request: null, error: null }); },
        /** Delete the asked chat. A second call while one runs does nothing (button, Enter and a double click alike). */
        async confirm() {
          const request = state.request;
          if (state.busy || request === null) return false;
          set({ busy: true, error: null });
          try {
            const response = await post({ sessionId: request.sessionId });
            const data = await response.json().catch(() => ({}));
            if (response.status === 404 && data?.error === undefined) throw new Error('restart dsh to load the new Composer Plus');
            if (!response.ok) throw new Error(data?.error ?? `HTTP ${response.status}`);
            set({ busy: false, request: null });
            return true;
          } catch (error) { set({ busy: false, error: String(error?.message ?? error) }); return false; }
        },
      };
    }
    const DELETE_CSS = '.cp-delete-action{color:var(--dsw-alias-state-error-label,#d92d20)}';
    /** "Delete…" row in a session's "…" menu, right after dsh's own Archive. Subagent chats go with their parent, so they get no row. */
    function DeleteChatItem({ sessionId, useMenuOpenState, deleteChat, titleOf, isSubagent, t }) {
      const [, setMenuOpen] = useMenuOpenState();
      if (isSubagent?.(sessionId)) return null;
      return React.createElement(primitives.MenuItemButton, {
        icon: React.createElement(primitives.IconTrashOutlineRegular ?? 'span', { size: 14 }),
        onSelect: () => { setMenuOpen(false); deleteChat.ask(sessionId, titleOf?.(sessionId) ?? sessionId); },
      }, t('deleteChat.menu'));
    }
    function DeleteChatDialog({ deleteChat, t }) {
      const state = React.useSyncExternalStore(deleteChat.subscribe, deleteChat.getSnapshot);
      if (state.request === null) return null;
      return React.createElement(primitives.Modal, {
        open: true,
        onClose: deleteChat.close,
        closeLabel: t('deleteChat.cancel'),
        title: t('deleteChat.title'),
        description: t('deleteChat.description', { title: state.request.title }),
        footer: React.createElement(React.Fragment, null,
          React.createElement(primitives.Button, { variant: 'outline', disabled: state.busy, onClick: deleteChat.close }, t('deleteChat.cancel')),
          React.createElement(primitives.Button, { variant: 'outline', className: 'cp-delete-action', disabled: state.busy, 'aria-busy': state.busy, onClick: () => { deleteChat.confirm(); } }, t('deleteChat.confirm'))),
      }, React.createElement('style', null, DELETE_CSS),
      state.busy ? React.createElement('div', { role: 'status', style: { fontSize: 13 } }, t('deleteChat.pending')) : null,
      state.error === null ? null : React.createElement('div', { role: 'alert', style: { fontSize: 13, color: 'var(--dsw-alias-state-error-label,#d92d20)' } }, t('deleteChat.failed', { error: state.error })));
    }

    /** "Copy deeplink" row in a session's "…" menu. */
    function CopyDeeplinkItem({ sessionId, useMenuOpenState, t }) {
      const [, setMenuOpen] = useMenuOpenState();
      return React.createElement(primitives.MenuItemButton, {
        icon: React.createElement(primitives.IconLinkOutlineRegular, {}),
        onSelect: () => {
          setMenuOpen(false);
          primitives.writeClipboard(sessionDeeplink(sessionId));
        },
      }, t('copyDeeplink'));
    }

    /** Export as Markdown: the Host answers the chat's messages (`/api/composer-plus.export`); the browser makes the Markdown,
     * and a dialog copies it or saves it as a .md file, both inside the user's click. One dialog for the whole app. */
    const EXPORT_ROUTE = '/api/composer-plus.export';
    /** Close each code fence that a message leaves open (CommonMark: 3+ backticks or tildes; the closer is the same character
     * and at least as long), so one message never turns the rest of the file into code. */
    function closeFences(text) {
      let open = null;
      for (const line of text.split(/\r?\n/)) {
        const m = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
        if (m === null) continue;
        if (open === null) { if (!(m[1][0] === '`' && m[2].includes('`'))) open = m[1]; }
        else if (m[1][0] === open[0] && m[1].length >= open.length && m[2].trim() === '') open = null;
      }
      return open === null ? text : `${text}\n${open}`;
    }
    /** The chat as Markdown: a title, the project and the date, then one `## You` / `## Assistant` section per message.
     * Message text goes in as it is (code blocks stay). */
    function chatMarkdown(data, { title, t, now = new Date() }) {
      const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      const parts = [`# ${title.replace(/\s+/g, ' ').trim() || 'Chat'}`, `${data.project ? `${t('exportChat.project', { project: data.project })} · ` : ''}${t('exportChat.exported', { date })}`];
      for (const m of data.messages) parts.push(`## ${t(m.role === 'user' ? 'exportChat.user' : 'exportChat.assistant')}`, closeFences(m.text));
      if (data.truncated) parts.push(`> ${t('exportChat.truncated')}`);
      return `${parts.join('\n\n')}\n`;
    }
    /** A safe file name from the chat title: no path or reserved characters, no leading dot, at most 80 characters. */
    const mdFileName = (title) => `${Array.from(String(title ?? '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').replace(/\s+/g, ' ').replace(/^[\s.-]+/, '')).slice(0, 80).join('').replace(/[\s.-]+$/, '') || 'chat'}.md`;
    function createExportChat(get = (sessionId) => fetch(`${EXPORT_ROUTE}?${new URLSearchParams({ sessionId })}`)) {
      let state = { request: null, status: 'idle', data: null, error: null, note: null };
      let seq = 0;
      const listeners = new Set();
      const set = (patch) => { state = { ...state, ...patch }; for (const fn of [...listeners]) fn(); };
      return {
        getSnapshot: () => state,
        subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
        /** Open the dialog for one chat and read its messages; a later open makes an older answer count for nothing. */
        async open(sessionId, title) {
          const mine = ++seq;
          set({ request: { sessionId, title }, status: 'loading', data: null, error: null, note: null });
          try {
            const response = await get(sessionId);
            const data = await response.json().catch(() => ({}));
            if (response.status === 404 && data?.error === undefined) throw new Error('restart dsh to load the new Composer Plus');
            if (!response.ok) throw new Error(data?.error ?? `HTTP ${response.status}`);
            if (mine === seq) set({ status: 'ready', data: { project: String(data.project ?? ''), messages: Array.isArray(data.messages) ? data.messages : [], truncated: data.truncated === true } });
          } catch (error) { if (mine === seq) set({ status: 'error', error: String(error?.message ?? error) }); }
        },
        close: () => { seq++; set({ request: null, status: 'idle', data: null, error: null, note: null }); },
        /** The Markdown of the open chat, or undefined while it is not ready. */
        markdown: (t, now) => (state.status === 'ready' && state.request !== null ? chatMarkdown(state.data, { title: state.request.title, t, now }) : undefined),
        /** A note ("copied") for the export that is open now; a note for an export that closed meanwhile is dropped. */
        note: (request, note) => { if (state.request === request) set({ note }); },
      };
    }
    /** "Export as Markdown…" row in a session's "…" menu, after "Copy session link". */
    function ExportChatItem({ sessionId, useMenuOpenState, exportChat, titleOf, t }) {
      const [, setMenuOpen] = useMenuOpenState();
      return React.createElement(primitives.MenuItemButton, {
        icon: React.createElement(primitives.IconDownloadOutlineRegular ?? primitives.IconCopyOutlineRegular ?? 'span', {}),
        onSelect: () => { setMenuOpen(false); exportChat.open(sessionId, titleOf?.(sessionId) || sessionId); },
      }, t('exportChat.menu'));
    }
    function ExportChatDialog({ exportChat, t }) {
      const state = React.useSyncExternalStore(exportChat.subscribe, exportChat.getSnapshot);
      if (state.request === null) return null;
      const ready = state.status === 'ready';
      const copy = async () => {
        const text = exportChat.markdown(t);
        if (text !== undefined) exportChat.note(state.request, (await copyText(text)) ? 'copied' : 'copyFailed');
      };
      const save = () => {
        const text = exportChat.markdown(t);
        if (text === undefined) return;
        const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown;charset=utf-8' }));
        const anchor = document.createElement('a');
        anchor.href = url; anchor.download = mdFileName(state.request.title);
        anchor.click();
        // The browser reads the Blob when the download starts; free it a minute later.
        setTimeout(() => URL.revokeObjectURL(url), 60000).unref?.(); // unref: Node test runs only; a browser timer is a number
        exportChat.close();
      };
      const status = state.status === 'loading' ? t('exportChat.loading')
        : ready ? `${t('exportChat.summary', { count: String(state.data.messages.length) })}${state.data.truncated ? ` ${t('exportChat.truncated')}` : ''}${state.note ? ` · ${t(`exportChat.${state.note}`)}` : ''}` : null;
      return React.createElement(primitives.Modal, {
        open: true,
        onClose: exportChat.close,
        closeLabel: t('exportChat.close'),
        title: t('exportChat.title'),
        description: state.request.title,
        // Two actions, as in dsh's own dialogs; the dialog's ✕ (closeLabel) and Esc close it.
        footer: React.createElement(React.Fragment, null,
          React.createElement(primitives.Button, { variant: 'outline', disabled: !ready, 'data-composer-plus-export-save': '', onClick: save }, t('exportChat.save')),
          React.createElement(primitives.Button, { variant: 'primary', disabled: !ready, 'data-composer-plus-export-copy': '', onClick: () => { copy(); } }, t('exportChat.copy'))),
      }, status === null ? null : React.createElement('div', { role: 'status', 'aria-live': 'polite', style: { fontSize: 13 } }, status),
      state.error === null ? null : React.createElement('div', { role: 'alert', style: { fontSize: 13, color: 'var(--dsw-alias-state-error-label,#d92d20)' } }, t('exportChat.failed', { error: state.error })));
    }

    /** Continue in a new chat: the Host writes a handoff note with the chat's own model (`POST {sessionId}`); the dialog shows
     * it to edit; Start makes a new chat with the note (`POST {sessionId, note, start: true}`) and opens it. One dialog for
     * the whole app and one action at a time: Write again, Start and the Enter key all check `busy` in the store.
     * `started(id)` gets the old chat's id after a start (its waiting approvals end). */
    const HANDOFF_ROUTE = '/api/composer-plus.handoff';
    const HANDOFF_NOTE_MAX = 12000; // the Host's limit
    function createHandoff(post = (body) => fetch(HANDOFF_ROUTE, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }), started = () => {}) {
      let state = { request: null, busy: null, note: '', model: null, error: null };
      let seq = 0;
      const listeners = new Set();
      const set = (patch) => { state = { ...state, ...patch }; for (const fn of [...listeners]) fn(); };
      const call = async (body) => {
        const response = await post(body);
        const data = await response.json().catch(() => ({}));
        if (response.status === 404 && data?.error === undefined) throw new Error('restart dsh to load the new Composer Plus');
        if (!response.ok) throw new Error(data?.error ?? `HTTP ${response.status}`);
        return data;
      };
      const store = {
        getSnapshot: () => state,
        subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
        /** Open the dialog for one chat and write its note. A later open or a close drops an older answer. */
        async open(sessionId, title) {
          if (state.busy !== null && state.request?.sessionId === sessionId) return;
          seq += 1;
          set({ request: { sessionId, title }, note: '', model: null, error: null, busy: null });
          return store.write();
        },
        /** Write the note (again). The edited text is replaced only by a new answer. */
        async write() {
          const request = state.request;
          if (request === null || state.busy !== null) return;
          const mine = ++seq;
          set({ busy: 'write', error: null });
          try {
            const data = await call({ sessionId: request.sessionId });
            if (mine === seq) set({ busy: null, note: typeof data.note === 'string' ? data.note : '', model: data.model ?? null });
          } catch (error) { if (mine === seq) set({ busy: null, error: String(error?.message ?? error) }); }
        },
        edit: (note) => { if (state.busy === null) set({ note: note.slice(0, HANDOFF_NOTE_MAX) }); },
        /** Start the new chat with the note; answers its id, or undefined when it did not start (the reason stays shown). */
        async start() {
          const request = state.request;
          if (request === null || state.busy !== null || state.note.trim() === '') return undefined;
          const mine = ++seq;
          set({ busy: 'start', error: null });
          try {
            const data = await call({ sessionId: request.sessionId, note: state.note, start: true });
            if (mine === seq) set({ request: null, busy: null, note: '', model: null, error: null });
            started(request.sessionId);
            return typeof data.sessionId === 'string' ? data.sessionId : undefined;
          } catch (error) { if (mine === seq) set({ busy: null, error: String(error?.message ?? error) }); return undefined; }
        },
        /** Close: an answer that comes later is dropped. A start that runs keeps running on the Host (it must end there). */
        close: () => { if (state.busy === 'start') return; seq += 1; set({ request: null, busy: null, note: '', model: null, error: null }); },
      };
      return store;
    }
    /** Side chat: ask the typed text in a copy of this chat (dsh's fork, read-only mode) while the chat works; Bring back puts
     * the side chat's questions and answers into the chat's composer. The Host makes the copy and sends the first message;
     * one start per chat at a time (the button, Enter and a second caller all check `starting` here). Bring back keeps the
     * text per chat until that chat's composer takes it. */
    const SIDE_ROUTE = '/api/composer-plus.side-chat';
    const SIDE_TEXT_MAX = 8000; // the Host's limit
    const SIDE_BACK_MAX = 12000;
    /** The Bring back text: each question as a quote, then its answer. Cut at SIDE_BACK_MAX characters with `…`. */
    function sideBackText(messages) {
      const parts = (messages ?? []).filter((m) => typeof m?.text === 'string' && m.text.trim() !== '')
        .map((m) => (m.role === 'user' ? m.text.trim().split('\n').map((l) => (l.trim() === '' ? '>' : `> ${l}`)).join('\n') : m.text.trim()));
      const text = parts.join('\n\n');
      return [...text].length > SIDE_BACK_MAX ? `${[...text].slice(0, SIDE_BACK_MAX - 1).join('').trimEnd()}…` : text;
    }
    function createSideChats(request = (url, init) => fetch(url, init)) {
      const starting = new Set();
      const back = new Map(); // parent chat → Bring back text that waits for its composer
      // Chats that the Host said have no parent (`fork: false`): a chat's parent never changes, so they never become side
      // chats and are not asked again at each open and turn. A new side chat answers 404 without it until its first
      // message is in its log: that answer is not kept. ponytail: grows with the chats opened while the page lives (one id each).
      const plain = new Set();
      const listeners = new Set();
      const emit = () => { for (const fn of [...listeners]) fn(); };
      const call = async (url, init) => {
        const response = await request(url, init);
        const data = await response.json().catch(() => ({}));
        if (response.status === 404 && data?.error === undefined) throw new Error('restart dsh to load the new Composer Plus');
        if (!response.ok) throw Object.assign(new Error(data?.error ?? `HTTP ${response.status}`), { status: response.status, fork: data?.fork });
        return data;
      };
      return {
        subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
        starting: (id) => starting.has(id),
        /** Start a side chat; answers its id, or throws. Undefined while one of this chat starts. */
        async start(sessionId, text) {
          if (starting.has(sessionId)) return undefined;
          starting.add(sessionId); emit();
          try {
            const data = await call(SIDE_ROUTE, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sessionId, text }) });
            if (typeof data.sessionId !== 'string') throw new Error('the Host gave no side chat');
            return data.sessionId;
          } finally { starting.delete(sessionId); emit(); }
        },
        /** `{parent, messages}` of a side chat, or null for another chat. */
        async info(sessionId) {
          if (plain.has(sessionId)) return null;
          try { return await call(`${SIDE_ROUTE}?${new URLSearchParams({ sessionId })}`); } catch (error) {
            if (error?.status !== 404) throw error;
            if (error.fork === false) plain.add(sessionId);
            return null;
          }
        },
        /** Keep the Bring back text for the parent's composer. */
        bringBack(parent, text) { back.set(parent, text); emit(); },
        pending: (parent) => back.get(parent),
        take(parent) { const text = back.get(parent); if (text !== undefined) { back.delete(parent); emit(); } return text; },
        stop() { back.clear(); emit(); },
      };
    }
    const SideIcon = () => React.createElement('svg', { viewBox: '0 0 16 16', width: 14, height: 14, 'aria-hidden': true },
      React.createElement('path', { d: 'M2.5 3.5h7a1.5 1.5 0 011.5 1.5v4a1.5 1.5 0 01-1.5 1.5H6l-2.5 2v-2h-1A1.5 1.5 0 011 9V5a1.5 1.5 0 011.5-1.5zM12.5 6h1A1.5 1.5 0 0115 7.5v3a1.5 1.5 0 01-1.5 1.5H13v1.5L11 12', stroke: 'currentColor', strokeWidth: 1.2, strokeLinejoin: 'round', fill: 'none' }));
    // The same look as the Improve prompt wand, under its own attribute (tests and CSS find each button by its own).
    const sideCss = () => IMPROVE_CSS.split(`[${IMPROVE_ATTR}]`).join('[data-composer-plus-side]');
    /** Why a draft cannot go to a side chat, or null. Plain text only: a file chip, an attachment or a command would be lost. */
    function sideBlock(s) {
      if (s === undefined || s.phase !== 'plain' || (s.occurrences?.length ?? 0) > 0 || (s.attachmentIds?.length ?? 0) > 0 || /^\s*\//.test(s.draft)) return 'side.unsupported';
      if (s.draft.trim() === '') return 'side.empty';
      if (s.draft.trim().length > SIDE_TEXT_MAX) return 'side.tooLong';
      return null;
    }
    /** The composer button: the draft goes to a new side chat, which opens. Also the parent's composer entry that takes a
     * Bring back text (it waits for the composer's published draft revision, as Improve prompt's outcome). */
    function SideChatButton({ sessionId, useSession, useInput, inputActions, sides, openSession, notify, t }) {
      const usable = useSession((s) => s !== undefined && s.subagent === null && !s.removed);
      const input = useInput((s) => s);
      const busy = React.useSyncExternalStore(sides.subscribe, () => sides.starting(sessionId));
      const waiting = React.useSyncExternalStore(sides.subscribe, () => sides.pending(sessionId));
      React.useEffect(() => {
        if (waiting === undefined || input === undefined || inputActions === undefined) return;
        const span = inputActions.captureInsertion();
        if (span.draftRev !== input.draftRev) return;
        const text = sides.take(sessionId);
        if (text === undefined) return;
        const draft = input.draft;
        const before = draft.slice(0, Math.min(span.start, span.end));
        const lead = before === '' || before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n';
        if (!inputActions.insertText(`${lead}${text}\n\n`, span)) notify?.('info', t('side.changed'));
      }, [waiting, input, inputActions]);
      if (!usable) return null;
      const block = sideBlock(input);
      const run = async () => {
        if (block !== null || sides.starting(sessionId) || inputActions === undefined) return;
        const text = input.draft.trim();
        // The draft goes only when it is still the text that went to the side chat: dsh refuses an edit with an older
        // draft revision. Plain text only (sideBlock), so the editor's offsets are the draft's.
        const span = { ...inputActions.captureInsertion(), start: 0, end: input.draft.length };
        try {
          const id = await sides.start(sessionId, text);
          if (id === undefined) return;
          inputActions.insertText('', span);
          openSession(id);
        } catch (error) { notify?.('error', t('side.failed', { error: String(error?.message ?? error) })); }
      };
      const tip = busy ? t('side.starting') : block !== null ? `${t('side.label')}: ${t(block)}` : t('side.label');
      const button = React.createElement('button', {
        type: 'button', 'data-composer-plus-side': '', 'aria-label': t('side.label'), 'aria-busy': busy, disabled: busy || block !== null,
        onMouseDown: (event) => event.preventDefault(), onClick: () => { run(); },
      }, React.createElement(SideIcon));
      return React.createElement(React.Fragment, null,
        React.createElement('style', null, sideCss()),
        primitives.Tooltip === undefined ? React.createElement('span', { title: tip, style: { display: 'inline-flex' } }, button)
          : React.createElement(primitives.Tooltip, { label: tip, side: 'top', delayMs: 500 }, button));
    }
    /** The bar above a side chat's composer: Bring back (off while it works) and Back to the chat. */
    function SideChatBar({ sessionId, useSession, sides, openSession, titleOf, notify, t }) {
      const running = useSession((s) => s?.running === true);
      const [info, setInfo] = React.useState(null);
      const [busy, setBusy] = React.useState(false);
      // The side chat's messages change with each turn: read them again when a run starts or ends.
      React.useEffect(() => {
        let live = true;
        sides.info(sessionId).then((data) => { if (live) setInfo(data); }, () => { if (live) setInfo(null); });
        return () => { live = false; };
      }, [sessionId, running]);
      if (info === null || typeof info?.parent !== 'string') return null;
      const answered = info.messages?.some((m) => m.role === 'assistant');
      const bring = async () => {
        if (busy) return;
        setBusy(true);
        try {
          const fresh = await sides.info(sessionId);
          const text = sideBackText(fresh?.messages);
          if (text === '') return;
          sides.bringBack(fresh.parent, text);
          openSession(fresh.parent);
        } catch (error) { notify?.('error', t('side.failed', { error: String(error?.message ?? error) })); } finally { setBusy(false); }
      };
      return React.createElement('div', { 'data-composer-plus-side-bar': '', role: 'status',
        style: { display: 'flex', alignItems: 'center', gap: 8, margin: '0 0 6px', padding: '4px 6px 4px 12px', borderRadius: 10, fontSize: 13,
          background: 'var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.12))', color: 'var(--dsw-alias-label-secondary)' } },
        React.createElement('span', { style: { flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, t('side.bar', { title: titleOf?.(info.parent) || t('side.parent') })),
        React.createElement(primitives.Button ?? 'button', { type: 'button', variant: 'outline', disabled: busy || running || !answered, 'data-composer-plus-side-back': '', onClick: () => { bring(); } }, t('side.bringBack')),
        React.createElement(primitives.Button ?? 'button', { type: 'button', variant: 'outline', 'data-composer-plus-side-parent': '', onClick: () => openSession(info.parent) }, t('side.toParent')));
    }

    /** "Continue in a new chat…" row in a session's "…" menu. Subagent chats get no row. */
    function HandoffItem({ sessionId, useMenuOpenState, handoff, titleOf, isSubagent, t }) {
      const [, setMenuOpen] = useMenuOpenState();
      if (isSubagent?.(sessionId)) return null;
      return React.createElement(primitives.MenuItemButton, {
        icon: React.createElement(primitives.IconArrowRightOutlineRegular ?? primitives.IconAddOutlineRegular ?? 'span', { size: 14 }),
        onSelect: () => { setMenuOpen(false); handoff.open(sessionId, titleOf?.(sessionId) || sessionId); },
      }, t('handoff.menu'));
    }
    function HandoffDialog({ handoff, openSession, t }) {
      const state = React.useSyncExternalStore(handoff.subscribe, handoff.getSnapshot);
      if (state.request === null) return null;
      const busy = state.busy !== null;
      const start = async () => { const id = await handoff.start(); if (id !== undefined) openSession?.(id); };
      const status = state.busy === 'write' ? t('handoff.writing') : state.busy === 'start' ? t('handoff.starting') : null;
      return React.createElement(primitives.Modal, {
        open: true,
        onClose: handoff.close,
        closeLabel: t('handoff.cancel'),
        title: t('handoff.title'),
        description: t('handoff.description', { title: state.request.title }),
        footer: React.createElement(React.Fragment, null,
          React.createElement(primitives.Button, { variant: 'outline', disabled: busy, 'data-composer-plus-handoff-write': '', onClick: () => { handoff.write(); } }, t('handoff.again')),
          React.createElement(primitives.Button, { variant: 'primary', disabled: busy || state.note.trim() === '', 'aria-busy': state.busy === 'start', 'data-composer-plus-handoff-start': '', onClick: () => { start(); } }, t('handoff.start'))),
      }, React.createElement('textarea', {
        value: state.note, disabled: busy, 'aria-label': t('handoff.note'), rows: 14, maxLength: HANDOFF_NOTE_MAX, 'data-composer-plus-handoff-note': '',
        placeholder: state.busy === 'write' ? t('handoff.writing') : '',
        style: { width: '100%', boxSizing: 'border-box', resize: 'vertical', font: 'inherit', fontSize: 13, lineHeight: '19px', padding: 8, borderRadius: 8,
          color: 'var(--dsw-alias-label-primary)', background: 'var(--dsw-alias-bg-l1, transparent)', border: '.5px solid var(--dsw-alias-border-l2)' },
        onChange: (event) => handoff.edit(event.target.value),
        // Cmd/Ctrl+Enter starts; plain Enter is a new line in the note.
        onKeyDown: (event) => { if (event.key === 'Enter' && (event.metaKey || event.ctrlKey) && !event.nativeEvent?.isComposing) { event.preventDefault(); start(); } },
      }),
      React.createElement('div', { style: { fontSize: 12, lineHeight: '18px', color: 'var(--dsw-alias-label-secondary)', marginTop: 6 } }, t('handoff.hint')),
      status === null ? null : React.createElement('div', { role: 'status', 'aria-live': 'polite', style: { fontSize: 13, marginTop: 6 } }, status),
      state.error === null ? null : React.createElement('div', { role: 'alert', style: { fontSize: 13, marginTop: 6, color: 'var(--dsw-alias-state-error-label,#d92d20)' } }, t('handoff.failed', { error: state.error })));
    }

    /** Report an issue: the user picks a type and writes a report; the Host writes an English draft with dsh's default model
     * (`POST {type, text}`); the user reads and edits it; Open issue (`POST {title, body, open: true}`) runs the user's own
     * gh in the Composer Plus repository. One panel for the whole app (Settings or the chat's "…" menu opened it: `where`)
     * and one action at a time: every entry point (buttons, Cmd/Ctrl+Enter, the type chips) checks `busy` in the store. */
    const ISSUE_ROUTE = '/api/composer-plus.issue-report';
    const ISSUE_REPO_URL = 'https://github.com/furkancak1r/dsh-composer-plus';
    const ISSUE_KINDS = ['bug', 'feature', 'improvement', 'translation', 'question'];
    const ISSUE_TEXT_MAX = 4000; // the Host's limits
    const ISSUE_TITLE_MAX = 200;
    const ISSUE_BODY_MAX = 20000;
    /** GitHub's own new-issue page with the draft filled in: the way out when gh cannot open the issue. ponytail: GitHub
     * documents no exact URL limit (a longer one answers 414); the body is cut to keep the link under about 7000 characters. */
    const ISSUE_URL_MAX = 7000;
    function issueNewUrl(title, body) {
      const url = (b) => `${ISSUE_REPO_URL}/issues/new?${new URLSearchParams({ title, body: b })}`;
      let text = body;
      while (text.length > 0 && url(text).length > ISSUE_URL_MAX) text = text.slice(0, Math.floor(text.length * 0.9));
      return url(text === body ? body : `${text.trimEnd()}…`);
    }
    function createIssueReport(post = (body) => fetch(ISSUE_ROUTE, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })) {
      const blank = { type: 'bug', text: '', title: '', body: '', model: null, busy: null, error: null, issue: null, fallback: null };
      let state = { where: null, ...blank };
      let seq = 0;
      const listeners = new Set();
      const set = (patch) => { state = { ...state, ...patch }; for (const fn of [...listeners]) fn(); };
      const call = async (body) => {
        const response = await post(body);
        const data = await response.json().catch(() => ({}));
        if (response.status === 404 && data?.error === undefined) throw new Error('restart dsh to load the new Composer Plus');
        if (!response.ok) throw Object.assign(new Error(data?.error ?? `HTTP ${response.status}`), { data });
        return data;
      };
      const store = {
        getSnapshot: () => state,
        subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
        /** Open the panel (again) where the user clicked; the text typed earlier stays until it is sent or closed. */
        show: (where) => { if (state.busy === null) set({ where, error: null }); else set({ where }); },
        setType: (type) => { if (state.busy === null && ISSUE_KINDS.includes(type)) set({ type }); },
        setText: (text) => { if (state.busy === null) set({ text: text.slice(0, ISSUE_TEXT_MAX) }); },
        edit: (patch) => {
          if (state.busy !== null) return;
          set({ ...(typeof patch.title === 'string' ? { title: patch.title.slice(0, ISSUE_TITLE_MAX) } : {}), ...(typeof patch.body === 'string' ? { body: patch.body.slice(0, ISSUE_BODY_MAX) } : {}), fallback: null });
        },
        /** Write the draft (again). An edited draft is replaced only by a new answer. */
        async draft() {
          if (state.where === null || state.busy !== null || state.text.trim() === '') return;
          const mine = ++seq;
          set({ busy: 'draft', error: null, issue: null, fallback: null });
          try {
            const data = await call({ type: state.type, text: state.text.trim() });
            if (mine === seq) set({ busy: null, title: String(data.title ?? '').slice(0, ISSUE_TITLE_MAX), body: String(data.body ?? '').slice(0, ISSUE_BODY_MAX), model: data.model ?? null });
          } catch (error) { if (mine === seq) set({ busy: null, error: String(error?.message ?? error) }); }
        },
        /** Open the issue. Done: the report and the draft clear, the link stays. A failure keeps them and offers GitHub's page. */
        async submit() {
          if (state.where === null || state.busy !== null || state.title.trim() === '' || state.body.trim() === '') return;
          const mine = ++seq;
          const { title, body } = state;
          set({ busy: 'open', error: null, fallback: null });
          try {
            const data = await call({ title, body, open: true });
            if (mine === seq) set({ ...blank, type: state.type, issue: data.issue ?? null });
          } catch (error) {
            // The same text was opened already (another window, a retry): show that issue, not a failure.
            if (error?.data?.issue?.url !== undefined) { if (mine === seq) set({ ...blank, type: state.type, issue: error.data.issue }); return; }
            if (mine === seq) set({ busy: null, error: String(error?.message ?? error), fallback: issueNewUrl(title, body) });
          }
        },
        /** Close: a draft that comes later is dropped. An open that runs keeps the panel (it must end, and show its link). */
        close: () => { if (state.busy === 'open') return; seq += 1; set({ where: null, ...blank }); },
      };
      return store;
    }
    const issueArea = { width: '100%', boxSizing: 'border-box', resize: 'vertical', font: 'inherit', fontSize: 13, lineHeight: '19px', padding: 8, borderRadius: 8,
      color: 'var(--dsw-alias-label-primary)', background: 'var(--dsw-alias-bg-l1, transparent)', border: '.5px solid var(--dsw-alias-border-l2)' };
    const issueLabel = { display: 'block', fontSize: 12, lineHeight: '18px', color: 'var(--dsw-alias-label-secondary)', margin: '10px 0 4px' };
    /** The panel: type chips, the report, the draft (title and body) and the result. `where` picks the copy that shows it. */
    function IssueReportDialog({ report, where, t }) {
      const state = React.useSyncExternalStore(report.subscribe, report.getSnapshot);
      if (state.where !== where || primitives.Modal === undefined) return null;
      const busy = state.busy !== null;
      const drafted = state.title !== '' || state.body !== '';
      const keys = (run) => (event) => { if (event.key === 'Enter' && (event.metaKey || event.ctrlKey) && !event.nativeEvent?.isComposing) { event.preventDefault(); run(); } };
      const status = state.busy === 'draft' ? t('issue.writing') : state.busy === 'open' ? t('issue.opening') : null;
      const chip = (id) => React.createElement('button', { key: id, type: 'button', 'data-composer-plus-issue-type': id, 'aria-pressed': state.type === id, disabled: busy,
        onClick: () => report.setType(id),
        style: { height: 28, padding: '0 12px', borderRadius: 14, font: 'inherit', fontSize: 13, cursor: busy ? 'default' : 'pointer',
          border: state.type === id ? '1px solid transparent' : '1px solid var(--dsw-alias-border-l2, rgba(127,127,127,.3))',
          background: state.type === id ? 'var(--dsw-alias-state-business-primary, #3b6cf6)' : 'none', color: state.type === id ? '#fff' : 'inherit' } }, t(`issue.type.${id}`));
      return React.createElement(primitives.Modal, {
        open: true,
        onClose: report.close,
        closeLabel: t('issue.close'),
        title: t('issue.title'),
        description: t('issue.description'),
        footer: React.createElement(React.Fragment, null,
          React.createElement(primitives.Button, { variant: 'outline', disabled: busy || state.text.trim() === '', 'aria-busy': state.busy === 'draft', 'data-composer-plus-issue-write': '',
            onClick: () => { report.draft(); } }, drafted ? t('issue.again') : t('issue.write')),
          React.createElement(primitives.Button, { variant: 'primary', disabled: busy || state.title.trim() === '' || state.body.trim() === '', 'aria-busy': state.busy === 'open', 'data-composer-plus-issue-submit': '',
            onClick: () => { report.submit(); } }, t('issue.submit'))),
      },
      React.createElement('div', { role: 'group', 'aria-label': t('issue.type'), style: { display: 'flex', flexWrap: 'wrap', gap: 6 } }, ...ISSUE_KINDS.map(chip)),
      React.createElement('label', { style: issueLabel, htmlFor: 'composer-plus-issue-text' }, t('issue.prompt')),
      React.createElement('textarea', { id: 'composer-plus-issue-text', value: state.text, disabled: busy, rows: 5, maxLength: ISSUE_TEXT_MAX, 'data-composer-plus-issue-text': '',
        placeholder: t('issue.promptPlaceholder'), style: issueArea, onChange: (event) => report.setText(event.target.value), onKeyDown: keys(() => report.draft()) }),
      React.createElement('div', { style: { ...issueLabel, margin: '4px 0 0' } }, t('issue.public')),
      drafted ? React.createElement(React.Fragment, null,
        React.createElement('label', { style: issueLabel, htmlFor: 'composer-plus-issue-title' }, t('issue.titleLabel')),
        React.createElement('input', { id: 'composer-plus-issue-title', value: state.title, disabled: busy, maxLength: ISSUE_TITLE_MAX, 'data-composer-plus-issue-title': '',
          style: { ...issueArea, resize: 'none' }, onChange: (event) => report.edit({ title: event.target.value }), onKeyDown: keys(() => report.submit()) }),
        React.createElement('label', { style: issueLabel, htmlFor: 'composer-plus-issue-body' }, t('issue.bodyLabel')),
        React.createElement('textarea', { id: 'composer-plus-issue-body', value: state.body, disabled: busy, rows: 10, maxLength: ISSUE_BODY_MAX, 'data-composer-plus-issue-body': '',
          style: { ...issueArea, fontFamily: 'var(--dsw-font-mono, ui-monospace, monospace)', fontSize: 12 }, onChange: (event) => report.edit({ body: event.target.value }), onKeyDown: keys(() => report.submit()) }),
        React.createElement('div', { style: { ...issueLabel, margin: '4px 0 0' } }, t('issue.hint'))) : null,
      status === null ? null : React.createElement('div', { role: 'status', 'aria-live': 'polite', style: { fontSize: 13, marginTop: 8 } }, status),
      state.issue === null ? null : React.createElement('div', { role: 'status', 'data-composer-plus-issue-done': state.issue.number, style: { fontSize: 13, marginTop: 8 } },
        t('issue.opened', { number: state.issue.number }), ' ',
        React.createElement('a', { href: state.issue.url, target: '_blank', rel: 'noopener noreferrer', style: { color: 'var(--dsw-alias-state-business-primary, #3b6cf6)' } }, t('issue.view'))),
      state.error === null ? null : React.createElement('div', { role: 'alert', style: { fontSize: 13, marginTop: 8, color: 'var(--dsw-alias-state-error-label,#d92d20)' } },
        t('issue.failed', { error: state.error }),
        state.fallback === null ? null : React.createElement(React.Fragment, null, ' ',
          React.createElement('a', { href: state.fallback, target: '_blank', rel: 'noopener noreferrer', 'data-composer-plus-issue-browser': '', style: { color: 'inherit' } }, t('issue.browser')))));
    }
    /** Settings → Composer Plus: the button that opens the panel over Settings (and the panel itself, while it is open there). */
    function IssueReportButton({ report, t }) {
      return React.createElement('div', { 'data-composer-plus-issue-settings': '', style: { padding: '4px 0 8px' } },
        React.createElement('button', { type: 'button', style: smallButton, 'aria-haspopup': 'dialog', 'data-composer-plus-issue-open': '', onClick: () => report.show('settings') }, t('issue.open')),
        React.createElement(IssueReportDialog, { report, where: 'settings', t }));
    }
    /** "Report a Composer Plus issue…" in a chat's "…" menu: the same panel; nothing of the chat goes with it. */
    function IssueReportItem({ useMenuOpenState, report, t }) {
      const [, setMenuOpen] = useMenuOpenState();
      return React.createElement(primitives.MenuItemButton, {
        icon: React.createElement(primitives.IconInfoOutlineRegular ?? primitives.IconEditOutlineRegular ?? 'span', { size: 14 }),
        onSelect: () => { setMenuOpen(false); report.show('menu'); },
      }, t('issue.menu'));
    }

    /** Context: a right-sidebar page with what fills the open chat's model context now (the Host reads the chat log; no model
     * call). It reads again after each turn edge of the chat and on Refresh. */
    const CONTEXT_ROUTE = '/api/composer-plus.context';
    const CONTEXT_KIND = 'composer-plus-context';
    const CONTEXT_ID = 'dsh-composer-plus/context';
    const CONTEXT_PARTS = ['system', 'instructions', 'skills', 'user', 'replies', 'tools', 'mcp', 'definitions', 'summary', 'notes', 'rollback'];
    const NO_SOURCE = { subscribe: () => () => {}, getSnapshot: () => undefined };
    function ContextTab({ sessionId, sourceOf, t, locale }) {
      const [state, setState] = React.useState({ data: null, error: null, loading: false });
      const [open, setOpen] = React.useState(null); // the part whose labels show
      const seqRef = React.useRef(0);
      // The chat's loaded event window (dsh's eventSource): its newest turn/end seq reads the context again.
      // dsh's store methods use `this`: call them on the store, never detached.
      const source = React.useMemo(() => { try { return sourceOf?.(sessionId) ?? NO_SOURCE; } catch { return NO_SOURCE; } }, [sessionId]);
      const subscribe = React.useCallback((fn) => source.subscribe(fn), [source]);
      const edge = React.useSyncExternalStore(subscribe, () => source.getSnapshot()?.entries?.findLast?.((x) => x?.event?.type === 'turn/end')?.event?.seq ?? null);
      const load = React.useCallback(async () => {
        if (typeof sessionId !== 'string' || sessionId === '') return;
        const mine = ++seqRef.current;
        setState((s) => ({ ...s, loading: true }));
        try {
          const response = await fetch(`${CONTEXT_ROUTE}?${new URLSearchParams({ sessionId })}`);
          const data = await response.json().catch(() => ({}));
          if (response.status === 404 && data?.error === undefined) throw new Error('restart dsh to load the new Composer Plus');
          if (!response.ok) throw new Error(data?.error ?? `HTTP ${response.status}`);
          if (mine === seqRef.current) setState({ data, error: null, loading: false });
        } catch (error) { if (mine === seqRef.current) setState((s) => ({ ...s, error: String(error?.message ?? error), loading: false })); }
      }, [sessionId]);
      React.useEffect(() => { load(); }, [load, edge]);
      React.useEffect(() => () => { seqRef.current += 1; }, []);
      const fmt = (n) => { try { return Number(n).toLocaleString(locale); } catch { return String(n); } };
      const data = state.data;
      const total = data?.total ?? 0;
      const base = data?.window ?? total;
      const share = (n) => (base > 0 ? Math.min(100, (n / base) * 100) : 0);
      const bar = (n) => React.createElement('div', { 'aria-hidden': true, style: { height: 4, borderRadius: 2, background: 'var(--dsw-alias-border-l2)', marginTop: 4 } },
        React.createElement('div', { style: { width: `${share(n).toFixed(2)}%`, height: '100%', borderRadius: 2, background: 'var(--dsw-alias-state-business-primary, #4c6ef5)' } }));
      const label = (part) => (CONTEXT_PARTS.includes(part) ? t(`context.part.${part}`) : part);
      return React.createElement('div', { 'data-composer-plus-context': '', style: { padding: 12, display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13, overflow: 'auto', height: '100%', boxSizing: 'border-box' } },
        React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 8 } },
          React.createElement('strong', { style: { fontWeight: 500, flex: 1 } }, data === null ? t('context.title') : data.window
            ? t('context.totalOf', { used: fmt(total), window: fmt(data.window), percent: share(total).toFixed(1) }) : t('context.total', { used: fmt(total) })),
          React.createElement('button', { type: 'button', disabled: state.loading, onClick: () => { load(); }, 'data-composer-plus-context-refresh': '',
            style: { border: 0, background: 'transparent', color: 'var(--dsw-alias-label-secondary)', font: 'inherit', fontSize: 12, cursor: 'pointer', padding: '2px 6px', borderRadius: 4 } }, t('context.refresh'))),
        data === null ? null : bar(total),
        data?.model ? React.createElement('div', { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary)' } }, t('context.model', { model: data.model })) : null,
        state.error === null ? null : React.createElement('div', { role: 'alert', style: { fontSize: 12, color: 'var(--dsw-alias-state-warn-label, #b25000)' } }, t('context.failed', { error: state.error })),
        data === null && state.error === null ? React.createElement('div', { role: 'status', style: { color: 'var(--dsw-alias-label-secondary)' } }, t('context.loading')) : null,
        ...(data?.parts ?? []).map((p) => React.createElement('div', { key: p.part, role: 'group', 'aria-label': label(p.part) },
          React.createElement('button', { type: 'button', 'aria-expanded': open === p.part, disabled: p.labels.length === 0, onClick: () => setOpen(open === p.part ? null : p.part),
            style: { display: 'flex', width: '100%', gap: 8, border: 0, background: 'transparent', color: 'inherit', font: 'inherit', padding: 0, cursor: p.labels.length === 0 ? 'default' : 'pointer', textAlign: 'left' } },
            React.createElement('span', { style: { flex: 1 } }, label(p.part), React.createElement('span', { style: { color: 'var(--dsw-alias-label-tertiary)', marginLeft: 6, fontSize: 12 } }, `×${fmt(p.count)}`)),
            React.createElement('span', { style: { fontVariantNumeric: 'tabular-nums' } }, t('context.tokens', { tokens: fmt(p.tokens), percent: share(p.tokens).toFixed(1) }))),
          bar(p.tokens),
          open === p.part ? React.createElement('div', { style: { padding: '4px 0 0 12px', display: 'flex', flexDirection: 'column', gap: 2, fontSize: 12, color: 'var(--dsw-alias-label-secondary)' } },
            ...p.labels.map((l) => React.createElement('div', { key: l.label, style: { display: 'flex', gap: 8 } },
              React.createElement('code', { style: { flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, l.label),
              React.createElement('span', { style: { fontVariantNumeric: 'tabular-nums' } }, `${fmt(l.tokens)} · ×${fmt(l.count)}`)))) : null)),
        data === null ? null : React.createElement('div', { style: { fontSize: 12, lineHeight: '18px', color: 'var(--dsw-alias-label-tertiary)' } },
          data.compactions > 0 ? `${t('context.compacted', { count: data.compactions })} ` : '', t('context.estimate')));
    }
    function ContextTitle({ t }) { return t('context.title'); }

    /** Task board: dsh's own chats as kanban cards, with the live state that dsh's sidebar shows (after Kanzo,
     * github.com/emanuele-em/kanzo; no code of it is used). The columns come from dsh's own stores at each render: a chat
     * that waits for an approval, an answer or a plan review is in Review (orange), a running chat (or one whose subagent
     * runs) is in Doing, every other chat is in Done (green while dsh shows its done dot). New task opens dsh's own new
     * chat screen in the project (attachments, commands and the model menu as usual); when its first message goes, the
     * board comes back. Until then that new chat is the first card of Doing ("New task"). dsh names the chat and the Host
     * writes its tags from that message. × on a Done card and Clear all take finished chats off the board (the Host keeps
     * the list; the chats stay in dsh; a chat that runs again comes back). The store reads the Host's record of the board's
     * chats every 2 s while the page shows, opens one new task at a time, sends one hide at a time and one answer at a time
     * (every entry point: buttons, Enter, ⌘/Ctrl+Enter). */
    const BOARD_ROUTE = '/api/composer-plus.board';
    const BOARD_CHATS_ROUTE = '/api/composer-plus.board-chats';
    const BOARD_PANEL_ID = 'composer-plus-board';
    const BOARD_POLL_MS = 2000;
    const BOARD_PROGRESS_ROUTE = '/api/composer-plus.board-progress';
    const BOARD_HOVER_MS = 400; // a pointer that only passes over a card opens no box
    const BOARD_DONE_SHOWN = 50;
    /** Recently finished (the read cards under Done) shows this many until Show N older. */
    const BOARD_RECENT_SHOWN = 10;
    /** How long Undo shows after × or Clear all. */
    const BOARD_UNDO_MS = 8000;
    /** The Removed panel shows this many cards until Show N older. */
    const BOARD_REMOVED_SHOWN = 100;
    const BOARD_KEYS = { project: 'dsh-composer-plus.board.project', recent: 'dsh-composer-plus.board.recent', recentDone: 'dsh-composer-plus.board.recentDone', profile: 'dsh-composer-plus.board.profile' };
    const BOARD_STATUSES = ['doing', 'review', 'done'];
    const BOARD_ASKS = ['approval', 'question', 'plan-review'];
    const boardSaved = (key, fallback) => { try { const raw = localStorage.getItem(key); return raw === null ? fallback : JSON.parse(raw); } catch { return fallback; } };
    const boardSave = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode: the choice lasts this page */ } };
    /** "now", "5m ago", "3h ago", "2d ago" (dsh's UI language), then a date. `at`: epoch ms or an ISO time. */
    function boardWhen(at, locale, now = Date.now()) {
      const ms = typeof at === 'number' ? at : Date.parse(at);
      const s = Math.max(0, (now - ms) / 1000);
      let f;
      try { f = new Intl.RelativeTimeFormat(locale || undefined, { style: 'narrow', numeric: 'auto' }); } catch { f = new Intl.RelativeTimeFormat('en', { style: 'narrow', numeric: 'auto' }); }
      if (!Number.isFinite(s)) return '';
      if (s < 60) return f.format(0, 'second');
      if (s < 3600) return f.format(-Math.floor(s / 60), 'minute');
      if (s < 86400) return f.format(-Math.floor(s / 3600), 'hour');
      if (s < 7 * 86400) return f.format(-Math.floor(s / 86400), 'day');
      try { return new Date(ms).toLocaleDateString(locale || undefined); } catch { return new Date(ms).toISOString().slice(0, 10); }
    }
    const BOARD_BRANCH = /^(.+?)\/\.worktrees\/[^/]+$/;
    /** The request that a chat waits for (orange in dsh's sidebar): an answerable approval, question or plan review, not
     * a read-only copy of an answered question. */
    const boardAsk = (status) => {
      const ask = status?.pendingInteraction;
      return ask != null && BOARD_ASKS.includes(ask.kind) && ask.answerable !== false && ask.review === undefined ? ask : undefined;
    };
    function boardOwners(items) {
      const byFolder = new Map();
      for (const w of items) {
        const path = folderOf(String(w.path ?? ''));
        if (path) byFolder.set(path, byFolder.has(path) ? null : w);
      }
      const ownerOf = new Map(); const chatProject = new Map();
      for (const w of items) {
        const repo = BOARD_BRANCH.exec(folderOf(String(w.path ?? '')))?.[1];
        const owner = byFolder.get(repo) ?? w;
        ownerOf.set(w.workspaceId, owner);
        for (const id of w.sessionIds ?? []) {
          chatProject.set(id, chatProject.has(id) && chatProject.get(id) !== owner.workspaceId ? null : owner.workspaceId);
        }
      }
      return { byFolder, ownerOf, chatProject };
    }
    /** The board from dsh's own stores. `workspaces`: `{items: [{workspaceId, title, path, sessionIds}], archivedSessionIds}`;
     * `list`: dsh's chat list (`byId`, `projectionsBySession`); `statuses`: dsh's session status (a Map); `meta`: the Host's
     * record of the board's chats (`{prompt, tags, at}` by id); `task`: the new chat that New task opened; `hidden`: the
     * finished chats that the user took off the board (a Set). A Branch per chat workspace (`<repo>/.worktrees/<name>`)
     * counts as its repository's project. Archived and subagent chats never show, and a blank chat (no message yet) shows
     * only when it is `task` (the first card of Doing), as in dsh's sidebar. Each column is newest first. A hidden chat is
     * left out of Done only (it is in `removed`, newest first): when it runs or waits again, it shows. Done has only the
     * finished cards that you did not read yet (green: dsh's unread dot, or `fresh`, the board's own set of chats that
     * finished behind a panel while they were dsh's open chat), BOARD_DONE_SHOWN unless `doneAll`; a read card leaves it
     * for `recent` (Recently finished: BOARD_RECENT_SHOWN unless `recentAll`, `recentCount` all of them). `clearIds` is
     * every read finished id (also the older ones), for Clear all: an unread card stays, `unreadDone` counts them.
     * `waiting`: the project's chats that wait for you (the orange dot of the project list). A project is `recent` when a
     * chat of it is waiting, running, finished and not opened yet, or updated in the last 2 hours (the rule of the Recent
     * projects filter). */
    function boardColumns({ workspaces, list, statuses, meta = {}, task, hidden, fresh, project = 'all', profileFilter = 'all', doneAll = false, recentAll = false, now = Date.now() }) {
      const items = workspaces?.items ?? [];
      const archived = new Set(workspaces?.archivedSessionIds ?? []);
      const { ownerOf, chatProject } = boardOwners(items);
      if (project !== 'all') project = ownerOf.get(project)?.workspaceId ?? project;
      const projects = items.filter((w) => ownerOf.get(w.workspaceId) === w).map((w) => {
        const path = String(w.path ?? '');
        return { id: w.workspaceId, name: (typeof w.title === 'string' && w.title.trim()) || path.split(/[\\/]/).filter(Boolean).at(-1) || path, path, active: 0, waiting: 0, recent: false };
      });
      const byProject = new Map(projects.map((p) => [p.id, p]));
      const columns = Object.fromEntries(BOARD_STATUSES.map((s) => [s, []]));
      const counts = { running: 0, waiting: 0 }; const totals = { running: 0, waiting: 0 };
      const removed = [];
      let draft;
      for (const [id, summary] of Object.entries(list?.byId ?? {})) {
        if (summary == null || summary.origin === 'subagent' || archived.has(id)) continue;
        if (summary.blank) {
          // The new chat that New task opened, before its first message: the first card of Doing (a click opens it). Other
          // blank chats never show.
          const pid = chatProject.get(id);
          const pm = meta[id];
          if (id === task && (project === 'all' || pid === project) && (profileFilter === 'all' || pm?.profileId === profileFilter)) {
            draft = { id, title: '', prompt: '', tags: [], profileId: pm?.profileId ?? null, project: pid === undefined ? undefined : byProject.get(pid)?.name, updatedAt: summary.updatedAt ?? 0, state: 'draft' };
          }
          continue;
        }
        const m = meta[id];
        if (profileFilter !== 'all' && m?.profileId !== profileFilter) continue;
        const status = statuses?.get?.(id);
        const ask = boardAsk(status);
        const children = list.projectionsBySession?.[id]?.values?.subagentCatalog ?? [];
        const running = (status?.running ?? summary.running) === true
          || children.some((child) => (statuses?.get?.(child.id)?.running ?? list.byId[child.id]?.running) === true);
        const projectId = chatProject.get(id);
        const p = projectId === undefined ? undefined : byProject.get(projectId);
        const unread = status?.completionUnread === true || fresh?.has?.(id) === true;
        if (p !== undefined && (ask !== undefined || running)) p.active += 1;
        if (p !== undefined && ask !== undefined) p.waiting += 1;
        if (p !== undefined && (ask !== undefined || running || unread || (summary.updatedAt ?? 0) >= now - RECENT_MS)) p.recent = true;
        if (ask !== undefined) totals.waiting += 1; else if (running) totals.running += 1;
        if (project !== 'all' && projectId !== project) continue;
        if (ask !== undefined) counts.waiting += 1; else if (running) counts.running += 1;
        const card = { id, title: (summary.title === undefined && m?.prompt ? m.prompt.split('\n')[0] : undefined) ?? summary.displayTitle ?? id, prompt: m?.prompt ?? '',
          tags: m?.tags ?? [], profileId: m?.profileId ?? null, project: p?.name, updatedAt: summary.updatedAt ?? m?.at ?? 0,
          state: ask !== undefined ? 'waiting' : running ? 'running' : unread ? 'unread' : 'read', ...(ask === undefined ? {} : { ask }) };
        if (ask === undefined && !running && hidden?.has?.(id) === true) { removed.push(card); continue; }
        columns[ask !== undefined ? 'review' : running ? 'doing' : 'done'].push(card);
      }
      for (const s of BOARD_STATUSES) columns[s].sort((a, b) => b.updatedAt - a.updatedAt);
      removed.sort((a, b) => b.updatedAt - a.updatedAt);
      if (draft !== undefined) columns.doing.unshift(draft);
      const read = columns.done.filter((c) => c.state === 'read');
      columns.done = columns.done.filter((c) => c.state !== 'read');
      const clearIds = read.map((c) => c.id);
      const unreadDone = columns.done.length;
      const hiddenDone = doneAll ? 0 : Math.max(0, columns.done.length - BOARD_DONE_SHOWN);
      if (hiddenDone > 0) columns.done = columns.done.slice(0, BOARD_DONE_SHOWN);
      const recent = recentAll ? read : read.slice(0, BOARD_RECENT_SHOWN);
      return { projects: projects.sort((a, b) => a.name.localeCompare(b.name)), project, totals, counts, hiddenDone, clearIds, unreadDone, removed,
        recent, recentCount: read.length, columns: BOARD_STATUSES.map((status) => ({ status, cards: columns[status] })) };
    }
    /** The answer of a question batch, as dsh's own question card builds it: options, or the user's own text. */
    const boardQuestionAnswer = (questions, drafts) => ({ answers: questions.map((q) => {
      const d = drafts[q.id] ?? { selected: [], custom: '' };
      const custom = String(d.custom ?? '').trim();
      return { id: q.id, selected: custom === '' || q.multiSelect === true ? d.selected : [], ...(custom === '' ? {} : { custom }) };
    }) });
    /** A plan review: the plan, its question id, and the approve and keep-planning labels (dsh's plan-mode question). */
    const boardPlanOf = (ask) => {
      const q = ask?.questions?.[0];
      const approve = q?.intent?.approve;
      if (q === undefined || typeof approve !== 'string') return undefined;
      return { id: q.id, plan: q.detail ?? '', approve, decline: (q.options ?? []).find((o) => o.label !== approve)?.label };
    };

    function createBoard(closeDetail, call = async (body, query = '') => {
      const response = await fetch(`${BOARD_CHATS_ROUTE}${query}`, body === undefined ? undefined : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      const data = await response.json().catch(() => ({}));
      if (response.status === 404 && data?.error === undefined) throw Object.assign(new Error('restart'), { restart: true });
      if (!response.ok) throw Object.assign(new Error(data?.error ?? `HTTP ${response.status}`), { status: response.status });
      return data;
    }) {
      // `hidden`: the Host's list of chats taken off the board (a Set; null from an older Host half, which has no ×, no
      // Clear all and no Removed); `hiding` / `unhiding`: the ids of the change that runs now (they move at once; one change
      // of the list at a time). `clearing`: the open Clear all question (`{ids, unread, project}`, the cards at the click);
      // `undo`: the ids of the last removal while its Undo shows (BOARD_UNDO_MS); `removedOpen`: the Removed panel.
      // `recentOpen`: Recently finished is open (kept on this device); `fresh`: the chats that finished behind a panel while
      // they were dsh's open chat (see watchFresh), unread for the board.
      let state = { project: boardSaved(BOARD_KEYS.project, 'all'), profileFilter: boardSaved(BOARD_KEYS.profile, 'all'), doneAll: false, meta: null, rev: null, hidden: null, hiding: null, unhiding: null,
        clearing: null, undo: null, removedOpen: false, removedAll: false, projectsOpen: false, query: '', recent: boardSaved(BOARD_KEYS.recent, false) === true,
        recentOpen: boardSaved(BOARD_KEYS.recentDone, false) === true, recentAll: false, fresh: new Set(),
        error: null, off: false, restart: false, task: null, answering: null, busy: null, assigning: null, toast: null };
      const listeners = new Set();
      const set = (patch) => { state = { ...state, ...patch }; for (const fn of [...listeners]) fn(); };
      let seq = 0; let opening = false; let timer; let toastTimer; let undoTimer; let started = 0;
      const toast = (text) => { clearTimeout(toastTimer); set({ toast: text }); toastTimer = setTimeout(() => set({ toast: null }), 4000); };
      const changing = () => state.hiding !== null || state.unhiding !== null;
      /** Hide or put back `ids` (`kind` 'hide' or 'unhide'): the Host merges them into its newest list and answers it; the
       * cards move at once; a read that started before the answer is dropped; a failure moves them back and shows why. */
      const idsOf = (ids) => [...new Set(Array.isArray(ids) ? ids : [])].filter((id) => typeof id === 'string' && id !== '');
      const change = async (kind, ids) => {
        const list = idsOf(ids);
        if (changing() || state.hidden === null || list.length === 0) return false;
        const field = kind === 'hide' ? 'hiding' : 'unhiding';
        seq += 1;
        set({ [field]: new Set(list) });
        try {
          const data = await call({ [kind]: list });
          seq += 1;
          const guess = kind === 'hide' ? [...state.hidden, ...list] : [...state.hidden].filter((id) => !list.includes(id));
          set({ [field]: null, hidden: new Set(Array.isArray(data.hidden) ? data.hidden : guess), rev: null });
          return true;
        } catch (error) {
          const f = failed(error);
          set({ [field]: null, ...(f.error !== undefined ? {} : f) });
          if (f.error !== undefined) toast(f.error);
          return false;
        }
      };
      const dropUndo = () => { clearTimeout(undoTimer); if (state.undo !== null) set({ undo: null }); };
      const failed = (error) => (error?.restart ? { restart: true } : error?.status === 409 && /is off/.test(error.message) ? { off: true } : { error: String(error?.message ?? error) });
      const store = {
        getSnapshot: () => state,
        subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
        columns: boardColumns,
        toast,
        /** Read the record; only a newer rev sends it again. */
        async load(force = false) {
          const mine = ++seq;
          try {
            const data = await call(undefined, force || state.rev === null ? '' : `?rev=${state.rev}`);
            if (mine !== seq) return;
            if (data.same) { if (state.error !== null || state.off) set({ error: null, off: false }); return; }
            set({ meta: data.chats ?? {}, rev: data.rev, hidden: Array.isArray(data.hidden) ? new Set(data.hidden) : null, error: null, off: false, restart: false });
          } catch (error) { if (mine === seq) set(failed(error)); }
        },
        /** × on a Done card, Clear all: take `ids` off the board (the chats stay in dsh). One change of the list at a time
         * (a second one while one runs does nothing, also Undo and Put back). After it, Undo shows for BOARD_UNDO_MS. */
        async hide(ids) {
          const list = idsOf(ids); const project = state.project;
          if (!(await change('hide', list))) return false;
          if (state.project !== project) return true;
          clearTimeout(undoTimer);
          set({ undo: list });
          undoTimer = setTimeout(() => set({ undo: null }), BOARD_UNDO_MS);
          return true;
        },
        /** Undo: put back the cards of the last removal. */
        async undo() {
          const ids = state.undo;
          if (ids === null || changing()) return false;
          dropUndo();
          return change('unhide', ids);
        },
        /** Put back on the Removed panel: the card shows in Done again. */
        async unhide(ids) { const ok = await change('unhide', ids); if (ok) dropUndo(); return ok; },
        /** Clear all asks first: `ids` are the read Done cards at the click (an unread card stays), `unread` the cards that
         * stay, `project` the name of the shown project (undefined: All projects). Clear all in the dialog removes them. */
        askClear(ids, unread = 0, project) {
          if (changing() || state.hidden === null || !Array.isArray(ids) || ids.length === 0) return false;
          set({ clearing: { ids: [...ids], unread, project }, answering: null, removedOpen: false });
          return true;
        },
        async confirmClear() {
          const c = state.clearing;
          if (c === null || changing()) return false;
          set({ clearing: null });
          return store.hide(c.ids);
        },
        cancelClear() { if (state.clearing !== null) set({ clearing: null }); },
        /** The Removed panel: the cards taken off the board (this project), each with Put back. */
        openRemoved() { set({ removedOpen: true, removedAll: false, answering: null }); },
        showAllRemoved() { set({ removedAll: true }); },
        start() {
          started += 1;
          if (started > 1) return;
          store.load(true);
          const tick = () => { timer = setTimeout(async () => { if (typeof document === 'undefined' || document.visibilityState !== 'hidden') await store.load(); if (started > 0) tick(); }, BOARD_POLL_MS); };
          tick();
        },
        stop() { started = Math.max(0, started - 1); if (started === 0) { clearTimeout(timer); clearTimeout(toastTimer); clearTimeout(undoTimer); seq += 1; set({ toast: null, undo: null, clearing: null, removedOpen: false, projectsOpen: false, query: '', assigning: null }); } },
        closeProjectPanels() { set({ answering: null, clearing: null, removedOpen: false, undo: null }); },
        /** A project pick also closes the project dropdown. */
        setProject(project) {
          if (typeof project !== 'string' || !project) return;
          boardSave(BOARD_KEYS.project, project);
          if (project !== state.project) closeDetail();
          set({ project, doneAll: false, recentAll: false, projectsOpen: false, query: '', answering: null, clearing: null, removedOpen: false, undo: null });
        },
        /** Profile filter: only cards of this profile (a profile id) or all cards; kept on this device. */
        setProfileFilter(profileFilter) {
          if (typeof profileFilter !== 'string' || !profileFilter) return;
          boardSave(BOARD_KEYS.profile, profileFilter);
          if (profileFilter !== state.profileFilter) set({ profileFilter });
        },
        /** Assign a profile to a board chat (or clear it with null): one change at a time; the Host also binds the
         * profile to the chat (or removes the binding), so its next turn runs with that profile's policy. */
        async assignProfile(sessionId, profileId) {
          if (state.assigning !== null || typeof sessionId !== 'string' || sessionId === '' || !(profileId === null || (typeof profileId === 'string' && profileId !== ''))) return false;
          set({ assigning: sessionId });
          try {
            const data = await call({ sessionId, profileId });
            if (data?.profileId !== undefined) {
              const meta = { ...(state.meta ?? {}) };
              const next = { ...(meta[sessionId] ?? { prompt: '', tags: [], at: Date.now() }) };
              if (data.profileId === null) delete next.profileId; else next.profileId = data.profileId;
              meta[sessionId] = next;
              set({ meta, assigning: null, rev: null });
            } else set({ assigning: null, rev: null });
            await store.load(true);
            return true;
          } catch (error) {
            const f = failed(error);
            set({ assigning: null, ...(f.error !== undefined ? {} : f) });
            if (f.error !== undefined) toast(f.error);
            return false;
          }
        },
        /** Recently finished under Done: open or close it (kept on this device); it opens with the newest ones. */
        toggleRecentDone() { boardSave(BOARD_KEYS.recentDone, !state.recentOpen); set({ recentOpen: !state.recentOpen, recentAll: false }); },
        showAllRecent() { set({ recentAll: true }); },
        /** The board's own unread chats (`fresh`): add `add`, drop `drop`. A call that changes nothing sets nothing. */
        setFresh(add = [], drop = []) {
          const next = new Set(state.fresh);
          for (const id of add) next.add(id);
          for (const id of drop) next.delete(id);
          if (next.size !== state.fresh.size || [...next].some((id) => !state.fresh.has(id))) set({ fresh: next });
        },
        /** The project dropdown at the top of the board: open or close it (no `open`: the other way). Closing it empties
         * its search box. */
        toggleProjects(open = !state.projectsOpen) { if (open !== state.projectsOpen) set({ projectsOpen: open === true, ...(open ? {} : { query: '' }) }); },
        /** Enter in Search projects: pick the first project that the list shows. An empty box or no match: nothing. */
        pickFirst(projects) {
          const first = state.query.trim() === '' ? undefined : store.shownProjects(projects)[0];
          if (first === undefined) return false;
          store.setProject(first.id);
          return true;
        },
        /** The project list: a search (this page only) and "Active in the last 2 hours" (kept on this device). */
        setQuery(query) { set({ query: String(query ?? '') }); },
        toggleRecent() { boardSave(BOARD_KEYS.recent, !state.recent); set({ recent: !state.recent }); },
        /** The projects that the list shows: each word of the query in the name (case and accents ignored), and only
         * recent ones while the filter is on. The board keeps showing the chosen project. */
        shownProjects: (projects) => projects.filter((p) => (!state.recent || p.recent) && matchesQuery(state.query, p.name)),
        showAllDone() { set({ doneAll: true }); },
        /** New task: dsh's own new chat screen in `project` (undefined: dsh picks, as its New session). `open(project)`
         * opens it and gives its chat id (or rejects). The Host records the chat, so its first message names the card;
         * `state.task` waits for that message (see `sent`). One at a time: a second click while one opens does nothing.
         * A failure shows its reason and leaves the board as it was. */
        async newTask(project, open) {
          if (opening || typeof open !== 'function') return false;
          opening = true;
          set({ answering: null });
          try {
            const sessionId = await open(project);
            if (typeof sessionId !== 'string') throw new Error('the new chat did not open');
            set({ task: sessionId });
            await call({ sessionId });
            store.load(true);
            return true;
          } catch (error) {
            const f = failed(error);
            set({ task: null, ...(f.error !== undefined ? {} : f) });
            if (f.error !== undefined) toast(f.error);
            return false;
          } finally { opening = false; }
        },
        /** The chat `sessionId` is not blank any more (its first message went): when it is the new task, the task ends and
         * true says "go back to the board". Any other chat, or a second call: false. */
        sent(sessionId) {
          if (state.task === null || sessionId !== state.task) return false;
          set({ task: null });
          store.load(true);
          return true;
        },
        /** Esc or ✕: close the panel (the answer panel or Removed). */
        close() { set({ answering: null, removedOpen: false }); },
        /** The quick-answer panel of a waiting chat. */
        openAnswer(sessionId) { set({ answering: sessionId, removedOpen: false }); },
        /** Answer a waiting request (dsh's own object): one answer at a time; a request that was answered elsewhere
         * (settled or replaced) is not answered again. `payload`: an approval outcome or a question answer batch. */
        async answer(ask, payload, current) {
          if (state.busy !== null || ask == null || ask.answerable === false || (current !== undefined && current?.key !== ask.key)) {
            if (state.busy === null && ask != null) { set({ answering: null }); toast('answered'); }
            return false;
          }
          set({ busy: ask.key });
          try {
            // As dsh's own card: a question that continued without its answer is answered over the Remote, then closed.
            const channel = ask.snapshot?.().channel;
            await ask.answer(payload);
            if (channel === 'rpc') await ask.dismiss?.().catch(() => {});
            set({ busy: null, answering: null });
            return true;
          } catch (error) { set({ busy: null }); toast(String(error?.message ?? error)); return false; }
        },
        /** The feature goes off: close the panels and the question, and forget the new task (its chat stays in dsh). */
        reset() { clearTimeout(undoTimer); set({ answering: null, task: null, clearing: null, removedOpen: false, undo: null, projectsOpen: false, query: '', assigning: null, fresh: new Set() }); },
      };
      return store;
    }

    /** "4m", "1h 5m": the time since `since` (epoch ms); '' without it. */
    const boardElapsed = (since, now = Date.now()) => {
      if (!Number.isFinite(since)) return '';
      const m = Math.max(0, Math.floor((now - since) / 60000));
      return m < 1 ? '<1m' : m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${m % 60}m`;
    };
    /** The lines of a progress box from the Host's answer: the AI summary first (AI mode), then the time, the step of the
     * todo list, the newest tool call and the agent's newest line. */
    function boardProgressLines(p, t, now = Date.now()) {
      if (p == null) return [];
      const lines = [];
      if (typeof p.summary === 'string' && p.summary !== '') lines.push({ kind: 'summary', text: p.summary });
      else if (p.pending === true) lines.push({ kind: 'summary', text: t('board.progress.summarizing'), muted: true });
      const time = boardElapsed(p.since, now);
      if (time !== '') lines.push({ kind: 'time', text: t('board.progress.for', { time }) });
      if (p.todos?.total > 0) lines.push({ kind: 'todos', text: p.todos.current ? t('board.progress.step', { n: String(Math.min(p.todos.done + 1, p.todos.total)), total: String(p.todos.total), step: p.todos.current }) : t('board.progress.done', { done: String(p.todos.done), total: String(p.todos.total) }) });
      if (p.tool?.name) lines.push({ kind: 'tool', text: t(p.tool.running ? 'board.progress.now' : 'board.progress.last', { step: p.tool.detail ? `${p.tool.name} · ${p.tool.detail}` : p.tool.name }) });
      if (typeof p.said === 'string' && p.said !== '' && p.said !== p.summary) lines.push({ kind: 'said', text: p.said, muted: true });
      return lines;
    }
    /** Read the progress of `sessionId` now and every `every` ms until the returned stop runs: `onData({data})` after each
     * read, `onData({error})` after a failed one (the last data stays). A read that ends after stop is dropped. */
    function pollBoardProgress(sessionId, call, onData, every = BOARD_POLL_MS) {
      let stopped = false; let timer;
      const read = async () => {
        try { const data = await call(sessionId); if (!stopped) onData({ data }); }
        catch (error) { if (!stopped) onData({ error: String(error?.message ?? error) }); }
        if (!stopped) timer = setTimeout(read, every);
      };
      read();
      return () => { stopped = true; clearTimeout(timer); };
    }
    const readBoardProgress = async (id) => {
      const response = await fetch(`${BOARD_PROGRESS_ROUTE}?sessionId=${encodeURIComponent(id)}`);
      const data = await response.json().catch(() => ({}));
      // dsh still runs the older Host half that it started with (an update needs a dsh restart): no route, dsh's own 404.
      if (response.status === 404 && data?.error === undefined) throw new Error('restart');
      if (!response.ok) throw new Error(data?.error ?? `HTTP ${response.status}`);
      return data;
    };
    /** Settings → Task board → Progress on hover: "fast" (the chat's log, no model call) or "ai" (a short summary by the
     * chat's model). The Host keeps it. One change at a time; a failed change keeps the saved mode and shows the reason. */
    function createBoardProgressMode(route = BOARD_PROGRESS_ROUTE) {
      let state = { mode: 'fast' };
      const listeners = new Set();
      const set = (patch) => { state = { ...state, ...patch }; for (const fn of [...listeners]) fn(); };
      let seq = 0; // a change makes every older load stale
      return {
        getSnapshot: () => state,
        subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
        async load() {
          if (state.busy) return;
          const mine = ++seq;
          try { const r = await fetch(route); const data = await r.json(); if (r.ok && mine === seq && !state.busy && (data.mode === 'fast' || data.mode === 'ai')) set({ mode: data.mode, error: undefined }); } catch { /* the saved mode shows after the next load */ }
        },
        async setMode(mode) {
          if (state.busy || mode === state.mode || (mode !== 'fast' && mode !== 'ai')) return;
          const before = state.mode;
          seq += 1;
          set({ mode, busy: true, error: undefined });
          try {
            const r = await fetch(route, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mode }) });
            const data = await r.json().catch(() => ({}));
            if (r.status === 404 && data?.error === undefined) throw new Error('restart');
            if (!r.ok) throw new Error(data?.error ?? `HTTP ${r.status}`);
            set({ mode: data.mode, busy: false });
          } catch (error) { set({ mode: before, busy: false, error: String(error?.message ?? error) }); }
        },
      };
    }
    function BoardProgressSetting({ store, t }) {
      const state = React.useSyncExternalStore(store.subscribe, store.getSnapshot);
      const [open, setOpen] = React.useState(false);
      React.useEffect(() => { store.load(); }, []);
      const items = [{ id: 'fast', label: t('board.progress.fast') }, { id: 'ai', label: t('board.progress.ai') }];
      return React.createElement('div', { 'data-composer-plus-board-progress': '', style: { display: 'flex', alignItems: 'center', gap: 8, marginTop: 8, flexWrap: 'wrap' } },
        React.createElement('span', { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary)' } }, t('board.progress.setting')),
        React.createElement(primitives.Menu, { open, onClose: () => setOpen(false), items, selectedId: state.mode, portal: true, dense: true,
          onSelect: (id) => { setOpen(false); store.setMode(id); },
          anchor: React.createElement('button', { type: 'button', disabled: state.busy === true, 'aria-label': `${t('feature.taskBoard')}: ${t('board.progress.setting')}`, 'aria-haspopup': 'menu', 'aria-expanded': open,
            onClick: () => setOpen(!open),
            style: { display: 'inline-flex', alignItems: 'center', gap: 6, height: 26, padding: '0 8px', borderRadius: 'var(--dsw-radius-md, 8px)',
              background: 'var(--dsw-alias-bg-module-platform, transparent)', color: 'var(--dsw-alias-label-primary, inherit)', border: 0, fontFamily: 'inherit', fontSize: 12, cursor: 'pointer' } },
          React.createElement('span', null, items.find((i) => i.id === state.mode)?.label),
          primitives.IconChevronDownOutlineRegular === undefined ? null : React.createElement(primitives.IconChevronDownOutlineRegular, { size: 12, 'aria-hidden': true })) }),
        state.error !== undefined ? React.createElement('span', { role: 'alert', style: { fontSize: 12, color: 'var(--dsw-alias-state-warn-label, #b25000)' } }, t(state.error === 'restart' ? 'board.progress.restart' : 'board.down', { error: state.error })) : null);
    }
    /** The box of a running card: its progress, read while it shows. */
    function BoardProgressBox({ sessionId, place, t }) {
      const [state, setState] = React.useState(null);
      React.useEffect(() => pollBoardProgress(sessionId, readBoardProgress, (next) => setState((s) => ({ ...s, ...next }))), [sessionId]);
      const lines = boardProgressLines(state?.data, t);
      const h = React.createElement;
      return h('div', { className: 'cpb-progress', role: 'tooltip', id: `cpb-progress-${sessionId}`, style: place, 'data-cpb-progress': sessionId, 'data-cpb-progress-mode': state?.data?.mode ?? '' },
        lines.length === 0 ? h('div', { className: 'cpb-pmuted' }, state?.error ? t(state.error === 'restart' ? 'board.progress.restart' : 'board.progress.failed', { error: state.error }) : state === null ? t('board.loading') : t('board.progress.none'))
          : lines.map((line) => h('div', { key: line.kind, 'data-cpb-pline': line.kind, className: line.kind === 'summary' && !line.muted ? 'cpb-psum' : line.muted ? 'cpb-pmuted' : undefined }, line.text)));
    }

    /** The column icons (14 px circles): Doing and Review a ring with a part filled, Done a disc with a check. */
    const BOARD_STATUS_COLOR = { doing: '#3b82f6', review: '#e8a317', done: '#2f9e44' };
    function BoardStatusIcon({ status, size = 14 }) {
      const c = BOARD_STATUS_COLOR[status] ?? BOARD_STATUS_COLOR.doing;
      const ring = (extra = {}) => React.createElement('circle', { cx: 7, cy: 7, r: 5.5, fill: 'none', stroke: c, strokeWidth: 1.5, ...extra });
      const wedge = (part) => { const a = part * 2 * Math.PI; return React.createElement('path', { d: `M7 7 L7 3 A4 4 0 ${part > 0.5 ? 1 : 0} 1 ${7 + 4 * Math.sin(a)} ${7 - 4 * Math.cos(a)} Z`, fill: c }); };
      return React.createElement('svg', { width: size, height: size, viewBox: '0 0 14 14', 'aria-hidden': true, 'data-cpb-status-icon': status },
        status === 'done' ? [React.createElement('circle', { key: 'd', cx: 7, cy: 7, r: 6.5, fill: c }), React.createElement('path', { key: 'c', d: 'M4.2 7.2 6.2 9.1 9.8 5.2', fill: 'none', stroke: 'var(--dsw-alias-bg-base, #fff)', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' })]
          : [ring({ key: 'r' }), status === 'doing' ? React.createElement(React.Fragment, { key: 'w' }, wedge(1 / 3)) : status === 'review' ? React.createElement(React.Fragment, { key: 'w' }, wedge(2 / 3)) : null]);
    }
    const BoardIcon = ({ size = 16 }) => React.createElement('svg', { width: size, height: size, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.3, 'aria-hidden': true },
      React.createElement('rect', { x: 1.75, y: 2.25, width: 12.5, height: 11.5, rx: 2 }), React.createElement('path', { d: 'M5.75 2.5v11M10.25 2.5v11M3.5 5h.5M7.75 5h.5M7.75 7.5h.5M12 5h.5', strokeLinecap: 'round' }));
    // The board's only colors are the states (orange, blue, green): a project has no color of its own.
    const BoardFolder = () => React.createElement('svg', { width: 16, height: 16, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true },
      React.createElement('path', { d: 'M1.75 4.25c0-.83.67-1.5 1.5-1.5h3l1.5 1.75h5c.83 0 1.5.67 1.5 1.5v6.25c0 .83-.67 1.5-1.5 1.5H3.25c-.83 0-1.5-.67-1.5-1.5V4.25Z', stroke: 'currentColor', strokeWidth: 1.2, strokeLinejoin: 'round' }));

    const BoardX = () => React.createElement('svg', { width: 12, height: 12, viewBox: '0 0 12 12', fill: 'none', 'aria-hidden': true },
      React.createElement('path', { d: 'M3 3l6 6M9 3 3 9', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' }));
    const BoardCheck = () => React.createElement('svg', { width: 12, height: 12, viewBox: '0 0 12 12', fill: 'none', 'aria-hidden': true, 'data-cpb-check': '' },
      React.createElement('path', { d: 'M2.5 6.2 4.9 8.5 9.5 3.5', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' }));

    const BOARD_CSS = `
.cpb-page{position:relative;display:flex;width:100%;height:100%;min-width:0;min-height:0;overflow:hidden;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-base);font-size:14px;line-height:1.5}
[data-platform=darwin] .cpb-page{padding-top:var(--dsh-frame-top-clearance,0px);box-sizing:border-box}
/* The projects: a dropdown under the project name at the top of the board. Only the project list scrolls: the search box, the filter and All projects stay. */
.cpb-pwrap{position:relative;flex:0 1 auto;min-width:0;margin-left:-10px}
.cpb-proj{display:flex;align-items:center;gap:8px;max-width:100%;height:36px;padding:0 10px;box-sizing:border-box;border:0;border-radius:10px;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer;min-width:0}
.cpb-proj:hover{background:var(--dsw-alias-interactive-bg-hover)}
.cpb-proj[aria-expanded=true]{background:var(--dsw-alias-interactive-bg-active)}
.cpb-proj svg,.cpb-proj [data-cpb-waiting]{flex:none;display:inline-flex}
.cpb-proj>span:first-of-type{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cpb-drop{position:absolute;top:calc(100% + 6px);left:0;z-index:20;width:min(300px,calc(100vw - 24px));max-height:min(480px,calc(100vh - 140px));display:flex;flex-direction:column;gap:2px;padding:8px;box-sizing:border-box;border:.5px solid var(--dsw-alias-border-l2);border-radius:14px;background:var(--dsw-alias-bg-base);box-shadow:0 10px 30px rgba(0,0,0,.14);font-size:14px;font-weight:400;line-height:1.5}
[data-ds-dark-theme] .cpb-drop{background:var(--dsw-alias-bg-layer-2,var(--dsw-alias-bg-base))}
.cpb-projects{flex:1 1 auto;min-height:36px;display:flex;flex-direction:column;gap:2px;overflow-y:auto}
.cpb-label{flex:none;padding:10px 10px 4px;font-size:12px;color:var(--dsw-alias-label-tertiary)}
.cpb-search{flex:none;width:100%;height:36px;margin:2px 0 6px;padding:0 12px;box-sizing:border-box;border:.5px solid var(--dsw-alias-border-l2);border-radius:10px;background:none;color:inherit;font:inherit;font-size:14px;min-width:0}
.cpb-search:focus{outline:2px solid var(--dsw-alias-interactive-border-focus,#3b82f6);outline-offset:-1px}
.cpb-filter{flex:none;display:inline-flex;align-items:center;gap:6px;align-self:flex-start;max-width:100%;margin-bottom:6px;padding:5px 10px;box-sizing:border-box;border:.5px solid var(--dsw-alias-border-l2);border-radius:12px;background:none;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;line-height:16px;text-align:left;cursor:pointer;min-width:0}
.cpb-filter:hover{background:var(--dsw-alias-interactive-bg-hover)}
.cpb-filter[aria-pressed=true]{background:var(--dsw-alias-interactive-bg-active);border-color:transparent;color:var(--dsw-alias-label-primary)}
.cpb-filter svg{flex:none}
.cpb-filter span{flex:1;min-width:0;overflow-wrap:anywhere}
.cpb-nav{flex:none;display:flex;align-items:center;gap:8px;width:100%;padding:7px 10px;border:0;border-radius:10px;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer;min-width:0}
.cpb-nav:hover{background:var(--dsw-alias-interactive-bg-hover)}
.cpb-nav[aria-current=page]{background:var(--dsw-alias-interactive-bg-active)}
.cpb-nav svg{flex:none}
.cpb-nav>span:first-of-type{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cpb-count{flex:none;display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--dsw-alias-label-tertiary);font-variant-numeric:tabular-nums}
.cpb-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.cpb-main{flex:1;min-width:0;display:flex;flex-direction:column;container-type:inline-size}
.cpb-head{display:flex;align-items:center;gap:10px;min-height:64px;padding:12px 20px;box-sizing:border-box}
.cpb-head h1{margin:0;font-size:18px;font-weight:600;line-height:26px;min-width:0}
/* The counts line gives way before the project name. */
.cpb-head>.cpb-muted{flex:0 1000 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cpb-head>button{flex:none}
/* A narrow board keeps the header on one line: the counts go (the column heads count too). */
@container (max-width:440px){.cpb-head>.cpb-muted{display:none}}
.cpb-muted{color:var(--dsw-alias-label-secondary);font-size:13px}
.cpb-chip{display:inline-flex;align-items:center;gap:5px;max-width:100%;min-width:0;padding:1px 8px;border-radius:99px;background:var(--dsw-alias-bg-module-platform);color:var(--dsw-alias-label-secondary);font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cpb-profile{display:inline-flex;align-items:center;max-width:100%;min-width:0;height:20px;padding:0 8px;border:.5px solid var(--dsw-alias-border-l2);border-radius:99px;background:none;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;line-height:18px;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cpb-profile:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.cpb-profile:disabled{opacity:.5;cursor:default}
.cpb-profile[data-cpb-profile=""]{border-style:dashed;color:var(--dsw-alias-label-tertiary)}
.cpb-pfilter{display:inline-flex;align-items:center;height:28px;padding:0 10px;border:.5px solid var(--dsw-alias-border-l2);border-radius:99px;background:none;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;cursor:pointer;white-space:nowrap;flex:none}
.cpb-pfilter:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.cpb-spacer{flex:1}
.cpb-icon{display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;border:0;border-radius:99px;background:none;color:var(--dsw-alias-label-primary);cursor:pointer;flex:none}
.cpb-icon:hover{background:var(--dsw-alias-interactive-bg-hover)}
.cpb-primary{display:inline-flex;align-items:center;gap:6px;height:34px;padding:0 16px;border:0;border-radius:99px;background:var(--dsw-alias-label-primary);color:var(--dsw-alias-bg-base);font:inherit;font-weight:500;cursor:pointer}
.cpb-primary:disabled,.cpb-ghost:disabled,.cpb-clear:disabled,.cpb-x:disabled{opacity:.45;cursor:default}
.cpb-ghost{display:inline-flex;align-items:center;height:34px;padding:0 14px;border:.5px solid var(--dsw-alias-border-l2);border-radius:99px;background:none;color:inherit;font:inherit;cursor:pointer}
.cpb-cols{flex:1;min-height:0;display:flex;gap:10px;padding:0 20px 20px;overflow-x:auto}
.cpb-col{flex:1 1 0;min-width:140px;display:flex;flex-direction:column;border-radius:18px;background:var(--dsw-alias-bg-module-platform);min-height:0}
.cpb-colhead{display:flex;align-items:center;gap:7px;padding:13px 14px 9px;font-size:13px;font-weight:600;color:var(--dsw-alias-label-secondary);min-width:0}
.cpb-colhead span:nth-child(2){min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cpb-colhead .cpb-count{font-weight:400}
.cpb-clear{flex:none;margin:-3px 0 -3px auto;height:24px;padding:0 9px;border:.5px solid var(--dsw-alias-border-l2);border-radius:99px;background:none;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;font-weight:400;cursor:pointer;white-space:nowrap}
.cpb-clear:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.cpb-list{flex:1;min-height:40px;display:flex;flex-direction:column;gap:6px;padding:2px 8px 8px;overflow-y:auto}
.cpb-card{position:relative;flex:none;padding:10px 12px;border-radius:14px;background:var(--dsw-alias-bg-layer-1);border:.5px solid var(--dsw-alias-border-l1);cursor:pointer;transition:background .1s;min-width:0;overflow:hidden}
[data-ds-dark-theme] .cpb-card{border-color:transparent}
.cpb-card:hover{background:var(--dsw-alias-bg-layer-2)}
[data-ds-dark-theme] .cpb-card:hover{background:var(--dsw-alias-bg-layer-3)}
.cpb-card[data-cpb-state=waiting]{box-shadow:inset 0 0 0 1px color-mix(in srgb,#e8a317 55%,transparent)}
.cpb-cardtop{display:flex;align-items:flex-start;gap:7px;min-width:0}
.cpb-cardtop>[data-cpb-dot]{flex:none;display:inline-flex;margin-top:5px}
.cpb-cardtitle{flex:1;min-width:0;overflow-wrap:anywhere;font-weight:500}
.cpb-x{flex:none;display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;margin:-1px -6px -1px -2px;padding:0;border:0;border-radius:99px;background:none;color:var(--dsw-alias-label-tertiary);cursor:pointer}
.cpb-x:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.cpb-when{margin-left:auto;padding-left:4px;font-size:12px;line-height:20px;color:var(--dsw-alias-label-tertiary);white-space:nowrap}
.cpb-card[data-cpb-state=draft] .cpb-when{margin-left:0;padding-left:0;white-space:normal;overflow-wrap:anywhere;min-width:0}
.cpb-preview{margin-top:3px;font-size:13px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.cpb-meta{display:flex;flex-wrap:wrap;align-items:center;gap:4px;margin-top:6px;min-width:0}
.cpb-tag{padding:0 8px;border-radius:99px;background:var(--dsw-alias-bg-module-platform);font-size:12px;line-height:20px;color:var(--dsw-alias-label-secondary);max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
[data-ds-dark-theme] .cpb-tag{background:var(--dsw-alias-interactive-bg-active)}
.cpb-wait{display:flex;align-items:center;flex-wrap:wrap;gap:6px 8px;margin-top:8px;font-size:12px;color:#b7791f;min-width:0}
[data-ds-dark-theme] .cpb-wait{color:#f0b429}
.cpb-wait span{flex:1 1 auto;min-width:0;overflow-wrap:anywhere}
.cpb-wait button{flex:none;height:26px;padding:0 12px;border:0;border-radius:99px;background:#e8a317;color:#1f1400;font:inherit;font-size:12px;font-weight:600;cursor:pointer}
.cpb-older{align-self:center;border:0;background:none;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;padding:4px 8px;border-radius:8px;cursor:pointer}
.cpb-older:hover{background:var(--dsw-alias-interactive-bg-hover)}
.cpb-rdone{flex:none;display:flex;align-items:center;gap:6px;width:100%;margin-top:4px;padding:6px 6px;border:0;border-top:.5px solid var(--dsw-alias-border-l1);border-radius:0;background:none;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;text-align:left;cursor:pointer}
.cpb-rdone:hover{color:var(--dsw-alias-label-primary)}
.cpb-rdone>svg{flex:none;transform:rotate(-90deg);transition:transform .12s}
.cpb-rdone[aria-expanded=true]>svg{transform:none}
.cpb-rdone:first-child{margin-top:0;border-top:0}
.cpb-panel{position:absolute;top:0;right:0;bottom:0;z-index:5;width:min(480px,100%);display:flex;flex-direction:column;background:var(--dsw-alias-bg-base);border-left:.5px solid var(--dsw-alias-border-l2);box-shadow:-10px 0 30px rgba(0,0,0,.12);animation:cpb-in .18s ease-out}
[data-platform=darwin] .cpb-panel{top:var(--dsh-frame-top-clearance,0px)}
@keyframes cpb-in{from{transform:translateX(24px);opacity:0}}
@media (prefers-reduced-motion:reduce){.cpb-panel{animation:none}.cpb-card{transition:none}}
.cpb-ptop{display:flex;align-items:center;gap:8px;padding:12px 16px 4px 20px;min-width:0}
.cpb-ptop b{flex:1;min-width:0;overflow-wrap:anywhere}
.cpb-pbody{flex:1;overflow-y:auto;padding:4px 20px 20px}
.cpb-h2{margin:14px 0 6px;font-size:13px;font-weight:600;color:var(--dsw-alias-label-secondary)}
.cpb-area{width:100%;box-sizing:border-box;min-height:96px;resize:vertical;font:inherit;font-size:14px;color:inherit;padding:8px 10px;border-radius:10px;border:.5px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);outline:none}
.cpb-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:12px}
.cpb-plan{max-height:50vh;overflow:auto;padding:10px 12px;border-radius:12px;background:var(--dsw-alias-bg-module-platform);font-size:13px}
.cpb-option{display:flex;align-items:flex-start;gap:8px;width:100%;padding:8px 10px;margin-top:6px;border:.5px solid var(--dsw-alias-border-l2);border-radius:10px;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer}
.cpb-option[aria-checked=true]{border-color:var(--dsw-alias-state-business-primary);background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 10%,transparent)}
.cpb-option small{display:block;color:var(--dsw-alias-label-secondary)}
.cpb-input{width:100%;box-sizing:border-box;margin-top:6px;font:inherit;font-size:14px;color:inherit;padding:7px 10px;border-radius:10px;border:.5px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);outline:none}
.cpb-progress{position:fixed;z-index:60;box-sizing:border-box;max-width:min(360px,calc(100vw - 16px));padding:9px 11px;border-radius:12px;background:var(--dsw-alias-bg-layer-2,var(--dsw-alias-bg-base));border:.5px solid var(--dsw-alias-border-l2);box-shadow:0 8px 24px rgba(0,0,0,.14);font-size:12px;line-height:17px;color:var(--dsw-alias-label-primary);pointer-events:none;overflow-wrap:anywhere;display:flex;flex-direction:column;gap:3px}
.cpb-psum{font-size:13px;line-height:18px;font-weight:500}
.cpb-pmuted{color:var(--dsw-alias-label-secondary)}
.cpb-toasts{position:absolute;left:50%;bottom:24px;z-index:9;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:8px;width:max-content;max-width:80%;pointer-events:none}
.cpb-toast{display:flex;align-items:center;gap:14px;padding:8px 16px;border-radius:99px;background:var(--dsw-alias-label-primary);color:var(--dsw-alias-bg-base);font-size:13px;pointer-events:auto}
.cpb-undo{flex:none;padding:0;border:0;background:none;color:inherit;font:inherit;font-weight:600;text-decoration:underline;cursor:pointer}
.cpb-undo:disabled{opacity:.6;cursor:default}
.cpb-rrow{display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:.5px solid var(--dsw-alias-border-l2);min-width:0}
.cpb-rrow>div{flex:1;min-width:0}
.cpb-rrow .cpb-ghost{flex:none;height:30px}
.cpb-note{margin:auto;max-width:420px;padding:24px;text-align:center;color:var(--dsw-alias-label-secondary)}
.cpb-icon:focus-visible,.cpb-rdone:focus-visible,.cpb-proj:focus-visible,.cpb-nav:focus-visible,.cpb-filter:focus-visible,.cpb-card:focus-visible,.cpb-primary:focus-visible,.cpb-ghost:focus-visible,.cpb-clear:focus-visible,.cpb-x:focus-visible,.cpb-older:focus-visible,.cpb-undo:focus-visible,.cpb-option:focus-visible,.cpb-wait button:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:-2px}`;

    /** The quick answer of a waiting chat: an approval (Reject, Allow once), a plan review (the plan; Approve, or Request
     * changes with an optional note) or questions (options or your own text). The labels are dsh's own. */
    function BoardAnswer({ board, state, statuses, list, t, ta, tq, tw, resolveText, openSession }) {
      const id = state.answering;
      const ask = id === null ? undefined : boardAsk(statuses?.get?.(id));
      const [text, setText] = React.useState('');
      const [drafts, setDrafts] = React.useState({});
      React.useEffect(() => { setText(''); setDrafts({}); }, [ask?.key]);
      if (id === null) return null;
      const h = React.createElement;
      const title = list?.byId?.[id]?.displayTitle ?? id;
      const busy = state.busy !== null;
      // The newest request of the chat at the time of the click: a request that changed meanwhile is not answered.
      const send = (payload) => board.getSnapshot().project === state.project && board.getSnapshot().answering === id && board.answer(ask, payload, boardAsk(statuses?.get?.(id)));
      const top = h('div', { className: 'cpb-ptop' }, h('b', null, title),
        openSession ? h('button', { type: 'button', className: 'cpb-ghost', style: { height: 30 }, onClick: () => { board.close(); openSession(id); } }, t('board.openChat')) : null,
        h('button', { type: 'button', className: 'cpb-icon', 'aria-label': t('board.close'), title: t('board.close'), onClick: () => board.close() }, '✕'));
      // A Computer use question (dsh 0.3.0-rc.4 and later) rejects itself after some seconds. dsh's own card stops that when you
      // move the mouse, focus or type in it; this panel does the same.
      const hold = () => ask?.snapshot?.()?.autoReject?.hold?.();
      const panel = (...body) => h('aside', { className: 'cpb-panel', 'data-cpb-panel': 'answer', 'data-cpb-ask': ask?.kind ?? 'none', 'aria-label': title, 'aria-busy': busy,
        onMouseMove: hold, onFocusCapture: hold, onKeyDownCapture: hold }, top, h('div', { className: 'cpb-pbody' }, ...body));
      if (ask === undefined) return panel(h('div', { className: 'cpb-note', role: 'status' }, t('board.answered')));
      const md = (value) => (primitives.MarkdownText === undefined ? h('div', { style: { whiteSpace: 'pre-wrap' } }, value)
        : h(primitives.MarkdownText, { text: value, labels: { code: { copyLabel: t('board.copy'), copiedLabel: t('board.copied') }, footnotes: t('board.footnotes') } }));
      const sendKeys = (fn) => (event) => { if (event.key === 'Enter' && (event.metaKey || event.ctrlKey) && !event.nativeEvent?.isComposing) { event.preventDefault(); fn(); } };
      if (ask.kind === 'approval') {
        let reason = ask.reason;
        if (ask.displayReason !== undefined) { try { reason = resolveText?.(ask.displayReason) ?? reason; } catch { /* the plain reason */ } }
        return panel(h('div', { className: 'cpb-h2' }, tw('status.waitingApproval')),
          h('div', { style: { overflowWrap: 'anywhere' } }, reason ?? ask.toolName),
          ask.toolName ? h('div', { className: 'cpb-row' }, h('span', { className: 'cpb-chip' }, ask.toolName)) : null,
          h('div', { className: 'cpb-row' },
            h('button', { type: 'button', className: 'cpb-ghost', disabled: busy, 'data-cpb-reject': '', onClick: () => send('rejected') }, ta('reject')),
            h('button', { type: 'button', className: 'cpb-primary', disabled: busy, 'data-cpb-allow': '', onClick: () => send('allowed-once') }, ta('allowOnce'))));
      }
      if (ask.kind === 'plan-review') {
        const plan = boardPlanOf(ask);
        const change = () => send({ answers: [{ id: plan.id, selected: plan.decline === undefined ? [] : [plan.decline], ...(text.trim() === '' ? {} : { custom: text.trim() }) }] });
        return panel(h('div', { className: 'cpb-h2' }, tw('status.planReview')),
          h('div', { className: 'cpb-plan' }, md(plan?.plan ?? '')),
          h('textarea', { className: 'cpb-area', style: { marginTop: 12, minHeight: 64 }, value: text, placeholder: t('board.feedbackPlaceholder'), 'aria-label': t('board.feedbackPlaceholder'),
            onChange: (event) => setText(event.target.value), onKeyDown: sendKeys(change) }),
          h('div', { className: 'cpb-row' },
            h('button', { type: 'button', className: 'cpb-ghost', disabled: busy || plan === undefined, 'data-cpb-discuss': '', onClick: change }, tq('plan.discuss')),
            h('button', { type: 'button', className: 'cpb-primary', disabled: busy || plan === undefined, 'data-cpb-approve': '', onClick: () => send({ answers: [{ id: plan.id, selected: [plan.approve] }] }) }, tq('plan.approve'))));
      }
      const questions = Array.isArray(ask.questions) ? ask.questions : [];
      const draftOf = (q) => drafts[q.id] ?? { selected: [], custom: '' };
      const ready = questions.length > 0 && questions.every((q) => draftOf(q).selected.length > 0 || draftOf(q).custom.trim() !== '');
      const submit = () => { if (ready) send(boardQuestionAnswer(questions, drafts)); };
      const pick = (q, label) => {
        const d = draftOf(q);
        const selected = q.multiSelect === true ? (d.selected.includes(label) ? d.selected.filter((x) => x !== label) : [...d.selected, label]) : [label];
        setDrafts({ ...drafts, [q.id]: { ...d, selected } });
      };
      return panel(h('div', { className: 'cpb-h2' }, tw('status.waitingAnswer')),
        ...questions.map((q) => h('div', { key: q.id, style: { marginBottom: 14 } },
          q.header ? h('div', { className: 'cpb-muted', style: { fontSize: 12 } }, q.header) : null,
          h('div', { style: { fontWeight: 500, overflowWrap: 'anywhere' } }, q.question),
          q.detail ? h('div', { className: 'cpb-plan', style: { marginTop: 6 } }, md(q.detail)) : null,
          ...(q.options ?? []).map((o) => h('button', { key: o.label, type: 'button', role: q.multiSelect === true ? 'checkbox' : 'radio', 'aria-checked': draftOf(q).selected.includes(o.label), className: 'cpb-option', disabled: busy,
            onClick: () => pick(q, o.label) }, h('span', null, o.label, o.description ? h('small', null, o.description) : null))),
          h('input', { className: 'cpb-input', value: draftOf(q).custom, placeholder: tq('custom.placeholder'), 'aria-label': tq('custom.placeholder'), disabled: busy,
            onChange: (event) => setDrafts({ ...drafts, [q.id]: { ...draftOf(q), custom: event.target.value } }),
            onKeyDown: (event) => { if (event.key === 'Enter' && !event.nativeEvent?.isComposing) { event.preventDefault(); submit(); } } }))),
        h('div', { className: 'cpb-row' }, h('button', { type: 'button', className: 'cpb-primary', disabled: busy || !ready, 'data-cpb-send': '', onClick: submit }, t('board.send'))));
    }

    /** Removed: the cards of the shown project that are off the board (newest first, BOARD_REMOVED_SHOWN until Show N
     * older); Put back shows a card in Done again. The chats were never changed. */
    function BoardRemoved({ board, state, removed, all, busy, locale, t }) {
      if (!state.removedOpen) return null;
      const h = React.createElement;
      const shown = state.removedAll ? removed : removed.slice(0, BOARD_REMOVED_SHOWN);
      return h('aside', { className: 'cpb-panel', 'data-cpb-panel': 'removed', 'aria-label': t('board.removedTitle') },
        h('div', { className: 'cpb-ptop' }, h('b', null, t('board.removedTitle')),
          h('button', { type: 'button', className: 'cpb-icon', 'aria-label': t('board.close'), title: t('board.close'), onClick: () => board.close() }, '✕')),
        h('div', { className: 'cpb-pbody' },
          h('div', { className: 'cpb-muted', style: { marginBottom: 6 } }, t('board.removedNote')),
          removed.length === 0 ? h('div', { className: 'cpb-note', role: 'status' }, t('board.removedEmpty')) : null,
          ...shown.map((c) => h('div', { key: c.id, className: 'cpb-rrow', 'data-cpb-removed-card': c.id },
            h('div', null, h('div', { className: 'cpb-cardtitle' }, c.title),
              h('div', { className: 'cpb-muted', style: { fontSize: 12 } }, [all ? c.project : undefined, boardWhen(c.updatedAt, locale)].filter(Boolean).join(' · '))),
            h('button', { type: 'button', className: 'cpb-ghost', 'data-cpb-unhide': c.id, disabled: busy, 'aria-label': `${t('board.putBack')}: ${c.title}`, onClick: () => { board.unhide([c.id]); } }, t('board.putBack')))),
          removed.length > shown.length ? h('button', { type: 'button', className: 'cpb-older', onClick: () => board.showAllRemoved() }, t('board.showOlder', { count: String(removed.length - shown.length) })) : null));
    }
    /** Clear all asks first: how many cards go, from which project, that unread cards stay and that the chats stay in dsh. */
    function BoardClearDialog({ board, state, t }) {
      const c = state.clearing;
      if (c === null || primitives.Modal === undefined) return null;
      const h = React.createElement;
      const count = String(c.ids.length);
      return h(primitives.Modal, {
        open: true, onClose: () => board.cancelClear(), closeLabel: t('board.cancel'), title: t('board.clearTitle'),
        description: c.project === undefined ? t('board.clearAllProjects', { count }) : t('board.clearProject', { count, project: c.project }),
        footer: h(React.Fragment, null,
          h(primitives.Button, { variant: 'outline', 'data-cpb-clear-cancel': '', onClick: () => board.cancelClear() }, t('board.cancel')),
          h(primitives.Button, { variant: 'primary', 'data-cpb-clear-confirm': '', onClick: () => { board.confirmClear(); } }, t('board.clearAll'))),
      }, c.unread > 0 ? h('div', { 'data-cpb-clear-unread': '', style: { fontSize: 13, lineHeight: '19px', marginBottom: 6, color: 'var(--dsw-alias-label-secondary)' } }, t('board.clearUnread', { count: String(c.unread) })) : null,
      h('div', { 'data-cpb-clear-note': '', style: { fontSize: 13, lineHeight: '19px' } }, t('board.clearKeep')));
    }

    /** A card's profile picker: assign a profile to the chat (the Host binds it) or clear it. One change at a time. */
    function BoardProfilePicker({ board, card, profiles, busy, t }) {
      const [open, setOpen] = React.useState(false);
      if (profiles.length === 0 || primitives.Menu === undefined) return null;
      const current = profiles.find((p) => p.id === card.profileId);
      const items = [{ id: '', label: t('board.profileNone') }, ...profiles.map((p) => ({ id: p.id, label: `${p.avatar ? p.avatar + ' ' : ''}${p.displayName} (@${p.name})` }))];
      const label = current ? `${current.avatar ? current.avatar + ' ' : ''}${current.displayName}` : t('board.profile');
      return React.createElement(primitives.Menu, {
        open, onClose: () => setOpen(false), items, selectedId: current?.id ?? '', portal: true, dense: true,
        onSelect: (id) => { setOpen(false); const next = id === '' ? null : id; if (next !== (card.profileId ?? null)) board.assignProfile(card.id, next); },
        anchor: React.createElement('button', { type: 'button', className: 'cpb-profile', 'data-cpb-profile': card.profileId ?? '', disabled: busy,
          title: current ? `@${current.name}` : t('board.profile'), 'aria-label': `${t('board.profile')}: ${current ? current.displayName : t('board.profileNone')}`,
          'aria-haspopup': 'menu', 'aria-expanded': open, onClick: (event) => { event.stopPropagation(); setOpen(!open); } }, label),
      });
    }
    function BoardPage({ board, jobs, watchers, pdos, profiles, openSession, openNewTask, useSessions, useSessionStatus, useWorkspaces, tw, ta, tq, resolveText, t }) {
      const state = React.useSyncExternalStore(board.subscribe, board.getSnapshot);
      const showJobs = React.useSyncExternalStore(jobs.subscribe, jobs.enabled);
      const list = useSessions?.((s) => s);
      const statuses = useSessionStatus?.((s) => s);
      const workspaces = useWorkspaces?.((s) => s);
      const pageRef = React.useRef(null);
      const locale = uiLocale();
      const profilesState = profiles ? React.useSyncExternalStore(profiles.subscribe, profiles.getSnapshot) : null;
      const [profileMenu, setProfileMenu] = React.useState(false);
      React.useEffect(() => { board.start(); return () => board.stop(); }, []);
      React.useEffect(() => { if (profiles) profiles.refresh(); }, []);
      // The Host's list with the change that runs now: a hide's cards go at once, a put back's cards come back at once.
      const hidden = state.hidden === null ? null : new Set([...state.hidden, ...(state.hiding ?? [])].filter((id) => state.unhiding?.has(id) !== true));
      const profileList = profilesState?.on === true && Array.isArray(profilesState.profiles) ? profilesState.profiles : [];
      const activeProfile = state.profileFilter !== 'all' && profileList.some((p) => p.id === state.profileFilter) ? state.profileFilter : 'all';
      const view = board.columns({ workspaces, list, statuses, meta: state.meta ?? {}, task: state.task, hidden, fresh: state.fresh, project: state.project, profileFilter: activeProfile, doneAll: state.doneAll, recentAll: state.recentAll });
      // ×, Clear all and Removed need the Host's list (an older Host half before a restart has none).
      const canHide = state.hidden !== null;
      const busyList = state.hiding !== null || state.unhiding !== null;
      const projects = view.projects;
      const listed = board.shownProjects(projects);
      const current = view.project === 'all' ? undefined : projects.find((p) => p.id === view.project);
      const missing = view.project !== 'all' && !current;
      React.useLayoutEffect(() => {
        if (missing && (state.answering || state.clearing || state.removedOpen || state.undo) && board.getSnapshot() === state) board.closeProjectPanels();
      }, [missing, state]);
      const newTask = () => {
        // With All projects chosen and a profile filter active, its default project is the new task's project.
        const profileProject = activeProfile === 'all' ? undefined : profileList.find((p) => p.id === activeProfile)?.defaultProjectId;
        if (!missing && board.getSnapshot().project === state.project) return board.newTask(current?.id ?? (profileProject || undefined), openNewTask);
      };
      // Progress on hover: a running card opens its box after BOARD_HOVER_MS under the pointer, at once on keyboard focus;
      // leaving the card, Esc, a click or the card leaving Doing closes it. One box at a time.
      const [hover, setHover] = React.useState(null); // { id, place }
      const hoverTimer = React.useRef();
      React.useEffect(() => () => clearTimeout(hoverTimer.current), []);
      // Below the card when it fits, else above it; never past the window's right edge.
      const placeOf = (el) => {
        const r = el.getBoundingClientRect();
        const W = typeof window === 'undefined' ? 1e4 : window.innerWidth; const H = typeof window === 'undefined' ? 1e4 : window.innerHeight;
        const width = Math.round(Math.min(Math.max(r.width, 220), 360, W - 16));
        const left = Math.round(Math.max(8, Math.min(r.left, W - width - 8)));
        return { left, width, ...(r.bottom + 160 < H ? { top: Math.round(r.bottom + 6) } : { bottom: Math.round(H - r.top + 6) }) };
      };
      const showProgress = (id, el, wait) => {
        clearTimeout(hoverTimer.current);
        const open = () => setHover({ id, place: placeOf(el) });
        if (wait) hoverTimer.current = setTimeout(open, BOARD_HOVER_MS); else open();
      };
      const hideProgress = (id) => { clearTimeout(hoverTimer.current); setHover((v) => (id === undefined || v?.id === id ? null : v)); };
      // A card that leaves Doing gets no leave event (it is a new element in another column): forget its box (a wait that
      // ends later comes here too), so it does not come back by itself when the chat runs again. Only that card's box:
      // the pointer's wait on another card goes on.
      const boxShown = hover !== null && view.columns.some((col) => col.status === 'doing' && col.cards.some((c) => c.id === hover.id));
      React.useEffect(() => { if (hover !== null && !boxShown) setHover((v) => (v?.id === hover.id ? null : v)); }, [hover, boxShown]);
      const live = React.useRef({ state, newTask, hover });
      live.current = { state, newTask, hover };
      const projectArea = React.useRef(null); const projectButton = React.useRef(null); const projectSearch = React.useRef(null);
      // The project dropdown: opening it puts the focus in Search projects; a press outside it closes it. The listener
      // lives only while the list is open (and goes with the page when the feature goes off).
      React.useEffect(() => {
        if (!state.projectsOpen) return undefined;
        projectSearch.current?.focus();
        const onDown = (event) => { if (projectArea.current?.contains(event.target) === false) board.toggleProjects(false); };
        document.addEventListener('pointerdown', onDown, true);
        return () => { document.removeEventListener('pointerdown', onDown, true); };
      }, [state.projectsOpen]);
      // Keys of the page: n new task, Esc closes a panel. Not while typing or in a dialog.
      React.useEffect(() => {
        const onKey = (event) => {
          if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.isComposing) return;
          if (document.querySelector('[aria-modal="true"]') !== null) return;
          const el = event.target instanceof Element ? event.target : null;
          const { state: s, newTask: start } = live.current;
          if (board.getSnapshot().project !== s.project || pdos.getSnapshot().detailId !== null) return;
          if (event.key === 'Escape') { if (el?.closest('input, textarea, select')) return; if (s.projectsOpen) { event.preventDefault(); board.toggleProjects(false); return; } if (live.current.hover !== null) { event.preventDefault(); hideProgress(); return; } if (s.answering !== null || s.removedOpen) { event.preventDefault(); board.close(); } return; }
          if (el?.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"], [role=dialog]')) return;
          if (event.key === 'n' && openNewTask !== undefined) { event.preventDefault(); start(); }
        };
        window.addEventListener('keydown', onKey);
        return () => { window.removeEventListener('keydown', onKey); };
      }, []);
      const h = React.createElement;
      const dot = (card) => {
        const st = card.state === 'waiting' ? 'warning' : card.state === 'running' ? 'ongoing' : card.state === 'unread' ? 'done' : null;
        return st === null || primitives.StateDot === undefined ? null : h('span', { 'data-cpb-dot': st }, h(primitives.StateDot, { state: st }));
      };
      const waitText = (kind) => (kind === 'approval' ? tw('status.waitingApproval') : kind === 'plan-review' ? tw('status.planReview') : tw('status.waitingAnswer'));
      const column = ({ status, cards }) => {
        const name = t(`board.status.${status}`);
        // A new task without a message yet shows "New task" (a click opens its chat, to write the first message).
        const titleOf = (c) => (c.state === 'draft' ? t('board.newTask') : c.title);
        // A running card has the progress box: no native title then (two tooltips at once).
        const progress = (c) => (c.state !== 'running' ? {} : {
          'aria-describedby': hover?.id === c.id ? `cpb-progress-${c.id}` : undefined,
          onMouseEnter: (event) => showProgress(c.id, event.currentTarget, true), onMouseLeave: () => hideProgress(c.id),
          onFocus: (event) => { if (event.target === event.currentTarget) showProgress(c.id, event.currentTarget, false); }, onBlur: () => hideProgress(c.id) });
        // A click (or Enter) opens the chat; on a card that waits for you (Answer), it opens the answer panel instead (the
        // panel has Open chat).
        const open = (c) => board.getSnapshot().project === state.project && (c.ask ? board.openAnswer(c.id) : openSession?.(c.id));
        const cardOf = (c) => h('div', { key: c.id, className: 'cpb-card', 'data-cpb-card': c.id, 'data-cpb-state': c.state, tabIndex: 0, role: 'button',
          'aria-label': titleOf(c), title: c.state === 'running' ? undefined : titleOf(c), ...(c.ask ? { 'aria-haspopup': 'dialog' } : {}), ...progress(c),
          onClick: (event) => { hideProgress(); if (!event.target.closest('button')) open(c); },
          onKeyDown: (event) => { if (event.key === 'Enter' && event.target === event.currentTarget) { event.preventDefault(); open(c); } } },
          // The title has the card's full width (the time is on the meta row), so a narrow column breaks it only between words.
          h('div', { className: 'cpb-cardtop' }, dot(c), h('span', { className: 'cpb-cardtitle', 'data-cpb-title': '' }, titleOf(c))),
          c.prompt && c.prompt.split('\n')[0] !== c.title ? h('div', { className: 'cpb-preview' }, c.prompt) : null,
          h('div', { className: 'cpb-meta' },
            profileList.length > 0 ? h(BoardProfilePicker, { board, card: c, profiles: profileList, busy: state.assigning !== null, t }) : null,
            state.project === 'all' && c.project ? h('span', { className: 'cpb-chip' }, c.project) : null,
            ...c.tags.map((tag) => h('span', { key: tag, className: 'cpb-tag', 'data-cpb-tag': tag }, tag)),
            h('span', { className: 'cpb-when', 'data-cpb-when': '' }, c.state === 'draft' ? t('board.waitingFirst') : boardWhen(c.updatedAt, locale)),
            // × only on a Done card, after the time (the title keeps the card's full width): it takes this card off the
            // board; the chat stays in dsh.
            status === 'done' && canHide ? h('button', { type: 'button', className: 'cpb-x', 'data-cpb-hide': c.id, disabled: busyList,
              title: t('board.hideCard'), 'aria-label': `${t('board.hideCard')}: ${titleOf(c)}`, onClick: () => board.hide([c.id]) }, h(BoardX)) : null),
          c.ask ? h('div', { className: 'cpb-wait' }, h('span', null, waitText(c.ask.kind)),
            h('button', { type: 'button', 'data-cpb-answer': c.id, onClick: () => board.openAnswer(c.id) }, t('board.answer'))) : null);
        const items = cards.map(cardOf);
        if (status === 'done' && view.hiddenDone > 0) items.push(h('button', { key: 'older', type: 'button', className: 'cpb-older', onClick: () => board.showAllDone() }, t('board.showOlder', { count: String(view.hiddenDone) })));
        // Recently finished: the read cards (a card that you opened leaves Done by itself). A quiet row under the unread
        // cards opens them in place; open or closed is kept on this device.
        if (status === 'done' && view.recentCount > 0) {
          items.push(h('button', { key: 'recent', type: 'button', className: 'cpb-rdone', 'data-cpb-recent-done': '', 'aria-expanded': state.recentOpen, onClick: () => board.toggleRecentDone() },
            primitives.IconChevronDownOutlineRegular === undefined ? null : h(primitives.IconChevronDownOutlineRegular, { size: 12, 'aria-hidden': true }),
            h('span', null, t('board.recentDone', { count: String(view.recentCount) }))));
          if (state.recentOpen) {
            items.push(...view.recent.map(cardOf));
            if (view.recentCount > view.recent.length) items.push(h('button', { key: 'recent-older', type: 'button', className: 'cpb-older', 'data-cpb-recent-older': '', onClick: () => board.showAllRecent() }, t('board.showOlder', { count: String(view.recentCount - view.recent.length) })));
          }
        }
        // Removed (N): the cards taken off the board in this project; its panel puts them back.
        if (status === 'done' && canHide && view.removed.length > 0) items.push(h('button', { key: 'removed', type: 'button', className: 'cpb-older', 'data-cpb-removed': '', 'aria-haspopup': 'dialog', onClick: () => board.openRemoved() }, t('board.removed', { count: String(view.removed.length) })));
        return h('section', { key: status, className: 'cpb-col', 'data-cpb-column': status, 'aria-label': name },
          h('div', { className: 'cpb-colhead' }, h(BoardStatusIcon, { status }), h('span', null, name), cards.length > 0 ? h('span', { className: 'cpb-count' }, String(cards.length)) : null,
            // Clear all asks first (the count and the project); then every read card of Recently finished (also the older
            // ones behind Show N older) goes off the board. Only while Recently finished is open: it never takes cards that
            // you do not see. An unread (green) card stays: you have not seen its answer yet.
            status === 'done' && canHide && state.recentOpen && view.clearIds.length > 0 ? h('button', { type: 'button', className: 'cpb-clear', 'data-cpb-clear-all': '', 'aria-haspopup': 'dialog', disabled: busyList,
              title: t('board.clearAllHint'), onClick: () => board.askClear(view.clearIds, view.unreadDone, current?.name) }, t('board.clearAll')) : null),
          // The box is fixed to the window: a scroll of the column closes it, so it never points at another card.
          h('div', { className: 'cpb-list', onScroll: () => hideProgress() }, ...items));
      };
      // A project row's count: its running and waiting chats; an orange dot (dsh's own) while a chat waits for you. A screen
      // reader reads the counts line ("1 running · 1 waiting for you"), not the bare number.
      const countOf = (running, waiting) => {
        if (running + waiting === 0) return h('span', { className: 'cpb-count' });
        const text = t('board.counts', { running: String(running), waiting: String(waiting) });
        return h('span', { className: 'cpb-count', title: text },
          waiting > 0 && primitives.StateDot !== undefined ? h('span', { 'data-cpb-waiting': '', 'aria-hidden': true }, h(primitives.StateDot, { state: 'warning' })) : null,
          h('span', { 'aria-hidden': true }, String(running + waiting)), h('span', { className: 'cpb-sr' }, text));
      };
      let body;
      if (state.restart) body = h('div', { className: 'cpb-note' }, t('board.restart'));
      else if (state.off) body = h('div', { className: 'cpb-note' }, t('board.off'));
      else if (state.meta === null || list === undefined) body = h('div', { className: 'cpb-note', role: state.error ? 'alert' : 'status' }, state.error ? t('board.loadFailed', { error: state.error }) : t('board.loading'));
      else body = h('div', { className: 'cpb-cols', 'data-cpb-columns': '' }, ...view.columns.map(column));
      const toastText = state.toast === 'answered' ? t('board.answered') : state.toast;
      // The projects: a dropdown under the project name at the top of the board (the board has the full width). A pick,
      // Enter in Search projects, Esc (a full box empties first) and a press outside close it; Esc and a pick give the
      // focus back to the name.
      const pick = (id) => { board.setProject(id); projectButton.current?.focus(); };
      const projectsMenu = !state.projectsOpen ? null : h('nav', { id: 'cpb-projects-menu', className: 'cpb-drop', 'data-cpb-projects-menu': '', 'aria-label': t('board.projects'),
        onKeyDown: (event) => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); board.toggleProjects(false); projectButton.current?.focus(); } } },
        // Esc empties the box (a second Esc closes the list); the key does not reach the page's own keys. Enter picks the
        // first project that the list shows (an empty box or no match: nothing).
        projects.length > 0 ? h('input', { ref: projectSearch, type: 'search', className: 'cpb-search', 'data-cpb-search': '', value: state.query, placeholder: t('projectPicker.search'), 'aria-label': t('projectPicker.search'),
          autoComplete: 'off', spellCheck: false, onChange: (event) => board.setQuery(event.target.value),
          onKeyDown: (event) => {
            if (event.key === 'Escape' && state.query !== '') { event.preventDefault(); event.stopPropagation(); board.setQuery(''); }
            else if (event.key === 'Enter' && event.nativeEvent?.isComposing !== true) { event.preventDefault(); if (board.pickFirst(projects)) projectButton.current?.focus(); }
          } }) : null,
        projects.length > 0 ? h('button', { type: 'button', className: 'cpb-filter', 'data-cpb-recent': '', 'aria-pressed': state.recent, onClick: () => board.toggleRecent() },
          primitives.IconAlarmClockOutlineRegular === undefined ? null : h(primitives.IconAlarmClockOutlineRegular, { size: 14 }), h('span', null, t('recentProjects.option')),
          state.recent ? h(BoardCheck) : null) : null,
        h('button', { type: 'button', className: 'cpb-nav', 'aria-current': state.project === 'all' ? 'page' : undefined, onClick: () => pick('all') },
          h(BoardIcon, { size: 16 }), h('span', null, t('board.allProjects')), countOf(view.totals.running, view.totals.waiting)),
        projects.length > 0 ? h('div', { className: 'cpb-label' }, t('board.projects')) : null,
        h('div', { className: 'cpb-projects', 'data-cpb-projects': '' },
          ...listed.map((p) => h('button', { key: p.id, type: 'button', className: 'cpb-nav', title: `${p.name}\n${p.path}`, 'aria-current': view.project === p.id ? 'page' : undefined, onClick: () => pick(p.id) },
            h(BoardFolder), h('span', null, p.name), countOf(p.active - p.waiting, p.waiting))),
          projects.length > 0 && listed.length === 0 ? h('div', { className: 'cpb-muted', role: 'status', 'data-cpb-noproject': '', style: { padding: '6px 10px', fontSize: 12 } }, t('projectPicker.empty')) : null));
      const projectName = missing ? state.project : current?.name ?? t('board.allProjects');
      return h('section', { ref: pageRef, className: 'cpb-page', 'data-composer-plus-board': '', 'aria-label': t('board.title') },
        h('style', null, BOARD_CSS),
        h('div', { className: 'cpb-main' },
          h('header', { className: 'cpb-head' },
            // Tab out of the list closes it too.
            h('div', { ref: projectArea, className: 'cpb-pwrap', onBlur: (event) => { if (event.relatedTarget != null && projectArea.current?.contains(event.relatedTarget) === false) board.toggleProjects(false); } },
              h('h1', null, h('button', { ref: projectButton, type: 'button', className: 'cpb-proj', 'data-cpb-project-button': '', 'aria-expanded': state.projectsOpen, 'aria-controls': 'cpb-projects-menu',
                'aria-label': `${t('board.projects')}: ${projectName}`, title: current === undefined ? undefined : `${current.name}\n${current.path}`, onClick: () => board.toggleProjects() },
                current === undefined ? h(BoardIcon, { size: 18 }) : h(BoardFolder), h('span', null, projectName),
                // The dot and the counts line both follow the selected project.
                view.counts.waiting > 0 && primitives.StateDot !== undefined ? h('span', { 'data-cpb-waiting': '', 'aria-hidden': true }, h(primitives.StateDot, { state: 'warning' })) : null,
                primitives.IconChevronDownOutlineRegular === undefined ? null : h(primitives.IconChevronDownOutlineRegular, { size: 14, 'aria-hidden': true }))),
              projectsMenu),
            state.meta === null ? null : h('span', { className: 'cpb-muted' }, t('board.counts', { running: String(view.counts.running), waiting: String(view.counts.waiting) })),
            profileList.length > 0 && primitives.Menu !== undefined ? h(primitives.Menu, {
              open: profileMenu, onClose: () => setProfileMenu(false), portal: true, dense: true,
              items: [{ id: 'all', label: t('board.allProfiles') }, ...profileList.map((p) => ({ id: p.id, label: `${p.avatar ? p.avatar + ' ' : ''}${p.displayName}` }))],
              selectedId: activeProfile,
              onSelect: (id) => { setProfileMenu(false); board.setProfileFilter(id); },
              anchor: h('button', { type: 'button', className: 'cpb-pfilter', 'data-cpb-profile-filter': activeProfile, 'aria-haspopup': 'menu', 'aria-expanded': profileMenu,
                'aria-label': `${t('board.profileFilter')}: ${activeProfile === 'all' ? t('board.allProfiles') : profileList.find((p) => p.id === activeProfile)?.displayName ?? ''}`,
                onClick: () => setProfileMenu(!profileMenu) },
                activeProfile === 'all' ? t('board.allProfiles') : `${profileList.find((p) => p.id === activeProfile)?.avatar ? profileList.find((p) => p.id === activeProfile).avatar + ' ' : ''}${profileList.find((p) => p.id === activeProfile)?.displayName ?? ''}`),
            }) : null,
            h('span', { className: 'cpb-spacer' }),
            openNewTask !== undefined ? h('button', { type: 'button', className: 'cpb-primary', 'data-cpb-new': '', disabled: missing, onClick: newTask }, '+ ', t('board.newTask')) : null),
          showJobs && !missing ? h(JobActivity, { jobs, t, workspaces, compact: true }) : null,
          h(PdosToday, { key: state.project, watchers, pdos, t, openSession, board, projectId: state.project, workspaces }),
          projects.length === 0 && state.meta !== null ? h('div', { className: 'cpb-muted', style: { padding: '0 20px 8px' } }, t('board.empty')) : null,
          body),
        missing ? null : h(BoardAnswer, { board, state, statuses, list, t, ta, tq, tw, resolveText, openSession }),
        missing ? null : h(BoardRemoved, { board, state, removed: view.removed, all: state.project === 'all', busy: busyList, locale, t }),
        missing ? null : h(BoardClearDialog, { board, state, t }),
        boxShown ? h(BoardProgressBox, { key: hover.id, sessionId: hover.id, place: hover.place, t }) : null,
        h('div', { className: 'cpb-toasts' },
          toastText ? h('div', { className: 'cpb-toast', role: 'status' }, toastText) : null,
          // Undo after × or Clear all, for BOARD_UNDO_MS.
          !missing && state.undo !== null ? h('div', { className: 'cpb-toast', role: 'status', 'data-cpb-undo-bar': '' }, h('span', null, t('board.undoText', { count: String(state.undo.length) })),
            h('button', { type: 'button', className: 'cpb-undo', 'data-cpb-undo': '', disabled: busyList, onClick: () => { board.undo(); } }, t('board.undo'))) : null));
    }

    // --- Durable jobs and login --------------------------------------------------------------
    function createJobSwitch(route, login = false) {
      const store = createMobile(route, (data) => {
        if (typeof data?.on !== 'boolean') throw new Error('Invalid switch response');
        return (data.supported === false || (login && data.supported !== true)) ? { ...data, on: false, supported: false } : data;
      });
      const available = () => {
        const s = store.getSnapshot();
        return typeof s.on === 'boolean' && !s.busy && !s.restart && s.supported !== false && (!login || s.supported === true);
      };
      return {
        subscribe: store.subscribe, getSnapshot: store.getSnapshot, available,
        refresh: () => store.getSnapshot().busy ? Promise.resolve(store.getSnapshot()) : store.refresh(),
        setOn(on) {
          const s = store.getSnapshot();
          if (!available() || typeof on !== 'boolean' || on === s.on) return Promise.resolve(s);
          // Keep the last confirmed switch until the Host accepts the change.
          return store.post({ on }, { busy: true });
        },
        /** Sends another setting of the same route, one at a time: a click while one is saved does nothing. */
        save: (body) => (available() ? store.post(body, { busy: true }) : Promise.resolve(store.getSnapshot())),
      };
    }

    function JobSwitchHint({ store, login, t }) {
      const s = React.useSyncExternalStore(store.subscribe, store.getSnapshot);
      React.useEffect(() => { store.refresh(); }, [store]);
      const error = s.restart ? t('jobs.restart') : s.error ? t('jobs.error', { error: s.error }) : '';
      const hint = s.busy ? t(login ? 'loginRunner.confirm' : 'jobs.saving') : typeof s.on !== 'boolean' ? t('jobs.loading')
        : !login ? t('jobs.hint') : !s.supported ? t('loginRunner.unsupported') : t('loginRunner.next', { profile: s.profile === 'desktop' ? 'Desktop' : 'Web' });
      return React.createElement('div', { role: error ? 'alert' : 'status', 'data-job-setting': login ? 'loginRunner' : 'durableJobs',
        style: { fontSize: 12, lineHeight: 1.5, marginTop: 6, color: error ? 'var(--dsw-alias-state-error-label)' : 'var(--dsw-alias-label-secondary)' } },
        error || hint, login && !s.supported && s.reason ? ' · ' + s.reason : '');
    }

    function jobActions(job) {
      if (['done', 'failed', 'cancelled'].includes(job.state)) return [];
      if (job.state === 'blocked' || job.approvalState === 'pending' || job.approvalState === 'denied') return ['cancel'];
      if (job.state === 'waiting') return job.reason === 'paused' ? ['resume', 'cancel'] : ['pause', 'cancel'];
      return ['queued', 'running', 'retrying'].includes(job.state) ? ['pause', 'cancel'] : [];
    }

    const JOBS_ROUTE = '/api/composer-plus.jobs';
    const JOBS_PAGE = 50;
    // Activity and the board use the same project, page and mutation lock.
    function createJobs(projectScope, toggle) {
      const empty = { on: false, scope: '', jobs: [], offset: 0, more: false };
      let state = empty;
      let read, write, timer;
      const listeners = new Set();
      const panels = new Set();
      const set = (next) => { state = next; for (const fn of [...listeners]) fn(); };
      const current = () => state.on && !!state.scope && toggle.getSnapshot().on && toggle.available() && state.scope === projectScope.getSnapshot();
      const reset = () => { read?.abort(); read = null; };
      const update = (data, offset) => {
        if (!Array.isArray(data?.jobs) || typeof data.more !== 'boolean') throw new Error('Invalid jobs response');
        const jobs = data.jobs.filter((j) => typeof j?.id === 'string' && j.workspaceId === state.scope && j.budget && Array.isArray(j.history));
        set({ on: true, scope: state.scope, offset, jobs, more: data.more, loaded: true });
      };
      async function load(offset = state.offset, background = false) {
        if (!current() || !panels.size || write || (read && background)) return;
        reset();
        const controller = read = new AbortController();
        if (!background) set({ ...state, loading: true, error: null });
        try {
          const response = await fetch(JOBS_ROUTE + '?workspaceId=' + encodeURIComponent(state.scope)
            + '&offset=' + offset + '&limit=' + JOBS_PAGE, { signal: controller.signal });
          const data = await response.json();
          if (!response.ok) throw new Error(data?.error ?? 'HTTP ' + response.status);
          if (read === controller) update(data, offset);
        } catch (error) {
          if (read === controller) set({ ...state, loading: false, error: String(error.message ?? error) });
        } finally { if (read === controller) read = null; }
      }
      const visible = () => {
        if (document.visibilityState === 'visible' && [...panels].some((el) => el.getClientRects().length)) load(state.offset, true);
      };
      const stop = () => {
        reset();
        panels.clear();
        if (timer === undefined) return;
        clearInterval(timer);
        timer = undefined;
        document.removeEventListener('visibilitychange', visible);
      };
      return {
        getSnapshot: () => state, enabled: () => state.on,
        subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
        start() {
          const change = () => {
            const scope = projectScope.getSnapshot();
            if (state.on && state.scope === scope) return;
            stop();
            set({ ...empty, on: true, scope, busy: !!write });
          };
          change();
          const off = projectScope.subscribe(change);
          return () => { off(); stop(); set(empty); };
        },
        mount(el) {
          if (!state.on || !state.scope || panels.has(el)) return;
          panels.add(el);
          if (panels.size === 1) {
            document.addEventListener('visibilitychange', visible);
            timer = setInterval(visible, 10000);
            load();
          }
          return () => {
            if (!panels.delete(el) || panels.size) return;
            stop();
            set({ ...empty, on: true, scope: state.scope, busy: !!write });
          };
        },
        select(id) { if (state.on && id !== state.scope) projectScope.set(id); },
        page(snapshot, delta) {
          if (state !== snapshot || state.loading || (delta === 1 && !state.more) || (delta === -1 && !state.offset)) return;
          if ([-1, 0, 1].includes(delta)) return load(state.offset + delta * JOBS_PAGE);
        },
        async act(snapshot, job, action) {
          if (!current() || !panels.size || write || state.loading || snapshot !== state || !state.jobs.includes(job)
              || job.workspaceId !== state.scope || !jobActions(job).includes(action)) return;
          reset();
          write = true;
          const pending = { ...state, busy: true, error: null };
          set(pending);
          try {
            const data = await hostJson(JOBS_ROUTE, { action, id: job.id, workspaceId: job.workspaceId });
            if (state === pending && !state.offset) update(data, 0);
          } catch (error) {
            if (state === pending) set({ ...state, busy: false, error: String(error.message ?? error) });
          } finally {
            write = false;
            // A POST returns page one. Reload if the user changed project or was on another page.
            if (state.busy) { set({ ...state, busy: false }); await load(); }
          }
        },
      };
    }

    const JOBS_CSS = `
[data-jobs]{color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:1.45;box-sizing:border-box;overflow:auto;overflow-wrap:anywhere;min-width:0;padding:12px;height:100%}
[data-jobs=board]{margin:0 20px 10px;padding:0 3px 4px;flex:0 1 auto;max-height:32vh;height:auto;min-height:40px}
[data-jobs] :is(header,footer,.cpj-row){display:flex;align-items:center;gap:6px 10px;flex-wrap:wrap}
[data-jobs] :is(header,footer){justify-content:space-between;padding:3px 0}
[data-jobs] :is(button,select){color:inherit;background:var(--dsw-alias-bg-layer-1);font:inherit;border:1px solid var(--dsw-alias-border-l2);min-height:30px;padding:4px 9px;border-radius:8px;cursor:pointer;max-width:100%}
[data-jobs] select{flex:1;min-width:110px}
[data-jobs] :is(button:enabled,summary):hover{background:var(--dsw-alias-interactive-bg-hover)}
[data-jobs] :focus-visible{outline:2px solid var(--dsw-alias-state-business-primary,#3768ce);outline-offset:2px}
[data-jobs] button:disabled{opacity:.55;cursor:default}
[data-jobs] :is([role=alert],button[data-job-action=cancel]){color:var(--dsw-alias-state-error-label,#b53737)}
[data-jobs] button[data-job-action=cancel]{margin-inline-start:auto;border-color:transparent}
[data-jobs] .cpj-list{display:grid;gap:8px;grid-template-columns:repeat(auto-fit,minmax(min(100%,295px),1fr));align-items:start;margin:6px 0}
[data-jobs] article{min-width:0;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-base);border-radius:12px;padding:10px 12px}
[data-jobs] :is(.cpj-meta,ol){font-size:12px;color:var(--dsw-alias-label-secondary);margin:5px 0}
[data-jobs] .cpj-state{border-radius:20px;padding:2px 8px;background:var(--dsw-alias-bg-module-platform);font-size:12px;font-weight:550}
[data-jobs] article:is([data-job-state=blocked],[data-job-state=failed]) .cpj-state{color:var(--dsw-alias-state-warn-label)}
[data-jobs] summary{cursor:pointer;padding:4px 0;color:var(--dsw-alias-state-business-primary);border-radius:4px}
[data-jobs] ol{padding-inline-start:18px}
[data-jobs] li+li{margin-top:5px}
[data-jobs] details+.cpj-row{margin-top:6px}
`;

    function JobActivity({ jobs, useWorkspaces, workspaces, compact, t }) {
      const h = React.createElement;
      const state = React.useSyncExternalStore(jobs.subscribe, jobs.getSnapshot);
      const items = useWorkspaces?.((s) => s.items) ?? workspaces?.items ?? [];
      const projects = new Map(items.map((w) => [w.workspaceId, w.title || w.path || w.workspaceId]));
      const valid = !!state.scope && projects.has(state.scope);
      const panel = React.useRef(null);
      React.useLayoutEffect(() => {
        if (state.on && valid && panel.current) return jobs.mount(panel.current);
      }, [jobs, state.on, state.scope, valid]);
      if (!state.on) return null;
      const label = (key) => t('jobs.' + key);
      const date = (ms) => new Date(ms).toLocaleString();
      const busy = !!(state.busy || state.loading);
      const rows = valid ? state.jobs : [];
      const button = (key, delta, disabled) => h('button', { type: 'button', 'data-jobs-page': key, disabled: busy || disabled,
        onClick: () => jobs.page(state, delta) }, label(key));
      const card = (j) => {
        const actions = jobActions(j);
        const attempts = label('attempts') + ' ' + j.attempts + '/' + j.budget.maxAttempts;
        return h('article', { key: j.id, 'data-job-id': j.id, 'data-job-state': j.state, 'aria-label': j.text || j.id },
          h('div', { className: 'cpj-row' }, h('span', { className: 'cpj-state' }, label(j.state)),
            h('strong', null, t('watchers.' + j.kind))),
          h('div', null, j.text || j.id),
          h('div', { className: 'cpj-meta' }, attempts, j.nextRun > 0 && j.reason !== 'paused' ? ' · ' + label('next') + ' ' + date(j.nextRun) : null),
          j.reason && j.reason !== j.state ? h('div', null, j.reason) : null,
          j.lastError ? h('div', { role: 'alert' }, j.lastError) : null,
          h('details', { 'data-job-history': j.id },
            h('summary', { onKeyDown: (e) => e.stopPropagation() }, label('history'), ' (', j.history.length, ')'),
            h('div', { className: 'cpj-meta' }, label('created'), ' ', date(j.createdAt), ' · ', label('deadline'), ' ', date(j.createdAt + j.budget.maxElapsedMs),
              j.approvalState !== 'none' ? ' · ' + label(j.approvalState) : null,
              j.budget.maxTokens != null && j.tokensReserved > 0 ? ' · ' + label('reserved') + ' ' + j.tokensReserved : null),
            h('ol', null, j.history.map((event, index) => h('li', { key: index },
              date(event.at), ' · ', label(event.state), ' · ', label('attempts'), ' ', event.attempt,
              event.reason && event.reason !== event.state ? ' · ' + event.reason : null, event.error ? ' · ' + event.error : null)))),
          actions.length ? h('div', { className: 'cpj-row' }, actions.map((action) => h('button', {
            key: action, type: 'button', 'data-job-action': action, disabled: busy,
            onClick: () => {
              if (!panel.current || state !== jobs.getSnapshot()) return;
              jobs.act(state, j, action);
            },
          }, label(action)))) : null);
      };
      return h('section', { 'data-jobs': compact ? 'board' : 'activity', ref: panel, 'aria-label': label('activity'), 'aria-busy': busy },
        h('style', null, JOBS_CSS),
        h('header', null, h('strong', null, label('activity')),
          !compact && h('select', { 'data-jobs-project': '', 'aria-label': t('board.projects'), value: state.scope,
            onChange: (e) => { if (!e.target.value || projects.has(e.target.value)) jobs.select(e.target.value); } },
            h('option', { value: '' }, t('board.allProjects')),
            !!state.scope && !valid && h('option', { value: state.scope, disabled: true }, t('projectPicker.empty')),
            items.map((w) => h('option', { key: w.workspaceId, value: w.workspaceId }, w.title && w.path ? w.title + ' · ' + w.path : projects.get(w.workspaceId)))),
          button('refresh', 0, !valid)),
        state.error && h('div', { role: 'alert' }, t('jobs.error', { error: state.error })),
        !valid ? h('div', { role: 'status', className: 'cpj-meta' }, state.scope ? t('projectPicker.empty') : label('choose'))
          : !rows.length && !state.error ? h('div', { role: 'status', className: 'cpj-meta' }, label(state.loaded ? 'empty' : 'loading')) : null,
        h('div', { key: state.scope, className: 'cpj-list' }, rows.map(card)),
        valid && (state.more || state.offset > 0) ? h('footer', null, button('previous', -1, !state.offset),
          h('span', { role: 'status' }, label('page'), ' ', 1 + state.offset / JOBS_PAGE), button('more', 1, !state.more)) : null);
    }

    function createWatchers() {
      const toggle = createMobile('/api/composer-plus.watchers');
      const empty = { rules: [], notices: [] };
      let state = empty;
      let active = false;
      let request;
      const listeners = new Set();
      const update = (next) => { state = next; for (const fn of listeners) fn(); };
      async function run(project, body, signal) {
        if (!active || signal?.aborted || (request && (!body || state.busy)) || !toggle.getSnapshot().on || toggle.getSnapshot().busy) return;
        if (body && (!project || (body.action === 'add' ? body.rule.workspaceId !== project
          : !['check', 'remove'].includes(body.action) || !state.rules.some((r) => r.id === body.id && r.workspaceId === project)))) return;
        // A user action supersedes a read, never another action.
        request?.abort();
        const controller = request = new AbortController();
        const cancel = () => {
          if (request === controller) request = null;
          controller.abort();
        };
        signal?.addEventListener('abort', cancel, { once: true });
        if (body) update({ ...state, busy: true, error: null });
        try {
          const response = await fetch('/api/composer-plus.watcher-rules', {
            signal: controller.signal, ...(body && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
          });
          const data = await response.json();
          if (!response.ok || !Array.isArray(data.rules) || !Array.isArray(data.notices)) throw new Error(data?.error ?? 'HTTP ' + response.status);
          if (request === controller) update({ rules: data.rules, notices: data.notices });
        } catch (error) {
          if (request === controller) update({ ...state, busy: false, error: String(error.message ?? error) });
        } finally {
          signal?.removeEventListener('abort', cancel);
          if (request === controller) request = null;
        }
      }
      return {
        ...toggle, run, rules: () => state,
        subscribeRules(fn) { listeners.add(fn); return () => listeners.delete(fn); },
        refresh: () => toggle.getSnapshot().busy ? Promise.resolve(toggle.getSnapshot()) : toggle.refresh(),
        setOn: (on) => toggle.getSnapshot().busy ? Promise.resolve(toggle.getSnapshot()) : toggle.post({ on }, { busy: true }),
        start() {
          active = true;
          run();
          return () => { active = false; request?.abort(); request = null; update(empty); };
        },
      };
    }

    const WATCHERS_CSS = `
[data-watchers] {
  --line: var(--dsw-alias-border-l2, var(--dsh-border, #8885));
  --ink: var(--dsw-alias-label-primary, var(--dsh-text, CanvasText));
  --muted: var(--dsw-alias-label-secondary, var(--dsh-text-secondary, GrayText));
  --accent: var(--dsw-alias-state-business-primary, #3768ce);
  --tint: color-mix(in srgb, var(--accent) 9%, transparent);
  --surface: var(--dsw-alias-bg-base, Canvas);
  color: var(--ink); height: 100%; min-width: 0; overflow: auto; overflow-wrap: anywhere;
  padding: 12px; font-size: 13px; line-height: 1.45; box-sizing: border-box; container-type: inline-size;
}
[data-watchers] * { box-sizing: border-box; min-width: 0; }
[data-watchers] :is(form,article,.cpw-feed) {
  border: 1px solid var(--line); background: var(--surface); padding: 12px; border-radius: 12px; margin-top: 12px;
}
[data-watchers] :is(form,article,label,.cpw-pair) { display: grid; gap: 10px; }
[data-watchers] .cpw-pair { grid-template-columns: repeat(2,minmax(0,1fr)); }
[data-watchers] fieldset { margin: 0; padding: 0; border: 0; }
[data-watchers] label { gap: 4px; color: var(--muted); font-weight: 500; font-size: 12px; }
[data-watchers] :is(.cpw-row,.cpw-opt) { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
[data-watchers] .cpw-project { align-items: end; }
[data-watchers] .cpw-project label { flex: 1 1 130px; }
[data-watchers] :is(button,select,input:where(:not([type=checkbox]))) {
  font: inherit; font-size: 13px; font-weight: 400; color: var(--ink); background: var(--surface);
  border: 1px solid var(--line); border-radius: 7px; padding: 5px 8px; min-height: 32px; max-width: 100%;
}
[data-watchers] :is(select,input:not([type=checkbox])) { width: 100%; }
[data-watchers] input::placeholder { color: var(--muted); }
[data-watchers] input[type=checkbox] { accent-color: var(--accent); margin: 0; }
[data-watchers] .cpw-opt { flex-wrap: nowrap; }
[data-watchers] button { cursor: pointer; font-weight: 550; padding-inline: 12px; }
[data-watchers] button:enabled:hover { background: var(--dsw-alias-interactive-bg-hover, #8882); }
[data-watchers] button[type=submit] { background: var(--ink); color: var(--dsw-alias-label-primary-foreground, var(--surface)); border-color: transparent; }
[data-watchers] button[type=submit]:enabled:hover { background: var(--ink); opacity: .87; }
[data-watchers] button:disabled { cursor: wait; opacity: .6; }
[data-watchers] :is(button,select,input):focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
[data-watchers] :is([role=alert],button[data-watcher-action=remove]) { color: var(--dsw-alias-state-error-label, #c14444); }
[data-watchers] button[data-watcher-action=remove] { margin-inline-start: auto; border-color: transparent; }
[data-watchers] button[data-watcher-action=check] { background: var(--tint); color: var(--accent); border-color: transparent; }
[data-watchers] :is(.cpw-hint,time,dt) { color: var(--muted); font-size: 12px; }
[data-watchers] .cpw-hint { margin: 7px 0 0; }
[data-watchers] .cpw-row strong { flex: 1 1 155px; font-weight: 600; }
[data-watchers] .cpw-used { color: var(--accent); background: var(--tint); padding: 2px 8px; font-size: 12px; border-radius: 99px; }
[data-watchers] dl { margin: 0; font-size: 12px; font-variant-numeric: tabular-nums; }
[data-watchers] dl div { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 2px 10px; padding-block: 2px; }
[data-watchers] dd { margin: 0; }
[data-watchers] .cpw-reason { border-inline-start: 3px solid var(--accent); padding-inline-start: 8px; }
[data-watchers] [data-watcher-notice] { padding-top: 8px; margin-top: 8px; border-top: 1px solid var(--line); }
[data-watchers] time { display: block; margin-top: 2px; }
@container (max-width: 305px) { [data-watchers] .cpw-pair { grid-template-columns: 1fr; } }
`;

    function WatchersTab({ watchers, useWorkspaces, t }) {
      const h = React.createElement;
      const items = useWorkspaces?.((s) => s.items) ?? [];
      const [project, select] = React.useState('');
      const [source, choose] = React.useState('workflow');
      const state = React.useSyncExternalStore(watchers.subscribeRules, watchers.rules);
      const scope = React.useRef(null);
      const workspaceId = items.some((w) => w.workspaceId === project) ? project : '';
      React.useLayoutEffect(() => {
        scope.current = workspaceId;
        return () => { scope.current = null; };
      }, [workspaceId]);
      const panel = React.useRef(null);
      React.useEffect(() => {
        const controller = new AbortController();
        const refresh = () => {
          if (document.visibilityState === 'visible' && panel.current?.getClientRects().length) {
            watchers.run(undefined, undefined, controller.signal);
          }
        };
        refresh();
        const timer = setInterval(refresh, 10000);
        document.addEventListener('visibilitychange', refresh);
        return () => {
          clearInterval(timer);
          document.removeEventListener('visibilitychange', refresh);
          controller.abort();
        };
      }, [watchers]);
      const label = (key) => t('watchers.' + key);
      const date = (ms) => ms ? new Date(ms).toLocaleString() : '—';
      const field = (name, control) => h('label', null, label(name), control);
      const input = (name, props) => field(name, h('input', { name, ...props }));
      const options = (name, values, props) => field(name, h('select', { name, ...props },
        values.map((value) => h('option', { key: value, value }, label(value)))));
      const range = { placeholder: 'HH:MM-HH:MM', pattern: '([01][0-9]|2[0-3]):[0-5][0-9]-([01][0-9]|2[0-3]):[0-5][0-9]' };
      const send = (body) => {
        if (workspaceId && scope.current === workspaceId) watchers.run(workspaceId, body);
      };
      const submit = (event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        if (data.get('source') !== source || (source === 'test' && !data.has('optIn'))) return;
        send({ action: 'add', rule: {
          workspaceId, source, condition: source === 'test' ? 'npm test' : source === 'main' ? '' : data.get('condition').trim(),
          action: data.get('action'), intervalMinutes: Number(data.get('intervalMinutes')), budget: Number(data.get('budget')),
          quiet: data.get('quiet'), window: data.get('window'), dedupeKey: data.get('dedupeKey').trim(),
        } });
      };
      const notices = state.notices.filter((n) => n.workspaceId === workspaceId);
      return h('section', { ref: panel, 'data-watchers': '', 'aria-label': t('feature.watchers'), 'aria-busy': !!state.busy },
        h('style', null, WATCHERS_CSS),
        h('div', { className: 'cpw-row cpw-project' },
          field('project', h('select', { name: 'workspaceId', value: workspaceId, disabled: !!state.busy,
            onChange: (e) => { scope.current = null; select(e.target.value); choose('workflow'); } },
            h('option', { value: '' }, label('choose')), items.map((w) => h('option', { key: w.workspaceId, value: w.workspaceId },
              w.title ? w.title + ' · ' + (w.path || w.workspaceId) : w.path || w.workspaceId)))),
          h('button', { type: 'button', disabled: !!state.busy, onClick: () => watchers.run() }, label('refresh'))),
        h('p', { className: 'cpw-hint' }, label('runningOnly')),
        state.error && h('p', { role: 'alert' }, state.error),
        workspaceId && h('fieldset', { key: workspaceId, disabled: !!state.busy },
          h('form', { onSubmit: submit, 'aria-label': label('add') },
            h('div', { className: 'cpw-pair' },
              options('source', ['workflow', 'issue', 'review', 'main', 'test', 'audit'], { value: source, onChange: (e) => choose(e.target.value) }),
              options('action', ['notify', 'task', 'plan'])),
            source !== 'main' && h('div', { key: source }, source === 'workflow' ? options('condition', ['failure', 'success', 'any'])
              : source === 'audit' ? options('condition', ['low', 'moderate', 'high', 'critical'])
              : source === 'issue' ? input('condition', { required: true, pattern: '(label|assignee):.*\\S.*', placeholder: 'label:NAME / assignee:NAME' })
              : source === 'review' ? input('condition', { pattern: '[1-9][0-9]{0,8}', placeholder: label('pr') })
              : h('label', { className: 'cpw-opt' }, h('input', { name: 'optIn', type: 'checkbox', required: true }), label('optIn'))),
            h('div', { className: 'cpw-pair' },
              input('intervalMinutes', { type: 'number', required: true, min: 5, max: 1440, defaultValue: 30 }),
              input('budget', { type: 'number', required: true, min: 1, max: 100, defaultValue: 1 }),
              input('quiet', range), input('window', range)),
            input('dedupeKey', { maxLength: 128 }), h('button', { type: 'submit' }, label('add'))),
          h('div', { 'aria-live': 'polite' }, state.rules.filter((r) => r.workspaceId === workspaceId).map((r) =>
            h('article', { key: r.id, 'data-watcher-rule': r.id },
              h('div', { className: 'cpw-row' },
                h('strong', null, label(r.source), r.condition && ' · ' + r.condition, ' → ', label(r.action)),
                h('span', { className: 'cpw-used' }, label('used'), ' ', r.used, '/', r.budget)),
              h('dl', null, ['lastCheck', 'nextCheck', 'lastAction'].map((key) =>
                h('div', { key }, h('dt', null, label(key)), h('dd', null, date(r[key]))))),
              r.reason && h('div', { className: 'cpw-reason' }, r.reason),
              r.error && h('div', { role: 'alert' }, r.error),
              h('div', { className: 'cpw-row' }, ['check', 'remove'].map((action) =>
                h('button', { key: action, type: 'button', 'data-watcher-action': action,
                  onClick: () => send({ action, id: r.id }) }, label(action))))))),
          notices.length > 0 && h('section', { className: 'cpw-feed', 'aria-label': label('notices') },
            h('strong', null, label('notices')),
            notices.map((n) => h('div', { key: n.id, 'data-watcher-notice': n.id }, n.text, h('time', null, date(n.at)))))));
    }

    // --- PDOS: Today and the task sheet -------------------------------------------------------
    // The Host keeps the task records; this half reads them and never writes a state itself.
    const PDOS_ROUTE = '/api/composer-plus.pdos';
    const CORVID_ROUTE = '/api/composer-plus.corvid-memory';
    const PDOS_TASKS_ROUTE = '/api/composer-plus.pdos-tasks';
    const PDOS_TASK_ROUTE = '/api/composer-plus.pdos-task';
    /** The groups of Today, in the order a person reads them: what waits for you first. */
    const PDOS_GROUPS = [
      { id: 'needs', statuses: ['WAITING_APPROVAL', 'WAITING_USER', 'FAILED', 'BLOCKED'], key: 'pdos.needsYou' },
      { id: 'ready', statuses: ['READY'], key: 'pdos.ready' },
      { id: 'running', statuses: ['RUNNING', 'VERIFYING'], key: 'pdos.running' },
    ];
    const PDOS_CSS = `
.cpd-today { margin: 0 20px 10px; border: 1px solid color-mix(in srgb, currentColor 22%, transparent); border-radius: 10px; padding: 10px 12px; font-size: 13px; }
.cpd-head { display: flex; align-items: center; gap: 10px; }
.cpd-head h2 { font-size: 13px; margin: 0; font-weight: 600; }
.cpd-count { color: color-mix(in srgb, currentColor 80%, transparent); font-size: 12px; }
.cpd-head button { margin-left: auto; }
.cpd-head button, .cpd-sheet button { font: inherit; font-size: 12px; color: inherit; background: transparent; border: 1px solid color-mix(in srgb, currentColor 30%, transparent); border-radius: 6px; padding: 3px 8px; cursor: pointer; }
.cpd-head button:hover, .cpd-sheet button:hover { background: color-mix(in srgb, currentColor 7%, transparent); }
.cpd-group { margin-top: 8px; }
.cpd-group h3 { font-size: 11px; text-transform: uppercase; letter-spacing: .04em; color: color-mix(in srgb, currentColor 80%, transparent); margin: 0 0 4px; font-weight: 600; }
.cpd-row { display: flex; gap: 8px; align-items: center; width: 100%; text-align: left; padding: 5px 8px; border-radius: 6px; background: transparent; border: 0; color: inherit; cursor: pointer; }
.cpd-row:hover, .cpd-row[data-active] { background: color-mix(in srgb, currentColor 7%, transparent); }
.cpd-row[data-active] { outline: 1px solid color-mix(in srgb, currentColor 60%, transparent); }
.cpd-row:focus-visible { outline: 2px solid currentColor; outline-offset: 1px; }
.cpd-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cpd-chip { flex: none; font-size: 11px; padding: 1px 6px; border-radius: 999px; border: 1px solid color-mix(in srgb, currentColor 22%, transparent); color: color-mix(in srgb, currentColor 80%, transparent); }
.cpd-empty { color: color-mix(in srgb, currentColor 80%, transparent); margin: 2px 0; font-size: 12px; }
.cpd-backdrop { position: fixed; inset: 0; background: #0008; display: flex; align-items: center; justify-content: center; z-index: 60; }
.cpd-sheet { width: min(560px, 92vw); max-height: 84vh; overflow: auto; background: var(--dsw-alias-bg-base, Canvas); color: var(--dsw-alias-label-primary, CanvasText); border: 1px solid color-mix(in srgb, currentColor 22%, transparent); border-radius: 12px; padding: 16px; font-size: 13px; }
.cpd-sheet h3 { margin: 0 0 6px; font-size: 15px; }
.cpd-sheet h4 { margin: 14px 0 4px; font-size: 11px; text-transform: uppercase; letter-spacing: .04em; color: color-mix(in srgb, currentColor 80%, transparent); }
.cpd-sheet ul { margin: 0; padding-left: 18px; }
.cpd-sheet li { margin: 2px 0; }
.cpd-close { float: right; }
.cpd-dim { color: color-mix(in srgb, currentColor 80%, transparent); }
`;
    /** Read store of the PDOS switch and task list. Each read has its own sequence number, so a slow list answer never
     * overwrites a newer task sheet (and the other way round). Nothing is written here: the Host owns the records. */
    function createPdos() {
      const sw = createMobile(PDOS_ROUTE);
      let state = { on: false, tasks: [], projects: [], rev: 0, loading: false, loaded: false, loadError: null, error: undefined, restart: undefined, detail: null, detailId: null, detailLoading: false, detailError: null };
      let listSeq = 0;
      let detailSeq = 0;
      const listeners = new Set();
      const set = (next) => { state = { ...state, ...next }; for (const fn of [...listeners]) fn(); return state; };
      const read = async (route, mine, isMine, apply, fail) => {
        try {
          const response = await fetch(route);
          const data = await response.json().catch(() => ({}));
          if (!response.ok) throw new Error(data?.error ?? `HTTP ${response.status}`);
          if (isMine(mine)) apply(data);
        } catch (error) {
          if (isMine(mine)) fail(String(error?.message ?? error));
        }
      };
      const load = () => {
        const mine = ++listSeq;
        const isMine = (n) => n === listSeq;
        set({ loading: true, loadError: null });
        return read(PDOS_TASKS_ROUTE, mine, isMine, (data) => set({ tasks: Array.isArray(data.tasks) ? data.tasks : [], projects: Array.isArray(data.projects) ? data.projects : [], rev: data.rev ?? 0, loading: false, loaded: true }), (message) => set({ loading: false, loadError: message }));
      };
      const openTask = (id) => {
        const mine = ++detailSeq;
        const isMine = (n) => n === detailSeq;
        set({ detail: null, detailId: id, detailLoading: true, detailError: null });
        return read(`${PDOS_TASK_ROUTE}?id=${encodeURIComponent(id)}`, mine, isMine, (data) => set({ detail: data, detailLoading: false }), (message) => set({ detailLoading: false, detailError: message }));
      };
      const closeTask = () => { if (state.detailId === null) return; detailSeq += 1; set({ detail: null, detailId: null, detailLoading: false, detailError: null }); };
      const refreshSwitch = async () => {
        await sw.refresh();
        const on = sw.getSnapshot().on === true;
        set({ on, error: sw.getSnapshot().error, restart: sw.getSnapshot().restart, switchError: sw.getSnapshot().error });
        if (on && !state.loaded && !state.loading) load();
        return sw.getSnapshot();
      };
      let off = null;
      return {
        getSnapshot: () => state,
        subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
        /** Follows the switch; a change turns the tasks on or off. Returns the unsubscribe of the feature. */
        start() {
          let torn = false;
          off = sw.subscribe(() => {
            const on = sw.getSnapshot().on === true;
            set({ on, error: sw.getSnapshot().error, restart: sw.getSnapshot().restart, switchError: sw.getSnapshot().error });
            if (on && !state.loaded && !state.loading) load();
          });
          return () => {
            if (torn) return;
            torn = true;
            off?.();
            off = null;
            listSeq += 1;
            detailSeq += 1;
            set({ on: false, loading: false, loaded: false, detail: null, detailId: null, detailLoading: false, detailError: null });
          };
        },
        refresh: load,
        refreshSwitch,
        openTask,
        closeTask,
        setOn: async (on) => {
          const snap = await sw.setOn(on);
          const nowOn = snap?.on === true;
          set({ on: nowOn, error: snap?.error, restart: snap?.restart, switchError: snap?.error });
          if (nowOn && !state.loaded && !state.loading) load();
          if (!nowOn) {
            listSeq += 1;
            detailSeq += 1;
            set({ loading: false, loaded: false, detail: null, detailId: null, detailLoading: false, detailError: null });
          }
          return snap;
        },
      };
    }
    /** The Today strip above the board columns: only what needs a person now. Read-only in this step. */
    const CORVID_OFF = Object.freeze({ on: false, available: false, pages: 0, lastIngestAt: null, lastError: null, ingesting: false });
    /** Damon virtual memory: the Host-kept switch (CORVID_ROUTE) plus its indexing status, polled while the
     *  feature runs. The panel row reads it; the Host does all indexing and routing work. */
    function createCorvidMemory() {
      const sw = createMobile(CORVID_ROUTE);
      let status = { available: false, pages: 0, lastIngestAt: null, lastError: null, ingesting: false };
      const listeners = new Set();
      let view; let timer = null;
      const emit = () => { view = undefined; for (const fn of [...listeners]) fn(); };
      const snapshot = () => ({ on: sw.getSnapshot().on === true, ...status });
      const refresh = async () => {
        try {
          const response = await fetch(CORVID_ROUTE);
          const data = await response.json().catch(() => ({}));
          if (response.ok) {
            status = { available: data.available === true, pages: Number(data.pages) || 0, lastIngestAt: data.lastIngestAt ?? null, lastError: data.lastError ?? null, ingesting: data.ingesting === true };
            if (typeof data.on === 'boolean') void sw.refresh(); // keep the switch store in step
          }
        } catch { /* the switch store below still answers */ }
        emit();
      };
      const offSw = sw.subscribe(emit);
      return {
        getSnapshot: () => (view ??= snapshot()),
        subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
        setOn: (on) => sw.setOn(on),
        refresh,
        async ingestNow() {
          try { await fetch(CORVID_ROUTE, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'ingestNow' }) }); } catch { /* the poll shows the state */ }
          await refresh();
        },
        start() {
          void sw.refresh(); void refresh();
          timer = setInterval(() => { void refresh(); }, 30000);
          timer?.unref?.(); // a number in the browser; keeps a Node test process exitable
          return () => { offSw(); if (timer !== null) clearInterval(timer); timer = null; };
        },
      };
    }

    function scopedPdosTasks(state, projectId, workspaces) {
      if (projectId === 'all') return state.tasks;
      const { ownerOf, byFolder, chatProject } = boardOwners(workspaces?.items ?? []);
      const selected = ownerOf.get(projectId);
      if (!selected) return [];
      // PDOS project IDs are separate from workspace IDs. All known ownership evidence must agree.
      const projects = new Map((state.projects ?? []).filter((p) => p.id).map((p) => [p.id, p]));
      return state.tasks.filter((task) => {
        const project = projects.get(task.projectId);
        const owners = new Set();
        for (const id of task.sessionIds ?? []) if (chatProject.has(id)) owners.add(chatProject.get(id));
        for (const id of [task.workspaceId, project?.workspaceId]) {
          if (id != null) owners.add(ownerOf.get(id)?.workspaceId);
        }
        for (const root of project?.roots ?? []) {
          if (typeof root !== 'string') continue;
          const path = folderOf(root);
          const workspace = byFolder.get(path);
          if (workspace === null) return false;
          if (workspace) owners.add(ownerOf.get(workspace.workspaceId).workspaceId);
        }
        return owners.size === 1 && owners.has(selected.workspaceId);
      });
    }
    function PdosToday({ watchers, pdos, t, openSession, board, projectId, workspaces }) {
      const h = React.createElement;
      const state = React.useSyncExternalStore(pdos.subscribe, pdos.getSnapshot);
      const [cursor, setCursor] = React.useState(0);
      const { notices } = React.useSyncExternalStore(watchers.subscribeRules, watchers.rules);
      const tasks = state.on ? scopedPdosTasks(state, projectId, workspaces) : [];
      const groups = PDOS_GROUPS.map((group) => ({ ...group, tasks: tasks.filter((task) => group.statuses.includes(task.status)).slice(0, 8) }));
      const rows = groups.flatMap((group) => group.tasks);
      const detailVisible = state.detailId !== null && tasks.some((task) => task.id === state.detailId)
        && (!state.detail || (state.detail.task?.id === state.detailId && scopedPdosTasks({ ...state, tasks: [state.detail.task] }, projectId, workspaces).length > 0));
      React.useLayoutEffect(() => {
        if (state.detailId !== null && !detailVisible && pdos.getSnapshot() === state) pdos.closeTask();
      }, [state, detailVisible]);
      const current = () => board.getSnapshot().project === projectId && pdos.getSnapshot() === state && state.on;
      // A workspace refresh can replace the rows without changing the count.
      const rowsRef = React.useRef(rows);
      rowsRef.current = rows;
      const waitingCount = tasks.filter((task) => PDOS_GROUPS[0].statuses.includes(task.status)).length;
      const runningCount = tasks.filter((task) => ['RUNNING', 'VERIFYING'].includes(task.status)).length;
      React.useEffect(() => { if (cursor >= rows.length) setCursor(0); }, [rows.length, cursor]);
      React.useEffect(() => {
        if (!state.on) return undefined; // the feature is off: it adds no listener
        const onKey = (event) => {
          if (!current()) return;
          if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.isComposing) return;
          const el = event.target instanceof Element ? event.target : null;
          if (state.detailId !== null) { if (event.key === 'Escape') { event.preventDefault(); pdos.closeTask(); } return; }
          if (el?.closest('input, textarea, select, button, [contenteditable=""], [contenteditable="true"], [role=dialog]')) return;
          const panel = board.getSnapshot();
          if (panel.projectsOpen || panel.answering || panel.removedOpen || panel.clearing || document.querySelector('[aria-modal="true"]')) return;
          const list = rowsRef.current;
          if (event.key === 'j' || event.key === 'J') { event.preventDefault(); setCursor((c) => Math.min(c + 1, Math.max(list.length - 1, 0))); }
          else if (event.key === 'k' || event.key === 'K') { event.preventDefault(); setCursor((c) => Math.max(c - 1, 0)); }
          else if (event.key === 'Enter' && list[cursor] !== undefined) { event.preventDefault(); pdos.openTask(list[cursor].id); }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
      }, [state, cursor, projectId]);
      if (!state.on) return null;
      const row = (task, index, group) => h('button', {
        key: task.id, type: 'button', className: 'cpd-row', 'data-cpd-row': task.id, 'data-active': index === cursor ? '' : undefined,
        onClick: () => current() && pdos.openTask(task.id), onFocus: () => setCursor(index),
      },
      h('span', { className: 'cpd-title' }, task.title),
      notices.some((n) => n.taskId === task.id && (projectId === 'all' || n.workspaceId === projectId)
        && (!task.workspaceId || n.workspaceId === task.workspaceId))
        ? h('span', { className: 'cpd-chip', 'data-watcher-task': task.id }, t('watchers.badge')) : null,
      h('span', { className: 'cpd-chip' }, t(group.key)));
      let index = -1;
      return h('section', { className: 'cpd-today', 'data-cpd-today': '', 'aria-label': t('pdos.title') },
        h('style', null, PDOS_CSS),
        h('div', { className: 'cpd-head' },
          h('h2', null, t('pdos.title')),
          h('span', { className: 'cpd-count', role: 'status' }, t('pdos.counts', { waiting: String(waitingCount), running: String(runningCount) })),
          h('button', { type: 'button', onClick: () => { pdos.refresh(); watchers.run(); } }, t('pdos.refresh'))),
        state.loadError !== null ? h('div', { className: 'cpd-empty', role: 'alert' }, t('pdos.loadFailed', { error: state.loadError })) : null,
        state.loading && !state.loaded ? h('div', { className: 'cpd-empty', role: 'status' }, t('pdos.loading')) : null,
        state.loaded && rows.length === 0 ? h('p', { className: 'cpd-empty' }, t('pdos.empty')) : null,
        groups.map((group) => h('div', { key: group.id, className: 'cpd-group', 'data-cpd-group': group.id },
          h('h3', null, t(group.key)),
          group.tasks.length === 0 ? null : group.tasks.map((task) => row(task, ++index, group)))),
        detailVisible ? h(PdosTaskSheet, { pdos, state, t, openSession: openSession && ((id) => { if (current()) openSession(id); }) }) : null);
    }
    /** One task: its state, acceptance criteria, chats and the last events. Esc or the backdrop closes it. */
    function PdosTaskSheet({ pdos, state, t, openSession }) {
      const h = React.createElement;
      const close = React.useRef(null);
      React.useEffect(() => {
        const opener = document.activeElement;
        close.current?.focus();
        // Esc or the backdrop closes the sheet: the focus goes back to the row that opened it.
        return () => { if (opener?.isConnected !== false && typeof opener?.focus === 'function') opener.focus(); };
      }, []);
      const trap = (event) => {
        if (event.key !== 'Tab') return;
        const nodes = [...event.currentTarget.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')];
        if (nodes.length === 0) return;
        const first = nodes[0]; const last = nodes[nodes.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      };
      const task = state.detail?.task;
      const events = state.detail?.events ?? [];
      const time = (ts) => (Number.isFinite(ts) ? new Date(ts).toLocaleTimeString(uiLocale()) : '');
      return h('div', { className: 'cpd-backdrop', onClick: (event) => { if (event.target === event.currentTarget) pdos.closeTask(); } },
        h('div', { className: 'cpd-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': state.detail?.task?.title ?? t('pdos.title'), 'data-cpd-sheet': '', onKeyDown: trap },
          h('button', { ref: close, type: 'button', className: 'cpd-close', onClick: () => pdos.closeTask() }, t('pdos.detail.close')),
          state.detailError !== null ? h('p', { role: 'alert' }, t('pdos.loadFailed', { error: state.detailError })) : null,
          state.detailLoading ? h('p', { className: 'cpd-dim' }, t('pdos.loading')) : null,
          task ? h('div', null,
            h('h3', null, task.title),
            h('p', { className: 'cpd-dim' }, `${task.id} · ${task.status}`),
            h('h4', null, t('pdos.detail.acceptance')),
            task.acceptance.length === 0 ? h('p', { className: 'cpd-dim' }, t('pdos.noAcceptance')) : h('ul', null, task.acceptance.map((item) => h('li', { key: item }, item))),
            h('h4', null, t('pdos.detail.chats')),
            task.sessionIds.length === 0 ? h('p', { className: 'cpd-dim' }, t('pdos.noChats')) : h('ul', null, task.sessionIds.map((id) => h('li', { key: id },
              openSession === undefined ? id : h('button', { type: 'button', onClick: () => openSession(id) }, t('pdos.openChat'))))),
            h('h4', null, t('pdos.detail.evidence')),
            task.verificationResult === null || task.verificationResult === undefined ? h('p', { className: 'cpd-dim' }, t('pdos.noEvidence'))
              : h('ul', null, (task.verificationResult.checks ?? []).map((check, i) => h('li', { key: `${check.name}-${i}` }, `${check.name}: ${check.result}${check.exitCode === undefined ? '' : ` (${check.exitCode})`}`))),
            h('h4', null, t('pdos.detail.timeline')),
            events.length === 0 ? h('p', { className: 'cpd-dim' }, t('pdos.noEvents'))
              : h('ul', null, events.slice(-12).map((event) => h('li', { key: event.id }, `${time(event.ts)} · ${event.type}`)))) : null));
    }

    /** New task: dsh's own New session in `project` (undefined: dsh picks, as its global New session). dsh's
     * `startSession(workspaceId)` opens a blank chat (a new one, or the project's blank chat that it reuses) as the main
     * view and leaves the board; the promise gives that chat's id once dsh's list shows it in the main view. It rejects
     * after 15 s (no chat opened).
     * ponytail: `startSession` and the `mainView` retention are dsh-internal (0.2.0-rc.2 and 0.2.1-rc.2); without them New
     * task shows its reason and the board stays. Upgrade when dsh gives a "new chat opened" event. */
    function openBoardTask(uiWorkspace, list, project, wait = 15000) {
      if (typeof uiWorkspace?.startSession !== 'function' || list?.subscribe === undefined) return Promise.reject(new Error('this dsh has no New session'));
      // A blank chat already in the main view (the user is on a new chat) is not the new one; dsh can retain both a moment.
      const opened = (skip) => Object.values(list.getSnapshot()?.byId ?? {}).find((s) => s?.blank === true && s.id !== skip && (s.retainedBy?.mainView ?? 0) > 0)?.id;
      const before = opened();
      return new Promise((resolve, reject) => {
        let done = false; let timer; let off = () => {};
        const end = (fn) => { if (done) return; done = true; clearTimeout(timer); off(); fn(); };
        const check = () => { const id = opened(before); if (id !== undefined) end(() => resolve(id)); };
        timer = setTimeout(() => end(() => reject(new Error('the new chat did not open'))), wait);
        off = list.subscribe(check);
        try { uiWorkspace.startSession(project); } catch (error) { end(() => reject(error)); return; }
        check();
      });
    }
    /** The new task's chat leaves blank (its first message went, from dsh's composer): `back()` opens the board again. */
    function watchBoardTask(board, list, back) {
      if (list?.subscribe === undefined) return () => {};
      const check = () => {
        const task = board.getSnapshot().task;
        const s = task === null ? undefined : list.getSnapshot()?.byId?.[task];
        if (s !== undefined && s.blank === false && board.sent(task)) { try { back(); } catch { /* the board row is still in the sidebar */ } }
      };
      return list.subscribe(check);
    }

    /** The board's own unread chats (`board.fresh`). dsh gives no green dot to a chat that finishes while it is the open
     * chat, also when a panel covers it, so a New task that finishes behind the board would leave Doing unseen. A chat
     * that finishes (running → idle) while it is dsh's open chat and a panel (`panelInfo.activePanelId`) covers it is
     * unread for the board until you see it: it is the open chat with no panel over it (a card click, the sidebar), it
     * runs again, or it goes. In memory only, like dsh's dots.
     * ponytail: `retainedBy.mainView` (dsh's own isMain rule) and `layout.panelInfo` are dsh-internal (0.2.0-rc.2 and
     * 0.2.1-rc.2); without `panelInfo` nothing is added, and Done shows only dsh's own green dots. */
    function watchFresh(board, status, list, panelInfo) {
      if (status?.subscribe === undefined || list?.subscribe === undefined || panelInfo?.subscribe === undefined) return () => {};
      const isMain = (id) => (list.getSnapshot()?.byId?.[id]?.retainedBy?.mainView ?? 0) > 0;
      const runs = (id) => (status.getSnapshot()?.get?.(id)?.running ?? list.getSnapshot()?.byId?.[id]?.running) === true;
      let last = new Map();
      const check = () => {
        const byId = list.getSnapshot()?.byId ?? {};
        const covered = panelInfo.getSnapshot()?.activePanelId != null;
        const add = []; const now = new Map();
        for (const id of Object.keys(byId)) {
          const running = runs(id);
          now.set(id, running);
          if (last.get(id) === true && !running && covered && isMain(id)) add.push(id);
        }
        last = now;
        const drop = [...board.getSnapshot().fresh].filter((id) => byId[id] === undefined || runs(id) || (!covered && isMain(id)));
        if (add.length > 0 || drop.length > 0) board.setFresh(add, drop);
      };
      check();
      const offs = [status.subscribe(check), list.subscribe(check), panelInfo.subscribe(check)];
      return () => { for (const off of offs) off(); };
    }

    /** Assistant: one lasting chat that the Host makes in ~/Assistant (its tools, approval and instructions are Host-side).
     * The left sidebar row (under Task board) opens it. dsh's sidebar rows select a main panel, so the row's panel only
     * asks the Host for the chat and opens it; dsh then closes the panel by itself (`openSession` shows the chat). The
     * panel shows "Opening…", or the reason and Try again. One open at a time, from every entry point (the store checks). */
    const ASSISTANT_ROUTE = '/api/composer-plus.assistant';
    const ASSISTANT_SWITCH_ROUTE = '/api/composer-plus.assistant-switch';
    const ASSISTANT_PANEL_ID = 'composer-plus-assistant';
    /** The assistant's name: the same in every UI language (the Host's ASSISTANT_NAME), and no setting changes it. */
    const ASSISTANT_NAME = 'Damon';
    /** Resolves when dsh's chat list (`ctx.sessions.list`) has the chat `id`, or after `wait` ms (then dsh's openSession
     * gives its reason). A dsh without the list resolves at once. */
    function listedChat(list, id, wait = 15000) {
      if (list?.subscribe === undefined || list.getSnapshot()?.byId?.[id] !== undefined) return Promise.resolve();
      return new Promise((resolve) => {
        let off = () => {};
        const end = () => { clearTimeout(timer); off(); resolve(); };
        const timer = setTimeout(end, wait);
        off = list.subscribe(() => { if (list.getSnapshot()?.byId?.[id] !== undefined) end(); });
      });
    }
    function createAssistant(onOpen, known = () => null, listed = () => Promise.resolve()) {
      let state = { status: 'idle' };
      const listeners = new Set();
      const set = (next) => { state = next; for (const fn of [...listeners]) fn(); };
      let run = 0; // the open that runs; reset() ends it (it then opens nothing and keeps the reset state)
      return {
        getSnapshot: () => state,
        subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
        /** Asks the Host for the chat (it makes one when there is none) and opens it with `openSession(id)`. The state keeps
         * the id of the chat that it opened last (`sessionId`: the welcome card shows only in that chat). A chat that the
         * client already knows (`known()`: the Host's assistant-status, or the last open) opens at once, as a sidebar row
         * does; the Host's answer then only opens another chat when it made a new one (the known one was deleted). After a
         * page reload dsh lists its chats a moment after the plugins start, and its openSession refuses a chat that it does
         * not list yet: the Host's answer then opens the chat when `listed(id)` says that dsh lists it. */
        async open(openSession) {
          const now = typeof state.sessionId === 'string' ? state.sessionId : known();
          let shown = false;
          if (typeof now === 'string') { try { openSession(now); shown = true; } catch { /* not listed yet: see below */ } }
          if (state.status === 'opening') return;
          const { sessionId } = state;
          const mine = ++run;
          set({ status: 'opening', sessionId });
          try {
            const response = await fetch(ASSISTANT_ROUTE);
            if (mine !== run) return;
            if (response.status === 404) { set({ status: 'error', restart: true, sessionId }); return; }
            const data = await response.json().catch(() => ({}));
            if (mine !== run) return;
            if (!response.ok || typeof data?.sessionId !== 'string') throw new Error(data?.error ?? `HTTP ${response.status}`);
            onOpen?.(data.sessionId);
            if (data.sessionId !== now || !shown) {
              try { openSession(data.sessionId); } catch { await listed(data.sessionId); if (mine !== run) return; openSession(data.sessionId); }
            }
            set({ status: 'idle', sessionId: data.sessionId });
          } catch (error) { if (mine === run) set({ status: 'error', error: String(error?.message ?? error), sessionId }); }
        },
        reset: () => { run++; set({ status: 'idle' }); },
      };
    }
    const AssistantIcon = ({ size = 16 }) => React.createElement('svg', { width: size, height: size, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true },
      React.createElement('path', { d: 'M2.25 7.25c0-2.76 2.46-4.5 5.25-4.5 1 0 1.93.2 2.72.57M13.6 6.2c.1.34.15.69.15 1.05 0 2.76-2.46 4.5-5.25 4.5-.66 0-1.3-.09-1.9-.27L3 12.75l.86-2.3C2.86 9.62 2.25 8.5 2.25 7.25Z' }),
      React.createElement('path', { d: 'M12.5 1.75v2.5M11.25 3h2.5' }));
    /** Assistant apart from chats: the assistant chat's id from the Host (`assistant-status`; it never makes a chat). Read at
     * start, when the Assistant row opens a chat, and while the feature is on. The newest answer wins. */
    const ASSISTANT_STATUS_ROUTE = '/api/composer-plus.assistant-status';
    const ASSISTANT_FREE_ROUTE = '/api/composer-plus.assistant-free';
    /** Assistant callouts: the Host keeps the switch and the prompt rule; the client draws the boxes. */
    const CALLOUTS_ROUTE = '/api/composer-plus.assistant-callouts';
    const ASSISTANT_NOTIFY_ROUTE = '/api/composer-plus.assistant-notify';
    const ASSISTANT_NOTIFY_CHAT_ROUTE = '/api/composer-plus.assistant-notify-chat';
    /** The Damon chat's id from the last page, in this browser. `seat` gives it until the first answer of this page: a page
     * reload with Damon open draws the reply cards and the status panel at once, not the chat first (Furkan, 2026-12-23).
     * Only the seats of these two read `seat`; every other feature waits for the Host's answer (`getSnapshot`). Another
     * answer corrects it. */
    const ASSISTANT_ID_KEY = 'dsh-composer-plus.assistant-chat-id';
    function createAssistantStatus() {
      let id = null; let seq = 0; let hint = null;
      let has; // whether there is a Damon chat, from the newest good answer; undefined before it (an error answer is none)
      try { hint = localStorage.getItem(ASSISTANT_ID_KEY) || null; } catch { /* storage blocked: no hint */ }
      let saved = hint;
      const listeners = new Set();
      const subscribe = (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
      const take = (next, save = true) => {
        if (save && next !== saved) { saved = next; try { if (next === null) localStorage.removeItem(ASSISTANT_ID_KEY); else localStorage.setItem(ASSISTANT_ID_KEY, next); } catch { /* storage blocked: this page only */ } }
        const first = save && has === undefined;
        if (save) has = next !== null;
        if (next === id && hint === null && !first) return;
        id = next; hint = null;
        for (const fn of [...listeners]) fn();
      };
      const pending = new Map(); // the read of this run: five features start (and see a switch change) together
      return {
        getSnapshot: () => id,
        has: () => has,
        subscribe,
        seat: { subscribe, getSnapshot: () => id ?? hint },
        set(next) { seq += 1; take(next); },
        refresh: () => freshRead(pending, '', async () => {
          const mine = ++seq;
          try {
            const response = await fetch(ASSISTANT_STATUS_ROUTE);
            const data = response.ok ? await response.json() : { sessionId: null };
            const next = typeof data?.sessionId === 'string' ? data.sessionId : null;
            if (mine === seq) take(next, response.ok); // an error answer (HTTP 5xx) is no answer: the saved id stays
          } catch { /* keep the last answer */ }
          return id;
        }),
      };
    }
    /** New Damon chat (a button of the status panel): the Host makes a new Damon chat that continues the work, moves the
     * to-do list, the summary and the scheduled tasks to it and archives this one. The dialog asks first. One request at a
     * time from every entry point (button, Enter, double click; the Host also refuses a second one from another window).
     * `done(id, old)` gets the new chat's id and the old one's. */
    const RENEW_ROUTE = '/api/composer-plus.assistant-renew';
    function createRenew(done = () => {}, post = (body) => fetch(RENEW_ROUTE, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })) {
      let state = { sessionId: null, busy: false, error: null };
      const listeners = new Set();
      const set = (patch) => { state = { ...state, ...patch }; for (const fn of [...listeners]) fn(); };
      return {
        getSnapshot: () => state,
        subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
        /** Open the dialog for the Damon chat `sessionId`; ignored while a request runs. */
        ask: (sessionId) => { if (!state.busy) set({ sessionId, error: null }); },
        close: () => { if (!state.busy) set({ sessionId: null, error: null }); },
        async confirm() {
          const { sessionId } = state;
          if (state.busy || sessionId === null) return false;
          set({ busy: true, error: null });
          try {
            const response = await post({ sessionId });
            const data = await response.json().catch(() => ({}));
            if (response.status === 404 && data?.error === undefined) throw new Error('restart dsh to load the new Composer Plus');
            if (!response.ok || typeof data?.sessionId !== 'string') throw new Error(data?.error ?? `HTTP ${response.status}`);
            set({ busy: false, sessionId: null });
            done(data.sessionId, sessionId);
            return true;
          } catch (error) { set({ busy: false, error: String(error?.message ?? error) }); return false; }
        },
      };
    }
    function RenewDialog({ renew, sessionId, t }) {
      const state = React.useSyncExternalStore(renew.subscribe, renew.getSnapshot);
      if (state.sessionId !== sessionId) return null;
      return React.createElement(primitives.Modal, {
        open: true,
        onClose: renew.close,
        closeLabel: t('deleteChat.cancel'),
        title: t('renew.title'),
        description: t('renew.description'),
        footer: React.createElement(React.Fragment, null,
          React.createElement(primitives.Button, { variant: 'outline', disabled: state.busy, onClick: renew.close }, t('deleteChat.cancel')),
          React.createElement(primitives.Button, { variant: 'outline', disabled: state.busy, 'aria-busy': state.busy, 'data-composer-plus-renew-confirm': '', onClick: () => { renew.confirm(); } }, t('renew.confirm'))),
      }, state.busy ? React.createElement('div', { role: 'status', style: { fontSize: 13 } }, t('renew.pending')) : null,
      state.error === null ? null : React.createElement('div', { role: 'alert', style: { fontSize: 13, color: 'var(--dsw-alias-state-error-label,#d92d20)' } }, t('renew.failed', { error: state.error })));
    }
    /** The assistant chat's state for its sidebar row: `projectStatus()` of that one chat (its subagent topics count as
     * running) and whether it is the open chat. */
    function assistantState(id, list, statuses, archived) {
      if (typeof id !== 'string' || list === undefined || statuses === undefined) return null;
      return projectStatus([id], { ...list, byId: { ...list.byId, [id]: list.byId?.[id] ?? { blank: false } } }, statuses, archived ?? new Set());
    }
    /** Narrow store selectors of the Assistant row and Assistant apart (see runningIdsKey): one text with only the chats and
     * the fields that they read, so a status change of another chat renders nothing. JSON's key list drops the other fields. */
    const assistantIdsOf = (list, id) => (typeof id === 'string' ? [id, ...(list?.projectionsBySession?.[id]?.values?.subagentCatalog ?? []).map((c) => c.id)] : []);
    const assistantListKey = (list, ids, fields) => (list === undefined ? '' : JSON.stringify(ids.map((k) => [k, list.byId?.[k] ?? null]), fields));
    const assistantStatusKey = (statuses, ids) => (statuses === undefined ? '' : JSON.stringify(ids.map((k) => [k, statuses.get(k) ?? null]), ['running', 'completionUnread', 'pendingInteraction', 'kind']));
    const assistantWorkspacesKey = (ws, id) => JSON.stringify({ items: (ws?.items ?? []).filter((item) => item.sessionIds?.includes(id)), archivedSessionIds: ws?.archivedSessionIds ?? [] }, ['items', 'workspaceId', 'sessionIds', 'archivedSessionIds']);
    const byIdOfKey = (key) => Object.fromEntries(JSON.parse(key).filter(([, v]) => v !== null));
    /** The sidebar rule: dsh's rows of the assistant chat, and the section of a project that holds no other shown chat, are
     * hidden. Search results stay (dsh's search list has no `--dsh-workspace-indent` section and no `_flatList` class).
     * ponytail: dsh has no hidden-chat flag; the rows are found by dsh's `data-row-key` and the sections by its
     * `--dsh-workspace-indent` style (the same as Active in the last 2 hours). If dsh changes either, the row shows again.
     * Upgrade when dsh lets a plugin hide a chat. */
    function assistantApartCss(id, workspaces, list, archived) {
      if (typeof id !== 'string') return '';
      const row = `[data-row-key=${JSON.stringify(`session:${id}`)}]`;
      const rules = [`[style*="--dsh-workspace-indent"] > ${row}`, `[style*="--dsh-workspace-indent"] > :has(> ${row})`,
        `${FLAT_LIST} > ${row}`, `${FLAT_LIST} > :has(> ${row})`, `[role="tree"]:not([class*="_searchTree"]) > ${row}`];
      const shown = (sid) => sid !== id && list?.byId?.[sid] !== undefined && !list.byId[sid].blank && list.byId[sid].origin !== 'subagent' && !archived.has(sid);
      for (const item of workspaces?.items ?? []) {
        if (!item.sessionIds?.includes(id) || item.sessionIds.some(shown)) continue;
        const head = `[data-row-key=${JSON.stringify(`workspace:${item.workspaceId}`)}]`;
        // Pin project's top copy of this project goes too.
        rules.push(`[style*="--dsh-workspace-indent"]:has(> ${head}, > * > ${head})`, `[${PIN_COPY}=${JSON.stringify(item.workspaceId)}]`);
      }
      return `${rules.join(',\n')} { display: none !important; }`;
    }
    /** The Assistant row's glyph with Assistant apart from chats: dsh's own state dot (running, waiting for you in orange,
     * a new reply in green) at the row's right end, where a project row shows its status, and the state as the row's
     * description for screen readers. In the collapsed rail (dsh gives size 18) the row has no end: the dot sits on the icon.
     * shortcut: dsh's panel row has no trailing slot, so the dot goes into a seat that this glyph adds at the end of its
     * row button (as the project rows' status does); without that button the dot stays on the icon. */
    function AssistantApartIcon({ size = 16, active, status, useSessions, useSessionStatus, useWorkspaces, usePanelInfo, t }) {
      const id = React.useSyncExternalStore(status.subscribe, status.getSnapshot);
      // Only the assistant chat and its subagents (the row is always drawn; the whole lists change with every chat's status).
      const listKey = useSessions?.((s) => assistantListKey(s, assistantIdsOf(s, id), ['blank', 'origin', 'running', 'retainedBy', 'mainView'])) ?? '';
      const ids = React.useMemo(() => (listKey === '' ? [] : JSON.parse(listKey).map(([k]) => k)), [listKey]);
      const statusKey = useSessionStatus?.((s) => assistantStatusKey(s, ids)) ?? '';
      const archived = useWorkspaces?.((s) => s?.archivedSessionIds);
      const conversation = usePanelInfo?.((info) => info.activePanelId == null) ?? false;
      const list = React.useMemo(() => (listKey === '' ? undefined : { byId: byIdOfKey(listKey), projectionsBySession: { [id]: { values: { subagentCatalog: ids.slice(1).map((k) => ({ id: k })) } } } }), [id, listKey]);
      const state = assistantState(id, list, statusKey === '' ? undefined : new Map(JSON.parse(statusKey)), new Set(archived ?? []));
      // The assistant chat is the open chat: its row has no list row any more, so the Assistant row shows it as open.
      const open = !active && conversation && typeof id === 'string' && (list?.byId?.[id]?.retainedBy?.mainView ?? 0) > 0;
      const label = state === null ? '' : t(state.state === 'warning' ? 'assistantApart.waiting' : state.state === 'done' ? 'assistantApart.done' : 'assistantApart.running');
      const ref = React.useRef(null);
      React.useLayoutEffect(() => {
        const button = ref.current?.closest('button');
        if (button == null) return undefined;
        if (label === '') button.removeAttribute('aria-description'); else button.setAttribute('aria-description', label);
        if (open) { button.setAttribute('aria-current', 'page'); button.style.backgroundColor = 'var(--dsw-alias-interactive-bg-hover)'; button.style.color = 'var(--dsw-alias-label-primary)'; }
        return () => {
          button.removeAttribute('aria-description');
          if (open) { button.removeAttribute('aria-current'); button.style.backgroundColor = ''; button.style.color = ''; }
        };
      }, [label, open]);
      const rail = size === 18;
      const [seat, setSeat] = React.useState(null);
      React.useLayoutEffect(() => {
        const button = ref.current?.closest('button');
        if (button == null || rail || createPortal === undefined) return undefined;
        const next = document.createElement('span');
        next.setAttribute('data-composer-plus-assistant-dot', '');
        next.setAttribute('aria-hidden', 'true');
        // order: last even when dsh adds the label after it (collapse and expand); margin: the row's right end.
        next.style.cssText = 'display:inline-flex;align-items:center;flex:none;margin-left:auto;order:1';
        // dsh 0.2.2-rc.2 keeps room for its pin button at the right of a wide panel row (more padding on the right). The
        // Damon row has no pin button (KEEP_PINNED_CSS): the dot goes into that room, where a project row shows its status.
        const style = globalThis.getComputedStyle?.(button);
        const room = parseFloat(style?.paddingRight) - parseFloat(style?.paddingLeft);
        if (room > 0) next.style.marginRight = `${-room}px`;
        button.append(next); setSeat(next);
        return () => { next.remove(); setSeat(null); };
      }, [rail]);
      const dot = state === null || primitives.StateDot === undefined ? null : React.createElement(primitives.StateDot, { state: state.state });
      return React.createElement('span', { ref, 'data-composer-plus-assistant-state': state?.state ?? 'idle', 'data-open': open ? 'true' : undefined, title: label || undefined,
        style: { position: 'relative', display: 'inline-flex' } },
        React.createElement(AssistantIcon, { size }),
        dot === null ? null : seat !== null ? createPortal(React.createElement('span', { title: label, style: { display: 'inline-flex' } }, dot), seat)
          : React.createElement('span', { 'aria-hidden': true, style: { position: 'absolute', right: -4, top: -4, display: 'inline-flex' } }, dot));
    }
    /** A boolean store; `on()` sets it and returns the disposer that clears it. With `key`, `set(true)` keeps it in this
     * browser's storage (per device). */
    function createFlag(key, initial = false) {
      let value = initial; const listeners = new Set();
      if (key !== undefined) { try { value = localStorage.getItem(key) === '1'; } catch { value = false; } }
      const set = (next) => {
        if (key !== undefined) { try { if (next) localStorage.setItem(key, '1'); else localStorage.removeItem?.(key); } catch { /* storage blocked: this run only */ } }
        if (next !== value) { value = next; for (const fn of [...listeners]) fn(); }
      };
      return { getSnapshot: () => value, subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; }, on: () => { set(true); return () => set(false); }, set };
    }
    /** The Damon row always stays in the sidebar. dsh 0.2.2-rc.2 and later draw an Unpin button at the right end of each
     * panel row except Plugins (`canUnpin`) and keep the choice in memory only (`createPanelPins`), so a page reload or a
     * dsh restart already shows the row again. dsh has no option to keep one row: this rule hides the button in the row
     * that holds this glyph's style (the `<style>` element is the marker). It goes with the row (Assistant off).
     * ponytail: the row is found by dsh's class names (`_panelEntry`, `_panelUnpin`); if dsh renames them, the button shows
     * again. Upgrade when dsh lets a panel registration opt out of unpinning. */
    const KEEP_PINNED_CSS = '[class*="_panelEntry"]:has(style[data-composer-plus-assistant-row]) [class*="_panelUnpin"]{display:none!important}';
    /** The Assistant row's glyph: the plain icon, or with Assistant apart from chats its state dot; and the rule above. */
    function AssistantRowIcon(props) {
      const apart = React.useSyncExternalStore(props.apart.subscribe, props.apart.getSnapshot);
      return React.createElement(React.Fragment, null, React.createElement('style', { 'data-composer-plus-assistant-row': '' }, KEEP_PINNED_CSS),
        apart ? React.createElement(AssistantApartIcon, props) : React.createElement(AssistantIcon, { size: props.size }));
    }
    /** Hides the assistant chat's rows (see assistantApartCss) while the feature is on. */
    function AssistantApart({ status, useSessions, useWorkspaces }) {
      const id = React.useSyncExternalStore(status.subscribe, status.getSnapshot);
      // Only the projects that hold the assistant chat, and blank/origin of their chats.
      const wsKey = useWorkspaces((s) => assistantWorkspacesKey(s, id));
      const workspaces = React.useMemo(() => JSON.parse(wsKey), [wsKey]);
      const listKey = useSessions((s) => assistantListKey(s, workspaces.items.flatMap((item) => item.sessionIds), ['blank', 'origin']));
      const css = assistantApartCss(id, workspaces, listKey === '' ? undefined : { byId: byIdOfKey(listKey) }, new Set(workspaces.archivedSessionIds));
      return css === '' ? null : React.createElement('style', { 'data-composer-plus-assistant-apart': '' }, css);
    }
    /** Assistant messages only: in the assistant chat, dsh's process rows (tool calls, thinking, step groups, the
     * "Completed in" control) are hidden; your messages, the replies, errors, cards and the composer stay.
     * ponytail: dsh has no per-chat display mode. The rows are found by dsh's chat markup (`data-chat-flow-kind`,
     * `data-turn-process-member`, `data-chat-group-key`) inside `data-conversation-session`; if dsh changes it, the rows show
     * again. Upgrade when dsh lets a chat pick its work-details mode. */
    function assistantChatCss(id, quiet = [], answers = [], quietTails = []) {
      if (typeof id !== 'string') return '';
      const chat = `[data-conversation-session=${JSON.stringify(id)}]`;
      return [`${chat} [data-chat-flow-kind="turn-process"]`, `${chat} [data-chat-flow-kind="tool-call"]`, `${chat} [data-chat-group-key]`,
        `${chat} [data-chat-flow-kind="reasoning"]`, `${chat} [data-turn-process-member]:not([data-chat-flow-kind="assistant-step"])`,
        `${chat} [data-chat-flow-kind="assistant-step"][data-chat-group-part="reasoning"]`].join(',\n') + ' { display: none !important; }'
        + (quiet.length === 0 ? '' : `\n${quiet.map((key) => `${chat} [data-chat-node-key=${JSON.stringify(key)}]`).join(',\n')} { height: 0 !important; margin: 0 !important; overflow: hidden !important; visibility: hidden !important; }`)
        // A quiet turn's tail keeps its Approve and option buttons; only its Copy/time row (dsh's MessageIconActions, the
        // child with data-clock) goes, as it belongs to the hidden reply.
        + (quietTails.length === 0 ? '' : `\n${quietTails.map((turn) => `${chat} [data-turn-tail=${JSON.stringify(String(turn))}] > [data-clock]`).join(',\n')} { display: none !important; }`)
        // dsh folds these with hidden="until-found" (content-visibility: hidden) and a fade (inline height and opacity).
        + (answers.length === 0 ? '' : `\n${answers.map((key) => `${chat} [data-chat-node-key=${JSON.stringify(key)}]:not([data-chat-group-part="reasoning"])`).join(',\n')} { content-visibility: visible !important; height: auto !important; opacity: 1 !important; }`);
    }
    /** The rows that relay a subagent to the assistant chat: its message (send_message, dsh's "Task message received") and
     * dsh's notice that it ended ("Subtask status updated"), drawn as a turn trigger or a context row. The assistant's own
     * reply tells the result, so these rows only repeat it; the process flow and the log keep them. Found by the source
     * of dsh's chat node (`nodes` of uiConversation's chat target), hidden by its `data-chat-node-key`. They keep a box of
     * height 0 (not display: none): dsh's turn navigator jumps to the first row of a turn, and in a turn that a subagent
     * woke that row is the notice. */
    const SUBAGENT_SOURCES = ['agent-message', 'subagent-settled'];
    const subagentRowKeys = (chat) => [...(chat?.nodes?.values?.() ?? [])]
      .filter((n) => (n?.kind === 'turn-trigger' || n?.kind === 'context') && SUBAGENT_SOURCES.includes(n.data?.source?.kind)).map((n) => n.key);
    /** The replies that answered an input before a later step of the same turn: a step with reply content and no tool call
     * (it would have ended the turn) when a subagent's message or a finished notice came mid-turn and woke a next step. dsh
     * folds every reply but the turn's last one into the turn's process (always in 0.2.0-0.2.1, with foldedReplies: final in
     * 0.2.2), and this view hides the control that opens it, so the answer would go. Their rows are shown again.
     * ponytail: CSS only; the shown row keeps dsh's hidden="until-found", so the tools that skip [hidden] (dsh's text
     * selection, Quote reply, Find in chat) skip it too. Upgrade when dsh lets a plugin keep a turn's replies open. */
    const replyBlock = (b) => b?.kind !== 'reasoning' && b?.kind !== 'tool-call' && (b?.kind !== 'text' || String(b.text ?? '').trim() !== '');
    /** A reply that is only `[quiet]` (any case, spaces trimmed): the assistant's "nothing to say" for routine news (dsh
     * refuses an empty reply; the Host's quietTurn and Tether's botLines use the same rule). Its row is hidden like a
     * subagent row: the log and the push rules keep it. While it streams, dsh can show it for a moment. A step's text
     * counts also when the step has a tool call (dsh's default foldedReplies: all shows that text), as in the Host's
     * quietRun and Tether's transcript; this view hides the tool call anyway. */
    /** The text rule of a quiet reply (index.js quietReply, Tether's quietReply; one table: test/fixtures/quiet-replies.json). */
    const quietText = (text) => /^\[quiet\]$/i.test(String(text ?? '').trim());
    const quietStep = (n) => n?.kind === 'assistant-step' && Array.isArray(n.data?.blocks)
      && quietText(answerText(n.data.blocks)); // a repeated text block counts once (answerText)
    const quietRowKeys = (chat) => [...(chat?.nodes?.values?.() ?? [])].filter(quietStep).map((n) => n.key);
    const hasText = (n) => n.data.blocks.some((b) => b?.kind === 'text' && String(b.text ?? '').trim() !== '');
    /** The quiet turns of the drawn window (their numbers as text): each step with text is quiet (quietStep), and there is
     * at least one. The Host's quietRun has the same rule (also for a text sent with a tool call; test/quiet-replies.test.mjs
     * runs both on one table). No trace of such a turn stays: its rows, its news note, its place in the 8-turn cap.
     * `hidden` (node keys; only AssistantChatView's cap and news note): a step with one of these keys counts as quiet too
     * (hushedRowKeys). The Host's quietRun does not know them (docs/features.json assistantChatView). */
    const quietTurnSet = (chat, hidden) => {
      const quiet = new Map(); // turn → each of its steps with text is quiet
      for (const n of chat?.nodes?.values?.() ?? []) {
        if (n?.kind !== 'assistant-step' || !Array.isArray(n.data?.blocks) || !hasText(n)) continue;
        quiet.set(String(n.data.turn), (quiet.get(String(n.data.turn)) ?? true) && (quietStep(n) || hidden?.has(n.key) === true));
      }
      return new Set([...quiet].filter(([, q]) => q).map(([turn]) => turn));
    };
    /** The Host's Assistant news note (its context or trigger row, by dsh's node location) of a quiet turn (quietTurnSet). A
     * news turn with any other text keeps its note. */
    const newsRowKeys = (chat, quiet = quietTurnSet(chat)) => [...(chat?.nodes?.values?.() ?? [])]
      .filter((n) => (n?.kind === 'context' || n?.kind === 'turn-trigger') && n.data?.source?.kind === 'composer-plus-assistant-news'
        && quiet.has(String(n.location?.turn?.turn))).map((n) => n.key);
    /** The ended turns whose closing answer is only `[quiet]` (2026-11-27): dsh's turn tail (made at `turn/end`, dsh
     * dsh-client-ui-chat turn-tail.ts `tailData`) names the turn's last step with text as `closing`. Its tail hides the
     * Copy/time row of that `[quiet]` (quietTails); with a denied call, its texts next to a tool call show
     * (deniedQuietTurns). A running turn is not one: its real answer can still come. */
    const hushedTurns = (chat) => {
      const nodes = [...(chat?.nodes?.values?.() ?? [])]; const bySeq = new Map(); const out = new Set();
      for (const n of nodes) if (n?.kind === 'assistant-step' && Number.isSafeInteger(n.data?.finalNode?.seq)) bySeq.set(n.data.finalNode.seq, n);
      for (const n of nodes) if (n?.kind === 'turn-tail' && quietStep(bySeq.get(n.data?.closing?.finalNode?.seq))) out.add(n.data.turn);
      return out;
    };
    /** A tool result that Auto review denied: dsh's own text (dsh-experimental-auto-review `denied()`, dsh-tools
     * `Error: ${reason}`) or the auto-review-agent-first plugin's. The same rule as index.js AUTO_DENIED and Tether's
     * autoDenied (test/fixtures/quiet-replies.json `hushed`). */
    const AUTO_DENIED = /^Error: Auto review (?:denied this tool call|rejected tool ")/;
    /** turn → seq of the first denied result, for the hushed turns (hushedTurns) with a denied call (reviews 3 and 4): a
     * text sent with a tool call after it is for you (the denial). The text of the denied call's own step comes before its
     * result ("I gave it to a subagent"), so it stays hidden, as in a hushed turn without a denial. dsh's tool-call node
     * holds the call's result as its `root` (kind `tool-result`, `seq`, the message `content`) and the turn in its location
     * (dsh 0.2.0-0.2.2). */
    const deniedQuietTurns = (chat, hushed) => {
      const out = new Map();
      if (hushed.size === 0) return out;
      for (const n of chat?.nodes?.values?.() ?? []) {
        const r = n?.kind === 'tool-call' ? n.data?.root : undefined; const turn = n?.location?.turn?.turn;
        if (r?.kind !== 'tool-result' || !hushed.has(turn) || !Array.isArray(r.content) || !(r.seq < (out.get(turn) ?? Infinity))) continue;
        if (AUTO_DENIED.test(r.content.map((b) => (b?.type === 'text' ? String(b.text ?? '') : '')).join(''))) out.set(turn, r.seq);
      }
      return out;
    };
    /** A result line (2026-11-27, Furkan: "kalın başlıklı sonuç metni kart olsun"): a text whose first line starts bold, the
     * first line of the reply form. Tether's resultText (one table: test/fixtures/quiet-replies.json `hushed`).
     * ponytail: bold is the only mark, so a bold progress note ("**Alt ajana verdim.**" with a tool call, against the prompt's
     * small-task rule) is a card too; such a card gives no Tether push (damonPushWords: the turn's last text is `[quiet]`).
     * Upgrade: a result mark of its own in the reply form, if Furkan wants these apart. */
    const resultText = (text) => /^\s*(\*\*|__)(?=\S)(.+?)(?<=\S)\1/.test(String(text ?? ''));
    /** The texts sent with a tool call that a hushed turn (hushedTurns) shows: one after the turn's first denied result
     * (deniedQuietTurns), or a result line (resultText). `(n, text) => boolean` for a step node and its text. */
    const hushedShown = (chat, hushed = hushedTurns(chat)) => {
      const denied = deniedQuietTurns(chat, hushed);
      return (n, text) => hushed.has(n.data.turn) && (n.data.finalNode?.seq > denied.get(n.data.turn) || resultText(text));
    };
    /** The texts sent with a tool call in a hushed turn that are no card (Furkan, 2026-11-27: "sessiz turda Damon sohbetindeki
     * 'alt ajana verdim' gibi ara satırlar da gizlensin"): dsh's default foldedReplies: all draws each of them. The denial
     * line and a result line (hushedShown) and a text that asks you (asksYou) stay, as their cards do; after the turn's end
     * Tether's botLines shows the same lines (one table: test/fixtures/quiet-replies.json `hushed`). A running turn is not
     * hushed: its rows show until it ends (Furkan, 2026-11-27). Tether hides them already while the turn runs
     * (tether/FEATURES.md, gaps). */
    const hushedRowKeys = (chat, hushed = hushedTurns(chat)) => {
      if (hushed.size === 0) return [];
      const shown = hushedShown(chat, hushed);
      return [...(chat?.nodes?.values?.() ?? [])].filter((n) => n?.kind === 'assistant-step' && Array.isArray(n.data?.blocks) && hushed.has(n.data.turn)
        && n.data.blocks.some((b) => b?.kind === 'tool-call') && hasText(n) && !quietStep(n) && !shown(n, answerText(n.data.blocks)) && !asksYou(answerText(n.data.blocks))).map((n) => n.key);
    };
    /** Also a text sent with a tool call that a hushed turn shows (hushedShown). */
    const answerRowKeys = (chat) => {
      const steps = [...(chat?.nodes?.values?.() ?? [])].filter((n) => n?.kind === 'assistant-step' && Array.isArray(n.data?.blocks));
      const last = new Map(); for (const n of steps) last.set(n.data.turn, Math.max(last.get(n.data.turn) ?? -Infinity, n.data.step));
      const shown = hushedShown(chat);
      return steps.filter((n) => n.data.step < last.get(n.data.turn) && n.data.blocks.some(replyBlock)
        && (!n.data.blocks.some((b) => b?.kind === 'tool-call') || shown(n, answerText(n.data.blocks))) && !quietStep(n)).map((n) => n.key);
    };
    /** The assistant chat shows only its newest ASSISTANT_TURNS turns at first: the older rows that dsh drew (its window
     * can hold many turns of a long assistant chat) get `display: none`, and a button above the rows shows them all. The
     * rows are found as dsh's chat view finds them (the children of its `conversation.chat.flow` slot, a `display:
     * contents` wrapper in the `data-chat-flow` column, else the column) by their `data-chat-turn` (each row and step group
     * has it, in turn order); dsh's own "Load earlier" shows again when every drawn row is shown. ponytail: one rule per
     * hidden turn number (not per row); if dsh renames the attribute, every row shows.
     * dsh's "Load earlier" row is also its history edge: dsh 0.2.2-rc.2 loads the next older page by itself while that
     * row's bottom is less than two chat heights above the chat's top. With `display: none` its box is at 0, so dsh loaded
     * every page of a long assistant chat behind the cap after a scroll or a selection (100,000 hidden elements: each
     * right-click, key and paint then waited for their styles). So the row stays out of sight far above the chat, and dsh
     * loads nothing while the cap is on. ponytail: found by dsh's `_older` class; upgrade when dsh can pause history loading. */
    const ASSISTANT_TURNS = 8;
    const ASSISTANT_EARLIER_ATTR = 'data-composer-plus-assistant-earlier';
    /** The turns that count for the cap: a quiet turn (quietTurnSet, also a hushed turn whose every text is hidden) shows
     * nothing, so it does not take a place of the 8. */
    const cappedTurns = (turns, quiet) => turns.filter((turn) => !quiet.has(String(turn)));
    function assistantCapCss(id, turns, quiet = new Set(), keep = ASSISTANT_TURNS) {
      const counted = cappedTurns(turns, quiet);
      if (typeof id !== 'string' || counted.length <= keep) return '';
      const chat = `[data-conversation-session=${JSON.stringify(id)}] [data-chat-flow]`;
      const hide = turns.filter((turn) => turn < counted[counted.length - keep]);
      return `${hide.flatMap((turn) => [`${chat} > ${FLOW_SLOT} > [data-chat-turn="${turn}"]`, `${chat} > [data-chat-turn="${turn}"]`]).join(',\n')} { display: none !important; }\n`
        + `${chat} > [class*="_older"] { position: absolute !important; top: -100000px !important; visibility: hidden !important; }`;
    }
    const FLOW_SLOT = '[data-slot="conversation.chat.flow"]';
    /** dsh's turn rail (TurnNavigator, dsh 0.2.0+): a `nav` (CSS module class `…_frame`) with a mark per turn and, while one
     * is pointed at, a tooltip with the turn's prompt and its turnOutline response: the turn's last text, `[quiet]` for a
     * quiet turn. A tooltip whose response line is quiet is hidden (quietRail). */
    const TURN_RAIL = 'nav[class*="_frame"]';
    /** Hides the rail tooltip of `nav` while its response line (its second child) is only `[quiet]`; shows it again else.
     * ponytail: an inline style on dsh's tooltip, set in the MutationObserver callback, before the browser paints dsh's
     * change, so `[quiet]` never shows. The turn's mark line stays (it has no text). Upgrade when dsh lets a plugin filter
     * the rail. */
    function quietRail(nav) {
      const tip = nav?.querySelector(':scope > [role="tooltip"]');
      if (tip == null) return;
      const quiet = quietText(tip.children[1]?.textContent ?? '');
      if ((tip.style.display === 'none') !== quiet) tip.style.display = quiet ? 'none' : '';
    }
    /** The sorted, distinct turn numbers of the rows that dsh drew in the open assistant chat. */
    const drawnTurns = (flow) => {
      const rows = (flow?.querySelector(`:scope > ${FLOW_SLOT}`) ?? flow)?.querySelectorAll(':scope > [data-chat-turn]') ?? [];
      return [...new Set([...rows].map((row) => Number(row.getAttribute('data-chat-turn'))).filter(Number.isSafeInteger))].sort((a, b) => a - b);
    };
    /** The first row of the open assistant chat on screen, its top and the chat's scroll box: the place that Show earlier
     * messages keeps. The turns that it shows go above this row: without a correction the browser keeps no place at the
     * top of the box, and dsh moves a chat that follows its end to the newest message. */
    const shownRow = (flow) => {
      const scroller = flow?.closest('[data-conversation-scroll]') ?? flow?.parentElement;
      if (scroller == null) return null;
      const top = scroller.getBoundingClientRect().top;
      for (const row of (flow.querySelector(`:scope > ${FLOW_SLOT}`) ?? flow).querySelectorAll(':scope > [data-chat-turn]')) {
        const box = row.getBoundingClientRect();
        if (box.height > 0 && box.bottom > top) return { row, top: box.top, scroller };
      }
      return null;
    };
    function AssistantChatView({ status, chatOf, t }) {
      const id = React.useSyncExternalStore(status.subscribe, status.getSnapshot);
      const [turns, setTurns] = React.useState([]);
      const [all, setAll] = React.useState(null); // the chat whose earlier turns the user showed
      const kept = React.useRef(null); // shownRow at the click on Show earlier messages
      const [flow, setFlow] = React.useState(null);
      const [quiet, setQuiet] = React.useState([]); // node keys of the subagent rows and the `[quiet]` replies (quietRowKeys)
      const [answers, setAnswers] = React.useState([]); // node keys of the folded answers (answerRowKeys)
      const [quietTails, setQuietTails] = React.useState([]); // ended turns whose closing reply is quiet: no Copy/time row (hushedTurns)
      const [quietTurns, setQuietTurns] = React.useState([]); // turns whose every text is quiet or hidden (quietTurnSet, hushedRowKeys)
      const [rail, setRail] = React.useState(null); // dsh's turn rail of the chat (TURN_RAIL)

      React.useEffect(() => {
        if (typeof id !== 'string') return undefined;
        const scan = () => {
          const next = document.querySelector(`[data-conversation-session=${JSON.stringify(id)}] [data-chat-flow]`);
          setFlow((prev) => (prev === next ? prev : next));
          const nav = document.querySelector(`[data-conversation-session=${JSON.stringify(id)}] ${TURN_RAIL}`);
          setRail((prev) => (prev === nav ? prev : nav));
          const drawn = drawnTurns(next);
          setTurns((prev) => (prev.length === drawn.length && prev.every((x, i) => x === drawn[i]) ? prev : drawn));
        };
        scan();
        return watchBody(scan); // a new or replaced chat column (the shared watcher skips the changes inside it)
      }, [id]);
      // Rows inside the column: a new turn or older rows. Only element changes count (a streamed reply changes text).
      React.useEffect(() => {
        if (flow === null || typeof MutationObserver === 'undefined') return undefined;
        let timer = 0;
        const rescan = () => { timer = 0; const drawn = drawnTurns(flow); setTurns((prev) => (prev.length === drawn.length && prev.every((x, i) => x === drawn[i]) ? prev : drawn)); };
        const observer = new MutationObserver((records) => { if (timer === 0 && records.some(changesElements)) timer = setTimeout(rescan, CHAT_ROWS_MS); });
        observer.observe(flow, { childList: true, subtree: true });
        return () => { observer.disconnect(); clearTimeout(timer); };
      }, [flow]);
      // dsh's turn rail: a tooltip that says only `[quiet]` is hidden (quietRail). Its text changes in place when the pointer
      // moves to another mark, so the small rail is watched with its text.
      React.useEffect(() => {
        if (rail === null || typeof MutationObserver === 'undefined') return undefined;
        quietRail(rail);
        const observer = new MutationObserver(() => quietRail(rail));
        observer.observe(rail, { childList: true, subtree: true, characterData: true });
        return () => { observer.disconnect(); const tip = rail.querySelector(':scope > [role="tooltip"]'); if (tip != null) tip.style.display = ''; };
      }, [rail]);
      // The subagent rows of the open assistant chat: read from dsh's chat nodes at each change of the chat (a new row
      // comes with its node, so it is hidden when it is drawn). ponytail: one pass over the drawn window's nodes per change.
      React.useEffect(() => {
        let source; try { source = typeof id === 'string' && flow !== null ? chatOf?.(id) : undefined; } catch { source = undefined; }
        const same = (keys) => (prev) => (prev.length === keys.length && prev.every((k, i) => k === keys[i]) ? prev : keys);
        if (source === undefined) { setQuiet(same([])); setAnswers(same([])); setQuietTails(same([])); setQuietTurns(same([])); return undefined; }
        const read = () => {
          const chat = source.getSnapshot(); const hushed = hushedTurns(chat); const hushedRows = hushedRowKeys(chat, hushed);
          const turnsQuiet = quietTurnSet(chat, new Set(hushedRows)); // also a hushed turn whose every text is hidden
          setQuiet(same([...subagentRowKeys(chat), ...quietRowKeys(chat), ...newsRowKeys(chat, turnsQuiet), ...hushedRows])); setAnswers(same(answerRowKeys(chat)));
          setQuietTails(same([...hushed])); setQuietTurns(same([...turnsQuiet].sort()));
        };
        read();
        return source.subscribe(read);
      }, [id, flow, chatOf]);
      // Each new chat column (the chat opened again, or another assistant chat) starts with the cap again.
      React.useEffect(() => { setAll(null); }, [id, flow]);
      const quietSet = new Set(quietTurns);
      const counted = cappedTurns(turns, quietSet).length; // a quiet turn takes no place of the 8
      const capped = all !== id && counted > ASSISTANT_TURNS;
      // The button's seat: in dsh's row column right before its rows, so it sits above the shown rows.
      const [seat, setSeat] = React.useState(null);
      React.useLayoutEffect(() => {
        if (!capped || flow === null || createPortal === undefined) return undefined;
        const next = document.createElement('div');
        next.setAttribute(ASSISTANT_EARLIER_ATTR, '');
        next.style.cssText = 'display:flex;justify-content:center;padding:8px 0';
        const rows = flow.querySelector(`:scope > ${FLOW_SLOT}`);
        if (rows !== null) rows.before(next); else flow.prepend(next);
        setSeat(next);
        return () => { next.remove(); setSeat(null); };
      }, [capped, flow]);
      // After the click, the earlier turns show (this commit's style): put the row that was on screen back at its place.
      // A chat that followed its end stays at its end (the write lands there, and dsh keeps following).
      // ponytail: when the newest turns fit on the screen (no scroll range), the row moves down by the empty room below
      // the chat's end, as a browser cannot scroll past it; it stays on screen. Upgrade: a dsh paging hook for plugins.
      React.useLayoutEffect(() => {
        const place = kept.current; kept.current = null;
        if (capped || place === null || !place.row.isConnected) return;
        const moved = place.row.getBoundingClientRect().top - place.top;
        if (Math.abs(moved) > 0.5) place.scroller.scrollTop += moved;
      }, [capped]);
      const css = assistantChatCss(id, quiet, answers, quietTails) + (capped ? `\n${assistantCapCss(id, turns, quietSet)}` : '');
      const hidden = capped ? counted - ASSISTANT_TURNS : 0;
      const button = seat === null || !capped ? null : createPortal(React.createElement(primitives.Button ?? 'button', { type: 'button', variant: 'outline', size: 'sm',
        'data-composer-plus-assistant-earlier-button': String(hidden), onClick: () => { kept.current = shownRow(flow); setAll(id); } }, t('assistantChatView.earlier', { count: String(hidden) })), seat);
      return css === '' ? null : React.createElement(React.Fragment, null, React.createElement('style', { 'data-composer-plus-assistant-chat': '' }, css), button);
    }
    /** Assistant callouts: in the assistant chat, an answer's blockquote whose first line is a marker (`[!PROBLEM]` and the
     * other CALLOUT_KINDS, in any case) shows as a colored box with its label, and `[!DETAILS] <summary>` as a section that
     * stays closed until you open it. The Host's prompt rule (installAssistantBot) tells the assistant to write them. A
     * marker is plain Markdown, so a viewer without this feature (another chat, Tether, an older copy, GitHub) shows a
     * plain quote that starts with its marker. The summary of `[!DETAILS]` is plain text (the prompt rule): it is read from
     * the first text of the line, so Markdown in it would cut it. dsh draws the quote; this only marks it: two attributes and CSS (the label
     * is the box's ::before), the marker taken out of the first text, and one native button per details section. A
     * details body stays hidden while it streams in, so the page does not move.
     * ponytail: found through dsh's markup (a blockquote in `[data-chat-flow-kind="assistant-step"]` of the assistant
     * chat's `[data-conversation-session]`, the first text of its first `<p>`); if dsh changes it, the boxes show as plain
     * quotes. Upgrade when dsh's Markdown has alerts or a slot for them. */
    const CALLOUT_KINDS = ['result', 'problem', 'approval', 'questions', 'important', 'running', 'details'];
    const CALLOUT_MARK = new RegExp(`^\\[!(${CALLOUT_KINDS.join('|')})\\](?=[ \\t\\n]|$)`, 'i');
    /** The box that a quote's first text starts with: `{ kind, title, rest }`, or undefined. `title` is the rest of a
     * `[!DETAILS]` line (its summary); `rest` is the text after the marker (for `[!DETAILS]`, after the summary line). */
    function calloutOf(text) {
      const value = String(text ?? '');
      const mark = CALLOUT_MARK.exec(value);
      if (mark === null) return undefined;
      const kind = mark[1].toLowerCase();
      const after = value.slice(mark[0].length);
      if (kind !== 'details') return { kind, title: '', rest: after.replace(/^[ \t]*\n?/, '') };
      const end = after.indexOf('\n');
      return { kind, title: (end < 0 ? after : after.slice(0, end)).trim(), rest: end < 0 ? '' : after.slice(end + 1) };
    }
    /** GitHub alert spellings in a reply card use an existing callout label and color (no new interface string):
     * Note uses notes.field, Tip uses advisor.card.title, Warning and Caution use the Important label. */
    const REPLY_CALLOUT_KIND = { note: 'note', tip: 'tip', warning: 'important', caution: 'important' };
    const REPLY_CALLOUT_MARK = new RegExp(`^\\[!(note|tip|warning|caution)\\](?=[ \\t\\n]|$)`, 'i');
    function replyCalloutOf(text) {
      const value = String(text ?? '');
      const mark = REPLY_CALLOUT_MARK.exec(value);
      if (mark === null) return undefined;
      return { kind: REPLY_CALLOUT_KIND[mark[1].toLowerCase()], rest: value.slice(mark[0].length).replace(/^[ \t]*\n?/, '') };
    }
    /** dsh's theme colors (light and dark); the label mixes the box color with the text color, so it reads in both. */
    const CALLOUTS_CSS = `blockquote[data-cp-callout]{--cp-co:var(--dsw-alias-label-tertiary,#8a8f98);margin:12px 0 0;padding:8px 12px;border-left:3px solid var(--cp-co);border-radius:6px;background:color-mix(in srgb,var(--cp-co) 9%,transparent)}
blockquote[data-cp-callout]::before{content:attr(data-cp-label);display:block;margin-bottom:2px;font-size:var(--dsh-content-font-size-secondary,13px);font-weight:600;line-height:20px;color:color-mix(in srgb,var(--cp-co) 55%,var(--dsw-alias-label-primary,currentColor))}
blockquote[data-cp-callout]>p{margin:6px 0}
blockquote[data-cp-callout]>:where(ul,ol,pre){margin:6px 0}
blockquote[data-cp-callout]>:last-child{margin-bottom:0}
blockquote[data-cp-callout]>[data-cp-co-empty]{display:none}
blockquote[data-cp-callout="result"]{--cp-co:var(--dsw-alias-state-success-primary,#16a34a)}
blockquote[data-cp-callout="problem"]{--cp-co:var(--dsw-alias-state-error-primary,#d92d20)}
blockquote[data-cp-callout="approval"]{--cp-co:var(--dsw-alias-state-business-primary,#3b6cf6)}
blockquote[data-cp-callout="questions"]{--cp-co:#8250df}
[data-ds-dark-theme] blockquote[data-cp-callout="questions"]{--cp-co:#a371f7}
blockquote[data-cp-callout="important"]{--cp-co:var(--dsw-alias-state-warn-primary,#f59e0b)}
blockquote[data-cp-callout="running"]{--cp-co:var(--dsw-alias-label-secondary,#6b7280)}
blockquote[data-cp-callout="details"]{--cp-co:var(--dsw-alias-border-l3,rgba(127,127,127,.35));padding:0;border:.5px solid var(--cp-co);background:transparent}
blockquote[data-cp-callout="details"]::before{content:none}
blockquote[data-cp-callout="details"]>:not(.cp-co-toggle){margin-left:12px;margin-right:12px}
blockquote[data-cp-callout="details"][data-cp-open="true"]{padding-bottom:8px}
blockquote[data-cp-callout="details"][data-cp-open="false"]>:not(.cp-co-toggle){display:none}
.cp-co-toggle{display:flex;align-items:center;gap:8px;width:100%;padding:6px 12px;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-weight:600;text-align:left;overflow-wrap:anywhere;cursor:pointer}
.cp-co-toggle:hover,.cp-co-toggle:focus-visible{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.12))}
.cp-co-toggle:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary,#3b6cf6);outline-offset:-2px}
.cp-co-toggle::before{content:'';flex-shrink:0;border-style:solid;border-width:4px 0 4px 6px;border-color:transparent transparent transparent currentColor}
.cp-co-toggle[aria-expanded="true"]::before{transform:rotate(90deg)}`;
    /** Marks the boxes in `root` (the assistant chat's rows) now and at each change (`labels`: kind → label) and returns the
     * disposer, which puts each quote back as dsh drew it. When dsh writes a text again (a streamed answer) or draws a new
     * quote, that quote is marked again before the browser paints it: a MutationObserver callback runs before the next
     * frame, and it reads only the quotes that the change touched. The whole chat is read at most once per CHAT_ROWS_MS. */
    const CALLOUT_QUOTES = '[data-chat-flow-kind="assistant-step"] blockquote';
    function decorateCallouts(root, labels) {
      const marks = new Map(); // quote → { node, original, stripped, p, button }
      const firstText = (quote) => {
        const p = [...quote.children].find((el) => !el.classList.contains('cp-co-toggle'));
        return p?.tagName === 'P' && p.firstChild?.nodeType === 3 ? { p, node: p.firstChild } : undefined;
      };
      const undo = (quote, mark) => {
        quote.removeAttribute('data-cp-callout'); quote.removeAttribute('data-cp-label'); quote.removeAttribute('data-cp-open');
        mark.p.removeAttribute('data-cp-co-empty');
        mark.button?.remove();
        if (mark.node.nodeValue === mark.stripped) mark.node.nodeValue = mark.original;
      };
      const one = (quote) => {
        if (quote.closest('[data-markdown-variant]') !== null) return; // thinking (dsh's compact Markdown)
        let mark = marks.get(quote);
        const first = firstText(quote);
        if (mark === undefined || first?.node !== mark.node || first.node.nodeValue !== mark.stripped) {
          const found = first === undefined ? undefined : calloutOf(first.node.nodeValue);
          if (found === undefined) { if (mark !== undefined) { undo(quote, mark); marks.delete(quote); } return; }
          if (mark !== undefined && mark.node !== first.node) { undo(quote, mark); mark = undefined; }
          const original = first.node.nodeValue;
          first.node.nodeValue = found.rest;
          quote.setAttribute('data-cp-callout', found.kind);
          quote.setAttribute('data-cp-label', labels[found.kind]);
          let button = mark?.button;
          if (found.kind === 'details') {
            if (button === undefined) {
              const made = document.createElement('button');
              made.type = 'button'; made.className = 'cp-co-toggle'; made.setAttribute('aria-expanded', 'false');
              made.addEventListener('click', () => {
                const open = quote.getAttribute('data-cp-open') !== 'true';
                quote.setAttribute('data-cp-open', String(open)); made.setAttribute('aria-expanded', String(open));
              });
              quote.setAttribute('data-cp-open', 'false');
              button = made;
            }
            button.textContent = found.title || labels.details;
            if (quote.firstChild !== button) quote.prepend(button);
          } else if (button !== undefined) { button.remove(); button = undefined; quote.removeAttribute('data-cp-open'); }
          mark = { node: first.node, original, stripped: found.rest, p: first.p, button };
          marks.set(quote, mark);
        }
        // A marker alone on its line leaves an empty paragraph; dsh can add to it while the answer streams.
        mark.p.toggleAttribute('data-cp-co-empty', mark.p.children.length === 0 && mark.p.textContent.trim() === '');
      };
      const all = throttleRows(() => {
        for (const quote of [...marks.keys()]) if (!quote.isConnected) marks.delete(quote);
        for (const quote of root.querySelectorAll(CALLOUT_QUOTES)) one(quote);
      });
      // A streamed answer changes the chat many times a second: each change marks the quotes that it touched at once (no
      // marker shows, a closed section stays closed), and the whole chat is read on the next frame, then at most once
      // per CHAT_ROWS_MS.
      const observer = typeof MutationObserver === 'undefined' ? undefined : new MutationObserver((records) => {
        const quotes = new Set();
        for (const record of records) {
          const at = record.target?.nodeType === 1 ? record.target : record.target?.parentElement;
          const quote = at?.closest('blockquote');
          if (quote != null) quotes.add(quote);
          for (const node of record.addedNodes ?? []) {
            if (node.nodeType !== 1) continue;
            if (node.tagName === 'BLOCKQUOTE') quotes.add(node);
            for (const inner of node.querySelectorAll('blockquote')) quotes.add(inner);
          }
        }
        for (const quote of quotes) if (quote.isConnected && quote.matches(CALLOUT_QUOTES)) one(quote);
        all.queue();
      });
      observer?.observe(root, { childList: true, subtree: true, characterData: true });
      all.run();
      return () => { observer?.disconnect(); all.stop(); for (const [quote, mark] of marks) undo(quote, mark); marks.clear(); };
    }
    function AssistantCallouts({ status, t }) {
      const id = React.useSyncExternalStore(status.subscribe, status.getSnapshot);
      const [flow, setFlow] = React.useState(null);
      React.useEffect(() => {
        if (typeof id !== 'string') { setFlow(null); return undefined; }
        const scan = () => {
          const next = document.querySelector(`[data-conversation-session=${JSON.stringify(id)}] [data-chat-flow]`);
          setFlow((prev) => (prev === next ? prev : next));
        };
        scan();
        return watchBody(scan); // a new or replaced chat column (the shared watcher skips the changes inside it)
      }, [id]);
      // The labels as one text: the boxes are marked again only when the language changes.
      const labels = JSON.stringify(Object.fromEntries(CALLOUT_KINDS.map((kind) => [kind, t(`callouts.${kind}`)])));
      React.useEffect(() => (flow === null ? undefined : decorateCallouts(flow, JSON.parse(labels))), [flow, labels]);
      return React.createElement('style', { 'data-composer-plus-callouts': '' }, CALLOUTS_CSS);
    }
    function AssistantPage({ assistant, openSession, t }) {
      const state = React.useSyncExternalStore(assistant.subscribe, assistant.getSnapshot);
      React.useEffect(() => { assistant.open(openSession); }, []);
      const text = state.status === 'error' ? (state.restart ? t('assistant.restart') : t('assistant.failed', { error: state.error })) : t('assistant.opening');
      return React.createElement('section', { 'data-composer-plus-assistant': '', 'aria-label': ASSISTANT_NAME, 'aria-busy': state.status === 'opening',
        style: { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, height: '100%', padding: 24, color: 'var(--dsw-alias-label-secondary)', fontSize: 14 } },
        React.createElement('p', { role: state.status === 'error' ? 'alert' : 'status', style: { margin: 0, textAlign: 'center' } }, text),
        state.status === 'error' && !state.restart ? React.createElement(primitives.Button ?? 'button', { type: 'button', variant: 'outline', onClick: () => { assistant.open(openSession); } }, t('assistant.retry')) : null);
    }
    /** Assistant onboarding: while the assistant chat has no message yet (its first open), a card above the input says
     * what the assistant does, with example requests. dsh's input dock also shows on the New chat screen; the card goes
     * with the first message. Its style is inside the card, so it goes with the card and with the feature.
     * ponytail: the client knows the assistant chat only after the Assistant row opened it in this window; after a page
     * reload the card comes back with the next click on the row. Upgrade: give the chat id with the switch route. */
    const ASSISTANT_WELCOME_ATTR = 'data-composer-plus-assistant-welcome';
    const ASSISTANT_WELCOME_CSS = `[${ASSISTANT_WELCOME_ATTR}]{box-sizing:border-box;width:calc(100% - 2 * var(--dsh-composer-side-clearance,0px) - 4 * var(--dsh-composer-dock-inset,0px));max-width:calc(var(--dsh-composer-card-max-width,100%) - 4 * var(--dsh-composer-dock-inset,0px));margin:4px auto 8px;padding:10px 14px;border-radius:var(--dsw-radius-md,8px);background:var(--dsw-alias-bg-module-platform,transparent);font-size:13px;line-height:20px;color:var(--dsw-alias-label-secondary)}`
      + `[${ASSISTANT_WELCOME_ATTR}] strong{display:block;font-size:14px;font-weight:600;color:var(--dsw-alias-label-primary)}`
      + `[${ASSISTANT_WELCOME_ATTR}] p{margin:2px 0 0}[${ASSISTANT_WELCOME_ATTR}] ul{margin:6px 0 0;padding-left:18px}`;
    const ASSISTANT_WELCOME_ITEMS = ['assistant.welcome.remind', 'assistant.welcome.research', 'assistant.welcome.chats'];
    /** Assistant setup (part of the onboarding): the Host checks Obsidian, its vault, Project memory in the vault and the
     * vault's AGENTS.md (`GET`); Set up (`POST {fix: {name}}`) does what Composer Plus may do itself. One read or Set up at a
     * time; the newest answer wins. `null`: not read yet; `{error}`: the read failed. */
    const SETUP_ROUTE = '/api/composer-plus.assistant-setup';
    function createAssistantSetup(request = (init) => fetch(SETUP_ROUTE, init)) {
      let state = null; let seq = 0;
      let running = null; // the seq of the request that runs; reset() ends its claim
      let ending = false; // endImport's post runs
      const listeners = new Set();
      const set = (next) => { state = next; for (const fn of [...listeners]) fn(); };
      const call = async (init) => {
        if (running !== null) return state;
        const mine = ++seq; running = mine; set({ ...(state ?? {}), busy: true });
        try {
          const response = await request(init);
          // An older Host (dsh not restarted after an update) has no setup route: no card.
          if (response.status === 404) { if (mine === seq) set({ ready: true, steps: {} }); return state; }
          const data = await response.json().catch(() => ({}));
          if (!response.ok) throw new Error(data?.error ?? `HTTP ${response.status}`);
          // AGENTS.md rule 7: a read that the Host answered before endImport's save does not bring the ended card back.
          if (mine === seq) set(state?.importEnded === true ? { ...data, importEnded: true } : data);
        } catch (error) { if (mine === seq) set({ ...(state ?? {}), busy: false, error: String(error?.message ?? error) }); } finally { if (running === mine) running = null; }
        return state;
      };
      return {
        getSnapshot: () => state,
        subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
        check: () => call(undefined),
        fix: (name, dirs) => call({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ fix: dirs === undefined ? { name } : { name, dirs } }) }),
        /** The memory import card ends for good (Start or Hide): the Host keeps it. One post at a time; a failed one is
         * sent again when the assistant chat opens again (AssistantWelcome). */
        endImport: async () => {
          if (ending) return; ending = true;
          try {
            const response = await request({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ importEnded: true }) });
            if (response.ok && state !== null) set({ ...state, importEnded: true });
          } catch { /* sent again at the next open */ } finally { ending = false; }
        },
        reset: () => { seq++; running = null; set(null); },
      };
    }
    const SETUP_STEPS = ['obsidian', 'vault', 'memory', 'rules'];
    // The setup is optional (the memory works without Obsidian): Hide ends the card on this device, and the button of
    // SetupShowAgain under the Assistant switch in Settings shows it again.
    const setupHidden = createFlag('dsh-composer-plus.assistant.setup-hidden');
    function SetupShowAgain({ t }) {
      const hidden = React.useSyncExternalStore(setupHidden.subscribe, setupHidden.getSnapshot);
      return hidden ? React.createElement('div', { style: { marginTop: 6 } },
        React.createElement(primitives.Button ?? 'button', { type: 'button', variant: 'outline', size: 'sm', onClick: () => { setupHidden.set(false); } }, t('assistant.setup.title'))) : null;
    }
    /** The setup card: each part with its state (done or missing) and what to do; Set up, Check again, Hide and the
     * official download link. It shows in the assistant chat until the Host says ready or the user hides it, also after
     * the first message. */
    function AssistantSetup({ setup, t }) {
      const s = React.useSyncExternalStore(setup.subscribe, setup.getSnapshot);
      const name = t('assistant.setup.memoryDir');
      const how = { obsidian: 'assistant.setup.obsidianHow', vault: 'assistant.setup.vaultHow', memory: 'assistant.setup.memoryHow', rules: 'assistant.setup.rulesHow' };
      const done = (step) => s?.steps?.[step] === true || s?.steps?.[step] === 'done';
      const fixable = s?.steps !== undefined && (s.steps.memory === 'missing' || !s.steps.rules);
      const button = (label, onClick, disabled) => React.createElement(primitives.Button ?? 'button', { type: 'button', variant: 'outline', size: 'sm', disabled, onClick }, label);
      return React.createElement('section', { [ASSISTANT_WELCOME_ATTR]: '', 'data-composer-plus-assistant-setup': '', 'aria-label': t('assistant.setup.title'), 'aria-busy': s?.busy === true },
        React.createElement('style', null, ASSISTANT_WELCOME_CSS),
        React.createElement('strong', null, t('assistant.setup.title')),
        React.createElement('p', null, t('assistant.setup.intro')),
        s?.steps === undefined ? null : React.createElement('ul', null, ...SETUP_STEPS.map((step) => React.createElement('li', { key: step, 'data-step': step, 'data-state': done(step) ? 'done' : s.steps[step] === 'restart' ? 'restart' : 'missing' },
          `${done(step) ? '✓' : '✗'} ${t(`assistant.setup.${step}`, { folder: s.folder })} · ${done(step) ? t('assistant.setup.done') : t('assistant.setup.missing')}`,
          done(step) ? null : React.createElement('div', null, s.steps[step] === 'restart' ? t('assistant.setup.restart') : t(how[step], { folder: s.folder, name }),
            step === 'obsidian' ? React.createElement(React.Fragment, null, ' ', React.createElement('a', { href: s.download, target: '_blank', rel: 'noopener noreferrer' }, t('assistant.setup.download'))) : null)))),
        s?.error === undefined ? null : React.createElement('p', { role: 'alert' }, t('assistant.setup.failed', { error: s.error })),
        React.createElement('div', { style: { display: 'flex', gap: 8, marginTop: 8 } },
          // A new memory folder gets its subfolder names in the UI language (the memory editor's own words).
          fixable ? button(t('assistant.setup.fix'), () => { setup.fix(name, { global: t('assistant.setup.globalDir'), projects: t('assistant.setup.projectsDir') }); }, s?.busy === true) : null,
          button(s?.busy === true ? t('assistant.setup.checking') : t('assistant.setup.check'), () => { setup.check(); }, s?.busy === true),
          button(t('assistant.import.hide'), () => { setupHidden.set(true); }, false)));
    }
    /** Memory import (part of the onboarding): once the setup is ready or hidden, the ready prompt in the UI language, shown in full
     * in a text field that the user can change. Start sends it as the user's message (dsh's conversation.send); nothing
     * runs before that click. `send(text)` answers a promise; one send at a time. A sent prompt or Hide ends the card in
     * this browser (IMPORT_DONE_KEY) and in the Host (`importEnded`), so every page ends it: the other Mac's page in a
     * Remote computers window has new browser storage at each dsh start (Furkan, 2026-11-24). Until then it shows also in
     * an assistant chat that has messages (an update). */
    const IMPORT_DONE_KEY = 'dsh-composer-plus.assistant.import';
    const importDone = createFlag(IMPORT_DONE_KEY);
    function MemoryImport({ send, t }) {
      const [text, setText] = React.useState(() => t('assistant.import.prompt'));
      const [state, setState] = React.useState({ busy: false, error: null });
      const busy = React.useRef(false);
      const start = async () => {
        const body = text.trim();
        if (busy.current || body === '') return;
        busy.current = true; setState({ busy: true, error: null });
        try { await send(body); setState({ busy: false, error: null }); importDone.set(true); } catch (error) { setState({ busy: false, error: String(error?.message ?? error) }); } finally { busy.current = false; }
      };
      return React.createElement('div', { 'data-composer-plus-memory-import': '' },
        React.createElement('strong', null, t('assistant.import.title')),
        React.createElement('p', null, t('assistant.import.intro')),
        React.createElement('textarea', { 'aria-label': t('assistant.import.title'), value: text, rows: 8, disabled: state.busy,
          style: { boxSizing: 'border-box', width: '100%', marginTop: 6, padding: 8, font: 'inherit', fontSize: 12, borderRadius: 6, resize: 'vertical' },
          onChange: (event) => setText(event.target.value) }),
        state.error === null ? null : React.createElement('p', { role: 'alert' }, t('assistant.import.failed', { error: state.error })),
        React.createElement('div', { style: { display: 'flex', gap: 8, marginTop: 6 } },
          React.createElement(primitives.Button ?? 'button', { type: 'button', size: 'sm', disabled: state.busy || text.trim() === '', onClick: () => { start(); } }, t('assistant.import.start')),
          React.createElement(primitives.Button ?? 'button', { type: 'button', variant: 'outline', size: 'sm', disabled: state.busy, onClick: () => importDone.set(true) }, t('assistant.import.hide'))));
    }
    function AssistantWelcome({ sessionId, useSession, assistant, setup, send, t }) {
      const mine = React.useSyncExternalStore(assistant.subscribe, () => assistant.getSnapshot().sessionId === sessionId);
      const first = useSession((s) => s !== undefined && s.blank === true && !s.promptAttempted && !s.running);
      // null until the first answer (no card flashes on a Mac that is ready), then true or false.
      const ready = React.useSyncExternalStore(setup?.subscribe ?? NO_SUBSCRIBE, () => {
        const s = setup?.getSnapshot();
        return setup === undefined ? true : s === null || (s.steps === undefined && s.error === undefined) ? null : s.ready === true;
      });
      const done = React.useSyncExternalStore(importDone.subscribe, importDone.getSnapshot);
      // The Host's record: Start or Hide on any page, or an import that finished files (undefined from an older Host).
      const ended = React.useSyncExternalStore(setup?.subscribe ?? NO_SUBSCRIBE, () => setup?.getSnapshot()?.importEnded);
      const hidden = React.useSyncExternalStore(setupHidden.subscribe, setupHidden.getSnapshot);
      React.useEffect(() => { if (mine && setup !== undefined && setup.getSnapshot() === null) setup.check(); }, [mine]);
      // A click on this page, or an earlier one that only this browser kept, goes to the Host.
      React.useEffect(() => { if (mine && done && ended === false) setup.endImport(); }, [mine, done, ended]);
      if (!mine || ready === null) return null;
      if (!ready && !hidden) return React.createElement(AssistantSetup, { setup, t });
      // An older Host (no setup route: no steps) has no import tools. The import needs no Obsidian.
      const importer = !done && ended !== true && send !== undefined && typeof setup?.getSnapshot()?.steps?.obsidian === 'boolean' ? React.createElement(MemoryImport, { send: (text) => send(sessionId, text), t }) : null;
      if (!first) return importer === null ? null : React.createElement('section', { [ASSISTANT_WELCOME_ATTR]: '', 'data-composer-plus-memory-import-card': '', 'aria-label': t('assistant.import.title') },
        React.createElement('style', null, ASSISTANT_WELCOME_CSS), importer);
      return React.createElement('section', { [ASSISTANT_WELCOME_ATTR]: '', 'aria-label': t('assistant.welcome.title') },
        React.createElement('style', null, ASSISTANT_WELCOME_CSS),
        React.createElement('strong', null, t('assistant.welcome.title')),
        React.createElement('p', null, t('assistant.welcome.intro')),
        React.createElement('ul', null, ...ASSISTANT_WELCOME_ITEMS.map((key) => React.createElement('li', { key }, t(key)))),
        importer);
    }

    /** Assistant status panel (Assistant to-do list, client half): at the right side of the assistant chat (not in dsh's
     * right sidebar), the morning summary that the assistant wrote, the to-do list, the tasks that the assistant gave to
     * subagents and the projects that changed in the last 24 hours. The Host keeps the list, the summary and the switch.
     * Performance: dsh draws its input dock again at each key press, so the dock entry is only a seat (it tells where the
     * chat body is); the panel itself is a shell.overlay entry (the root, which typing does not draw again), portaled
     * into that chat body. It reads the Host again when the assistant or one of its subagents starts, stops or waits,
     * every STATUS_POLL_MS while one of them runs, on Refresh and after a click: at most one read per STATUS_GAP_MS (the
     * reads of one burst are merged). The newest read wins; one action per chat at a time (the store checks).
     * ponytail: the panel is portaled into dsh's `[data-conversation-content]` chat body (no slot at the right of the
     * chat); when dsh renames that mark, the panel does not show. Upgrade when dsh has a chat side slot. */
    const TODOS_ROUTE = '/api/composer-plus.assistant-todos';
    const ASSISTANT_AUTO_QUEUE_ROUTE = '/api/composer-plus.assistant-auto-queue';
    const STATUS_POLL_MS = 5000;
    const STATUS_GAP_MS = 3000;
    const STATUS_DELAY_MS = 1000;
    // Refresh shows "Refreshing…" at least this long (a quick read does not only blink). Get summary waits this long for
    // the assistant's new summary (the Host's STATUS_LIMITS.askMs).
    const STATUS_BUSY_MS = 500;
    const STATUS_SUMMARY_WAIT_MS = 5 * 60000;
    const TODOS_ATTR = 'data-composer-plus-todos';
    const SEAT_ATTR = 'data-composer-plus-status-seat';
    const SEAT_END = '--cp-seat-end'; // the room at the right of the message box on İşlem akışı (useDshPanelBox)
    // The Sürüyor filter (Furkan, 2026-11-24): `running` (the default) shows what runs now, `todo` Damon's open to-dos.
    const RUN_FILTER_KEY = 'dsh-composer-plus.status-running-filter';
    const readRunFilter = () => { try { return localStorage.getItem(RUN_FILTER_KEY) === 'todo' ? 'todo' : 'running'; } catch { return 'running'; } };
    // Issue #6: an item of the assistant that waits for the user longer than this shows as overdue (the panel only shows
    // it: no message, no notice). The ended tasks that you hid with Gördüm or Gizle (`<task id>|<end time>`, this browser only).
    const TODO_OVERDUE_MS = 24 * 3600000;
    const TASKS_DISMISSED_KEY = 'dsh-composer-plus.status-tasks-dismissed';
    const readDismissed = () => { try { const v = JSON.parse(localStorage.getItem(TASKS_DISMISSED_KEY) ?? '[]'); return new Set(Array.isArray(v) ? v.filter((k) => typeof k === 'string') : []); } catch { return new Set(); } };
    /** Canvas view (tuval; Furkan 2026-11-24; made like the "Sonsuz tuval" HTML mockup of 2026-11-19 on 2026-11-25): the
     * panel's groups as islands around a Damon hub, in place of the chat. The islands get their places and sizes from the
     * window (canvasCols, canvasFit, canvasLayout), so all of them are in view at 100%; this browser keeps only the view
     * (x, y, zoom) that the user chose in CANVAS_KEY (an old saved `pos` is ignored). CANVAS_V is the version of the island
     * design: a view that was saved for another design is ignored, so the canvas opens at 100% (Furkan, 2026-12-30: a zoom
     * of 113% that was saved for the 280 × 180 px islands came back at each open). CANVAS_ATTR marks dsh's chat body while
     * the canvas covers it. */
    const CANVAS_KEY = 'dsh-composer-plus.status-canvas';
    const CANVAS_V = 3;
    const CANVAS_ATTR = 'data-composer-plus-canvas';
    const CANVAS_ZOOM = [0.25, 1.6];
    const canvasOpen = new Set(); // the chats whose canvas is open: it stays while you visit another chat (this page only)
    const SUMMARY_CLOSED_KEY = 'dsh-composer-plus.status-summary-closed'; // the time of the summary whose card you closed
    const closedSummary = () => { try { return Number(localStorage.getItem(SUMMARY_CLOSED_KEY)) || 0; } catch { return 0; } };
    const closeSummary = (at) => { try { localStorage.setItem(SUMMARY_CLOSED_KEY, String(at)); } catch { /* private mode */ } };
    const SUGGEST_SEEN_KEY = 'dsh-composer-plus.suggestions-seen'; // the newest cards' time you opened (this browser)
    const sgSeenAt = () => { try { return Number(localStorage.getItem(SUGGEST_SEEN_KEY)) || 0; } catch { return 0; } };
    const sgMarkSeen = (at) => { try { localStorage.setItem(SUGGEST_SEEN_KEY, String(at)); } catch { /* private mode */ } };
    // Above the chat (`top`): the first flex item of dsh's chat body (a flex column; `order:-1`, the portal appends it), as
    // wide as the chat column, at most 40% of the window high. dsh 0.2.2-rc.2 wraps the scroll body in a `display:contents`
    // frame, so the stack and the scroll body are still siblings in the flex column. The panel is the only box: the cards,
    // counts and summary inside it are flat (a colored left line, no background), so nothing shows as a box in a box.
    // WCAG AA colors of the panel and its Kararlar dialog (Furkan, 2026-11-25: "renk zıtlık sorunu var"), set here for
    // `sel` only. dsh's light palette on white: label-tertiary 3.7:1, the blue 4.2:1, the amber 2.8:1 (text) and 2.2:1 (◆),
    // the green 2.3:1 (✓); they become label-secondary, the darker palette blue and the panel's old amber and green
    // fallbacks. dsh's dark palette has no success and error label tokens, so the old dark fallbacks (3.6:1, 3.8:1) gave
    // way to its primary green and red. Codex dark theme keeps its tokens. Text on a filled accent (the Kararlar count pill,
    // Onayla, CANLI) uses label-primary-foreground: white in light, near-black in dark. test/status-contrast.test.mjs.
    const contrastVars = (sel) => `body:not([data-ds-dark-theme]) ${sel}{--dsw-alias-label-tertiary:var(--dsw-alias-label-secondary);--dsw-alias-state-business-primary:var(--dsw-static-deepseek-600,#4868b2);--dsw-alias-state-warn-primary:#b25000;--dsw-alias-state-warn-label:#b25000;--dsw-alias-state-success-primary:#1a7f37}`
      + `body[data-ds-dark-theme] ${sel}{--dsw-alias-state-success-label:var(--dsw-alias-state-success-primary);--dsw-alias-state-error-label:var(--dsw-alias-state-error-primary)}`;
    const TODOS_CSS = `[${TODOS_ATTR}]{box-sizing:border-box;max-width:calc(100% - 16px);display:flex;flex-direction:column;overflow:hidden;border:.5px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-lg,12px);background:var(--dsw-alias-bg-base);font-size:13px;line-height:18px;color:var(--dsw-alias-label-primary)}`
      + contrastVars(`[${TODOS_ATTR}]`)
      // When dsh reserves its end room (`--dsh-chat-end-inset` above 0; dsh 0.2.3-alpha.1 and later publish it), the padding
      // is that inset, not 332px: from 0.2.3-alpha.4 dsh measures the free room with 100cqw of its aside layer
      // (dsh-client-ui-session-panel SessionPanel.module.css `.dockProbe`), and with 332px it finds none, so its Session
      // panel never docks and the stack never goes under it.
      // An inset above 0 times 1e7 makes the calc() negative, so max() gives the inset; no inset (older dsh) gives 332px.
      + `[${TODOS_ATTR}][data-place="side"]{position:absolute;top:12px;right:20px;z-index:8;width:300px;max-height:calc(100% - 180px);margin:0;box-shadow:0 4px 16px rgba(0,0,0,.08)}[${SEAT_ATTR}="open"] [data-conversation-scroll]{padding-right:max(var(--dsh-chat-end-inset,0px),calc(332px - var(--dsh-chat-end-inset,0px) * 10000000))}`
      // Under dsh's docked Session panel (dsh 0.2.3+, useDshPanelBox): its width, 8px below it, and it ends where the stack
      // ends without dsh's panel, above the message box. Only in this chat (SEAT_ATTR "dsh"), dsh's panel takes at most half
      // of the room above that end (Furkan, 2026-11-26), so Onayla stays in view under a long panel; it scrolls in itself.
      // ponytail: a fixed half (12px above, 8px between, 168px under). Limits: a composer seat higher than 168px
      // covers the stack's end (dsh's --dsh-composer-height is on the scroller, not on the chat body), and in a chat body
      // lower than about 430px both boxes get smaller than 120px. Upgrade: publish the seat height on the chat body and
      // give dsh's panel what the stack leaves free.
      + `[${TODOS_ATTR}][data-place="side"][data-beside-dsh-panel]{top:var(--cp-dsh-top);right:var(--cp-dsh-right);width:var(--cp-dsh-width);max-height:calc(100% - 168px - var(--cp-dsh-top))}`
      + `[${SEAT_ATTR}="dsh"] [data-session-panel="docked"]{max-height:min(calc(var(--dsh-conversation-viewport-height,100dvh) - var(--dsh-composer-height,152px) - 24px),calc(var(--dsh-conversation-viewport-height,100dvh) / 2 - 94px))}`
      + `@media (width < 1000px){[${TODOS_ATTR}][data-place="side"]:not([data-beside-dsh-panel],[data-canvas]){right:8px;width:min(300px,45%)}[${SEAT_ATTR}="open"] [data-conversation-scroll]{padding-right:max(var(--dsh-chat-end-inset,0px),min(316px,45% + 16px))}}`
      // İşlem akışı (dsh's trajectory, a view with `data-conversation-composer-overlay`): dsh takes the message box out of the
      // flow (absolute, left 0, right the scrollbar's width), so the padding above does not move it: it went half of that
      // room to the right and under the stack (Furkan, 2026-12-23: "kayıyor ui düzelt"). It keeps its Sohbet place: the same
      // room as `right`. For both marks: "dsh" stays until the next measure after the tab changes.
      + `[${SEAT_ATTR}] [data-conversation-scroll]:has([data-conversation-composer-overlay])>[data-composer-seat]{right:calc(var(${SEAT_END},332px) + var(--dsh-scrollbar-width,0px))}`
      + `@media (width < 1000px){[${SEAT_ATTR}] [data-conversation-scroll]:has([data-conversation-composer-overlay])>[data-composer-seat]{right:calc(min(316px,45% + 16px) + var(--dsh-scrollbar-width,0px))}}`
      // The fixed part (header, summary, Onay card, tabs) keeps its height and stays in place while the tab scrolls (review 2:
      // a shrinking fixed part hid the Onay card); the summary is one short row (its text is in the summary window), and the
      // fixed part scrolls only when it alone is higher than the stack, so Onayla is always in the stack (review 1).
      // No cap of its own (2026-11-24: it was 40vh, also at the right where the panel is higher): the cards shrink first
      // (flex-shrink 1000), the fixed part only after them.
      // An approval shows its whole text (2026-12-23), so a long one can fill a low panel: the open tab then keeps up to 88px
      // and the tabs stick to the end of the fixed part, which scrolls. Onayla comes first: `--cp-cs-room` is what the panel
      // has above the 210px of the header, the button's line and the tabs; without that room the tabs and the cards go out
      // of sight under the fixed part, as before. ponytail: the room is computed (76px of dsh's chat header, 168px under the
      // panel); a higher chat header makes it too large by its extra lines. Upgrade: measure the panel (ResizeObserver).
      + `[${TODOS_ATTR}]{--cp-cs-room:calc(100vh - 454px - var(--cp-dsh-top,12px))}[${TODOS_ATTR}] .cp-cs-fixed>.cp-st-tabs{position:sticky;bottom:clamp(-40px,var(--cp-cs-room),0px);z-index:1;background:var(--dsw-alias-bg-base)}`
      + `[${TODOS_ATTR}] .cp-cs-fixed{flex:0 1 auto;min-height:0;overflow-y:auto;padding:0 6px}[${TODOS_ATTR}] .cp-st-summary{box-sizing:border-box}`
      // The summary row (Furkan, 2026-11-27): the project names in at most two lines; a click opens the summary window.
      + `[${TODOS_ATTR}] .cp-st-summary[data-opens="true"]{cursor:pointer}[${TODOS_ATTR}] .cp-st-summary>.cp-st-old{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;overflow-wrap:anywhere}`
      // The thin line at the left shows only on the active item (one list; Furkan, 2026-11-23); the symbol keeps the color.
      + `[${TODOS_ATTR}] .cp-cs-card{--cp-co:var(--dsw-alias-label-secondary,#6b7280);margin:4px 0 0;padding:4px 8px;border:0;border-left:2px solid transparent;list-style:none;display:block}[${TODOS_ATTR}] .cp-cs-card[data-active]{border-left-color:var(--cp-co)}`
      + `[${TODOS_ATTR}] .cp-cs-card[data-card="onay"]{--cp-co:var(--dsw-alias-state-business-primary,#3b6cf6)}[${TODOS_ATTR}] .cp-cs-card[data-card="sorun"]{--cp-co:var(--dsw-alias-state-error-primary,#d92d20)}`
      + `[${TODOS_ATTR}] .cp-cs-card[data-card="senden"]{--cp-co:var(--dsw-alias-state-warn-primary,#f59e0b)}[${TODOS_ATTR}] .cp-cs-card[data-card="bitti"]{--cp-co:var(--dsw-alias-state-success-primary,#16a34a)}`
      + `[${TODOS_ATTR}] .cp-cs-line{display:flex;align-items:flex-start;gap:6px}[${TODOS_ATTR}] .cp-cs-main{flex:1;min-width:0;overflow-wrap:anywhere}`
      + `[${TODOS_ATTR}] .cp-cs-sym{flex:none;width:14px;color:var(--cp-co);text-align:center}[${TODOS_ATTR}] .cp-cs-title{font-weight:600}`
      + `[${TODOS_ATTR}] button.cp-cs-title{padding:0;border:0;background:none;color:inherit;font:inherit;font-weight:600;text-align:left;cursor:pointer}[${TODOS_ATTR}] button.cp-cs-title:hover{text-decoration:underline}`
      + `[${TODOS_ATTR}] .cp-cs-act{flex:none;height:24px;padding:0 10px;border:.5px solid var(--cp-co);border-radius:999px;background:none;color:inherit;font:inherit;font-size:12px;white-space:nowrap;cursor:pointer}`
      + `[${TODOS_ATTR}] .cp-cs-act[data-primary]{background:var(--cp-co);color:var(--dsw-alias-label-primary-foreground,#fff);font-weight:600}[${TODOS_ATTR}] .cp-cs-act:disabled{opacity:.5;cursor:default}`
      + `[${TODOS_ATTR}] .cp-cs-tag{margin-left:6px;padding:0 5px;border-radius:4px;font-size:10px;font-weight:700;line-height:16px;color:var(--dsw-alias-label-primary-foreground,#fff);background:var(--dsw-alias-state-error-label,#d92d20)}[${TODOS_ATTR}] .cp-cs-new{color:var(--dsw-alias-state-success-label,#1a7f37);font-weight:600}`
      + `[${TODOS_ATTR}] .cp-cs-sentence{margin:6px 0 0;white-space:pre-wrap;overflow-wrap:anywhere}[${TODOS_ATTR}] .cp-st-body{flex:1 1000 auto;min-height:0}`
      + `[${TODOS_ATTR}] .cp-cs-fixed:has(>[data-card="onay"])+.cp-st-body{min-height:clamp(0px,var(--cp-cs-room),88px)}`
      + `[${TODOS_ATTR}] .cp-cs-card[data-card="karar"]{--cp-co:var(--dsw-alias-state-warn-primary,#f59e0b)}[${TODOS_ATTR}] .cp-cs-card[data-opens="true"]{cursor:pointer}`
      // Sürüyor: a card that runs now has a blue dot that pulses (still with reduced motion); Damon's to-do keeps ○. Above
      // the cards, two chips (Çalışıyor, Damon'ın sırası) choose which kind shows.
      + `[${TODOS_ATTR}] .cp-cs-card[data-running="true"]{--cp-co:var(--dsw-alias-state-business-primary,#3b6cf6)}[${TODOS_ATTR}] .cp-cs-card[data-running="true"] .cp-cs-sym{animation:cp-cs-run 1s ease-in-out infinite alternate}@keyframes cp-cs-run{from{opacity:.45}to{opacity:1}}`
      + `[${TODOS_ATTR}] .cp-cs-chips{display:flex;flex-wrap:wrap;gap:4px;padding:2px 4px 2px 22px}[${TODOS_ATTR}] .cp-cs-chip{display:inline-flex;align-items:center;gap:4px;height:22px;padding:0 8px;border:0;border-radius:999px;background:none;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11px;font-weight:500;cursor:pointer}`
      + `[${TODOS_ATTR}] .cp-cs-chip[aria-pressed="true"]{background:var(--dsw-alias-interactive-bg-selected,var(--dsw-alias-interactive-bg-hover));color:var(--dsw-alias-label-primary);font-weight:600}`
      // The "…" of the Onay and choice cards at the right of their first row; "…" without dsh's menu is a disclosure with
      // text buttons.
      + `[${TODOS_ATTR}] .cp-cs-acts{flex:none;display:flex;align-items:center}[${TODOS_ATTR}] .cp-cs-more{position:relative}[${TODOS_ATTR}] .cp-cs-more>summary{list-style:none;width:26px;line-height:26px;text-align:center;cursor:pointer}`
      + `[${TODOS_ATTR}] .cp-cs-more>summary::-webkit-details-marker{display:none}[${TODOS_ATTR}] .cp-cs-more[open]>button{display:block;margin:2px 0}`
      + `[${TODOS_ATTR}] .cp-st-body ul{margin:0;padding:0}[${TODOS_ATTR}] .cp-cs-card li{border:0;padding:2px 0}`
      // A card (Furkan, 2026-12-15: sağ panel UX önerisi): the title in at most two lines with the time at its right, a short
      // "(…)" at its end as a tag, and text buttons under it. Only a Senden card that is active and the choice card show
      // them at all times; the other cards show them only on the card under the pointer, with keyboard focus, or while
      // its own "…" menu is open (Furkan, 2026-12-21: "sadece üstüne gelinen büyüsün"), so the other cards keep their
      // hidden row collapsed. No display:none: they stay in the Tab order. Keyboard focus expands a card through
      // :focus-visible, not the mouse focus that moves at mousedown: a card collapsing then would move the next card's
      // button away before mouseup and lose the click (cp-browser, dsh 0.3.0-rc.2). ponytail: moving the pointer from
      // one card to the next lets the first collapse and the next grow, so the cards below move; the card under the
      // pointer stays under it.
      + `[${TODOS_ATTR}] .cp-cs-head{display:flex;align-items:flex-start;gap:6px}[${TODOS_ATTR}] .cp-cs-head>.cp-cs-title{flex:1;min-width:0}[${TODOS_ATTR}] .cp-cs-tl{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;overflow-wrap:anywhere}[${TODOS_ATTR}] .cp-cs-tl[data-full]{display:block;overflow:visible}[${TODOS_ATTR}] .cp-cs-head+.cp-cs-fold{margin:2px 0 0 20px}`
      + `[${TODOS_ATTR}] .cp-cs-when{flex:none;max-width:45%;font-size:11px;line-height:18px;color:var(--dsw-alias-label-tertiary);text-align:right;overflow-wrap:anywhere}[${TODOS_ATTR}] .cp-cs-who{color:var(--dsw-alias-state-warn-label,#b25000);font-weight:600}`
      + `[${TODOS_ATTR}] .cp-cs-label{display:inline-block;margin-top:2px;padding:0 5px;border:.5px solid var(--dsw-alias-border-l1);border-radius:4px;font-size:10px;line-height:16px;color:var(--dsw-alias-label-secondary)}`
      + `[${TODOS_ATTR}] .cp-cs-btns{display:flex;flex-wrap:wrap;align-items:center;gap:4px;margin:6px 0 2px 20px}@media (hover:hover){[${TODOS_ATTR}] .cp-cs-card:not([data-card="senden"]):not([data-card="karar"]):not([data-cp-hold]):not(:hover):not(:has(:focus-visible)):not(:has([data-more][aria-expanded="true"])):not(:has(details[open])) .cp-cs-btns{opacity:0;height:0;margin:0;overflow:hidden}}`
      + `[${TODOS_ATTR}] .cp-cs-fold{font-size:12px;font-weight:500}`
      // The tabs (one line) and Sürüyor's "N çalışıyor · sırada M" line. Small spaces, so that the five Turkish and English
      // tabs with one-digit counts fit in the 300px panel (cp-browser, dsh 0.3.0-rc.2: 325 > 286 px cut "Notlar"; 2026-12-17:
      // English 298 > 286 px with the Done dot cut "Notes 2"); the spare room goes between the tabs. ponytail: a longer
      // language or two-digit counts scroll the row sideways.
      + `[${TODOS_ATTR}] .cp-st-tabs{display:flex;justify-content:space-between;margin-top:4px;margin-bottom:8px;padding:0 2px;border-bottom:.5px solid var(--dsw-alias-border-l3);overflow-x:auto;scrollbar-width:none}`
      + `[${TODOS_ATTR}] .cp-st-tab{flex:none;display:inline-flex;align-items:center;gap:2px;height:28px;padding:0 2px;border:0;border-bottom:2px solid transparent;background:none;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;font-weight:500;cursor:pointer}`
      + `[${TODOS_ATTR}] .cp-st-tab[aria-selected="true"]{border-bottom-color:var(--dsw-alias-state-business-primary,#3b6cf6);color:var(--dsw-alias-label-primary);font-weight:600}[${TODOS_ATTR}] .cp-st-dot{width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-state-success-primary,#16a34a)}`
      + `[${TODOS_ATTR}] .cp-st-runline{margin:6px 4px 2px;font-size:11px;color:var(--dsw-alias-label-tertiary)}`
      // The header: Get summary as a written button, the "…" menu's rows (dsh portals the menu: no panel prefix).
      + `[${TODOS_ATTR}] .cp-st-sumbtn{flex:none;display:inline-flex;align-items:center;gap:4px;height:26px;padding:0 6px;border:.5px solid var(--dsw-alias-border-l1);border-radius:999px;background:none;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;font-weight:500;white-space:nowrap;cursor:pointer}`
      + `.cp-st-mrow{display:flex;align-items:center;gap:8px;width:100%;min-width:200px;padding:6px 10px;border:0;border-radius:var(--dsw-radius-sm,6px);background:none;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:18px;text-align:left;cursor:pointer}`
      + `.cp-st-mrow:hover:not([aria-disabled="true"]),.cp-st-mrow:focus-visible{background:var(--dsw-alias-interactive-bg-hover)}.cp-st-mrow[aria-disabled="true"]{cursor:default;color:var(--dsw-alias-label-tertiary)}`
      + `[${TODOS_ATTR}] .cp-st-more[open]>[role="menu"]{position:absolute;right:0;top:100%;z-index:9;padding:4px;border:.5px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-md,8px);background:var(--dsw-alias-bg-base)}`
      // The panel's element rules (h2-h4, section, ul, li, code) leave a reply card alone (canvas, side panel): its body is
      // dsh's Markdown (review 5). :where() keeps their specificity.
      + `[${TODOS_ATTR}] h2:where(:not(.cp-rc *)),[${TODOS_ATTR}] h3:where(:not(.cp-rc *)),[${TODOS_ATTR}] h4:where(:not(.cp-rc *)){margin:0;font-size:13px;line-height:18px}[${TODOS_ATTR}] .cp-td-name{font-weight:600}`
      // A narrow header: the list time shrinks first (its width is 0, so the title keeps its name and chevron), then Get
      // summary; the title button never runs under Get summary (its chevron once drew over the summary spinner). Small
      // spaces in the title button, so that "Liste 18:09" shows whole in the 300px panel (cp-browser, dsh 0.3.0-rc.2).
      // The list time shows the last line of its text: when the word and the clock do not fit on one line (English "List
      // 01:56 AM" was cut to "List 01:…", 2026-12-17), the word wraps to a line above, out of sight, and the clock shows
      // whole. Inline parts, so the text reads as one line ("List 01:56 AM") for a screen reader and innerText.
      + `[${TODOS_ATTR}] .cp-st-top{display:flex;align-items:center;gap:2px;padding-right:6px}[${TODOS_ATTR}] .cp-st-top>h2{display:flex;flex:1;min-width:0}`
      + `[${TODOS_ATTR}] .cp-td-head{display:flex;align-items:center;gap:4px;flex:1;min-width:0;padding:8px 4px 8px 10px;border:0;background:none;color:inherit;font:inherit;text-align:left;white-space:nowrap;cursor:pointer;border-radius:var(--dsw-radius-lg,12px)}`
      // The project picker in the panel (and on the canvas bar), like the board's project dropdown: a borderless
      // trigger with a folder and a chevron, then a popover with a search box and one row per project that has something
      // in the panel (a recent project, or a project with an item or task). Idle workspaces stay out of it.
      + `[${TODOS_ATTR}] .cp-st-pf{position:relative;min-width:0;box-sizing:border-box}`
      + `[${TODOS_ATTR}] .cp-st-pfbtn{display:flex;align-items:center;gap:8px;width:100%;height:34px;min-width:0;padding:0 10px;box-sizing:border-box;border:0;border-radius:10px;background:none;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:1.4;text-align:left;cursor:pointer}`
      + `[${TODOS_ATTR}] .cp-st-pfbtn:hover{background:var(--dsw-alias-interactive-bg-hover)}[${TODOS_ATTR}] .cp-st-pfbtn[aria-expanded="true"]{background:var(--dsw-alias-interactive-bg-active)}`
      + `[${TODOS_ATTR}] .cp-st-pfbtn>:first-child{flex:none;display:inline-flex;align-items:center;color:var(--dsw-alias-label-secondary)}[${TODOS_ATTR}] .cp-st-pfchev{flex:none;display:inline-flex;align-items:center;color:var(--dsw-alias-label-tertiary)}`
      + `[${TODOS_ATTR}] .cp-st-pfname{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}`
      + `[${TODOS_ATTR}] .cp-st-pfmenu{position:absolute;left:0;top:calc(100% + 6px);z-index:40;width:max(100%,240px);max-width:min(320px,calc(100vw - 24px));max-height:min(420px,calc(100vh - 140px));display:flex;flex-direction:column;gap:2px;padding:8px;box-sizing:border-box;border:.5px solid var(--dsw-alias-border-l2);border-radius:14px;background:var(--dsw-alias-bg-base);box-shadow:0 10px 30px rgba(0,0,0,.14);font-size:13px;line-height:1.5;overflow:hidden}`
      + `${DARK} [data-composer-plus-todos] .cp-st-pfmenu{background:var(--dsw-alias-bg-layer-2,var(--dsw-alias-bg-base))}`
      + `[${TODOS_ATTR}] .cp-st-pfsearch{flex:none;width:100%;height:34px;margin:0 0 6px;padding:0 10px;box-sizing:border-box;border:.5px solid var(--dsw-alias-border-l2);border-radius:10px;background:none;color:inherit;font:inherit;font-size:13px;min-width:0}`
      + `[${TODOS_ATTR}] .cp-st-pfsearch:focus{outline:2px solid var(--dsw-alias-interactive-border-focus,#3b82f6);outline-offset:-1px}`
      + `[${TODOS_ATTR}] .cp-st-pfrows{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;gap:2px;overflow-y:auto;overscroll-behavior:contain}`
      + `[${TODOS_ATTR}] .cp-st-pfrow{display:flex;align-items:center;gap:8px;width:100%;min-height:34px;padding:6px 10px;border:0;border-radius:10px;background:none;color:inherit;font:inherit;font-size:13px;text-align:left;cursor:pointer;min-width:0}`
      + `[${TODOS_ATTR}] .cp-st-pfrow:hover,[${TODOS_ATTR}] .cp-st-pfrow:focus-visible{background:var(--dsw-alias-interactive-bg-hover)}`
      + `[${TODOS_ATTR}] .cp-st-pfrow[aria-checked="true"]{background:var(--dsw-alias-interactive-bg-active);font-weight:500}`
      + `[${TODOS_ATTR}] .cp-st-pfrow>:first-child{flex:none;display:inline-flex;align-items:center;justify-content:center;width:16px;color:var(--dsw-alias-label-secondary)}`
      + `[${TODOS_ATTR}] .cp-st-pfrowname{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}`
      + `[${TODOS_ATTR}] .cp-st-pfcheck{flex:none;width:14px;color:var(--dsw-alias-label-secondary);text-align:center;font-size:12px}`
      + `[${TODOS_ATTR}] .cp-st-pfempty{padding:4px 10px;color:var(--dsw-alias-label-tertiary);font-size:12px}`
      + `[${TODOS_ATTR}] .cp-st-time,[${TODOS_ATTR}] .cp-td-count{color:var(--dsw-alias-label-tertiary);font-size:11px;font-variant-numeric:tabular-nums;white-space:nowrap}[${TODOS_ATTR}] .cp-st-time{flex:1 1 auto;width:0;overflow:hidden;text-overflow:ellipsis;text-align:left;font-weight:500}`
      + `[${TODOS_ATTR}] .cp-st-time[data-split]{display:flex;flex-direction:column-reverse;height:18px}[${TODOS_ATTR}] .cp-st-tx{flex:none;overflow:hidden;text-overflow:ellipsis;white-space:normal}[${TODOS_ATTR}] .cp-st-tx>span{white-space:nowrap}`
      + `[${TODOS_ATTR}] .cp-st-body{overflow-y:auto;padding:8px 6px 6px}`
      + `[${TODOS_ATTR}] section:where(:not(.cp-rc *)){padding-top:6px}[${TODOS_ATTR}] h3:where(:not(.cp-rc *)){display:flex;gap:6px;padding:4px;font-size:12px;font-weight:600;color:var(--dsw-alias-label-secondary)}`
      + `[${TODOS_ATTR}] ul:where(:not(.cp-rc *)){margin:0;padding:0;list-style:none}`
      + `[${TODOS_ATTR}] li:where(:not(.cp-rc *)){display:flex;align-items:flex-start;gap:6px;padding:6px 4px;border-top:.5px solid var(--dsw-alias-border-l3)}`
      + `[${TODOS_ATTR}] .cp-td-text{flex:1;min-width:0;overflow-wrap:anywhere}`
      + `[${TODOS_ATTR}] .cp-td-owner,[${TODOS_ATTR}] .cp-st-sub{display:block;margin-top:2px;font-size:11px;line-height:14px;color:var(--dsw-alias-label-tertiary);overflow-wrap:anywhere}`
      + `[${TODOS_ATTR}] .cp-td-group{display:flex;align-items:center;gap:6px;width:100%;margin-top:2px;padding:4px;border:0;border-radius:var(--dsw-radius-md,8px);background:none;color:var(--dsw-alias-label-tertiary);font:inherit;font-size:11px;font-weight:600;text-align:left;overflow-wrap:anywhere;cursor:pointer}`
      + `[${TODOS_ATTR}] .cp-td-group[data-owner="agent"]{color:var(--dsw-alias-state-business-primary)}`
      // Kararlar: the notes' button, its count of open decisions as a badge.
      + `[${TODOS_ATTR}] .cp-dc-open{margin-top:6px;padding:6px 4px;font-size:12px;color:var(--dsw-alias-label-secondary)}[${TODOS_ATTR}] .cp-dc-open>span[aria-hidden]{color:var(--dsw-alias-state-warn-primary,#f59e0b)}`
      // Get suggestions: the row under the Kararlar button (its look, no gap), its state line (an empty live region keeps
      // its place for screen readers, with no height).
      + `[${TODOS_ATTR}] .cp-sg-open{margin-top:0;padding:6px 4px;font-size:12px;color:var(--dsw-alias-label-secondary)}[${TODOS_ATTR}] .cp-sg-open:disabled{opacity:.5;cursor:default}`
      + `[${TODOS_ATTR}] .cp-sg-line{padding:0 4px}[${TODOS_ATTR}] .cp-sg-line:empty{position:absolute;width:1px;height:1px;margin:0;padding:0;overflow:hidden;clip-path:inset(50%)}`
      + `[${TODOS_ATTR}] .cp-dc-badge{min-width:18px;padding:0 5px;border-radius:999px;background:var(--dsw-alias-state-business-primary,#3b6cf6);color:var(--dsw-alias-label-primary-foreground,#fff);font-size:11px;font-weight:700;line-height:18px;text-align:center;font-variant-numeric:tabular-nums}`
      + `[${TODOS_ATTR}] .cp-td-btn{flex:none;display:grid;place-items:center;width:26px;height:26px;padding:0;border:0;border-radius:999px;background:none;color:var(--dsw-alias-label-tertiary);font:inherit;cursor:pointer}`
      + `[${TODOS_ATTR}] .cp-st-row{display:block;width:100%;min-width:0;padding:6px 4px;border:0;border-radius:var(--dsw-radius-md,8px);background:none;color:inherit;font:inherit;text-align:left;overflow-wrap:anywhere;cursor:pointer}`
      // A task or project row: its row button, then → (and ×) at its right; a long title wraps, it never runs under them.
      + `[${TODOS_ATTR}] .cp-st-line{display:flex;align-items:flex-start;gap:6px}`
      + `[${TODOS_ATTR}] li:has(> .cp-st-row),[${TODOS_ATTR}] li:has(> .cp-st-line){padding:0 4px 0 0}[${TODOS_ATTR}] .cp-st-row .cp-st-name{font-weight:500}`
      + `[${TODOS_ATTR}] [data-state]{font-size:11px}[${TODOS_ATTR}] [data-state="running"]{color:var(--dsw-alias-state-business-primary)}[${TODOS_ATTR}] [data-state="waiting"],[${TODOS_ATTR}] [data-state="failed"]{color:var(--dsw-alias-state-warn-label,#b25000)}[${TODOS_ATTR}] [data-state="done"]{color:var(--dsw-alias-state-success-label,#1a7f37)}`
      + `[${TODOS_ATTR}] [data-state="overdue"]{font-weight:600;color:var(--dsw-alias-state-error-label,#d92d20)}[${TODOS_ATTR}] li[data-waiting="true"] .cp-td-text{font-weight:500}`
      + `[${TODOS_ATTR}] .cp-st-summary{margin:6px 4px 0;padding:2px 8px;border-left:2px solid var(--dsw-alias-border-l1)}`
      + `[${TODOS_ATTR}] .cp-st-summary h3{padding:0 0 4px;justify-content:space-between;align-items:center}[${TODOS_ATTR}] .cp-st-summary p{margin:4px 0 0}`
      + `[${TODOS_ATTR}] .cp-st-link{padding:0;border:0;background:none;color:var(--dsw-alias-state-business-primary);font:inherit;font-weight:600;cursor:pointer;text-align:left}`
      + `[${TODOS_ATTR}] .cp-st-detail{padding:0 4px 8px 14px}[${TODOS_ATTR}] .cp-st-detail h4{margin-top:6px;font-size:11px;font-weight:600;color:var(--dsw-alias-label-tertiary)}[${TODOS_ATTR}] .cp-st-detail li{padding:3px 0;border:0}`
      + `[${TODOS_ATTR}] code:where(:not(.cp-rc *)){font-size:11px}`
      + `[${TODOS_ATTR}] .cp-td-btn[aria-disabled="true"],[${TODOS_ATTR}] .cp-st-link[aria-disabled="true"]{opacity:.45;cursor:default}`
      + `@media (hover:hover){[${TODOS_ATTR}] .cp-td-btn:hover:not([aria-disabled="true"]),[${TODOS_ATTR}] .cp-cs-chip:hover,[${TODOS_ATTR}] .cp-td-head:hover,[${TODOS_ATTR}] .cp-td-group:hover:not([aria-disabled="true"]),[${TODOS_ATTR}] .cp-st-row:hover{background:var(--dsw-alias-interactive-bg-hover)}}`
      + `[${TODOS_ATTR}] .cp-st-ignored:focus-visible,[${TODOS_ATTR}] button:focus-visible{outline:var(--dsw-focus-ring-width,2px) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:-2px}`
      + `[${TODOS_ATTR}] .cp-td-empty,[${TODOS_ATTR}] .cp-td-err{margin:0;padding:2px 4px 6px;color:var(--dsw-alias-label-tertiary)}[${TODOS_ATTR}] .cp-td-err{color:var(--dsw-alias-state-warn-label,#b25000)}`
      + `[${TODOS_ATTR}] .cp-st-ignored{max-height:120px;overflow-y:auto}[${TODOS_ATTR}] .cp-st-ignored p{margin:0;padding:2px 4px 6px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}`
      // Refresh: the button turns, the header says "Refreshing…", the old content is dimmed in place, the summary card waits
      // on its own.
      + `@keyframes cp-st-spin{to{transform:rotate(360deg)}}@keyframes cp-st-pulse{from{opacity:.35}to{opacity:.8}}`
      + `[${TODOS_ATTR}] .cp-td-btn[data-refreshing="true"]{opacity:1;cursor:progress;color:var(--dsw-alias-state-business-primary)}[${TODOS_ATTR}] .cp-td-btn[data-refreshing="true"] > *{animation:cp-st-spin .8s linear infinite}`
      + `[${TODOS_ATTR}] .cp-st-ask[aria-disabled="true"]{cursor:progress}[${TODOS_ATTR}] .cp-st-ask[data-waiting="true"]{color:var(--dsw-alias-state-business-primary)}`
      + `[${TODOS_ATTR}] .cp-st-time[data-refreshing="true"]{font-size:12px;font-weight:500;color:var(--dsw-alias-state-business-primary)}`
      + `[${TODOS_ATTR}] .cp-st-body[data-refreshing="true"] > :not(.cp-st-summary){opacity:.4;transition:opacity .15s}`
      // The previous summary can wait up to 5 min: dimmed by an AA color, not by opacity (.4 gave 1.8–3.7:1).
      + `[${TODOS_ATTR}] .cp-st-old[data-old="true"]{color:var(--dsw-alias-label-secondary)}`
      + `[${TODOS_ATTR}] .cp-st-spin{flex:none;box-sizing:border-box;width:12px;height:12px;border:2px solid var(--dsw-alias-state-business-primary);border-right-color:transparent;border-radius:50%;animation:cp-st-spin .8s linear infinite}`
      + `[${TODOS_ATTR}] .cp-st-wait{display:flex;align-items:center;gap:6px;margin:0 0 4px;color:var(--dsw-alias-label-secondary)}[${TODOS_ATTR}] .cp-st-note{margin:0 0 4px;font-size:12px;color:var(--dsw-alias-label-tertiary)}`
      + `[${TODOS_ATTR}] .cp-st-skel{display:block;height:10px;margin-top:8px;border-radius:4px;background:var(--dsw-alias-border-l1,rgba(127,127,127,.25));animation:cp-st-pulse 1s ease-in-out infinite alternate}[${TODOS_ATTR}] .cp-st-skel + .cp-st-skel{width:60%}`
      + `[${TODOS_ATTR}] .cp-st-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap}`
      // Reduced motion: no turning and no pulse, only the text.
      + `@media (prefers-reduced-motion:reduce){[${TODOS_ATTR}] .cp-cs-card[data-running="true"] .cp-cs-sym,[${TODOS_ATTR}] .cp-td-btn[data-refreshing="true"] > *,[${TODOS_ATTR}] .cp-st-skel{animation:none}[${TODOS_ATTR}] .cp-st-spin{display:none}[${TODOS_ATTR}] .cp-st-body > *{transition:none}}`
      // Canvas view (like the "Sonsuz tuval" mockup): over the whole chat body; the chat under it is hidden, not removed (its
      // scroll and draft stay). The Damon hub in the middle, the groups as islands around it, a line from the hub to each
      // island (a still blue dashed line for each task that runs: no animation, so an open canvas makes no style pass per
      // frame; test/browser-idle-cpu.mjs), the zoom level decides what an island shows (far: its count,
      // near: its cards, close: every line of a card), a minimap and a side panel for the card that you click.
      + `[${TODOS_ATTR}][data-canvas]{position:absolute;inset:0;z-index:20;width:auto;max-width:none;max-height:none;margin:0;border:0;border-radius:0;box-shadow:none;overflow:clip}[${CANVAS_ATTR}="open"]>:not([${TODOS_ATTR}]){visibility:hidden}`
      + `[${TODOS_ATTR}] .cp-cv-bar{flex:none;display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:8px 12px;border-bottom:.5px solid var(--dsw-alias-border-l1)}[${TODOS_ATTR}] .cp-cv-grow{flex:1}`
      + `[${TODOS_ATTR}] .cp-cv-back{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 12px;border:.5px solid var(--dsw-alias-border-l1);border-radius:999px;background:var(--dsw-alias-bg-base);color:inherit;font:inherit;font-weight:600;white-space:nowrap;cursor:pointer}`
      + `[${TODOS_ATTR}] .cp-cv-back[aria-pressed="true"]{border-color:var(--dsw-alias-label-primary);background:var(--dsw-alias-interactive-bg-hover)}[${TODOS_ATTR}] .cp-cv-hint{font-size:12px;color:var(--dsw-alias-label-tertiary)}`
      + `[${TODOS_ATTR}] .cp-cv-pct{padding:2px 4px;border-radius:6px;background:var(--dsw-alias-bg-base);font-size:12px;line-height:16px;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-secondary)}`
      + `[${TODOS_ATTR}] .cp-cv{display:flex;flex-direction:column;flex:1;min-height:0}[${TODOS_ATTR}] .cp-cv-view{position:relative;flex:1;min-height:0;overflow:hidden;overflow:clip;touch-action:none;user-select:none;-webkit-user-select:none;cursor:grab;background-image:radial-gradient(var(--dsw-alias-border-l1,rgba(127,127,127,.35)) 1.2px,transparent 1.2px);background-size:24px 24px}[${TODOS_ATTR}] .cp-cv-view[data-drag]{cursor:grabbing}`
      + `[${TODOS_ATTR}] .cp-cv-world{position:absolute;left:0;top:0;transform-origin:0 0}`
      + `[${TODOS_ATTR}] .cp-cv-lines{position:absolute;left:0;top:0;width:1px;height:1px;overflow:visible;pointer-events:none}[${TODOS_ATTR}] .cp-cv-lines path{fill:none;stroke:var(--dsw-alias-border-l3,rgba(127,127,127,.45));stroke-width:2}[${TODOS_ATTR}] .cp-cv-lines circle{fill:var(--dsw-alias-bg-base);stroke:var(--dsw-alias-border-l3,rgba(127,127,127,.45));stroke-width:2}`
      + `[${TODOS_ATTR}] .cp-cv-lines path.run{stroke:var(--dsw-alias-state-business-primary,#3b6cf6);stroke-width:3;stroke-dasharray:12 10}[${TODOS_ATTR}] .cp-cv-lines circle.run{fill:var(--dsw-alias-state-business-primary,#3b6cf6);stroke:var(--dsw-alias-state-business-primary,#3b6cf6)}`
      + `[${TODOS_ATTR}] .cp-cv-hub{position:absolute;left:-64px;top:-64px;box-sizing:border-box;width:128px;height:128px;display:grid;place-content:center;gap:2px;border:.5px solid var(--dsw-alias-border-l3,rgba(127,127,127,.45));border-radius:50%;corner-shape:round;background:var(--dsw-alias-bg-base);text-align:center}`
      + `[${TODOS_ATTR}] .cp-cv-hub b{font-size:18px;line-height:24px;font-weight:600}[${TODOS_ATTR}] .cp-cv-hub span{font-size:11px;line-height:14px;color:var(--dsw-alias-label-secondary)}`
      + `[${TODOS_ATTR}] .cp-cv-isl{position:absolute;overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;cursor:auto;box-sizing:border-box;padding:8px;border:.5px solid var(--dsw-alias-border-l1);border-radius:14px;background:var(--dsw-alias-bg-base);box-shadow:0 1px 2px rgba(0,0,0,.05)}`
      + `[${TODOS_ATTR}] .cp-cv-ih{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 6px;width:100%;margin:0 0 4px;padding:2px;border:0;border-radius:8px;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer}`
      + `[${TODOS_ATTR}] .cp-cv-ih b{font-size:14px;line-height:20px;font-weight:600}[${TODOS_ATTR}] .cp-cv-ih span{font-size:12px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}`
      + `[${TODOS_ATTR}] .cp-cv-cards{display:grid;gap:6px}[${TODOS_ATTR}] .cp-cv-isl section{padding-top:0}[${TODOS_ATTR}] .cp-cv-isl .cp-cs-chips{padding:0 0 6px}[${TODOS_ATTR}] .cp-cv-quiet{margin:0;padding:0 2px;font-size:12px;color:var(--dsw-alias-label-tertiary)}`
      // A card on the canvas: the panel's own element, compact enough that all islands fit the chat body.
      + `[${TODOS_ATTR}] :is(.cp-cv-isl,.cp-cv-side) .cp-cs-card{margin:0;padding:8px 10px;border:.5px solid var(--dsw-alias-border-l1);border-left:4px solid var(--cp-co);border-radius:10px;font-size:13px;line-height:18px;cursor:pointer}`
      + `[${TODOS_ATTR}] :is(.cp-cv-isl,.cp-cv-side) .cp-cs-title{font-size:15px;line-height:20px;font-weight:500}[${TODOS_ATTR}] :is(.cp-cv-isl,.cp-cv-side) .cp-st-sub{font-size:12px;line-height:16px}[${TODOS_ATTR}] :is(.cp-cv-isl,.cp-cv-side) .cp-cs-sym{width:16px;font-size:14px;line-height:20px}`
      // An island gets its width and its height from the window (canvasCols, canvasFit). Its cards are smaller than in the
      // side panel, which shows a card at the full size after a click (Furkan, 2026-12-23: "tuval çok büyük olmuş
      // içerikler"). The body text is 12px and no label is smaller than 11px (Furkan, 2026-12-30).
      + `[${TODOS_ATTR}] .cp-cv-isl .cp-cs-card{padding:5px 8px;border-left-width:3px;border-radius:8px;font-size:12px;line-height:16px}[${TODOS_ATTR}] .cp-cv-isl .cp-cs-title{font-size:13px;line-height:18px}[${TODOS_ATTR}] .cp-cv-isl .cp-st-sub{font-size:12px;line-height:16px}[${TODOS_ATTR}] .cp-cv-isl :is(.cp-cs-label,.cp-cs-tag){font-size:11px}[${TODOS_ATTR}] .cp-cv-isl .cp-cs-sym{width:14px;font-size:12px;line-height:18px}`
      + `[${TODOS_ATTR}] .cp-cv-isl .cp-rc{gap:4px;padding:6px 8px;border-left-width:3px;border-radius:8px;font-size:12px;line-height:16px}[${TODOS_ATTR}] .cp-cv-isl .cp-rc-top{font-size:11px;line-height:14px}[${TODOS_ATTR}] .cp-cv-isl .cp-rc-new{padding:0 6px;font-size:11px}[${TODOS_ATTR}] .cp-cv-isl .cp-rc-q{font-size:13px;line-height:18px}`
      + `[${TODOS_ATTR}] .cp-cv-isl .cp-rc-for{padding:4px 8px;border-radius:6px}[${TODOS_ATTR}] .cp-cv-isl .cp-rc-ok{gap:6px;padding:6px 8px;border-radius:8px}[${TODOS_ATTR}] .cp-cv-isl .cp-rc-opts{gap:4px}`
      // The body of a reply is dsh's MarkdownText, which sets its own 16px gaps and text size on its root and its blocks.
      + `[${TODOS_ATTR}] .cp-cv-isl :is(.cp-rc-body,.cp-rc-details>div)>*{font-size:12px;line-height:16px}[${TODOS_ATTR}] .cp-cv-isl :is(.cp-rc-body,.cp-rc-details) :is(p,ul,ol,pre,blockquote){margin-block:4px}`
      // A line and a code block: dsh gives them 32px and 16px (`fenceSeat` is the box of a fenced block, a hashed class).
      + `[${TODOS_ATTR}] .cp-cv-isl :is(.cp-rc-body,.cp-rc-details) :is(hr,.md-code-block,[class*="fenceSeat"]){margin-block:4px}`
      + `[${TODOS_ATTR}] .cp-cv-isl :is(.cp-rc-body,.cp-rc-details) :is(h1,h2,h3,h4,h5,h6){margin-block:6px 2px;font-size:13px;line-height:18px}[${TODOS_ATTR}] .cp-cv-isl :is(.cp-rc-body,.cp-rc-details) :is(th,td){font-size:12px;line-height:16px}[${TODOS_ATTR}] .cp-cv-isl :is(.cp-rc-body,.cp-rc-details) li::marker{line-height:inherit}`
      // Reply parts on an island: callouts, tables, task lists, the details box and the recommended tag keep their compact size.
      + `[${TODOS_ATTR}] .cp-cv-isl .cp-rc-co{gap:2px;padding:4px 8px;border-left-width:2px;border-radius:6px}[${TODOS_ATTR}] .cp-cv-isl .cp-rc-co>*{font-size:12px;line-height:16px}[${TODOS_ATTR}] .cp-cv-isl .cp-rc-co .cp-rc-co-label{margin-bottom:0;font-size:11px;line-height:14px}`
      + `[${TODOS_ATTR}] .cp-cv-isl .cp-rc-co :is(p,ul,ol,pre,blockquote){margin-block:4px}[${TODOS_ATTR}] .cp-cv-isl .cp-rc-co :is(h1,h2,h3,h4,h5,h6){margin-block:6px 2px;font-size:13px;line-height:18px}[${TODOS_ATTR}] .cp-cv-isl .cp-rc-co :is(hr,.md-code-block,[class*="fenceSeat"]){margin-block:4px}[${TODOS_ATTR}] .cp-cv-isl .cp-rc-co :is(th,td){padding:3px 6px;font-size:12px;line-height:16px}`
      + `[${TODOS_ATTR}] .cp-cv-isl .cp-rc [class*="tableScroll"]{box-sizing:border-box;max-width:100%;margin-block:4px;overflow-x:auto}[${TODOS_ATTR}] .cp-cv-isl .cp-rc [class*="tableScroll"] :is(th,td){min-width:0;padding:3px 6px;font-size:12px;line-height:16px}[${TODOS_ATTR}] .cp-cv-isl .cp-rc .md-table-wide>table{min-width:0}`
      + `[${TODOS_ATTR}] .cp-cv-isl .cp-rc-details{border-radius:8px}[${TODOS_ATTR}] .cp-cv-isl .cp-rc-details>summary{padding:5px 8px;border-radius:7px;font-size:12px;line-height:16px}[${TODOS_ATTR}] .cp-cv-isl .cp-rc-details>div{padding:5px 8px 6px}`
      + `[${TODOS_ATTR}] .cp-cv-isl .cp-rc ul.contains-task-list{margin-block:4px;padding-left:0}[${TODOS_ATTR}] .cp-cv-isl .cp-rc li.task-list-item{margin-top:2px;list-style:none}[${TODOS_ATTR}] .cp-cv-isl .cp-rc li.task-list-item input[type="checkbox"]{margin:0 5px 0 0}`
      + `[${TODOS_ATTR}] .cp-cv-isl .cp-rc-opt-text{gap:6px;min-height:20px}[${TODOS_ATTR}] .cp-cv-isl .cp-rc-tag{padding:0 4px;font-size:11px;line-height:14px}`
      + `[${TODOS_ATTR}] .cp-cv-isl [data-cv-key][data-sel]{outline:3px solid var(--dsw-alias-label-primary);outline-offset:2px}`
      + `[${TODOS_ATTR}] .cp-cv-world[data-zoom="far"] :is(.cp-cv-body,.cp-cv-quiet){display:none}[${TODOS_ATTR}] .cp-cv-world[data-zoom="far"] .cp-cv-isl{padding:2px 8px}[${TODOS_ATTR}] .cp-cv-world[data-zoom="far"] .cp-cv-ih{flex-wrap:nowrap;margin:0}[${TODOS_ATTR}] .cp-cv-world[data-zoom="far"] .cp-cv-ih b{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:34px;line-height:44px}[${TODOS_ATTR}] .cp-cv-world[data-zoom="far"] .cp-cv-ih span{font-size:34px;line-height:44px;font-weight:600;color:var(--dsw-alias-label-primary)}[${TODOS_ATTR}] .cp-cv-world[data-zoom="far"] .cp-cv-hub b{font-size:44px;line-height:52px}`
      + `[${TODOS_ATTR}] .cp-cv-world[data-zoom="near"] :is(.cp-cs-main>.cp-st-sub~.cp-st-sub,.cp-rc-body,.cp-rc-co>:not(.cp-rc-co-label),.cp-rc-details){display:none}[${TODOS_ATTR}] .cp-cv-world[data-zoom="near"] .cp-rc:has(.cp-rc-co){gap:4px}`
      + `[${TODOS_ATTR}] .cp-cv-world[data-only] [data-cv-key]:not([data-mine]){display:none}[${TODOS_ATTR}] .cp-cv-world[data-only] .cp-cv-isl:not([data-hasmine]){border-style:dashed}[${TODOS_ATTR}] .cp-cv-world[data-only] .cp-cv-isl:not([data-hasmine]) :is(.cp-cv-ih,.cp-cv-ih span),[${TODOS_ATTR}] .cp-cv-world[data-only] .cp-cv-isl:not([data-hasmine])>*{color:var(--dsw-alias-label-secondary)}`
      // The zoom buttons and the minimap under the summary, in the middle: the side columns use the whole height of the view.
      + `[${TODOS_ATTR}] .cp-cv-tools{position:absolute;left:50%;bottom:12px;z-index:2;display:flex;gap:8px;height:86px;transform:translateX(-50%)}[${TODOS_ATTR}] .cp-cv-zm{display:grid;gap:3px;justify-items:center}[${TODOS_ATTR}] .cp-cv-zm .cp-td-btn{width:30px;height:30px;border:.5px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-size:16px}`
      + `[${TODOS_ATTR}] .cp-cv-mm{box-sizing:border-box;width:144px;height:100%;border:.5px solid var(--dsw-alias-border-l3,rgba(127,127,127,.45));border-radius:10px;background:var(--dsw-alias-bg-base);cursor:pointer;overflow:hidden}[${TODOS_ATTR}] .cp-cv-mm svg{display:block;width:100%;height:100%}`
      + `[${TODOS_ATTR}] .cp-cv-mm .isl{fill:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.15));stroke:var(--dsw-alias-border-l3,rgba(127,127,127,.45))}[${TODOS_ATTR}] .cp-cv-mm .hub{fill:var(--dsw-alias-label-primary)}[${TODOS_ATTR}] .cp-cv-mm .vp{fill:none;stroke:var(--dsw-alias-label-primary)}`
      + `[${TODOS_ATTR}] .cp-cv-side{position:absolute;top:0;right:0;bottom:0;z-index:5;box-sizing:border-box;width:min(360px,100%);padding:16px;border-left:.5px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-base);overflow:auto;cursor:auto;user-select:text;-webkit-user-select:text}`
      + `[${TODOS_ATTR}] .cp-cv-side>.cp-cv-x{position:absolute;top:12px;right:12px}[${TODOS_ATTR}] .cp-cv-side h3{margin:0 40px 12px 0;padding:0;font-size:13px;line-height:18px;font-weight:600;color:var(--dsw-alias-label-secondary)}[${TODOS_ATTR}] .cp-cv-side h3:focus{outline:none}`
      + `[${TODOS_ATTR}] :is(.cp-cv-view,.cp-cv-mm,[data-cv-key]):focus-visible{outline:var(--dsw-focus-ring-width,2px) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:-2px}`
      + `@media (hover:hover){[${TODOS_ATTR}] .cp-cv-ih:hover,[${TODOS_ATTR}] .cp-cv-back:hover:not([aria-pressed="true"]){background:var(--dsw-alias-interactive-bg-hover)}}`
      + `@media (max-width:600px){[${TODOS_ATTR}] .cp-cv-side{top:auto;width:100%;height:82%;border-left:0;border-top:.5px solid var(--dsw-alias-border-l1);border-radius:16px 16px 0 0}[${TODOS_ATTR}] .cp-cv-mm{width:112px}[${TODOS_ATTR}] .cp-cv-hint{display:none}}`;
    const finite = (n) => typeof n === 'number' && Number.isFinite(n);
    /** The canvas view that this browser keeps: { view: {x, y, k} | null }; junk and a view of another island design
     * (CANVAS_V) read as empty, and the card places that an older version saved (`pos`) are left out. */
    function readCanvas() {
      let raw; try { raw = JSON.parse(localStorage.getItem(CANVAS_KEY) ?? 'null'); } catch { raw = null; }
      const v = raw?.v === CANVAS_V ? raw.view : null;
      return { view: finite(v?.x) && finite(v?.y) && finite(v?.k) && v.k >= CANVAS_ZOOM[0] && v.k <= CANVAS_ZOOM[1] ? { x: v.x, y: v.y, k: v.k } : null };
    }
    function writeCanvas(view) { try { localStorage.setItem(CANVAS_KEY, JSON.stringify({ v: CANVAS_V, view })); } catch { /* storage blocked or full: this page only */ } }
    /** The islands of the canvas around the Damon hub at (0, 0): your groups in the left column, the work in the right one,
     * the reply cards above the hub, the summary below it and, under that, the zoom buttons and the minimap. The hub is in
     * the middle of the view at 100%, so a size in this layout is a size on the screen.
     * ponytail: a view smaller than CANVAS_MIN keeps the layout of that size at 100%, so the user must move the canvas
     * there. A smaller zoom would make the text smaller than 11 px. Upgrade: one column for a narrow view. */
    const CANVAS_LEFT = ['onay', 'senden', 'sorun']; const CANVAS_RIGHT = ['suruyor', 'bitti', 'kararlar'];
    const CANVAS_MIN = [720, 500]; const CANVAS_PAD = 12; const ISLAND_GAP = 12; const HUB_R = 64; const HUB_GAP = 12;
    const CANVAS_LANE = 28; // the free lane at each side of the center column: the lines from the hub go through it
    const CANVAS_TOOLS = 86; // the height of the zoom buttons and the minimap (CSS)
    /** The widths of the columns in a view `w` px wide: the side columns share what the center column and the lanes leave. */
    function canvasCols(w) {
      const free = Math.max(w, CANVAS_MIN[0]) - 2 * (CANVAS_PAD + CANVAS_LANE);
      const center = 2 * Math.round(Math.min(380, Math.max(200, free * 0.28)) / 2);
      return { center, side: Math.min(520, Math.floor((free - center) / 2)) };
    }
    /** The heights of the islands in a view `h` px high, from the heights of their whole content (`natural`): a low island
     * keeps its height, the higher ones share the rest of their column in equal parts (they scroll in themselves).
     * `snap(key, cap)` makes such a part end between two lines (canvasSnap); the next island gets what is left. */
    function canvasFit(natural, h, snap = (_, cap) => cap) {
      const out = {}; const room = Math.max(h, CANVAS_MIN[1]) - 2 * CANVAS_PAD; const half = room / 2 - HUB_R - HUB_GAP;
      const share = (keys, height) => {
        const shown = keys.filter((k) => finite(natural[k])).sort((a, b) => natural[a] - natural[b]);
        let left = height - ISLAND_GAP * (shown.length - 1);
        shown.forEach((k, i) => { const cap = Math.floor(left / (shown.length - i)); out[k] = natural[k] <= cap ? natural[k] : snap(k, cap); left -= out[k]; });
      };
      share(CANVAS_LEFT, room); share(CANVAS_RIGHT, room); share(['updates'], half); share(['ozet'], half - CANVAS_TOOLS - ISLAND_GAP);
      return out;
    }
    /** The height, at most `cap`, at which the lower edge of island `el` cuts no line of text and no button (Furkan,
     * 2026-12-30: half a line showed at the end of a card). The lines are read from the top of the content (scrollTop 0). */
    function canvasSnap(el, cap) {
      const doc = el.ownerDocument; if (typeof doc?.createTreeWalker !== 'function') return cap;
      const box = el.getBoundingClientRect(); const k = box.height / el.offsetHeight || 1; const at = (y) => (y - box.top) / k + el.scrollTop;
      // The upper edge of a card counts as a line too: an island does not end with a thin strip of its next card.
      const lines = [...el.querySelectorAll('[data-cv-key]')].map((c) => { const y = at(c.getBoundingClientRect().top); return [y - 2, y + 14]; });
      const range = doc.createRange(); const walk = doc.createTreeWalker(el, 4 /* SHOW_TEXT */);
      for (let n = walk.nextNode(); n !== null; n = walk.nextNode()) {
        const p = n.parentElement;
        if (n.data.trim() === '' || p.checkVisibility?.({ opacityProperty: true }) === false) continue;
        // The lines that a title hides after its second one have boxes too.
        const clip = p.closest('.cp-cs-tl,.cp-st-old')?.getBoundingClientRect().bottom ?? Infinity; const button = p.closest('button')?.getBoundingClientRect();
        range.selectNodeContents(n);
        const own = button !== undefined && button.height <= 40 * k ? [button] : [...range.getClientRects()].filter((r) => r.top < clip - 1);
        for (const r of own) lines.push([at(r.top), at(r.bottom)]);
        if (own.length > 0 && at(own[0].top) > cap + 40) break; // the text comes from the top to the bottom
      }
      let y = cap;
      for (;;) {
        const cut = lines.filter(([a, b]) => a < y - 1 && b > y - 1); if (cut.length === 0) break;
        y = Math.floor(Math.min(...cut.map(([a]) => a)));
      }
      return y < 40 ? cap : y; // one block of text that is higher than the island: a cut line is better than no text
    }
    /** The height of the button rows that show in `el` only under the pointer or with the focus (`.cp-cs-btns`): an island
     * keeps its measured height and its place while the pointer moves over its cards. */
    const canvasOpenRows = (el) => (globalThis.matchMedia?.('(hover:hover)')?.matches === true
      ? [...el.querySelectorAll('.cp-cs-card:not([data-card="senden"],[data-card="karar"]) .cp-cs-btns')].reduce((n, b) => n + (b.offsetHeight > 0 ? b.offsetHeight + 8 : 0), 0) : 0);
    /** The places `{ key: { x, y, w, h, grow, side } }` of the islands with a height in `heights`, in a view w × h px: each
     * side column is centered at the hub's height; the reply cards sit above the hub and the summary below it. No two
     * overlap. `grow`: the free height under an island, for a button row that opens under the pointer (a column with free
     * room has wider gaps). */
    function canvasLayout(heights, w, h) {
      const out = {}; const { center, side: width } = canvasCols(w); const edge = center / 2 + CANVAS_LANE; const room = Math.max(h, CANVAS_MIN[1]) - 2 * CANVAS_PAD;
      const col = (keys, x, side) => {
        const shown = keys.filter((k) => finite(heights[k]));
        const sum = shown.reduce((n, k) => n + heights[k], 0); const gaps = Math.max(0, shown.length - 1);
        const grow = Math.max(0, Math.min(32, Math.floor((room - sum - ISLAND_GAP * gaps) / (shown.length + 1))));
        let y = -(sum + (ISLAND_GAP + grow) * gaps) / 2;
        for (const k of shown) { out[k] = { x, y, w: width, h: heights[k], grow, side }; y += heights[k] + ISLAND_GAP + grow; }
      };
      col(CANVAS_LEFT, -edge - width, 'l'); col(CANVAS_RIGHT, edge, 'r');
      if (finite(heights.updates)) out.updates = { x: -center / 2, y: -HUB_R - HUB_GAP - heights.updates, w: center, h: heights.updates, grow: 0, side: 't' };
      if (finite(heights.ozet)) out.ozet = { x: -center / 2, y: HUB_R + HUB_GAP, w: center, h: heights.ozet, grow: Math.max(0, room / 2 - HUB_R - HUB_GAP - CANVAS_TOOLS - ISLAND_GAP - heights.ozet), side: 'b' };
      return out;
    }
    /** Where a line from the hub meets island `o`, aimed at the height `y` (a card's middle) where the island has it. */
    const canvasEdge = (o, y = o.y + o.h / 2) => (o.side === 't' ? [0, o.y + o.h] : o.side === 'b' ? [0, o.y]
      : [o.side === 'l' ? o.x + o.w : o.x, Math.max(o.y + 28, Math.min(o.y + o.h - 28, y))]);
    /** The SVG path from the hub to the point (x, y) of canvasEdge: straight up or down, or along the hub's height into the
     * lane beside the center column, then along the lane, so that no line goes under the reply cards or the summary. */
    function canvasLine([x, y]) {
      const X = Math.round(x); const Y = Math.round(y); if (X === 0 || Y === 0) return `M0 0L${X} ${Y}`;
      const s = Math.sign(X); const d = Math.sign(Y); const lane = X - (s * CANVAS_LANE) / 2; const r = Math.min(10, Math.abs(Y) / 2);
      return `M0 0H${lane - s * r}Q${lane} 0 ${lane} ${d * r}V${Y - d * r}Q${lane} ${Y} ${lane + s * r} ${Y}H${X}`;
    }
    /** The box around the islands and the hub (radius 64). */
    function canvasBounds(places) {
      const r = [{ x: -HUB_R, y: -HUB_R, w: HUB_R * 2, h: HUB_R * 2 }, ...Object.values(places)];
      const x = Math.min(...r.map((o) => o.x)); const y = Math.min(...r.map((o) => o.y));
      return { x, y, w: Math.max(...r.map((o) => o.x + o.w)) - x, h: Math.max(...r.map((o) => o.y + o.h)) - y };
    }
    /** Zoom `view` to `k` (CANVAS_ZOOM's range); the canvas point under (px, py) of the viewport stays there. */
    function canvasZoom(view, k, px, py) {
      const z = Math.min(CANVAS_ZOOM[1], Math.max(CANVAS_ZOOM[0], k));
      return { x: px - ((px - view.x) * z) / view.k, y: py - ((py - view.y) * z) / view.k, k: z };
    }
    /** The view that shows the canvas point (wx, wy) in the middle of a width × height viewport at zoom `k`. */
    const canvasCenter = (wx, wy, k, width, height) => { const z = Math.min(CANVAS_ZOOM[1], Math.max(CANVAS_ZOOM[0], k)); return { x: width / 2 - wx * z, y: height / 2 - wy * z, k: z }; };
    // Home: the hub in the middle at 100%. The layout has its sizes from the view, so every island is in view there.
    const canvasHome = (width, height) => canvasCenter(0, 0, 1, width, height);
    /** What an island shows at zoom `k`: far (only its count), near (its cards), close (every line of a card). */
    const canvasMode = (k) => (k < 0.5 ? 'far' : k < 0.95 ? 'near' : 'close');
    /** `lang()`: dsh's UI language; the Host gives the tasks' result lines in it (see installAssistantTodos). */
    function createTodos(lang = () => undefined) {
      const chats = new Map(); // chat id → frozen { items, tasks, projects, summary, at, busy, error }
      const seqs = new Map(); // chat id → number of the newest read
      const timers = new Map(); const lastRead = new Map();
      const details = new Map(); // `${chat id}|${project id}` → frozen { status: loading|ok|error, branch, commits, error }
      const listeners = new Set();
      // `refreshing`: a Refresh reads the lists now. `ask`: the Get summary request, { state: asking (the POST runs) |
      // waiting (the assistant writes it) | done | late (no new summary in STATUS_SUMMARY_WAIT_MS, or the turn ended
      // without one) | error, asked (Host time of the request), from (the first read that knows it), error, late (done after
      // it was late: any later summary ends it, so the panel does not open the window for it), quiet (you hid the row while
      // it waited), away (you left the Damon chat while it waited: its answer opens only the row) }. `shown`: the
      // summary card is open (only after Get summary, until its close button). `errorKind`: read | act.
      // `suggest`: the newest suggestion cards ({ at, items }); `sgAsk`: the Get suggestions request ({ state: asking (the
      // POST runs) | waiting (it runs) | stopping (the stop POST runs) | done | late | stopped | error, asked, from, error,
      // stopError (the last stop failed) }). The Host keeps it open while its notes subagent runs, so the browser has no
      // time limit of its own (2026-12-15).
      // `queueIgnored`: the items of your newest Queue: commands that the queue does not start again ([{ id, text, reason }]).
      // `excluded`: the projects that do not report to Damon ({ names: excludedIn's list, projects: their ids }), or null. The
      // Host leaves their items out; the panel leaves their `onay` options out (offerPart).
      const EMPTY = Object.freeze({ items: null, tasks: [], projects: [], summary: null, outage: null, queueIgnored: [], excluded: null, at: null, busy: false, error: null, errorKind: null, refreshing: false, ask: null, shown: false, suggest: null, sgAsk: null });
      const waits = new Map(); // chat id → the timer of its summary wait
      const sgDismiss = new Set(); // chats whose suggestion-card delete (×) runs: a second one does nothing
      let runs = 0; // stop() count: a summary request that stop() ended does nothing when its answer comes
      const emit = () => { for (const fn of [...listeners]) fn(); };
      const of = (id) => chats.get(id) ?? EMPTY;
      const patch = (id, next) => { chats.set(id, Object.freeze({ ...of(id), ...next })); emit(); };
      const items = (data) => (Array.isArray(data?.items) ? data.items : null);
      /** Stop the Get suggestions request on the Host (one stop POST). Used by stopSuggest and by a cancel that was
       * asked while the ask POST was still running (2026-12-22: "Yeni öneri getirme işlemi başlatıldığında istenirse
       * iptal edilebilsin"). */
      const sendStop = async (id) => {
        const run = runs; let failure;
        try {
          const response = await fetch(TODOS_ROUTE, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sessionId: id, action: 'suggestStop' }) });
          const data = await response.json().catch(() => ({}));
          if (run !== runs) return false;
          if (response.ok) {
            patch(id, { sgAsk: Object.freeze({ ...of(id).sgAsk, state: data.stopped === true ? 'stopped' : 'waiting' }) });
            if (data.stopped !== true) store.schedule(id);
            return true;
          }
          failure = data?.error ?? `HTTP ${response.status}`;
        } catch (error) { failure = String(error?.message ?? error); }
        if (run !== runs) return false;
        patch(id, { sgAsk: Object.freeze({ ...of(id).sgAsk, state: 'waiting', stopError: failure }) });
        return true;
      };
      const store = {
        of,
        detailsOf: (id, project) => details.get(`${id}|${project}`),
        subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
        /** Reads the chat's status; an answer older than a newer read or than an action is dropped. */
        async load(id, fresh = false) {
          clearTimeout(timers.get(id)); timers.delete(id); lastRead.set(id, Date.now());
          const mine = (seqs.get(id) ?? 0) + 1; seqs.set(id, mine);
          try {
            const ui = lang();
            const response = await fetch(`${TODOS_ROUTE}?sessionId=${encodeURIComponent(id)}${fresh ? '&refresh=1' : ''}${typeof ui === 'string' && ui !== '' ? `&lang=${encodeURIComponent(ui)}` : ''}`);
            const data = await response.json().catch(() => ({}));
            if (seqs.get(id) !== mine) return;
            if (!response.ok) { patch(id, { error: data?.error ?? `HTTP ${response.status}`, errorKind: 'read' }); return; }
            const off = data.on === false;
            const summary = off || !Number.isFinite(data.summary?.at) || !Array.isArray(data.summary?.projects) ? null : data.summary;
            // The summary that Get summary asked for: a summary not older than the request ends the wait (also a late one). A read
            // that started after the request and has no open request (the Host forgot it: its time limit, a dsh restart) or
            // a request whose turn ended without a summary (`missed`) ends the wait too: late, with the previous summary.
            const ask = of(id).ask;
            const open = ask?.state === 'waiting' || ask?.state === 'late';
            // A new summary that the Host marks `show` (a Get summary answer, the morning summary of a scheduled task) opens
            // the card, also at the first read after a reload. Not the summary that you closed (this browser keeps its time),
            // and not the answer to a request whose card you closed while it waited (`quiet`).
            if (open && ask.quiet === true && summary !== null && summary.at >= ask.asked) closeSummary(summary.at);
            const opens = summary?.show === true && summary.at !== of(id).summary?.at && summary.at !== closedSummary() && sameDay(summary.at, Date.now());
            const nextAsk = off ? null : !open ? ask : summary !== null && summary.at >= ask.asked ? Object.freeze({ ...ask, state: 'done', late: ask.state === 'late' })
              : ask.state === 'waiting' && mine >= ask.from && (data.missed === true || !Number.isFinite(data.asked)) ? Object.freeze({ ...ask, state: 'late' }) : ask;
            if (nextAsk !== ask && nextAsk?.state !== 'waiting') { clearTimeout(waits.get(id)); waits.delete(id); }
            // Get suggestions: cards not older than the request end it (also after it went late or was stopped: late cards
            // still open the window); a read that knows the request and finds it stopped ends it stopped, missed or forgotten
            // ends it late. A page without a request (a reload, a second window) takes the Host's open request.
            const suggest = off || !Number.isFinite(data.suggest?.at) || !Array.isArray(data.suggest?.items) ? null : data.suggest;
            const sg = of(id).sgAsk;
            const host = Number.isFinite(data.suggestAsked) ? data.suggestAsked : null;
            const hostOpen = host !== null && data.suggestMissed !== true && data.suggestStopped !== true;
            let nextSg = off ? null : ['waiting', 'late', 'stopped'].includes(sg?.state) && suggest !== null && suggest.at >= sg.asked ? Object.freeze({ ...sg, state: 'done' })
              : sg?.state === 'waiting' && mine >= sg.from && (host !== sg.asked || data.suggestMissed === true || data.suggestStopped === true)
                ? Object.freeze({ ...sg, state: host === sg.asked && data.suggestStopped === true ? 'stopped' : 'late' }) : sg;
            if (!off && hostOpen && !['asking', 'stopping'].includes(nextSg?.state) && !(host <= (nextSg?.asked ?? -Infinity))) nextSg = Object.freeze({ state: 'waiting', asked: host, from: mine });
            // The same object while nothing changed: the panel's stack effect does not run at each read.
            const excluded = off || !Array.isArray(data.excluded?.names) || !Array.isArray(data.excluded.projects) ? null
              : JSON.stringify(data.excluded) === JSON.stringify(of(id).excluded) ? of(id).excluded : data.excluded;
            patch(id, { items: off ? [] : items(data) ?? [], tasks: off || !Array.isArray(data.tasks) ? [] : data.tasks, projects: off || !Array.isArray(data.projects) ? [] : data.projects,
              summary, ask: nextAsk, suggest, sgAsk: nextSg, excluded, ...(opens ? { shown: true } : {}),
              outage: off || !Number.isFinite(data.outage?.at) || !Array.isArray(data.outage?.chats) ? null : data.outage, at: Number.isFinite(data.at) ? data.at : Date.now(),
              queueIgnored: off || !Array.isArray(data.queueIgnored) ? [] : data.queueIgnored.filter((i) => typeof i?.text === 'string' && ['reviewed', 'attempted'].includes(i.reason)),
              error: null, errorKind: null });
            if (data.translating === true) store.schedule(id); // the Host translates the result lines: read them soon
          } catch (error) { if (seqs.get(id) === mine) patch(id, { error: String(error?.message ?? error), errorKind: 'read' }); }
        },
        /** A read soon: merged with the other calls of a burst, at most one read per STATUS_GAP_MS. */
        schedule(id) {
          if (timers.has(id)) return;
          const wait = Math.max(STATUS_DELAY_MS, (lastRead.get(id) ?? 0) + STATUS_GAP_MS - Date.now());
          timers.set(id, setTimeout(() => { timers.delete(id); store.load(id); }, wait));
        },
        /** Refresh: the lists and the git details of the open projects again (shown when they come, in less than a second).
         * False while a Refresh of this chat reads (the button, a key and a second window all come here). */
        async refresh(id) {
          if (of(id).refreshing) return false;
          for (const key of [...details.keys()]) if (key.startsWith(`${id}|`)) details.delete(key);
          const started = Date.now();
          patch(id, { refreshing: true, error: null, errorKind: null });
          await store.load(id, true);
          // "Refreshing…" shows at least STATUS_BUSY_MS: a quick read does not only blink. A failed read ends it at once,
          // so its Try again works at once.
          const rest = of(id).errorKind === 'read' ? 0 : STATUS_BUSY_MS - (Date.now() - started);
          if (rest > 0) await new Promise((r) => { setTimeout(r, rest); });
          patch(id, { refreshing: false });
          return true;
        },
        /** Get summary: asks the assistant for a new summary (a hidden note, a model turn) and opens the card, which waits
         * up to STATUS_SUMMARY_WAIT_MS. One request at a time per chat (the button, a key and a second window all come
         * here): false while one is asked or awaited. */
        async askSummary(id) {
          if (of(id).ask?.state === 'asking' || of(id).ask?.state === 'waiting') return false;
          patch(id, { shown: true, ask: Object.freeze({ state: 'asking' }) });
          const run = runs; let failure;
          try {
            const response = await fetch(TODOS_ROUTE, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sessionId: id, action: 'summary' }) });
            const data = await response.json().catch(() => ({}));
            if (run !== runs) return false; // switched off meanwhile: no timer, no read
            if (response.ok && Number.isFinite(data.asked)) {
              // The reads that start from now on know the request: one without it ends the wait (see load).
              const from = (seqs.get(id) ?? 0) + 1;
              const summary = of(id).summary;
              const ready = summary !== null && summary.at >= data.asked;
              patch(id, { ask: Object.freeze({ state: ready ? 'done' : 'waiting', asked: data.asked, from, quiet: of(id).ask?.quiet, away: of(id).ask?.away }) });
              clearTimeout(waits.get(id)); waits.delete(id);
              if (!ready) {
                waits.set(id, setTimeout(() => { waits.delete(id); const a = of(id).ask; if (a?.state === 'waiting' && a.asked === data.asked) patch(id, { ask: Object.freeze({ ...a, state: 'late' }) }); }, STATUS_SUMMARY_WAIT_MS));
                store.schedule(id);
              }
              return true;
            }
            failure = data?.error ?? `HTTP ${response.status}`;
          } catch (error) { failure = String(error?.message ?? error); }
          if (run !== runs) return false;
          patch(id, { ask: Object.freeze({ state: 'error', error: failure }) });
          return true;
        },
        /** The chat's panel went (dsh shows another chat or a panel: it unmounts the chat body): the answer to a request that
         * waits now opens only the row (a new Get summary starts without the mark). */
        away(id) {
          const ask = of(id).ask;
          if ((ask?.state === 'asking' || ask?.state === 'waiting') && ask.away !== true) patch(id, { ask: Object.freeze({ ...ask, away: true }) });
          const sg = of(id).sgAsk;
          if (['asking', 'waiting', 'stopping'].includes(sg?.state) && sg.away !== true) patch(id, { sgAsk: Object.freeze({ ...sg, away: true }) });
        },
        /** Get suggestions ("Öneri getir" in the panel with no cards, else the suggestions window's own button): asks the
         * assistant for suggestion cards (a hidden note; the assistant reads the notes with a subagent). It waits as long
         * as the Host keeps the request. One request at a time per chat: false while one is asked, runs or is stopped.
         * `projects`: the workspace ids that you chose (none: all projects). A Host that is older than this page refuses
         * them as a bad request: the error `restart`. */
        async askSuggest(id, projects = []) {
          if (['asking', 'waiting', 'stopping'].includes(of(id).sgAsk?.state)) return false;
          patch(id, { sgAsk: Object.freeze({ state: 'asking' }) });
          const run = runs; let failure;
          try {
            const response = await fetch(TODOS_ROUTE, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sessionId: id, action: 'suggest', ...(projects.length > 0 ? { projects } : {}) }) });
            const data = await response.json().catch(() => ({}));
            if (run !== runs) return false;
            if (response.ok && Number.isFinite(data.asked)) {
              const cur = of(id).sgAsk;
              if (cur?.cancel === true) {
                patch(id, { sgAsk: Object.freeze({ ...cur, state: 'stopping', cancel: undefined, asked: data.asked, from: (seqs.get(id) ?? 0) + 1 }) });
                return await sendStop(id);
              }
              const ready = (of(id).suggest?.at ?? -Infinity) >= data.asked;
              patch(id, { sgAsk: Object.freeze({ state: ready ? 'done' : 'waiting', asked: data.asked, from: (seqs.get(id) ?? 0) + 1 }) });
              if (!ready) store.schedule(id);
              return true;
            }
            failure = projects.length > 0 && response.status === 400 && data?.error === 'bad request' ? 'restart' : data?.error ?? `HTTP ${response.status}`;
          } catch (error) { failure = String(error?.message ?? error); }
          if (run !== runs) return false;
          patch(id, { sgAsk: Object.freeze({ state: 'error', error: failure }) });
          return true;
        },
        /** Durdur in the suggestions window (or the panel row): the Host stops the request's notes subagent; the last
         * cards stay. A stop clicked while the ask POST still runs is remembered and sent as soon as the Host has the
         * request; otherwise one stop at a time (false otherwise). A failed stop keeps the request running with the
         * reason; `{stopped: false}` (the Host had ended it) leaves the answer to the next read. */
        async stopSuggest(id) {
          const cur = of(id).sgAsk;
          if (cur?.state === 'asking') { patch(id, { sgAsk: Object.freeze({ ...cur, cancel: true }) }); return true; }
          if (cur?.state !== 'waiting') return false;
          patch(id, { sgAsk: Object.freeze({ ...cur, state: 'stopping', stopError: undefined }) });
          return sendStop(id);
        },
        /** × of a suggestion card: removes that card on the Host (it is never proposed again). One delete runs per
         * chat: false while one runs. The answer's cards win over a read that started before it (as in `act`). */
        async dismissSuggest(id, index, at, item) {
          const current = of(id).suggest;
          if (sgDismiss.has(id) || !item || !current || current.at !== at) return false;
          // An earlier send in the chain may have shifted this card within the same batch.
          const same = (candidate) => JSON.stringify(candidate) === JSON.stringify(item);
          if (!same(current.items[index])) {
            index = current.items.findIndex(same);
            if (index < 0 || current.items.findLastIndex(same) !== index) return false;
          }
          sgDismiss.add(id);
          const run = runs;
          try {
            const response = await fetch(TODOS_ROUTE, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sessionId: id, action: 'suggestDismiss', index, at, item }) });
            const data = await response.json().catch(() => ({}));
            if (run !== runs) return false;
            seqs.set(id, (seqs.get(id) ?? 0) + 1); // a read that started before this delete is old now
            const suggest = !Number.isFinite(data.suggest?.at) || !Array.isArray(data.suggest?.items) ? null : data.suggest;
            if (of(id).suggest?.at !== at) return response.ok;
            patch(id, { suggest: response.ok ? suggest : of(id).suggest, ...(response.ok ? {} : { error: data?.error ?? `HTTP ${response.status}`, errorKind: 'act' }) });
            return response.ok;
          } catch (error) {
            if (run === runs) patch(id, { error: String(error?.message ?? error), errorKind: 'act' });
            return false;
          } finally { sgDismiss.delete(id); }
        },
        /** Close the summary card: it stays hidden until the next Get summary or the next morning summary (a request that
         * waits goes on unseen). */
        hideSummary(id) {
          const { summary, ask } = of(id);
          if (summary !== null) closeSummary(summary.at);
          patch(id, { shown: false, ...(['asking', 'waiting', 'late'].includes(ask?.state) ? { ask: Object.freeze({ ...ask, quiet: true }) } : {}) });
        },
        /** One project's git details (on its first open). */
        async loadProject(id, project) {
          const key = `${id}|${project}`;
          if (details.get(key)?.status === 'loading') return;
          details.set(key, Object.freeze({ status: 'loading' })); emit();
          try {
            const response = await fetch(`${TODOS_ROUTE}?sessionId=${encodeURIComponent(id)}&project=${encodeURIComponent(project)}`);
            const data = await response.json().catch(() => ({}));
            details.set(key, Object.freeze(response.ok ? { status: 'ok', branch: data.branch ?? null, commits: Array.isArray(data.commits) ? data.commits : [] } : { status: 'error', error: data?.error ?? `HTTP ${response.status}` }));
          } catch (error) { details.set(key, Object.freeze({ status: 'error', error: String(error?.message ?? error) })); }
          emit();
        },
        /** `remove` of item `itemId`; false while another action of this chat runs. */
        async act(id, itemId, action) {
          if (of(id).busy) return false;
          seqs.set(id, (seqs.get(id) ?? 0) + 1); // a read that started before this action is old now
          patch(id, { busy: true, error: null, errorKind: null });
          try {
            const response = await fetch(TODOS_ROUTE, { method: 'POST', headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ sessionId: id, id: itemId, action }) });
            const data = await response.json().catch(() => ({}));
            const list = items(data);
            seqs.set(id, (seqs.get(id) ?? 0) + 1); // a read that started while this action ran is old too
            patch(id, { busy: false, ...(list === null ? {} : { items: list }), error: response.ok ? null : data?.error ?? `HTTP ${response.status}`, errorKind: response.ok ? null : 'act' });
            return response.ok;
          } catch (error) { seqs.set(id, (seqs.get(id) ?? 0) + 1); patch(id, { busy: false, error: String(error?.message ?? error), errorKind: 'act' }); return false; }
        },
        /** Switched off: no timer stays, and an open summary request ends (switched on again, the card does not wait). */
        stop() {
          runs += 1;
          for (const timer of [...timers.values(), ...waits.values()]) clearTimeout(timer); timers.clear(); waits.clear();
          const open = (a) => a?.state === 'asking' || a?.state === 'waiting' || a?.state === 'stopping';
          for (const [id, state] of chats) if (open(state.ask) || open(state.sgAsk)) chats.set(id, Object.freeze({ ...state, ...(open(state.ask) ? { ask: null } : {}), ...(open(state.sgAsk) ? { sgAsk: null } : {}) }));
          emit();
        },
      };
      return store;
    }
    /** Where the panels go: chat id → its chat body element (from the seats in dsh's input dock). */
    function createSeats() {
      let seats = new Map(); const listeners = new Set();
      const emit = () => { for (const fn of [...listeners]) fn(); };
      return {
        getSnapshot: () => seats,
        subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
        set(id, host) { if (seats.get(id) !== host) { seats = new Map(seats); seats.set(id, host); emit(); } },
        clear(id, host) { if (seats.get(id) === host) { seats = new Map(seats); seats.delete(id); emit(); } },
      };
    }
    /** → of a to-do item: `text` goes at the end of the chat's composer (`shell`, dsh's input shell), on its own line after
     * the draft that is there, and the focus goes to the composer with the caret after it. Nothing is sent. False when
     * the composer refuses (it sends now, or it is not there). */
    function draftTodo(shell, text) {
      const s = shell?.snapshot; const actions = shell?.actions;
      if (typeof s?.draft !== 'string' || actions === undefined) return false;
      // dsh's span counts a chip as one character; the draft has the chip's text. ponytail: the shell's own detect text
      // (not in dsh's public contract) is the exact end: a claimed command is a chip on dsh 0.2.1, plain text on 0.2.0.
      // Without it, only reference chips are counted: with a command chip the end is past the span, so dsh refuses the
      // insert (a notice, no text at a wrong place). Upgrade when InputState gives the span length.
      const detect = shell.projection?.detectText;
      const end = typeof detect === 'string' ? detect.length : s.draft.length - (s.occurrences ?? []).reduce((n, o) => n + o.length - 1, 0);
      const lead = s.draft === '' || s.draft.endsWith('\n') ? '' : '\n';
      // The revision of the draft that `end` comes from: dsh refuses the insert when the draft changed since.
      if (!actions.insertText(`${lead}${text}`, { start: end, end, draftRev: s.draftRev })) return false;
      shell.focus?.();
      return true;
    }
    // In both RCs CommandClaim.submit runs in a later microtask, without the initiating event.
    // Keep a plain, editable draft. Only this shell's synchronous keyboard.submit sees the
    // native Send click / Enter and its source together. Programmatic actions.submit has no source.
    function armHandover({ shell, host, item, sessionId, displayed, projectScope, seats, status, queue, store, inputOf }) {
      const { id, projectId, text, created, scopeToken } = item;
      const root = shell.editor?.getRootElement?.();
      const seat = root?.closest?.('[data-composer-seat]');
      const original = shell.submit;
      const own = Object.hasOwn(shell, 'submit');
      const rev = shell.snapshot.draftRev;
      const until = Date.now() + 120000;
      const current = () => {
        const s = shell.snapshot;
        const rows = store.of(sessionId).items?.filter(i => i.id === id);
        const row = rows?.[0];
        return Date.now() < until && queue.getSnapshot().on === true && status.getSnapshot() === sessionId &&
          seats.getSnapshot().get(sessionId) === host && projectScope.getSnapshot() === projectId &&
          inputOf(sessionId) === shell && !shell.disposed && root.isConnected && shell.editor.getRootElement() === root &&
          root.closest('[data-conversation-session]') === host && host.getAttribute('data-conversation-session') === sessionId &&
          rows?.length === 1 && row.owner === 'user' && !row.options && !row.waiting && row.projectId === projectId &&
          row.created === created && row.text === text && row.scopeToken === scopeToken &&
          s.phase === 'plain' && s.draftRev === rev && s.draft === displayed &&
          s.attachmentIds?.length === 0 && s.occurrences?.length === 0;
      };
      if (!seat || typeof original !== 'function' || !shell.state?.subscribe || !shell.actions.setDraft ||
          !Number.isSafeInteger(rev) || !current()) return;
      const offs = [];
      let armed = true;
      function cancel() {
        if (!armed) return;
        armed = false;
        if (shell.submit === submit) {
          if (own) shell.submit = original;
          else delete shell.submit;
        }
        for (const off of offs) off();
      }
      // A native event is usable only during its own dispatch. No timed gesture window.
      let gesture;
      const capture = event => { gesture = event; };
      function submit(mode, source) {
        if (!armed) return;
        const e = gesture;
        const trusted = e?.isTrusted === true && e.eventPhase > 0 && (
          (source === 'click' && e.type === 'click' && findSend(root)?.contains(e.target)) ||
          (source === 'enter' && e.type === 'keydown' && e.key === 'Enter' && !e.repeat && !e.isComposing && root.contains(e.target)));
        const send = trusted && current() && root.innerText === displayed && root.getClientRects().length > 0;
        cancel();
        if (!send) return original.apply(this, arguments);
        // Consume before any await. An error (including unknown delivery) must never send to Damon.
        shell.actions.setDraft('');
        void (async () => {
          try {
            const response = await fetch(TODOS_ROUTE, { method: 'POST', headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ sessionId, id, action: 'handover', projectId, text, created, scopeToken }) });
            const data = await response.json().catch(() => null);
            if (!response.ok || typeof data?.sessionId !== 'string' || !data.sessionId) throw Error(data?.error || `HTTP ${response.status}`);
            if (seats.getSnapshot().get(sessionId) === host) store.schedule(sessionId);
          } catch (error) {
            if (inputOf(sessionId) === shell) shell.notify('error', String(error?.message ?? error));
          }
        })();
      }
      const check = () => { if (!current()) cancel(); };
      shell.submit = submit;
      for (const type of ['keydown', 'click']) {
        seat.addEventListener(type, capture, true);
        offs.push(() => seat.removeEventListener(type, capture, true));
      }
      for (const source of [shell.state, queue, store, status, seats, projectScope]) offs.push(source.subscribe(check));
      const timer = setTimeout(cancel, 120000);
      offs.push(() => clearTimeout(timer));
      return cancel;
    }
    const TodoIcon = ({ name, glyph }) => (primitives[name] === undefined ? React.createElement('span', { 'aria-hidden': true }, glyph) : React.createElement(primitives[name], { size: 14, 'aria-hidden': true }));
    /** A 14 px line icon in dsh's icon grid (16 px view box, 1 px stroke) for a shape that dsh's primitives do not have. */
    const lineIcon = (d) => React.createElement('svg', { width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true },
      React.createElement('path', { d }));
    const sameDay = (a, b) => { const x = new Date(a); const y = new Date(b); return x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth() && x.getDate() === y.getDate(); };
    const clockText = (at, locale) => { try { return new Date(at).toLocaleTimeString(locale || undefined, { hour: '2-digit', minute: '2-digit' }); } catch { return new Date(at).toISOString().slice(11, 16); } };
    /** "45 s", "12 min", "1.5 h" in the UI language. */
    function spanText(ms, locale) {
      const s = Math.max(0, ms / 1000);
      const [value, unit] = s < 60 ? [Math.round(s), 'second'] : s < 3600 ? [Math.round(s / 60), 'minute'] : [Math.round(s / 360) / 10, 'hour'];
      try { return new Intl.NumberFormat(locale || undefined, { style: 'unit', unit, unitDisplay: 'short', maximumFractionDigits: 1 }).format(value); } catch { return `${value} ${unit}`; }
    }
    const foldText = (s) => String(s ?? '').normalize('NFKD').replace(/\p{M}/gu, '').toLocaleLowerCase('tr');
    /** The Host's status answer (`data`: items, tasks, projects, summary, outage) as the panel groups it at `now`. Tether
     * ports this rule (`statusView` in tether/ios/Sources/Core.swift); test/fixtures/status-panel.json is the one table of
     * both. Owner groups (yours first, an empty group left out) with their waiting count, the items that wait longer than
     * TODO_OVERDUE_MS, the live tasks (working or waiting) and the ended ones, today's newest outage (the task rows that it
     * continued and the count of the other chats), today's summary and each project's summary line. `shown`: only a
     * summary that the panel shows (the web: its card is open; Tether: the Host marks it `show`, a Get summary answer or
     * the morning summary) gives the summary and the lines; a news turn's summary opens nothing. */
    function statusParts(data, now, shown = data?.summary?.show === true) {
      const items = Array.isArray(data?.items) ? data.items : [];
      const tasks = Array.isArray(data?.tasks) ? data.tasks : [];
      const isLive = (task) => task.state === 'running' || task.state === 'waiting';
      const groups = ['user', 'agent'].map((owner) => ({ owner, items: items.filter((i) => (i.owner === 'agent' ? 'agent' : 'user') === owner) }))
        .filter((g) => g.items.length > 0).map((g) => ({ ...g, waiting: g.items.filter((i) => i.waiting).length }));
      const o = data?.outage;
      const outage = Number.isFinite(o?.at) && Array.isArray(o?.chats) && sameDay(o.at, now) ? o : null;
      const listed = new Set(tasks.map((task) => task.id));
      const s = data?.summary;
      const summary = shown && Number.isFinite(s?.at) && Array.isArray(s?.projects) && sameDay(s.at, now) ? s : null;
      const projects = Array.isArray(data?.projects) ? data.projects : [];
      return { groups, overdue: new Set(items.filter((i) => i.waiting && now - i.waiting.since >= TODO_OVERDUE_MS).map((i) => i.id)),
        live: tasks.filter(isLive), ended: tasks.filter((task) => !isLive(task)),
        outage: outage === null ? null : { at: outage.at, resumed: new Set(outage.chats.map((c) => c.id)), others: outage.chats.filter((c) => !listed.has(c.id)).length },
        summary, lines: Object.fromEntries(projects.map((p) => [p.id, summary?.projects.find((x) => foldText(x.project) === foldText(p.title))?.text ?? null])) };
    }
    /** → of a Durum row: the text that goes into the composer. An item of the user gives the hand-over sentence (sent, the
     * assistant takes the item), including its workspace when assigned; an item of the assistant, a task and a project give their data, one field per line,
     * without ids. `row`: {item, overdue} | {task, outage (its clock text)} | {project, line}; `t`: the UI words; `span`:
     * a time span (ms) as text. Tether ports it (`statusInsert` in tether/ios/Sources/Core.swift);
     * test/fixtures/status-insert.json is the table of both. */
    function statusInsert(row, now, t, span) {
      const one = (s) => String(s ?? '').replace(/\s+/g, ' ').trim(); // one field, one line
      const { item, task, project } = row;
      if (item !== undefined) {
        if (item.owner !== 'agent') {
          const { text, projectId } = item;
          // Never trim a command into a different title or infer scope from a filter or title.
          const validScope = projectId === undefined ? !/^\[[\w-]+\]\s/u.test(text)
            : typeof projectId === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(projectId);
          if (!validScope || !text || text.trim() !== text || /[\p{Cc}\u2028\u2029]/u.test(text)) {
            return t('status.insert.item', { text: one(text) });
          }
          return `${t('todos.handoverMessage')} ${projectId === undefined ? '' : `[${projectId}] `}${text}`;
        }
        const w = item.waiting;
        return [t('status.insert.item', { text: one(item.text) }), t('status.insert.owner', { owner: ASSISTANT_NAME }),
          ...(w ? [t('status.insert.state', { state: [t('todos.waiting'), span(now - w.since), ...(row.overdue ? [t('todos.overdue')] : [])].join(' · ') }),
            t('status.insert.reason', { reason: one(w.reason) })] : [])].join('\n');
      }
      if (task !== undefined) {
        // The Host names a task without a label by its chat id: no title line then.
        return [...(task.title && task.title !== task.id ? [t('status.insert.task', { title: one(task.title) })] : []),
          t('status.insert.state', { state: `${t(`status.task.${task.noReply === true ? 'noReply' : task.state}`)} · ${span((task.ended ?? now) - task.started)}` }),
          ...(task.result ? [t('status.insert.result', { result: one(task.result) })] : []),
          ...(row.outage ? [t('status.outageRow', { time: row.outage })] : [])].join('\n');
      }
      return [t('status.insert.project', { title: one(project.title) }),
        row.line == null ? t('status.projectChats', { count: project.count }) : t('status.insert.summary', { text: one(row.line) })].join('\n');
    }
    /** Damon card stack (the Durum panel since 2026-11-19): a mark at the start of an item's text puts it on the Onay card
     * or in the tab of that name. "Onay:" (an approval that waits), "Sorun:" (an error or a risk on a live system),
     * "Senden:" (a step that Damon asks of you); the English marks work too. An item of yours without a mark is your own
     * note. */
    const CARD_MARKS = [['onay', /^(?:onay|approval)\s*:\s*/iu], ['sorun', /^(?:sorun|problem)\s*:\s*/iu], ['senden', /^(?:senden|for you)\s*:\s*/iu]];
    function cardMark(text) {
      const s = String(text ?? '');
      for (const [kind, re] of CARD_MARKS) { const m = re.exec(s); if (m !== null && s.length > m[0].length) return { kind, title: s.slice(m[0].length) }; }
      return { kind: null, title: s };
    }
    /** A short "(…)" at the end of a card's title (for example "Rapor dalı (canlı değil)") as the card's own tag. */
    const TITLE_TAG = /\s*\(([^()]{1,24})\)\s*$/u;
    function titleTag(text) {
      const s = String(text ?? ''); const m = TITLE_TAG.exec(s);
      return m === null || m.index === 0 || m[1].trim() === '' ? { title: s, tag: null } : { title: s.slice(0, m.index), tag: m[1].trim() };
    }
    const criticalItem = (item) => item.critical === true || /^(?:critical|kritik)\s*:\s*\S/u.test(foldLive(cardMark(item.text).title).trim());
    /** The Host's status answer as cards at `now`: one card per topic, in the groups sorun, senden, suruyor, bitti (the
     * panel's tabs, in this order). An item and a task with the same text (case and accents left out, after the
     * mark) are one card; the more urgent state wins (an error, then an item's wait, then the task's state). A task that
     * waits for you is a Sürüyor card, not a Senden card (Furkan, 2026-12-15: Damon relays its approval or question in the
     * chat); Senden holds the "Senden:" items and the items of Damon that wait. `approvals`: the
     * count of `onay` sentences that the chat offers now; `seen`: the end keys (`<task id>|<end>`) that you hid with Gördüm
     * or Gizle; `newSince`: the time that you last left the Bitti tab (a later end is new). Tether ports it (`statusCards`
     * in tether/ios/Sources/Core.swift); test/fixtures/status-cards.json is the table of both. */
    function statusCards(data, now, { approvals = 0, seen = new Set(), newSince = 0 } = {}) {
      const items = Array.isArray(data?.items) ? data.items : [];
      const tasks = Array.isArray(data?.tasks) ? data.tasks : [];
      // Turkish and English case both: "BUILD" and "Build", "SORGULARI" and "sorguları" are the same text.
      const same = (s) => foldText(s).replace(/ı/g, 'i').replace(/\s+/g, ' ').trim();
      const stateGroup = (task) => (task.state === 'failed' ? 'sorun' : task.state === 'running' || task.state === 'waiting' ? 'suruyor' : 'bitti');
      const groups = { sorun: [], senden: [], suruyor: [], bitti: [] }; const onay = []; const notes = []; const used = new Set();
      let n = 0;
      const add = (group, card) => {
        const { item, task } = card;
        const end = task === undefined ? undefined : task.ended ?? task.started;
        const since = group === 'senden' ? item?.waiting?.since ?? (task?.state === 'waiting' ? task.started : item?.created ?? task?.started)
          : group === 'suruyor' ? task?.started ?? item.created : group === 'bitti' ? end : item?.created ?? end;
        const seenKey = task === undefined ? undefined : `${task.id}|${end}`;
        // A Bitti card goes when the day ends (also on a page that stays open over midnight) or when you hid it (Gördüm, or
        // Gizle of a failed task). An item of the same topic stays on the list, so it stays as its own card (review 1).
        const gone = (group === 'bitti' && !sameDay(end, now)) || ((group === 'bitti' || group === 'sorun') && seen.has(seenKey));
        if (gone && item === undefined) return;
        if (gone) {
          const alone = card.mark === 'sorun' ? 'sorun' : item.waiting || card.mark === 'senden' ? 'senden' : item.owner === 'agent' ? 'suruyor' : null;
          if (alone === null) notes.push(item); else add(alone, { title: card.title, mark: card.mark, item });
          return;
        }
        groups[group].push({ group, key: item?.id ?? task.id, n: n++, since, seenKey, overdue: group === 'senden' && now - since >= TODO_OVERDUE_MS,
          fresh: group === 'bitti' && end > newSince, ...card });
      };
      const owners = projectOwners(data?.projects);
      for (const item of items) {
        const { kind, title } = cardMark(item.text);
        if (kind === 'onay') { onay.push(item); continue; }
        const owner = statusOwner(item, owners);
        const source = item.sourceSessionId ?? item.sessionId ?? item.chatId;
        const task = owner === null ? undefined : tasks.find((x) => !used.has(x.id)
          && (source == null || source === x.id) && statusOwner(x, owners, owners.has(x.id) || (x.chat && x.projectId == null && data?.projects != null)) === owner
          && same(x.title) === same(title));
        if (task !== undefined) used.add(task.id);
        const group = kind === 'sorun' || task?.state === 'failed' ? 'sorun' : item.waiting || kind === 'senden' ? 'senden'
          : task !== undefined ? stateGroup(task) : item.owner === 'agent' ? 'suruyor' : null;
        if (group === null) notes.push(item); else add(group, { title, mark: kind, item, task });
      }
      for (const task of tasks) if (!used.has(task.id)) add(stateGroup(task), { title: task.title, mark: null, task });
      // Sorun: a live-system item first; Senden: overdue first, then the longest wait; the rest: newest first. `n` keeps the
      // list order of equal ones (Swift's sort is not stable).
      const order = { sorun: (a, b) => (a.mark === 'sorun' ? 0 : 1) - (b.mark === 'sorun' ? 0 : 1) || b.since - a.since,
        senden: (a, b) => Number(b.overdue) - Number(a.overdue) || a.since - b.since, suruyor: (a, b) => b.since - a.since, bitti: (a, b) => b.since - a.since };
      for (const g of Object.keys(groups)) groups[g].sort((a, b) => order[g](a, b) || a.n - b.n);
      // The Onay card only with an Approve button (an `onay` sentence that the chat offers now). Without one, an "Onay:" item
      // shows nothing: no card, no count, no queue entry (Furkan, 2026-11-25: "onay butonu gelince görüyorum zaten").
      const approval = approvals === 0 ? null : { items: onay, since: onay.length === 0 ? null : Math.min(...onay.map((i) => i.created)) };
      return { approval, groups, notes, counts: { onay: approval === null ? 0 : 1, sorun: groups.sorun.length, senden: groups.senden.length,
        suruyor: groups.suruyor.length, bitti: groups.bitti.length, fresh: groups.bitti.filter((c) => c.fresh).length } };
    }
    /** The order of the items that wait for you in the one list; the first one is the active item (the keys act on it,
     * J/K move it). `cards`: statusCards;
     * `sentences`: the chat's `onay` sentences now; `options`: the labels of the option list of its newest answer (Option
     * picks, the "karar" type); `later`: the keys that you moved to the end with Sonra, in that order. Entries: the Onay
     * card (key `onay`), the choice (key `karar`), each Senden card (key `senden|<card key>`). Order: a live entry first
     * (liveApproval on its texts), then onay, karar, senden, then the stack's order; the `later` keys at the end. Tether
     * ports it (`statusQueue` in tether/ios/Sources/Core.swift); test/fixtures/status-queue.json is the table of both. */
    const QUEUE_KINDS = ['onay', 'karar', 'senden'];
    function statusQueue(cards, { sentences = [], options = [], later = [] } = {}) {
      const out = [];
      if (cards.approval !== null) out.push({ kind: 'onay', key: 'onay', live: [...sentences, ...cards.approval.items.map((i) => i.text)].some(liveApproval) });
      if (options.length > 0) out.push({ kind: 'karar', key: 'karar', live: options.some(liveApproval) });
      for (const card of cards.groups.senden) out.push({ kind: 'senden', key: `senden|${card.key}`, live: liveApproval(card.title), card });
      const rank = (e) => { const i = later.indexOf(e.key); return i >= 0 ? 100 + i : (e.live ? 0 : 10) + QUEUE_KINDS.indexOf(e.kind); };
      return out.map((e, n) => ({ e, n })).sort((a, b) => rank(a.e) - rank(b.e) || a.n - b.n).map(({ e }) => e);
    }
    /** An approval sentence that names a live target (the CANLI label): Auto review's live words, without its not-live
     * phrases ("yalnız yerel", "deploy ayrı onay"). A text that says "canlı değil" (any case, also "canli degil") is never
     * live, also when it names a deploy (2026-11-23: "deploy paketi test dalı … (canlı değil)" got CANLI; the ASCII form
     * kept "canli" because ğ was not folded). */
    const foldLive = (text) => String(text ?? '').normalize('NFC').toLocaleLowerCase('tr').replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g');
    const liveApproval = (text) => {
      const folded = foldLive(text);
      return !/canli\p{L}*\s+degil/u.test(folded) && APPROVAL_LIVE_WORD.test(folded.replace(APPROVAL_SCOPE_OFF, ' '));
    };
    /** A live word outside the "canlı değil" phrase (review 1, P2): the A key refuses such a sentence or Onay item, as on
     * main, also when the CANLI label stays off ("canlı sunucuda … (test sunucusu canlı değil)" still names a live target). */
    const namesLive = (text) => APPROVAL_LIVE_WORD.test(foldLive(text).replace(/canli\p{L}*\s+degil/gu, ' ').replace(APPROVAL_SCOPE_OFF, ' '));
    /** The live state of the assistant chat and its subagents as one short text: the panel reads the Host again when it
     * changes (a subagent starts, stops or waits; the assistant's turn starts or ends). */
    const childIdsOf = (list, id) => (list?.projectionsBySession?.[id]?.values?.subagentCatalog ?? []).filter((c) => c?.mode !== 'external').map((c) => c.id);
    const liveText = (statuses, list, ids) => ids.map((k) => { const st = statuses?.get?.(k); return `${(st?.running ?? list?.byId?.[k]?.running) ? 1 : 0}${st?.pendingInteraction?.kind ?? ''}`; }).join(',');
    /** The seat in dsh's input dock: only in the assistant chat, it gives the chat body to the panel (and nothing to draw). */
    function StatusSeat({ sessionId, status, seats }) {
      const id = React.useSyncExternalStore(status.subscribe, status.getSnapshot);
      const anchor = React.useRef(null);
      React.useLayoutEffect(() => {
        if (typeof id !== 'string' || id !== sessionId) return undefined;
        const host = anchor.current?.closest('[data-conversation-content]');
        if (host == null) return undefined;
        seats.set(sessionId, host);
        return () => seats.clear(sessionId, host);
      }, [id, sessionId]);
      return React.createElement('span', { ref: anchor, hidden: true });
    }
    /** dsh 0.2.3+ docks its Session panel (dsh-client-ui-session-panel: `#dsh-session-panel-<id>`, `data-session-panel=
     * "docked"`, top 12px, right 8px, 300–360px wide) at the top right of the chat, where the side stack is. Then the stack
     * goes under it at its width (Furkan, 2026-11-25: "Panelin altına") and the chat body gets no SEAT_ATTR padding: dsh's
     * end reserve keeps that column free, and the padding would move dsh's panel. Before it docks, the SEAT_ATTR padding
     * is dsh's end inset (TODOS_CSS), so dsh still finds the room to dock. Returns `{ top, right, width }` in px
     * of the chat body, or null: no docked panel (older dsh, the panel hidden or over the chat), so the stack stays as
     * before. Offsets leave out the panel's slide-in transform.
     * SEAT_END on the chat body is dsh's end inset from the last time its panel was docked. İşlem akışı has no such panel
     * and no inset, so the message box reads it there and stays where Sohbet had it. `seatEnd` keeps it with the width of
     * the chat body (the inset depends on it) until the chat shows without a docked panel; without it, TODOS_CSS uses 332px.
     * ponytail: Sohbet's inset is not known on İşlem akışı after a reload or a resize there with a docked panel, or after
     * dsh's panel opened or closed in another chat; the next switch to Sohbet then moves the box once. Upgrade when dsh keeps
     * its reserve in this view. */
    let seatEnd = null;
    function useDshPanelBox(host, sessionId) {
      const [box, setBox] = React.useState(null);
      React.useLayoutEffect(() => {
        let watched = null;
        const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => measure()) : null;
        const measure = () => {
          const el = host.ownerDocument?.getElementById?.(`dsh-session-panel-${sessionId}`);
          // Not under a panel that does not show (review: a blank gap above the stack). The reply cards (REPLIES_ATTR) hide
          // dsh's scroll body with visibility, but not dsh's panel in it (REPLY_CSS, 2026-12-14): the stack goes under it.
          const p = el != null && el.dataset?.sessionPanel === 'docked' && el.offsetParent != null && host.contains(el)
            && el.checkVisibility?.({ visibilityProperty: true }) !== false ? el : null;
          const seat = p === null ? 'open' : 'dsh'; // before the reads: they see the new padding and cap
          if (host.getAttribute?.(SEAT_ATTR) !== seat) host.setAttribute?.(SEAT_ATTR, seat);
          let next = null;
          if (p !== null) {
            const h = host.getBoundingClientRect(); const a = p.offsetParent.getBoundingClientRect();
            next = { top: Math.round(a.top - h.top + p.offsetTop + p.offsetHeight + 8), right: Math.round(h.right - a.left - p.offsetLeft - p.offsetWidth), width: p.offsetWidth };
            const inset = host.ownerDocument.defaultView?.getComputedStyle(host).getPropertyValue('--dsh-chat-end-inset').trim();
            // A panel that closes stays docked for dsh's 160 ms exit, but its reserve is gone at once.
            seatEnd = /^[\d.]+px$/.test(inset) && p.dataset.sessionPanelMotion !== 'exit' ? { width: host.clientWidth, inset } : null;
          } else if (seatEnd !== null && host.querySelector('[data-chat-flow]') !== null) seatEnd = null;
          const end = seatEnd !== null && seatEnd.width === host.clientWidth ? seatEnd.inset : '';
          if ((host.style?.getPropertyValue(SEAT_END) ?? '') !== end) host.style.setProperty(SEAT_END, end); // '' removes it
          if (p !== watched && ro !== null) { if (watched !== null) ro.unobserve(watched); if (p !== null) ro.observe(p); watched = p; }
          setBox((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
        };
        measure();
        ro?.observe(host);
        const unwatch = watchBody(measure, host.ownerDocument); // the panel comes and goes in dsh's aside layer
        // The reply cards cover the chat or show it again (REPLIES_ATTR on this chat body): watchBody skips that attribute.
        // `style`: dsh's width handle writes the chat width there, and the end inset depends on it.
        const mo = typeof MutationObserver === 'function' ? new MutationObserver(measure) : null;
        mo?.observe(host, { attributes: true, attributeFilter: [REPLIES_ATTR, 'style'] });
        return () => { unwatch(); mo?.disconnect(); ro?.disconnect(); host.removeAttribute?.(SEAT_ATTR); host.style?.removeProperty(SEAT_END); };
      }, [host, sessionId]);
      return box;
    }
    // dsh's workspace membership and title metadata, independent of the Host's recent activity limits.
    function conversationProjects(workspaces, list) {
      const archived = new Set(workspaces?.archivedSessionIds);
      const rows = workspaces?.items ?? [];
      const owners = new Map();
      for (const w of rows) for (const id of w.sessionIds ?? []) {
        owners.set(id, owners.has(id) && owners.get(id) !== w.workspaceId ? null : w.workspaceId);
      }
      return rows.filter((w) => w.workspaceId).map((w) => {
        const chats = [];
        for (const id of new Set(w.sessionIds)) {
          const chat = list?.byId?.[id];
          if (!chat || chat.blank || chat.origin === 'subagent' || archived.has(id) || owners.get(id) !== w.workspaceId) continue;
          chats.push({ id, title: chat.displayTitle || list.projectionsBySession?.[id]?.values?.title || chat.title || id, updated: chat.updatedAt ?? 0, running: chat.running === true });
        }
        chats.sort((a, b) => b.updated - a.updated);
        return { id: w.workspaceId, title: w.title?.trim() || w.path?.split(/[\\/]/).filter(Boolean).at(-1) || w.workspaceId, chats, count: chats.length };
      });
    }
    function ConversationNavigator({ project, openSession, close, t }) {
      const ref = React.useRef(null); const down = React.useRef(false);
      const [query, setQuery] = React.useState('');
      React.useLayoutEffect(() => {
        const d = ref.current;
        const off = modalEvents(d, close);
        showDialog(d);
        d.querySelector('input').focus();
        return off;
      }, []);
      const h = React.createElement;
      const term = statusFold(query.trim());
      const chats = project.chats.filter((c) => statusFold(c.title).includes(term));
      const label = t('status.projectSearch');
      return h('dialog', { ref, 'data-composer-plus-project-nav': project.id,
        style: { margin: '0 0 0 auto', padding: 0, width: 'min(420px, 100vw)', maxWidth: '100vw', height: '100dvh', maxHeight: '100dvh',
          border: 0, background: 'var(--dsw-alias-bg-base,#fff)', color: 'var(--dsw-alias-label-primary,#111)', boxShadow: '-6px 0 30px #0002' },
        'aria-modal': 'true', 'aria-labelledby': 'cp-project-nav-title', ...backdropClose(ref, down, close) },
        h('style', null, '[data-composer-plus-project-nav] button:hover{background:rgba(128,128,128,.14)!important}[data-composer-plus-project-nav] :focus-visible{outline:2px solid currentColor;outline-offset:-2px}'),
        h('div', { style: { display: 'flex', flexDirection: 'column', boxSizing: 'border-box', height: '100%', padding: 18, gap: 14 } },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 10 } },
            h('h2', { id: 'cp-project-nav-title', style: { flex: 1, margin: 0, fontSize: 16, overflowWrap: 'anywhere' } }, t('status.projectConversations', { project: project.title })),
            h('button', { type: 'button', style: { cursor: 'pointer', fontSize: 20, background: 'none', border: 0, color: 'inherit' }, 'aria-label': t('decide.close'), onClick: close }, '×')),
          h('input', { type: 'search', 'data-project-search': '', value: query, placeholder: label, 'aria-label': label,
            style: { padding: 8, font: 'inherit', color: 'inherit', background: 'transparent', border: '1px solid', borderRadius: 6 },
            onChange: (e) => setQuery(e.target.value) }),
          h('div', { role: 'status' }, chats.length ? t('status.chats') + ' · ' + chats.length : t('status.projectNoResults')),
          h('div', { style: { overflowY: 'auto' } }, chats.map((c) => h('button', { key: c.id, type: 'button', 'data-project-session': c.id,
            style: { display: 'block', textAlign: 'start', width: '100%', overflowWrap: 'anywhere', padding: 8, cursor: 'pointer', font: 'inherit', color: 'inherit', background: 'transparent', border: 0 },
            onClick: () => { close(); openSession(c.id); } }, c.title)))));
    }
    function StatusPanels({ seats, projectScope, useWorkspaces, ...rest }) {
      const map = React.useSyncExternalStore(seats.subscribe, seats.getSnapshot);
      const projectId = React.useSyncExternalStore(projectScope.subscribe, projectScope.getSnapshot);
      const workspaces = useWorkspaces?.((s) => s);
      const list = rest.useSessions?.((s) => s);
      const projects = React.useMemo(() => conversationProjects(workspaces, list), [workspaces, list]);
      // A stale Host response cannot resurrect a workspace removed from the native list.
      React.useLayoutEffect(() => { for (const p of projects) rest.knownNative.add(p.id); }, [projects]);
      if (createPortal === undefined || (!useWorkspaces && map.size === 0)) return null;
      const selected = projects.find((p) => p.id === projectId);
      const portals = [];
      // Remount on a scope change so a dialog, selected card or pending keyboard action cannot follow it.
      for (const [sessionId, host] of map) {
        const assistantWorkspaceId = sessionWorkspaceId(workspaces, projects, sessionId);
        portals.push(createPortal(React.createElement(StatusPanel, {
          key: JSON.stringify([sessionId, projectId, !!selected, assistantWorkspaceId ?? '']), sessionId, host, projectId, setProjectId: projectScope.set,
          projectsNative: projects, assistantWorkspaceId, ...rest }), host, sessionId));
      }
      return React.createElement(React.Fragment, null, portals);
    }
    /** The open "Search in this project" dialog request: set by the project right-click menu item (dsh's context menu
     * or the legacy ProjectPathMenu); cleared when the dialog closes or the assistantTodos feature is off. */
    const projectSearchRequest = (() => {
      let want = ''; let enabled = false; let native = false; const listeners = new Set();
      const emit = () => { for (const fn of [...listeners]) fn(); };
      return {
        getSnapshot: () => want,
        subscribe: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
        isEnabled: () => enabled,
        setEnabled: (on) => { enabled = on === true; if (!enabled && want !== '') { want = ''; emit(); } },
        hasNative: () => native,
        setNative: (on) => { native = on === true; },
        open: (id) => { if (enabled && typeof id === 'string' && id !== '') { want = id; emit(); } },
        close: () => { if (want !== '') { want = ''; emit(); } },
      };
    })();
    function ProjectSearchHost({ useWorkspaces, useSessions, projectScope, openSession, t }) {
      const requested = React.useSyncExternalStore(projectSearchRequest.subscribe, projectSearchRequest.getSnapshot);
      const workspaces = useWorkspaces?.((s) => s);
      const list = useSessions?.((s) => s);
      const projects = React.useMemo(() => conversationProjects(workspaces, list), [workspaces, list]);
      const project = requested === '' ? undefined : projects.find((p) => p.id === requested);
      React.useEffect(() => {
        if (requested === '') return;
        if (project === undefined) { projectSearchRequest.close(); return; }
        if (projectScope.getSnapshot?.() !== requested) projectScope.set(requested);
      }, [requested, project, projectScope]);
      if (createPortal === undefined || requested === '' || project === undefined) return null;
      return createPortal(React.createElement(ConversationNavigator, {
        project, close: () => projectSearchRequest.close(), t, openSession: (id) => {
          if (projectScope.getSnapshot?.() === requested && project.chats.some((c) => c.id === id)) { projectSearchRequest.close(); openSession(id); }
        } }), document.body, 'project-nav');
    }
    /** The approval sentences that a chat offers now, for its Onay card: OnayCodeBlocks (one per open chat, dsh's composer
     * dock, which has the chat's hooks) publishes `{ offer, state, empty }` here; the card stack reads it. */
    function createCardOffers() {
      // `approve`: the approval offers (OnayCodeBlocks); `choice`: the option offers (CardChoices) for the decision queue.
      // `stacks`: chat id → the card stacks that show in it, each with its `names` (offerPart).
      const maps = { approve: new Map(), choice: new Map() }; const stacks = new Map(); const listeners = new Set();
      const emit = () => { for (const fn of [...listeners]) fn(); };
      const put = (kind, id, value) => {
        const old = maps[kind].get(id);
        if (old === value || (old !== undefined && value !== undefined && sameOffer(old.offer, value.offer) && old.state === value.state && old.empty === value.empty)) return;
        maps[kind] = new Map(maps[kind]); if (value === undefined) maps[kind].delete(id); else maps[kind].set(id, value);
        emit();
      };
      return {
        of: (id) => maps.approve.get(id),
        choiceOf: (id) => maps.choice.get(id),
        subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
        set: (id, value) => put('approve', id, value),
        setChoice: (id, value) => put('choice', id, value),
        /** A card stack shows in chat `id`: its Approve buttons leave the reply (ApproveButtons) and go into the Onay card.
         * `names`: the stack leaves out what is about these excluded projects, so the reply keeps it (useReplyPart). */
        hasStack: (id) => stacks.has(id),
        excludedOf: (id) => stacks.get(id)?.at(-1).names,
        stack(id, names) {
          const own = { names };
          stacks.set(id, [...(stacks.get(id) ?? []), own]); emit();
          return () => { const rest = (stacks.get(id) ?? []).filter((s) => s !== own); if (rest.length > 0) stacks.set(id, rest); else stacks.delete(id); emit(); };
        },
      };
    }
    /** The Host's name rule for excluded projects (index.js projectKey and excludedIn, which describe it;
     * test/assistant-excluded.test.mjs compares them): whether `text` names an excluded project and no included one.
     * `names`: `[[key, excluded, ordinary], …]` from the Host, the longest first. An ordinary name ("test") counts only
     * when the text means the project (index.js meansProject). */
    const projectKey = (name) => statusFold(name).replace(/[-_\s]+/g, ' ').trim();
    const PROJECT_WORD = `(?:${'proje|proye|repo|workspace|проект|репозитор|dự án|परियोजना|प्रोजेक्ट|プロジェクト|项目|프로젝트'.normalize('NFKD').replace(/\p{M}/gu, '')})\\p{L}*`;
    const QUOTED_BEFORE = new RegExp(`(?<![\\p{L}\\p{N}_-])${PROJECT_WORD}\\s*["'\`\\p{Ps}\\p{Pi}]$`, 'u');
    const QUOTED_AFTER = new RegExp(`^["'\`\\p{Pe}\\p{Pf}\\p{Pi}]\\s*${PROJECT_WORD}`, 'u');
    const meansProject = (before, after) => (before.endsWith('[') && after.startsWith(']'))
      || (/^(?:[^:]{1,40}: ){0,2}$/.test(before) && /^(?: \([^()]*\))?: /.test(after)) || (before === '' && /^(?: \([^()]*\))?:?$/.test(after))
      || (QUOTED_BEFORE.test(before) && /^["'`\p{Pe}\p{Pf}\p{Pi}]/u.test(after)) || (/["'`\p{Ps}\p{Pi}]$/u.test(before) && QUOTED_AFTER.test(after));
    function excludedIn(text, names) {
      if (!names?.some(([, hit]) => hit)) return false;
      const words = names.map(([key]) => key.split(' ').map((w) => w.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&')).join('[-_\\s]+'));
      const line = statusFold(text).replace(/\s+/g, ' ').trim();
      const hits = [...line.matchAll(new RegExp(`(?<![\\p{L}\\p{N}_-])(?:${words.join('|')})(?![\\p{L}\\p{N}_-])`, 'gu'))].flatMap((m) => {
        const [, hit, ordinary] = names.find(([key]) => key === projectKey(m[0])) ?? [];
        return ordinary && !meansProject(line.slice(0, m.index), line.slice(m.index + m[0].length)) ? [] : [hit];
      });
      return hits.length > 0 && hits.every(Boolean);
    }
    /** The part of a chat's offer (`{ offer, state, empty }`) that is about excluded projects (`out`: true) or the rest
     * (false), or undefined when nothing is left. An approval sentence with its own button counts alone. The sentences
     * of an answer with tick boxes (one of approvalChoices' `groups`) can go in one message: one that is about an excluded
     * project keeps its group under the reply. An option list (no `from`) is one question, so it stays whole.
     * The options keep their numbers: Option picks' store takes such a part as it takes the whole offer. */
    function offerPart(shown, names, out) {
      if (shown === undefined || !names?.some(([, hit]) => hit)) return out ? undefined : shown;
      const { options, topic } = shown.offer;
      const about = options[0]?.from === undefined ? excludedIn([topic, ...options.map((o) => o.text)].join('\n'), names) : undefined;
      const hit = (o) => excludedIn(o.text, names);
      const { groups } = approvalChoices(options);
      const kept = options.filter((o) => (about ?? (groups.find((g) => g.includes(o)) ?? [o]).some(hit)) === out);
      return kept.length === 0 ? undefined : kept.length === options.length ? shown : { ...shown, offer: { ...shown.offer, options: kept } };
    }
    const CARD_SYMBOL = { onay: '●', sorun: '▲', senden: '◆', karar: '◇', suruyor: '○', bitti: '✓' };
    const statusTabs = new Map(); // the status panel's tab that you chose, per chat (until the page loads again)
    const suggestPicks = new Map(); // the projects that you chose for Get suggestions, per chat (until the page loads again)
    const DONE_SEEN_KEY = 'dsh-composer-plus.status-done-seen'; // when you last left the Bitti tab
    const readNumber = (key) => { try { return Number(localStorage.getItem(key)) || 0; } catch { return 0; } };
    /** The decision queue's "karar" entry: the option list at the end of the chat's newest answer (Option picks' offer, its
     * rules and its store), published like OnayCodeBlocks' approval offer: one per open chat, dsh's composer dock, which has
     * the chat's hooks. Draws nothing. */
    function CardChoices(props) {
      const { sessionId, offers } = props;
      const shown = useAnswerOffer({ ...props, seq: undefined }, parseOptions);
      React.useEffect(() => { offers.setChoice(sessionId, shown); }, [sessionId, shown?.offer, shown?.state, shown?.empty]);
      React.useEffect(() => () => offers.setChoice(sessionId, undefined), [sessionId]);
      return null;
    }
    /** Kararlar (Furkan, 2026-11-24: "notlar kısmı … kart olarak önüme gelsin, pop up gibi, tek tıkla geçebileyim"): your
     * notes (statusCards' `notes`) as one button in the panel; it opens a modal dialog with one decision card at a time
     * and then the other notes. A decision is a note with options (todo_list_add `options`) or a text that starts with
     * "Karar ver" / "Decide" or has "karar ver:" in it. */
    const DECISION_TEXT = /^(?:karar ver|decide)\b|karar ver\s*:/u;
    const isDecision = (item) => (Array.isArray(item?.options) && item.options.length >= 2) || DECISION_TEXT.test(foldLive(item?.text).trim());
    /** An option as the dialog shows it: the recommended mark ("(Önerilen)", "(Recommended)", Option picks' words) leaves
     * the label and the sent text and becomes a tag. */
    const decisionOption = (text) => {
      let recommended = false;
      const label = String(text ?? '').replace(/\s*[(（]\s*([^()（）\n]{1,40}?)\s*[)）]/gu, (whole, word) => (optionWordsOf().recommended.has(fold(word)) ? ((recommended = true), '') : whole)).trim();
      return { label: label === '' ? String(text ?? '') : label, recommended };
    };
    /** Your notes without the ones that you answered or removed on this page (`answered`: id → when). Damon removes an
     * answered item after he reads your message; until then it stays hidden (Furkan, 2026-11-26: an answered card came
     * back after 60 s while Damon's turn still ran, and an answer went again or with the wrong item). A failed send or
     * remove brings it back; a reload shows it again. The decisions (list order, the ids of `later` (Sonra) at the end in
     * that order) and the other notes. */
    function decisionQueue(notes, { answered = new Map(), later = [] } = {}, choice) {
      const open = (Array.isArray(notes) ? notes : []).filter((i) => !answered.has(i.id));
      const decisions = open.filter(isDecision).map((item, n) => ({ item, n, rank: later.indexOf(item.id) })).sort((a, b) => a.rank - b.rank || a.n - b.n).map(({ item }) => item);
      const others = open.filter((i) => !isDecision(i));
      // Generic Yes/No lists are not an identity. Require one unambiguous question and the full option texts.
      const topicOf = (text) => String(text ?? '').trim().replace(/^(?:karar ver|decide)\s*:\s*/iu, '');
      const topic = topicOf(choice?.offer.topic);
      if (!topic) return { decisions, notes: others };
      const signature = (labels) => JSON.stringify(labels.map((label) => decisionOption(label).label.trim()).sort());
      const live = signature(choice.offer.options.map((o) => o.text ?? o.label));
      const duplicates = decisions.filter((i) => topicOf(i.text) === topic && Array.isArray(i.options) && signature(i.options) === live);
      if (duplicates.length !== 1) return { decisions, notes: others };
      return { decisions: decisions.filter((i) => !duplicates.includes(i)), notes: others, duplicates };
    }
    /** Get suggestions (Furkan, 2026-11-27): a card's text goes as your message, so it is never an approval or a decision.
     * The same rule as the Host's (index.js suggestBlocked, which lists what it blocks; test/assistant-suggest.test.mjs
     * compares them). */
    const LOOK_FROM = 'ःઃ։܃܄࠱፡᛬︰᠃᠉⁚׃˸᎓꞉∶ːꓽɑꭤαаΑАᎪꓮƄЬᏏꞴΒⲂВᏴꓐꚝɓƃƂБƀҍҌѣѢᴄϲⲥсᲃꮯϹⲤСᏟꓚȼҫҪԁᏧꓒᎠꓓɗɖƌƋđĐÐƉꬲеҽΕЕᎬꓰɇɆҿꬵꞙƒʄẝքꞘϜꓝƑᵮɡᶃƍցԌᏀᏳꓖᶢɠǥǤһҺհᏂΗⲎНᎻꓧᵸɦꚕᏲⱧҢħћĦӉӇıɪɩιⲓіꙇւꭵᎥɨᵻᵼȷϳјյꞲͿЈᎫꓙɉɟɈΚⲔКᏦꓗƙⱩҚꝀҞꞮꟾƖꞁǀΙⲒІӏӀꓲⳐᏞꓡłŁɭƗƚɫΜϺⲘМᎷꓟӍոռΝⲚꓠɳƞŋηղɲƝᵰᴏᴑꬽοσⲟϭоᲂօΟⲞОՕꓳøꬾØɵꝋⲑөѳꮎꮻƟꝊθϑΘϴⲐӨѲᎾᏫꭴᎤþƿρϱϸⲣⳏрΡⲢⳎРᏢꓑƥᵽԛգզԚʠꭇꭈᴦⲅгꮁƦɌᎡᏒꓣɽɼɍғᵲꜱƽѕꮪЅՏᏕᏚꓢʂꟅᵴΤⲦТᎢꓔƭȾƮꚌҬŧŦƫᎿᵵꞟᴜꭎꭒʋυսՍꓴџᵾꮜɄᏌᴠνѵꮩѴᏙꓦɯꟺᴡⲽѡшԝաꮃꮤԜᎳᏔꓪѽꝡхꞳΧⲬХꓫҲɣᶌʏỿꭚγⲩуүΥϒⲨУҮᎩᎽꓬƴɏұɎҰᴢⱬⲍꮓⱫΖⲌᏃꓜʐƶƵȥȤᵶᴀʙᴅᴇɢʜᴊʟɴᴘʀᴛꜰᴋᴍꞯвнткκмετ';
    const LOOK_TO = ':::::::::::::::::::aaaaAAAAbbbBBBBBBbbbbbbbbbbccccccCCCCCccCdddDDdddddDDDeeeEEEEeEeffffffFFFFfggggGGGGgggGhhhhHHHHHHhhhHHhhHHHiiiiiiiiiiiiijjjjJJJJJjjJKKKKKkKKKKlllllllllllLLLlLllllMMMMMMMnnNNNnnnnnnNnooooooooooOOOOOooOoooooooOOOOOOOOOOOoOppppppppPPPPPPppqqqQqrrrrrrRRRRRrrrrrssssSSSSSsSsTTTTTtTTTTtTtttuuuuuuuUUuuuUUvvvvVVVwwwwwwwwwwWWWWwwxXXXXXXyyyyyyyyyYYYYYYYYyyyYYzzzzZZZZZzzZzZzabdeghjlnprtfkmqbhtkkmet';
    const LOOK_ALIKE = new RegExp(`[${LOOK_FROM}]`, 'gu');
    // upper: every look-alike gives a capital (for the CANLI DEPLOY line; an "ɑ" or "ø" there is not a lower-case word).
    const lookLatin = (s, upper = false) => s.replace(LOOK_ALIKE, (c) => (upper ? LOOK_TO[LOOK_FROM.indexOf(c)].toUpperCase() : LOOK_TO[LOOK_FROM.indexOf(c)]));
    // NFKD, then marks, format, invisible and control characters out (NEL is a line break; tab and newline stay).
    const unhide = (s) => s.normalize('NFKD').replace(/\x85/g, '\n').replace(/[\p{M}\p{Cf}\p{Default_Ignorable_Code_Point}\0-\x08\x0E-\x1F\x7F-\x9F\u2800]/gu, '');
    // "l" is written "i": the folded text reads l and i as one letter (Ι І Ӏ ӏ ı I l look alike; "ONAYIIYORUM" matches,
    // review 5). CANLI DEPLOY: each look-alike is a capital (lookLatin upper), I i l L read as one letter (written I:
    // "CANII DEPIOY"; ı and İ are i and I by then), and the words may touch (an invisible character between them is
    // removed; review 6). Only spaces and tabs before CANLI: \s* there would cross lines and cost n² on many blank lines.
    const SUGGEST_BLOCKED = /(?<![\p{sc=Latn}\p{N}])(?:(?:onayi(?:i|idir|iyorum|iyoruz|adim)|onay\s*ver(?:iyorum|dim)|izin\s*ver(?:iyorum|dim)|i\s*approve)(?![\p{sc=Latn}\p{N}])|(?:approved|karar|decision)\s*:)|canii\s*depioy\s+\S+\s+[0-9a-f]{7,40}(?![\p{sc=Latn}\p{N}])/u;
    const SUGGEST_LIVE = /^[^\S\r\n\u2028\u2029]*CANII\s*DEPIOY(?![\p{sc=Latn}\p{N}])/mu;
    const SUGGEST_MIXED = /(?<![\p{sc=Latn}\p{sc=Grek}\p{sc=Cyrl}])(?=(?:[\p{sc=Latn}\p{sc=Grek}\p{sc=Cyrl}]*?\p{sc=Latn}){3})(?=[\p{sc=Latn}\p{sc=Grek}\p{sc=Cyrl}]*[\p{sc=Grek}\p{sc=Cyrl}])/u;
    const suggestBlocked = (text) => {
      const raw = String(text ?? '');
      // The pairs before NFKD too: NFKD turns ϲ into ς, which looks like no Latin letter.
      const latin = lookLatin(unhide(lookLatin(raw)));
      return SUGGEST_LIVE.test(lookLatin(unhide(lookLatin(raw, true)), true).replace(/[ilL]/g, 'I')) || SUGGEST_MIXED.test(unhide(raw)) || SUGGEST_BLOCKED.test(latin.toLocaleLowerCase('tr').replace(/[ıl]/g, 'i'));
    };
    /** The message of a suggestion card ("Öneri: <title> — <text>" in the UI language), or null when it must not go. */
    function suggestionMessage(item, t) {
      const one = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
      if (one(item?.title) === '' || one(item?.text) === '') return null;
      const message = t('suggest.message', { title: one(item.title), text: one(item.text) });
      return [item.project, item.title, item.text, item.why, item.source, message].some(suggestBlocked) ? null : message;
    }
    /** The error line of a failed Get suggestions request (`restart`: this page is newer than the running Host). */
    const suggestError = (error, t) => (error === 'restart' ? t('suggest.restart') : t('suggest.failed', { error }));
    const DECIDE_ATTR = 'data-composer-plus-decide';
    const SUMMARY_ATTR = 'data-composer-plus-summary';
    const SUGGEST_ATTR = 'data-composer-plus-suggestions'; // the suggestions window (SuggestionsDialog)
    const DECIDE_CLICK_GUARD_MS = 400;
    const DECIDE_SENT_MS = 4000; // how long the "Gönderildi" line shows
    const DECIDE_PEEK_QUIET_MS = 3000; // no key or input for this long before the dialog opens by itself
    const DECIDE_PEEK_POLL_MS = 1000; // a new decision waits: check again (the message box, typing, a dialog) this often
    // A native modal <dialog> (showModal): the top layer over the whole page, the rest of the page inert (the focus stays
    // in the dialog), Esc closes it. The backdrop is dimmed and blurred, so the chat behind it cannot be read.
    const DECIDE_CSS = `dialog[${DECIDE_ATTR}]{box-sizing:border-box;width:min(560px,calc(100vw - 32px));max-height:min(86vh,720px);padding:0;border:.5px solid var(--dsw-alias-border-l1,rgba(127,127,127,.3));border-radius:var(--dsw-radius-xl,16px);background:var(--dsw-alias-bg-base,#fff);color:var(--dsw-alias-label-primary,#111);font-size:14px;line-height:20px;box-shadow:0 24px 64px rgba(0,0,0,.3);overflow:hidden}`
      + contrastVars(`dialog[${DECIDE_ATTR}]`)
      + `dialog[${DECIDE_ATTR}]::backdrop{background:rgba(0,0,0,.45);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}`
      + `[${DECIDE_ATTR}] .cp-dc-in{box-sizing:border-box;display:flex;flex-direction:column;gap:14px;max-height:min(86vh,720px);padding:18px 20px 20px;overflow-y:auto}`
      + `[${DECIDE_ATTR}] .cp-dc-top{display:flex;align-items:center;gap:8px}[${DECIDE_ATTR}] .cp-dc-top h2{flex:1;margin:0;font-size:15px;line-height:20px;font-weight:600}`
      + `[${DECIDE_ATTR}] .cp-dc-progress,[${DECIDE_ATTR}] .cp-dc-sub,[${DECIDE_ATTR}] .cp-dc-keys{color:var(--dsw-alias-label-tertiary,#888);font-size:12px;font-variant-numeric:tabular-nums}`
      + `[${DECIDE_ATTR}] .cp-dc-x{display:grid;place-items:center;width:28px;height:28px;padding:0;border:0;border-radius:999px;background:none;color:var(--dsw-alias-label-tertiary,#888);font:inherit;font-size:18px;cursor:pointer}`
      + `[${DECIDE_ATTR}] .cp-dc-card{display:flex;flex-direction:column;gap:12px;animation:cp-dc-in .18s ease-out}@keyframes cp-dc-in{from{opacity:0;transform:translateX(16px)}}`
      + `[${DECIDE_ATTR}] .cp-dc-q{margin:0;font-size:18px;line-height:26px;font-weight:600;overflow-wrap:anywhere}[${DECIDE_ATTR}] [data-dc-focus]:not(button){outline:none}`
      + `[${DECIDE_ATTR}] ul{margin:0;padding:0;list-style:none}[${DECIDE_ATTR}] .cp-dc-opts{display:flex;flex-direction:column;gap:8px}`
      + `[${DECIDE_ATTR}] .cp-dc-opt{box-sizing:border-box;display:flex;align-items:center;gap:10px;width:100%;min-height:44px;padding:10px 14px;border:.5px solid var(--dsw-alias-border-l3,rgba(127,127,127,.35));border-radius:var(--dsw-radius-lg,12px);background:none;color:inherit;font:inherit;text-align:left;overflow-wrap:anywhere;cursor:pointer}`
      + `[${DECIDE_ATTR}] .cp-dc-opt[data-recommended]{border-color:var(--dsw-alias-state-business-primary,#3b6cf6)}`
      + `[${DECIDE_ATTR}] .cp-dc-n{flex:none;display:grid;place-items:center;width:22px;height:22px;border-radius:6px;background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.15));font-size:12px;font-weight:600}`
      + `[${DECIDE_ATTR}] .cp-dc-tag{flex:none;margin-left:auto;padding:0 6px;border:.5px solid currentColor;border-radius:4px;font-size:11px;line-height:18px;color:var(--dsw-alias-state-business-primary,#3b6cf6);white-space:nowrap}`
      + `[${DECIDE_ATTR}] .cp-dc-acts{display:flex;flex-wrap:wrap;align-items:center;gap:8px}[${DECIDE_ATTR}] .cp-dc-other{display:flex;gap:8px}`
      + `[${DECIDE_ATTR}] .cp-dc-btn{flex:none;height:32px;padding:0 14px;border:.5px solid var(--dsw-alias-border-l3,rgba(127,127,127,.35));border-radius:999px;background:none;color:inherit;font:inherit;font-size:13px;white-space:nowrap;cursor:pointer}`
      + `[${DECIDE_ATTR}] .cp-dc-btn[data-primary]{border-color:transparent;background:var(--dsw-alias-state-business-primary,#3b6cf6);color:var(--dsw-alias-label-primary-foreground,#fff);font-weight:600}[${DECIDE_ATTR}] .cp-dc-btn[data-danger]{color:var(--dsw-alias-state-error-label,#d92d20)}`
      + `[${DECIDE_ATTR}] .cp-dc-other input{box-sizing:border-box;flex:1;min-width:0;height:32px;padding:0 12px;border:.5px solid var(--dsw-alias-border-l3,rgba(127,127,127,.35));border-radius:999px;background:none;color:inherit;font:inherit;font-size:13px}`
      + `[${DECIDE_ATTR}] .cp-dc-notes li{display:flex;align-items:center;gap:8px;padding:8px 0;border-top:.5px solid var(--dsw-alias-border-l3,rgba(127,127,127,.35))}[${DECIDE_ATTR}] .cp-dc-notes li>span{flex:1;min-width:0;overflow-wrap:anywhere}`
      + `[${DECIDE_ATTR}] h3{margin:0;font-size:13px;font-weight:600;color:var(--dsw-alias-label-secondary,#555)}[${DECIDE_ATTR}] .cp-dc-empty{margin:0;font-size:16px;font-weight:600}`
      + `[${DECIDE_ATTR}] .cp-dc-err{margin:0;font-size:12px;color:var(--dsw-alias-state-error-label,#d92d20)}[${DECIDE_ATTR}] [aria-disabled="true"],[${DECIDE_ATTR}] button:disabled{opacity:.5;cursor:default}`
      + `@media (hover:hover){[${DECIDE_ATTR}] .cp-dc-opt:hover:not([aria-disabled="true"]),[${DECIDE_ATTR}] .cp-dc-btn:not([data-primary]):hover:not(:disabled),[${DECIDE_ATTR}] .cp-dc-x:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.12))}}`
      + `[${DECIDE_ATTR}] button:focus-visible,[${DECIDE_ATTR}] input:focus-visible{outline:var(--dsw-focus-ring-width,2px) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary,#3b6cf6));outline-offset:1px}`
      // The selected option (the recommended one: Gönder and Enter send it), the "Gönderildi" line (an empty live region
      // keeps its place in the page for screen readers, with no height), and the peek: no backdrop, at the top of the
      // window, the message box below it stays in sight.
      + `[${DECIDE_ATTR}] .cp-dc-opt[data-selected]{box-shadow:inset 0 0 0 1.5px var(--dsw-alias-state-business-primary,#3b6cf6);background:color-mix(in srgb,var(--dsw-alias-state-business-primary,#3b6cf6) 8%,transparent)}`
      + `[${DECIDE_ATTR}] .cp-dc-ok{margin:0;font-size:12px;line-height:16px;color:var(--dsw-alias-label-secondary,#555)}[${DECIDE_ATTR}] .cp-dc-ok:empty{position:absolute;width:1px;height:1px;overflow:hidden}`
      + `[${DECIDE_ATTR}] .cp-dc-x[data-dc-nav]{font-size:22px}`
      + `dialog[${DECIDE_ATTR}][data-peek]{position:fixed;inset:64px 0 auto;z-index:50;margin:0 auto}dialog[${DECIDE_ATTR}][data-peek] .cp-dc-in{max-height:calc(100vh - 260px)}`
      // Get suggestions: the part under the card area (the state lines) and the suggestion cards (each one button); the ask
      // button is in the status panel.
      + `[${DECIDE_ATTR}] .cp-dc-sgs{display:flex;flex-direction:column;gap:8px;padding-top:12px;border-top:.5px solid var(--dsw-alias-border-l3,rgba(127,127,127,.35))}`
      + `[${DECIDE_ATTR}] .cp-dc-sgs-head{display:flex;align-items:baseline;gap:8px}[${DECIDE_ATTR}] .cp-dc-sgs-head h3{flex:1}`
      + `[${DECIDE_ATTR}] .cp-dc-sg{box-sizing:border-box;display:flex;flex-direction:column;gap:4px;width:100%;padding:10px 14px;border:.5px solid var(--dsw-alias-border-l3,rgba(127,127,127,.35));border-radius:var(--dsw-radius-lg,12px);background:none;color:inherit;font:inherit;text-align:left;overflow-wrap:anywhere;cursor:pointer}`
      + `[${DECIDE_ATTR}] .cp-dc-sg-top{display:flex;flex-wrap:wrap;align-items:center;gap:6px}[${DECIDE_ATTR}] .cp-dc-sg-top b{font-weight:600}[${DECIDE_ATTR}] .cp-dc-sg-top .cp-dc-tag{flex:0 1 auto;margin-left:0;white-space:normal;overflow-wrap:anywhere}`
      + `[${DECIDE_ATTR}] .cp-dc-sg-meta{font-size:12px;line-height:16px;color:var(--dsw-alias-label-secondary,#555)}`
      + `@media (hover:hover){[${DECIDE_ATTR}] .cp-dc-sg:hover:not([aria-disabled="true"]){background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.12))}}`
      + `@media (prefers-reduced-motion:reduce){[${DECIDE_ATTR}] .cp-dc-card{animation:none}}`
      // The summary window (SummaryDialog): wider, one card per project in a grid; the text can be selected.
      + `dialog[${SUMMARY_ATTR}]{width:min(880px,calc(100vw - 32px))}[${SUMMARY_ATTR}] .cp-sm-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,240px),1fr));gap:12px}`
      + `[${SUMMARY_ATTR}] .cp-sm-card{box-sizing:border-box;display:flex;flex-direction:column;gap:6px;padding:14px 16px;border:.5px solid var(--dsw-alias-border-l3,rgba(127,127,127,.35));border-radius:var(--dsw-radius-lg,12px);overflow-wrap:anywhere;-webkit-user-select:text;user-select:text;cursor:text}`
      + `[${SUMMARY_ATTR}] .cp-sm-card h3{font-size:15px;line-height:20px;color:var(--dsw-alias-label-primary,#111)}[${SUMMARY_ATTR}] .cp-sm-card p{margin:0}`
      + `[${SUMMARY_ATTR}] .cp-sm-link{padding:0;border:0;background:none;color:var(--dsw-alias-state-business-primary,#3b6cf6);font:inherit;text-align:left;cursor:pointer}@media (hover:hover){[${SUMMARY_ATTR}] .cp-sm-link:hover{text-decoration:underline}}`;
    /** The events of a native modal <dialog> (the Kararlar and the summary windows): Esc (its cancel event) and a close
     * without cancel (Chrome closes a modal dialog at a second Esc without a click between) call `close()`; its keys stay
     * in it (dsh's and the panel's key listeners on the page do not get them), `key` gets them. Gives the cleanup. */
    function modalEvents(d, close, key = () => {}) {
      const onCancel = (ev) => { ev.preventDefault(); close(); };
      const onKey = (ev) => { ev.stopPropagation(); key(ev); };
      const onClosed = () => { if (!d.open) close(); };
      d.addEventListener('cancel', onCancel); d.addEventListener('keydown', onKey); d.addEventListener('close', onClosed);
      return () => { d.removeEventListener('cancel', onCancel); d.removeEventListener('keydown', onKey); d.removeEventListener('close', onClosed); if (d.open) d.close?.(); };
    }
    const showDialog = (d) => { try { d.showModal(); } catch { d.setAttribute?.('open', ''); } };
    /** A click on the backdrop (the dialog has no padding) closes it: the pointer went down and up on it (a text selection
     * that ends outside the card does not close it). `down`: a ref of the component. */
    const backdropClose = (ref, down, close) => ({
      onPointerDown: (ev) => { down.current = ev.target === ref.current; },
      onClick: (ev) => { if (down.current && ev.target === ref.current) close(); down.current = false; },
    });
    /** The Kararlar dialog of chat `sessionId` (portaled into the page body; open while it is drawn). `notes`: statusCards'
     * notes; `decide` ({ answered, drafts, later, error }) and `setDecide`: the panel's state, so the panel's counts match and a
     * send that fails after the dialog closed still shows its reason (in the panel); `picks`: Option picks' store (`say`:
     * the send path and guard of Onayla and the option buttons); `remove(id)`: the panel's remove of an item ({ ok, error })
     * for Sil (the old × of a note; Damon's decision, 2026-11-24). Furkan, 2026-11-26 ("kararlara ok tuşları koy ileri geri
     * … seçtiğimi cevap olarak gönderip sonra sıradakine geçsin … gönder pasif olmasın"): ‹ › and ← → move between the
     * decisions without an answer; one click on an option (or 1–9) sends "Karar: <item> → <option>" at once and shows the
     * next card; the recommended option is preselected, and Gönder (never off) and Enter send the card's own "Başka bir
     * cevap" text, else that option. The item stays on the list (Damon removes it). `peek`: DecidePeek opened it by itself:
     * not modal, and it takes no focus, so what you type stays in the message box. */
    function DecisionDialog({ sessionId, notes, choice, duplicates = [], notesOnly = false, withNotes = false, decide, setDecide, picks, remove, busy = false, actError = null, t, lang, onClose, peek = false }) {
      const ref = React.useRef(null);
      const [skipped, setSkipped] = React.useState(() => new Set()); // Atla: in this opening only
      const [noteSkips, setNoteSkips] = React.useState(() => new Set());
      const [done, setDone] = React.useState(() => new Set()); // decisions answered or removed in this opening (the progress)
      // The "Başka bir cevap" text of each card (`decide.drafts`, id → text; the panel keeps it, so a closed dialog and a
      // send that fails after the close lose no text): a text goes only with the card that it was typed on (Furkan,
      // 2026-11-26: a text typed for one decision went with another decision that came in front of it).
      const drafts = decide.drafts;
      // The card on screen stays there by its id (a decision that comes in front of it does not take its place while you
      // type); when it leaves, the card at its place comes. ‹ › set it.
      const pinned = React.useRef(null); const place = React.useRef(0);
      const [, redraw] = React.useState(0);
      const [sent, setSent] = React.useState(null); // { text } of the answer that dsh took last (the "Gönderildi" line)
      const sending = React.useRef(new Set()); // the items whose message goes now: a second send of one does nothing
      const shown = React.useRef({ id: null, at: 0 }); // the card on screen and when it came (the key and click guards)
      const focusKey = React.useRef(null); // the card that got the focus
      const down = React.useRef(false); // the pointer went down on the backdrop
      const focusIn = React.useRef(false); // the focus went into the dialog last (not into the message box or the page)
      const keys = React.useRef(() => {});
      const close = React.useRef(onClose); close.current = onClose;
      const hadOpen = React.useRef(false);
      const { decisions, notes: others } = decisionQueue(notes, decide);
      // Live options retain their original offer. Never send them as todo answers.
      const pickItem = choice && { id: `choice:${choice.offer.seq}`, text: choice.offer.topic ?? t('queue.choiceTitle', { name: ASSISTANT_NAME }) };
      if (pickItem) decisions.unshift(pickItem);
      const live = decisions.filter((i) => !skipped.has(i.id));
      const found = live.findIndex((i) => i.id === pinned.current);
      const index = found >= 0 ? found : place.current < live.length ? place.current : 0; // after the last card: the first
      const current = live[index];
      pinned.current = current?.id ?? null; place.current = index;
      const shownNotes = notesOnly || withNotes ? others.filter((i) => !noteSkips.has(i.id)) : [];
      const skippedCount = decisions.filter((i) => skipped.has(i.id)).length;
      // After the last decision or note is answered, skipped or removed there is nothing left to show: the dialog
      // closes by itself (Furkan, 2026-12-21: "şu uyarı çıkmasın tamam gönder diyorum zaten"), no "Hepsi bitti" screen.
      // An empty dialog opened on purpose (nothing waiting) keeps its "Hepsi bitti" line.
      const openCount = (current === undefined ? 0 : 1) + shownNotes.length + skippedCount;
      if (openCount > 0) hadOpen.current = true;
      React.useLayoutEffect(() => {
        if (hadOpen.current && openCount === 0) close.current();
      }, [openCount]);
      React.useLayoutEffect(() => {
        const d = ref.current;
        if (d == null) return undefined;
        // The close of the switch from the peek to the modal dialog does not end it (it is open again then).
        const off = modalEvents(d, () => close.current(), (ev) => keys.current(ev));
        const doc = globalThis.document; const onFocus = (ev) => { focusIn.current = d.contains?.(ev.target) === true; };
        doc?.addEventListener?.('focusin', onFocus, true);
        return () => { doc?.removeEventListener?.('focusin', onFocus, true); off(); };
      }, []);
      // The peek opens with the `open` attribute: no backdrop, the page stays usable, and no focus move (show() and
      // showModal() run the dialog focusing steps). A click on the Kararlar button makes it modal. The checks for a modal
      // of the other features (Find in chat, KeepFocus, keys 1–9, Esc of the canvas) skip it (`dialog[open]:not([data-peek])`).
      React.useLayoutEffect(() => {
        const d = ref.current;
        if (d == null) return;
        if (!d.open) { if (peek) d.setAttribute?.('open', ''); else showDialog(d); return; }
        if (peek || d.matches?.(':modal') !== false) return;
        try { d.close(); d.showModal(); } catch { /* it stays open as it is */ }
        d.querySelector?.('[data-dc-focus]')?.focus?.();
      }, [peek]);
      // A new card, a changed notes list or the end: the focus goes to the question, the notes title or the end line (not
      // to an option: a second Enter must not answer the next card), so it stays in the dialog when a row goes. A peek
      // moves it only after you went into the dialog (the message box keeps it, and a key typed for the message box must
      // not pick an option); ‹ › keep it (pressed again, they go on).
      const view = current?.id ?? (shownNotes.length > 0 ? `notes:${shownNotes.map((i) => i.id).join(' ')}` : skippedCount > 0 ? 'back' : 'end');
      React.useLayoutEffect(() => {
        if (focusKey.current === view) return;
        // `first`: showModal() put the focus on the first button (‹), so the nav exception must not keep it there; the
        // focus goes to the question and Enter sends (the footer says so).
        const first = focusKey.current === null; focusKey.current = view;
        const d = ref.current; const active = globalThis.document?.activeElement;
        if ((peek && !focusIn.current) || (!first && d?.contains?.(active) === true && active.hasAttribute?.('data-dc-nav'))) return;
        d?.querySelector?.('[data-dc-focus]')?.focus?.();
      });
      // Esc closes a peek also while the focus is in the message box (a modal dialog closes by its cancel event).
      React.useEffect(() => {
        if (!peek) return undefined;
        const doc = globalThis.document;
        // preventDefault: the press is not the first Esc of dsh's stop sequence (two quick Esc stop Damon's turn).
        // An open menu or dialog of dsh (a command menu of the message box) takes its own Esc first.
        const onEsc = (ev) => {
          if (ev.key !== 'Escape' || ev.isComposing || ev.repeat || ev.defaultPrevented || popupShown(doc, ref.current)) return;
          ev.preventDefault(); close.current();
        };
        doc?.addEventListener?.('keydown', onEsc, true);
        return () => doc?.removeEventListener?.('keydown', onEsc, true);
      }, [peek]);
      React.useEffect(() => { if (sent === null) return undefined; const timer = setTimeout(() => setSent(null), DECIDE_SENT_MS); return () => clearTimeout(timer); }, [sent]);
      if (shown.current.id !== (current?.id ?? null)) shown.current = { id: current?.id ?? null, at: Date.now() };
      const one = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
      const mark = (id, on) => setDone((d) => { const next = new Set(d); if (on) next.add(id); else next.delete(id); return next; });
      const setError = (error) => setDecide((d) => ({ ...d, error }));
      const setAnswered = (id, on) => setDecide((d) => { const answered = new Map(d.answered); if (on) answered.set(id, Date.now()); else answered.delete(id); return { ...d, answered }; });
      const setDraft = (id, text) => setDecide((d) => { const next = new Map(d.drafts); if (text === '') next.delete(id); else next.set(id, text); return { ...d, drafts: next }; });
      /** One answer: the card leaves the queue at once, the message goes on Onayla's path; a failed send brings it back
       * (with its typed text) and keeps the reason in the panel's state (the panel shows it when the dialog is closed).
       * Quick answers wait in order (`chain`): each send starts after the one before, also after a send of Onayla or an
       * option button. While Damon works, dsh queues the message (or steers it into his turn): nothing is lost. */
      const chain = React.useRef(Promise.resolve());
      const idle = () => new Promise((resolve) => {
        if (!picks.of(sessionId).busy) { resolve(); return; }
        const off = picks.subscribe(() => { if (!picks.of(sessionId).busy) { off(); resolve(); } });
      });
      // A double click must not answer the next card too (it shows at the same place): a click that comes less than
      // DECIDE_CLICK_GUARD_MS after the last action does nothing.
      const lastAct = React.useRef(0);
      const ready = () => { if (Date.now() - lastAct.current < DECIDE_CLICK_GUARD_MS) return false; lastAct.current = Date.now(); return true; };
      const answer = (item, text, { note = false, typed = false } = {}) => {
        if (sending.current.has(item.id)) return undefined;
        sending.current.add(item.id);
        setError(null); setAnswered(item.id, true); if (!note) mark(item.id, true); if (typed) setDraft(item.id, '');
        const message = t(note ? 'decide.noteMessage' : 'decide.message', { item: one(item.text), answer: one(text) });
        chain.current = chain.current.then(async () => {
          let r;
          do { await idle(); r = await picks.say(sessionId, message); } while (r.busy === true);
          sending.current.delete(item.id);
          if (r.ok) { setSent({ text: one(text) || one(item.text) }); return; }
          // The card comes back on screen with its text (nothing is lost).
          setAnswered(item.id, false); if (!note) { mark(item.id, false); pinned.current = item.id; } if (typed) setDraft(item.id, text);
          setError(t('decide.failed', { error: r.error }));
        });
        return chain.current;
      };
      // Sil (the old × of a note): the panel's remove, at once, without a confirmation; a failure brings the card back and
      // the panel's error line says why.
      const drop = (item) => {
        if (busy || !ready()) return;
        const decision = isDecision(item);
        setError(null); setAnswered(item.id, true); if (decision) mark(item.id, true);
        remove(item.id).then((ok) => { if (!ok) { setAnswered(item.id, false); if (decision) mark(item.id, false); } });
      };
      const go = (step) => { const next = live[index + step]; if (next !== undefined) { pinned.current = next.id; redraw((n) => n + 1); } };
      const skip = () => { if (current !== undefined && ready()) setSkipped((s) => new Set([...s, current.id])); };
      const later = () => {
        if (current === undefined || !ready()) return;
        pinned.current = live[index + 1]?.id ?? current.id; // the next card comes (the last one stays)
        setDecide((d) => ({ ...d, later: [...d.later.filter((x) => x !== current.id), current.id] }));
      };
      const picking = current !== undefined && current === pickItem;
      const choose = async (option) => {
        if (picking) {
          if (choice.empty && !choice.state.busy && ready() && await picks.pick(sessionId, choice.offer, option.n)) {
            for (const item of duplicates) setAnswered(item.id, true);
          }
        } else if (ready()) answer(current, option.label);
      };
      const options = picking ? choice.offer.options : (current?.options ?? []).map((o, i) => ({ n: i + 1, text: o, ...decisionOption(o) }));
      const preset = options.find((o) => o.recommended); // preselected: Gönder and Enter send it when the field is empty
      const other = current === undefined ? '' : drafts.get(current.id) ?? '';
      const typed = one(other) !== '';
      const field = () => ref.current?.querySelector?.('.cp-dc-other input');
      // Gönder and Enter: the card's typed text, else the preselected option; nothing to send: the field gets the focus.
      // A key does not send an option that names a live system (a click does; the panel's A key has the same rule).
      const submit = (key) => {
        if (current === undefined) return;
        if (typed) { if (ready()) answer(current, other, { typed: true }); return; }
        if (preset === undefined || (key && [current.text, preset.label].some(namesLive))) { field()?.focus?.(); return; }
        if (ready()) answer(current, preset.label);
      };
      keys.current = (ev) => {
        if (ev.metaKey || ev.ctrlKey || ev.altKey || ev.isComposing || ev.keyCode === 229) return;
        if (current === undefined || ev.shiftKey || ev.repeat) return;
        const inField = ev.target?.closest?.('.cp-dc-other input') != null;
        if (!inField && ev.target?.closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return;
        if (!inField && (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight')) { ev.preventDefault(); go(ev.key === 'ArrowLeft' ? -1 : 1); return; }
        if (Date.now() - shown.current.at < OPTION_KEY_GUARD_MS) return;
        if (picking && (!choice.empty || choice.state.busy || ev.key === 'Enter')) return;
        // Enter on a button presses that button.
        if (ev.key === 'Enter' && (inField || ev.target?.closest?.('button') == null)) { ev.preventDefault(); submit(true); return; }
        const option = !inField && /^[1-9]$/.test(ev.key) ? options[Number(ev.key) - 1] : undefined;
        if (option !== undefined && ![current.text, option.label, option.text].some(namesLive)) { ev.preventDefault(); void choose(option); }
      };
      // The progress: the decisions done here that are not back in the queue, then the open ones.
      const doneHere = [...done].filter((id) => !decisions.some((i) => i.id === id)).length;
      const total = doneHere + decisions.length;
      const at = current === undefined ? total : doneHere + decisions.indexOf(current) + 1;
      const titleId = `cp-dc-${sessionId}-title`;
      const btn = (label, onClick, extra) => React.createElement('button', { type: 'button', className: 'cp-dc-btn', onClick, ...extra }, label);
      const nav = (dir) => {
        const off = dir === 'prev' ? index <= 0 : index >= live.length - 1;
        return React.createElement('button', { type: 'button', className: 'cp-dc-x', 'data-dc-nav': dir, 'aria-label': t(`decide.${dir}`), title: t(`decide.${dir}`), 'aria-disabled': off,
          onClick: () => { if (!off) go(dir === 'prev' ? -1 : 1); } }, React.createElement('span', { 'aria-hidden': true }, dir === 'prev' ? '‹' : '›'));
      };
      const sendName = typed ? t('decide.sendWhat', { answer: one(other) }) : preset === undefined ? t('decide.send') : t('decide.sendWhat', { answer: preset.label });
      const card = current === undefined ? null : React.createElement('div', { key: current.id, className: 'cp-dc-card', 'data-decision': current.id },
        React.createElement('p', { className: 'cp-dc-q', tabIndex: -1, 'data-dc-focus': '' }, current.text),
        picking ? (choice.state.error == null ? null : React.createElement('p', { role: 'alert' }, t('optionPicks.failed', { error: choice.state.error }))) : React.createElement('span', { className: 'cp-dc-sub' }, t('decide.added', { when: boardWhen(current.created, lang) })),
        options.length === 0 ? React.createElement('p', { className: 'cp-dc-sub', 'data-dc-none': '' }, t('decide.noOptions', { name: ASSISTANT_NAME }))
          : React.createElement('ul', { className: 'cp-dc-opts', role: 'list' }, options.map((o) => React.createElement('li', { key: o.n },
            React.createElement('button', { type: 'button', className: 'cp-dc-opt', 'data-option': String(o.n), ...(o.recommended ? { 'data-recommended': '' } : {}),
              ...(picking ? { disabled: !choice.empty || choice.state.busy, title: o.text } : {}), ...(!picking && !typed && o === preset ? { 'data-selected': '' } : {}), onClick: () => { void choose(o); } },
            React.createElement('span', { className: 'cp-dc-n', 'aria-hidden': true }, String(o.n)), React.createElement('span', null, o.label),
            o.recommended ? React.createElement('span', { className: 'cp-dc-tag' }, t('optionPicks.recommended')) : null)))),
        picking ? null : React.createElement('div', { className: 'cp-dc-other' },
          React.createElement('input', { type: 'text', value: other, maxLength: 500, placeholder: t('decide.other'), 'aria-label': t('decide.other'), onChange: (ev) => setDraft(current.id, ev.target.value) }),
          btn(t('decide.send'), () => submit(false), { 'data-primary': '', 'data-dc': 'send', 'aria-label': sendName, title: sendName })),
        React.createElement('div', { className: 'cp-dc-acts' },
          picking ? null : btn(t('decide.explain'), () => { if (ready()) answer(current, t('decide.explain')); }, { 'data-dc': 'explain', 'aria-label': `${t('decide.explain')}: ${current.text}` }),
          btn(t('decide.skip'), skip, { 'data-dc': 'skip' }), picking ? null : btn(t('queue.later'), later, { 'data-dc': 'later' }),
          picking ? null : btn(t('decide.remove'), () => drop(current), { 'data-danger': '', 'data-dc': 'remove', 'aria-disabled': busy, 'aria-label': `${t('decide.remove')}: ${current.text}` }),
          React.createElement('span', { className: 'cp-dc-keys' }, picking ? null : t('decide.keys'))));
      const rest = current !== undefined ? null : [
        shownNotes.length === 0 ? null : React.createElement('section', { key: 'notes', 'aria-labelledby': `${titleId}-notes` },
          React.createElement('h3', { id: `${titleId}-notes`, tabIndex: -1, 'data-dc-focus': '' }, t('decide.notesTitle')),
          React.createElement('ul', { className: 'cp-dc-notes' }, shownNotes.map((item) => React.createElement('li', { key: item.id, 'data-note': item.id },
            React.createElement('span', null, item.text),
            btn(t('cards.done'), () => { if (ready()) answer(item, '', { note: true }); }, { 'data-primary': '', 'aria-label': `${t('cards.done')}: ${item.text}` }),
            btn(t('decide.skip'), () => { if (ready()) setNoteSkips((s) => new Set([...s, item.id])); }, { 'aria-label': `${t('decide.skip')}: ${item.text}` }),
            btn(t('decide.remove'), () => drop(item), { 'data-danger': '', 'data-dc': 'remove', 'aria-disabled': busy, 'aria-label': `${t('decide.remove')}: ${item.text}` }))))),
        shownNotes.length > 0 || skippedCount > 0 ? null : React.createElement('p', { key: 'empty', className: 'cp-dc-empty', tabIndex: -1, 'data-dc-focus': '' }, t('decide.allDone')),
        React.createElement('div', { key: 'acts', className: 'cp-dc-acts' },
          skippedCount === 0 ? null : btn(t('decide.skipped', { count: skippedCount }), () => { pinned.current = null; place.current = 0; setSkipped(new Set()); }, { 'data-dc': 'back', ...(shownNotes.length === 0 ? { 'data-primary': '', 'data-dc-focus': '' } : {}) }),
          shownNotes.length > 0 ? null : btn(t('decide.close'), () => close.current(), { 'data-primary': '', 'data-dc': 'close' }))];
      return React.createElement('dialog', { ref, [DECIDE_ATTR]: '', ...(peek ? { 'data-peek': '' } : {}), role: 'dialog', 'aria-modal': peek ? 'false' : 'true', 'aria-labelledby': titleId,
        ...backdropClose(ref, down, () => close.current()) },
      React.createElement('style', null, DECIDE_CSS),
      React.createElement('div', { className: 'cp-dc-in' },
        React.createElement('div', { className: 'cp-dc-top' },
          React.createElement('h2', { id: titleId }, t(notesOnly ? 'cards.notesTab' : 'decide.title')),
          current === undefined ? null : nav('prev'),
          current === undefined ? null : React.createElement('span', { className: 'cp-dc-progress', 'data-dc-progress': '' }, `${at} / ${total}`),
          current === undefined ? null : nav('next'),
          React.createElement('button', { type: 'button', className: 'cp-dc-x', 'aria-label': t('decide.close'), title: t('decide.close'), onClick: () => close.current() }, React.createElement('span', { 'aria-hidden': true }, '×'))),
        // One live region for the whole opening (a region that comes with its text is not read by every screen reader).
        React.createElement('p', { className: 'cp-dc-ok', role: 'status', 'data-dc-sent': '' }, sent === null ? '' : t('decide.sent', { answer: sent.text })),
        decide.error == null ? null : React.createElement('p', { className: 'cp-dc-err', role: 'alert' }, decide.error),
        actError == null ? null : React.createElement('p', { className: 'cp-dc-err', role: 'alert' }, t('todos.failed', { error: actError })),
        card, rest));
    }
    // The suggestions window's own layout on DECIDE_CSS: the header and the status lines stay put, only the cards
    // scroll (their own box, so a scroll does not repaint the header or the blurred backdrop behind it). Only when the
    // open project list does not fit (a low window), the whole content scrolls, so the ask button stays in reach.
    const SUGGEST_CSS = `dialog[${SUGGEST_ATTR}][open]{display:flex;flex-direction:column}`
      + `[${SUGGEST_ATTR}] .cp-dc-in{overflow:hidden auto;max-height:none;flex:1;min-height:0}[${SUGGEST_ATTR}] .cp-dc-in>:not(.cp-sg-scroll){flex-shrink:0}`
      + `[${SUGGEST_ATTR}] .cp-sg-scroll{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;scrollbar-gutter:stable}`
      + `[${SUGGEST_ATTR}] .cp-sg-scroll:not(:empty){min-height:96px}`
      + `[${SUGGEST_ATTR}] .cp-sg-item{position:relative}[${SUGGEST_ATTR}] .cp-sg-item .cp-dc-sg{padding-right:42px}[${SUGGEST_ATTR}] .cp-sg-del{position:absolute;top:6px;right:6px}`;
    // The project dropdown of Get suggestions, in the panel and in the suggestions window. It opens in the page flow, so
    // no scroll box or dialog edge cuts it.
    const SUGGEST_PROJECTS_CSS = '.cp-sgp{min-width:0;font-size:12px;line-height:18px}'
      + '.cp-sgp-btn{display:flex;align-items:center;gap:6px;box-sizing:border-box;width:100%;min-height:28px;padding:4px;border:0;border-radius:var(--dsw-radius-md,8px);background:none;color:var(--dsw-alias-label-secondary,#555);font:inherit;text-align:left;cursor:pointer}'
      + '.cp-sgp-btn>:first-child,.cp-sgp-btn>:last-child{flex:none;display:inline-flex;align-items:center}.cp-sgp-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
      + '.cp-sgp-btn:disabled{cursor:default}'
      + '.cp-sgp-menu{display:flex;flex-direction:column;gap:6px;margin-top:4px;padding:8px;border:.5px solid var(--dsw-alias-border-l2,rgba(127,127,127,.35));border-radius:var(--dsw-radius-lg,12px)}'
      + '.cp-sgp-search{box-sizing:border-box;width:100%;min-width:0;height:28px;padding:0 8px;border:.5px solid var(--dsw-alias-border-l2,rgba(127,127,127,.35));border-radius:var(--dsw-radius-md,8px);background:none;color:inherit;font:inherit}'
      + '.cp-sgp-rows{max-height:min(240px,40vh);overflow-y:auto;overscroll-behavior:contain}'
      + '.cp-sgp-row{display:flex;align-items:center;gap:8px;min-height:28px;padding:2px 6px;border-radius:var(--dsw-radius-md,8px);cursor:pointer}.cp-sgp-row>input{flex:none;margin:0;accent-color:var(--dsw-alias-state-business-primary,#3b6cf6)}'
      + '.cp-sgp-empty:not(:empty){padding:4px 6px;color:var(--dsw-alias-label-tertiary,#888)}'
      + '@media (hover:hover){.cp-sgp-btn:enabled:hover,.cp-sgp-row:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.12))}}';
    /** Which projects Get suggestions looks at (Furkan, 2026-12-23: "dropdown şeklinde projeler listelensin default tümü
     * seçili olsun kullanıcı isterse bir veya birden fazla proje seçebilsin"): "All projects", or one or more of `projects`
     * ({ id, label }). `picked`: the chosen ids, empty: all; a tick on a project leaves "All projects", and the last tick
     * that goes brings it back. Esc and a click outside close the list. Without `onPick` it only names the project (the
     * panel's project filter chose it). */
    function SuggestProjects({ id, projects, picked, onPick, t }) {
      const ref = React.useRef(null); const search = React.useRef(null);
      const [open, setOpen] = React.useState(false);
      const [query, setQuery] = React.useState('');
      React.useEffect(() => {
        const root = ref.current;
        if (!open || root == null) return undefined;
        const doc = root.ownerDocument;
        // `click`, not `pointerdown`: the list is in the page flow, so an earlier close would move the button under the
        // pointer before its click.
        const onClick = (ev) => { if (!root.contains(ev.target)) setOpen(false); };
        // Not onKeyDown: the suggestions window stops its keys (modalEvents) before React gets them, and Esc would close it.
        const onKey = (ev) => {
          if (ev.key !== 'Escape' || ev.isComposing) return;
          ev.preventDefault(); ev.stopPropagation(); setOpen(false); root.querySelector('button')?.focus();
        };
        doc.addEventListener('click', onClick, true); root.addEventListener('keydown', onKey);
        search.current?.focus();
        return () => { doc.removeEventListener('click', onClick, true); root.removeEventListener('keydown', onKey); };
      }, [open]);
      const terms = statusFold(query.trim()).split(/\s+/).filter(Boolean);
      const shown = projects.filter((p) => terms.every((term) => statusFold(p.label).includes(term)));
      const label = picked.length === 0 ? t('board.allProjects') : picked.length === 1 ? projects.find((p) => p.id === picked[0])?.label : t('suggest.projectsCount', { count: picked.length });
      const row = (key, name, checked, onChange) => React.createElement('label', { key: `p-${key}`, className: 'cp-sgp-row', title: name },
        React.createElement('input', { type: 'checkbox', checked, 'data-suggest-project': key, onChange }), React.createElement('span', { className: 'cp-sgp-name' }, name));
      return React.createElement('div', { ref, className: 'cp-sgp' },
        React.createElement('style', null, SUGGEST_PROJECTS_CSS),
        React.createElement('button', { type: 'button', className: 'cp-sgp-btn', 'data-suggest-projects': String(picked.length), disabled: onPick === undefined, 'aria-expanded': open, ...(open ? { 'aria-controls': id } : {}),
          'aria-label': `${t('status.projects')}: ${label}`, title: `${t('status.projects')}: ${label}`, onClick: () => { setQuery(''); setOpen(!open); } },
        React.createElement(TodoIcon, { name: 'IconFolderOpenOutlineRegular', glyph: '▤' }), React.createElement('span', { className: 'cp-sgp-name' }, label),
        onPick === undefined ? null : React.createElement(TodoIcon, { name: 'IconChevronDownOutlineRegular', glyph: '▾' })),
        !open || onPick === undefined ? null : React.createElement('div', { id, className: 'cp-sgp-menu', role: 'group', 'aria-label': t('status.projects') },
          React.createElement('input', { ref: search, type: 'search', className: 'cp-sgp-search', value: query, placeholder: t('projectPicker.search'), 'aria-label': t('projectPicker.search'),
            autoComplete: 'off', spellCheck: false, onChange: (ev) => setQuery(ev.target.value) }),
          React.createElement('div', { className: 'cp-sgp-rows' },
            row('', t('board.allProjects'), picked.length === 0, () => onPick([])),
            shown.map((p) => row(p.id, p.label, picked.includes(p.id), () => onPick(picked.includes(p.id) ? picked.filter((x) => x !== p.id) : [...picked, p.id]))),
            // One live region while the list is open (a region that comes with its text is not read by every screen reader).
            React.createElement('div', { role: 'status', className: 'cp-sgp-empty' }, shown.length === 0 ? t('projectPicker.empty') : ''))));
    }
    /** The suggestions window (Furkan, 2026-12-09: independent of Kararlar): the newest Get suggestions cards in
     * their own modal dialog (DECIDE_CSS, like SummaryDialog). The panel opens it by itself when the asked cards
     * arrive (unless a dsh question waits, another dialog is open, you are typing, or you left the Damon chat:
     * then the panel row's badge shows them). One click on a card sends "Öneri: <title> — <text>" (never an
     * approval or a decision: suggestionMessage); a sent card leaves the list at once (decide.suggested, per chat). 2026-12-15:
     * its own "Öneri getir" / "Yeni öneri getir" (`onAsk`) asks for new cards; while a request runs, "Durdur" (`onStop`)
     * is in its place (one element, so the focus stays on it) and the last cards stay. Without `onAsk` there is no ask
     * button. `projects`, `picked`, `onPick`: the project dropdown over it (SuggestProjects), not while a request runs. */
    function SuggestionsDialog({ sessionId, suggest, sgAsk, decide, setDecide, picks, t, lang, onClose, onDismiss, onAsk, onStop, projects = [], picked = [], onPick }) {
      const ref = React.useRef(null); const down = React.useRef(false);
      const close = React.useRef(onClose); close.current = onClose;
      const one = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
      const [error, setError] = React.useState(null); // the last failed send's reason
      const [sent, setSent] = React.useState(null); // { text } of the card that dsh took last (the "Gönderildi" line)
      const sending = React.useRef(new Set()); // the cards whose message goes now: a second send of one does nothing
      const removing = React.useRef(new Set()); // the cards whose × delete runs now: a second click does nothing
      const chain = React.useRef(Promise.resolve()); // sends wait in order, as in DecisionDialog
      const lastAct = React.useRef(0); // the click guard (DECIDE_CLICK_GUARD_MS), as in DecisionDialog
      const idle = () => new Promise((resolve) => {
        if (!picks.of(sessionId).busy) { resolve(); return; }
        const off = picks.subscribe(() => { if (!picks.of(sessionId).busy) { off(); resolve(); } });
      });
      const ready = () => { if (Date.now() - lastAct.current < DECIDE_CLICK_GUARD_MS) return false; lastAct.current = Date.now(); return true; };
      React.useLayoutEffect(() => {
        const d = ref.current;
        if (d == null) return undefined;
        const off = modalEvents(d, () => close.current());
        if (!d.open) showDialog(d);
        d.querySelector?.('[data-dc-focus]')?.focus?.(); // the title, not the × (a screen reader reads it first)
        return off;
      }, []);
      const sgWait = sgAsk?.state === 'asking' || sgAsk?.state === 'waiting' || sgAsk?.state === 'stopping';
      const sgStopped = sgAsk?.state === 'stopped';
      const sgSent = decide.suggested ?? new Set();
      const sgItems = (Array.isArray(suggest?.items) ? suggest.items : []).map((item, i) => ({ item, index: suggest.indices?.[i] ?? i, key: JSON.stringify([suggest.at, item]), message: suggestionMessage(item, t) })).filter((s) => s.message !== null && !sgSent.has(s.key));
      const sendSuggestion = (s) => {
        const { item, key, message } = s;
        if (removing.current.has(key) || sgSent.has(key) || sending.current.has(key) || !ready()) return undefined;
        sending.current.add(key); setError(null);
        const mark = (on) => setDecide((d) => { const next = new Set(d.suggested ?? []); if (on) next.add(key); else next.delete(key); return { ...d, suggested: next }; });
        mark(true);
        chain.current = chain.current.then(async () => {
          let r;
          do { await idle(); r = await picks.say(sessionId, message); } while (r.busy === true);
          sending.current.delete(key);
          if (r.ok) { setSent({ text: one(item.title) }); await deleteSuggestion(s, true); return; }
          mark(false); setError(t('decide.failed', { error: r.error }));
        });
        return chain.current;
      };
      // × of a card: deletes it on the Host (never proposed again). A failed delete says so and keeps the card;
      // deleting the last card closes the window.
      const deleteSuggestion = (s, consumed = false) => {
        if (onDismiss === undefined || sending.current.has(s.key) || removing.current.has(s.key) || (!consumed && !ready())) return undefined;
        removing.current.add(s.key); setError(null);
        const remaining = sgItems.filter((x) => x.key !== s.key).length;
        const done = Promise.resolve().then(() => onDismiss(s.index, suggest.at, s.item)).catch(() => false);
        return done.then((ok) => {
          removing.current.delete(s.key);
          if (ok) { if (remaining === 0) close.current(); return; }
          setError(t('suggest.deleteFailed'));
        });
      };
      const sgLine = (cls, role, text, extra) => React.createElement('p', { className: cls, role, ...extra }, text);
      const titleId = `cp-sg-${sessionId}-title`;
      // One button: "Durdur" while a request runs (it waits while the ask or the stop POST runs), else the ask. The click
      // guard keeps a double click on the ask from stopping the request that it started.
      const stopOff = !(sgAsk?.state === 'waiting' || sgAsk?.state === 'asking');
      const sgAct = sgWait
        ? React.createElement('button', { key: 'sg-act', type: 'button', className: 'cp-dc-btn', 'data-dc': 'suggest-stop', 'aria-disabled': stopOff, onClick: () => { if (!stopOff && ready()) void onStop?.(); } }, t('suggest.stop'))
        : onAsk === undefined ? null : React.createElement('button', { key: 'sg-act', type: 'button', className: 'cp-dc-btn', 'data-primary': '', 'data-dc': 'suggest', title: t('suggest.rowHint', { name: ASSISTANT_NAME }), onClick: () => { if (ready()) void onAsk(); } },
          t(sgItems.length > 0 ? 'suggest.again' : 'suggest.row'));
      return React.createElement('dialog', { ref, [DECIDE_ATTR]: '', [SUGGEST_ATTR]: '', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId, ...backdropClose(ref, down, () => close.current()) },
        React.createElement('style', null, DECIDE_CSS),
        React.createElement('style', null, SUGGEST_CSS),
        React.createElement('div', { className: 'cp-dc-in' },
          React.createElement('div', { className: 'cp-dc-top' },
            React.createElement('h2', { id: titleId, tabIndex: -1, 'data-dc-focus': '' }, t('suggest.title')),
            sgItems.length === 0 ? null : React.createElement('span', { className: 'cp-dc-sub' }, t('suggest.when', { when: boardWhen(suggest.at, lang) })),
            React.createElement('button', { type: 'button', className: 'cp-dc-x', 'aria-label': t('decide.close'), title: t('decide.close'), onClick: () => close.current() }, React.createElement('span', { 'aria-hidden': true }, '×'))),
          React.createElement('p', { className: 'cp-dc-ok', role: 'status', 'data-dc-sent': '' }, sent === null ? '' : t('decide.sent', { answer: sent.text })),
          error == null ? null : React.createElement('p', { className: 'cp-dc-err', role: 'alert' }, error),
          !sgWait || sgAsk?.stopError == null ? null : sgLine('cp-dc-err', 'alert', `${t('suggest.stop')}: ${sgAsk.stopError}`),
          sgLine('cp-dc-ok', 'status', sgWait ? t('suggest.loading', { name: ASSISTANT_NAME }) : sgStopped ? t('status.task.stopped') : '', { 'data-dc-suggest-state': sgWait ? 'loading' : sgStopped ? 'stopped' : '' }),
          sgAsk?.state === 'late' ? sgLine('cp-dc-err', 'alert', t('suggest.late'), { 'data-dc-suggest-state': 'late' })
            : sgAsk?.state === 'error' ? sgLine('cp-dc-err', 'alert', suggestError(sgAsk.error, t), { 'data-dc-suggest-state': 'error' }) : null,
          sgWait || projects.length === 0 ? null : React.createElement(SuggestProjects, { key: 'sg-projects', id: `${titleId}-projects`, projects, picked, onPick, t }),
          React.createElement('div', { className: 'cp-dc-acts' }, sgAct),
          React.createElement('div', { className: 'cp-sg-scroll' }, sgItems.length === 0 ? null : React.createElement('ul', { className: 'cp-dc-opts', role: 'list', 'aria-labelledby': `${titleId}` }, sgItems.map((s) => {
          return React.createElement('li', { key: s.key, className: 'cp-sg-item' },
          React.createElement('button', { type: 'button', className: 'cp-dc-sg', 'data-suggestion': s.key, title: t('suggest.send', { title: one(s.item.title) }), onClick: () => { sendSuggestion(s); } },
          React.createElement('span', { className: 'cp-dc-sg-top' },
          s.item.project ? React.createElement('span', { className: 'cp-dc-tag' }, s.item.project) : null,
          React.createElement('b', null, s.item.title),
          s.item.unverified === true ? React.createElement('span', { className: 'cp-dc-tag', 'data-unverified': '' }, t('suggest.unverified')) : null),
          React.createElement('span', null, s.item.text),
          React.createElement('span', { className: 'cp-dc-sg-meta' }, t('suggest.why', { why: s.item.why })),
          React.createElement('span', { className: 'cp-dc-sg-meta' }, t('suggest.source', { source: s.item.source }))),
          onDismiss === undefined ? null : React.createElement('button', { type: 'button', className: 'cp-dc-x cp-sg-del', 'data-suggestion-delete': s.key, 'aria-label': t('suggest.delete', { title: one(s.item.title) }), title: t('suggest.delete', { title: one(s.item.title) }), onClick: (ev) => { ev?.stopPropagation?.(); void deleteSuggestion(s); } },
          React.createElement('span', { 'aria-hidden': true }, '×')));
          })))));
    }

    /** The summary window (Furkan, 2026-11-27: "özet de kartlar gibi olsun ortada açılsın her proje için ayrı bir kart
     * şeklinde görünsün"): the panel's summary (`summary`: { at, projects: [{ project, text }] }, 1 to 8 projects) as one
     * card per project in the Kararlar dialog's native modal <dialog> (DECIDE_CSS: size, blurred backdrop, header, ×). Esc,
     * × and a click on the backdrop close it (`onClose`). `link(name)`: a function that shows that project in the
     * Projects list, else undefined (the name is plain text). `waiting`: a newer summary is asked for. */
    function SummaryDialog({ sessionId, summary, waiting = false, link, t, lang, onClose }) {
      const ref = React.useRef(null); const down = React.useRef(false);
      const close = React.useRef(onClose); close.current = onClose;
      React.useLayoutEffect(() => {
        const d = ref.current;
        if (d == null) return undefined;
        const off = modalEvents(d, () => close.current());
        if (!d.open) showDialog(d);
        d.querySelector?.('[data-dc-focus]')?.focus?.(); // the title, not the × (a screen reader reads it first)
        return off;
      }, []);
      const titleId = `cp-sm-${sessionId}-title`;
      return React.createElement('dialog', { ref, [DECIDE_ATTR]: '', [SUMMARY_ATTR]: '', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId, ...backdropClose(ref, down, () => close.current()) },
        React.createElement('style', null, DECIDE_CSS),
        React.createElement('div', { className: 'cp-dc-in' },
          React.createElement('div', { className: 'cp-dc-top' },
            React.createElement('h2', { id: titleId, tabIndex: -1, 'data-dc-focus': '' }, `${t('status.summary')} · ${clockText(summary.at, lang)}`),
            React.createElement('button', { type: 'button', className: 'cp-dc-x', 'aria-label': t('decide.close'), title: t('decide.close'), onClick: () => close.current() }, React.createElement('span', { 'aria-hidden': true }, '×'))),
          waiting ? React.createElement('p', { className: 'cp-dc-sub' }, t('status.summaryWaiting')) : null,
          React.createElement('ul', { className: 'cp-sm-cards', role: 'list' }, summary.projects.map((p, i) => {
            const go = link?.(p.project);
            return React.createElement('li', { key: `${i}|${p.project}`, className: 'cp-sm-card' },
              React.createElement('h3', null, go === undefined ? p.project : React.createElement('button', { type: 'button', className: 'cp-sm-link', onClick: go }, p.project)),
              React.createElement('p', null, p.text));
          }))));
    }
    /** The element is in the page and drawn (not hidden by CSS or a closed parent). */
    const onScreen = (el) => el != null && el.isConnected !== false && (el.checkVisibility?.() ?? (el.getClientRects?.().length ?? 0) > 0);
    /** Another surface covers the element (`el`; for example dsh's fullscreen right panel over the chat body): the element at
     * the middle of its part in the viewport is not in it. False where the page has no elementFromPoint. */
    const covered = (doc, el) => {
      const r = el?.getBoundingClientRect?.();
      if (r == null || typeof doc?.elementFromPoint !== 'function') return false;
      const hit = doc.elementFromPoint((Math.max(r.left, 0) + Math.min(r.right, globalThis.innerWidth ?? r.right)) / 2, (Math.max(r.top, 0) + Math.min(r.bottom, globalThis.innerHeight ?? r.bottom)) / 2);
      return hit == null || el.contains?.(hit) !== true;
    };
    const POPUPS = 'dialog[open], [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], [aria-modal="true"]';
    /** A dialog or menu on screen (`except`: not this one). */
    const popupShown = (doc, except = null) => [...(doc?.querySelectorAll?.(POPUPS) ?? [])].some((el) => el !== except && except?.contains?.(el) !== true && onScreen(el));
    /** Kararlar by itself (Furkan, 2026-11-26: "yeni karar istediğinde input alanı boşsa otomatik olarak pop up
     * çıkartabilirsin damonda isem"): whether the dialog may open now. The window is shown, the Damon chat (`host`, its chat
     * body) is on screen, its message box is empty (`empty`: no text, no attachment), dsh asks nothing (`asked`), no other
     * dialog or menu is open, and no key or input came in the last DECIDE_PEEK_QUIET_MS (`lastInput`). */
    function canPeek({ doc = globalThis.document, host, empty = false, asked = '', lastInput = 0, now = Date.now() }) {
      if (doc?.visibilityState !== 'visible' || empty !== true || asked !== '' || now - lastInput < DECIDE_PEEK_QUIET_MS) return false;
      return onScreen(host) && !popupShown(doc);
    }
    const decideSeen = new Map(); // DecidePeek: chat id → the decision ids seen on this page (kept while the panel draws again)
    /** The panel's Kararlar state per chat ({ answered, drafts, later, error }), kept for the page: a panel that draws
     * again or mounts again reads it, and a send that ends after its panel went away (another chat on screen) still
     * reaches the panel that shows now (reviews 2 and 3). `decideOf` gives one stable object per state (a React store). */
    const decideKept = new Map(); const decideSubs = new Set();
    // `suggested`: the suggestion cards that went (`<at>:<index>`), so a card sends once.
    const decideOf = (id) => { let st = decideKept.get(id); if (st === undefined) { st = { answered: new Map(), drafts: new Map(), later: [], error: null, suggested: new Set() }; decideKept.set(id, st); } return st; };
    const decideSubscribe = (fn) => { decideSubs.add(fn); return () => { decideSubs.delete(fn); }; };
    const setDecideOf = (id, f) => { const next = typeof f === 'function' ? f(decideOf(id)) : f; decideKept.set(id, next); for (const fn of [...decideSubs]) fn(); };
    /** Opens the Kararlar dialog by itself (`onPeek`) once for each new decision (`ids`: the open decisions, space-separated;
     * null before the panel's first good read) while canPeek allows it. The decisions on the list at the panel's first
     * read of the page are not new; each decision that an open dialog (`open`) shows or that the peek opened for is seen
     * (decideSeen), so a closed dialog opens again only for a newer decision. `empty(sessionId)`: the message box is
     * empty. Draws nothing. */
    function DecidePeek({ sessionId, ids, open, host, asked, empty, onPeek }) {
      const lastInput = React.useRef(0);
      const latest = React.useRef(); latest.current = { host, asked, empty, onPeek }; // the poll reads the newest
      React.useEffect(() => {
        const doc = globalThis.document; const typed = () => { lastInput.current = Date.now(); };
        doc?.addEventListener?.('keydown', typed, true); doc?.addEventListener?.('input', typed, true);
        return () => { doc?.removeEventListener?.('keydown', typed, true); doc?.removeEventListener?.('input', typed, true); };
      }, []);
      React.useEffect(() => {
        if (ids === null) return undefined; // no good read of the list yet: nothing is new or seen
        const list = ids === '' ? [] : ids.split(' ');
        const seen = decideSeen.get(sessionId);
        if (seen === undefined) { decideSeen.set(sessionId, new Set(list)); return undefined; }
        if (open) { for (const id of list) seen.add(id); return undefined; }
        if (list.every((id) => seen.has(id))) return undefined;
        const check = () => {
          const now = latest.current;
          if (!canPeek({ host: now.host, empty: now.empty?.(sessionId), asked: now.asked, lastInput: lastInput.current })) return false;
          for (const id of list) seen.add(id);
          now.onPeek(); return true;
        };
        if (check()) return undefined;
        // Until the message box is empty, you stop typing and the chat is on screen.
        const timer = setInterval(() => { if (check()) clearInterval(timer); }, DECIDE_PEEK_POLL_MS);
        return () => clearInterval(timer);
      }, [sessionId, ids, open]);
      return null;
    }
    /** Damon reply cards (assistantReplyCards; Furkan, 2026-11-25: "şu sohbet yapısından kurtulmak istiyorum input alanı
     * aynı kalsın ama güncellemeleri bana kart olarak göster karardaki gibi olsun … sohbet göster gizle seçeneği olsun"): each
     * reply of the Damon chat is a card in the style of the Kararlar dialog, newest unread first. The chat is hidden by
     * default (REPLY_SHOWN_KEY keeps "Sohbeti göster"); the message box stays as it is. The data: dsh's chat nodes of the
     * chat (no Host call, no second data path), without a withdrawn reply (rule 9) or a fork's inherited one (rule 10). */
    const REPLY_READ_KEY = 'dsh-composer-plus.reply-cards-read';
    const REPLY_SHOWN_KEY = 'dsh-composer-plus.assistant-chat-shown';
    const REPLY_FEED_ATTR = 'data-composer-plus-reply-feed';
    const REPLIES_ATTR = 'data-composer-plus-replies'; // on dsh's chat body while the cards cover the chat
    const REPLY_MAX = 40; // ponytail: the feed shows the newest 40 replies (all their cards); older replies are in the chat (Sohbeti göster)
    const HISTORY_PAGES = 10; // dsh history pages (50 messages, two turns or more each) per ask: the first view, a Load earlier click, a trim
    /** Load earlier (Furkan, 2026-11-26: "hepsi birden gözükmesin öncekini yükle olayı burada da geçerli olsun performans
     * açısından"): the feed draws the cards of the newest REPLY_PAGE replies first, and each click on Load earlier (the
     * label and the look of dsh's own button above a chat) adds the next REPLY_PAGE older ones. The same 8 as the first
     * view of the assistant chat (ASSISTANT_TURNS). */
    const REPLY_PAGE = ASSISTANT_TURNS;
    /** The feed's cards from seq `floor` up (null before the first click: the newest REPLY_PAGE replies) and down to the
     * oldest card that is `unread` (no New card waits behind the button), among the newest REPLY_MAX replies, in the
     * order of `cards` (the feed's order does not change). By seq, so the parts of a reply stay together and a new reply
     * after a click shows without hiding a loaded one. `cut`: the oldest seq shown; `held`: an unread card holds the cut
     * below the floor (the feed then keeps `cut` as its floor, so the card stays after you read it); `older`: Load
     * earlier has more; `next`: the floor after one more click; `more`: the replies past REPLY_MAX (only in the chat). */
    function replyPage(cards, floor = null, unread = () => false) {
      const all = [...new Set(cards.map((c) => c.seq))].sort((a, b) => b - a); const seqs = all.slice(0, REPLY_MAX);
      // At least the newest page (also after a rollback took replies above the floor), then down to the oldest unread card.
      const base = Math.min(floor ?? Infinity, seqs[REPLY_PAGE - 1] ?? -Infinity); const low = seqs.at(-1) ?? Infinity;
      const cut = Math.max(low, Math.min(base, ...cards.filter((c) => c.seq >= low && unread(c)).map((c) => c.seq)));
      const shown = cards.filter((c) => c.seq >= cut); const n = seqs.filter((s) => s >= cut).length;
      return { shown, cut, held: cut < base, older: n < seqs.length, next: seqs[Math.min(n + REPLY_PAGE, seqs.length) - 1] ?? null, more: all.length - seqs.length };
    }
    const replyMemo = new WeakMap();
    /** The cards of a chat snapshot (dsh's chat nodes): `{ kind: 'reply', seq, turn, time, text }` for each settled reply
     * that the chat shows (a step with text and no tool call, its turn's closing answer, or any text in an ended turn whose
     * closing answer is only `[quiet]`, after a result that Auto review denied or a result line: hushedShown), not only `[quiet]` and not in
     * a quiet turn; `{ kind: 'error', seq, turn, time, message }` for each failed turn. In seq order. */
    const NO_SPANS = Object.freeze([]);
    /** The failure codes that dsh's chat shows with its own text (dsh-client-ui-chat MessageItem `failureMessage`, namespace
     * `chat`); the node's message is English or empty for them (review 8). */
    const FAILURE_KEYS = { ACCOUNT_SIGNED_OUT: 'accountSignedOut', INTERRUPTED: 'interrupted', ACCOUNT_SIGN_IN_REQUIRED: 'accountSignInRequired', QUOTA: 'quota', ACCOUNT_QUOTA: 'quota', AUTH: 'auth' };
    /** dsh's own text of a known failure code (its `chat` dictionary, the active language); '' when this dsh has no text for
     * it (dsh's lookup gives the key back) or the code is not known. */
    function failureTextOf(locale, code) {
      return typeof code === 'string' && Object.hasOwn(FAILURE_KEYS, code) ? chatTextOf(locale, `message.failure.${FAILURE_KEYS[code]}`) : '';
    }
    /** dsh's own text `key` of its `chat` dictionary in the active language; '' when this dsh has no text for it (dsh's
     * lookup gives the key back). In a language that dsh does not have, our pack's copy of the dictionary answers. */
    function chatTextOf(locale, key) {
      try { const text = locale?.bind?.('chat')?.(key); return typeof text === 'string' && text !== key ? text : ''; } catch { return ''; }
    }
    const asksYou = (text) => { const p = replyParts(text); return p.approvals.length > 0 || p.options.length > 0 || p.asks; };
    function replyCardsOf(chat, withdrawn = NO_SPANS, inherited = 0) {
      if (typeof chat !== 'object' || chat === null) return [];
      const hit = replyMemo.get(chat);
      if (hit !== undefined && hit.withdrawn === withdrawn && hit.inherited === inherited) return hit.cards;
      const closing = new Map(); const nodes = [...(chat?.nodes?.values?.() ?? [])];
      for (const n of nodes) if (n?.kind === 'turn-tail' && Number.isSafeInteger(n.data?.closing?.finalNode?.seq)) closing.set(n.data.turn, n.data.closing.finalNode.seq);
      const quiet = quietTurnSet(chat); const cards = []; const shown = hushedShown(chat);
      const kept = (seq) => seq >= inherited && !inSpans(withdrawn, seq);
      for (const n of nodes) {
        if (n?.kind === 'assistant-step' && n.data?.status === 'settled' && Array.isArray(n.data.blocks)) {
          const seq = n.data.finalNode?.seq; const text = answerText(n.data.blocks);
          if (!Number.isSafeInteger(seq) || text.trim() === '' || quietText(text) || quiet.has(String(n.data.turn)) || !kept(seq)) continue;
          // Text next to a tool call (not the turn's closing answer) is mostly a "looking at it" line: a card only when it
          // asks you for something (an approval, options, a "Senden:" line), which dsh 0.2.2 shows in the hidden chat (review 2).
          if (n.data.blocks.some((b) => b?.kind === 'tool-call') && closing.get(n.data.turn) !== seq && !asksYou(text) && !shown(n, text)) continue;
          // One card per topic (Furkan, 2026-11-26): a `---` line splits the reply; `key` names the part, `last` holds the options.
          // `id` is the read id (Furkan, 2026-11-26: "farklı okundular gelmesi lazım"): each part of a split reply has its own
          // ("seq:i"); a reply without `---` keeps its seq, so the read marks saved before stay valid.
          // ponytail: the id is the part's place; if a later split rule cuts an old reply in other parts, those parts can
          // show New again (and a client older than 2026-11-26 drops "seq:i" ids). Upgrade: a hash of the part's text.
          const parts = replySections(text);
          parts.forEach((part, i) => cards.push({ kind: 'reply', key: `${seq}:${i}`, id: parts.length > 1 ? `${seq}:${i}` : seq, seq, turn: n.data.turn, time: n.data.finalNode.time ?? n.data.time, text: part, last: i === parts.length - 1 }));
        } else if (n?.kind === 'turn-error' && Number.isSafeInteger(n.data?.seq) && kept(n.data.seq)) {
          cards.push({ kind: 'error', key: `${n.data.seq}:0`, id: n.data.seq, seq: n.data.seq, turn: n.data.turn, time: n.data.time, message: String(n.data.message ?? ''), code: typeof n.data.code === 'string' ? n.data.code : '' });
        }
      }
      cards.sort((a, b) => a.seq - b.seq); // stable: the parts of a reply keep their order
      replyMemo.set(chat, { withdrawn, inherited, cards });
      return cards;
    }
    /** The topics of a reply (Furkan, 2026-11-26: "birbirinden bağımsız konuları ayrı kartlar olarak göster"): the parts
     * between `---` lines (a line of 3 or more hyphens alone, outside a code block or an `onay` block), each trimmed;
     * empty parts are left out. A reply without such a line is one part. Tether's port: `replySections` (one table:
     * test/fixtures/reply-sections.json). */
    function replySections(text) {
      const out = [[]]; let fence = null;
      for (const line of String(text ?? '').replace(/\r\n?/g, '\n').split('\n')) {
        const m = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
        if (fence === null && m !== null && !(m[1][0] === '`' && m[2].includes('`'))) fence = m[1];
        else if (fence !== null && m !== null && m[1][0] === fence[0] && m[1].length >= fence.length && m[2].trim() === '') fence = null;
        else if (fence === null && /^ {0,3}-{3,}[ \t]*$/.test(line)) { out.push([]); continue; }
        out.at(-1).push(line);
      }
      const parts = out.map((l) => l.join('\n').trim()).filter((p) => p !== '');
      return parts.length === 0 ? [String(text ?? '')] : parts;
    }
    const plainText = (s) => String(s ?? '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\*\*|__|`/g, '').trim();
    // "![" outside inline code (review 7): a code span opens and closes with backtick runs of the same length (CommonMark),
    // and it becomes a space, so "!`x`[" is no "![" (review 8); an escaped "\`" opens no code span (review 9).
    const hasImage = (s) => String(s).replace(/(?<![`\\])(`+)(?!`).*?(?<!`)\1(?!`)/g, ' ').includes('![');
    /** A local image in a reply card, read as dsh's own chat reads it (Furkan, 2026-11-26: "kartlara görüntüler gelmiyor"):
     * the destination, decoded once and without its ?query or #fragment (dsh-client-ui-chat `localPathMediaUrl`), is
     * resolved against the chat's folder when it is relative (ChatView `fileImages`, dsh-util-workspace-path
     * `resolveWorkspacePath`) and read through dsh's authenticated file route (`fileMediaUrl`: `api/file?path=`). Only png,
     * jpg, jpeg, webp and gif files: for any other destination it gives undefined and dsh's Markdown shows the alt text, as it
     * does for an image that does not load. An http(s) image never comes here: dsh's Markdown loads it before. */
    function replyImageUrl(value, cwd, base = globalThis.document?.baseURI) {
      let path; try { path = decodeURIComponent(String(value).split(/[?#]/)[0]); } catch { return undefined; }
      const at = String(base ?? '');
      if (!/\.(?:png|jpe?g|webp|gif)$/i.test(path) || /[\u0000-\u001f\u007f]/.test(path) || !(/^https?:/.test(at) || at.startsWith('dsh-app://app/'))) return undefined;
      if (/^[a-z][a-z\d+.-]*:/i.test(path) && !/^[a-z]:[\\/]/i.test(path)) return undefined; // file:, data:, smb:: no request, as in dsh (review 10)
      if (!/^(?:\/|[A-Za-z]:[\\/]|\\\\)/.test(path)) {
        if (typeof cwd !== 'string' || cwd === '') return undefined;
        const sep = /^[A-Za-z]:[/\\]/.test(cwd) && cwd.includes('\\') ? '\\' : '/'; // a Windows folder keeps its own separator, as in dsh
        path = `${cwd.replace(/[/\\]+$/, '')}${sep}${path.replace(/^(?:\.?[/\\])+/, '')}`;
      }
      return /^[/\\]{2}/.test(path) ? undefined : new URL(`api/file?path=${encodeURIComponent(path)}`, at).href;
    }
    // One `pathImages` object per chat folder and one `labels` object per language: dsh's MarkdownText memoizes its parse
    // by their identity (as dsh's AssistantMarkdown keeps them stable), so a card is not parsed again at each draw.
    const replyImages = new Map(); const replyLabels = new Map();
    const pathImagesOf = (cwd) => { let p = replyImages.get(cwd); if (p === undefined) { p = { resolve: (value) => replyImageUrl(value, cwd) }; replyImages.set(cwd, p); } return p; };
    const mdLabelsOf = (t) => {
      const [copyLabel, copiedLabel, footnotes] = [t('board.copy'), t('board.copied'), t('board.footnotes')]; const key = `${copyLabel}\0${copiedLabel}\0${footnotes}`;
      let l = replyLabels.get(key); if (l === undefined) { l = { code: { copyLabel, copiedLabel }, footnotes }; replyLabels.set(key, l); } return l;
    };
    /** A reply as a card: `{ title, forYou, asks, body, details: [{ summary, body }], approvals, options }`. The title is the
     * first line when it is a heading or starts bold, else its first sentence; a "Senden:" / "For you:" line is the action
     * line (one with an image stays in the body, so the image shows; `asks` is true for either); `onay` blocks are the approval sentences (onayBlocks); the option list at the end (parseOptions) leaves the
     * body; a `> [!DETAILS] <summary>` quote stays closed; another callout keeps its label (`labels`: kind → label). */
    function replyParts(text, labels = {}) {
      const approvals = onayBlocks(text);
      const kept = []; let fence = null;
      for (const line of String(text ?? '').replace(/\r\n?/g, '\n').split('\n')) {
        const m = /^( {0,3})(?:(`{3,})([^`]*)|(~{3,})(.*))$/.exec(line);
        if (fence === null) {
          if (m !== null) fence = { mark: m[2] ?? m[4], onay: m[1] === '' && (m[3] ?? m[5]).trim().toLowerCase() === 'onay', lines: [] };
          (fence?.onay ? fence.lines : kept).push(line);
        } else {
          (fence.onay ? fence.lines : kept).push(line);
          if (m !== null && (m[2] ?? m[4])[0] === fence.mark[0] && (m[2] ?? m[4]).length >= fence.mark.length && (m[3] ?? m[5]).trim() === '') fence = null;
        }
      }
      if (fence?.onay) kept.push(...fence.lines); // an unclosed block is no approval: it stays text
      let lines = kept;
      const options = parseOptions(lines.join('\n'));
      if (options.length > 0) {
        while (lines.length > 0 && lines.at(-1).trim() === '') lines = lines.slice(0, -1);
        let at = lines.length - 1;
        while (at >= 0 && (lines[at].trim() === '' || /^[ \t]/.test(lines[at]) || OPTION_ITEM.test(lines[at]))) at--;
        lines = lines.slice(0, at); // the heading and the list are the option buttons
      }
      const body = []; const blocks = []; const pending = []; const details = []; let forYou = ''; let title = ''; let code = false; let asks = false; let youAt = -1;
      const flushText = () => { const text = pending.join('\n').replace(/\n{3,}/g, '\n\n').trim(); if (text !== '') blocks.push({ type: 'text', text }); pending.length = 0; };
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (/^ {0,3}(```|~~~)/.test(line)) code = !code;
        if (!code && /^ {0,3}>/.test(line)) {
          let j = i; const quote = [];
          while (j < lines.length && /^ {0,3}>/.test(lines[j])) { quote.push(lines[j].replace(/^ {0,3}> ?/, '')); j++; }
          const box = calloutOf(quote.join('\n'));
          const alert = box === undefined ? replyCalloutOf(quote.join('\n')) : undefined;
          // An image in the summary line goes to the section's text (a summary is plain text; review 4 of the card images).
          if (box?.kind === 'details') details.push(hasImage(box.title) ? { summary: '', body: `${box.title}\n\n${box.rest.trim()}`.trim() } : { summary: plainText(box.title), body: box.rest.trim() });
          else if (box !== undefined) { flushText(); blocks.push({ type: 'callout', kind: box.kind, text: box.rest.trim() }); body.push(`> **${labels[box.kind] ?? box.kind}**`, ...box.rest.split('\n').map((l) => `> ${l}`)); }
          else if (alert !== undefined) { flushText(); blocks.push({ type: 'callout', kind: alert.kind, text: alert.rest.trim() }); body.push(...lines.slice(i, j)); }
          else { body.push(...lines.slice(i, j)); pending.push(...lines.slice(i, j)); }
          i = j - 1; continue;
        }
        const you = code ? null : /^\s*(?:[-*+]\s+)?(?:\*\*|__)?(?:senden|for you)(?:\*\*|__)?\s*:\s*(?:\*\*|__)?\s*(.*?)\s*$/iu.exec(line);
        // A "Senden:" line with an image stays in the body, so the image shows (the action line is plain text; review 4); it
        // still asks you (`asks`: a card next to a tool call, review 5), is no title, and a title after it stays a title
        // (`youAt`, review 6), as without the image.
        if (you !== null && !asks && plainText(you[1]) !== '') { // only the first Senden line (review 7)
          asks = true; if (!hasImage(you[1])) forYou = plainText(you[1]); else { youAt = body.push(line) - 1; pending.push(line); }
          continue;
        }
        // A list line is no title ("1. Run the tests." would give "1." and break the list's numbering): it stays in the body.
        if (title === '' && !code && line.trim() !== '' && body.every((l, k) => k === youAt || l.trim() === '') && !/^\s*(?:[-*+]|\d{1,9}[.)])\s/.test(line)) {
          const heading = /^#{1,6}\s+(.+?)\s*#*\s*$/.exec(line);
          const bold = /^\s*(\*\*|__)(.+?)\1\s*(.*)$/.exec(line);
          const sentence = /^(.+?[.!?…])(?=\s|$)\s*(.*)$/u.exec(line.trim());
          // A title that would hold an image is no title: the line and its image stay in the body (reviews 1 and 2 of the
          // card images); "**Title** ![x](…)" keeps its bold title and the image goes to the body. Only "![" is tested: the first
          // sentence can end inside the alt text ("![Step 1. Login](…)", review 3).
          const pick = heading !== null ? heading[1] : bold !== null ? bold[2] : sentence !== null && sentence[1].length <= 200 ? sentence[1] : line;
          if (!hasImage(pick)) {
            if (heading !== null) title = plainText(heading[1]);
            else if (bold !== null) { title = plainText(bold[2]); if (bold[3].trim() !== '') { body.push(bold[3]); pending.push(bold[3]); } }
            else if (sentence !== null && sentence[1].length <= 200) { title = plainText(sentence[1]); if (sentence[2] !== '') { body.push(sentence[2]); pending.push(sentence[2]); } }
            else { const one = plainText(line); title = one.length > 160 ? `${one.slice(0, 159)}…` : one; }
            if (title !== '') continue;
          }
        }
        body.push(line);
        pending.push(line);
      }
      flushText();
      return { title, forYou, asks, body: body.join('\n').replace(/\n{3,}/g, '\n\n').trim(), blocks, details, approvals, options };
    }
    /** The read marks that this browser keeps (REPLY_READ_KEY): `{ [chat id]: { floor, read: [read id] } }`, a read id is a
     * reply's seq or "seq:i" for a part of a split reply (replyCardsOf `id`); junk reads as empty. */
    function readReplyMarks() {
      let raw; try { raw = JSON.parse(localStorage.getItem(REPLY_READ_KEY) ?? 'null'); } catch { raw = null; }
      const out = {};
      if (raw !== null && typeof raw === 'object' && !Array.isArray(raw)) {
        for (const [id, m] of Object.entries(raw)) if (Number.isSafeInteger(m?.floor)) out[id] = { floor: m.floor, read: Array.isArray(m.read) ? m.read.filter((x) => Number.isSafeInteger(x) || (typeof x === 'string' && /^\d{1,16}:\d{1,6}$/.test(x))) : [] };
      }
      return out;
    }
    const idSeq = (x) => (typeof x === 'number' ? x : Number(x.split(':')[0])); // the reply's seq of a read id
    const byReadId = (a, b) => idSeq(a) - idSeq(b) || String(a).localeCompare(String(b));
    /** `ids` read: the floor moves up over the replies of `cards` that are read in a row (the reply's seq, or each of its
     * parts), so the list stays short. */
    function markReplies(mark, ids, cards) {
      const read = new Set([...mark.read, ...ids]); let floor = mark.floor;
      for (const s of [...new Set(cards.map((c) => c.seq))].sort((a, b) => a - b)) {
        if (s <= floor) continue;
        if (!read.has(s) && !cards.every((c) => c.seq !== s || read.has(c.id))) break;
        floor = s;
      }
      return { floor, read: [...read].filter((x) => idSeq(x) > floor).sort(byReadId) };
    }
    /** A card is unread after the floor while neither its reply (an older whole-reply mark reads every part) nor the card is read. */
    const replyUnread = (mark, card) => mark !== undefined && card.seq > mark.floor && !mark.read.includes(card.seq) && !mark.read.includes(card.id);
    /** The canvas's Updates island: unread first, then the read ones; each reply newest first, its parts in order. The chat's feed (ReplyFeed)
     * keeps the time order of replyCardsOf instead (Furkan, 2026-11-26: "yeni gelen kart en altta gözüksün"). */
    const replyOrder = (cards, mark) => [...cards].sort((a, b) => Number(replyUnread(mark, b)) - Number(replyUnread(mark, a)) || b.seq - a.seq);
    /** The read id of the reply card that the canvas side panel opens (`reply|<card key>`); undefined for another card. */
    const sideReadId = (cards, key) => (typeof key === 'string' && key.startsWith('reply|') ? cards.find((c) => `reply|${c.key}` === key)?.id : undefined);
    /** The read store: at the first view of a chat (`start`), every reply up to the chat's newest seq counts as read. A
     * write merges what another window saved (the higher floor, both lists). */
    function createReplyRead() {
      let marks = readReplyMarks(); const listeners = new Set();
      const save = (id, next) => {
        const now = readReplyMarks(); const old = now[id];
        const floor = Math.max(old?.floor ?? next.floor, next.floor);
        const merged = { floor, read: [...new Set([...(old?.read ?? []), ...next.read])].filter((x) => idSeq(x) > floor).sort(byReadId).slice(-200) };
        now[id] = merged; const ids = Object.keys(now); for (const k of ids.slice(0, Math.max(0, ids.length - 50))) delete now[k];
        try { localStorage.setItem(REPLY_READ_KEY, JSON.stringify(now)); } catch { /* storage blocked: this page only */ }
        marks = { ...marks, [id]: merged };
        for (const fn of [...listeners]) fn();
      };
      return {
        of: (id) => marks[id],
        subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
        // A whole seq: dsh's turn-tail node (the chat's newest) sits at its turn's end seq + 0.1, and readReplyMarks keeps
        // only whole floors (a fraction would make every card read again at the next load).
        start: (id, floor) => { if (marks[id] === undefined) save(id, { floor: Math.floor(floor), read: [] }); },
        mark(id, ids, cards) {
          const m = marks[id]; if (m === undefined) return;
          const next = markReplies(m, ids, cards);
          if (next.floor !== m.floor || next.read.join() !== m.read.join()) save(id, next);
        },
        all: (id, top) => save(id, { floor: Math.max(Math.floor(top), marks[id]?.floor ?? -1), read: [] }),
      };
    }
    /** What the reply cards of a chat snapshot depend on: its nodes, its newest seq and how many steps settled or run. A
     * streamed chunk changes none of them. */
    const replySig = (chat) => {
      let settled = 0; let running = 0;
      for (const n of chat?.nodes?.values?.() ?? []) { if (n?.data?.status === 'settled') settled++; else if (n?.data?.status === 'running') running++; }
      return `${chatStateKey(chat)}|${settled}|${running}`;
    };
    /** The chat snapshot that the reply cards read, as a store (undefined: no chat to read). dsh gives a new snapshot for
     * each streamed chunk (each frame): this one changes only when a card can change (a node comes or goes, a step settles or
     * starts), so that the panel and the canvas do not draw while Damon writes. A store, not a state that an effect fills: the
     * first draw has the chat. */
    function replyChat(sessionId, replies) {
      let source; try { source = replies?.chatOf(sessionId); } catch { source = undefined; }
      if (typeof source?.subscribe !== 'function') return undefined;
      let raw; let sig; let chat = null;
      return { subscribe: (fn) => source.subscribe(fn), getSnapshot() {
        const next = source.getSnapshot() ?? null;
        if (next !== raw) { raw = next; const now = replySig(next); if (now !== sig) { sig = now; chat = next; } }
        return chat;
      } };
    }
    // How long the empty card area stands for the chat while the Host's first answer is not here. A Host that answers later
    // (or never) shows the chat meanwhile. ponytail: one fixed limit; a big chat's first read after a dsh start is the slow case.
    const REPLY_WAIT_MS = 8000;
    /** The reply cards of chat `sessionId` (`replies`: { chatOf, rollback, check, read }, undefined while the feature is
     * off): the cards, the read mark, `read(seqs)` and `readAll()`. `waiting`: no answer of the Host yet, so there is no
     * card, and the chat must not show in their place (Furkan, 2026-12-23: "aradaki sohbet görüntüsü gelmesin"). */
    function useReplyCards(sessionId, replies) {
      const store = React.useMemo(() => replyChat(sessionId, replies), [sessionId, replies]);
      const chat = React.useSyncExternalStore(store?.subscribe ?? noSubscribe, () => store?.getSnapshot() ?? null);
      const rb = React.useSyncExternalStore(replies?.rollback.subscribe ?? noSubscribe, () => replies?.rollback.of(sessionId));
      const mark = React.useSyncExternalStore(replies?.read.subscribe ?? noSubscribe, () => replies?.read.of(sessionId));
      const key = chat === null ? null : chatStateKey(chat);
      const running = chat !== null && [...(chat.nodes?.values?.() ?? [])].some((n) => n?.kind === 'assistant-step' && n.data?.status === 'running');
      // The withdrawn spans (Turn rollback's GET, rules 9 and 10), asked once per state of the idle chat, as Option picks
      // asks. No card before the Host's first answer for the chat; after it, a rollback in this window changes the spans at
      // once and the next idle state asks again. An earlier answer is enough (`stale`, as for the Approve button, with its
      // limit: a rollback in another window can show for one GET), so the chat opens with its cards the second time. A view
      // that opens while Damon works asks once at once, not at the end of the turn. A read that failed before this view
      // opened does not count (`failuresBefore`): the view asks again and waits.
      const [failuresBefore] = React.useState(() => replies?.check.failures(sessionId) ?? 0);
      const answer = React.useSyncExternalStore(replies?.check.subscribe ?? noSubscribe, () => (replies === undefined ? 'off' : replies.check.ready(sessionId, key, true) ? 'ready' : replies.check.failures(sessionId) > failuresBefore ? 'failed' : 'wait'));
      const [answered, setAnswered] = React.useState(false); // a later failed GET takes no card away
      const ready = answered || answer === 'ready';
      React.useEffect(() => { if (ready) setAnswered(true); }, [ready]);
      const askedRunning = React.useRef(null); // null: this view did not ask yet; else whether Damon worked at its last ask
      React.useEffect(() => {
        if (replies === undefined || key === null || (running && askedRunning.current !== null && (ready || askedRunning.current))) return;
        askedRunning.current = running; replies.check.ask(sessionId, key, true);
      }, [sessionId, key, running]);
      const wait = key !== null && !ready && answer === 'wait'; // no snapshot of the chat: nothing to wait for
      const [late, setLate] = React.useState(false);
      React.useEffect(() => {
        if (!wait) return undefined;
        const timer = setTimeout(() => setLate(true), REPLY_WAIT_MS);
        return () => clearTimeout(timer);
      }, [wait]);
      const top = key === null ? -1 : Number(key.split(':')[1]);
      React.useEffect(() => { if (replies !== undefined && ready && mark === undefined && top >= 0) replies.read.start(sessionId, top); }, [sessionId, ready, mark === undefined, top >= 0]);
      const cards = chat === null || replies === undefined || !ready ? [] : replyCardsOf(chat, rb?.withdrawn ?? NO_SPANS, rb?.inherited ?? 0);
      // Mark all as read reads the cards that show (review 2): up to the newest card, not the chat's newest seq, so a text
      // that becomes a card when its running turn ends with `[quiet]` (deniedQuietTurns: an Auto review denial) is still New.
      return { ready: replies !== undefined && ready, waiting: wait && !late, cards, mark, read: (ids) => replies?.read.mark(sessionId, ids, cards), readAll: () => replies?.read.all(sessionId, cards.at(-1)?.seq ?? top) };
    }
    const REPLY_CSS = `.cp-rc{box-sizing:border-box;display:flex;flex-direction:column;gap:10px;padding:16px 18px;border:.5px solid var(--dsw-alias-border-l1,rgba(127,127,127,.3));border-left:4px solid transparent;border-radius:var(--dsw-radius-xl,16px);background:var(--dsw-alias-bg-base,#fff);color:var(--dsw-alias-label-primary,#111);font-size:14px;line-height:20px;text-align:left;overflow-wrap:anywhere;cursor:default}`
      // The pointer (Furkan, 2026-11-26: "text alanları ... I ya benzeyen şeyin çıkması lazım"): in the chat's feed and the
      // canvas's side panel, text has the text cursor and can be selected; only buttons, links and the details summary
      // have the hand. A card on a canvas island opens the side panel at a click: the hand stays there.
      + `.cp-cv-isl .cp-rc{cursor:pointer}:is([${REPLY_FEED_ATTR}],.cp-cv-side) .cp-rc{-webkit-user-select:text;user-select:text}`
      + `:is([${REPLY_FEED_ATTR}],.cp-cv-side) .cp-rc :is(h3,.cp-rc-top,.cp-rc-for,.cp-rc-body,.cp-rc-ok>p,ol.cp-rc-opts,.cp-rc-details>div){cursor:text}.cp-rc :is(button,a[href],summary){cursor:pointer}`
      + `:is([${REPLY_FEED_ATTR}],.cp-cv-side) .cp-rc :is(.cp-rc-co,.cp-rc-co-label){cursor:text}`
      + `.cp-rc[data-unread]{border-left-color:var(--dsw-alias-state-business-primary,#3b6cf6)}.cp-rc[data-newest]{box-shadow:0 8px 24px rgba(0,0,0,.14)}`
      + `.cp-rc-top{display:flex;align-items:center;gap:8px;font-size:12px;line-height:16px;color:var(--dsw-alias-label-secondary,#555);font-variant-numeric:tabular-nums}`
      + `.cp-rc-new{padding:1px 7px;border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-state-business-primary,#3b6cf6) 18%,transparent);color:var(--dsw-alias-label-primary,#111);font-size:11px;font-weight:700}`
      // h3.cp-rc-q: wins over the panel's h3 rules on the canvas and in its side panel (review 4).
      + `.cp-rc h3.cp-rc-q{display:block;margin:0;padding:0;font-size:18px;line-height:26px;font-weight:600;color:var(--dsw-alias-label-primary,#111)}.cp-rc[data-kind="error"] h3.cp-rc-q{color:var(--dsw-alias-state-error-label,#d92d20)}`
      + `.cp-rc-for{margin:0;padding:8px 12px;border-radius:10px;background:color-mix(in srgb,var(--dsw-alias-state-warn-primary,#f59e0b) 16%,transparent);font-weight:600}`
      + `.cp-rc-body>:first-child{margin-top:0}.cp-rc-body>:last-child{margin-bottom:0}`
      + `.cp-rc-details{border:.5px solid var(--dsw-alias-border-l3,rgba(127,127,127,.35));border-radius:var(--dsw-radius-lg,10px);overflow:hidden;background:none}`
      + `.cp-rc-details>summary{cursor:pointer;color:var(--dsw-alias-label-secondary,#555);font-weight:600;padding:8px 12px;border-radius:9px}`
      + `.cp-rc-details[open]>summary{border-bottom:.5px solid var(--dsw-alias-border-l1,rgba(127,127,127,.25));border-radius:9px 9px 0 0}.cp-rc-details>div{margin-top:0;padding:8px 12px 10px}`
      // Reply parts as app components: a labeled callout box, compact Markdown headings, tables with tabular numbers and
      // task lists with the checkbox only. Every :has() below starts with .cp-rc, so it touches only a reply card.
      + `.cp-rc-co{--cp-co:var(--dsw-alias-label-secondary,#6b7280);box-sizing:border-box;display:flex;flex-direction:column;gap:2px;min-width:0;padding:9px 12px;border-left:3px solid var(--cp-co);border-radius:8px;background:color-mix(in srgb,var(--cp-co) 8%,transparent);color:var(--dsw-alias-label-primary,#111)}`
      + `.cp-rc-co-label{margin:0;font-size:12px;line-height:16px;font-weight:600;color:color-mix(in srgb,var(--cp-co) 55%,var(--dsw-alias-label-primary,#111))}`
      + `.cp-rc-co[data-kind="result"],.cp-rc-co[data-kind="tip"]{--cp-co:var(--dsw-alias-state-success-primary,#16a34a)}`
      + `.cp-rc-co[data-kind="problem"]{--cp-co:var(--dsw-alias-state-error-primary,#d92d20)}`
      + `.cp-rc-co[data-kind="approval"]{--cp-co:var(--dsw-alias-state-business-primary,#3b6cf6)}`
      + `.cp-rc-co[data-kind="questions"]{--cp-co:#8250df}body[data-ds-dark-theme] .cp-rc-co[data-kind="questions"]{--cp-co:#a371f7}`
      + `.cp-rc-co[data-kind="important"]{--cp-co:var(--dsw-alias-state-warn-primary,#f59e0b)}`
      + `.cp-rc-co[data-kind="running"],.cp-rc-co[data-kind="note"]{--cp-co:var(--dsw-alias-label-secondary,#6b7280)}`
      // The app font size setting may grow dsh's Markdown root. A reply keeps its own 14/20 body, so the 18/26 title and
      // the 15/22 headings stay the strongest text at 22px too.
      + `.cp-rc :is(.cp-rc-body,.cp-rc-details>div)>*,.cp-rc-co>:not(.cp-rc-co-label){font-size:14px;line-height:20px}`
      + `.cp-rc :is(.cp-rc-body,.cp-rc-co,.cp-rc-details>div) :is(h1,h2,h3){margin:14px 0 6px;font-family:inherit;font-size:15px;line-height:22px;font-weight:600;letter-spacing:0;color:inherit}`
      + `.cp-rc :is(.cp-rc-body,.cp-rc-co,.cp-rc-details>div) :is(h4,h5,h6){margin:12px 0 4px;font-family:inherit;font-size:14px;line-height:20px;font-weight:600;letter-spacing:0;color:inherit}`
      + `.cp-rc :is(.cp-rc-body,.cp-rc-co,.cp-rc-details>div) :is(h1,h2,h3,h4,h5,h6):first-child{margin-top:0}`
      + `.cp-rc :is(.cp-rc-body,.cp-rc-co,.cp-rc-details>div) :is(p,ul,ol,blockquote,pre){margin:8px 0}.cp-rc :is(.cp-rc-body,.cp-rc-co,.cp-rc-details>div) :is(hr){margin:16px 0}.cp-rc :is(.cp-rc-body,.cp-rc-co,.cp-rc-details>div) li:not(:first-child){margin-top:4px}.cp-rc :is(.cp-rc-body,.cp-rc-co,.cp-rc-details>div) li::marker{line-height:inherit}`
      + `.cp-rc :is(.cp-rc-body,.cp-rc-co,.cp-rc-details>div) [class*="tableScroll"]{max-width:100%;margin:8px 0;overflow-x:auto;overscroll-behavior-x:contain}`
      + `.cp-rc :is(.cp-rc-body,.cp-rc-co,.cp-rc-details>div) [class*="tableScroll"]>table{border-collapse:collapse;font-variant-numeric:tabular-nums}`
      + `.cp-rc [class*="tableFill"]>table{width:100%;max-width:100%}.cp-rc .md-table-wide{padding-bottom:0;overflow-x:auto}.cp-rc .md-table-wide>table{width:max-content;max-width:max-content;min-width:34rem}`
      + `.cp-rc :is(.cp-rc-body,.cp-rc-co,.cp-rc-details>div) [class*="tableScroll"] :is(th,td){min-width:0;max-width:none;padding:6px 10px;font-size:13px;line-height:18px;vertical-align:top}`
      + `.cp-rc :is(.cp-rc-body,.cp-rc-co,.cp-rc-details>div) [class*="tableScroll"] th{font-weight:600;color:var(--dsw-alias-label-secondary,#555)}.cp-rc :is(.cp-rc-body,.cp-rc-co,.cp-rc-details>div) [class*="tableScroll"] :is(th,td):first-child{padding-left:0}.cp-rc :is(.cp-rc-body,.cp-rc-co,.cp-rc-details>div) [class*="tableScroll"] :is(th,td):last-child{padding-right:0}.cp-rc :is(.cp-rc-body,.cp-rc-co,.cp-rc-details>div) [class*="tableScroll"] tbody tr:last-child td{border-bottom:0}`
      + `.cp-rc [class*="tableScroll"]:has(>table>thead>tr>th:empty):not(:has(>table>thead>tr>th:not(:empty)))>table>thead{display:none}.cp-rc [class*="tableScroll"]:has(>table>thead>tr>th:empty):not(:has(>table>thead>tr>th:not(:empty)))>table>tbody>tr>td:first-child{font-weight:600;color:var(--dsw-alias-label-primary,#111)}`
      + `.cp-rc ul.contains-task-list{margin:8px 0;padding-left:0;list-style:none}.cp-rc li.task-list-item{list-style:none;margin-top:4px}.cp-rc ul.contains-task-list>li:not(.task-list-item){list-style:disc;margin-left:18px}.cp-rc li.task-list-item>p{margin:0}.cp-rc li.task-list-item input[type="checkbox"]{margin:0 8px 0 0;vertical-align:-1px;accent-color:var(--dsw-alias-label-secondary,#555)}`
      + `.cp-rc-ok{display:flex;align-items:flex-start;gap:10px;padding:10px 12px;border:.5px solid var(--dsw-alias-border-l3,rgba(127,127,127,.35));border-radius:var(--dsw-radius-lg,12px)}.cp-rc-ok>p{flex:1;min-width:0;margin:0;white-space:pre-wrap}`
      + `.cp-rc-opts{display:flex;flex-direction:column;gap:8px;margin:0;padding:0;list-style:none}.cp-rc-opts>li{display:block;padding:0;border:0}ol.cp-rc-opts{padding-left:0;color:var(--dsw-alias-label-secondary,#555)}.cp-rc-opts>li.cp-rc-opt-text{display:flex;align-items:center;gap:8px;min-height:24px}.cp-rc-opt-text>.cp-rc-tag{margin-left:auto}`
      + `.cp-rc-opt{box-sizing:border-box;display:flex;align-items:center;gap:10px;width:100%;min-height:44px;padding:10px 14px;border:.5px solid var(--dsw-alias-border-l3,rgba(127,127,127,.35));border-radius:var(--dsw-radius-lg,12px);background:none;color:inherit;font:inherit;text-align:left;overflow-wrap:anywhere;cursor:pointer}`
      + `.cp-rc-opt[data-recommended]{border-color:var(--dsw-alias-state-business-primary,#3b6cf6)}.cp-rc-n{flex:none;display:grid;place-items:center;width:22px;height:22px;border-radius:6px;background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.15));font-size:12px;font-weight:600}`
      + `.cp-rc-tag{flex:none;margin-left:auto;padding:0 6px;border:.5px solid currentColor;border-radius:4px;font-size:11px;line-height:18px;color:var(--dsw-alias-state-business-primary,#3b6cf6);white-space:nowrap}`
      + `.cp-rc-btn{flex:none;height:32px;padding:0 14px;border:.5px solid var(--dsw-alias-border-l3,rgba(127,127,127,.35));border-radius:999px;background:none;color:inherit;font:inherit;font-size:13px;white-space:nowrap;cursor:pointer}`
      + `.cp-rc-btn[data-primary]{border-color:transparent;background:var(--dsw-alias-state-business-primary,#3b6cf6);color:var(--dsw-alias-label-primary-foreground,#fff);font-weight:600}.cp-rc :is(button,.cp-rc-btn):disabled{opacity:.5;cursor:default}`
      + `.cp-rc-err{margin:0;font-size:12px;color:var(--dsw-alias-state-error-label,#d92d20)}`
      + `@media (hover:hover){.cp-rc-opt:hover:not(:disabled),.cp-rc-btn:not([data-primary]):hover:not(:disabled),.cp-rc-details>summary:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.12))}.cp-rc-details:hover{border-color:var(--dsw-alias-border-l4,rgba(127,127,127,.55))}}`
      + `.cp-rc:focus-visible,.cp-rc button:focus-visible,.cp-rc summary:focus-visible{outline:var(--dsw-focus-ring-width,2px) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary,#3b6cf6));outline-offset:1px}.cp-rc-details>summary:focus-visible{outline-offset:-2px}`
      // The feed: over dsh's scroll body (the message box under it stays), the cards as wide as the chat column. The panel's
      // AA colors (contrastVars) for the cards here too (review 3): the feed is outside the panel.
      + contrastVars(`[${REPLY_FEED_ATTR}]`)
      + `[${REPLY_FEED_ATTR}]{position:absolute;z-index:4;box-sizing:border-box;overflow-y:auto;padding:12px 16px 24px;background:var(--dsw-alias-bg-base,#fff);color:var(--dsw-alias-label-primary,#111)}`
      // Under dsh's docked Session panel (SEAT_ATTR "dsh") too: dsh's end reserve pads its scroll body, not the feed over it.
      // The panel is up to 360px wide at right 8px (useDshPanelBox), plus 8px of air.
      + `[${SEAT_ATTR}="open"]>[${REPLY_FEED_ATTR}]{padding-right:348px}[${SEAT_ATTR}="dsh"]>[${REPLY_FEED_ATTR}]{padding-right:376px}`
      + `@media (width < 1000px){[${SEAT_ATTR}="open"]>[${REPLY_FEED_ATTR}]{padding-right:min(332px,45% + 32px)}}`
      + `.cp-rf-in{display:flex;flex-direction:column;gap:12px;width:var(--dsh-chat-content-width,720px);max-width:100%;margin:0 auto}`
      + `.cp-rf-head{display:flex;flex-wrap:wrap;align-items:center;gap:8px}.cp-rf-head h2{margin:0;font-size:15px;line-height:20px;font-weight:600}.cp-rf-count{font-size:12px;color:var(--dsw-alias-label-secondary,#555);font-variant-numeric:tabular-nums}.cp-rf-grow{flex:1}`
      // Load earlier: the look of dsh's own button above the chat (dsh-client-ui-chat ChatView.module.css `.older`).
      + `.cp-rf-older{display:flex;justify-content:center}.cp-rf-older>button{line-height:18px;white-space:nowrap;border:none;border-radius:var(--dsw-radius-sm,6px);padding:4px 12px;font:inherit;font-size:12px;color:var(--dsw-alias-label-secondary,#555);background:var(--dsw-alias-interactive-bg-hover-solid,#ececec);cursor:pointer}`
      + `.cp-rf-older>button:focus-visible{outline:var(--dsw-focus-ring-width,2px) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary,#3b6cf6));outline-offset:1px}`
      + `.cp-rf-note{margin:0;font-size:13px;color:var(--dsw-alias-label-secondary,#555)}.cp-rf-pill{position:absolute;top:8px;left:50%;z-index:9;transform:translateX(-50%);background:var(--dsw-alias-bg-base,#fff)}`
      // dsh keeps the message box (its sticky `[data-composer-seat]`) inside the scroll body: only the rest is hidden.
      + `[${REPLIES_ATTR}="hidden"] [data-conversation-scroll]>:not([data-composer-seat]){visibility:hidden}`
      // Except dsh's Session panel (dsh 0.3: its header toggle, "Alt ajanlar" while subagents run, opens it in the chat's
      // aside layer inside the scroll body; Furkan, 2026-12-14: a click showed nothing).
      + `[${REPLIES_ATTR}="hidden"] [data-conversation-scroll] [data-session-panel]{visibility:visible}`;
    const calloutLabels = (t) => ({ ...Object.fromEntries(CALLOUT_KINDS.map((k) => [k, t(`callouts.${k}`)])), note: t('notes.field'), tip: t('advisor.card.title') });
    /** One reply card (the Kararlar card's look): each approval of the chat that still waits (`offerNow`) gives its Onayla
     * button only on the card that holds its block, and the option offer (`choiceNow`) gives option buttons only on its answer,
     * each while the message box is empty, through Option picks' store (`picks.pick`: one send per chat). An older card
     * shows the same sentences and options as text. A click, Enter or a button marks it read (`onRead`). With a card stack
     * (`stacked`), the buttons and the approval sentences are there: `replyOffer` and `replyChoice` are what the stack leaves
     * out (excluded projects), so they stay on the reply. */
    const partsMemo = new WeakMap(); // card → { labels, parts }: a card is parsed once per language, not at each draw
    function ReplyCard({ card, sessionId, cwd, unread = false, newest = false, stacked = false, offerNow, choiceNow, replyOffer = stacked ? undefined : offerNow, replyChoice = stacked ? undefined : choiceNow, picks, t, lang, onRead, focusable = true, failure }) {
      const labelText = calloutLabels(t); const labels = JSON.stringify(labelText); let memo = partsMemo.get(card);
      if (card.kind !== 'error' && memo?.labels !== labels) { memo = { labels, parts: replyParts(card.text, JSON.parse(labels)) }; partsMemo.set(card, memo); }
      // A failed turn: dsh's own text for a known code (`failure`: dsh's `chat` dictionary), else the node's message.
      const failed = card.kind === 'error' ? failure?.(card.code) || card.message || card.code || '' : '';
      const parts = card.kind === 'error' ? { title: t('replies.failed'), forYou: '', body: failed, blocks: failed === '' ? [] : [{ type: 'text', text: failed }], details: [], approvals: [], options: [] } : memo.parts;
      const title = parts.title || (parts.approvals.length > 0 ? t('replies.approval') : parts.options.length > 0 ? t('replies.choice') : t('replies.title'));
      const mine = replyOffer?.empty === true ? (replyOffer.offer?.options ?? []).filter((o) => o.from === card.seq) : []; // the approvals of this reply that still wait
      const approve = mine.length > 0 ? replyOffer : undefined;
      const choice = replyChoice?.offer?.seq === card.seq && card.last !== false && replyChoice.empty === true ? replyChoice : undefined; // the options end the reply
      const md = (text) => (primitives.MarkdownText === undefined ? React.createElement('div', { style: { whiteSpace: 'pre-wrap' } }, text)
        : React.createElement(primitives.MarkdownText, { text, pathImages: pathImagesOf(cwd), labels: mdLabelsOf(t) }));
      const read = () => onRead?.(card.id ?? card.seq);
      // A mouse drag that selects text of the card is no click on it: the card stays unread.
      const onClick = (ev) => { const s = globalThis.getSelection?.(); if (s != null && !s.isCollapsed && ev?.currentTarget?.contains?.(s.anchorNode)) return; read(); };
      return React.createElement('article', { className: 'cp-rc', 'data-reply': String(card.seq), 'data-reply-key': String(card.key ?? card.seq), 'data-kind': card.kind, ...(unread ? { 'data-unread': '' } : {}), ...(newest ? { 'data-newest': '' } : {}),
        // On the canvas its frame takes the focus (one tab stop per card) and opens the side panel.
        ...(focusable ? { tabIndex: 0 } : {}), 'aria-label': unread ? `${t('replies.new')}: ${title}` : title, onClick,
        onKeyDown: (ev) => { if (ev.key === 'Enter' && ev.target === ev.currentTarget) read(); } },
        // The New badge and the time are no part of the reply: Quote in reply leaves them out (QUOTE_SKIP).
        React.createElement('div', { className: 'cp-rc-top', 'data-text-interaction-exclude': '' }, unread ? React.createElement('span', { className: 'cp-rc-new' }, t('replies.new')) : null,
          Number.isFinite(card.time) ? React.createElement('span', null, clockText(card.time, lang)) : null),
        React.createElement('h3', { className: 'cp-rc-q' }, title),
        parts.forYou === '' ? null : React.createElement('p', { className: 'cp-rc-for', 'data-reply-for': '' }, `${t('replies.forYou')}: ${parts.forYou}`),
        ...(parts.blocks ?? []).map((block, i) => block.type === 'callout'
          ? React.createElement('div', { key: `b${i}`, className: 'cp-rc-co', 'data-kind': block.kind },
            React.createElement('div', { className: 'cp-rc-co-label', 'data-text-interaction-exclude': '' }, labelText[block.kind] ?? block.kind), md(block.text))
          : React.createElement('div', { key: `b${i}`, className: 'cp-rc-body' }, md(block.text))),
        ...parts.details.map((d, i) => React.createElement('details', { key: `d${i}`, className: 'cp-rc-details' }, React.createElement('summary', null, d.summary || t('callouts.details')), React.createElement('div', null, md(d.body)))),
        ...(() => {
          const { groups, group: choices } = approvalChoices(mine);
          const out = [];
          for (const [i, sentence] of parts.approvals.entries()) {
            const option = mine.find((o) => o.text === sentence);
            if (option !== undefined && choices.includes(option)) continue;
            if (stacked && offerNow?.offer.options.some((o) => o.from === card.seq && (o.text === sentence || o.sentence === sentence) && !replyOffer?.offer.options.includes(o))) continue;
            out.push(React.createElement('div', { key: `a${i}`, className: 'cp-rc-ok' }, React.createElement('p', null, sentence),
              option === undefined ? null : React.createElement('button', { type: 'button', className: 'cp-rc-btn', 'data-primary': '', 'data-composer-plus-approve': 'reply', disabled: approve.state.busy,
                'aria-label': `${t('approve.button')}: ${option.label}`, title: option.text, onClick: () => { read(); picks.pick(sessionId, approve.offer, option.n); } }, t('approve.button'))));
          }
          for (const group of groups) { // one: `mine` is one answer
            out.push(React.createElement('div', { key: 'group', className: 'cp-rc-ok cp-rc-okgroup', onClick: () => read() },
              React.createElement(ApprovalGroup, { key: `g:${card.seq}`, sessionId, offer: approve.offer, group, picks, t, state: approve.state, marker: 'reply' })));
          }
          return out;
        })(),
        approve?.state.error == null || parts.approvals.length === 0 ? null : React.createElement('p', { className: 'cp-rc-err', role: 'alert' }, t('approve.failed', { error: approve.state.error })), // on the part with the button
        parts.options.length === 0 ? null : choice === undefined
          ? React.createElement('ol', { className: 'cp-rc-opts' }, parts.options.map((o) => React.createElement('li', { key: o.n, className: 'cp-rc-opt-text', ...(o.recommended ? { 'data-recommended': '' } : {}) },
            `${o.n}. ${o.label}`, o.recommended ? React.createElement('span', { className: 'cp-rc-tag', 'data-text-interaction-exclude': '' }, t('optionPicks.recommended')) : null)))
          : React.createElement('ul', { className: 'cp-rc-opts' }, choice.offer.options.map((o) => React.createElement('li', { key: o.n },
            React.createElement('button', { type: 'button', className: 'cp-rc-opt', 'data-option': String(o.n), ...(o.recommended ? { 'data-recommended': '' } : {}), disabled: choice.state.busy, title: o.text,
              onClick: () => { read(); picks.pick(sessionId, choice.offer, o.n); } },
            React.createElement('span', { className: 'cp-rc-n', 'aria-hidden': true }, String(o.n)), React.createElement('span', null, o.label),
            o.recommended ? React.createElement('span', { className: 'cp-rc-tag', 'data-text-interaction-exclude': '' }, t('optionPicks.recommended')) : null)))),
        choice?.state.error == null ? null : React.createElement('p', { className: 'cp-rc-err', role: 'alert' }, t('optionPicks.failed', { error: choice.state.error })));
    }
    /** Whether dsh shows another view than Sohbet in the chat body `host`: dsh draws the selected tab (Sohbet, İşlem akışı)
     * in `[data-slot="conversation.view"]` of its scroll body, and only Sohbet has the chat column (`[data-chat-flow]`). A
     * blank chat has no view: false. ponytail: reads dsh's markup (0.2.0-rc.2 to 0.2.2-rc.5); without it the cards stay. */
    const otherView = (host) => { const v = host?.querySelector?.('[data-conversation-scroll] [data-slot="conversation.view"]'); return v != null && v.querySelector?.('[data-chat-flow]') == null; };
    /** The feeds (one per seat of the Damon chat), drawn from shell.overlay into the chat bodies. */
    function ReplyFeeds({ seats, projectScope, todosActive, ...rest }) {
      const active = React.useSyncExternalStore(todosActive.subscribe, todosActive.getSnapshot);
      const scoped = React.useSyncExternalStore(projectScope.subscribe, projectScope.getSnapshot);
      const map = React.useSyncExternalStore(seats.subscribe, seats.getSnapshot);
      if ((active && scoped) || createPortal === undefined || map.size === 0) return null;
      return React.createElement(React.Fragment, null, [...map].map(([sessionId, host]) => createPortal(React.createElement(ReplyFeed, { key: sessionId, sessionId, host, ...rest }), host, `${sessionId}-replies`)));
    }
    /** The cards over dsh's scroll body of the Damon chat, from its top to the top of dsh's message box (measured: the
     * message box, a sticky part of the scroll body, stays as it is), while the chat is hidden (`shown`: the "Sohbeti
     * göster" flag). The chat under the cards is hidden, not removed (dsh's history
     * loader reads its rows' boxes; its scroll stays). While the Host's first answer is not here (`waiting`), the same area
     * shows without cards, so the chat never shows before them. When the chat shows and no status panel has the toggle, a
     * pill "Sohbeti gizle" hides it again. */
    function ReplyFeed({ sessionId, host, replies, shown, statusSeats, offers, picks, locale, t, failure, loadOlder, useSessions, historyOf }) {
      const chatShown = React.useSyncExternalStore(shown.subscribe, shown.getSnapshot);
      // The cards replace only the Sohbet view (Furkan, 2026-12-01: "işlem akışına geçemiyorum"): dsh draws the selected tab
      // of the chat header in its scroll body, so while another view (İşlem akışı) shows there, the feed draws nothing.
      const other = React.useSyncExternalStore(watchBody, () => otherView(host));
      const cwd = typeof useSessions === 'function' ? useSessions((s) => s?.byId?.[sessionId]?.cwd) : undefined; // a relative image's folder
      const panel = React.useSyncExternalStore(statusSeats.subscribe, () => statusSeats.getSnapshot().has(sessionId));
      const stacked = React.useSyncExternalStore(offers.subscribe, () => offers.hasStack?.(sessionId) === true);
      const offerNow = React.useSyncExternalStore(offers.subscribe, () => offers.of(sessionId));
      const choiceNow = React.useSyncExternalStore(offers.subscribe, () => offers.choiceOf(sessionId));
      const replyOffer = useReplyPart(offers, sessionId, offerNow); const replyChoice = useReplyPart(offers, sessionId, choiceNow);
      const { ready, waiting, cards, mark, read, readAll } = useReplyCards(sessionId, replies);
      const open = ready || waiting;
      const [box, setBox] = React.useState(null);
      const feedRef = React.useRef(null);
      React.useLayoutEffect(() => {
        const scroll = chatShown || !open || other ? null : host.querySelector?.('[data-conversation-scroll]');
        if (scroll == null) { setBox(null); return undefined; }
        const seat = scroll.querySelector?.(':scope > [data-composer-seat]');
        const measure = () => {
          const h = host.getBoundingClientRect(); const r = scroll.getBoundingClientRect();
          const bottom = Math.min(r.bottom, seat?.getBoundingClientRect?.().top ?? r.bottom);
          const next = { left: r.left - h.left, top: r.top - h.top, width: r.width, height: Math.max(0, bottom - r.top) };
          setBox((b) => (b !== null && ['left', 'top', 'width', 'height'].every((k) => Math.abs(b[k] - next[k]) < 0.5) ? b : next));
        };
        measure();
        // ponytail: the seat element of this draw; a new chat column gives a new `host` (the seat effect runs again).
        const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null; ro?.observe(host); ro?.observe(scroll); if (seat != null) ro?.observe(seat);
        globalThis.addEventListener?.('resize', measure);
        return () => { ro?.disconnect(); globalThis.removeEventListener?.('resize', measure); };
      }, [host, chatShown, open, other]);
      React.useLayoutEffect(() => { if (box === null) return undefined; host.setAttribute?.(REPLIES_ATTR, 'hidden'); return () => host.removeAttribute?.(REPLIES_ATTR); }, [host, box === null]);
      // Time order, as in a chat (Furkan, 2026-11-26: "yeni gelen kart en altta gözüksün"): the oldest card on top, the
      // newest at the bottom. Load earlier (Furkan, 2026-11-26): the cards of the newest REPLY_PAGE replies show first,
      // and every unread card among the newest REPLY_MAX replies (replyPage); each click adds one older page above them.
      // The parts of one reply (replySections) share its seq: a page counts replies, so a reply shows whole.
      const [floor, setFloor] = React.useState(null); // the oldest seq that the feed shows (replyPage)
      const page = replyPage(cards, floor, (c) => replyUnread(mark, c));
      React.useLayoutEffect(() => { if (page.held) setFloor(page.cut); }, [page.held, page.cut]);
      const shownCards = page.shown;
      // dsh opens a chat with its newest page only (50 messages, two turns; dsh 0.3 also trims back to it when the chat
      // closes). In a Damon chat of [quiet] news that page can hold one reply: the feed had nothing to scroll and no Load
      // earlier (Furkan, 2026-12-15: "kaymıyor ... donuyor"). The feed asks dsh for older pages until it holds one page of
      // replies more than it shows, so Load earlier shows them at once. `history`: 'more', 'busy' (dsh loads), 'opening' (dsh
      // opens the chat and its first page is not here: no Load earlier and no "no updates") or 'none'.
      const session = typeof historyOf === 'function' ? historyOf(sessionId) : undefined;
      const history = React.useSyncExternalStore(React.useCallback((fn) => session?.subscribe?.(fn) ?? (() => {}), [session]), () => {
        const s = session?.getSnapshot?.(); if (s?.loadingOlder === true) return 'busy';
        if (s !== undefined && s.hasMore !== true && (s.openState === 'loading' || s.openState === 'cold')) return 'opening';
        if (s?.hasMore !== true || s.historyLoadStatus === 'error') return 'none';
        // dsh sets hasMore before its window is open, and its loadOlder does nothing until then (openState 'open'): 'busy'
        // while it opens, so the feed asks when the window is open (else the request is lost and the feed shows one card).
        return s.openState === undefined || s.openState === 'open' ? 'more' : s.openState === 'loading' ? 'busy' : 'none';
      });
      const loaded = new Set(cards.map((c) => c.seq)).size; const showing = new Set(shownCards.map((c) => c.seq)).size;
      const need = Math.min(REPLY_MAX, showing + REPLY_PAGE);
      // ponytail: at most HISTORY_PAGES dsh pages per ask (a chat of only [quiet] news must not load its whole history, and
      // a found reply or a live one starts no new ask); then Load earlier asks again. A new ask also starts when dsh trims its
      // window (dsh 0.3 bufferOlder) or a new feed opens. A dsh load error stops it until the chat opens again.
      const asked = React.useRef({ left: HISTORY_PAGES, loaded: 0 }); const [ask, setAsk] = React.useState(0);
      // A click that asked dsh (`grow`: the oldest seq shown at the click): the older cards show when they come, one page.
      // By seq, not by count: a live reply during the ask must not end it (review round 2).
      const grow = React.useRef(null);
      const kept = React.useRef(null); // { card, top, cut, focus } at a Load earlier click
      const oldest = cards[0]?.seq ?? Infinity; // cards are in seq order
      React.useEffect(() => {
        const a = asked.current;
        if (loaded < a.loaded) a.left = HISTORY_PAGES; // dsh trimmed its window (or a rollback took replies)
        a.loaded = loaded;
        if (!ready || box === null || history === 'busy' || loaded >= need) return;
        if (history === 'more' && a.left > 0) { a.left -= 1; Promise.resolve(session?.loadOlder?.()).catch(() => {}); return; }
        // The ask of a click ended and no older card came: a later change (a live reply, a trim) must not use the click's place.
        if (grow.current !== null && oldest >= grow.current) { grow.current = null; kept.current = null; }
      }, [ready, box === null, session, history, loaded, need, ask]);
      const fetchOlder = !page.older && (history === 'more' || history === 'busy') && showing < REPLY_MAX; // Load earlier asks dsh (its cards come later)
      React.useLayoutEffect(() => {
        if (grow.current === null || oldest >= grow.current) return;
        if (page.cut >= grow.current) setFloor(page.next); // a floor holds the page: one more
        grow.current = null;
      }, [oldest]);
      // The read mark is per card: each part of a split reply is read on its own. Every unread card of the newest
      // REPLY_MAX replies is shown (replyPage), so this count is the same as before Load earlier.
      const unread = shownCards.filter((c) => replyUnread(mark, c));
      const lastUnread = unread.at(-1)?.key ?? null;
      // The newest card is in view when the feed opens and when a new card comes. While you are at the bottom, the feed
      // stays there when a card or the feed changes its height (dsh's Markdown, a closed details section, the window);
      // after you scroll up, only a new card moves it.
      const newestKey = cards.at(-1)?.key ?? null;
      const follow = React.useRef(true);
      React.useLayoutEffect(() => { const f = feedRef.current; if (f == null) return; follow.current = true; f.scrollTop = f.scrollHeight; }, [box === null, newestKey]);
      // A card that is appended to a feed that already showed cards gets one entrance animation. The motion style owns the
      // animation rule, so uiMotion off and reduced motion run none. Older cards that Load earlier adds at the top stay still.
      // On dsh 0.3 the cached rollback answer can arrive before its first chat window while the history opens (an empty snapshot
      // with history busy). That empty list is no baseline: the cards of the first window must stay still. A settled empty chat
      // keeps its empty baseline, so its first new reply still enters.
      const enteredKeys = React.useRef(null);
      React.useLayoutEffect(() => {
        if (!ready) return;
        const keys = cards.map((c) => c.key); const before = enteredKeys.current;
        if (before !== null && before.length === keys.length && before.every((k, i) => k === keys[i])) return;
        if (keys.length === 0 && before === null && (history === 'opening' || history === 'busy')) return;
        enteredKeys.current = keys;
        const f = feedRef.current; if (f == null || before === null) return;
        const old = new Set(before); const priorLast = before.at(-1); const priorAt = priorLast === undefined ? -1 : keys.indexOf(priorLast);
        for (const el of f.querySelectorAll('article.cp-rc[data-reply-key]')) {
          const key = el.getAttribute('data-reply-key'); const at = keys.indexOf(key);
          if (at < 0 || at <= priorAt || old.has(key)) continue;
          el.setAttribute('data-reply-enter', '');
          setTimeout(() => el.removeAttribute('data-reply-enter'), 260);
        }
      }, [newestKey, ready, history]);
      React.useEffect(() => {
        const f = feedRef.current; if (f == null || typeof ResizeObserver !== 'function') return undefined;
        // Only a scroll up stops the follow: the event of our own scroll to the bottom can come after a card grew (one frame
        // later), when the feed is no longer at its bottom.
        let last = f.scrollTop;
        const onScroll = () => {
          const top = f.scrollTop; if (f.scrollHeight - top - f.clientHeight < 4) follow.current = true; else if (top < last - 1) follow.current = false; last = top;
          // You scrolled while dsh loads the cards of a click: the card keeps the place where you scrolled it (review round 2).
          const place = kept.current; if (place?.card?.isConnected) place.top = place.card.getBoundingClientRect().top;
        };
        const ro = new ResizeObserver(() => { if (follow.current) f.scrollTop = f.scrollHeight; });
        ro.observe(f); const inner = f.querySelector?.(':scope > .cp-rf-in'); if (inner != null) ro.observe(inner);
        f.addEventListener('scroll', onScroll, { passive: true });
        return () => { ro.disconnect(); f.removeEventListener('scroll', onScroll); };
      }, [box === null]);
      // After a click, the first card on screen keeps its place: the older cards come above it. A click that asks dsh shows
      // its cards later: the place waits for them (a new first card or floor), not for the next draw.
      const firstKey = shownCards[0]?.key ?? null;
      React.useLayoutEffect(() => {
        const place = kept.current; const f = feedRef.current;
        if (place === null || grow.current !== null) return; // dsh still loads the click's cards (a live reply came first)
        kept.current = null;
        if (f == null) return;
        if (place.card?.isConnected) { const moved = place.card.getBoundingClientRect().top - place.top; if (Math.abs(moved) > 0.5) f.scrollTop += moved; }
        // A keyboard click and the button is gone (all shown): the focus goes to the newest card that the click added (just
        // above the cards that showed), and that card comes into view with the smallest move.
        const next = place.focus && f.querySelector?.('[data-reply-older]') == null ? [...f.querySelectorAll('article.cp-rc')].filter((el) => Number(el.dataset.reply) < place.cut).at(-1) : undefined;
        if (next !== undefined) { next.focus?.({ preventScroll: true }); next.scrollIntoView?.({ block: 'nearest' }); }
      }, [floor, firstKey]);
      const loadEarlier = (ev) => {
        const f = feedRef.current; const top = f?.getBoundingClientRect().top ?? 0;
        const card = [...(f?.querySelectorAll('article.cp-rc') ?? [])].find((el) => el.getBoundingClientRect().bottom > top);
        kept.current = { card, top: card?.getBoundingClientRect().top ?? 0, cut: page.cut, focus: ev?.detail === 0 }; // detail 0: Enter or Space, not a pointer
        follow.current = false; // the cards that come above must not move the feed to its bottom
        if (page.older) setFloor(page.next); else grow.current = page.cut;
        asked.current.left = HISTORY_PAGES; setAsk((n) => n + 1); // a new ask: also after a floor click, so the next page is ready
      };
      const lang = locale?.();
      const toggle = (on) => React.createElement('button', { type: 'button', className: `cp-rc-btn${on ? '' : ' cp-rf-pill'}`, 'data-composer-plus-chat-toggle': on ? 'show' : 'hide', onClick: () => shown.set(on) }, t(on ? 'replies.showChat' : 'replies.hideChat'));
      if (other) return null; // no Sohbeti gizle pill over the other view either
      if (chatShown) return panel ? null : React.createElement(React.Fragment, null, React.createElement('style', null, REPLY_CSS), toggle(false));
      if (box === null) return null;
      // No card yet, and one can still come: the Host's answer, dsh's first page or an older page is on its way.
      const loading = !ready || (cards.length === 0 && (history === 'opening' || history === 'busy' || (history === 'more' && asked.current.left > 0)));
      return React.createElement('section', { ref: feedRef, [REPLY_FEED_ATTR]: '', 'aria-label': t('replies.title'), 'aria-busy': loading ? true : undefined, style: box },
        React.createElement('style', null, REPLY_CSS),
        React.createElement('div', { className: 'cp-rf-in' },
          React.createElement('div', { className: 'cp-rf-head' }, React.createElement('h2', null, t('replies.title')),
            unread.length === 0 ? null : React.createElement('span', { className: 'cp-rf-count', 'data-reply-unread': String(unread.length) }, t('replies.unread', { count: unread.length })),
            React.createElement('span', { className: 'cp-rf-grow' }),
            unread.length === 0 ? null : React.createElement('button', { type: 'button', className: 'cp-rc-btn', 'data-reply-read-all': '', onClick: readAll }, t('replies.readAll')),
            panel ? null : toggle(true)), // with the status panel, its header has the toggle
          // At the older end of the list (the top: the newest card is at the bottom), with the label of dsh's own button
          // (`loadOlder`: its `chat.loadOlder` text now); replies.loadEarlier, our packs' copy of it, only when dsh has none.
          !page.older && page.more > 0 ? React.createElement('p', { className: 'cp-rf-note' }, t('replies.more', { count: page.more })) : null,
          !loading && cards.length === 0 ? React.createElement('p', { className: 'cp-rf-note' }, t('replies.none')) : null,
          ready && (page.older || fetchOlder) ? React.createElement('div', { className: 'cp-rf-older' }, React.createElement('button', { type: 'button', 'data-reply-older': String(shownCards.length), onClick: loadEarlier },
            loadOlder?.() || t('replies.loadEarlier'))) : null,
          shownCards.map((card) => React.createElement(ReplyCard, { key: card.key, card, sessionId, cwd, unread: replyUnread(mark, card), newest: card.key === lastUnread,
            stacked, offerNow, choiceNow, replyOffer, replyChoice, picks, t, lang, failure, onRead: (id) => read([id]) }))));
    }
    const statusFold = (s) => foldText(s).replace(/ı/g, 'i');
    function uniqueStatusProject(projects, title) {
      const name = statusFold(title);
      const found = projects.filter((p) => statusFold(p.title) === name);
      return name && found.length === 1 ? found[0] : undefined;
    }
    function projectOwners(projects) {
      const owners = new Map();
      for (const p of projects ?? []) for (const c of p.chats ?? []) {
        owners.set(c.id, owners.has(c.id) && owners.get(c.id) !== p.id ? null : p.id);
      }
      return owners;
    }
    /** The workspace that holds `sessionId`: native workspace membership first (unique only), else the native project
     * whose chats include it. undefined when unknown or ambiguous (then no workspace gets the assistant chat's own rows). */
    function sessionWorkspaceId(workspaces, projects, sessionId) {
      if (typeof sessionId !== 'string' || sessionId === '') return undefined;
      const rows = (workspaces?.items ?? []).filter((w) => w?.workspaceId && Array.isArray(w.sessionIds) && w.sessionIds.includes(sessionId));
      if (rows.length === 1) return rows[0].workspaceId;
      if (rows.length > 1) return undefined;
      const found = (projects ?? []).filter((p) => p.chats?.some((c) => c.id === sessionId));
      return found.length === 1 ? found[0].id : undefined;
    }
    // null means conflicting or unverifiable ownership. Only undefined permits a structured name fallback.
    function statusOwner(row, owners, chat = false) {
      let owner = row.projectId ?? row.workspaceId;
      if (row.workspaceId != null && row.workspaceId !== owner) return null;
      for (const sid of [row.sourceSessionId, row.sessionId, row.chatId, chat ? row.id : undefined]) {
        if (sid == null) continue;
        const mapped = owners.get(sid);
        if (!mapped || (owner != null && owner !== mapped)) return null;
        owner = mapped;
      }
      return owner;
    }
    /** The assistant chat's own tasks and unscoped items (no projectId/session id) belong to the workspace of that chat.
     * With `assistant` ({ sessionId, workspaceId }): map the assistant chat id to its workspace and keep those rows under
     * that workspace's filter; under any other project filter they stay out, as do conflicting rows. The assistant's
     * suggestion cards are its own too: its workspace's filter shows each of them, also a card about another project. */
    function assistantProjectScope(data, id, assistant = undefined) {
      if (!id) return { state: data, matches: () => true };
      const project = data.projects.find((p) => p.id === id);
      const owners = projectOwners(data.projects);
      const assistantId = assistant?.sessionId; const assistantWorkspaceId = assistant?.workspaceId;
      if (assistantId && assistantWorkspaceId && !owners.has(assistantId)) owners.set(assistantId, assistantWorkspaceId);
      const ownWorkspace = project !== undefined && assistantWorkspaceId === id;
      const owns = (row, chat = false) => {
        const owner = statusOwner(row, owners, chat);
        return owner === id || (ownWorkspace && owner === undefined);
      };
      const matches = (row) => owns(row);
      const named = (row) => {
        const owner = statusOwner(row, owners);
        return !!project && (owner === undefined ? uniqueStatusProject(data.projects, row.project) === project : owner === id);
      };
      const tasks = data.tasks.filter((task) => project && owns(task, owners.has(task.id) || (task.chat && task.projectId == null)));
      const items = data.items?.filter(matches) ?? null;
      const summary = data.summary && { ...data.summary, projects: data.summary.projects.filter(named) };
      const card = (item) => ownWorkspace || named(item);
      const suggest = data.suggest && { ...data.suggest, items: data.suggest.items.filter(card),
        indices: data.suggest.items.flatMap((item, index) => card(item) ? [index] : []) };
      const outage = data.outage && { ...data.outage, chats: data.outage.chats.filter((c) => project && statusOwner(c, owners, true) === id) };
      return { matches, state: { ...data, projects: project ? [project] : [], tasks, items, summary: summary?.projects.length ? summary : null,
        suggest, outage: outage?.chats.length ? outage : null } };
    }
    /** The card stack in the Damon chat (the Durum panel's data, statusCards' groups): the header (the title button
     * that folds the panel, the list time, Get summary, Refresh and the "…" menu), the summary card, the Onay card and the
     * tabs (they stay in place while the cards scroll), then the open tab: Sorun (only with cards), Senden, Sürüyor, Bitti
     * or Notlar (your notes). `offers`: the chat's approval sentences (createCardOffers); `picks`:
     * Option picks' store, so Onayla sends on the same path and guard as the button under a reply. */
    function StatusPanel({ sessionId, host, handover, projectId, setProjectId, projectsNative, knownNative, assistantWorkspaceId, store, useSessions, useSessionStatus, openSession, locale, t, composer, composerEmpty, focusInput, notify, offers, picks, replies, replyFlag, chatShown, failure, renew, corvid }) {
      const loaded = React.useSyncExternalStore(store.subscribe, () => store.of(sessionId));
      const all = React.useMemo(() => {
        if (!projectsNative.length && !knownNative.size) return loaded;
        const projects = new Map(loaded.projects.filter((p) => !knownNative.has(p.id)).map((p) => [p.id, p]));
        for (const p of projectsNative) projects.set(p.id, p);
        return { ...loaded, projects: [...projects.values()] };
      }, [loaded, projectsNative, knownNative]);
      // An approval or an option list about an excluded project is not in the panel: its button stays under the reply.
      // Before the first good read (also when that read failed), the panel does not know these projects: it takes none.
      const names = loaded.excluded?.names;
      const known = loaded.items !== null;
      const rawOffer = offerPart(React.useSyncExternalStore(offers.subscribe, () => (known ? offers.of(sessionId) : undefined)), names, false);
      const name = ASSISTANT_NAME;
      const assistantProjectId = assistantWorkspaceId ?? (() => {
        const found = projectsNative.filter((p) => p.chats?.some((c) => c.id === sessionId));
        return found.length === 1 ? found[0].id : undefined;
      })();
      const { state, matches } = assistantProjectScope(all, projectId, { sessionId, workspaceId: assistantProjectId });
      const selectedProject = projectId ? all.projects.find((p) => p.id === projectId) : undefined;
      const projectTitle = (p) => (uniqueStatusProject(all.projects, p.title) ? p.title : `${p.title} · ${p.id}`);
      // Approval sentences and their context belong to the whole chat, including under a project filter.
      const offerNow = projectId ? undefined : rawOffer;
      const [open, setOpen] = React.useState(true);
      const [expanded, setExpanded] = React.useState(() => new Set());
      const [projectsOpen, setProjectsOpen] = React.useState(false);
      const [projectMenu, setProjectMenu] = React.useState(false);
      const [projectMenuPos, setProjectMenuPos] = React.useState(null);
      const [projectQuery, setProjectQuery] = React.useState('');
      const projectMenuRef = React.useRef(null);
      const projectSearchRef = React.useRef(null);
      const placeProjectMenu = (el) => {
        const win = globalThis.window;
        if (el === null || el === undefined || typeof win?.innerWidth !== 'number') return;
        const r = el.getBoundingClientRect();
        const width = Math.max(180, Math.min(Math.max(r.width, 240), Math.min(320, win.innerWidth - 24)));
        const left = Math.max(12, Math.min(r.left, win.innerWidth - width - 12));
        const top = Math.max(12, r.bottom + 6);
        const maxHeight = Math.max(140, Math.min(420, win.innerHeight - top - 12));
        setProjectMenuPos((old) => (old && old.left === left && old.top === top && old.width === width && old.maxHeight === maxHeight ? old : { left, top, width, maxHeight }));
      };
      const [tabPick, setTabPick] = React.useState(() => statusTabs.get(sessionId) ?? null); // the tab that you chose (else the first tab with cards)
      const defaultTab = React.useRef({ scope: projectId ?? '', tab: null, seen: false }); // initial settled tab for this project scope (never written to statusTabs)
      const [dismissed, setDismissed] = React.useState(readDismissed);
      const [doneSeen, setDoneSeen] = React.useState(() => readNumber(DONE_SEEN_KEY));
      const [summaryOpen, setSummaryOpen] = React.useState(false); // the summary window (SummaryDialog): a click, or Get summary's answer
      const [suggestOpen, setSuggestOpen] = React.useState(false); // the suggestions window (SuggestionsDialog): a click, or the asked cards' arrival
      const [sgChosen, setSgChosen] = React.useState(() => suggestPicks.get(sessionId) ?? []); // the projects for Get suggestions (none: all)
      const [runFilter, setRunFilterState] = React.useState(readRunFilter);
      // The canvas view (tuval; Furkan 2026-11-24: "ona tıklayınca sohbet alanı filan da kalksın sadece o gelsin"): the same
      // cards on a canvas over the whole chat body. The chat under it is hidden, not removed, so its scroll and its draft stay.
      const [canvas, setCanvasState] = React.useState(() => canvasOpen.has(sessionId));
      const [sel, setSel] = React.useState(null); // the canvas card in the side panel (its key)
      const setCanvas = (on) => { if (on) canvasOpen.add(sessionId); else { canvasOpen.delete(sessionId); setSel(null); } setCanvasState(on); };
      // The canvas row is in the header's "…" menu (closed now): the focus goes to the menu's button.
      const closeCanvas = () => { setCanvas(false); setTimeout(() => globalThis.document?.getElementById?.(`cp-td-${sessionId}-menu`)?.focus?.(), 0); };
      // Esc: the side panel first (the focus goes back to its card), then the canvas (set at each draw, below).
      const escRef = React.useRef(closeCanvas);
      // Damon reply cards (assistantReplyCards): the Güncellemeler island and the chat toggle, while that switch is on.
      const replyOn = React.useSyncExternalStore(replyFlag?.subscribe ?? noSubscribe, () => replyFlag?.getSnapshot() === true) && !projectId;
      const corvidState = React.useSyncExternalStore(corvid?.subscribe ?? noSubscribe, () => corvid?.getSnapshot() ?? CORVID_OFF);
      const chatIsShown = React.useSyncExternalStore(chatShown?.subscribe ?? noSubscribe, () => chatShown?.getSnapshot() === true);
      const replyCards = useReplyCards(sessionId, replyOn ? replies : undefined);
      // Esc closes the canvas (the focus in it, or nowhere); an open menu or dialog takes its Esc first. Before dsh's window
      // listener: the handled Esc is no half of dsh's Esc Esc stop.
      React.useEffect(() => {
        const doc = globalThis.document;
        if (!canvas || typeof doc?.addEventListener !== 'function') return undefined;
        const onKey = (ev) => {
          if (ev.key !== 'Escape' || ev.defaultPrevented || ev.isComposing || ev.metaKey || ev.ctrlKey || ev.altKey || ev.shiftKey) return;
          if (doc.querySelector?.('[role="menu"], [aria-modal="true"], dialog[open]:not([data-peek])')) return;
          const f = doc.activeElement;
          if (f != null && f !== doc.body && host.contains?.(f) !== true) return;
          ev.preventDefault(); escRef.current();
        };
        doc.addEventListener('keydown', onKey);
        return () => doc.removeEventListener('keydown', onKey);
      }, [canvas, host]);
      // dsh's own question, approval or plan review shows in the chat's composer place: while one waits the canvas closes
      // (also one that waited before the canvas opened, and each new one), and the focus goes into it (reviews 1 and 2).
      // An Auto Review ask that Allow for this chat answers by itself waits for nobody (review 3).
      const asked = typeof useSessionStatus === 'function' ? useSessionStatus((s) => { const p = s?.get?.(sessionId)?.pendingInteraction; return p == null || (isAutoReviewAsk(p) && isGranted(sessionId, p.toolName)) ? '' : String(p.key ?? p.kind ?? '?'); }) : '';
      // The project dropdown closes on a press outside it; its search gets the focus when it opens. The menu is fixed
      // under the trigger (measured on open, resize and scroll) so the panel's scroll/clip containers never cut it.
      React.useEffect(() => {
        if (!projectMenu) return undefined;
        const doc = globalThis.document;
        const win = globalThis.window;
        const onDown = (ev) => { if (projectMenuRef.current?.contains?.(ev.target) === false) setProjectMenu(false); };
        const place = () => placeProjectMenu(projectMenuRef.current?.querySelector?.('[data-cp-status-project-filter]'));
        place();
        doc?.addEventListener?.('pointerdown', onDown, true);
        win?.addEventListener?.('resize', place);
        win?.addEventListener?.('scroll', place, true);
        setTimeout(() => projectSearchRef.current?.focus?.(), 0);
        return () => {
          doc?.removeEventListener?.('pointerdown', onDown, true);
          win?.removeEventListener?.('resize', place);
          win?.removeEventListener?.('scroll', place, true);
        };
      }, [projectMenu]);
      // A keyboard-focused card stays open during a mouse press on another card's button: collapsing it at mousedown
      // would move the button under the pointer before mouseup and lose the click. Released after the click event.
      React.useEffect(() => {
        const doc = globalThis.document;
        if (typeof doc?.addEventListener !== 'function') return undefined;
        let held = null;
        const release = () => {
          if (held === null) return;
          const card = held; held = null;
          setTimeout(() => card.removeAttribute?.('data-cp-hold'), 0);
        };
        const down = (ev) => {
          release();
          const active = doc.activeElement?.closest?.('.cp-st-body li.cp-cs-card');
          const target = ev.target?.closest?.('.cp-st-body li.cp-cs-card');
          if (active && target && active !== target) { active.setAttribute('data-cp-hold', ''); held = active; }
        };
        const move = (ev) => { if (held !== null && ev.buttons === 0) release(); };
        doc.addEventListener('pointerdown', down, true);
        doc.addEventListener('pointermove', move, true);
        doc.addEventListener('pointerup', release, true);
        doc.addEventListener('pointercancel', release, true);
        globalThis.addEventListener?.('blur', release);
        return () => {
          doc.removeEventListener('pointerdown', down, true);
          doc.removeEventListener('pointermove', move, true);
          doc.removeEventListener('pointerup', release, true);
          doc.removeEventListener('pointercancel', release, true);
          globalThis.removeEventListener?.('blur', release);
          if (held !== null) held.removeAttribute?.('data-cp-hold');
        };
      }, []);
      const focusSeat = React.useRef(false);
      // The Kararlar dialog: false (closed) or true (open: with the Kararlar button, or by itself for a new
      // decision — a centered modal with a blurred backdrop either way, Furkan 2026-12-10).
      const [decideOpen, setDecideOpen] = React.useState(false);
      React.useEffect(() => {
        if (asked !== '' && (canvas || decideOpen || suggestOpen || summaryOpen)) {
          focusSeat.current = true; setCanvas(false); setDecideOpen(false); setSuggestOpen(false); setSummaryOpen(false); return;
        }
        // An open decision or summary window is modal (the page outside it takes no focus): the focus goes there after it closes.
        if (canvas || decideOpen || summaryOpen || suggestOpen || !focusSeat.current) return;
        // After the close is drawn: the first visible control of the composer place (dsh keeps its normal composer there,
        // hidden, before the card), else the header's "…" menu button (it holds the canvas row).
        focusSeat.current = false;
        const shown = [...(host.querySelectorAll?.('[data-composer-seat] button, [data-composer-seat] [tabindex]:not([tabindex="-1"]), [data-composer-seat] input, [data-composer-seat] textarea') ?? [])]
          .find((e) => e.checkVisibility?.() ?? e.getClientRects?.().length > 0);
        (shown ?? globalThis.document?.getElementById?.(`cp-td-${sessionId}-menu`))?.focus?.();
      }, [asked, canvas, decideOpen, summaryOpen, suggestOpen]);
      // The summary window closed (closeSummaryWindow): the focus goes back to the row's open icon in the same draw, else to
      // the panel's title (on the canvas: to the canvas). Not in a timer: one that ran late took the focus from the control
      // that you went to meanwhile.
      const summaryBack = React.useRef(false);
      React.useLayoutEffect(() => {
        const back = !summaryOpen && summaryBack.current; summaryBack.current = false;
        if (!back) return;
        const doc = globalThis.document; const id = `cp-td-${sessionId}`;
        (doc?.getElementById?.(`${id}-summary-open`) ?? doc?.getElementById?.(canvas ? `${id}-view` : id))?.focus?.();
      }, [summaryOpen]);
      // dsh's İşlem akışı tab (otherView) shows in the chat body that the canvas covers: a switch to it closes the canvas.
      const other = React.useSyncExternalStore(watchBody, () => otherView(host));
      React.useEffect(() => { if (other) setCanvas(false); }, [other]);
      // At the right, the panel makes the chat move left (SEAT_ATTR on the chat body), also while it is folded: the folded
      // panel still shows its header and the Onay card (review: a folded side panel covered messages). Under dsh's docked
      // Session panel, dsh's own end reserve already keeps that column free.
      const besidePanel = useDshPanelBox(host, sessionId);
      // One list (Furkan, 2026-11-23: no Kartlar/Kuyruk/Brifing switch): the active item (statusQueue's entry `qi`, J/K
      // move it) and the Sonra order.
      const [qi, setQi] = React.useState(0);
      const [later, setLater] = React.useState([]);
      const [menuKey, setMenuKey] = React.useState(null); // the card whose "…" menu is open
      // Kararlar: the notes that you answered or removed (id → when: hidden until Damon removes them) and the typed text of
      // each card (`drafts`), both kept per chat for the page (a panel that draws again shows no answered note and loses
      // no text), the Sonra order and the reason of a send that failed (also after the dialog closed). `decideOpen` (the
      // dialog is open) is above, before the effect that reads it.
      // The per-chat store (decideOf): a send that ends after this panel went away still puts its card, its text and the
      // reason back, in the panel that shows then.
      const decisions = React.useSyncExternalStore(decideSubscribe, () => decideOf(sessionId));
      const decide = projectId ? { ...decisions, error: null } : decisions;
      const setDecide = (f) => setDecideOf(sessionId, f);
      const shownAt = React.useRef({ key: null, at: 0 }); // the active item and when it became active (the key guard)
      const choiceNow = offerPart(React.useSyncExternalStore(offers.subscribe, () => (known ? offers.choiceOf?.(sessionId) : undefined)), names, false);
      const kids = typeof useSessions === 'function' ? useSessions((list) => childIdsOf(list, sessionId).join(' ')) : '';
      const cwd = typeof useSessions === 'function' ? useSessions((list) => list?.byId?.[sessionId]?.cwd) : undefined; // a relative image's folder (reply cards)
      // The delegated chats (chat_new, chat_send) too: their turns and waits change their rows (2026-11-16: a live deploy
      // chat did not show). A row that runs without a turn (a background job) is read again every STATUS_POLL_MS.
      const chats = all.tasks.filter((task) => task.chat === true && typeof task.id === 'string').map((task) => task.id);
      const live = typeof useSessionStatus === 'function' ? useSessionStatus((statuses) => liveText(statuses, undefined, [sessionId, ...kids.split(' ').filter(Boolean), ...chats])) : '';
      // An open Get suggestions request is read too: its end on the Host (the time limit) shows also when nothing runs.
      const running = /(^|,)1/.test(live) || all.tasks.some((task) => task.chat === true && task.state === 'running') || state.sgAsk?.state === 'waiting';
      const first = React.useRef(true);
      React.useEffect(() => { store.load(sessionId); }, [sessionId]);
      React.useEffect(() => { if (first.current) { first.current = false; return; } store.schedule(sessionId); }, [kids, live]);
      React.useEffect(() => {
        if (!running) return undefined;
        const timer = setInterval(() => { if (pageShown()) store.schedule(sessionId); }, STATUS_POLL_MS);
        return () => clearInterval(timer);
      }, [sessionId, running]);
      // Wait times, Overdue and the end of the day change while nothing runs: the stack draws again once a minute (no read).
      const [, tick] = React.useState(0);
      React.useEffect(() => { const timer = setInterval(() => tick((n) => n + 1), 60000); return () => clearInterval(timer); }, []);
      // Kararlar: a note that left the list (Damon removed it) leaves `answered` and `drafts` too.
      const noteIds = all.items === null ? null : all.items.map((i) => i.id).join(' ');
      React.useEffect(() => {
        if (noteIds === null) return;
        const ids = new Set(noteIds.split(' ')); const keep = (m) => new Map([...m].filter(([id]) => ids.has(id)));
        if ([...decide.answered.keys(), ...decide.drafts.keys()].some((id) => !ids.has(id))) setDecide((d) => ({ ...d, answered: keep(d.answered), drafts: keep(d.drafts) }));
      }, [noteIds, decide.answered, decide.drafts]);
      // The stack holds the chat's Approve button only after its first good read (before it, the reply keeps the button).
      const drawn = !(state.items === null && state.error === null);
      React.useLayoutEffect(() => (known ? offers.stack(sessionId, names) : undefined), [sessionId, known, names]);
      React.useLayoutEffect(() => { if (!canvas || !drawn) return undefined; host.setAttribute?.(CANVAS_ATTR, 'open'); return () => host.removeAttribute?.(CANVAS_ATTR); }, [host, canvas, drawn]);
      // The answer to your Get summary (Damon, 2026-11-27) opens the summary window by itself, once per request, while this
      // panel shows (an answer that came before it mounted opens nothing), unless you closed the row while it waited, the
      // request was late (a later summary of a chat request or the morning), you left the Damon chat while it waited (dsh
      // unmounted this panel: `away`), the page is hidden or the chat is covered (dsh's fullscreen right panel keeps it
      // mounted under the panel: `covered`), you type (the focus is in a text field: the message box), dsh asks something,
      // or another dialog or menu is open (also a Kararlar peek of the same draw: `decideNow`): then only the row shows.
      // Other summaries (a chat request, the morning summary) open only the row.
      const answered = state.ask?.state === 'done' && state.ask.late !== true && state.ask.away !== true ? state.ask.asked : null;
      const answeredSeen = React.useRef(answered);
      const decideNow = React.useRef(decideOpen); decideNow.current = decideOpen;
      React.useEffect(() => () => store.away(sessionId), [sessionId]);
      React.useEffect(() => {
        if (answered === null || answeredSeen.current === answered) return;
        answeredSeen.current = answered;
        const doc = globalThis.document;
        if (!state.shown || asked !== '' || decideNow.current !== false || doc?.visibilityState !== 'visible' || covered(doc, host) || popupShown(doc)
          || doc?.activeElement?.closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return;
        setSummaryOpen(true);
      }, [answered]);
      // Get suggestions: the asked cards open their own window by themselves (unless a dsh question waits, another
      // dialog is open, you are typing, or you left the Damon chat while it waited: then the row's badge shows them).
      const sgAnswered = state.sgAsk?.state === 'done' && state.sgAsk.away !== true && state.suggest !== null && state.suggest.at >= state.sgAsk.asked
        && (state.suggest.items ?? []).some((item) => suggestionMessage(item, t) !== null) ? state.sgAsk.asked : null;
      const sgAnsweredSeen = React.useRef(sgAnswered);
      React.useEffect(() => {
        if (sgAnswered === null || sgAnsweredSeen.current === sgAnswered) return;
        sgAnsweredSeen.current = sgAnswered;
        const doc = globalThis.document;
        if (canvas || asked !== '' || decideOpen !== false || summaryOpen || suggestOpen || doc?.visibilityState !== 'visible' || covered(doc, host) || popupShown(doc)
          || doc?.activeElement?.closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return;
        setSuggestOpen(true); sgMarkSeen(state.suggest.at);
      }, [sgAnswered]);
      const intent = React.useRef();
      const selection = React.useRef();
      React.useLayoutEffect(() => () => intent.current?.(), [drawn, host, sessionId, projectId, canvas]);
      // Menu.onSelect supplies only the item ID. Its portal is outside the chat body.
      React.useLayoutEffect(() => {
        if (!drawn || !menuKey || !projectId) return;
        const capture = event => { selection.current = event; };
        document.addEventListener('click', capture, true);
        return () => { document.removeEventListener('click', capture, true); selection.current = undefined; };
      }, [drawn, menuKey, projectId]);
      // A Sorun title cut at two lines gets a Tam metin / Kısalt link under it (Furkan, 2026-12-21: "sorunlarda devamını
      // göremiyorum … tümünü göster gibi bir şey ekle"). The measured set is kept in state; the open set holds the cards
      // whose link was clicked. The other cards keep their compact two-line head with the whole text in its tooltip.
      const titleRefs = React.useRef(new Map());
      const [fullTitles, setFullTitles] = React.useState(() => new Set());
      const [longTitles, setLongTitles] = React.useState(() => new Set());
      React.useLayoutEffect(() => {
        if (!drawn) return;
        const next = new Set();
        for (const [key, el] of titleRefs.current) {
          if (el == null) continue;
          if (fullTitles.has(key) || el.scrollHeight > el.clientHeight + 1) next.add(key);
        }
        if (next.size !== longTitles.size || [...next].some((k) => !longTitles.has(k))) setLongTitles(next);
      });
      if (!drawn) return null;
      const lang = locale?.();
      const headId = `cp-td-${sessionId}`;
      const homeId = canvas ? `${headId}-view` : headId; // where the focus goes when its item leaves (the canvas has no title button)
      // After a click (or Enter) on an item's button, the item can leave the list: the focus goes back to the title.
      const act = (itemId, action) => store.act(sessionId, itemId, action).finally(() => {
        const doc = globalThis.document;
        if (doc !== undefined && (doc.activeElement === null || doc.activeElement === doc.body)) doc.getElementById?.(homeId)?.focus();
      });
      const now = Date.now();
      const offer = offerNow?.offer;
      const cards = statusCards(state, now, { approvals: offer?.options.length ?? 0, seen: dismissed, newSince: doneSeen });
      // Senden holds only critical items (Furkan, 2026-12-22: "Yalnız kritik olanlar gelsin"); routine items stay off
      // the panel (a card with a task keeps its task in Sürüyor; Notes shows critical only too).
      cards.groups.senden = cards.groups.senden.filter((c) => {
        if (criticalItem(c.item)) return true;
        if (c.task) cards.groups.suruyor.push({ ...c, group: 'suruyor' });
        return false;
      });
      const parts = statusParts(state, now, state.shown);
      // Sürüyor (Furkan, 2026-11-24): what runs now (the Host's task state: a running subagent, delegated chat or job, also
      // the item with its words) and Damon's open to-dos (an item of Damon without a running task). Never by the text.
      // A task that waits for you counts with the running ones (2026-12-15): it is not in Damon's queue.
      const taskLive = (c) => c.task?.state === 'running' || c.task?.state === 'waiting';
      const runs = cards.groups.suruyor.filter(taskLive);
      const queued = cards.groups.suruyor.filter((c) => !taskLive(c));
      const runShown = runFilter === 'todo' ? queued : runs;
      // The active item (one list; Furkan, 2026-11-23: no Kartlar/Kuyruk/Brifing switch): what waits for you in
      // statusQueue's order (a live entry first, then the approval, the choice, the For you cards; Sonra moves one to the
      // end). The first one is active and has a thin line at its left; J/K or a click make another one active. The keys
      // A, 1–9, S and R act only on it (onPanelKey).
      const choice = projectId || !choiceNow ? undefined : choiceNow;
      // What an entry says now: a new sentence or a new option list is a new entry for the key guard and for Sonra
      // (review 1: a fixed "onay" key let A approve a sentence that had just replaced the old one, and kept a new live
      // approval at the end after Sonra).
      // The answer that holds the block (`from`), not the offer's seq: a [quiet] news turn moves the seq, not the entry.
      // The same block in a newer answer is a new entry (Sonra starts again), on purpose.
      const onayIdent = `onay|${offer?.options[0]?.from ?? ''}|${(offer?.options ?? []).map((o) => o.text).join('\n')}`;
      const identOf = (key) => (key === 'onay' ? onayIdent : key);
      const laterKeys = later.filter((l) => identOf(l.key) === l.ident).map((l) => l.key);
      const queue = statusQueue(cards, { sentences: (offer?.options ?? []).map((o) => o.text), later: laterKeys });
      const at = Math.max(0, Math.min(qi, queue.length - 1));
      const current = queue[at];
      const showActive = () => setTimeout(() => {
        const el = host.querySelector?.('[data-composer-plus-todos] [data-active]');
        if (canvas) el?.closest?.('[data-cv-key]')?.focus?.(); else el?.scrollIntoView?.({ block: 'nearest' });
      }, 0);
      const moveLater = (e) => { setLater((l) => [...l.filter((x) => x.key !== e.key), { key: e.key, ident: identOf(e.key) }]); showActive(); };
      const stateText = (s) => t(`status.task.${s}`);
      const sub = (...c) => React.createElement('span', { className: 'cp-st-sub' }, ...c);
      // An action that needs the chat (the composer, the option buttons under the answer) closes the canvas first: a hidden
      // composer cannot take the focus. It runs after the chat shows again.
      const inChat = (fn) => { if (!canvas) { fn(); return; } setCanvas(false); setTimeout(fn, 0); };
      const write = (text) => inChat(() => { if (!composer(sessionId, text)) notify(sessionId, 'info', t('quote.changed')); });
      const insertOf = (row) => statusInsert(row, Date.now(), t, (ms) => spanText(ms, lang));
      const give = (item, event) => {
        const displayed = insertOf({ item });
        const e = event?.nativeEvent ?? selection.current;
        selection.current = undefined;
        const button = e?.target?.closest?.('button');
        const shell = handover.inputOf(sessionId);
        const s = shell?.snapshot;
        intent.current?.();
        if (canvas || !e?.isTrusted || !(e.eventPhase > 0) || e.type !== 'click' || !button ||
            button.textContent !== t('todos.handoverShort') ||
            !(button.matches('button[role="menuitem"]') || host.contains(button)) ||
            !projectId || item.projectId !== projectId || item.owner !== 'user' ||
            !Number.isSafeInteger(item.created) || typeof item.scopeToken !== 'string' || !/^[a-f0-9]{64}$/.test(item.scopeToken) ||
            displayed !== `${t('todos.handoverMessage')} [${projectId}] ${item.text}` ||
            handover.queue.getSnapshot().on !== true || s?.phase !== 'plain' || s.draft !== '' ||
            s.attachmentIds?.length !== 0 || s.occurrences?.length !== 0) return write(displayed);
        if (!composer(sessionId, displayed)) return notify(sessionId, 'info', t('quote.changed'));
        intent.current = armHandover({ ...handover, shell, host, item, sessionId, displayed, store });
      };
      // A card's text button (Furkan, 2026-12-15: sağ panel UX önerisi: words, not → and ×).
      const actBtn = (label, onClick, extra) => React.createElement('button', { type: 'button', className: 'cp-cs-act', onClick, ...extra }, label);
      // "…": the other actions of a card ([{ id, label, run, danger? }]), in dsh's menu (one open menu per panel).
      const more = (key, item, actions) => {
        const label = t('cards.more', { item });
        if (primitives.Menu === undefined) { // ponytail: no dsh menu (an older dsh): the actions as text buttons in a disclosure
          return React.createElement('details', { className: 'cp-cs-more' }, React.createElement('summary', { 'aria-label': label, title: label }, '…'),
            actions.map((a) => React.createElement('button', { key: a.id, type: 'button', className: 'cp-st-link', 'aria-disabled': a.disabled === true, onClick: a.run }, a.label)));
        }
        return React.createElement(primitives.Menu, { open: menuKey === key, onClose: () => setMenuKey(null), align: 'end', portal: true, dense: true,
          items: actions.map(({ id, label: l, danger, disabled }) => ({ id, label: l, ...(danger ? { danger: true } : {}), ...(disabled ? { disabled: true } : {}) })),
          onSelect: (id) => { setMenuKey(null); actions.find((a) => a.id === id)?.run(); },
          anchor: React.createElement('button', { type: 'button', className: 'cp-td-btn', 'aria-label': label, title: label, 'aria-haspopup': 'menu', 'aria-expanded': menuKey === key,
            'data-more': key, onClick: () => setMenuKey(menuKey === key ? null : key) }, React.createElement(TodoIcon, { name: 'IconEllipsisOutlineRegular', glyph: '…' })) });
      };
      // Resume after an AIProxy outage (today's newest one): a line in each card whose task it continued; the other chats
      // that it continued are one count without names.
      const outage = parts.outage;
      const outageTime = outage === null ? '' : clockText(outage.at, lang);
      const resumed = outage?.resumed ?? new Set();
      const outageNote = (outage?.others ?? 0) === 0 ? null : React.createElement('p', { key: 'outage', className: 'cp-td-empty', 'data-composer-plus-outage': 'note' },
        t('status.outageMore', { time: outageTime, count: outage.others }));
      /** Gördüm (a Bitti card) and Gizle (in the "…" menu of a task's Sorun card): the Host's dismiss list of this chat
       * (every browser and Tether leave the card out) and this browser's list (it hides the card at once, and still while
       * the Host call fails, for example an older Host). A new end of the same task shows it again. */
      const hide = (c) => {
        fetch(TODOS_ROUTE, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sessionId, action: 'dismiss', task: c.seenKey }) }).catch(() => {});
        // Only the keys of today's ended tasks stay (the stored list does not grow); another window's keys are merged.
        const ended = new Set(all.tasks.map((task) => `${task.id}|${task.ended ?? task.started}`));
        const next = new Set([...readDismissed(), ...dismissed].filter((k) => ended.has(k))); next.add(c.seenKey);
        setDismissed(next); try { localStorage.setItem(TASKS_DISMISSED_KEY, JSON.stringify([...next])); } catch { /* storage blocked: this page only */ }
        globalThis.document?.getElementById?.(homeId)?.focus?.();
      };
      // The data of a card for the composer: its task, else an item of Damon (statusInsert), else the title.
      const dataOf = (c) => (c.task !== undefined ? insertOf({ task: c.task, outage: resumed.has(c.task.id) ? outageTime : undefined })
        : c.item.owner === 'agent' ? insertOf({ item: { ...c.item, text: c.title }, overdue: c.overdue }) : t('status.insert.item', { text: c.title }));
      const end = (task) => task.ended ?? task.started;
      // "Mesaj kutusuna yaz": the card's data at the end of the composer, nothing sent.
      const writeIt = (c) => () => write(dataOf(c));
      // Short lines (Furkan, 2026-11-23): the group names the state, so a line has only its times (a screen reader still
      // hears "Waiting for you"); "20 sn", not "20 sn.".
      const span = (ms) => spanText(ms, lang).replace(/\.$/, '');
      const lineOf = {
        sorun: (c) => [clockText(c.task === undefined ? c.item.created : end(c.task), lang)],
        senden: (c) => [React.createElement('span', { key: 'w', className: 'cp-st-sr' }, `${t('todos.waiting')} · `), span(now - c.since),
          c.overdue ? [' · ', React.createElement('span', { key: 'o', 'data-state': 'overdue' }, t('todos.overdue'))] : null],
        suruyor: (c) => [c.task === undefined ? t('cards.withAgent', { name }) : c.task.state === 'waiting'
          ? [React.createElement('span', { key: 'w', 'data-state': 'waiting' }, t('status.task.waiting')), ` · ${span(now - c.task.started)}`] : span(now - c.task.started)],
        bitti: (c) => [`${c.task.state === 'done' ? '' : `${stateText(c.task.state)} · `}${clockText(end(c.task), lang)} · ${span(end(c.task) - c.task.started)}`,
          c.fresh ? [' · ', React.createElement('span', { key: 'n', className: 'cp-cs-new' }, t('cards.new'))] : null],
      };
      // Senden: Yanıtla (a wait: its data into the composer) or Yaptım ("Yaptım: <step>" into the composer); nothing is sent.
      const waits = (c) => Boolean(c.item?.waiting) || c.task?.state === 'waiting';
      const sendenAct = (c) => (waits(c) ? () => write(dataOf(c)) : () => write(t('cards.doneMessage', { item: c.title.replace(/\s+/g, ' ').trim() })));
      // A card's buttons (Furkan, 2026-12-15: sağ panel UX önerisi): the main step, Sohbeti aç (a task) and "…" with the
      // rest (Kaldır last). No ×. No İzle: a click on a task's card opens its chat (not a Senden card: it becomes active).
      const mainOf = {
        sorun: (c) => [t('cards.ask', { name }), writeIt(c)],
        senden: (c) => [waits(c) ? t('cards.reply') : t('cards.done'), sendenAct(c)],
        suruyor: (c) => [t('status.insertShort'), writeIt(c)],
        bitti: (c) => [t('cards.seen'), () => hide(c)],
      };
      const laterAct = (key) => (queue.length > 1 && queue.some((e) => e.key === key) ? [{ id: 'later', label: t('queue.later'), run: () => moveLater(queue.find((e) => e.key === key)) }] : []);
      // Kaldır (an item: the Host removes it; faint while another action of this chat runs, the store refuses it too), else
      // Gizle (a failed task's Sorun card: this chat's dismiss list).
      const removeOf = (c) => (c.item !== undefined ? [{ id: 'remove', label: t('todos.removeShort'), danger: true, disabled: state.busy, run: () => { act(c.item.id, 'remove'); } }]
        : c.group === 'sorun' ? [{ id: 'hide', label: t('cards.hide'), run: () => hide(c) }] : []);
      const moreOf = (c) => [
        // Write in the message box, where the main step does something else (Yaptım, Gördüm).
        ...((c.group === 'senden' && !waits(c)) || c.group === 'bitti' ? [{ id: 'write', label: t('status.insertShort'), run: writeIt(c) }] : []),
        ...(c.item !== undefined && c.item.owner !== 'agent' ? [{ id: 'handover', label: t('todos.handoverShort'), run: event => give(c.item, event) }] : []),
        ...laterAct(`senden|${c.key}`),
        ...removeOf(c),
      ];
      const openCard = (key, task, opens = true) => (ev) => {
        // A drag that selects text (a result line to copy) is no click on the card.
        if (ev.target?.closest?.('button, summary, a, [role="menu"], [role="menuitem"]') || globalThis.getSelection?.()?.isCollapsed === false) return;
        const i = queue.findIndex((e) => e.key === key);
        if (i >= 0) setQi(i);
        // On the canvas a click opens the card's side panel (StatusCanvas); in the side panel it opens the task's chat.
        if (opens && task !== undefined && (!canvas || ev.currentTarget?.closest?.('.cp-cv-side') != null)) openSession(task.id);
      };
      // `sfx`: the side panel's copy of a canvas card has its own "…" menu (one open menu per key).
      const card = (c, sfx = '') => {
        const key = `senden|${c.key}`; const entry = c.group === 'senden' ? queue.find((e) => e.key === key) : undefined;
        const main = mainOf[c.group](c); const rest = moreOf(c); const active = current?.key === key;
        const isRun = c.task?.state === 'running'; // a waiting task is in `runs` too, but its mark does not move
        const opens = c.task !== undefined && c.group !== 'senden';
        const { title, tag } = titleTag(c.title); const reason = c.item?.waiting?.reason;
        return React.createElement('li', { key: c.key, className: 'cp-cs-card', 'data-card': c.group, 'data-key': c.key, ...(active ? { 'data-active': '', 'aria-current': 'true' } : {}),
          ...(c.group === 'suruyor' ? { 'data-running': String(isRun) } : {}), 'data-opens': String(opens), onClick: openCard(key, c.task, opens) },
          React.createElement('div', { className: 'cp-cs-line' },
            React.createElement('span', { className: 'cp-cs-sym', 'aria-hidden': true }, isRun ? '●' : CARD_SYMBOL[c.group]),
            React.createElement('span', { className: 'cp-cs-main' },
              React.createElement('span', { className: 'cp-st-sr' }, `${t(`cards.${c.group}`)}: `),
              // The title in at most two lines (the whole text in its tooltip), the time at its right. A cut Sorun title
              // has a Tam metin / Kısalt link under it (Furkan, 2026-12-21: "sorunlarda devamını göremiyorum … tümünü
              // göster gibi bir şey ekle"); the other cards keep their compact head.
              React.createElement('span', { className: 'cp-cs-head' },
                React.createElement(opens ? 'button' : 'span', { className: 'cp-cs-title', title: c.title, ...(opens ? { type: 'button', onClick: () => openSession(c.task.id) } : {}) },
                  React.createElement('span', { className: 'cp-cs-tl', ...(c.group === 'sorun' ? { ref: (el) => { if (el === null) titleRefs.current.delete(c.key); else titleRefs.current.set(c.key, el); }, ...(fullTitles.has(c.key) ? { 'data-full': '' } : {}) } : {}) }, title)),
                React.createElement('span', { className: 'cp-cs-when' }, ...lineOf[c.group](c))),
              c.group === 'sorun' && (longTitles.has(c.key) || fullTitles.has(c.key)) ? React.createElement('button', { type: 'button', className: 'cp-st-link cp-cs-fold', 'aria-expanded': fullTitles.has(c.key),
                onClick: (ev) => { ev.stopPropagation(); setFullTitles((old) => { const next = new Set(old); if (next.has(c.key)) next.delete(c.key); else next.add(c.key); return next; }); } },
                fullTitles.has(c.key) ? t('cards.shortText') : t('cards.fullText')) : null,
              tag === null ? null : React.createElement('span', { className: 'cp-cs-label' }, tag),
              entry?.live ? React.createElement('span', { className: 'cp-cs-tag' }, t('cards.live')) : null,
              // A Senden card says who waits ("Senden:", in the warn color) and why.
              reason == null ? null : c.group === 'senden' ? sub(React.createElement('span', { key: 'who', className: 'cp-cs-who', 'aria-hidden': true }, `${t('cards.senden')}:`), ` ${reason}`) : sub(reason),
              resumed.has(c.task?.id) ? React.createElement('span', { className: 'cp-st-sub', 'data-composer-plus-outage': 'row' }, t('status.outageRow', { time: outageTime })) : null,
              // The task ended its turn without an answer (the Host's `noReply`; error report 2026-12-28, H1).
              c.task?.noReply === true ? sub(t('status.task.noReply')) : null,
              c.task?.result === undefined ? null : sub(c.task.result))),
          // A Senden card shows its buttons once it is active (a click makes it active); the canvas side panel always shows them.
          c.group === 'senden' && !active && sfx === '' ? null : React.createElement('div', { className: 'cp-cs-btns' },
            actBtn(main[0], main[1], { 'data-act': 'main', 'aria-label': `${main[0]}: ${c.title}` }),
            c.task === undefined ? null : actBtn(t('cards.open'), () => openSession(c.task.id), { 'data-act': 'open', 'aria-label': `${t('cards.open')}: ${c.title}` }),
            rest.length === 0 ? null : more(`${c.key}${sfx}`, c.title, rest)));
      };
      // The Onay card: the approvals of the chat that still wait (turnApprovals), each with
      // Onayla; it sends the exact sentence as your message through Option picks' store, the path and guard of the button
      // under a reply (one send per chat at a time). The buttons show only while the composer is empty (today's rule).
      // Every waiting approval shows its whole text: no line clamp, and the list of "Onay:" items starts open (Furkan,
      // 2026-12-23: "bekleyen onayların hepsi tam metin olarak gelsin kısaltılmış şekilde görünmesin").
      const pick = offerNow?.state ?? { busy: false, error: null };
      const approval = cards.approval;
      const approvalChoicesNow = approvalChoices(offer?.options ?? []);
      const onayCardOf = (sfx = '') => (approval === null ? null : React.createElement('div', { className: 'cp-cs-card', 'data-card': 'onay', role: 'region', 'aria-labelledby': `${headId}-onay${sfx}`,
        ...(current?.kind === 'onay' ? { 'data-active': '', 'aria-current': 'true' } : {}), onClick: openCard('onay') },
        React.createElement('div', { className: 'cp-cs-line' },
          React.createElement('span', { className: 'cp-cs-sym', 'aria-hidden': true }, CARD_SYMBOL.onay),
          React.createElement('span', { className: 'cp-cs-main', id: `${headId}-onay${sfx}` },
            React.createElement('span', { className: 'cp-cs-title' }, t('cards.onay')),
            approval.since === null ? null : ` · ${span(now - approval.since)}`,
            [...(offer?.options ?? []).map((o) => o.text), ...approval.items.map((i) => i.text)].some(liveApproval) ? React.createElement('span', { className: 'cp-cs-tag' }, t('cards.live')) : null),
          // Sonra for a click too (the S key does the same): in "…" while something else waits.
          laterAct('onay').length === 0 ? null : React.createElement('span', { className: 'cp-cs-acts' }, more(`onay${sfx}`, t('cards.onay'), laterAct('onay')))),
        ...approvalChoicesNow.singles.map((option) => React.createElement('div', { key: `${option.from}:${option.key ?? option.n}`, className: 'cp-cs-line' },
          React.createElement('p', { className: 'cp-cs-main cp-cs-sentence' }, option.text),
          offerNow?.empty !== true || (canvas && sel === 'onay' && !sfx) ? null : React.createElement('button', { type: 'button', className: 'cp-cs-act', 'data-primary': '', disabled: pick.busy, title: option.text,
            'aria-label': `${t('approve.button')}: ${option.label}`, 'data-composer-plus-approve': 'card', onClick: () => { picks.pick(sessionId, offer, option.n); } }, t('approve.button')))),
        ...approvalChoicesNow.groups.map((group) => React.createElement('div', { key: `g:${group[0].from}`, className: 'cp-cs-line' },
          React.createElement(ApprovalGroup, { sessionId, offer, group, picks, t, state: pick, marker: 'card',
            actions: offerNow?.empty === true && !(canvas && sel === 'onay' && sfx === '') }))),
        pick.error === null || pick.error === undefined ? null : React.createElement('p', { className: 'cp-td-err', role: 'alert' }, t('approve.failed', { error: pick.error })),
        approval.items.length === 0 ? null : React.createElement('details', { open: true }, React.createElement('summary', { className: 'cp-st-sub' }, t('cards.topics', { count: approval.items.length })),
          React.createElement('ul', { style: { margin: 0, padding: 0 } }, approval.items.map((i) => React.createElement('li', { key: i.id, className: 'cp-cs-line' },
            React.createElement('span', { className: 'cp-cs-main' }, cardMark(i.text).title, sub(clockText(i.created, lang))),
            React.createElement('button', { type: 'button', className: 'cp-st-link', 'aria-label': t('todos.remove', { item: i.text }), 'data-act': 'close', 'aria-disabled': state.busy, onClick: () => { act(i.id, 'remove'); } }, t('todos.removeShort'))))))));
      const onayCard = onayCardOf();
      const dq = decisionQueue(cards.notes.filter(criticalItem), decide, choice);
      const decisionCount = dq.decisions.length + (choice ? 1 : 0);
      const openDecisions = decisionCount + dq.notes.length;
      const tabCount = { sorun: cards.groups.sorun.length, senden: cards.groups.senden.length, suruyor: runs.length + queued.length,
        bitti: cards.groups.bitti.length, notes: openDecisions };
      const tabs = ['sorun', 'senden', 'suruyor', 'bitti', 'notes'].filter((g) => g !== 'sorun' || tabCount.sorun > 0);
      // The tabs never move by themselves: the last pick stays, also when a new Sorun card arrives, after a refresh, a
      // card leaving or the panel folding (Furkan, 2026-12-31: "sorun paneline otomatik geçişi kapat"). On the first
      // settled read for this project scope, any tab with cards can open by default; after that, a new Sorun card never
      // auto-switches the panel (even from an initially empty Notlar tab), while non-Sorun cards can still lift an
      // initially empty Notlar tab. Default tabs stay local to their project scope and never pollute statusTabs.
      const scopeKey = projectId ?? '';
      if (defaultTab.current.scope !== scopeKey) defaultTab.current = { scope: scopeKey, tab: null, seen: false };
      const hasPick = tabPick !== null && tabs.includes(tabPick);
      const hasDefault = defaultTab.current.tab !== null && tabs.includes(defaultTab.current.tab);
      const autoTab = tabs.find((g) => g !== 'notes' && (!defaultTab.current.seen || g !== 'sorun') && tabCount[g] > 0);
      const tab = hasPick ? tabPick : hasDefault ? defaultTab.current.tab : autoTab ?? 'notes';
      if (tabPick !== null && !hasPick) { statusTabs.set(sessionId, tab); setTabPick(tab); }
      else if (tabPick === null && known) defaultTab.current = { scope: scopeKey, tab: tab === 'notes' ? null : tab, seen: true };
      const setTab = (g) => {
        if (tab === 'bitti' && g !== 'bitti') { const at = Date.now(); setDoneSeen(at); try { localStorage.setItem(DONE_SEEN_KEY, String(at)); } catch { /* this page only */ } }
        statusTabs.set(sessionId, g); setTabPick(g); setOpen(true);
      };
      // A key acts only on an item that was active for OPTION_KEY_GUARD_MS in the open panel and in the open tab (a key
      // meant for something else must not answer what you did not read; the question card's option keys use the same
      // guard). The clock starts again when the item's text changes, when the panel opens and when its tab shows again.
      if (!(open || canvas) || current === undefined || (current.kind !== 'onay' && !(canvas || tab === 'senden'))) shownAt.current = { key: null, at: 0 };
      else if (shownAt.current.key !== identOf(current.key)) shownAt.current = { key: identOf(current.key), at: Date.now() };
      const tabLabel = { sorun: 'cards.sorun', senden: 'cards.senden', suruyor: 'cards.suruyor', bitti: 'cards.doneTab', notes: 'cards.notesTab' };
      // The arrows, Home and End move between the tabs; the focus moves with them (roving tabindex).
      const onTabKey = (ev) => {
        const i = tabs.indexOf(tab);
        const n = ev.key === 'ArrowRight' ? (i + 1) % tabs.length : ev.key === 'ArrowLeft' ? (i + tabs.length - 1) % tabs.length : ev.key === 'Home' ? 0 : ev.key === 'End' ? tabs.length - 1 : -1;
        if (n < 0) return;
        ev.preventDefault(); setTab(tabs[n]);
        setTimeout(() => globalThis.document?.getElementById?.(`${headId}-tab-${tabs[n]}`)?.focus?.(), 0);
      };
      const tabList = React.createElement('div', { className: 'cp-st-tabs', role: 'tablist', 'aria-label': t('status.title') }, tabs.map((g) => {
        const unread = g === 'bitti' && cards.counts.fresh > 0; // Bitti has cards that you did not see: a dot
        // The tab body shows only in the open panel: a folded panel's tabs control nothing.
        return React.createElement('button', { key: g, id: `${headId}-tab-${g}`, type: 'button', role: 'tab', className: 'cp-st-tab', 'data-tab': g, 'aria-selected': g === tab, ...(open ? { 'aria-controls': `${headId}-panel` } : {}),
          tabIndex: g === tab ? 0 : -1, onClick: () => setTab(g), onKeyDown: onTabKey, ...(unread ? { 'data-unread': '' } : {}) },
          React.createElement('span', null, t(tabLabel[g])), React.createElement('span', { className: 'cp-td-count' }, String(tabCount[g])),
          unread ? [React.createElement('span', { key: 'dot', className: 'cp-st-dot', 'aria-hidden': true }), React.createElement('span', { key: 'sr', className: 'cp-st-sr' }, t('cards.fresh', { count: cards.counts.fresh }))] : null);
      }));
      // The Sürüyor chips: one shows at a time (no "all": Furkan, 2026-11-24); this browser keeps it.
      const setRunFilter = (f) => { setRunFilterState(f); try { localStorage.setItem(RUN_FILTER_KEY, f); } catch { /* this page only */ } };
      const runChips = () => React.createElement('div', { key: 'chips', className: 'cp-cs-chips', role: 'group', 'aria-label': t('cards.suruyor') },
        [['running', t('status.task.running'), runs.length], ['todo', t('cards.queue', { name }), queued.length]].map(([f, label, count]) => React.createElement('button', {
          key: f, type: 'button', className: 'cp-cs-chip', 'data-filter': f, 'aria-pressed': runFilter === f, onClick: () => setRunFilter(f) },
        React.createElement('span', null, label), React.createElement('span', { className: 'cp-td-count' }, String(count)))));
      // Your own notes (your items without a mark): one Kararlar button (Furkan, 2026-11-24) with the count of the open
      // decisions and of the other notes; it opens the decision dialog. Nothing open: the button says so (2026-11-27).
      // The focus goes back to the button; when the button is not in the page (another place drew the panel), to the panel's title.
      // On the canvas the title is the canvas itself (homeId). dsh's question closed the canvas while the dialog was open:
      // the focus goes into that question (the effect of focusSeat), not to the button.
      // A peek that you did not go into leaves the focus where it is (the message box); from inside it, the focus goes to
      // the message box (review 1: it fell to the page).
      const closeDecide = () => {
        const was = decideOpen; const doc = globalThis.document;
        const inside = doc?.activeElement?.closest?.(`dialog[${DECIDE_ATTR}]`) != null;
        setDecideOpen(false);
        if (focusSeat.current) return;
        if (was === 'peek') { if (inside) setTimeout(() => focusInput?.(sessionId), 0); return; }
        setTimeout(() => { (doc?.getElementById?.(`${headId}-decide`) ?? doc?.getElementById?.(homeId))?.focus?.(); }, 0);
      };
      const none = openDecisions === 0;
      // Get suggestions (Furkan, 2026-12-03: "sağ panelde kararlar yazan kısmın altına taşımak istiyorum pop-up içinde yer
      // almasın"): one row right under the Kararlar button (the next Tab stop); the line under it shows the request's
      // state. 2026-12-15 (Furkan: "yeni öneri getir 8 yazıyor göremiyorum ne gelmiş tıkladım tekrar başladı
      // durduramıyorum da"): with no cards and no running request it says "Öneri getir" and asks; else it says "Öneriler"
      // with the badge N in it and only opens the window (its own "Yeni öneri getir" and "Durdur").
      const sgWait = state.sgAsk?.state === 'asking' || state.sgAsk?.state === 'waiting' || state.sgAsk?.state === 'stopping';
      const sgValid = (Array.isArray(state.suggest?.items) ? state.suggest.items : []).filter((item) => suggestionMessage(item, t) !== null);
      const sgAgain = sgValid.length > 0;
      const sgUnseen = sgAgain && state.suggest.at > sgSeenAt(); // cards you have not opened yet: the badge counts them
      const sgOpens = sgAgain || sgWait;
      // The cards of this request came (review 1: the dialog is closed now, so the end of the wait was silent): the live
      // line says when they were written ("Hazırlandı: …"), next to the Kararlar button that shows them.
      const sgReady = state.sgAsk?.state === 'done' && sgAgain && state.suggest.at >= state.sgAsk.asked;
      // Its projects: every project of dsh without Damon's own folder and the excluded ones. A chosen project that dsh no
      // longer has goes. The panel's project filter hides the cards of the other projects, so under it the request is for
      // that project only; when that project does not report to Damon (`sgOff`), nothing can be asked.
      const sgAll = all.projects.filter((p) => p.id !== assistantProjectId && !loaded.excluded?.projects.includes(p.id)).map((p) => ({ id: p.id, label: projectTitle(p) }));
      const sgOff = Boolean(projectId) && loaded.excluded?.projects.includes(projectId) === true;
      const sgFiltered = projectId ? sgAll.filter((p) => p.id === projectId) : [];
      const sgProjects = sgOff ? [] : sgFiltered.length > 0 ? sgFiltered : sgAll;
      const sgPicked = sgFiltered.length > 0 ? [projectId] : sgChosen.filter((id) => sgProjects.some((p) => p.id === id));
      const pickSuggest = sgFiltered.length > 0 ? undefined : (ids) => { suggestPicks.set(sessionId, ids); setSgChosen(ids); };
      const suggestRow = [
        React.createElement('button', { key: 'suggest', id: `${headId}-suggest`, type: 'button', className: 'cp-td-group cp-sg-open', 'data-composer-plus-suggest': '', 'aria-busy': sgWait,
          ...(sgOpens ? { 'aria-haspopup': 'dialog', 'aria-expanded': suggestOpen } : sgOff ? { disabled: true, title: t('assistantNotify.project.off') } : { title: t('suggest.rowHint', { name }) }),
          onClick: () => { if (sgOpens) { setSuggestOpen(true); if (state.suggest) sgMarkSeen(state.suggest.at); } else if (!sgOff) void store.askSuggest(sessionId, sgPicked); } },
        sgWait ? React.createElement('span', { className: 'cp-st-spin', 'aria-hidden': true }) : React.createElement('span', { 'aria-hidden': true }, '✦'),
        React.createElement('span', null, t(sgOpens ? 'suggest.title' : 'suggest.row')),
        sgUnseen ? React.createElement('span', { className: 'cp-dc-badge', 'data-suggest-count': '' }, String(sgValid.length)) : null),
        sgOpens || sgProjects.length === 0 ? null : React.createElement(SuggestProjects, { key: 'suggest-projects', id: `${headId}-suggest-projects`, projects: sgProjects, picked: sgPicked, onPick: pickSuggest, t }),
        sgWait ? React.createElement('button', { key: 'stop', type: 'button', className: 'cp-td-group', 'data-dc': 'suggest-stop',
          disabled: !(state.sgAsk.state === 'waiting' || state.sgAsk.state === 'asking'), onClick: () => void store.stopSuggest(sessionId) }, t('suggest.stop')) : null,
        sgWait && state.sgAsk.stopError ? React.createElement('p', { key: 'stop-error', role: 'alert', className: 'cp-td-err' }, state.sgAsk.stopError) : null,
        // One live region (empty while nothing waits or came), as the dialog's "Gönderildi" line.
        React.createElement('p', { key: 'suggest-wait', className: 'cp-st-note cp-sg-line', role: 'status', 'data-suggest-state': sgWait ? 'loading' : sgReady ? 'done' : '' },
          sgWait ? t('suggest.loading', { name }) : sgReady ? t('suggest.when', { when: clockText(state.suggest.at, lang) }) : ''), // a clock time: a live region must not change each minute (review 2)
        state.sgAsk?.state === 'late' ? React.createElement('p', { key: 'suggest-late', className: 'cp-td-err', role: 'alert', 'data-suggest-state': 'late' }, t('suggest.late'))
          : state.sgAsk?.state === 'error' ? React.createElement('p', { key: 'suggest-error', className: 'cp-td-err', role: 'alert', 'data-suggest-state': 'error' }, suggestError(state.sgAsk.error, t)) : null];
      // Virtual memory status (right under Get suggestions): only the state line, drawn while the Host switch
      // is on. Indexing runs by itself in the background (on switch-on and every minute); there is no button.
      const corvidRow = !corvidState.on ? null : [
        React.createElement('p', { key: 'corvid-state', className: 'cp-st-note cp-sg-line', role: 'status', 'data-corvid-state': corvidState.ingesting ? 'indexing' : corvidState.available ? 'ready' : 'unavailable' },
          corvidState.ingesting ? t('vm.indexing') : corvidState.available ? t('vm.ready', { pages: corvidState.pages }) : t('vm.unavailable')),
      ];
      // One decision center, inside the Notlar tab (Furkan, 2026-12-22: "İki karar merkezi olmasın, tek yer olsun"):
      // Kararlar opens the dialog with the critical decisions and critical notes; Öneri getir sits under it.
      const notlar = React.createElement('section', { key: 'decisions', 'data-group': 'decisions' },
        decideOpen || decide.error == null ? null : React.createElement('p', { className: 'cp-td-err', role: 'alert', 'data-decide-error': '' }, decide.error),
        React.createElement('button', { id: `${headId}-decide`, type: 'button', className: 'cp-td-group cp-dc-open', 'data-composer-plus-decide': '',
          'aria-label': `${t('decide.title')}: ${openDecisions}`, 'aria-haspopup': 'dialog', 'aria-expanded': decideOpen === true,
          onClick: () => setDecideOpen(true), ...(none ? { 'data-decide-none': '' } : {}) },
        React.createElement('span', { 'aria-hidden': true }, CARD_SYMBOL.karar), React.createElement('span', null, t('decide.title')),
        none ? React.createElement('span', { className: 'cp-td-count' }, t('decide.noDecisions'))
          : React.createElement('span', { className: 'cp-dc-badge', 'data-decide-count': '' }, String(openDecisions))),
        suggestRow, corvidRow);
      const decideDialog = !decideOpen || createPortal === undefined || globalThis.document?.body == null ? null
        : createPortal(React.createElement(DecisionDialog, { sessionId, notes: [...dq.decisions, ...dq.notes], withNotes: true, choice, duplicates: dq.duplicates, decide, setDecide, picks, t, lang, onClose: closeDecide, peek: decideOpen === 'peek',
          remove: (id) => act(id, 'remove'), busy: state.busy, actError: state.errorKind === 'act' ? state.error : null,
          }), globalThis.document.body, `${sessionId}-decide`);
      // A new decision opens the dialog by itself (DecidePeek), not on the canvas (its own view) and not while one is open.
      const decidePeek = React.createElement(DecidePeek, { sessionId, ids: state.items === null ? null : dq.decisions.map((i) => i.id).join(' '), open: decideOpen !== false, host: canvas ? null : host, asked, empty: composerEmpty,
        onPeek: () => { if (decideNow.current === false) decideNow.current = true; setDecideOpen((o) => (o === false ? true : o)); } });
      // Projects (a row of the header's "…" menu): the projects that changed in the last 24 hours, as in the Durum panel.
      const projectOfName = (pname) => uniqueStatusProject(all.projects, pname);
      const projLine = (p) => projectOfName(p.title) ? parts.lines[p.id] ?? undefined : undefined;
      const rowId = (p) => `cp-st-${sessionId}-${p.id}`;
      const toggle = (projectId, show) => setExpanded((prev) => { const next = new Set(prev); if (show ?? !next.has(projectId)) next.add(projectId); else next.delete(projectId); return next; });
      const showProject = (pname) => {
        const p = projectOfName(pname);
        if (p === undefined) return;
        setProjectsOpen(true); setOpen(true); toggle(p.id, true);
        setTimeout(() => { const el = globalThis.document?.getElementById?.(rowId(p)); el?.scrollIntoView?.({ block: 'nearest' }); el?.focus?.(); }, 0);
      };
      const owners = projectOwners(all.projects);
      // The project picker lists only projects with something in the panel (a recent project from the Host, or an item /
      // task that belongs to it); an idle workspace that has nothing to do with the status panel stays out of it.
      const activeProjectIds = new Set(loaded.projects.map((p) => p.id));
      for (const item of Array.isArray(all.items) ? all.items : []) { const id = statusOwner(item, owners); if (id) activeProjectIds.add(id); }
      for (const task of all.tasks) { const id = statusOwner(task, owners, owners.has(task.id) || (task.chat && task.projectId == null)); if (id) activeProjectIds.add(id); }
      const projectOptions = all.projects.filter((p) => activeProjectIds.has(p.id) || p.id === projectId);
      const recent = loaded.projects.filter((p) => (!projectId || p.id === projectId) && all.projects.some((row) => row.id === p.id))
        .map((p) => ({ ...p, chats: p.chats.filter((c) => owners.get(c.id) === p.id) }));
      const list = state.items ?? [];
      const projects = !projectsOpen ? null : React.createElement('section', { key: 'projects', 'aria-labelledby': `${headId}-projects-h` },
        React.createElement('h3', { id: `${headId}-projects-h` }, t('status.projects')),
        recent.length === 0 ? React.createElement('p', { className: 'cp-td-empty' }, t('status.projectsEmpty'))
          : React.createElement('ul', null, recent.map((p) => {
            const isOpen = expanded.has(p.id);
            return React.createElement('li', { key: p.id, style: { display: 'block' } },
              React.createElement('div', { className: 'cp-st-line' }, React.createElement('button', { id: rowId(p), type: 'button', className: 'cp-st-row', 'aria-expanded': isOpen, onClick: () => toggle(p.id) },
                React.createElement('span', { 'aria-hidden': true }, isOpen ? '▾ ' : '▸ '), React.createElement('span', { className: 'cp-st-name' }, p.title),
                sub(projLine(p) ?? t('status.projectChats', { count: p.count }))),
                React.createElement('button', { type: 'button', className: 'cp-td-btn', 'aria-label': t('status.insert', { item: p.title }), title: t('status.insertShort'), onClick: () => write(insertOf({ project: p, line: projLine(p) })) },
                  React.createElement(TodoIcon, { name: 'IconArrowRightOutlineRegular', glyph: '→' }))),
              isOpen ? React.createElement(ProjectDetail, { sessionId, project: p, store, todos: list.filter((i) => statusOwner(i, owners) === p.id), openSession, lang, t }) : null);
          })));
      // The summary card (Get summary, the morning summary): under the header until you close it (Furkan, 12.11).
      const summary = parts.summary;
      const ask = state.ask;
      const asking = ask?.state === 'asking' || ask?.state === 'waiting';
      const waitInHead = asking && !(state.shown && (open || canvas));
      const askNote = ask?.state === 'late' ? t('status.summaryLate') : ask?.state === 'error' ? t('status.summaryFailed', { error: ask.error }) : null;
      const retry = (label, again, target) => React.createElement('button', { type: 'button', className: 'cp-st-link', 'aria-label': label, 'aria-disabled': target === 'refresh' && state.refreshing,
        onClick: () => { again(sessionId); globalThis.document?.getElementById?.(`${headId}-${target}`)?.focus?.(); } }, t('assistant.retry'));
      const closeCard = () => { store.hideSummary(sessionId); globalThis.document?.getElementById?.(`${headId}-summarize`)?.focus?.(); };
      // A short hint in dsh's tooltip above the text (portaled: it never covers the rows under it); without dsh's tooltip
      // (an older dsh) the native title.
      const hinted = (props, text, hint) => (primitives.Tooltip === undefined ? React.createElement('span', { ...props, title: hint }, text)
        : React.createElement(primitives.Tooltip, { label: hint, side: 'top', delayMs: 500, portal: true }, React.createElement('span', props, text)));
      // The summary window (Furkan, 2026-11-27: "özet de kartlar gibi olsun ortada açılsın her proje için ayrı bir kart
      // şeklinde görünsün"): the card is one short row (the time, the project names); a click on it or on its open icon
      // opens the window with one card per project. The answer to Get summary opens it too (see `answered` above); any other
      // new summary opens only the row.
      if (summaryOpen && summary === null) { // the summary went (another day): no later one opens it
        setSummaryOpen(false);
        // Its open icon went too: a focus that falls to the page goes to the panel's title (as after an item's action).
        setTimeout(() => { const doc = globalThis.document; if (doc?.activeElement == null || doc.activeElement === doc.body) doc?.getElementById?.(homeId)?.focus?.(); }, 0);
      }
      const openId = `${headId}-summary-open`;
      const closeSummaryWindow = () => {
        summaryBack.current = !focusSeat.current; // dsh's question closed the canvas meanwhile: the focus goes there
        setSummaryOpen(false);
      };
      const summaryDialog = !summaryOpen || summary === null || createPortal === undefined || globalThis.document?.body == null ? null
        : createPortal(React.createElement(SummaryDialog, { sessionId, summary, waiting: asking, t, lang, onClose: closeSummaryWindow,
          link: (name) => (projectOfName(name) === undefined ? undefined : () => { setSummaryOpen(false); showProject(name); }) }), globalThis.document.body, `${sessionId}-summary`);
      const closeSuggestWindow = () => {
        setSuggestOpen(false);
        if (state.suggest) sgMarkSeen(state.suggest.at);
        if (focusSeat.current) return; // dsh's question closed the canvas meanwhile: the focus goes there
        setTimeout(() => { const doc = globalThis.document; (doc?.getElementById?.(`${headId}-suggest`) ?? doc?.getElementById?.(homeId))?.focus?.(); }, 0);
      };
      const suggestDialog = !suggestOpen || createPortal === undefined || globalThis.document?.body == null ? null
        : createPortal(React.createElement(SuggestionsDialog, { sessionId, suggest: state.suggest, sgAsk: state.sgAsk, decide, setDecide, picks, t, lang, onClose: closeSuggestWindow,
          projects: sgProjects, picked: sgPicked, onPick: pickSuggest,
          onDismiss: (index, at, item) => store.dismissSuggest(sessionId, index, at, item), onAsk: sgOff ? undefined : () => store.askSuggest(sessionId, sgPicked), onStop: () => store.stopSuggest(sessionId) }), globalThis.document.body, `${sessionId}-suggest`);
      const summaryCard = !state.shown ? null : React.createElement('div', { id: `${headId}-summary-card`, className: 'cp-st-summary', role: 'region', 'aria-labelledby': `${headId}-summary`, 'aria-busy': asking,
        'data-opens': String(summary !== null),
        // A click on the row opens the window; not a click on its buttons and not the end of a text selection in the row
        // (an older selection elsewhere, for example on the canvas, does not block it).
        onClick: (ev) => { const sel = globalThis.getSelection?.(); if (summary === null || ev.target?.closest?.('button, a') || (sel?.isCollapsed === false && ev.currentTarget?.contains?.(sel.anchorNode) !== false)) return; setSummaryOpen(true); } },
        React.createElement('h3', { id: `${headId}-summary` },
          hinted(null, summary === null || asking ? t('status.summary') : `${t('status.summary')} · ${clockText(summary.at, lang)}`, t('status.summaryHint')),
          React.createElement('span', { style: { display: 'flex' } },
            summary === null ? null : React.createElement('button', { id: openId, type: 'button', className: 'cp-td-btn', 'aria-haspopup': 'dialog', 'aria-expanded': summaryOpen,
              'aria-label': t('status.openSummary'), title: t('status.openSummary'), 'data-composer-plus-summary-open': '', onClick: () => setSummaryOpen(true) },
              lineIcon('M9.5 2.5h4v4M13.5 2.5L9 7M6.5 13.5h-4v-4M2.5 13.5L7 9')),
            React.createElement('button', { type: 'button', className: 'cp-td-btn', 'aria-label': t('status.hideSummary'), title: t('status.hideSummary'), onClick: closeCard },
              React.createElement(TodoIcon, { name: 'IconCloseOutlineRegular', glyph: '×' })))),
        asking ? React.createElement('p', { className: 'cp-st-wait' }, React.createElement('span', { className: 'cp-st-spin', 'aria-hidden': true }), t('status.summaryWaiting'))
          : askNote === null ? null : React.createElement('p', { className: 'cp-st-note' }, `${askNote} `, retry(`${t('assistant.retry')}: ${t('status.summarize')}`, store.askSummary, 'summarize')),
        summary === null ? (asking ? [React.createElement('span', { key: 's', className: 'cp-st-skel', 'aria-hidden': true }), React.createElement('span', { key: 's2', className: 'cp-st-skel', 'aria-hidden': true })] : null)
          : React.createElement('p', { className: 'cp-st-old', 'data-old': String(asking) }, summary.projects.map((p) => p.project).join(' · ')));
      // The keys, while the focus is in the panel: they act only on the active item.
      const onPanelKey = (ev) => {
        if (current === undefined || ev.metaKey || ev.ctrlKey || ev.altKey || ev.shiftKey || ev.repeat || ev.isComposing || ev.keyCode === 229 || ev.defaultPrevented
          || ev.target?.closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="menu"], [role="menuitem"]')) return;
        // On the canvas the active card can be out of view: a key acts only while the focus is in it (J/K focus it).
        const k = String(ev.key).toLowerCase(); const read = shownAt.current.key !== null && Date.now() - shownAt.current.at >= OPTION_KEY_GUARD_MS
          && (!canvas || (ev.target?.closest?.('[data-cv-key]')?.dataset?.cvKey ?? ev.target?.closest?.('[data-cv-side]')?.dataset?.cvSide) === current.key);
        // J/K: the next or previous item; the Senden tab shows when the new item is in it (the choice, a For you card).
        if (k === 'j' || k === 'k') {
          const n = k === 'j' ? Math.min(at + 1, queue.length - 1) : Math.max(at - 1, 0);
          setQi(n); if (!canvas && queue[n] !== undefined && queue[n].kind !== 'onay' && tab !== 'senden') setTab('senden');
          showActive();
        }
        else if (k === 's') moveLater(current);
        // A approves only one sentence that names no live target: with two, or a live one, you click the one that you read.
        else if (k === 'a' && read && current.kind === 'onay' && !current.live && rawOffer?.offer?.options.length === 1 && offerNow?.empty === true
          && ![offer.options[0].text, ...(all.items ?? []).filter((i) => cardMark(i.text).kind === 'onay').map((i) => i.text)].some(namesLive)) picks.pick(sessionId, offer, offer.options[0].n);
        else if (k === 'a' && read && current.kind === 'senden') sendenAct(current.card)();
        else if (k === 'r' && read && current.kind === 'senden') write(dataOf(current.card));
        else return;
        ev.preventDefault();
      };
      const activeTitle = current === undefined ? '' : current.kind === 'senden' ? current.card.title : t('cards.onay');
      // Today's date (the briefing's date line): the tooltip of the panel's title (the counts are in the tabs).
      const dateText = (() => { try { return new Date(now).toLocaleDateString(lang || undefined, { weekday: 'long', day: 'numeric', month: 'long' }); } catch { return new Date(now).toDateString(); } })();
      const spoken = state.refreshing ? t('status.refreshing') : !state.shown ? '' : asking ? t('status.summaryWaiting') : askNote !== null ? askNote
        : ask?.state === 'done' && summary !== null ? `${t('status.summary')} · ${clockText(summary.at, lang)}` : '';
      const readError = state.errorKind !== 'read' ? null : React.createElement('p', { key: 'read-error', className: 'cp-td-err', role: 'alert' }, `${t('status.readFailed', { error: state.error })} `, retry(`${t('assistant.retry')}: ${t('status.refresh')}`, store.refresh, 'refresh'));
      const actError = state.error === null || state.errorKind === 'read' ? null : React.createElement('p', { key: 'act-error', className: 'cp-td-err', role: 'alert' }, t('todos.failed', { error: state.error }));
      // Your Queue: command named an item that the queue already tried once: why it does not start, until your next message.
      // The whole title is in the tooltip. An item that is not in the list (removed, another project) has no line.
      // Many lines scroll in their own box, so they do not push the cards away; the keyboard can scroll it (tabIndex).
      const ignored = (state.queueIgnored ?? []).filter((i) => state.items?.some((item) => item.id === i.id));
      const ignoredNote = ignored.length === 0 ? null : React.createElement('div', { key: 'queue-ignored', className: 'cp-st-ignored', role: 'status', tabIndex: 0 }, ignored.map((i) => {
        const chars = [...i.text];
        return React.createElement('p', { key: i.id, title: i.text, 'data-composer-plus-queue-ignored': i.reason },
          t(`status.queueIgnored.${i.reason}`, { name, item: chars.length > 80 ? `${chars.slice(0, 79).join('')}…` : i.text }));
      }));
      // The open tab's content: only this part scrolls (the header, the Onay card and the tabs stay).
      const tabItems = tab === 'suruyor' ? runShown.map((c) => card(c)) : tab === 'notes' ? [] : cards.groups[tab].map((c) => card(c));
      const tabBody = tab === 'notes' ? [notlar] : [
        tab === 'suruyor' ? React.createElement('p', { key: 'runline', className: 'cp-st-runline' }, `${t('cards.running', { count: runs.length })} · ${t('cards.queued', { count: queued.length })}`) : null,
        tab === 'suruyor' ? runChips() : null,
        tabItems.length === 0 ? React.createElement('p', { key: 'empty', className: 'cp-td-empty', ...(tab === 'suruyor' ? { 'data-composer-plus-run-empty': '' } : {}) }, t('cards.filterEmpty'))
          : React.createElement('ul', { key: 'list', style: { margin: 0, padding: 0 } }, tabItems)];
      // A selected project shows its own conversations in the panel (Furkan, 2026-12-22: "yandan bir proje seçince
      // yalnız o projeyle ve o konuyla ilgili konuşmaları gösteren bir panel açılsın"): the chats of that workspace,
      // with a link to the full searchable project drawer.
      const projectPanel = selectedProject === undefined ? null : React.createElement('section', { key: 'project-chats', 'data-group': 'project-chats',
        'data-project-panel': projectId, 'aria-label': t('status.projectConversations', { project: selectedProject.title }) },
        React.createElement('h3', null, React.createElement('span', { className: 'cp-st-name' }, t('status.projectConversations', { project: projectTitle(selectedProject) })),
          React.createElement('button', { type: 'button', className: 'cp-st-link', 'data-composer-plus-project-search': projectId,
            onClick: () => projectSearchRequest.open(projectId) }, t('status.projectSearch'))),
        selectedProject.chats.length === 0 ? React.createElement('p', { className: 'cp-td-empty' }, t('status.projectNoResults'))
          : React.createElement('ul', null, selectedProject.chats.slice(0, 8).map((c) => React.createElement('li', { key: c.id },
            React.createElement('button', { type: 'button', className: 'cp-st-row', 'data-project-session': c.id, onClick: () => openSession(c.id) }, c.title),
            React.createElement('span', { className: 'cp-st-sub' }, c.running ? React.createElement('span', { 'data-state': 'running' }, t('status.task.running')) : boardWhen(c.updated, lang))))));
      const scroll = React.createElement('div', { id: `${headId}-panel`, role: 'tabpanel', 'aria-labelledby': `${headId}-tab-${tab}`, 'data-tab': tab, className: 'cp-st-body', 'data-refreshing': String(state.refreshing), 'aria-busy': state.refreshing },
        projects, projectPanel, ...tabBody, outageNote, actError);
      // The canvas bar's icon buttons (Furkan, 2026-11-23): each label is the tooltip and the name for a screen reader.
      const summarizeBtn = React.createElement('button', { key: 'summarize', id: `${headId}-summarize`, type: 'button', className: 'cp-td-btn cp-st-ask', 'aria-disabled': asking, 'data-waiting': String(waitInHead),
        'aria-label': waitInHead ? t('status.summaryWaiting') : t('status.summarize'), title: waitInHead ? t('status.summaryWaiting') : t('status.summarize'), onClick: () => { store.askSummary(sessionId); } },
        waitInHead ? React.createElement('span', { className: 'cp-st-spin', 'aria-hidden': true }) : React.createElement(TodoIcon, { name: 'IconSparkleRegular', glyph: '✦' }));
      const toggleProjects = () => {
        setProjectsOpen((v) => !v); setOpen(true);
        // The projects are at the top of the cards: bring them into view (the cards can be scrolled down).
        // On the canvas (no scroll): its card gets the focus, and the canvas moves to it.
        setTimeout(() => { const h = globalThis.document?.getElementById?.(`${headId}-projects-h`); if (canvas) h?.closest?.('.cp-cv-isl')?.querySelector?.('.cp-cv-ih')?.focus?.(); else h?.scrollIntoView?.({ block: 'nearest' }); }, 0);
      };
      const projectsBtn = React.createElement('button', { key: 'projects', id: `${headId}-projects`, type: 'button', className: 'cp-td-btn cp-st-ask', 'aria-expanded': projectsOpen, 'aria-label': t('status.projects'), title: t('status.projects'), onClick: toggleProjects },
        React.createElement(TodoIcon, { name: 'IconFolderOpenOutlineRegular', glyph: '▤' }));
      const refreshBtn = React.createElement('button', { key: 'refresh', id: `${headId}-refresh`, type: 'button', className: 'cp-td-btn', 'data-refreshing': String(state.refreshing), 'aria-disabled': state.refreshing,
        'aria-label': t('status.refresh'), title: t('status.refresh'), onClick: () => { store.refresh(sessionId); } },
        React.createElement(TodoIcon, { name: 'IconRefreshOutlineRegular', glyph: '↻' }));
      // New Damon chat: the dialog asks first (RenewDialog); the store refuses a second request while one runs.
      const renewBtn = renew === undefined ? null : React.createElement('button', { key: 'renew', id: `${headId}-renew`, type: 'button', className: 'cp-td-btn', 'aria-haspopup': 'dialog',
        'data-composer-plus-renew': '', 'aria-label': t('renew.button'), title: t('renew.button'), onClick: () => renew.ask(sessionId) },
        React.createElement(TodoIcon, { name: 'IconNewChatOutlineRegular', glyph: '+' }));
      const renewDialog = renew === undefined ? null : React.createElement(RenewDialog, { renew, sessionId, t });
      // The panel's header (Furkan, 2026-12-15: sağ panel UX önerisi): Get summary is a written button; the other actions
      // are the rows of one "…" menu.
      const summarizeText = React.createElement('button', { key: 'summarize', id: `${headId}-summarize`, type: 'button', className: 'cp-st-ask cp-st-sumbtn', 'aria-disabled': asking, 'data-waiting': String(waitInHead),
        'aria-label': waitInHead ? t('status.summaryWaiting') : t('status.summarize'), title: waitInHead ? t('status.summaryWaiting') : t('status.summarize'), onClick: () => { store.askSummary(sessionId); } },
        waitInHead ? React.createElement('span', { className: 'cp-st-spin', 'aria-hidden': true }) : null, t('status.summarize'));
      const spokenSpan = React.createElement('span', { key: 'spoken', className: 'cp-st-sr', role: 'status', 'aria-live': 'polite' }, spoken);
      // The screen reader hears the active item change only (not the age texts that change each minute).
      const activeLine = React.createElement('span', { className: 'cp-st-sr', role: 'status', 'aria-live': 'polite', 'data-composer-plus-active': '' }, current === undefined ? '' : `${at + 1} / ${queue.length}: ${activeTitle}`);
      const menuOpen = menuKey === 'head';
      const mrow = (key, props, glyph, label, run) => React.createElement('button', { key, type: 'button', role: 'menuitem', className: 'cp-st-mrow', ...props,
        onClick: () => { if (props['aria-disabled'] === true) return; setMenuKey(null); run(); } }, glyph, React.createElement('span', null, label));
      // The chat toggle (assistantReplyCards): the chat is hidden behind the reply cards until you show it. A row of the
      // header's "…" menu with our line icon of a speech bubble (dsh's primitives have no chat bubble; IconNewChat means a
      // new chat), struck through while the chat shows.
      const chatLabel = t(chatIsShown ? 'replies.hideChat' : 'replies.showChat');
      const chatToggle = !replyOn || chatShown === undefined ? null : React.createElement('button', { key: 'chat', type: 'button', role: 'menuitem', className: 'cp-st-mrow', 'data-composer-plus-chat-toggle': chatIsShown ? 'hide' : 'show',
        'aria-label': chatLabel, title: chatLabel, onClick: () => { setMenuKey(null); chatShown.set(!chatIsShown); } },
        lineIcon(`M3.5 3h9a1.5 1.5 0 0 1 1.5 1.5v5a1.5 1.5 0 0 1-1.5 1.5H7l-3 2.5V11h-.5A1.5 1.5 0 0 1 2 9.5v-5A1.5 1.5 0 0 1 3.5 3zM5 6h6M5 8h4${chatIsShown ? 'M2 2l12 12' : ''}`), React.createElement('span', null, chatLabel));
      const headRows = [
        mrow('projects', { id: `${headId}-projects`, 'data-open': String(projectsOpen) }, React.createElement(TodoIcon, { name: 'IconFolderOpenOutlineRegular', glyph: '▤' }), t('status.projects'), toggleProjects),
        // The canvas view: the chat area and the panel go, only the canvas shows. Not while dsh's own question, approval or
        // plan review waits in the chat, and not while dsh's İşlem akışı view shows (it would cover that view).
        asked !== '' || other ? null : mrow('canvas', { id: `${headId}-canvas`, 'data-composer-plus-canvas-open': '' }, lineIcon('M3.5 2.5h9a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1zM8 2.5v11M2.5 8h11'),
          t('canvas.open'), () => { setCanvas(true); setTimeout(() => globalThis.document?.getElementById?.(`${headId}-view`)?.focus?.({ preventScroll: true }), 0); }),
        chatToggle,
        // New Damon chat: the dialog asks first (RenewDialog); the store refuses a second request while one runs.
        renew === undefined ? null : mrow('renew', { id: `${headId}-renew`, 'aria-haspopup': 'dialog', 'data-composer-plus-renew': '' }, React.createElement(TodoIcon, { name: 'IconNewChatOutlineRegular', glyph: '+' }),
          t('renew.button'), () => renew.ask(sessionId)),
        // Virtual memory: its state only (it indexes by itself), a faint row.
        !corvidState.on ? null : mrow('vm', { 'aria-disabled': true, 'data-composer-plus-vm': corvidState.ingesting ? 'indexing' : corvidState.available ? 'ready' : 'unavailable' },
          React.createElement('span', { 'aria-hidden': true }, '◌'), corvidState.ingesting ? t('vm.indexing') : corvidState.available ? t('vm.ready', { pages: corvidState.pages }) : t('vm.unavailable'), () => {}),
      ].filter((r) => r !== null);
      const menuLabel = t('cards.more', { item: t('status.title') });
      // ponytail: dsh 0.2.0 and later have Menu (arrows, Home/End, Esc and an outside press close it, the focus goes back);
      // without it (an older dsh, a test double) the rows are in a disclosure.
      const headMenu = primitives.Menu === undefined
        ? React.createElement('details', { key: 'menu', className: 'cp-cs-more cp-st-more' }, React.createElement('summary', { id: `${headId}-menu`, 'aria-label': menuLabel, title: menuLabel }, '…'),
          React.createElement('div', { role: 'menu' }, headRows))
        : React.createElement(primitives.Menu, { key: 'menu', open: menuOpen, onClose: () => setMenuKey(null), align: 'end', portal: true, dense: true,
          anchor: React.createElement('button', { id: `${headId}-menu`, type: 'button', className: 'cp-td-btn', 'aria-haspopup': 'menu', 'aria-expanded': menuOpen, 'aria-label': menuLabel, title: menuLabel,
            'data-composer-plus-status-menu': '', onClick: () => setMenuKey(menuOpen ? null : 'head') }, React.createElement(TodoIcon, { name: 'IconEllipsisOutlineRegular', glyph: '…' })) }, ...headRows);
      escRef.current = closeCanvas;
      const projectLabel = projectId ? (selectedProject ? projectTitle(selectedProject) : projectId) : t('board.allProjects');
      const projectTerms = statusFold(projectQuery.trim()).split(/\s+/).filter(Boolean);
      const shownProjectOptions = projectOptions.filter((p) => projectTerms.every((term) => statusFold(p.title).includes(term) || statusFold(p.id).includes(term)));
      const focusProjectButton = () => setTimeout(() => globalThis.document?.getElementById?.(`${headId}-project-filter`)?.focus?.(), 0);
      const closeProjectMenu = () => { setProjectMenu(false); focusProjectButton(); };
      const pickProject = (id) => {
        setProjectId(id); setQi(0); setOpen(true); setProjectMenu(false); setProjectQuery('');
        focusProjectButton();
      };
      const projectRow = (id, label, icon) => React.createElement('button', { key: id === '' ? 'all' : id, type: 'button', role: 'menuitemradio', 'aria-checked': projectId === id,
        className: 'cp-st-pfrow', 'data-cp-status-project': id, title: id === '' ? undefined : label, onClick: () => pickProject(id) },
        icon, React.createElement('span', { className: 'cp-st-pfrowname' }, label),
        React.createElement('span', { className: 'cp-st-pfcheck', 'aria-hidden': true }, projectId === id ? '✓' : ''));
      const projectFilter = !projectId && projectOptions.length === 0 ? null : React.createElement('div', { key: 'project-filter', ref: projectMenuRef, className: 'cp-st-pf',
            style: { width: canvas ? 'auto' : '100%', maxWidth: canvas ? '220px' : '100%', margin: canvas ? 0 : '2px 0' },
            onBlur: (ev) => { if (ev.relatedTarget != null && projectMenuRef.current?.contains?.(ev.relatedTarget) === false) setProjectMenu(false); } },
            React.createElement('button', { id: `${headId}-project-filter`, type: 'button', className: 'cp-st-pfbtn', 'data-cp-status-project-filter': projectId,
              'aria-haspopup': 'menu', 'aria-expanded': projectMenu, 'aria-controls': projectMenu ? `${headId}-project-menu` : undefined,
              'aria-label': `${t('status.projects')}: ${projectLabel}`, title: `${t('status.projects')}: ${projectLabel}`,
              onClick: (ev) => { const next = !projectMenu; if (next) { placeProjectMenu(ev?.currentTarget); setProjectQuery(''); } setProjectMenu(next); } },
              React.createElement(TodoIcon, { name: 'IconFolderOpenOutlineRegular', glyph: '▤' }),
              React.createElement('span', { className: 'cp-st-pfname' }, projectLabel),
              primitives.IconChevronDownOutlineRegular === undefined ? React.createElement('span', { className: 'cp-st-pfchev', 'aria-hidden': true }, '▾') : React.createElement(primitives.IconChevronDownOutlineRegular, { size: 12, 'aria-hidden': true })),
            projectMenu ? React.createElement('div', { id: `${headId}-project-menu`, className: 'cp-st-pfmenu', 'data-cp-status-project-menu': '', role: 'menu', 'aria-label': t('status.projects'),
              style: projectMenuPos === null ? undefined : { position: 'fixed', left: projectMenuPos.left, top: projectMenuPos.top, width: projectMenuPos.width, maxHeight: projectMenuPos.maxHeight, zIndex: 60 },
              onKeyDown: (ev) => {
                if (ev.key !== 'Escape') return;
                ev.preventDefault(); ev.stopPropagation();
                if (projectQuery !== '') { setProjectQuery(''); projectSearchRef.current?.focus?.(); return; }
                closeProjectMenu();
              } },
              React.createElement('input', { ref: projectSearchRef, type: 'search', className: 'cp-st-pfsearch', 'data-cp-status-project-search': '', value: projectQuery,
                placeholder: t('projectPicker.search'), 'aria-label': t('projectPicker.search'), autoComplete: 'off', spellCheck: false,
                onChange: (ev) => setProjectQuery(ev.target.value),
                onKeyDown: (ev) => { if (ev.key === 'Enter' && ev.nativeEvent?.isComposing !== true) { ev.preventDefault(); const first = projectTerms.length === 0 ? undefined : shownProjectOptions[0]; if (first !== undefined) pickProject(first.id); } } }),
              React.createElement('div', { className: 'cp-st-pfrows', 'data-cp-status-project-list': '' },
                projectRow('', t('board.allProjects'), lineIcon('M3 3h4v4H3zM9 3h4v4H9zM3 9h4v4H3zM9 9h4v4H9z')),
                ...shownProjectOptions.map((p) => projectRow(p.id, projectTitle(p), React.createElement(TodoIcon, { name: 'IconFolderOpenOutlineRegular', glyph: '▤' }))),
                projectTerms.length > 0 && shownProjectOptions.length === 0 ? React.createElement('div', { role: 'status', className: 'cp-st-pfempty', 'data-cp-status-project-empty': '' }, t('projectPicker.empty')) : null)
            ) : null
          );
      const globalApproval = !projectId || !rawOffer ? null : React.createElement('button', { key: 'global-approval', type: 'button', className: 'cp-cs-act',
        'data-global-approval': '', onClick: () => { setProjectId(''); setQi(0); setOpen(true); } }, t('cards.onay'), ' · ', t('board.allProjects'));
      if (canvas) {
        // The canvas (the "Sonsuz tuval" mockup): the panel's groups as islands around the Damon hub, with the same card
        // elements and handlers as the list (one data path). A click on a card opens it in the side panel; Esc closes the
        // side panel first. The cards that wait for you show their place in the queue ("2/4").
        const ul = (li) => React.createElement('ul', { style: { margin: 0, padding: 0 } }, li);
        const qn = (key) => { const i = queue.findIndex((e) => e.key === key); return i < 0 ? '' : ` · ${i + 1}/${queue.length}`; };
        const cardOf = (c) => ({ key: `${c.group}|${c.key}`, label: `${t(`cards.${c.group}`)}${qn(`senden|${c.key}`)}: ${c.title}`, el: ul(card(c)), side: () => ul(card(c, '-side')), mine: c.group === 'senden', run: c.task?.state === 'running' });
        const replies = replyOn ? replyOrder(replyCards.cards.filter(matches), replyCards.mark) : [];
        const unreadReplies = replies.filter((rc) => replyUnread(replyCards.mark, rc));
        const replyEl = (rc) => React.createElement(ReplyCard, { card: rc, sessionId, cwd, unread: replyUnread(replyCards.mark, rc), stacked: true, offerNow, choiceNow: choice, picks, t, lang, failure, focusable: false, onRead: (id) => replyCards.read([id]) });
        // A reply card opened in the side panel counts as read (only that card: each part of a split reply on its own).
        const onSelCard = (key) => { setSel(key); const id = sideReadId(replies, key); if (id !== undefined) replyCards.read([id]); };
        const islands = [
          ...(replyOn ? [{ key: 'updates', title: t('replies.title'), count: unreadReplies.length, tone: 'business', quiet: t('replies.none'),
            // The card in the side panel stays on the island after it is read (it can move below the first five).
            cards: replies.filter((rc, i) => i < Math.max(5, unreadReplies.length) || sel === `reply|${rc.key}`).map((rc) => ({ key: `reply|${rc.key}`, label: `${t('replies.title')} · ${clockText(rc.time, lang)}`, el: replyEl(rc), mine: replyUnread(replyCards.mark, rc) })) }] : []),
          { key: 'onay', title: t('cards.onay'), count: approval === null ? 0 : 1, tone: 'business',
            cards: approval === null ? [] : [{ key: 'onay', label: `${t('cards.onay')}${qn('onay')}`, el: onayCard, side: () => onayCardOf('-side'), mine: true }] },
          { key: 'senden', title: t('cards.senden'), count: cards.groups.senden.length, tone: 'warn', cards: cards.groups.senden.map(cardOf) },
          { key: 'sorun', title: t('cards.sorun'), count: cards.groups.sorun.length, tone: 'error', cards: cards.groups.sorun.map(cardOf) },
          { key: 'suruyor', title: t('cards.suruyor'), count: runs.length, tone: 'business', body: [runChips()], quiet: t('cards.filterEmpty'), empty: runShown.length === 0, cards: runShown.map(cardOf) },
          { key: 'bitti', title: t('cards.bitti'), count: cards.groups.bitti.length, tone: 'success', cards: cards.groups.bitti.map(cardOf), after: [outageNote] },
          { key: 'kararlar', title: t('decide.title'), count: openDecisions, tone: 'warn', mine: openDecisions > 0, body: [notlar], cards: [] },
          ...(state.shown || projects !== null ? [{ key: 'ozet', title: t('status.summary'), tone: 'tertiary', body: [summaryCard, projects], cards: [] }] : []),
        ];
        const back = React.createElement('button', { key: 'back', id: `${headId}-back`, type: 'button', className: 'cp-cv-back', 'data-composer-plus-canvas-close': '', onClick: closeCanvas }, t('canvas.close'));
        // Esc: the side panel first; the focus goes back to its card.
        const closeSide = () => { const key = sel; setSel(null); setTimeout(() => focusCanvasCard(host.querySelector?.(`[data-cv-key="${key}"]`)), 0); };
        escRef.current = islands.some((i) => i.cards.some((c) => c.key === sel)) ? closeSide : closeCanvas;
        return React.createElement('section', { [TODOS_ATTR]: '', 'data-canvas': '', 'data-place': 'side', 'aria-labelledby': `${headId}-canvas-h`, 'aria-description': t('queue.keys'), onKeyDown: onPanelKey },
          React.createElement('style', null, TODOS_CSS), replyOn ? React.createElement('style', null, REPLY_CSS) : null, activeLine,
          React.createElement('h2', { id: `${headId}-canvas-h`, className: 'cp-st-sr' }, t('canvas.title')),
          React.createElement(StatusCanvas, { islands, hub: { running: runs.length, waiting: queue.length + decisionCount }, t, viewId: `${headId}-view`, sel, onSel: onSelCard, onCloseSide: closeSide,
            onSize: () => tick((n) => n + 1), // the cut Sorun titles are measured again
            bar: [back, projectFilter, globalApproval, summarizeBtn, projectsBtn, refreshBtn, renewBtn, spokenSpan], notice: [readError, ignoredNote, actError] }),
          decideDialog, decidePeek, summaryDialog, suggestDialog, renewDialog);
      }
      // The list time's hint (Furkan, 2026-11-25: the long native tooltip opened under "Liste" and covered the next rows):
      // a short text in dsh's tooltip above the time (hinted). A screen reader gets it as the title button's description.
      // ponytail: the tooltips open on hover only (the times are not focusable, as with the old title); keyboard users hear
      // the description. Upgrade: a focusable time, if a sighted keyboard user needs the hint.
      const timeHint = t('status.updatedHint');
      // The word and the clock as two parts that do not break inside (CSS: the word goes out of sight first); a text without
      // the clock (a language pack without {time}) stays one plain text. Drawn only while the time shows.
      const listTime = (at) => {
        const clock = clockText(at, lang); const listText = t('status.updated', { time: clock }); const clockAt = clock === '' ? -1 : listText.indexOf(clock);
        if (clockAt < 0) return hinted({ className: 'cp-st-time' }, listText, timeHint);
        const word = listText.slice(0, clockAt).trimEnd();
        return hinted({ className: 'cp-st-time', 'data-split': '' }, React.createElement('span', { className: 'cp-st-tx' }, React.createElement('span', null, word),
          listText.slice(word.length, clockAt), React.createElement('span', null, listText.slice(clockAt))), timeHint);
      };
      // aria-disabled (not disabled) while it refreshes: the focus stays on the button; the store refuses a second Refresh.
      return React.createElement('section', { [TODOS_ATTR]: '', 'data-open': String(open), 'data-place': 'side', 'aria-labelledby': headId, 'aria-description': t('queue.keys'), onKeyDown: onPanelKey,
        ...(besidePanel === null ? {} : { 'data-beside-dsh-panel': '', style: { '--cp-dsh-top': `${besidePanel.top}px`, '--cp-dsh-right': `${besidePanel.right}px`, '--cp-dsh-width': `${besidePanel.width}px` } }) },
        React.createElement('style', null, TODOS_CSS),
        activeLine,
        React.createElement('div', { className: 'cp-cs-fixed' },
          React.createElement('div', { className: 'cp-st-top' },
            React.createElement('h2', null, React.createElement('button', { id: headId, type: 'button', className: 'cp-td-head', 'aria-expanded': open, title: dateText, ...(state.at === null ? {} : { 'aria-description': timeHint }), onClick: () => setOpen((v) => !v) },
              React.createElement('span', { className: 'cp-td-name' }, t('status.title')),
              state.refreshing ? React.createElement('span', { className: 'cp-st-time', 'data-refreshing': 'true' }, t('status.refreshing'))
                : state.at === null ? null : listTime(state.at),
              React.createElement(TodoIcon, open ? { name: 'IconChevronDownOutlineRegular', glyph: '▾' } : { name: 'IconChevronUpOutlineRegular', glyph: '▴' }))),
            summarizeText, refreshBtn, headMenu,
            spokenSpan),
          readError,
          ignoredNote,
          projectFilter, globalApproval,
          open ? summaryCard : null,
          // The Onay card and the tabs stay in sight while the tab's content scrolls, also in a folded panel.
          onayCard, tabList),
        open ? scroll : null, decideDialog, decidePeek, summaryDialog, suggestDialog, renewDialog);
    }
    function focusCanvasCard(card) {
      card?.focus?.({ preventScroll: true });
      card?.scrollIntoView?.({ block: 'nearest', inline: 'nearest', container: 'nearest' });
    }
    /** The canvas of the Damon status panel (tuval; the "Sonsuz tuval" mockup of 2026-11-19): `islands` [{ key, title,
     * count, tone, body?, cards: [{ key, label, el, side?, mine?, run? }], quiet?, mine? }] are the panel's groups with its
     * own card elements (StatusPanel draws them, with their handlers). The Damon hub (`hub`: { running, waiting }) is in the
     * middle, the islands get their places and sizes around it from the window (canvasFit, canvasLayout) and a line to it; a still blue dashed line goes to each
     * task that runs. Drag (one pointer) or Shift+wheel moves the canvas; the wheel, a trackpad pinch, a two-finger pinch, +
     * and − zoom at the pointer (25%–160%); the zoom level decides what an island shows (canvasMode). A click on a card opens
     * it in the side panel (`sel`, `onSel`, `onCloseSide`); "Yalnız bana bekleyenler" shows only what waits for you;
     * "Damon'a dön" and 0 go back to the hub at 100%, where all islands are in view, also after the window changes its size;
     * the minimap moves the view. This browser keeps a view that the user chose (readCanvas) until the user goes back.
     * `onSize`: the islands have another width or show other parts of their cards. */
    function StatusCanvas({ islands, hub, t, viewId, bar, notice, sel = null, onSel, onCloseSide, onSize }) {
      const viewRef = React.useRef(null); const linesRef = React.useRef(null); const islRefs = React.useRef(new Map());
      const saved = React.useRef(null); if (saved.current === null) saved.current = readCanvas();
      const [view, setViewState] = React.useState(() => saved.current.view ?? canvasHome(0, 0));
      // The islands' whole content at close zoom, the heights that they get, their heights now, and the size of the viewport.
      const [box, setBox] = React.useState({ natural: {}, heights: {}, live: {}, w: 0, h: 0 });
      const [only, setOnly] = React.useState(false);
      const [dragging, setDragging] = React.useState(false);
      // `mine`: the user moved or zoomed the view. Without it the hub stays in the middle at 100% and nothing is saved.
      const viewNow = React.useRef(view); const saveTimer = React.useRef(0); const mine = React.useRef(saved.current.view !== null);
      const ptrs = React.useRef(new Map()); const gesture = React.useRef(null); const moved = React.useRef(false); const unhook = React.useRef(null); const pressed = React.useRef(false);
      const show = (v) => { viewNow.current = v; setViewState(v); };
      // The view is saved 250 ms after it stops changing (a wheel gives many events), and when the canvas closes.
      const save = () => writeCanvas(mine.current ? viewNow.current : null);
      const setView = (v, own = true) => { mine.current = own; show(v); clearTimeout(saveTimer.current); saveTimer.current = setTimeout(save, 250); };
      React.useEffect(() => () => { clearTimeout(saveTimer.current); unhook.current?.(); save(); }, []);
      const mode = canvasMode(view.k);
      // The layout uses each island's height at close zoom (its tallest), so the islands keep their places at every zoom
      // and never overlap (the mockup measures the same way); the top island grows up from the hub, so it takes its height now.
      const cols = canvasCols(box.w);
      const places = canvasLayout({ ...box.heights, ...(box.live.updates === undefined ? {} : { updates: box.live.updates }) }, box.w, box.h);
      const size = () => { const el = viewRef.current; return { w: el?.clientWidth ?? box.w, h: el?.clientHeight ?? box.h }; };
      const home = () => { const { w, h } = size(); setView(canvasHome(w, h), false); };
      // After each draw: take the size of the viewport, measure the islands, and draw the lines.
      const measured = React.useRef(''); const drawn = React.useRef({ svg: null, out: '' }); const snaps = React.useRef(new Map());
      React.useLayoutEffect(() => {
        const { w, h } = size(); if (viewRef.current && w === 0) return; // not shown now
        // A new size: the islands get their new widths first, because their heights depend on them. The point in the middle
        // of the view stays there: the hub, or the place that the user chose.
        if (w !== box.w || h !== box.h) {
          setBox({ ...box, w, h }); const v = viewNow.current;
          if (!mine.current) show(canvasHome(w, h)); else if (box.w > 0) show({ ...v, x: v.x + (w - box.w) / 2, y: v.y + (h - box.h) / 2 });
          return;
        }
        // A drag that only moves the world changes no height, size or line: no two layouts per pointer move. A zoom level
        // or a card that changes during the drag (a pinch, the wheel, new data) is measured; the drag's end draws again.
        const key = `${mode}|${islands.map((i) => `${i.key}:${i.cards.map((c) => c.key).join(',')}`).join('|')}`;
        if (dragging && key === measured.current) return;
        measured.current = key;
        const each = (fn) => { const out = {}; for (const i of islands) { const el = islRefs.current.get(i.key); if (el?.offsetHeight > 0) out[i.key] = fn(el, i); } return out; };
        // ponytail: the close heights come from the world drawn at close zoom for a moment (no paint between); React's own
        // value of the attribute is put back at once.
        const world = viewRef.current?.querySelector?.('.cp-cv-world'); const was = world?.getAttribute?.('data-zoom');
        world?.setAttribute?.('data-zoom', 'close');
        const rows = each(canvasOpenRows);
        // + 1: the browser rounds these heights.
        const natural = each((el, i) => el.scrollHeight + el.offsetHeight - el.clientHeight - rows[i.key] + 1);
        // An island that cannot show its whole content ends between two lines. The place of that end is read again only
        // when the content, the active card (its button row shows) or the room changes (a wheel zoom draws many times), and
        // is not kept while a button row is open.
        const heights = canvasFit(natural, h, (k, cap) => {
          const el = islRefs.current.get(k); const kept = snaps.current.get(k);
          const id = `${w}|${cap}|${natural[k]}|${el.querySelector('[data-active]')?.dataset.key}|${el.textContent}`;
          if (kept?.id === id) return kept.y;
          const y = canvasSnap(el, cap); if (rows[k] === 0) snaps.current.set(k, { id, y }); return y;
        });
        if (was != null) world.setAttribute('data-zoom', was);
        const live = was === 'close' ? heights : each((el) => el.offsetHeight);
        const same = (a, b) => Object.keys(a).length === Object.keys(b).length && Object.keys(a).every((k) => Math.abs(a[k] - (b[k] ?? -9)) <= 1);
        if (!same(live, box.live) || !same(heights, box.heights) || !same(natural, box.natural)) setBox({ natural, heights, live, w, h });
        const svg = linesRef.current; if (svg == null) return;
        const path = (to, c) => `<path class="${c}" d="${canvasLine(to)}"/><circle class="${c}" cx="${Math.round(to[0])}" cy="${Math.round(to[1])}" r="6"/>`;
        let out = '';
        for (const i of islands) {
          const o = places[i.key]; if (o === undefined) continue;
          const now = { ...o, h: live[i.key] ?? o.h };
          out += path(canvasEdge(now), 'base');
          for (const c of i.cards) {
            if (!c.run) continue;
            const card = islRefs.current.get(i.key)?.querySelector?.(`[data-cv-key="${c.key}"]`);
            out += path(canvasEdge(now, card?.offsetParent ? now.y + card.offsetTop + card.offsetHeight / 2 - islRefs.current.get(i.key).scrollTop : undefined), 'run');
          }
        }
        // The last drawn text, not svg.innerHTML: the browser writes `<path …></path>` for the `<path …/>` above, so that
        // test never matched; each draw (every status read) made the lines again (new SVG nodes and a style pass).
        if (drawn.current.svg !== svg || drawn.current.out !== out) { svg.innerHTML = out; drawn.current = { svg, out }; }
      });
      // A reply card's image (dsh's <img loading="lazy">) loads or fails after the measure above: draw again, so that the
      // islands and the lines take its height (review 3 of the card images). The same for a Details section that opens or
      // closes. `load`, `error` and `toggle` do not bubble: capture.
      React.useEffect(() => {
        const el = viewRef.current;
        if (typeof el?.addEventListener !== 'function') return undefined;
        const again = (ev) => { if (['IMG', 'DETAILS'].includes(ev.target?.tagName)) setBox((b) => ({ ...b })); };
        for (const type of ['load', 'error', 'toggle']) el.addEventListener(type, again, true);
        return () => { for (const type of ['load', 'error', 'toggle']) el.removeEventListener(type, again, true); };
      }, []);
      React.useLayoutEffect(() => { if (box.w > 0) onSize?.(); }, [box.w, mode]);
      // The window or dsh's sidebar changes the size of the canvas: draw again.
      React.useEffect(() => {
        const el = viewRef.current; if (el == null || typeof globalThis.ResizeObserver !== 'function') return undefined;
        const ro = new ResizeObserver(() => setBox((b) => (el.clientWidth === b.w && el.clientHeight === b.h ? b : { ...b })));
        ro.observe(el); return () => ro.disconnect();
      }, []);
      const scrollableIsland = (target) => {
        const island = target?.closest?.('.cp-cv-isl');
        return island && island.scrollHeight > island.clientHeight;
      };
      // Wheel: zoom at the pointer (a trackpad pinch comes as Ctrl+wheel); Shift or a sideways wheel moves the canvas. Not
      // passive: the page and the browser's own zoom must not move. The side panel scrolls as a page.
      React.useEffect(() => {
        const el = viewRef.current;
        if (typeof el?.addEventListener !== 'function') return undefined;
        const onWheel = (ev) => {
          if (ev.target?.closest?.('.cp-cv-side')) return;
          if (!ev.ctrlKey && !ev.shiftKey && Math.abs(ev.deltaY) >= Math.abs(ev.deltaX) && scrollableIsland(ev.target)) return;
          ev.preventDefault();
          const v = viewNow.current; const unit = ev.deltaMode === 1 ? 16 : ev.deltaMode === 2 ? el.clientHeight : 1;
          if (ev.shiftKey || Math.abs(ev.deltaX) > Math.abs(ev.deltaY)) { setView({ ...v, x: v.x - (ev.deltaX || ev.deltaY) * unit }); return; }
          const r = el.getBoundingClientRect();
          setView(canvasZoom(v, v.k * Math.exp(-ev.deltaY * unit * (ev.ctrlKey ? 0.01 : 0.0015)), ev.clientX - r.left, ev.clientY - r.top));
        };
        el.addEventListener('wheel', onWheel, { passive: false });
        return () => el.removeEventListener('wheel', onWheel);
      }, []);
      const zoomBy = (f) => { const { w, h } = size(); const v = viewNow.current; setView(canvasZoom(v, v.k * f, w / 2, h / 2)); };
      const zoomTo = (key) => {
        const o = places[key]; if (o === undefined) return;
        const { w, h } = size();
        setView(canvasCenter(o.x + o.w / 2, o.y + o.h / 2, Math.max(0.6, Math.min(1.1, (w - 40) / o.w, (h - 40) / o.h)), w, h));
      };
      // One pointer moves the canvas, two pinch it (a touch screen). The window's events: a drag goes on when the pointer
      // leaves the canvas (no pointer capture: it would send the click of a card to the canvas).
      const onPointerMove = (ev) => {
        if (!ptrs.current.has(ev.pointerId)) return;
        if (ev.buttons === 0 && ev.pointerType === 'mouse') { onPointerUp(ev); return; } // no pointerup came (a window switch)
        ptrs.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
        const g = gesture.current; if (g === null) return;
        if (g.kind === 'pinch' && ptrs.current.size === 2) {
          const [p, q] = [...ptrs.current.values()]; const r = viewRef.current.getBoundingClientRect();
          setView(canvasZoom(viewNow.current, (g.k * Math.hypot(p.x - q.x, p.y - q.y)) / g.d, (p.x + q.x) / 2 - r.left, (p.y + q.y) / 2 - r.top)); moved.current = true; return;
        }
        if (g.kind !== 'pan' || g.id !== ev.pointerId) return;
        const dx = ev.clientX - g.x; const dy = ev.clientY - g.y;
        if (!moved.current) { if (Math.hypot(dx, dy) < 4) return; moved.current = true; setDragging(true); }
        setView({ ...viewNow.current, x: g.from.x + dx, y: g.from.y + dy });
      };
      const onPointerUp = (ev) => {
        if (!ptrs.current.delete(ev.pointerId)) return;
        if (ptrs.current.size < 2 && gesture.current?.kind === 'pinch') gesture.current = null;
        if (ptrs.current.size === 0) { gesture.current = null; setDragging(false); unhook.current?.(); }
      };
      const onPointerDown = (ev) => {
        moved.current = false; pressed.current = true; setTimeout(() => { pressed.current = false; }, 0);
        // A menu of a card is portaled out of the canvas, but React gives its events to the canvas too.
        if (viewRef.current?.contains?.(ev.target) !== true || (ev.pointerType === 'mouse' && ev.button !== 0)) return;
        if (scrollableIsland(ev.target) || ev.target.closest?.('.cp-cv-side, .cp-cv-tools, button, a, summary, input, textarea, select, [role="menu"], [role="menuitem"]')) return;
        ptrs.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
        if (ptrs.current.size === 1) gesture.current = { kind: 'pan', id: ev.pointerId, x: ev.clientX, y: ev.clientY, from: viewNow.current };
        else if (ptrs.current.size === 2) { const [p, q] = [...ptrs.current.values()]; gesture.current = { kind: 'pinch', d: Math.max(1, Math.hypot(p.x - q.x, p.y - q.y)), k: viewNow.current.k }; }
        const win = globalThis.window;
        if (unhook.current !== null || typeof win?.addEventListener !== 'function') return;
        unhook.current = () => { win.removeEventListener('pointermove', onPointerMove); win.removeEventListener('pointerup', onPointerUp); win.removeEventListener('pointercancel', onPointerUp); unhook.current = null; };
        win.addEventListener('pointermove', onPointerMove); win.addEventListener('pointerup', onPointerUp); win.addEventListener('pointercancel', onPointerUp);
      };
      // The click at the end of a drag opens no card. A keyboard click (detail 0) is not touched.
      const onClickCapture = (ev) => { if (moved.current && ev.detail > 0) { ev.stopPropagation(); ev.preventDefault(); } moved.current = false; };
      // Keys on the canvas itself (the cards keep theirs): arrows move it, + and − zoom, 0 goes back to the hub.
      const onViewKey = (ev) => {
        if (ev.target !== viewRef.current || ev.metaKey || ev.ctrlKey || ev.altKey) return;
        const step = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[ev.key];
        if (step !== undefined) setView({ ...viewNow.current, x: viewNow.current.x + step[0], y: viewNow.current.y + step[1] });
        else if (ev.key === '+' || ev.key === '=') zoomBy(1.25);
        else if (ev.key === '-') zoomBy(1 / 1.25);
        else if (ev.key === '0') home();
        else return;
        ev.preventDefault();
      };
      // A card (or a button in it) that gets the focus without a press comes into view, beside the side panel (Tab, J/K,
      // Projects); a click does not move it.
      const onFocus = (ev) => {
        const card = ev.target?.closest?.('[data-cv-key], .cp-cv-ih, .cp-cv-isl'); const el = viewRef.current;
        // Not after a press, and not when the window gets the focus back (no element had it before).
        if (!card || !el || pressed.current || ev.relatedTarget == null || card.closest?.('.cp-cv-side')) return;
        const r = card.getBoundingClientRect(); const c = el.getBoundingClientRect();
        const sw = sel === null ? 0 : el.querySelector?.('.cp-cv-side')?.offsetWidth ?? 0;
        if (r.left >= c.left && r.right <= c.right - sw && r.top >= c.top && r.bottom <= c.bottom) return;
        const v = viewNow.current;
        // Not a view that the user chose (`mine` stays as it is).
        setView({ ...v, x: v.x + (c.left + (c.width - sw) / 2) - (r.left + r.width / 2), y: v.y + (r.height > c.height ? c.top + 12 - r.top : (c.top + c.height / 2) - (r.top + r.height / 2)) }, mine.current);
      };
      // The side panel: the card's element again (its own buttons and handlers), the focus on its heading.
      const selIsland = sel === null ? undefined : islands.find((i) => i.cards.some((c) => c.key === sel));
      const selCard = selIsland?.cards.find((c) => c.key === sel);
      React.useEffect(() => {
        if (selCard !== undefined) { globalThis.document?.getElementById?.(`${viewId}-side-h`)?.focus?.({ preventScroll: true }); return; }
        if (sel === null) return;
        // The card left (an approval was sent, a task ended): the side panel closes, and a focus that was in it goes to the canvas.
        onCloseSide?.(); const doc = globalThis.document; const f = doc?.activeElement;
        if (f == null || f === doc.body || viewRef.current?.contains?.(f)) viewRef.current?.focus?.({ preventScroll: true });
      }, [sel, selCard === undefined]);
      // The side panel closed: a move of the canvas for the focus beside it ends too. A layout effect: the canvas is in its
      // place before the card gets the focus back (onFocus reads the places on the screen). Not in a view smaller than the
      // layout: that card can be out of view there.
      React.useLayoutEffect(() => {
        const { w, h } = size(); if (sel === null && !mine.current && w >= CANVAS_MIN[0] && h >= CANVAS_MIN[1]) show(canvasHome(w, h));
      }, [sel]);
      const open = (key) => (ev) => {
        if (ev.type === 'keydown' && (ev.key !== 'Enter' || ev.target !== ev.currentTarget)) return;
        if (ev.type === 'click' && ev.target?.closest?.('button, a, summary, input, textarea, select, details, [role="menu"], [role="menuitem"]')) return;
        onSel?.(key);
      };
      const btn = (label, glyph, onClick, extra) => React.createElement('button', { type: 'button', className: 'cp-td-btn', 'aria-label': label, title: label, onClick, ...extra }, React.createElement('span', { 'aria-hidden': true }, glyph));
      const TONE = { business: 'var(--dsw-alias-state-business-primary,#3b6cf6)', warn: 'var(--dsw-alias-state-warn-primary,#f59e0b)', error: 'var(--dsw-alias-state-error-primary,#d92d20)', success: 'var(--dsw-alias-state-success-primary,#16a34a)' };
      // The minimap: the islands, a dot in the color of an island that has something, the hub, the view's rectangle.
      const bounds = canvasBounds(places); const M = 60;
      const vb = { x: bounds.x - M, y: bounds.y - M, w: bounds.w + 2 * M, h: bounds.h + 2 * M };
      const mmGo = (ev) => {
        const svg = ev.currentTarget.querySelector?.('svg'); if (!svg) return;
        const r = svg.getBoundingClientRect(); const f = Math.max(vb.w / r.width, vb.h / r.height); const { w, h } = size();
        setView(canvasCenter(vb.x + vb.w / 2 + (ev.clientX - r.left - r.width / 2) * f, vb.y + vb.h / 2 + (ev.clientY - r.top - r.height / 2) * f, viewNow.current.k, w, h));
      };
      const minimap = React.createElement('div', { className: 'cp-cv-mm', role: 'button', tabIndex: 0, 'aria-label': t('canvas.minimap'), 'data-cv-minimap': '', onClick: mmGo,
        onKeyDown: (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); home(); } } },
        React.createElement('svg', { viewBox: `${vb.x} ${vb.y} ${vb.w} ${vb.h}`, 'aria-hidden': true },
          ...islands.filter((i) => places[i.key] !== undefined).map((i) => { const o = places[i.key]; return React.createElement('g', { key: i.key },
            React.createElement('rect', { className: 'isl', x: o.x, y: o.y, width: o.w, height: o.h, rx: 28, strokeWidth: 6 }),
            (i.count ?? 0) > 0 && TONE[i.tone] ? React.createElement('circle', { cx: o.x + o.w - 50, cy: o.y + 50, r: 34, style: { fill: TONE[i.tone] } }) : null); }),
          React.createElement('circle', { className: 'hub', cx: 0, cy: 0, r: HUB_R }),
          React.createElement('rect', { className: 'vp', x: -view.x / view.k, y: -view.y / view.k, width: box.w / view.k, height: box.h / view.k, strokeWidth: vb.w / 120 })));
      const island = (i) => {
        const o = places[i.key]; const high = box.heights[i.key]; const width = i.key === 'updates' || i.key === 'ozet' ? cols.center : cols.side;
        const hasMine = i.mine === true || i.cards.some((c) => c.mine);
        const empty = i.empty ?? (i.cards.length === 0 && !(i.body ?? []).some((b) => b != null));
        return React.createElement('div', { key: i.key, className: 'cp-cv-isl', 'data-cv-island': i.key,
          role: 'region', 'aria-label': i.title, tabIndex: 0,
          onScroll: () => { if (i.cards.some((c) => c.run)) setBox((b) => ({ ...b })); }, ...(hasMine ? { 'data-hasmine': '' } : {}),
          ref: (el) => { if (el === null) islRefs.current.delete(i.key); else islRefs.current.set(i.key, el); },
          style: o === undefined ? { left: 0, top: 0, width, visibility: 'hidden' } : { left: o.x, top: o.y, width, maxHeight: high < box.natural[i.key] ? high : high + o.grow } },
          React.createElement('button', { type: 'button', className: 'cp-cv-ih', 'aria-label': t('canvas.zoomTo', { name: i.title }), onClick: () => zoomTo(i.key) },
            React.createElement('b', null, i.title), i.count === undefined ? null : React.createElement('span', { 'data-cv-count': '' }, String(i.count))),
          empty ? React.createElement('p', { className: 'cp-cv-quiet' }, i.quiet ?? t('canvas.quiet')) : null,
          React.createElement('div', { className: 'cp-cv-body' }, ...(i.body ?? []),
            i.cards.length === 0 ? null : React.createElement('div', { className: 'cp-cv-cards' }, i.cards.map((c) => React.createElement('div', { key: c.key, 'data-cv-key': c.key, tabIndex: 0, role: 'group', 'aria-label': c.label,
              ...(c.mine ? { 'data-mine': '' } : {}), ...(c.run ? { 'data-run': '' } : {}), ...(sel === c.key ? { 'data-sel': '' } : {}), onClick: open(c.key), onKeyDown: open(c.key) }, c.el))),
            ...(i.after ?? [])));
      };
      return React.createElement('div', { className: 'cp-cv' },
        React.createElement('div', { className: 'cp-cv-bar' }, bar[0],
          React.createElement('button', { type: 'button', className: 'cp-cv-back', 'data-cv-only': '', 'aria-pressed': only, onClick: () => setOnly(!only) }, t('canvas.onlyMine')),
          React.createElement('button', { type: 'button', className: 'cp-cv-back', 'data-cv-home': '', onClick: home }, t('canvas.home', { name: ASSISTANT_NAME })),
          React.createElement('span', { className: 'cp-cv-grow' }), React.createElement('span', { className: 'cp-cv-hint' }, t('canvas.hint')), ...bar.slice(1)),
        notice,
        React.createElement('div', { ref: viewRef, id: viewId, className: 'cp-cv-view', tabIndex: 0, role: 'group', 'aria-roledescription': t('canvas.title'), 'aria-label': t('canvas.help', { name: ASSISTANT_NAME }),
          ...(dragging ? { 'data-drag': '' } : {}), onPointerDown, onClickCapture, onKeyDown: onViewKey, onFocus },
          React.createElement('div', { className: 'cp-cv-world', 'data-zoom': mode, ...(only ? { 'data-only': '' } : {}), style: { transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})` } },
            React.createElement('svg', { ref: linesRef, className: 'cp-cv-lines', 'aria-hidden': true }),
            React.createElement('div', { className: 'cp-cv-hub', 'data-cv-hub': '' }, React.createElement('b', null, ASSISTANT_NAME),
              React.createElement('span', null, t('canvas.hubRunning', { count: hub.running })), React.createElement('span', null, t('canvas.hubWaiting', { count: hub.waiting }))),
            islands.map(island)),
          React.createElement('div', { className: 'cp-cv-tools' }, React.createElement('div', { className: 'cp-cv-zm', role: 'group', 'aria-label': t('canvas.zoom') },
            btn(t('canvas.zoomIn'), '+', () => zoomBy(1.25), { 'data-cv-zoom': 'in' }),
            React.createElement('span', { className: 'cp-cv-pct', 'data-cv-pct': '' }, `${Math.round(view.k * 100)}%`),
            btn(t('canvas.zoomOut'), '−', () => zoomBy(1 / 1.25), { 'data-cv-zoom': 'out' })),
            minimap),
          selCard === undefined ? null : React.createElement('aside', { className: 'cp-cv-side', 'data-cv-side': sel, 'aria-labelledby': `${viewId}-side-h` },
            btn(t('canvas.sideClose'), '×', () => onCloseSide?.(), { className: 'cp-td-btn cp-cv-x', 'data-cv-side-close': '' }),
            // The card's label names its group already ("Senden · 3/4: …"): the island's title only when it does not.
            React.createElement('h3', { id: `${viewId}-side-h`, tabIndex: -1 }, selCard.label.startsWith(selIsland.title) ? selCard.label : `${selIsland.title} · ${selCard.label}`),
            selCard.side ? selCard.side() : selCard.el)));
    }
    /** An open project row: its changed chats (a click opens one), its to-do items and its git branch and commits. */
    function ProjectDetail({ sessionId, project, store, todos, openSession, lang, t }) {
      const details = React.useSyncExternalStore(store.subscribe, () => store.detailsOf(sessionId, project.id));
      React.useEffect(() => { if (details === undefined) store.loadProject(sessionId, project.id); }, [details]);
      const h = (text) => React.createElement('h4', null, text);
      return React.createElement('div', { className: 'cp-st-detail' },
        project.chats.length === 0 ? null : [h(t('status.chats')), React.createElement('ul', { key: 'c' }, project.chats.map((c) => React.createElement('li', { key: c.id },
          React.createElement('button', { type: 'button', className: 'cp-st-link', onClick: () => openSession(c.id) }, c.title),
          React.createElement('span', { className: 'cp-st-sub' }, c.running ? React.createElement('span', { 'data-state': 'running' }, t('status.task.running')) : boardWhen(c.updated, lang)))))],
        todos.length === 0 ? null : [h(t('todos.title')), React.createElement('ul', { key: 't' }, todos.map((i) => React.createElement('li', { key: i.id }, i.text,
          React.createElement('span', { className: 'cp-td-owner' }, t(i.owner === 'agent' ? 'todos.ownerAgent' : 'todos.ownerUser')))))],
        h(t('status.git')),
        details === undefined || details.status === 'loading' ? React.createElement('p', { className: 'cp-td-empty', role: 'status' }, t('status.loading'))
          : details.status === 'error' ? React.createElement('p', { className: 'cp-td-err' }, t('todos.failed', { error: details.error }))
          : details.branch === null ? React.createElement('p', { className: 'cp-td-empty' }, t('status.noGit'))
          : [React.createElement('p', { key: 'b', className: 'cp-td-empty' }, t('status.branch', { branch: details.branch })),
            React.createElement('ul', { key: 'l' }, details.commits.map((c) => React.createElement('li', { key: c.hash },
              React.createElement('span', null, React.createElement('code', null, c.hash), ` ${c.subject}`, React.createElement('span', { className: 'cp-st-sub' }, boardWhen(c.at, lang))))))]);
    }

    /** Right-click on a session row opens its "…" menu; dsh rows have no context menu of their own.
     * shortcut: finds the "…" button in the row's DOM; if a dsh update changes that markup, right-click falls back
     * to the default menu. Upgrade when dsh adds a row context-menu slot. */
    function RowContextMenu() {
      const anchor = React.useRef(null);
      React.useEffect(() => {
        const row = anchor.current === null ? null : anchor.current.closest('[data-row-key^="session:"]');
        if (row === null) return undefined;
        const onContextMenu = (event) => {
          // The "…" button is the row's only button outside a plugin slot.
          const menuButton = [...row.querySelectorAll('button')].find((button) => {
            const slot = button.closest('[data-slot]');
            return slot === null || !row.contains(slot);
          });
          if (menuButton === undefined) return;
          event.preventDefault();
          menuButton.click();
        };
        row.addEventListener('contextmenu', onContextMenu);
        return () => {
          row.removeEventListener('contextmenu', onContextMenu);
        };
      }, []);
      return React.createElement('span', { ref: anchor, hidden: true });
    }

    /** Dictionary namespace for this plugin's menu copy; dsh ships `en` and `zh`. */
    const LOCALE_NS = 'dsh-composer-plus';
