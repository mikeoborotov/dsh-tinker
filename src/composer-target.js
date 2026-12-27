const targetAttributes = ['data-slot', 'aria-haspopup', 'aria-busy', 'title', 'data-icon', 'data-state'];

/** Both the trigger and its portaled menu belong to the same composer. */
export function composerBoundary(marker) {
  const toolbar = marker.closest('[data-slot="conversation.input.right"]')?.parentElement;
  if (toolbar) {
    // In 0.4.0-rc.1 InputBar wraps the model slot in one plain div.
    // Resolve it on each update without entering other toolbar contributions.
    const getScopes = () => {
      const slots = toolbar.querySelectorAll(':scope > [data-slot="conversation.input.model"], '
        + ':scope > div:not([data-slot], [data-slot-item]) > div[data-slot="conversation.input.model"]');
      return slots.length === 1 ? slots : [];
    };
    return { getScopes, boundary: toolbar, targetAttributes: [...targetAttributes, 'data-slot-item'] };
  }
  const scopes = [];
  for (let el = marker.parentElement, depth = 0; el && depth < 4; el = el.parentElement, depth++) scopes.push(el);
  return { getScopes: () => scopes, boundary: scopes.at(-1), targetAttributes };
}

function nativeTarget(trigger) {
  // Only the leading seat can be a model glyph. The trailing SVG is the chevron,
  // and a busy trigger may have no direct SVG at all.
  const seat = trigger.querySelector(':scope > :not([data-wsp-owned])');
  const wrapped = seat?.matches('span');
  if (!seat?.nextElementSibling?.matches('span:not([data-state])') || seat.textContent.trim()) return null;
  const glyph = wrapped
    ? seat.querySelector(':scope > svg:only-child, :scope > span[data-slot="conversation.input.model.teamIcon"]:only-child > svg:only-child')
    : seat;
  if (!glyph?.matches('svg')) return null;
  const tail = trigger.lastElementChild;
  // Early native icons predate data-icon and are direct 16px and 14px children.
  const legacy = !wrapped && glyph.matches('[width="16"][height="16"]:not([data-icon], [data-state])');
  const chevron = legacy ? 'svg[width="14"][height="14"]:not([data-icon], [data-state])'
    : 'svg[data-icon="dsw-icon-chevron-down-outline-regular"]';
  // StateDot switched from svg to span independently of the icon migration.
  const loading = tail.matches('span[data-state="ongoing"]') || (!wrapped && tail.matches('svg[data-state="ongoing"]'));
  if (!loading && !tail.matches(chevron)) return null;
  // In compact Team mode this is the only Team indicator, not a replaceable glyph.
  if (wrapped && glyph.dataset.icon === 'dsw-icon-agents-outline-regular') return { trigger, kind: 'native', wrapped, original: null };
  if (legacy || glyph.dataset.icon === 'dsw-icon-data-outline-regular') {
    return { trigger, kind: 'native', wrapped, original: seat };
  }
  return null;
}

export function findComposerTarget(getScopes) {
  for (const scope of getScopes()) {
    const codex = scope.querySelectorAll('button.codexModelSelectTrigger[aria-haspopup="menu"][title]');
    if (codex.length === 1 && codex[0].querySelector(':scope > .codexModelSelectLabel')) return { trigger: codex[0], kind: 'codex' };
    const native = scope.querySelectorAll('button[aria-haspopup="menu"][aria-busy][title]:not(.codexModelSelectTrigger)');
    if (native.length) {
      const targets = Array.from(native, nativeTarget).filter(Boolean);
      return targets.length === 1 ? targets[0] : null;
    }
  }
  return null;
}
