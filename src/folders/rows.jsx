import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StateDot, Tooltip } from '@deepseek-ai/dsh-client-ui-primitives';
import { markSVG, vendorName } from '../icons.js';
import { FlagIcon } from '../session-actions.jsx';
import { Artwork, folderDefault, Glyph, RoleIcon } from './common.jsx';
import { useRowMenu } from './menus.jsx';
import { rowKey } from './store.js';

const marks = ['running', 'flagged', 'done', 'waiting', 'error'];
const dot = { waiting: 'warning', running: 'ongoing', done: 'done', error: 'error' };
const pending = { approval: 'waitingApproval', 'plan-review': 'planReview', question: 'waitingAnswer' };

function statusName({ t, hostT }, key, row) {
  if (key === 'flagged') return t('unreadLabel');
  if (key === 'waiting' && !row) return t('navWaiting');
  return hostT('status.' + (key === 'waiting' ? pending[row.pendingInteraction]
    : key === 'error' ? 'failed' : key === 'done' ? 'unread' : key));
}

function Hint({ label, children, className }) {
  return <Tooltip label={label} side="bottom" portal delayMs={500}>
    <span className={className} role="img" aria-label={label}>{children}</span>
  </Tooltip>;
}

function Counts({ env, row }) {
  const { aggregate: counts } = row;
  return <span className="wsp-nav-counts">{marks.map(key => !counts[key] ? null :
    <Hint key={key} className={`wsp-nav-${key}`} label={`${statusName(env, key)}: ${counts[key]}`}>
      {key === 'running' ? <StateDot state="ongoing" /> : counts[key]}
    </Hint>)}</span>;
}

function Branch({ env, row, open }) {
  const { t, settings } = env;
  const workspace = row.kind === 'workspace';
  const art = workspace ? settings.features.workspaces && settings.appearances[row.id] : row.appearance ?? folderDefault(row);
  const type = t(workspace ? 'navWorkspaceRole' : row.workspaceId ? 'navSessionFolder' : 'navWorkspaceFolder');
  const { total } = row.aggregate;
  return <>
    <Glyph name={open ? 'caret-down' : 'caret-right'} size={14} />
    {art ? <Artwork appearance={art} /> : <Glyph name={open ? 'folder-open' : 'folder'} size={18} />}
    <Tooltip label={row.path ? `${row.name} - ${row.path}` : row.name} side="right" delayMs={500} portal>
      <span className="wsp-nav-title">{row.name}</span>
    </Tooltip>
    {!open && <Counts env={env} row={row} />}
    <span className="wsp-nav-tail">
      {!row.ungrouped && <Hint className="wsp-nav-role" label={type}><RoleIcon row={row} open={open} /></Hint>}
      <Hint className={total === 0 ? 'wsp-nav-total wsp-nav-zero' : 'wsp-nav-total'} label={`${t('navTotal')}: ${total}`}>{total}</Hint>
    </span>
  </>;
}

function Model({ env, row }) {
  const ref = useRef(null);
  const selection = env.models[row.id] ?? row.model;
  useEffect(() => {
    if (selection || !ref.current) return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(item => item.isIntersecting)) { observer.disconnect(); env.ensureProjection(row.id); }
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [selection, row.id, env.ensureProjection]);
  return <span className="wsp-icon wsp-nav-model" ref={ref} aria-label={vendorName(selection)} role="img"
    dangerouslySetInnerHTML={{ __html: markSVG(selection) }} />;
}

function timeFormatter(lang) {
  const units = [['year', 365 * 86400], ['month', 30 * 86400], ['day', 86400], ['hour', 3600], ['minute', 60]]
    .map(([unit, seconds]) => [new Intl.NumberFormat(lang, { style: 'unit', unit, unitDisplay: 'narrow' }), seconds]);
  return (time, now) => {
    const age = Math.max(0, (now - time) / 1000);
    const [format, seconds] = units.find(([, size]) => age >= size) ?? units.at(-1);
    return format.format(Math.max(1, Math.floor(age / seconds)));
  };
}

function highlight(text, pattern) {
  if (!pattern || !text) return text;
  return text.split(pattern).map((part, i) => i % 2 ? <mark key={i}>{part}</mark> : part);
}

function Session({ env, row, canRename }) {
  const { t, hostT, native } = env;
  const compact = { approval: 'approval', 'plan-review': 'planReview', question: 'answer' }[row.pendingInteraction];
  const location = row.breadcrumb ?? env.names.get(row.workspaceId ?? '');
  function rename(event) {
    if (event.detail === 2 && !row.blank && canRename) native.requestSessionRename(row.id, row.name);
  }
  return <>
    <span className="wsp-nav-status">
      {dot[row.status] && <Hint label={statusName(env, row.status, row)}><StateDot state={dot[row.status]} /></Hint>}
    </span>
    {env.settings.features.sessions && <Model env={env} row={row} />}
    <span className="wsp-nav-copy">
      <Tooltip label={row.name} delayMs={500} portal>
        <span className="wsp-nav-title" onDoubleClick={rename}>{highlight(row.name, env.pattern)}</span>
      </Tooltip>
      {env.searching && <span className="wsp-nav-subtitle" title={location}>{highlight(location, env.pattern)}</span>}
      {row.snippet && <span className="wsp-nav-snippet">{highlight(row.snippet, env.pattern)}</span>}
    </span>
    {!row.blank && <span className="wsp-nav-tail">
      {row.archived ? <Glyph name="archive" size={18} /> : row.pinned && !env.searching ? <Glyph name="push-pin" size={13} /> : null}
      {compact && !row.archived && <span className="wsp-nav-pending">{hostT('status.compact.' + compact)}</span>}
      {row.flagged && <Hint className="wsp-nav-flagged" label={t('unreadLabel')}><FlagIcon filled size={15} /></Hint>}
      <span className="wsp-nav-age">{row.time > 0 && env.age(row.time, env.now)}</span>
    </span>}
  </>;
}

