export const WASTE_CATEGORIES = [
  'Organic Waste',
  'Plastic Waste',
  'Paper Waste',
  'Metal Waste',
  'Glass Waste',
  'Electronic Waste',
] as const;

export type WasteCategory = (typeof WASTE_CATEGORIES)[number];

export type CollectionStatus =
  | 'Pending'
  | 'Scheduled'
  | 'In Progress'
  | 'Completed'
  | 'Cancelled';

export interface User {
  id: number;
  name: string;
  email: string;
  role: 'user' | 'admin';
  phone: string;
  address: string;
  status: 'active' | 'suspended';
  created_at: string;
}

export interface WasteClassification {
  id: number;
  user_id: number;
  image_data: string;
  item_name: string;
  category: WasteCategory;
  confidence: number;
  disposal_instructions: string;
  recycling_suggestions: string;
  reasoning: string;
  classifier_mode: 'gemini-ai' | 'rule-based-demo';
  estimated_weight_kg: number;
  created_at: string;
}

export interface CollectionRequest {
  id: number;
  user_id: number;
  classification_id: number | null;
  waste_category: WasteCategory;
  weight_kg: number;
  pickup_address: string;
  preferred_date: string;
  time_slot: string;
  notes: string;
  status: CollectionStatus;
  assigned_collector: string;
  created_at: string;
  updated_at: string;
  user_name?: string;
  user_email?: string;
  user_phone?: string;
}

export interface UserDashboardData {
  summary: {
    totalWasteKg: number;
    totalClassifications: number;
    totalRequests: number;
    pendingRequests: number;
    completedRequests: number;
  };
  categoryStats: Array<{
    category: WasteCategory;
    count: number;
    weightKg: number;
  }>;
  recentActivities: CollectionRequest[];
  recentClassifications: Array<{
    id: number;
    item_name: string;
    category: WasteCategory;
    confidence: number;
    classifier_mode: 'gemini-ai' | 'rule-based-demo';
    estimated_weight_kg: number;
    created_at: string;
  }>;
}

export interface AdminOverviewData {
  totals: {
    totalUsers: number;
    totalClassifications: number;
    totalRequests: number;
    pendingRequests: number;
    activeRequests: number;
    completedRequests: number;
    totalRequestedKg: number;
    totalCollectedKg: number;
    unreadMessages: number;
  };
  statusBreakdown: Array<{ status: CollectionStatus; count: number }>;
  categoryBreakdown: Array<{
    category: WasteCategory;
    requestCount: number;
    scanCount: number;
    totalKg: number;
  }>;
}

export interface AdminUserRow extends User {
  request_count: number;
  classification_count: number;
  total_weight_kg: number;
}

export interface ContactMessage {
  id: number;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: 'New' | 'Reviewed';
  created_at: string;
}

export const CATEGORY_INFO: Record<
  WasteCategory,
  {
    binColor: string;
    chartColor: string;
    iconClass: string;
    examples: string;
    disposalSummary: string;
    recyclingOutcome: string;
  }
> = {
  'Organic Waste': {
    binColor: 'Green Compost Bin',
    chartColor: '#15803D',
    iconClass: 'fa-solid fa-leaf',
    examples: 'Fruit peels, vegetable scraps, coffee grounds, yard trimmings',
    disposalSummary: 'Separate from plastics and place drained food scraps in aerated compost bins.',
    recyclingOutcome: 'Processed into agricultural compost and municipal biogas.',
  },
  'Plastic Waste': {
    binColor: 'Blue Recyclables Bin',
    chartColor: '#0284C7',
    iconClass: 'fa-solid fa-bottle-water',
    examples: 'PET water bottles, HDPE detergent jugs, clean food tubs',
    disposalSummary: 'Rinse residue, crush bottles flat, and keep caps fastened where accepted.',
    recyclingOutcome: 'Pelletized into recycled fibers, crates, and new polymer containers.',
  },
  'Paper Waste': {
    binColor: 'Yellow Paper Bin',
    chartColor: '#CA8A04',
    iconClass: 'fa-solid fa-newspaper',
    examples: 'Cardboard boxes, office paper, newspapers, paperboard cartons',
    disposalSummary: 'Keep clean and dry; flatten boxes and exclude grease-soaked food boxes.',
    recyclingOutcome: 'Re-pulped into corrugated packaging, tissue, and recycled paper.',
  },
  'Metal Waste': {
    binColor: 'Silver / Grey Metal Bin',
    chartColor: '#475569',
    iconClass: 'fa-solid fa-gears',
    examples: 'Aluminum beverage cans, steel food tins, clean foil trays',
    disposalSummary: 'Rinse cans thoroughly and keep pressurized aerosol containers separate.',
    recyclingOutcome: 'Smelted infinitely with up to 95% energy savings over virgin ore.',
  },
  'Glass Waste': {
    binColor: 'Teal Glass Bin',
    chartColor: '#0D9488',
    iconClass: 'fa-solid fa-wine-bottle',
    examples: 'Clear, green, and amber bottles, rinsed food jars',
    disposalSummary: 'Remove metal lids, rinse jars, and exclude mirrors or ceramic dishware.',
    recyclingOutcome: 'Crushed into cullet for new glass bottles and fiberglass insulation.',
  },
  'Electronic Waste': {
    binColor: 'Red Hazardous E-Waste Drop-Off',
    chartColor: '#DC2626',
    iconClass: 'fa-solid fa-microchip',
    examples: 'Smartphones, circuit boards, chargers, batteries, small appliances',
    disposalSummary: 'Never place in household trash; tape battery terminals for certified pickup.',
    recyclingOutcome: 'Recoverable copper, gold, and rare earths extracted safely.',
  },
};
