export const BACKUP_CSS = `
.wsp-backup{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;container-type:inline-size}
.wsp-backup-symbol{width:16px;height:16px;flex:none;vertical-align:middle}
.wsp-backup-card{display:grid;grid-template-columns:20px minmax(0,1fr) 135px;align-items:center;gap:12px;padding:14px}
.wsp-backup-card>.wsp-backup-symbol{width:18px;height:18px}
.wsp-backup-card h3{margin:0;font-size:12px;font-weight:600;line-height:17px}
.wsp-backup-card p{margin:2px 0 0}
.wsp-backup-card>button{width:100%;min-height:30px;font-size:12px}
.wsp-backup>progress{width:100%;height:4px}
@container (max-width:430px){.wsp-backup-card{grid-template-columns:18px minmax(0,1fr);align-items:start;gap:9px;padding:12px}.wsp-backup-card>button{grid-column:2;width:fit-content;max-width:100%;white-space:normal;height:auto}}
/* Stay inside the native Modal's inset even if its own stylesheet loads last. */
.wsp-backup-review[role=dialog],.wsp-backup-result[role=dialog]{box-sizing:border-box;max-height:100%;width:min(600px,100%);gap:0;padding:14px 18px 16px;font:inherit;font-size:12px;line-height:17px;color:var(--dsw-alias-label-primary);border:1px solid var(--dsw-alias-border-l2);overflow:auto;overflow-wrap:anywhere;--wsp-muted:var(--dsw-alias-label-secondary);--wsp-line:var(--dsw-alias-border-l1);--wsp-accent:var(--dsw-alias-state-success-primary)}
.wsp-backup-review h2,.wsp-backup-result h2{margin:0;font-size:16px;line-height:22px;font-weight:600;outline:none}
.wsp-backup-review p,.wsp-backup-result p{margin:0;color:var(--wsp-muted)}
.wsp-backup-review>header{display:flex;align-items:center;justify-content:space-between;gap:6px;flex:none}
.wsp-backup-review>header>button,.wsp-backup-link{color:var(--wsp-muted);background:transparent;cursor:pointer;border:none;font:inherit}
.wsp-backup-review>header>button{width:26px;height:26px;padding:0;flex:none;border-radius:6px}
.wsp-backup-review>header>button:hover{background:var(--dsw-alias-interactive-bg-hover)}
.wsp-backup-source{display:flex;align-items:safe center;gap:11px;margin:10px 0 12px;padding:10px 12px;flex:none;max-height:24dvh;overflow:auto;box-sizing:border-box}
.wsp-backup-source>.wsp-backup-symbol{width:20px;height:20px;color:var(--wsp-muted)}
.wsp-backup-source>div,.wsp-backup-source bdi{min-width:0}
.wsp-backup-source strong{font-size:13px;font-weight:600;line-height:18px}
.wsp-backup-source>div>div{display:flex;align-items:baseline;color:var(--wsp-muted);margin-top:2px;line-height:16px}
.wsp-backup-source span{flex:none;max-width:45%;margin-left:10px;padding-left:10px;border-left:1px solid var(--dsw-alias-border-l2);line-height:13px}
.wsp-backup-list{min-height:0;overflow:auto;overscroll-behavior:contain;border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-md,10px)}
.wsp-backup-list:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.wsp-backup-list aside{padding:10px 13px;border-bottom:1px solid var(--wsp-line)}
.wsp-backup-list aside strong{color:var(--dsw-alias-state-warn-primary)}
.wsp-backup-table{--guide:21px;--indent:39px;--branch:color-mix(in srgb,currentColor 35%,transparent);width:100%;table-layout:fixed;border-spacing:0;border-collapse:separate;color:inherit;text-align:left;font:inherit;background:color-mix(in srgb,currentColor 2%,transparent)}
.wsp-backup-table th,.wsp-backup-table td{padding:5px 13px;text-align:left;vertical-align:middle;line-height:18px;font-weight:400;overflow-wrap:anywhere}
.wsp-backup-table thead th{padding-block:7px;position:sticky;top:0;z-index:1;font-size:11px;font-weight:500;background:var(--dsw-alias-bg-layer-2)}
.wsp-backup-table thead th:first-child{width:46%;box-sizing:border-box}
.wsp-backup-table thead span:last-child{display:none}
.wsp-backup-group th{padding-block:7px;font-size:13px;font-weight:650;border-top:1px solid var(--wsp-line);background:color-mix(in srgb,currentColor 10%,transparent)}
.wsp-backup-group:only-child th{font-weight:550;background:color-mix(in srgb,currentColor 4%,transparent)}
.wsp-backup-group th>div{display:flex;align-items:center;gap:10px}
.wsp-backup-group th span{margin-left:auto;font-size:12px;font-weight:400;color:var(--wsp-muted);text-align:right}
.wsp-backup-change th{position:relative;padding-left:var(--indent)}
.wsp-backup-change th::before,.wsp-backup-change th::after{content:'';position:absolute;left:var(--guide);pointer-events:none}
.wsp-backup-change th::before{top:-1px;height:calc(50% + 1px);width:calc(var(--indent) - var(--guide) - 7px);border:solid var(--branch);border-width:0 0 1px 1px;border-bottom-left-radius:4px}
.wsp-backup-change:not(:last-child) th::after{top:calc(50% - 4px);bottom:-1px;border-left:1px solid var(--branch)}
.wsp-backup-change+.wsp-backup-change th{background:linear-gradient(var(--wsp-line),var(--wsp-line)) var(--indent) top/calc(100% - var(--indent)) 1px no-repeat}
.wsp-backup-change+.wsp-backup-change td{border-top:1px solid var(--wsp-line)}
.wsp-backup-change td:first-of-type,.wsp-backup-table small{color:var(--wsp-muted)}
.wsp-backup-table small{display:block;font-size:11px;line-height:14px;font-weight:400}
.wsp-backup-change td:last-child{font-weight:600;background:color-mix(in srgb,currentColor 2%,transparent)}
.wsp-backup-change td .wsp-backup-symbol{margin-right:5px;vertical-align:-3px}
.wsp-backup-change td svg:not(.wsp-backup-symbol),.wsp-backup-change td img{width:18px;height:18px;vertical-align:middle;border-radius:4px;object-fit:contain}
.wsp-backup-change td img.wsp-backup-avatar{border-radius:50%}
.wsp-backup-emoji{font-size:16px;vertical-align:middle}
.wsp-backup-switch::before{content:'';display:inline-block;width:6px;height:6px;margin-right:5px;vertical-align:2px;background:var(--wsp-muted);border-radius:50%}
.wsp-backup-switch.is-on::before{background:var(--wsp-accent)}
.wsp-backup-link{align-self:center;flex:none;padding:4px 8px 0;font-size:11px;color:var(--dsw-alias-brand-primary,var(--wsp-muted))}
.wsp-backup-link:hover{text-decoration:underline}
.wsp-backup-review>footer{padding-top:12px;flex:none}
.wsp-backup-review>footer>div{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:10px}
.wsp-backup-review>footer button,.wsp-backup-result[role=dialog]>button{min-height:30px;height:auto;font-size:12px;white-space:normal;max-width:100%}
.wsp-backup-result[role=dialog]{width:min(500px,100%);align-items:center;text-align:center;padding:26px 20px;gap:10px}
.wsp-backup-result[role=dialog]>*{flex:none}
.wsp-backup-result p{max-width:380px;font-size:13px;line-height:19px}
.wsp-backup-result[role=dialog]>button{min-width:110px;margin-top:8px}
.wsp-backup-result>div{display:grid;place-items:center;width:42px;height:42px;border-radius:50%;color:var(--wsp-accent);background:color-mix(in srgb,currentColor 15%,transparent)}
.wsp-backup-result>.wsp-backup-problem{color:var(--dsw-alias-state-error-primary)}
.wsp-backup-result svg{width:24px;height:24px;stroke-width:2.2}
@media(max-height:760px){.wsp-backup-group th{padding-block:5px}.wsp-backup-source{padding-block:7px;margin:6px 0 9px}}
@media(max-width:580px){
  .wsp-backup-review[role=dialog]{padding:10px}
  .wsp-backup-source{align-items:flex-start;gap:7px;padding:8px}.wsp-backup-source>div>div{display:block}.wsp-backup-source span{display:block;max-width:none;margin:3px 0 0;padding:0;border:0}
  .wsp-backup-table{--guide:14px;--indent:28px}.wsp-backup-table th,.wsp-backup-table td{padding-inline:6px;font-size:11px;line-height:16px}
  .wsp-backup-table .wsp-backup-change th{padding-left:var(--indent)}.wsp-backup-group th>div{gap:6px}.wsp-backup-group th,.wsp-backup-group th span{font-size:12px}
  .wsp-backup-table thead span:first-child{display:none}.wsp-backup-table thead span:last-child{display:inline}
  .wsp-backup-change td>.wsp-backup-symbol{display:none}
  .wsp-backup-default span{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
}
@media(max-height:460px){.wsp-backup-review[role=dialog]{display:block}.wsp-backup-review .wsp-backup-list{overflow:visible}.wsp-backup-review .wsp-backup-source{max-height:none}}
`;
