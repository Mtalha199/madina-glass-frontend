import apiClient from "./config";

export interface AluminiumBranch {
  id: number;
  name: string;
  address?: string | null;
  code: string;
}

export interface AluminiumPriceItem {
  id: number;
  branchId?: number | null;
  type: string;
  length: string;
  unit: string;
  purchaseRate: number;
  saleRate: number;
  isActive: boolean;
  branch?: AluminiumBranch | null;
}

export interface AluminiumStockEntry {
  id: number;
  branchId: number;
  priceItemId: number;
  source: string;
  quantity: number;
  remainingQuantity: number;
  reference?: string | null;
  notes?: string | null;
  createdAt: string;
  branch?: AluminiumBranch;
  priceItem?: AluminiumPriceItem;
  companyItemId?: number | null;
  companyProfileName?: string | null;
  companyThickness?: string | null;
  companyFinish?: string | null;
  companyName?: string | null;
}

export interface AluminiumInvoiceLine {
  id?: number;
  priceItemId?: number;
  quantity: number;
  rate: number;
  length: string;
  type: string;
  value?: number;
  priceItem?: AluminiumPriceItem;
}

export interface AluminiumInvoice {
  id: number;
  invoiceNumber: string;
  branchId: number;
  customerId?: number | null;
  customerName: string;
  customerPhone: string;
  customerAddress?: string | null;
  invoiceType: "CUSTOMER" | "LABOUR";
  remarks?: string | null;
  discount: number;
  carriage: number;
  /** Extra charges (bills made before they existed have 0 or none). */
  hardware?: number;
  labour?: number;
  glassCharge?: number;
  rent?: number;
  paidAmount: number;
  billValue: number;
  balance: number;
  status: string;
  createdAt: string;
  branch?: AluminiumBranch;
  items?: AluminiumInvoiceLine[];
}

