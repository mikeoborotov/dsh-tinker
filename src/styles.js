export const CSS = `
.wsp-icon{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;flex:0 0 18px;line-height:1;font-size:17px;pointer-events:none;color:inherit}
.wsp-icon svg,.wsp-icon img{width:100%;height:100%;display:block;object-fit:contain}
.wsp-composer-icon{width:16px;height:16px;flex-basis:16px}
.wsp-model-menu-icon{width:16px;height:16px;flex-basis:16px}
.wsp-workspace-picker-icon{width:16px;height:16px;flex-basis:16px;font-size:16px}
.wsp-workspace-picker-menu-icon{width:100%;height:100%;flex-basis:auto;font-size:14px}
/* RC.2 has no row gap; the title adds 4px after our 6px margin. Move only the glyph. */
.wsp-session-icon{margin-right:6px;transform:translateX(5px)}
:is([data-plugin-detail],.wsp-settings-heading) button.wsp-github-button{padding:0 12px;font-size:13px;line-height:20px}
/* DSH 0.4 puts the menu just before the actions slot. Keep it last only on our bundle. */
[data-plugin-detail] div:has(> button[role="switch"] + span + div .wsp-github-button){reading-flow:flex-visual}
[data-plugin-detail] button[role="switch"] + span:has(button[aria-haspopup="menu"]):has(+ div .wsp-github-button){order:1}
.wsp-panel{color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:1.4;max-width:560px}
.wsp-settings-heading{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:7px}
.wsp-settings-heading>h2{font-size:24px;line-height:30px;font-weight:600;letter-spacing:-.45px;margin:0}
.wsp-settings-tabs{display:flex;gap:18px;margin:0 0 18px;border-bottom:1px solid var(--dsw-alias-border-l2)}
.wsp-settings-tabs>.wsp-settings-tab{box-sizing:border-box;flex:none;min-height:34px;padding:0 2px;margin:0 0 -1px;border:0;border-bottom:2px solid transparent;border-radius:0;background:transparent;box-shadow:none;color:var(--dsw-alias-label-secondary);font:inherit;font-size:14px;line-height:20px;white-space:nowrap;cursor:pointer}
.wsp-settings-tabs>.wsp-settings-tab[aria-selected=true]{color:var(--dsw-alias-label-primary);border-bottom-color:var(--dsw-alias-label-primary)}
.wsp-settings-tabs>.wsp-settings-tab:focus-visible,.wsp-settings-tabpanel:focus-visible{outline:var(--dsw-focus-ring-width,2px) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:3px}
.wsp-settings-tabpanel[hidden]{display:none}
.wsp-settings-group{margin:0 0 15px}
.wsp-settings-group>h3{font-size:12px;line-height:17px;font-weight:600;margin:0 0 7px}
.wsp-settings-card{border:1px solid var(--dsw-alias-settings-card-stroke,var(--dsw-alias-border-l4));border-radius:var(--dsw-radius-md);background:var(--dsw-alias-settings-card-fill,var(--dsw-alias-bg-layer-2));overflow:hidden}
[data-plugin-detail] .wsp-panel{max-width:none}
[data-plugin-detail] .wsp-settings-heading,[data-plugin-row-detail] .wsp-settings-heading .wsp-github-button{display:none}
[data-plugin-detail] .wsp-panel :is(.wsp-settings-group,.wsp-backup)>.wsp-settings-card{background:transparent}
.wsp-settings-feature{box-sizing:border-box;display:flex;align-items:center;justify-content:space-between;gap:16px;min-height:53px;padding:10px 13px}
.wsp-settings-feature+.wsp-settings-feature{border-top:1px solid var(--dsw-alias-border-l3)}
.wsp-settings-feature-copy{min-width:0}
.wsp-settings-feature-label{font-size:12px;line-height:17px}
.wsp-settings-feature-description{font-size:11px;line-height:16px;color:var(--dsw-alias-label-secondary);margin-top:1px}
.wsp-settings-recovery{font-size:11px;line-height:17px;color:var(--dsw-alias-label-secondary)}
.wsp-settings-recovery>h3,.wsp-settings-unread-recovery>h3{margin:0 0 9px;font-size:12px;line-height:17px;font-weight:600;color:var(--dsw-alias-label-primary)}
.wsp-settings-recovery>p{margin:0 0 9px}
.wsp-settings-unread-recovery{margin-top:16px}
.wsp-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
/* Modal, its header/X and footer Buttons come from the host's public native primitives.
   Never put wsp-panel on that shell: its broad settings selectors override native controls.
   Both editors use the dialog role to outrank native Modal styles even when they load last. */
.wsp-appearance-dialog[role="dialog"]{width:min(920px,100%);height:min(740px,100%);max-height:100%;font:inherit;color:var(--dsw-alias-label-primary)}
.wsp-appearance-content{flex:1;min-height:0;overflow:hidden}
.wsp-appearance-content>:first-child{flex-shrink:0}
.wsp-appearance-content>:last-child{flex:1;min-height:0;overflow:hidden}
.wsp-appearance-body{display:grid;grid-template-columns:208px minmax(0,1fr);gap:24px;height:100%;min-height:0;font-size:14px;line-height:22px}
.wsp-appearance-body *{box-sizing:border-box}
.wsp-appearance-context{display:flex;flex-direction:column;gap:28px;min-width:0;min-height:0;padding:0 24px 2px 2px;border-right:1px solid var(--dsw-alias-border-l3);overflow-y:auto;scroll-padding-block:2px;overscroll-behavior:contain}
.wsp-preview-divider{width:100%;margin:0;border:0;border-top:1px solid var(--dsw-alias-border-l3);flex:none}
.wsp-kind-section>.wsp-field-label{margin-bottom:6px}
.wsp-kind-tabs{display:flex;flex-direction:column;gap:5px;width:100%}
.wsp-kind-tabs .wsp-kind-choice{justify-content:flex-start;gap:8px;width:100%;height:44px;padding:8px 12px;text-align:left}
.wsp-kind-choice>svg{flex:none}
.wsp-kind-choice>span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wsp-kind-tabs button[aria-pressed=true]{background:var(--dsw-alias-interactive-bg-hover);box-shadow:inset 0 0 0 .5px var(--dsw-alias-border-l4)}
/* Keep the 2px input ring and its 2px offset inside the scrollport without narrowing the fields. */
.wsp-appearance-editor{display:flex;flex-direction:column;gap:12px;min-width:0;min-height:0;margin-inline:-4px;padding:0 4px 4px;overflow-y:auto;scroll-padding-block:5px;overscroll-behavior:contain}
.wsp-mode-panel{display:flex;flex:1 0 auto;flex-direction:column;gap:12px;min-width:0;min-height:0}
.wsp-mode-panel>*{flex-shrink:0}
.wsp-mode-panel>.wsp-field-label{margin-bottom:-6px}
.wsp-search-category{display:grid;grid-template-columns:minmax(0,1fr) 174px;gap:12px}
.wsp-category-anchor{width:100%;min-width:0}
.wsp-category-anchor .wsp-category-trigger{width:100%;height:44px;justify-content:space-between;gap:8px;padding:7px 14px;border-radius:var(--dsw-radius-lg);text-align:left}
.wsp-category-value{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wsp-style-trigger .wsp-category-value{margin-right:auto}
.wsp-category-trigger>svg,.wsp-jump>svg{display:block;flex:none}
/* Portal card sizing only. Menu owns material, rows, hover, checks and keyboard. */
.wsp-style-menu[role=menu]{width:174px}
:is(.wsp-emoji-category-menu,.wsp-icon-category-menu)[role=menu]{width:min(234px,calc(100vw - 24px));max-height:min(422px,calc(100dvh - 12px - max(12px,var(--dsh-frame-overlay-top,12px))))}
/* Native Workspace Rename uses this raw-input shape, not the smaller public Input. */
.wsp-appearance-input{width:100%;height:44px;padding:7px 14px;border:.5px solid var(--dsw-alias-border-l4);border-radius:var(--dsw-radius-lg);background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:14px;line-height:22px;outline:none}
.wsp-appearance-input:focus-visible{outline:var(--dsw-focus-ring-width,2px) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:2px}
.wsp-appearance-input::placeholder{color:var(--dsw-alias-label-tertiary)}
.wsp-appearance-input option{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.wsp-field-label{display:block;font-size:13px;line-height:20px;color:var(--dsw-alias-label-secondary)}
.wsp-color-section{display:flex;flex-direction:column;gap:6px;container-type:inline-size}
.wsp-color-section+label{margin-top:8px}
.wsp-appearance-palette{display:flex;align-items:center;flex-wrap:wrap;gap:12px;padding:7px}
.wsp-appearance-palette :is(.wsp-color-swatch,.wsp-custom-color){width:28px;height:28px;flex:none;padding:0;border:0;border-radius:50%;corner-shape:round}
.wsp-appearance-palette .wsp-color-swatch,.wsp-appearance-palette .wsp-color-swatch:is(:hover,:active):not(:disabled){background:var(--wsp-art-color)}
.wsp-appearance-palette [aria-pressed=true],.wsp-custom-color:focus-visible{outline:2px solid var(--dsw-alias-label-primary);outline-offset:3px}
.wsp-appearance-palette .wsp-custom-color,.wsp-appearance-palette .wsp-custom-color:is(:hover,:active):not(:disabled){background:conic-gradient(#ff0000 0deg,#ffff00 60deg,#00ff00 120deg,#00ffff 180deg,#0000ff 240deg,#ff00ff 300deg,#ff0000 360deg);box-shadow:none;cursor:pointer}
.wsp-color-picker{z-index:1100;box-sizing:border-box;display:flex;flex-direction:column;width:510px;max-width:calc(100vw - 24px);max-height:calc(100dvh - 12px - max(12px,var(--dsh-frame-overlay-top,12px)));overflow:hidden;border:.5px solid var(--dsw-alias-border-l3);border-radius:16px;corner-shape:round;box-shadow:var(--dsw-elevation-prominent);font:inherit;font-size:13px;line-height:20px;color:var(--dsw-alias-label-primary);outline:none}
/* Native Menu CSS-anchor contract, with the color dialog's existing 8px gap.
   Clamp tall cards to the window, not an above-anchor candidate that can scroll
   past the window while the browser retains that selected fallback. */
.wsp-color-picker[data-css-anchor]{position-anchor:var(--wsp-color-anchor);--wsp-color-window-top:max(12px,var(--dsh-frame-overlay-top,12px));position-area:none;top:max(var(--wsp-color-window-top),calc(anchor(bottom) + 8px));bottom:12px;left:max(12px,anchor(left));right:12px;justify-self:start;align-self:start;margin:0;height:fit-content;position-try-fallbacks:--wsp-color-wide-below,--wsp-color-window,--wsp-color-wide-window}
@position-try --wsp-color-wide-below{left:12px;right:12px;justify-self:safe end}
@position-try --wsp-color-window{top:var(--wsp-color-window-top);bottom:12px;align-self:safe end}
@position-try --wsp-color-wide-window{top:var(--wsp-color-window-top);bottom:12px;left:12px;right:12px;align-self:safe end;justify-self:safe end}
.wsp-color-picker[data-css-anchor][data-window-pinned]{position-anchor:auto;position-try-fallbacks:none;top:var(--wsp-color-window-top);bottom:12px;left:clamp(12px,var(--wsp-color-window-left,12px),max(12px,calc(100vw - 510px - 12px)));right:12px;align-self:safe end;justify-self:start}
.wsp-color-picker *{box-sizing:border-box}
.wsp-color-picker-header{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 16px 0;flex:none}
.wsp-color-picker-header h3{margin:0;font-size:14px;line-height:22px;font-weight:600}
.wsp-color-picker-header .wsp-color-close{width:28px;height:28px;padding:0;color:var(--dsw-alias-label-secondary)}
/* Only scroll the controls: focusing HEX must not move the plane under the pointer. */
.wsp-color-picker-content{display:grid;grid-template-columns:minmax(0,1.12fr) minmax(0,1fr);grid-template-rows:minmax(0,1fr);gap:20px;padding:14px 16px 16px;min-height:0}
.wsp-color-plane{position:relative;min-width:0;height:248px;max-height:100%;border-radius:12px;corner-shape:round;background:linear-gradient(to top,#000,transparent),linear-gradient(to right,#fff,transparent),var(--wsp-hue);overflow:hidden;cursor:crosshair;touch-action:none;outline:none}
.wsp-color-handle{position:absolute;width:14px;height:14px;border:2px solid #fff;border-radius:50%;box-shadow:0 0 0 1px #0006;transform:translate(-50%,-50%);pointer-events:none}
.wsp-color-controls{display:flex;flex-direction:column;gap:13px;min-width:0;min-height:0;margin:-6px;padding:6px;overflow-y:auto;scroll-padding-block:6px;overscroll-behavior:contain}
@media(max-height:378px){.wsp-color-controls{gap:7px}}
.wsp-color-channel{display:flex;flex-direction:column;gap:7px;min-width:0}
.wsp-color-channel>span{display:flex;justify-content:space-between;gap:8px;font-size:11px;line-height:16px;color:var(--dsw-alias-label-secondary)}
.wsp-color-channel output{font-size:10px;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-secondary)}
.wsp-color-range{appearance:none;width:100%;height:16px;border:0;border-radius:12px;margin:0;cursor:pointer;touch-action:none;outline:none}
.wsp-color-range::-webkit-slider-thumb{appearance:none;width:16px;height:20px;border:2px solid #fff;border-radius:8px;background:transparent;box-shadow:0 1px 4px #0009}
.wsp-color-range::-moz-range-thumb{width:12px;height:16px;border:2px solid #fff;border-radius:8px;background:transparent;box-shadow:0 1px 4px #0009}
.wsp-color-hex-field{min-width:0}
.wsp-color-hex-field>label{display:block;margin-bottom:7px;font-size:11px;line-height:16px;color:var(--dsw-alias-label-secondary)}
.wsp-color-hex-row{display:flex;align-items:center;gap:10px;min-width:0}
.wsp-color-current{width:38px;height:38px;flex:none;border-radius:10px}
.wsp-color-hex{width:100%;min-width:0;height:40px;padding:8px 12px;border:.5px solid var(--dsw-alias-border-l4);border-radius:12px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;outline:none}
.wsp-color-plane:focus-visible,.wsp-color-range:focus-visible,.wsp-color-hex:focus-visible{outline:2px solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:3px}
.wsp-color-error{margin:7px 0 0;color:var(--dsw-alias-state-error-primary);font-size:11px;line-height:16px}
.wsp-color-picker-footer{display:flex;align-items:center;justify-content:flex-end;gap:8px;padding:12px 16px;border-top:.5px solid var(--dsw-alias-border-l3);flex:none}
@media(max-width:520px){.wsp-color-picker-content{gap:14px;padding-left:14px;padding-right:14px;grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.wsp-color-current{width:28px;height:34px}.wsp-color-hex-row{gap:6px}.wsp-color-hex{padding:7px 8px;font-size:12px}.wsp-color-channel>span{font-size:10px}}
.wsp-glyph{display:inline-flex;width:16px;height:16px;flex:0 0 16px;align-items:center;justify-content:center}
.wsp-glyph svg{width:100%;height:100%;display:block}
.wsp-flow-tools{display:flex;container-type:inline-size;align-items:center;gap:12px;min-width:0;margin:12px 0 -6px}
.wsp-flow-label{display:flex;flex:1;align-items:center;flex-wrap:wrap;gap:8px;min-width:0;min-height:20px;white-space:nowrap}
.wsp-flow-label>.wsp-help{font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-tertiary)}
.wsp-flow-label .wsp-link{height:24px;padding:0 6px;margin:-2px -3px -2px auto;color:var(--dsw-alias-state-business-primary);white-space:nowrap}
.wsp-flow-tools .wsp-category-anchor{width:auto;margin-right:-2px;flex:none}
.wsp-flow-tools .wsp-jump{min-width:28px;height:24px;margin-block:-2px;color:var(--dsw-alias-label-secondary);padding:0 4px;gap:5px;font-size:12px}
.wsp-flow{flex:1 0 132px;position:relative;min-height:132px;overflow-y:auto;overscroll-behavior:contain;overflow-anchor:none;scroll-padding-block:34px 3px;padding-right:3px}
.wsp-flow section+section{margin-top:13px}
.wsp-flow section:last-child{min-height:100%}
.wsp-flow-heading{position:sticky;top:0;z-index:1;display:flex;align-items:center;gap:7px;height:32px;padding:0 4px;margin:0;background:var(--dsw-alias-bg-layer-2);font:inherit;font-weight:550;font-size:13px}
.wsp-flow-heading:focus-visible{outline-offset:-2px}
.wsp-flow-heading .wsp-help{font-size:12px;font-weight:400;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-tertiary)}
.wsp-flow-heading::before,.wsp-flow-heading::after{content:'';flex:1;height:1px;background:var(--dsw-alias-border-l2)}
.wsp-flow-heading::before{margin-right:4px}
.wsp-flow-heading::after{margin-left:4px}
.wsp-choice-grid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));grid-auto-rows:40px;align-content:start;gap:3px 6px;padding:2px}
/* Add tracks in pairs so a filled icon and its outline never wrap to separate rows. */
@media(min-width:421px){.wsp-choice-grid{grid-template-columns:repeat(auto-fill,minmax(44px,1fr) minmax(44px,1fr))}}
.wsp-choice-grid .wsp-choice{height:40px;min-width:0;width:100%;padding:0}
.wsp-choice[aria-pressed=true]{background:var(--dsw-alias-interactive-bg-hover);box-shadow:inset 0 0 0 1px var(--dsw-alias-border-l4)}
.wsp-choice .wsp-icon{width:22px;height:22px;flex-basis:22px;color:var(--wsp-art-color)}
.wsp-emoji-choice{font-family:'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif;font-size:25px}
.wsp-emoji-choice:not([data-emoji-shown]):not(:focus){content-visibility:hidden;pointer-events:none}
.wsp-empty{display:flex;flex:1 0 100px;min-height:100px;flex-direction:column;gap:12px;justify-content:center;align-items:center;color:var(--dsw-alias-label-secondary)}
.wsp-help{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.wsp-preview-section{display:flex;flex-direction:column;gap:6px}
.wsp-list-preview{display:flex;align-items:center;min-width:0;height:34px;gap:6px;padding:0;border:0;border-radius:0;background:transparent;font-size:14px;line-height:20px}
.wsp-list-preview>span:last-child{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wsp-list-preview .wsp-icon{font-family:'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif}
.wsp-list-preview .wsp-native-folder{width:16px;height:16px;flex-basis:16px;color:var(--dsw-alias-label-secondary)}
.wsp-reset-action{margin-right:auto}
.wsp-image-dropzone{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:24px 16px;flex:1;min-height:220px;border:1px dashed var(--dsw-alias-border-l4);border-radius:var(--dsw-radius-lg);text-align:center}
.wsp-image-dropzone.wsp-is-dragging{border-color:var(--dsw-alias-label-primary);background:var(--dsw-alias-interactive-bg-hover)}
.wsp-drop-title{font-size:16px;line-height:24px}
.wsp-image-dropzone .wsp-image-hint{display:grid;gap:3px;margin-bottom:6px;text-wrap:balance}
.wsp-hidden-file{display:none}
.wsp-error{color:var(--dsw-alias-state-error-primary);margin:10px 0}
/* The profile editor uses the native Modal shell, not the broad wsp-panel settings rules. */
.wsp-profile-dialog[role="dialog"]{width:min(388px,100%);max-height:100%;font:inherit;color:var(--dsw-alias-label-primary)}
/* Borrow the 2px ring + 3px offset from the footer gap without moving the controls. */
.wsp-profile-content{min-height:0;overflow-y:auto;overscroll-behavior:contain;padding-bottom:5px;margin-bottom:-5px;scroll-padding-block:5px}
.wsp-profile-content>p{font-size:12px;line-height:20px;color:var(--dsw-alias-label-secondary)}
.wsp-profile-body{display:flex;flex-direction:column;align-items:center;gap:23px;font-size:14px;line-height:22px;min-width:0;padding:3px 0 0}
.wsp-profile-body *{box-sizing:border-box}
.wsp-profile-body .wsp-profile-portrait{position:relative;display:inline-flex;width:84px;height:84px;min-width:84px;flex:none;padding:0;border:0;border-radius:50%;corner-shape:round;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer}
.wsp-profile-body .wsp-profile-portrait:hover:not(:disabled){background:transparent}
.wsp-profile-avatar{display:flex;align-items:center;justify-content:center;width:100%;height:100%;overflow:hidden;border-radius:50%;corner-shape:round;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary)}
.wsp-profile-avatar>svg{width:65%;height:65%}
.wsp-profile-avatar>img{display:block;width:100%;height:100%;object-fit:cover}
.wsp-profile-camera{position:absolute;right:-1px;bottom:-1px;display:flex;align-items:center;justify-content:center;width:28px;height:28px;border:3px solid var(--dsw-alias-bg-layer-2);border-radius:50%;corner-shape:round;background:var(--dsw-alias-label-primary);color:var(--dsw-alias-bg-layer-2);pointer-events:none}
.wsp-profile-camera>svg{width:13px;height:13px}
.wsp-profile-body .wsp-profile-dragging{outline:2px dashed var(--dsw-alias-label-primary);outline-offset:4px}
.wsp-profile-dragging .wsp-profile-avatar{opacity:.72}
.wsp-profile-name{width:100%;max-width:282px;height:44px;padding:7px 14px;border:.5px solid var(--dsw-alias-border-l4);border-radius:var(--dsw-radius-lg);background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:14px;line-height:22px;text-align:center;outline:none}
.wsp-profile-name::placeholder{color:var(--dsw-alias-label-tertiary)}
.wsp-profile-name:focus-visible,.wsp-profile-portrait:focus-visible{outline:var(--dsw-focus-ring-width,2px) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:3px}
.wsp-profile-file{display:none}
.wsp-profile-body .wsp-profile-reset{display:inline-flex;gap:6px;max-width:100%;height:auto;min-height:28px;padding:3px 0;font-size:12px;line-height:18px;white-space:normal;text-align:center;color:var(--dsw-alias-label-secondary)}
.wsp-profile-reset>svg{width:14px;height:14px;flex:none}
.wsp-profile-error{display:flex;flex-direction:column;align-self:stretch;gap:10px;font-size:13px;line-height:20px;color:var(--dsw-alias-state-error-primary);overflow-wrap:anywhere}
.wsp-profile-error>button{align-self:center;max-width:100%;height:auto;min-height:28px;white-space:normal;text-align:center}
@media(max-width:430px){.wsp-profile-body{gap:20px}.wsp-profile-body .wsp-profile-reset{font-size:11px}}
@media(max-width:760px){
  .wsp-flow-tools{gap:6px}
  .wsp-flow-label{gap:4px}
  .wsp-search-category{grid-template-columns:minmax(0,1fr) 144px;gap:8px}
  .wsp-search-category .wsp-category-trigger{gap:6px;padding-inline:10px;font-size:13px}
  .wsp-appearance-palette{gap:8px;padding:6px}
  .wsp-appearance-palette :is(.wsp-color-swatch,.wsp-custom-color){width:23px;height:23px}
}
@media(max-width:640px){
  .wsp-appearance-dialog[role=dialog]{gap:14px;padding-bottom:16px}
  .wsp-appearance-content>div:first-child{padding:16px 16px 6px}
  .wsp-appearance-content>div:last-child,.wsp-appearance-dialog[role=dialog]>div:last-child{padding-inline:16px}
  .wsp-appearance-dialog[role=dialog]>div:last-child{gap:6px}
  .wsp-appearance-body{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr);gap:12px}
  .wsp-appearance-context{gap:8px;padding:0 0 12px;border-right:0;border-bottom:1px solid var(--dsw-alias-border-l3);overflow:visible}
  .wsp-preview-section{flex-direction:row;align-items:center;justify-content:space-between;gap:12px}
  .wsp-preview-section>.wsp-field-label{max-width:55%}
  .wsp-preview-section>.wsp-list-preview{max-width:45%}
  .wsp-preview-divider{display:none}
  .wsp-kind-tabs{flex-direction:row;gap:4px}
  .wsp-kind-tabs .wsp-kind-choice{flex:1;min-width:0;height:36px;padding:4px;gap:6px;justify-content:center}
  .wsp-kind-tabs .wsp-kind-choice:last-child{flex-grow:1.35}
  .wsp-mode-panel{gap:10px}
  .wsp-appearance-body .wsp-appearance-input,.wsp-appearance-body .wsp-category-trigger{height:38px;padding-inline:10px}
  .wsp-appearance-palette{gap:10px}
  .wsp-appearance-palette :is(.wsp-color-swatch,.wsp-custom-color){width:22px;height:22px}
  :is(.wsp-emoji-category-menu,.wsp-icon-category-menu)[role=menu]{width:min(320px,calc(100vw - 50px))}
}
@media(max-width:480px){.wsp-kind-choice>svg{display:none}.wsp-reset-action{font-size:12px;padding:0 8px}}
@media(max-width:420px){
  .wsp-search-category{grid-template-columns:minmax(0,1fr) 126px}
  .wsp-search-category .wsp-glyph{display:none}
  .wsp-search-category .wsp-appearance-input{font-size:13px}
}
@media(max-width:405px){
  .wsp-appearance-dialog[role=dialog]>div:last-child>button{font-size:12px;padding:0 8px;white-space:nowrap}
  .wsp-appearance-dialog[role=dialog]>div:last-child>.wsp-reset-action{padding-left:2px}
  .wsp-preview-section .wsp-field-label{font-size:12px}
}
@media(max-height:620px){
  .wsp-appearance-dialog[role=dialog]{padding-bottom:10px;gap:10px}
  .wsp-appearance-content>div:first-child{padding-block:8px 0}
}
@container (width < 522px){
  .wsp-color-section .wsp-appearance-palette{display:grid;grid-template-columns:repeat(13,minmax(0,26px));justify-content:start;padding:6px;gap:2cqw}
  .wsp-color-section .wsp-appearance-palette :is(.wsp-color-swatch,.wsp-custom-color){width:100%;height:auto;aspect-ratio:1}
}
@container (width < 332px){.wsp-color-section .wsp-appearance-palette{grid-template-columns:repeat(7,minmax(0,24px));gap:10px}}
@container (max-width:465px){.wsp-flow-label:has(.wsp-link)+.wsp-category-anchor .wsp-category-value{display:none}}
@container (max-width:340px){.wsp-flow-label .wsp-link{font-size:12px;padding:0 2px}}
@container (max-width:300px){.wsp-jump .wsp-category-value{display:none}}
`;
