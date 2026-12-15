import apiClient from "./config";

export interface DashboardInvoice {
  source: "GLASS" | "ALUMINIUM";
  id: number;
  number: string;
  customer: string;
  date: string;
  billValue: number;
  balance: number;
  status: string;
}

/** One business on its own. Money received and dues are only combined. */
export interface BusinessSection {
  salesThisMonth: number;
  salesLastMonth: number;
  invoicesThisMonth: number;
  salesYear: number;
  invoicesYear: number;
  topCustomers: { name: string; amount: number; invoices: number }[];
  recent: DashboardInvoice[];
}

export interface BusinessDashboard {
  generatedAt: string;
  kpis: {
    salesThisMonth: number;
    salesLastMonth: number;
    receivedThisMonth: number;
    receivedLastMonth: number;
    outstanding: number;
    customersOwing: number;
    customers: number;
    invoicesThisMonth: number;
  };
  salesByMonth: { key: string; label: string; glass: number; aluminium: number; received: number }[];
  glass: BusinessSection;
  aluminium: BusinessSection;
  quotations: {
    draft: number;
    draftValue: number;
    confirmed: number;
    confirmedValue: number;
    recentDrafts: { id: number; number: string; customer: string; billValue: number; createdAt: string }[];
  };
  estimates: { open: number; openValue: number; converted: number };
  stock: {
    profiles: number;
    pieces: number;
    offcuts: number;
    value: number;
    lowStock: { name: string; company: string; detail: string; pieces: number }[];
  };
  topDues: { customerId: number; name: string; amount: number }[];
  recentSales: DashboardInvoice[];
}

export const businessDashboardApi = {
  getSummary: async (): Promise<BusinessDashboard> => {
    const res = (await apiClient.get("/dashboard/summary")).data;
    return res?.data || res;
  },
};
