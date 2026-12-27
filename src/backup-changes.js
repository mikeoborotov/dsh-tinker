// Compare the values that will actually be replaced. Metadata and directory titles
// are not settings. An unreadable section is different from an empty one.
export function backupChanges(current, next, workspaces, sessions) {
  const groups = { settings: [], icons: [], profile: [], flags: [] };
  const features = data => ({ ...data.settings?.features, profileFeature: data.profile?.enabled });
  const from = features(current), to = features(next);
  for (const key of ['workspaces', 'profileFeature', 'branding', 'composer', 'sessions', 'unread']) {
    if (from[key] !== to[key]) groups.settings.push({ key, before: from[key], after: to[key] });
  }
  for (const key of ['name', 'image']) {
    const before = current.profile?.[key], after = next.profile[key];
    if (before !== after) groups.profile.push({ key, before, after });
  }

  const titles = new Map(workspaces.map(item => [item.workspaceId, item.title]));
  function compareEntries(group, previous, incoming) {
    for (const key of new Set([...Object.keys(incoming), ...Object.keys(previous ?? {})])) {
      const before = previous && (Object.hasOwn(previous, key) ? previous[key] : null);
      const after = Object.hasOwn(incoming, key) ? incoming[key] : null;
      if (before === after || (before && after && group === 'icons' && sameIcon(before, after))) continue;
      const missing = group === 'icons' ? !titles.has(key) : !Object.hasOwn(sessions, key);
      const title = missing ? null : group === 'icons' ? titles.get(key) : sessions[key]?.title;
      groups[group].push({ key, before, after, missing, title: title?.trim() || null });
    }
  }
  compareEntries('icons', current.settings?.appearances, next.settings.appearances);
  compareEntries('flags', current.flags?.unread, next.flags.unread);
  const damaged = { icons: !current.settings, profile: !current.profile, flags: !current.flags };
  const hasMissing = group => groups[group].some(row => row.missing);
  const savesMissing = group => groups[group].some(row => row.missing && row.after);
  return {
    groups, damaged,
    same: !Object.values(damaged).some(Boolean) && Object.values(groups).every(rows => !rows.length),
    missing: hasMissing('icons') || hasMissing('flags'),
    savesMissing: savesMissing('icons') || savesMissing('flags'),
  };
}

function sameIcon(a, b) {
  if (a.kind !== b.kind) return false;
  if (a.kind === 'icon') return a.icon === b.icon && a.color === b.color;
  return a.kind === 'emoji' ? a.emoji === b.emoji : a.data === b.data;
}
