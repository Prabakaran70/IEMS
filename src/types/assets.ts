export const AssetCategory = {
  LAPTOP: "LAPTOP",
  DESKTOP: "DESKTOP",
  MONITOR: "MONITOR",
  PRINTER: "PRINTER",
  SERVER: "SERVER",
  NETWORK: "NETWORK",
  PROJECTOR: "PROJECTOR",
  UPS: "UPS",
  MOBILE: "MOBILE",
  ACCESSORY: "ACCESSORY",
  OTHER: "OTHER",
} as const;
export type AssetCategory = (typeof AssetCategory)[keyof typeof AssetCategory];

export const AssetStatus = {
  AVAILABLE: "AVAILABLE",
  RESERVED: "RESERVED",
  ASSIGNED: "ASSIGNED",
  UNDER_MAINTENANCE: "UNDER_MAINTENANCE",
  DAMAGED: "DAMAGED",
  LOST: "LOST",
  RETIRED: "RETIRED",
} as const;
export type AssetStatus = (typeof AssetStatus)[keyof typeof AssetStatus];

export const AssetTicketStage = {
  PENDING_L1: "PENDING_L1",
  PENDING_L2: "PENDING_L2",
  READY_FOR_PAYMENT: "READY_FOR_PAYMENT",
  PAID: "PAID",
  DELIVERED: "DELIVERED",
  REJECTED: "REJECTED",
} as const;
export type AssetTicketStage = (typeof AssetTicketStage)[keyof typeof AssetTicketStage];

export const AssetPaymentStatus = {
  PENDING: "PENDING",
  APPROVED: "APPROVED",
  HOLD: "HOLD",
  REJECTED: "REJECTED",
  PAID: "PAID",
} as const;
export type AssetPaymentStatus = (typeof AssetPaymentStatus)[keyof typeof AssetPaymentStatus];

export const AssetLocationType = {
  HEAD_OFFICE: "HEAD_OFFICE",
  BRANCH: "BRANCH",
  BACK_OFFICE: "BACK_OFFICE",
  ADMINISTRATIVE: "ADMINISTRATIVE",
  CHENNAI_OFFICE: "CHENNAI_OFFICE",
  OTHER: "OTHER",
} as const;
export type AssetLocationType = (typeof AssetLocationType)[keyof typeof AssetLocationType];

export const AssetDeliveryStatus = {
  RECEIVED: "RECEIVED",
  MOVED: "MOVED",
  UNMOVED: "UNMOVED",
} as const;
export type AssetDeliveryStatus = (typeof AssetDeliveryStatus)[keyof typeof AssetDeliveryStatus];

export const AssetStockStatus = {
  IN_STOCK: "IN_STOCK",
  ALLOCATED: "ALLOCATED",
  UNDER_REPAIR: "UNDER_REPAIR",
  SCRAPPED: "SCRAPPED",
} as const;
export type AssetStockStatus = (typeof AssetStockStatus)[keyof typeof AssetStockStatus];

export const AssetSource = {
  NEW_PURCHASE: "NEW_PURCHASE",
  EXISTING_STOCK_ADD: "EXISTING_STOCK_ADD",
} as const;
export type AssetSource = (typeof AssetSource)[keyof typeof AssetSource];