function onTreeKey(event, env, row, open, activate) {
  if (event.defaultPrevented || event.target !== event.currentTarget || event.isComposing || event.nativeEvent.isComposing
    || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
  const key = rowKey(row), list = env.visible, at = list.indexOf(key);
  let next;
  switch (event.key) {
    case 'Enter': case ' ': if (!event.repeat) activate(); break;
    case 'ArrowDown': next = list[at + 1]; break;
    case 'ArrowUp': next = list[at - 1]; break;
    case 'Home': next = list[0]; break;
    case 'End': next = list.at(-1); break;
    case 'ArrowRight':
      if (row.children && !open) activate();
      else if (row.children?.length) next = rowKey(row.children[0]);
      break;
    case 'ArrowLeft':
      if (open) activate();
      else if (!env.searching) next = env.index.get(key)?.parent;
      break;
    default: return;
  }
  event.preventDefault();
  event.stopPropagation();
  if (next) env.nodes.get(next)?.focus();
}

function Row({ env, row, depth, reorder = true, canRename }) {
  const { triggerProps, tools, open: menuOpen } = useRowMenu(env, row);
  const key = rowKey(row), chat = row.kind === 'session';
  const open = !chat && env.isExpanded(key);
  const activate = () => chat ? env.openSession(row) : env.toggle(key, !open);
  const description = chat ? [row.status !== 'idle' && statusName(env, row.status, row), row.flagged && env.t('unreadLabel')]
    : [`${env.t('navTotal')}: ${row.aggregate.total}`, ...(!open ? marks.filter(k => row.aggregate[k]).map(k => `${statusName(env, k)}: ${row.aggregate[k]}`) : [])];
  return <div className="wsp-nav-row" role="treeitem" aria-label={row.name} aria-description={description.filter(Boolean).join(', ')}
    aria-level={depth + 1} aria-expanded={chat ? undefined : open} aria-selected={chat ? row.selected : undefined}
    data-wsp-row={key} data-kind={row.kind} data-archived={row.archived || undefined} data-menu={menuOpen || undefined}
    ref={node => { if (node) env.nodes.set(key, node); else env.nodes.delete(key); }}
    style={{ '--level': depth }} {...env.drag.bind(row, reorder)} {...triggerProps} tabIndex={0}
    onClick={event => { if (!event.defaultPrevented && !event.target.closest('button,input,[role=menuitem]')) activate(); }}
    onKeyDown={event => { triggerProps.onKeyDown?.(event); onTreeKey(event, env, row, open, activate); }}>
    {chat ? <Session env={env} row={row} canRename={canRename} /> : <Branch env={env} row={row} open={open} />}
    {tools && <span className="wsp-nav-tools" onClick={event => event.stopPropagation()}>{tools}</span>}
  </div>;
}

function SessionRow({ env, row, depth }) {
  const reorder = env.props.useSessionAccess(row.id, 'workspace/insertSessionBefore');
  const canRename = env.props.useSessionAccess(row.id, 'session/rename');
  return <Row {...{ env, row, depth, reorder, canRename }} />;
}
function WorkspaceRow({ env, row, depth }) {
  const reorder = env.props.useWorkspaceAccess(row.id, 'workspace/insertBefore');
  return <Row {...{ env, row, depth, reorder }} />;
}

export function Rows({ env, roots }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);
  const age = useMemo(() => timeFormatter(env.lang), [env.lang]);
  const pattern = useMemo(() => {
    const query = env.query.trim();
    if (!query) return null;
    const words = query.split(/\s+/).map(term => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    return new RegExp(`(${words.join('|')})`, 'iu');
  }, [env.query]);
  const visible = [], data = { ...env, visible, now, age, pattern };
  function level(items, depth) {
    return items.map(row => {
      const key = rowKey(row);
      visible.push(key);
      const Item = row.kind === 'session' ? SessionRow : row.kind === 'workspace' && !row.ungrouped ? WorkspaceRow : Row;
      const expanded = row.children && env.isExpanded(key);
      return <React.Fragment key={key}>
        <Item env={data} row={row} depth={depth} />
        {expanded && (row.children.length ? level(row.children, depth + 1) :
          <div className="wsp-nav-empty" style={{ '--level': depth + 1 }}>
            {env.t(row.kind === 'workspace' ? 'navNoSessions' : row.workspaceId ? 'navEmptyFolder' : 'navNoWorkspaces')}
          </div>)}
      </React.Fragment>;
    });
  }
  return <div role="tree" className="wsp-nav-tree" aria-label={env.t('navFolders')}>{level(roots, 0)}</div>;
}
