export type TmcDraft = {
  id: string;
  nomenclatureId: string | null;
  name: string;
  invNo: string;
  unit: string;
  qty: string;
  note: string;
  standardQty?: number;
  deviationPercent?: number;
  estimatedCost?: number;
  avgPrice?: number;
  warning?: string;
};

export type RepairDraft = {
  id: string;
  workTypeId: string;
  kind: string;
  rows: TmcDraft[];
};

export type WorkOrderTab = "open" | "pending" | "in_progress" | "completed" | "cancelled";

