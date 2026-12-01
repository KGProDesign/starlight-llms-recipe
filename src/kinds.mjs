// Page kinds (for example Start here, How-to guides, Reference, Explanations): every page declares one, and the
// nav group that lists it must be of the same kind. Kinds, groups and pages are inputs.

/**
 * @param o.pages  [{ slug, kind }]
 * @param o.groups [{ kind, label?, items: [slug] }]
 * @param o.kinds  [{ id }]
 * @returns problems, one string each (empty when fine)
 */
export function checkKinds({ pages, groups, kinds }) {
  const ids = new Set(kinds.map((k) => k.id));
  const problems = [];
  for (const g of groups) {
    if (!ids.has(g.kind)) problems.push(`group ${g.label ?? g.items[0]}: unknown kind ${g.kind}`);
  }
  const groupKind = new Map();
  for (const g of groups) for (const s of g.items) groupKind.set(s, g.kind);
  for (const p of pages) {
    if (!p.kind) {
      problems.push(`${p.slug}: no kind`);
      continue;
    }
    if (!ids.has(p.kind)) {
      problems.push(`${p.slug}: unknown kind ${p.kind}`);
      continue;
    }
    const gk = groupKind.get(p.slug);
    if (gk && gk !== p.kind) problems.push(`${p.slug}: kind ${p.kind} but listed under ${gk}`);
  }
  return problems;
}
