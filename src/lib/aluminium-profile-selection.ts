import type { AluminiumCompanyItem } from './api/aluminium';

// Supplier catalogues use D26-A, D-26A and D 26 A for the same code.
export const profileCode = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '');

export function profileNameOptions(items: AluminiumCompanyItem[]) {
  const names = new Map<string, string>();
  for (const item of items) {
    const code = profileCode(item.profileName);
    if (!names.has(code)) names.set(code, item.profileName);
  }
  return [...names].map(([code, name]) => ({ code, name }))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}

// Outer bottom (sill) sections used in the Pakistani market are the D-26
// family (D-26, D-26A, D 26 Heavy...). Names come from uploaded company items,
// so match on the normalised prefix rather than a fixed list.
export const OUTER_BOTTOM_PREFIXES = ['d26'];
export const isOuterBottomCode = (code: string) => OUTER_BOTTOM_PREFIXES.some((prefix) => code.startsWith(prefix));
