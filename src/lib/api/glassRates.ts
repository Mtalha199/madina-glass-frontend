import apiClient from "./config";

/** One glass in the rate list: rate and polish rate are per sq ft. */
export interface GlassRate {
  id: number;
  glassType: "CLEAR" | "COLORED" | "MIRROR" | string;
  thickness: string;
  shade: string;
  rate: number;
  polishRate: number;
  updatedAt?: string;
}

export interface GlassRateInput {
  glassType: string;
  thickness: string;
  shade?: string;
  rate: number;
  polishRate?: number;
}

/** A Cash & Bank account of the open branch, for money taken on a bill. */
export interface PaymentAccount {
  id: number;
  name: string;
  kind: "CASH" | "BANK" | "OTHER" | string;
  isDefault: boolean;
}

const unwrap = <T,>(response: { data: any }): T => (response.data && typeof response.data === "object" && "data" in response.data ? response.data.data : response.data) as T;

export const glassRatesApi = {
  list: async () => unwrap<GlassRate[]>(await apiClient.get("/glass-rates")),
  create: async (data: GlassRateInput) => unwrap<GlassRate>(await apiClient.post("/glass-rates", data)),
  update: async (id: number, data: Partial<GlassRateInput>) => unwrap<GlassRate>(await apiClient.patch(`/glass-rates/${id}`, data)),
  remove: async (id: number) => unwrap<{ id: number; deleted: boolean }>(await apiClient.delete(`/glass-rates/${id}`)),
  fillStandard: async () => unwrap<{ added: number; rates: GlassRate[] }>(await apiClient.post("/glass-rates/fill-standard")),
  paymentAccounts: async () => unwrap<PaymentAccount[]>(await apiClient.get("/invoices/payment-accounts")),
};
