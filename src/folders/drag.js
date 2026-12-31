import { rowKey, parentOf } from './store.js';
import { orderAccount } from './model.js';

// Keep display ancestry separate from virtual ownership: a real workspace
// can also be nested by its path, but that is never a new folder binding.
export function indexTree(tree) {
  const index = new Map();
  function visit(siblings, parent) {
    for (const row of siblings) {
      const key = rowKey(row);
      index.set(key, { row, parent, siblings });
      if (row.children) visit(row.children, key);
    }
  }
  visit(tree, null);
  return index;
}

export function ancestors(index, key) {
  const result = [];
  for (let parent = index.get(key)?.parent; parent; parent = index.get(parent)?.parent) result.push(parent);
  return result;
}

export function canLift(row, snapshot) {
  return snapshot.view.mode !== 'flat' && row.kind !== 'session' && !!parentOf(snapshot, row);
}

export function planDrop({ index, snapshot }, source, targetKey, half) {
  const from = index.get(source.key), to = index.get(targetKey);
  const row = from?.row, dest = to?.row;
  if (!row || row.ungrouped || row.blank || row.archived || row.pinned !== source.pinned
    || source.key === targetKey || dest?.ungrouped || dest?.blank
    || row.workspaceId !== source.workspaceId || parentOf(snapshot, row) !== source.parentId) return;
  if (targetKey === null) return canLift(row, snapshot) ? { row, position: 'inside', parentId: null } : undefined;
  if (!dest) return;
  if (row.kind === dest.kind && row.kind !== 'folder') {
    if (from.parent !== to.parent || (row.kind === 'session' && row.pinned !== dest.pinned)) return;
    const peers = from.siblings.filter(item => item.kind === row.kind && !item.ungrouped && !item.blank && item.pinned === row.pinned);
    const after = half === 'after';
    const at = peers.indexOf(dest) + Number(after), previous = peers.indexOf(row);
    if (at === previous || at === previous + 1) return;
    return { row, dest, peers, position: half, before: peers[at]?.id };
  }
  if (snapshot.view.mode === 'flat') return;
  const workspaceId = row.kind === 'workspace' ? null : row.workspaceId;
  if (row.kind === 'session' && !workspaceId) return;
  if (dest.kind === 'workspace' && dest.id === workspaceId && source.parentId) {
    return { row, position: 'inside', parentId: null };
  }
  if (dest.kind === 'folder' && dest.workspaceId === workspaceId && dest.id !== source.parentId
    && !ancestors(index, targetKey).includes(source.key)) return { row, position: 'inside', parentId: dest.id };
}

export async function commitDrop(env, plan) {
  const { row, dest, position } = plan;
  if (position === 'inside') {
    await env.folders.move(row, plan.parentId);
    env.reveal(row);
  } else if (row.kind === 'workspace') {
    if (!env.ctx.remoteAccess.source('workspace', row.id, 'workspace/insertBefore').getSnapshot()) return;
    try { await env.native.insertWorkspaceBefore(row.id, plan.before); }
    catch { env.notify(env.t('navReorderFailed')); }
  } else {
    if (!env.ctx.remoteAccess.source('session', row.id, 'workspace/insertSessionBefore').getSnapshot()) return;
    const { ids, key, initial } = orderAccount(row, env);
    let next = ids.filter(id => id !== row.id);
    const anchor = next.indexOf(dest.id);
    if (anchor < 0 || ids.length === next.length) return;
    next.splice(anchor + Number(position === 'after'), 0, row.id);
    // Last updated is a temporary projection over any existing manual layout.
    // Apply that projection only to the dragged partition's own saved slots.
    if (env.snapshot.view.order === 'time' && env.workspaceView.orderBy === 'manual'
      && env.workspaceView.sessionOrderByAccount[key]?.length) {
      const visible = new Set(plan.peers.map(peer => peer.id));
      const moved = next.filter(id => visible.has(id));
      let at = 0;
      next = initial[key].map(id => visible.has(id) ? moved[at++] : id);
    }
    env.props.actions.setSessionOrder(key, next, initial);
    if (env.snapshot.view.order !== 'manual') await env.folders.setView({ order: 'manual' });
  }
}
