import React, { forwardRef, useLayoutEffect, useRef } from 'react';
import { Tooltip } from '@deepseek-ai/dsh-client-ui-primitives';
import { fillAppearance, iconByName, iconSVG } from '../icons.js';

export function Glyph({ name, size = 16, filled = false }) {
  const icon = iconByName(name, filled ? 'fill' : 'regular');
  return <span aria-hidden="true" className="wsp-nav-glyph" style={{ width: size, height: size }}
    dangerouslySetInnerHTML={{ __html: iconSVG(icon?.id) }} />;
}

export function Artwork({ appearance }) {
  const ref = useRef(null);
  useLayoutEffect(() => { if (ref.current) fillAppearance(ref.current, appearance); }, [appearance]);
  return <span ref={ref} className="wsp-icon" aria-hidden="true" />;
}

const workspaceFolder = { kind: 'icon', icon: iconByName('folder-simple', 'fill').id, color: '#e9b55b' };
const sessionFolder = { kind: 'icon', icon: iconByName('folder-simple', 'regular').id, color: '#77808c' };
export function folderDefault(row) {
  return row.workspaceId == null ? workspaceFolder : sessionFolder;
}

export function RoleIcon({ row, open = false }) {
  const workspace = row.kind === 'workspace';
  return <Glyph name={workspace ? 'cube' : open ? 'folder-open' : 'folder-simple'}
    filled={workspace || row.workspaceId == null} size={17} />;
}

export const Tool = forwardRef(function Tool({ label, shortcut, className = '', children, ...props }, ref) {
  const keys = typeof shortcut === 'string' ? shortcut.split('+') : shortcut;
  return <Tooltip label={label} shortcutKeys={keys} delayMs={500} side="bottom" portal>
    <button type="button" className={`wsp-nav-tool ${className}`} aria-label={label} {...props} ref={ref}>{children}</button>
  </Tooltip>;
});

export const COMMON_CSS = `
.wsp-nav-glyph,.wsp-nav-tool{display:inline-flex;flex:none;align-items:center;justify-content:center;line-height:1}
.wsp-nav-glyph svg{display:block;width:100%;height:100%}
.wsp-nav-tool{border:0;background:transparent;font:inherit;width:24px;height:24px;padding:0;border-radius:6px;color:var(--dsw-alias-label-secondary);cursor:pointer}
.wsp-nav-tool:hover,.wsp-nav-tool[aria-expanded=true]{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.wsp-nav-tool:focus-visible{outline:2px solid var(--dsw-focus-ring-color);outline-offset:-2px}
.wsp-nav-tool:disabled{opacity:.5;cursor:default}
`;
