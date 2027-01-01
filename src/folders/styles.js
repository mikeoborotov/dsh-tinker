export const PANEL_CSS = `
.wsp-nav{--nav-muted:var(--dsw-alias-label-secondary);--nav-quiet:var(--dsw-alias-label-tertiary);--nav-accent:var(--dsw-alias-state-business-primary);--nav-text:var(--dsw-alias-label-primary);--nav-hover:var(--dsw-alias-interactive-bg-hover);display:flex;position:relative;flex:1;flex-direction:column;min-width:0;min-height:0;box-sizing:border-box;color:var(--nav-text);font-size:14px;line-height:20px}
.wsp-nav[data-wide=true]{flex:none;max-height:100cqh}
.wsp-nav-header{position:relative;flex:none;min-width:0}
.wsp-nav-rail{display:flex;flex-direction:column;align-items:center}
.wsp-nav-rail button{width:36px;height:36px}
.wsp-nav-scroller{min-height:0;overflow:auto;overscroll-behavior-x:none;scrollbar-width:none;flex:0 1 auto;padding-bottom:12px;scroll-padding-block:4px}
.wsp-nav-scroller::-webkit-scrollbar{display:none}
.wsp-nav-tree{container-type:inline-size;padding-inline:4px;box-sizing:border-box}
.wsp-nav-row,.wsp-nav-empty{--step:16px;--indent:min(calc(var(--level)*var(--step)),max(0px,100cqi - 208px));box-sizing:border-box;position:relative;display:flex;align-items:center;gap:4px;width:100%;padding:4px 6px 4px calc(5px + var(--indent));border-radius:8px;min-height:32px;cursor:pointer;user-select:none;line-height:20px}
.wsp-nav-row::before,.wsp-nav-empty::before{content:'';position:absolute;inset:0 auto 0 11.5px;width:var(--indent);background:repeating-linear-gradient(90deg,var(--dsw-alias-border-l2) 0 1px,transparent 1px var(--step));pointer-events:none}
.wsp-nav-row[data-kind=session]{--indent:min(calc(var(--level)*var(--step)),max(0px,100cqi - 192px))}
.wsp-nav-row[data-archived]{color:var(--nav-muted)}
/* Preserve the higher-contrast secondary text on light backgrounds. */
[data-ds-dark-theme] .wsp-nav-row[data-archived]:not([aria-selected=true]) .wsp-nav-title,
.wsp-nav-role{color:var(--dsw-static-neutral-bluish-500,var(--nav-quiet))}
.wsp-nav-row:hover,.wsp-nav-row[data-menu]{background:var(--nav-hover)}
.wsp-nav-row[aria-selected=true]{background:color-mix(in srgb,var(--nav-text) 10%,transparent);color:var(--nav-text)}
.wsp-nav-row:focus-visible,.wsp-nav-link:focus-visible{outline:2px solid var(--dsw-focus-ring-color,var(--nav-accent));outline-offset:-2px}
.wsp-nav-row>.wsp-nav-glyph{color:var(--nav-muted)}
.wsp-nav-row>.wsp-nav-glyph:first-child{margin-inline-end:-2px}
.wsp-nav-row>.wsp-icon,.wsp-nav-row>.wsp-nav-glyph:nth-child(2){font-size:16px;width:16px;height:16px;flex-basis:16px}
.wsp-nav-title,.wsp-nav-copy,.wsp-nav-subtitle{display:block;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wsp-nav-row>.wsp-nav-title,.wsp-nav-copy{flex:1}
.wsp-nav-subtitle,.wsp-nav-snippet{font-size:12px;line-height:17px;color:var(--nav-muted)}
.wsp-nav-snippet{display:-webkit-box;white-space:normal;overflow:hidden;overflow-wrap:anywhere;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.wsp-nav-copy mark{color:inherit;background:color-mix(in srgb,var(--nav-accent) 22%,transparent);border-radius:2px}
.wsp-nav-status{display:inline-flex;align-items:center;justify-content:center;flex:none;width:16px;height:18px}
.wsp-nav-status>span,.wsp-nav-tail>span,.wsp-nav-counts>span{display:inline-flex;align-items:center;justify-content:center}
.wsp-nav-model{width:16px;height:16px;flex-basis:16px}
.wsp-nav-tail,.wsp-nav-tools,.wsp-nav-counts{display:inline-flex;align-items:center;gap:6px;flex:none;color:var(--nav-muted);font-size:12px;font-variant-numeric:tabular-nums}
.wsp-nav-row{--meta-width:26px;--meta-gap:5px}
.wsp-nav-tail{color:var(--nav-quiet);gap:var(--meta-gap)}
.wsp-nav-row[data-kind=session] .wsp-nav-tail{font-size:11px}
.wsp-nav-tail>.wsp-nav-total,.wsp-nav-tail>.wsp-nav-age{min-width:var(--meta-width);justify-content:flex-end}
.wsp-nav-tail>.wsp-nav-age{width:var(--meta-width);white-space:nowrap}
.wsp-nav-total{font-weight:500}
/* Reserve the total column so the role icon stays aligned. */
.wsp-nav-zero{visibility:hidden}
.wsp-nav-tail>.wsp-nav-pending{display:block;max-width:62px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-state-warn-label)}
.wsp-nav-counts{font-weight:600;max-width:47%;flex-wrap:wrap;justify-content:flex-end;row-gap:0;line-height:16px;margin-right:4px}
.wsp-nav-counts:empty{display:none}
.wsp-nav-flagged{color:var(--nav-accent)}
.wsp-nav-tail>.wsp-nav-flagged{width:17px}
.wsp-nav-done{color:var(--dsw-alias-state-success-primary)}
.wsp-nav-waiting{color:var(--dsw-alias-state-warn-label)}
.wsp-nav-error{color:var(--dsw-alias-state-error-primary)}
.wsp-nav-tools{position:absolute;right:5px;top:50%;transform:translateY(-50%);opacity:0;pointer-events:none;gap:0}
/* Line up the last 24px action with the 17px role icon, leaving the host's 16px menu slot in place. */
.wsp-nav-tools .wsp-nav-tool{margin:-4px;margin-right:calc(var(--meta-width) + var(--meta-gap) + 8.5px - 16px - 12px)}
/* Keep 28px between quick actions, reducing only the three inner gaps in tight rows. */
.wsp-nav-tools .wsp-nav-tool:has(+.wsp-nav-tool){margin-right:clamp(4px,(100cqi - var(--indent) - 206px)/3,8px)}
/* Keep the center of the row clear of the archive button at minimum sidebar width. */
@container (width < 288px){
  .wsp-nav-row{--meta-width:21px;--meta-gap:3px}
  .wsp-nav-tail,.wsp-nav-tools{margin-right:-2px}
  .wsp-nav-tools .wsp-nav-tool:has(+.wsp-nav-tool){margin-right:4px}
}
.wsp-nav-row:is(:hover,:focus-visible,:has(:focus-visible),[data-menu]) .wsp-nav-tools{position:static;transform:none;opacity:1;pointer-events:auto}
.wsp-nav-row:has(.wsp-nav-tools):is(:hover,:focus-visible,:has(:focus-visible),[data-menu]) .wsp-nav-tail{display:none}
@media(hover:none){.wsp-nav-tools{position:static;transform:none;opacity:1;pointer-events:auto}.wsp-nav-row[data-kind=session] .wsp-nav-tail>span:not(.wsp-nav-flagged){display:none}}
.wsp-nav-empty{font-size:12px;color:var(--nav-quiet);padding-left:calc(21px + var(--indent));cursor:default}
.wsp-nav-link{display:block;border:none;background:none;cursor:pointer;color:var(--nav-accent);margin:4px auto;padding:4px 8px;font-size:13px}
.wsp-nav-message{padding:10px;text-align:center;color:var(--nav-muted);font-size:13px}
.wsp-nav-top{position:absolute;inset:auto 4px 2px;z-index:2;display:flex;align-items:center;justify-content:center;gap:6px;padding:0 8px;height:32px;font-size:13px;font-weight:500;border:1px dashed var(--nav-accent);border-radius:8px;background:var(--dsw-alias-bg-layer-2);color:var(--nav-accent)}
.wsp-nav [data-drop=inside]{box-shadow:inset 0 0 0 1px var(--nav-accent);background:color-mix(in srgb,var(--nav-accent) 15%,var(--dsw-alias-bg-layer-2))}
.wsp-nav-row:is([data-drop=before],[data-drop=after])::after{content:'';position:absolute;inset:auto 4px;height:2px;border-radius:2px;background:var(--nav-accent);pointer-events:none}
.wsp-nav-row[data-drop=before]::after{top:0}.wsp-nav-row[data-drop=after]::after{bottom:0}
`;
