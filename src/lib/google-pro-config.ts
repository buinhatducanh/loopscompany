export const GOOGLE_PRO_ORDER_TYPE = "google_pro_18m" as const;

export interface GoogleProConfig {
  price: number;
  originalPrice: number;
  durationMonths: number;
  storageGb: number;
  bankId: string; // Mã ngân hàng VietQR (VD: MB, VCB, TCB, VPB, TPB, ACB)
  bankName: string;
  accountNumber: string;
  accountName: string;
  defaultActivationLink: string;
  zaloSupport: string;
  hotline: string;
  adVideoUrl: string;
  adVideoLocalUrl: string;
  adPosterUrl: string;
}

export interface AiProPublicConfig {
  price: number;
  originalPrice: number;
  durationMonths: number;
  storageGb: number;
  bankId: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
  zaloSupport: string;
  hotline: string;
}

export interface AiProAdminConfig extends AiProPublicConfig {
  defaultActivationLink: string;
  autoAssignSlot: boolean;
  webhookSecret: string;
}

export interface AiProFamilyGroup {
  id: string;
  name: string;
  ownerEmail: string;
  inviteLink: string;
  maxSlots: number;
  active: boolean;
  notes?: string;
  createdAt: string;
}

export interface AiProSettingsPayload {
  config: AiProAdminConfig;
  familyGroups: AiProFamilyGroup[];
}

export type AiProOrderStatus = "pending" | "paid" | "completed" | "processing" | "cancelled";

export const AI_PRO_STATUS_META: Record<
  AiProOrderStatus,
  { label: string; shortLabel: string; badgeClass: string; badgeLightClass: string }
> = {
  pending: {
    label: "Chờ thanh toán",
    shortLabel: "Chờ TT",
    badgeClass: "bg-amber-500/15 text-amber-300 border border-amber-500/30",
    badgeLightClass: "bg-amber-50 text-amber-700 border border-amber-200",
  },
  paid: {
    label: "Đã thanh toán (VietQR)",
    shortLabel: "Đã thanh toán",
    badgeClass: "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold",
    badgeLightClass: "bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold",
  },
  processing: {
    label: "Đang xử lý kích hoạt",
    shortLabel: "Đang xử lý",
    badgeClass: "bg-purple-500/20 text-purple-300 border border-purple-500/30",
    badgeLightClass: "bg-purple-50 text-purple-700 border border-purple-200",
  },
  completed: {
    label: "Đã kích hoạt 5TB",
    shortLabel: "Đã kích hoạt",
    badgeClass: "bg-sky-500/20 text-sky-300 border border-sky-500/30",
    badgeLightClass: "bg-sky-50 text-sky-700 border border-sky-200",
  },
  cancelled: {
    label: "Đã hủy",
    shortLabel: "Đã hủy",
    badgeClass: "bg-white/5 text-white/50 border border-white/10",
    badgeLightClass: "bg-gray-100 text-gray-500 border border-gray-200",
  },
};

export function getAiProStatusMeta(status: string) {
  return (
    AI_PRO_STATUS_META[status as AiProOrderStatus] || AI_PRO_STATUS_META.pending
  );
}

export function computeExpiryDateIso(startIso: string, durationMonths = 18): string {
  const parsed = new Date(startIso);
  const base = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  const expiry = new Date(base);
  expiry.setMonth(expiry.getMonth() + Math.max(1, Math.round(durationMonths)));
  return expiry.toISOString();
}

export interface AiProLifecycleInfo {
  paidAt: string | null;
  activatedAt: string | null;
  expiresAt: string | null;
  daysRemaining: number | null;
  lifecycleState: "active" | "expiring_soon" | "expired" | "unactivated" | "cancelled";
}

