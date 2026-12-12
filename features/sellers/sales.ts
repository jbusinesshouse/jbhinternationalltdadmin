export type SellerSalesRow = {
  seller: {
    id: string;
    full_name: string | null;
    store_name: string | null;
    store_type: string | null;
    phone: string | null;
    status: string | null;
  };
  orders: { total: number; completed: number; cancelled: number; active: number };
  itemsSold: number;
  earned: number;
  serviceCharge: number;
  buyerTotal: number;
  lastOrderAt: string | null;
  money: {
    withdrawn: number;
    withdrawable: number;
    available: number;
    awaitingSettlement: number;
    pendingRequests: number;
  };
};

export type SellerSalesResponse = {
  period: string;
  earnedIncludesServiceCharge: boolean;
  totals: {
    sellers: number;
    orders: number;
    completedOrders: number;
    itemsSold: number;
    earned: number;
    serviceCharge: number;
    buyerTotal: number;
    withdrawn: number;
    withdrawable: number;
    awaitingSettlement: number;
    pendingRequests: number;
  };
  sellers: SellerSalesRow[];
  total: number;
};

export const PERIODS = [
  { value: "all", label: "All time" },
  { value: "today", label: "Today" },
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "90d", label: "90 days" },
  { value: "month", label: "This month" },
] as const;
