import apiClient from "./config";


/** Balance from the old record. Positive: the customer owes the shop; negative: advance with the shop. */
export interface OpeningBalance {
  id: number;
  customerId: number;
  amount: number;
  asOfDate: string;
  notes: string | null;
  updatedAt: string | null;
  updatedByName: string | null;
}

export const customersApi = {
  createCustomer: async (data: { name: string; phone: string; address?: string; previousBalance?: number; asOfDate?: string; notes?: string }) => {
    const response = await apiClient.post('/customers', data);
    return response.data?.data ?? response.data;
  },
  setOpeningBalance: async (id: number, data: { amount: number; asOfDate: string; notes?: string }) => {
    const response = await apiClient.put(`/customers/${id}/opening-balance`, data);
    return response.data?.data ?? response.data;
  },
  /** Everything of the branch's customers: list, glass invoices with lines, receipts. */
  exportAll: async () => {
    const response = await apiClient.get('/customers/export');
    return response.data?.data ?? response.data;
  },
  getCustomers: async () => {
    const response = await apiClient.get('/customers');
    return response.data;
  },
  getCustomerById: async (id: number, includeArchived = false) => {
    const response = await apiClient.get(`/customers/${id}?includeArchived=${includeArchived ? "true" : "false"}`);
    return response.data;
  },
  deleteCustomer: async (id: number) => {
    const response = await apiClient.delete(`/customers/${id}`);
    return response.data;
  },
  closeLedger: async (id: number, mode: "HIDE" | "DELETE") => {
    const response = await apiClient.post(`/customers/${id}/ledger/close`, { mode });
    return response.data;
  },
};