export interface AluminiumCompany {
  id: number;
  name: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AluminiumCompanyItem {
  id: number;
  companyId: number;
  profileName: string;
  thickness: string;
  type: string;
  amount: number;
  barLengthFeet?: number | null;
  createdAt?: string;
  updatedAt?: string;
  company?: AluminiumCompany;
}
export type ProfileRole = 'outerLeft' | 'outerRight' | 'outerTop' | 'outerBottom' | 'outerWidth' | 'outerHeight' | 'palaTop' | 'palaLeft' | 'palaRight' | 'palaBottom' | 'pala23' | 'pala28' | 'divider' | 'jali' | 'jaliTop' | 'jaliSide';
export interface WindowCalculationConfig {
  palaHeightAdjustmentInches?: number;
  palaWidthAdjustmentInches?: number;
  outerAdjustmentInches?: number;
  rateBasis: 'PER_FOOT' | 'PER_BAR'; stockLengthUnit: 'ft' | 'in' | 'mm'; standardBarInches?: number; kerfInches: number;
  rules: Array<{ role: ProfileRole; drawing: 'two-pala' | 'fixed' | 'door'; axis: 'width' | 'height' | 'palaWidth' | 'palaHeight' | 'jaliWidth' | 'jaliHeight'; multiplier: number; offset: number; pieces: number }>;
}
export interface AluminiumWindowType { id: number; name: string; description?: string | null; calculationConfig?: WindowCalculationConfig | null; }

export interface QuotationSettings {
  windowTypeId?: number;
  companyId?: number;
  aluminiumColor: string; colorCode: string; aluminiumGauge: string;
  glassColor: string; glassGauge: string; glass2Color: string; glass2Gauge: string;
  pricingSize: 'ACTUAL' | 'STANDARD';
  profiles: Partial<Record<ProfileRole, number>>;
}

// Common glass options in the Pakistani market; any other value can be typed.
export const GLASS_COLORS = ['Clear', 'Green Reflective', 'Blue Reflective', 'Grey Reflective', 'Bronze Reflective', 'Black Reflective', 'Golden Reflective', 'Smoke Grey', 'Bronze Tinted', 'Frosted', 'Mirror'];
export const GLASS_GAUGES = ['4mm', '5mm', '6mm', '8mm', '10mm', '12mm'];

export const aluminiumApi = {
  getQuotationSettings: async (): Promise<QuotationSettings> => { const res = (await apiClient.get('/aluminium/quotation-settings')).data; return res?.data || res; },
  saveQuotationSettings: async (data: QuotationSettings): Promise<QuotationSettings> => { const res = (await apiClient.put('/aluminium/quotation-settings', data)).data; return res?.data || res; },
  getQuotations: async () => (await apiClient.get('/aluminium/quotations')).data,
  previewQuotation: async (data: unknown) => (await apiClient.post('/aluminium/quotations/preview', data)).data,
  saveQuotation: async (data: unknown, id?: number) => id
    ? (await apiClient.patch(`/aluminium/quotations/${id}`, data)).data
    : (await apiClient.post('/aluminium/quotations', data)).data,
  deleteQuotation: async (id: number) => (await apiClient.delete(`/aluminium/quotations/${id}`)).data,
  convertQuotation: async (id: number, allowShortage = false) => (await apiClient.post(`/aluminium/quotations/${id}/convert`, { allowShortage })).data,
  getWindowTypes: async () => (await apiClient.get("/aluminium/window-types")).data,
  getWindowType: async (id: number) => (await apiClient.get(`/aluminium/window-types/${id}`)).data,
  updateWindowTypeRules: async (id: number, calculationConfig: WindowCalculationConfig) =>
    (await apiClient.patch(`/aluminium/window-types/${id}/rules`, { calculationConfig })).data,
  createWindowType: async (data: { name: string; description?: string; calculationConfig?: WindowCalculationConfig }) => (await apiClient.post("/aluminium/window-types", data)).data,
  updateWindowType: async (id: number, data: { name: string; description?: string; calculationConfig?: WindowCalculationConfig }) => (await apiClient.patch(`/aluminium/window-types/${id}`, data)).data,
  deleteWindowType: async (id: number) => (await apiClient.delete(`/aluminium/window-types/${id}`)).data,
  getCompanies: async () => (await apiClient.get("/aluminium/companies")).data,
  getCompany: async (id: number) => (await apiClient.get(`/aluminium/companies/${id}`)).data,
  createCompany: async (data: { name: string }) => (await apiClient.post("/aluminium/companies", data)).data,
  updateCompany: async (id: number, data: { name?: string }) => (await apiClient.patch(`/aluminium/companies/${id}`, data)).data,
  deleteCompany: async (id: number) => (await apiClient.delete(`/aluminium/companies/${id}`)).data,
  getCompanyItems: async (companyId: number) => (await apiClient.get(`/aluminium/companies/${companyId}/items`)).data,
  createCompanyItem: async (companyId: number, data: { profileName: string; thickness: string; type: string; amount: number; barLengthFeet?: number | null }) =>
    (await apiClient.post(`/aluminium/companies/${companyId}/items`, data)).data,
  seedCompanyItems: async (
    companyId: number,
    items: Array<{ profileName: string; thickness: string; type: string; amount: number }>
  ) => (await apiClient.post(`/aluminium/companies/${companyId}/items/bulk`, { items })).data,
  updateCompanyItem: async (id: number, data: { profileName?: string; thickness?: string; type?: string; amount?: number; barLengthFeet?: number | null }) =>
    (await apiClient.patch(`/aluminium/company-items/${id}`, data)).data,
  deleteCompanyItem: async (id: number) => (await apiClient.delete(`/aluminium/company-items/${id}`)).data,
  deleteCompanyItems: async (companyId: number) => (await apiClient.delete(`/aluminium/companies/${companyId}/items`)).data,
  getPriceList: async () => (await apiClient.get("/aluminium/price-list")).data,
  createPriceItem: async (data: Partial<AluminiumPriceItem> & { type: string; length: string; purchaseRate: number; saleRate: number }) =>
    (await apiClient.post("/aluminium/price-list", data)).data,
  seedPriceList: async (items: Array<{ type: string; length: string; unit?: string; purchaseRate: number; saleRate: number; isActive?: boolean }>) =>
    (await apiClient.post("/aluminium/price-list/seed", { items })).data,
  getStock: async () => (await apiClient.get("/aluminium/stock")).data,
  addStock: async (data: {
    companyId?: number;
    companyItemId?: number;
    priceItemId?: number;
    type: string;
    length: string;
    unit?: string;
    quantity: number;
    purchaseRate?: number;
    saleRate?: number;
    reference?: string;
    notes?: string;
  }) => (await apiClient.post("/aluminium/stock", data)).data,
  deleteStock: async (id: number) => (await apiClient.delete(`/aluminium/stock/${id}`)).data,
  calculateMaterials: async (data: {
    companyId: number;
    windowType: string;
    width?: number;
    height?: number;
    items: Array<{ companyItemId: number; quantity: number }>;
  }) => (await apiClient.post("/aluminium/material-calculator", data)).data,
  getInvoices: async () => (await apiClient.get("/aluminium/invoices")).data,
  getInvoiceById: async (id: number) => (await apiClient.get(`/aluminium/invoices/${id}`)).data,
  createInvoice: async (data: {
    customerId?: number;
    customerName: string;
    customerPhone: string;
    customerAddress?: string;
    invoiceType?: "CUSTOMER" | "LABOUR";
    remarks?: string;
    discount?: number;
    carriage?: number;
    paidAmount?: number;
    items: Array<{ priceItemId?: number; type: string; length: string; quantity: number; rate: number }>;
  }) => (await apiClient.post("/aluminium/invoices", data)).data,
};
