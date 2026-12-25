    /** Smooth interface motion (uiMotion, on by default): short one-shot transitions for the composer, chat opening,
     * hover buttons and Composer Plus popovers. Only opacity, colors, small transforms and the status card's own
     * button-row height animate; no layout is changed for the rest. Every rule sits under prefers-reduced-motion:
     * no-preference, so a system that asks for reduced motion gets no animation at all, and switching the feature off
     * removes the style. dsh's hashed class names are matched with [class*="_rowActions"]; if a dsh update renames that
     * class, only the sidebar row action fade is lost (ponytail: no other dsh internals are touched). */
    const MOTION_CSS = `@media (prefers-reduced-motion:no-preference){
@keyframes cp-motion-fade{from{opacity:0}}
@keyframes cp-motion-hover{from{opacity:0;transform:translateX(4px)}}
@keyframes cp-motion-reply-in{from{opacity:0;transform:translateY(4px)}}
[data-composer-plus-reply-feed] article.cp-rc[data-reply-enter]{animation:cp-motion-reply-in .2s ease-out}
[data-composer-card]{animation:cp-motion-fade .18s ease-out;transition:box-shadow .18s ease,background-color .18s ease,border-color .18s ease}
[data-composer-card]:focus-within{box-shadow:var(--dsw-elevation-soft,0 2px 8px rgba(0,0,0,.12)),0 0 0 2px color-mix(in srgb,var(--dsw-alias-state-business-primary,#3b6cf6) 16%,transparent)}
[data-composer-card] button,[data-composer-seat] button{transition:background-color .15s ease,color .15s ease,opacity .15s ease,scale .12s ease}
[data-composer-card] button:active:not(:disabled),[data-composer-seat] button:active:not(:disabled){scale:.94}
[data-chat-flow]{animation:cp-motion-fade .2s ease-out}
[data-row-key]{transition:background-color .14s ease}
[data-composer-plus-todos] .cp-cs-btns{overflow:clip;overflow-clip-margin:4px;interpolate-size:allow-keywords;transition:height .15s cubic-bezier(.2,.8,.2,1),margin .15s cubic-bezier(.2,.8,.2,1),opacity .15s ease}
[data-composer-plus-todos] :is(.cp-cs-card,.cp-cs-act,.cp-td-btn,.cp-st-row,.cp-cs-title,.cp-cs-chip,.cp-cs-fold,.cp-st-pfmenu button,.cp-st-more button){transition:background-color .14s ease,color .14s ease,border-color .14s ease,opacity .14s ease}
.cp-note-add{transition:opacity .14s ease,transform .14s ease;transform:translateX(4px)}
.cp-note-row:hover .cp-note-add,.cp-note-add:focus-visible{transform:none}
:is(.cpb-icon,.cpb-proj,.cpb-filter,.cpb-nav,.cpb-profile,.cpb-pfilter,.cpb-clear,.cpb-x,.cpb-older,.cpb-drop button){transition:background-color .14s ease,color .14s ease,border-color .14s ease,opacity .14s ease}
:is(.cpb-drop,.cpb-toast,.cpb-progress,.cp-st-pfmenu,.cp-st-more[open]>[role="menu"],.cp-cv-side,.cp-dc-sg,.cp-sm-card,.cp-rb-pop,.cp-find,.cp-mem-dialog,.cp-mem-preview,.cp-advice,.cp-hsw-row,.cp-branch-menu,.cp-rf-in,.cp-rf-pill,.cp-note-saved,.cp-note-form,.cp-sec,.cp-op,.cp-quote){animation:cp-motion-fade .16s ease-out}
}
@media (prefers-reduced-motion:no-preference) and (hover:hover){
[data-row-key] [class*="_rowActions"]{animation:cp-motion-hover .14s cubic-bezier(.2,.8,.2,1)}
}`;
    const installMotion = (doc) => installStyle(doc, 'data-composer-plus-motion', MOTION_CSS);
