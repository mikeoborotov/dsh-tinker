import { useEffect, useRef, useState } from 'react';
import { canLift, commitDrop, planDrop } from './drag.js';
import { parentOf, rowKey } from './store.js';

const TYPE = 'application/x-tinker-navigation';
const SESSION_TYPE = 'application/x-dsh-session';

export function useDrag(env) {
  const source = useRef(null), [lift, setLift] = useState(null);
  const marked = useRef(null);
  function clear() {
    marked.current?.removeAttribute('data-drop');
    marked.current = null;
  }
  function finish() { clear(); source.current = null; setLift(null); }
  useEffect(() => {
    document.addEventListener('dragend', finish, true);
    return () => { document.removeEventListener('dragend', finish, true); clear(); };
  }, []);
  useEffect(() => { finish(); }, [env.ready, env.snapshot.view.mode, env.query]);

  function bind(row, allowed) {
    const targetKey = row ? rowKey(row) : null;
    const session = row?.kind === 'session';
    const draggable = !!(row && (allowed || session) && !row.ungrouped && !row.blank && !row.archived
      && env.ready && !env.query.trim());
    function plan(event) {
      // The row may have disappeared or lost access between dragstart and drop.
      const origin = source.current?.node;
      if (!origin?.isConnected || !origin.draggable || !env.ready || env.query.trim()
        || !Array.from(event.dataTransfer.types).includes(TYPE)) return;
      const rect = event.currentTarget.getBoundingClientRect();
      return planDrop(env, source.current, targetKey, event.clientY < rect.top + rect.height / 2 ? 'before' : 'after');
    }
    return {
      draggable,
      onDragStart(event) {
        if (!draggable || event.target !== event.currentTarget) { event.preventDefault(); return; }
        // The host's composer and right sidebar consume SessionDragType as a
        // copy, even without reorder access. Never put the id in text/plain.
        if (session) {
          event.dataTransfer.setData(SESSION_TYPE, row.id);
          event.dataTransfer.effectAllowed = allowed ? 'copyMove' : 'copy';
          if (!allowed) return;
        } else event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData(TYPE, 'move');
        source.current = { key: targetKey, node: event.currentTarget, parentId: parentOf(env.snapshot, row),
          workspaceId: row.workspaceId, pinned: row.pinned };
        if (canLift(row, env.snapshot)) setLift(row);
      },
      onDragOver(event) {
        const next = plan(event);
        if (!next) { clear(); return; }
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
        if (marked.current !== event.currentTarget) { clear(); marked.current = event.currentTarget; }
        marked.current.dataset.drop = next.position;
      },
      onDragLeave(event) {
        if (marked.current === event.currentTarget && !(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) clear();
      },
      onDrop(event) {
        const next = plan(event);
        if (next && marked.current === event.currentTarget) {
          event.preventDefault();
          event.stopPropagation();
          void commitDrop(env, next).catch(env.report);
        }
        finish();
      },
      onDragEnd: finish,
    };
  }
  return { lift, bind };
}
