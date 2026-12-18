export type Consultation = {
  id: number;
  name: string;
  surname: string;
  email: string;
  phoneNumber: string;
  idNumber?: string;
  reason: string;
  date: string;
  time: string;
  topic?: string;
  visitType?: "clinic" | "video";
  status?: "pending" | "confirmed" | "completed" | "cancelled";
  createdAtUtc: string;
  updatedAtUtc?: string;
};

export type OrderItem = {
  orderItemId: number;
  productId: number;
  productName: string;
  quantity: number;
  unitPrice: number;
  color?: string;
  size?: string;
};

export type Order = {
  orderId: number;
  userId: number;
  customerName: string;
  customerEmail: string;
  totalPrice: number;
  createdAtUtc: string;
  items: OrderItem[];
};

export type Blog = {
  id: string;
  title: string;
  excerpt: string;
  category: string;
  author: string;
  readTime: string;
  content: string;
  tags: string[];
  status: "draft" | "published";
  featured?: boolean;
  coverImage?: string;
};

export type Product = {
  id: number;
  name: string;
  description: string;
  price: number;
  imageUrl: string;
  sizes: string[];
  colors: string[];
  // Present only when the backend runs on Oracle
  stock?: number;
  reorderLevel?: number;
};

// Data returned by GET /api/Reports/admin/summary
export type ReportsSummary = {
  engine: { name: "Oracle" | "SQLite"; version: string };
  salesReport: Array<{
    salesRank: number;
    productId: number | null;
    productName: string;
    unitsSold: number;
    orderCount: number;
    revenue: number;
  }>;
  salesGeneratedAt: string | null;
  loyalty: Array<{
    userId: number;
    customerName: string;
    email: string;
    totalSpent: number;
    loyaltyTier: "New" | "Bronze" | "Silver" | "Gold";
  }>;
  inventory: Array<{
    productId: number;
    productName: string;
    price: number;
    stock: number | null;
    reorderLevel: number | null;
  }>;
  stockAlerts: Array<{
    alertId: number;
    productName: string;
    stockLevel: number;
    reorderLevel: number;
    alertStatus: "Open" | "Resolved";
    createdAt: string | null;
    resolvedAt: string | null;
  }>;
  priceHistory: Array<{
    historyId: number;
    productName: string;
    oldPrice: number;
    newPrice: number;
    changedAt: string | null;
    changedBy: string;
  }>;
  auditLog: Array<{
    auditId: number;
    tableName: string;
    action: string;
    recordId: number | null;
    details: string;
    loggedAt: string | null;
  }>;
};

// Row of GET /api/Nutrition/admin/weekly (SP_WEEKLY_NUTRITION_REPORT)
export type WeeklyNutritionRow = {
  userId: number;
  customerName: string;
  goal: string;
  weekStart: string;
  weekEnd: string;
  daysLogged: number;
  daysOnTarget: number;
  adherencePct: number;
  avgCalories: number;
  avgCarbs: number;
  avgSugar: number;
  alertCount: number;
  recommendation: string;
  generatedAt: string | null;
};

export type CalculatorField = {
  name: string;
  label: string;
  type: "number" | "select" | "boolean";
  unit: string;
  placeholder: string;
  defaultValue: string;
  options: Array<{
    label: string;
    value: string;
  }>;
};

export type CalculatorApiField = {
  name: string;
  label: string;
  type?: "number" | "select" | "boolean";
  unit?: string;
  placeholder?: string;
  defaultValue?: number | null;
  options?: Array<{
    label: string;
    value: number;
  }>;
};

export type Calculator = {
  id: number;
  slug: string;
  title: string;
  short: string;
  category: string;
  description?: string;
  fields: CalculatorApiField[];
  formula: string;
  resultLabel: string;
  status: "draft" | "published";
};

export type BlogFormState = {
  title: string;
  excerpt: string;
  category: string;
  author: string;
  readTime: string;
  content: string;
  tags: string;
  status: "draft" | "published";
  featured: boolean;
  coverImage: string;
};

export type ProductFormState = {
  name: string;
  description: string;
  price: string;
  imageUrl: string;
  sizes: string;
  colors: string;
};

export type CalculatorFormState = {
  title: string;
  slug: string;
  short: string;
  category: string;
  description: string;
  resultLabel: string;
  status: "draft" | "published";
  formula: string;
  fields: CalculatorField[];
};

export const calculatorCategoryOptions = [
  "Diabetes",
  "Fracture Risk",
  "Metabolic Syndrome",
  "Osteoporosis",
  "General",
] as const;

export const createEmptyCalculatorField = (): CalculatorField => ({
  name: "",
  label: "",
  type: "number",
  unit: "",
  placeholder: "",
  defaultValue: "",
  options: [],
});
