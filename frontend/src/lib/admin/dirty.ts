/** RHF `dirtyFields` (ichma-ich obyekt/massiv, barglar `true`) bo'yicha: daraxtda biror `true` bormi. */
function hasDirtyLeaf(node: unknown): boolean {
  if (node === true) return true;
  if (Array.isArray(node)) return node.some(hasDirtyLeaf);
  if (node && typeof node === "object") return Object.values(node).some(hasDirtyLeaf);
  return false;
}

function at(tree: object, path: string): unknown {
  return path
    .split(".")
    .reduce<unknown>(
      (node, key) =>
        node && typeof node === "object" ? (node as Record<string, unknown>)[key] : undefined,
      tree,
    );
}

/**
 * Nechta maydon guruhi o'zgargan («3 ta o'zgarish saqlanmagan»): guruh — bir nechta maydon
 * yo'li (nuqtali, masalan `details.chapters`), ulardan biri o'zgargan bo'lsa guruh sanaladi.
 */
export function countDirtyGroups(
  dirtyFields: object,
  groups: Record<string, readonly string[]>,
): number {
  return Object.values(groups).filter((paths) =>
    paths.some((path) => hasDirtyLeaf(at(dirtyFields, path))),
  ).length;
}
