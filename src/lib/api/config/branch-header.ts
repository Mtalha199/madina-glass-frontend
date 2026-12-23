/**
 * The branch (Roznamcha) the app has open. Every request carries it in
 * X-Roznamcha-Id; the server checks the user may use it and only ever
 * returns that branch's records. Set by BranchProvider.
 */
let activeBranchId: number | null = null;

export function setActiveBranchId(id: number | null) {
  activeBranchId = id;
}

export function getActiveBranchId() {
  return activeBranchId;
}