export function getAiProLifecycle(
  details: Record<string, unknown> | null | undefined,
  status: string,
  fallbackCreatedAt?: string | Date
): AiProLifecycleInfo {
  const d = details || {};
  const paidAt = typeof d.paidAt === "string" && d.paidAt ? d.paidAt : null;
  const activatedAt =
    typeof d.activatedAt === "string" && d.activatedAt
      ? d.activatedAt
      : status === "completed" || status === "paid"
      ? paidAt || (fallbackCreatedAt ? new Date(fallbackCreatedAt).toISOString() : null)
      : null;

  const durationMonths = Number(d.durationMonths || GOOGLE_PRO_CONFIG.durationMonths || 18);
  let expiresAt = typeof d.expiresAt === "string" && d.expiresAt ? d.expiresAt : null;
  if (!expiresAt && (status === "paid" || status === "completed") && activatedAt) {
    expiresAt = computeExpiryDateIso(activatedAt, durationMonths);
  }

  if (status === "cancelled") {
    return { paidAt, activatedAt, expiresAt, daysRemaining: null, lifecycleState: "cancelled" };
  }

  if (status !== "paid" && status !== "completed") {
    return { paidAt, activatedAt, expiresAt, daysRemaining: null, lifecycleState: "unactivated" };
  }

  if (!expiresAt) {
    return { paidAt, activatedAt, expiresAt: null, daysRemaining: null, lifecycleState: "active" };
  }

  const diffMs = new Date(expiresAt).getTime() - Date.now();
  const daysRemaining = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  if (daysRemaining <= 0) {
    return { paidAt, activatedAt, expiresAt, daysRemaining, lifecycleState: "expired" };
  }
  if (daysRemaining <= 30) {
    return { paidAt, activatedAt, expiresAt, daysRemaining, lifecycleState: "expiring_soon" };
  }
  return { paidAt, activatedAt, expiresAt, daysRemaining, lifecycleState: "active" };
}

export const GOOGLE_PRO_MEDIA = {
  // 1. BANNER VIDEO (Woman advertising Google Gemini Pro)
  banner: {
    videoUrl: "https://res.cloudinary.com/dhlmvawmi/video/upload/f_auto,q_auto/v1791971694/loop_ads/google_pro_banner_advertising.mp4",
    videoLocalUrl: "/videos/Woman_advertising_Google_Gemini_Pro.mp4",
    posterUrl: "/img/woman_office_google_pro.jpg",
  },

  // 2. CARD ADS SPOTLIGHT VIDEO (Woman holding smartphone showing ad)
  cardSpotlight: {
    videoUrl: "https://res.cloudinary.com/dhlmvawmi/video/upload/f_auto,q_auto/v1791969423/loop_ads/google_pro_holding_smartphone.mp4",
    videoLocalUrl: "/videos/Woman_holding_smartphone_showing_ad.mp4",
    posterUrl: "/img/ads-google-pro-stopped.jpg",
  },

  // Default / Backwards compatibility
  videoUrl: "https://res.cloudinary.com/dhlmvawmi/video/upload/f_auto,q_auto/v1791969423/loop_ads/google_pro_holding_smartphone.mp4",
  videoLocalUrl: "/videos/Woman_holding_smartphone_showing_ad.mp4",
  posterUrl: "/img/ads-google-pro-stopped.jpg",
};

export const GOOGLE_PRO_CONFIG: GoogleProConfig = {
  price: 299000,
  originalPrice: 1850000,
  durationMonths: 18,
  storageGb: 5000,
  bankId: process.env.NEXT_PUBLIC_GOOGLE_PRO_BANK_ID || "TCB",
  bankName: process.env.NEXT_PUBLIC_GOOGLE_PRO_BANK_NAME || "Techcombank",
  accountNumber: process.env.NEXT_PUBLIC_GOOGLE_PRO_ACCOUNT_NO || "3378443602",
  accountName: process.env.NEXT_PUBLIC_GOOGLE_PRO_ACCOUNT_NAME || "BUI NHAT DUC ANH",
  defaultActivationLink: process.env.NEXT_PUBLIC_GOOGLE_PRO_ACTIVATION_LINK || "https://one.google.com/family/join?token=ACTIVE_LOOP_GOOGLE_PRO_18M",
  zaloSupport: process.env.NEXT_PUBLIC_GOOGLE_PRO_ZALO || "https://zalo.me/0378443602",
  hotline: process.env.NEXT_PUBLIC_GOOGLE_PRO_HOTLINE || "0378 443 602",
  adVideoUrl: GOOGLE_PRO_MEDIA.videoUrl,
  adVideoLocalUrl: GOOGLE_PRO_MEDIA.videoLocalUrl,
  adPosterUrl: GOOGLE_PRO_MEDIA.posterUrl,
};

export function generateOrderCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let random = "";
  for (let i = 0; i < 4; i++) {
    random += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `GG18M-${random}`;
}

export function getVietQrUrl(
  bankId: string,
  accountNo: string,
  accountName: string,
  amount: number,
  orderCode: string
): string {
  const cleanBank = encodeURIComponent(bankId.trim());
  const cleanAcc = encodeURIComponent(accountNo.trim());
  const memo = encodeURIComponent(`GGPRO ${orderCode}`);
  const name = encodeURIComponent(accountName.trim());
  return `https://img.vietqr.io/image/${cleanBank}-${cleanAcc}-compact2.png?amount=${amount}&addInfo=${memo}&accountName=${name}`;
}
