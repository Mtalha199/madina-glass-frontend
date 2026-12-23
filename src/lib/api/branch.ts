import apiClient from "./config";
import type { RoznamchaBook } from "./roznamcha";

/** Branches are the Roznamchas: glass, aluminium and customer records are kept per branch. */

export type Branch = RoznamchaBook;

export interface OldRecordsCounts {
  glassInvoices: number;
  glassEstimates: number;
  aluminiumInvoices: number;
  aluminiumQuotations: number;
  stockEntries: number;
  customerPayments: number;
  customerRefunds: number;
  ledgerCloses?: number;
}

export interface OldRecordsStatus {
  mainBook: { id: number; name: string };
  /** Set once the old records were moved. */
  moved: { roznamchaId: number; name: string; at: string; adminId: number; counts: OldRecordsCounts } | null;
  /** What is in the main Roznamcha now. */
  counts: OldRecordsCounts;
}

const unwrap = <T,>(response: { data: any }): T => (response.data && "data" in response.data ? response.data.data : response.data) as T;

export const branchApi = {
  mine: async () => unwrap<{ canManage: boolean; books: Branch[] }>(await apiClient.get("/branches/mine")),
  oldRecords: async () => unwrap<OldRecordsStatus>(await apiClient.get("/branches/old-records")),
  moveOldRecords: async (roznamchaId: number) => unwrap<OldRecordsStatus>(await apiClient.post("/branches/old-records/move", { roznamchaId })),
};
