import { prisma } from "@/lib/prisma";
import {
  GOOGLE_PRO_CONFIG,
  GOOGLE_PRO_ORDER_TYPE,
  computeExpiryDateIso,
  generateOrderCode,
  type AiProAdminConfig,
  type AiProFamilyGroup,
  type AiProPublicConfig,
  type AiProSettingsPayload,
} from "@/lib/google-pro-config";

const AI_PRO_SETTINGS_ID = "ai_pro_settings";

const DEFAULT_ADMIN_CONFIG: AiProAdminConfig = {
  price: GOOGLE_PRO_CONFIG.price,
  originalPrice: GOOGLE_PRO_CONFIG.originalPrice,
  durationMonths: GOOGLE_PRO_CONFIG.durationMonths,
  storageGb: GOOGLE_PRO_CONFIG.storageGb,
  bankId: GOOGLE_PRO_CONFIG.bankId,
  bankName: GOOGLE_PRO_CONFIG.bankName,
  accountNumber: GOOGLE_PRO_CONFIG.accountNumber,
  accountName: GOOGLE_PRO_CONFIG.accountName,
  defaultActivationLink: GOOGLE_PRO_CONFIG.defaultActivationLink,
  zaloSupport: GOOGLE_PRO_CONFIG.zaloSupport,
  hotline: GOOGLE_PRO_CONFIG.hotline,
  autoAssignSlot: true,
  webhookSecret: "",
};

function normalizeFamilyGroup(raw: unknown): AiProFamilyGroup | null {
  if (!raw || typeof raw !== "object") return null;
  const g = raw as Record<string, unknown>;
  const id = String(g.id || "").trim();
  const name = String(g.name || "").trim();
  if (!id || !name) return null;

  return {
    id,
    name,
    ownerEmail: String(g.ownerEmail || "").trim().toLowerCase(),
    inviteLink: String(g.inviteLink || "").trim(),
    maxSlots: Math.max(1, Math.min(20, Number(g.maxSlots) || 5)),
    active: g.active !== false,
    notes: g.notes ? String(g.notes).trim() : "",
    createdAt: String(g.createdAt || new Date().toISOString()),
  };
}

export async function getAiProSettings(): Promise<AiProSettingsPayload> {
  try {
    const row = await prisma.siteSetting.findUnique({
      where: { id: AI_PRO_SETTINGS_ID },
    });

    if (!row?.config || typeof row.config !== "object") {
      return {
        config: { ...DEFAULT_ADMIN_CONFIG },
        familyGroups: [],
      };
    }

    const stored = row.config as Record<string, unknown>;
    const rawConfig = (stored.config as Record<string, unknown>) || {};
    const rawGroups = Array.isArray(stored.familyGroups) ? stored.familyGroups : [];

    const config: AiProAdminConfig = {
      price: Math.max(1000, Number(rawConfig.price) || DEFAULT_ADMIN_CONFIG.price),
      originalPrice: Math.max(
        1000,
        Number(rawConfig.originalPrice) || DEFAULT_ADMIN_CONFIG.originalPrice
      ),
      durationMonths: Math.max(
        1,
        Math.round(Number(rawConfig.durationMonths) || DEFAULT_ADMIN_CONFIG.durationMonths)
      ),
      storageGb: Math.max(100, Number(rawConfig.storageGb) || DEFAULT_ADMIN_CONFIG.storageGb),
      bankId: String(rawConfig.bankId || DEFAULT_ADMIN_CONFIG.bankId).trim(),
      bankName: String(rawConfig.bankName || DEFAULT_ADMIN_CONFIG.bankName).trim(),
      accountNumber: String(
        rawConfig.accountNumber || DEFAULT_ADMIN_CONFIG.accountNumber
      ).trim(),
      accountName: String(rawConfig.accountName || DEFAULT_ADMIN_CONFIG.accountName).trim(),
      defaultActivationLink: String(
        rawConfig.defaultActivationLink || DEFAULT_ADMIN_CONFIG.defaultActivationLink
      ).trim(),
      zaloSupport: String(rawConfig.zaloSupport || DEFAULT_ADMIN_CONFIG.zaloSupport).trim(),
      hotline: String(rawConfig.hotline || DEFAULT_ADMIN_CONFIG.hotline).trim(),
      autoAssignSlot: rawConfig.autoAssignSlot !== false,
      webhookSecret: String(rawConfig.webhookSecret || "").trim(),
    };

    const familyGroups = rawGroups
      .map(normalizeFamilyGroup)
      .filter((g): g is AiProFamilyGroup => g !== null);

    return { config, familyGroups };
  } catch (error) {
    console.error("Failed to read AI Pro settings:", error);
    return {
      config: { ...DEFAULT_ADMIN_CONFIG },
      familyGroups: [],
    };
  }
}

export async function saveAiProSettings(
  input: Partial<AiProSettingsPayload>
): Promise<AiProSettingsPayload> {
  const current = await getAiProSettings();
  const nextConfigRaw = input.config ? { ...current.config, ...input.config } : current.config;

  const nextConfig: AiProAdminConfig = {
    price: Math.max(1000, Number(nextConfigRaw.price) || DEFAULT_ADMIN_CONFIG.price),
    originalPrice: Math.max(
      1000,
      Number(nextConfigRaw.originalPrice) || DEFAULT_ADMIN_CONFIG.originalPrice
    ),
    durationMonths: Math.max(
      1,
      Math.round(Number(nextConfigRaw.durationMonths) || DEFAULT_ADMIN_CONFIG.durationMonths)
    ),
    storageGb: Math.max(100, Number(nextConfigRaw.storageGb) || DEFAULT_ADMIN_CONFIG.storageGb),
    bankId: String(nextConfigRaw.bankId || DEFAULT_ADMIN_CONFIG.bankId).trim(),
    bankName: String(nextConfigRaw.bankName || DEFAULT_ADMIN_CONFIG.bankName).trim(),
    accountNumber: String(
      nextConfigRaw.accountNumber || DEFAULT_ADMIN_CONFIG.accountNumber
    ).trim(),
    accountName: String(nextConfigRaw.accountName || DEFAULT_ADMIN_CONFIG.accountName).trim(),
    defaultActivationLink: String(
      nextConfigRaw.defaultActivationLink || DEFAULT_ADMIN_CONFIG.defaultActivationLink
    ).trim(),
    zaloSupport: String(nextConfigRaw.zaloSupport || DEFAULT_ADMIN_CONFIG.zaloSupport).trim(),
    hotline: String(nextConfigRaw.hotline || DEFAULT_ADMIN_CONFIG.hotline).trim(),
    autoAssignSlot: nextConfigRaw.autoAssignSlot !== false,
    webhookSecret: String(nextConfigRaw.webhookSecret ?? current.config.webhookSecret ?? "").trim(),
  };

  const nextGroups = Array.isArray(input.familyGroups)
    ? input.familyGroups
        .map(normalizeFamilyGroup)
        .filter((g): g is AiProFamilyGroup => g !== null)
    : current.familyGroups;

  const payload: AiProSettingsPayload = {
    config: nextConfig,
    familyGroups: nextGroups,
  };

  await prisma.siteSetting.upsert({
    where: { id: AI_PRO_SETTINGS_ID },
    create: { id: AI_PRO_SETTINGS_ID, config: payload as unknown as object },
    update: { config: payload as unknown as object },
  });

  return payload;
}

export function toPublicGoogleProConfig(config: AiProAdminConfig): AiProPublicConfig {
  return {
    price: config.price,
    originalPrice: config.originalPrice,
    durationMonths: config.durationMonths,
    storageGb: config.storageGb,
    bankId: config.bankId,
    bankName: config.bankName,
    accountNumber: config.accountNumber,
    accountName: config.accountName,
    zaloSupport: config.zaloSupport,
    hotline: config.hotline,
  };
}

export function computeFamilySlotUsage(
  familyGroups: AiProFamilyGroup[],
  orders: Array<{ status: string; details: unknown }>
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const g of familyGroups) {
    counts[g.id] = 0;
  }

  for (const order of orders) {
    if (order.status !== "paid" && order.status !== "completed" && order.status !== "processing") {
      continue;
    }
    const details = (order.details as Record<string, unknown>) || {};
    const groupId = typeof details.familyGroupId === "string" ? details.familyGroupId : "";
    if (groupId && counts[groupId] !== undefined) {
      counts[groupId] += 1;
    }
  }

  return counts;
}

export async function pickAvailableFamilyGroup(
  settings: AiProSettingsPayload
): Promise<AiProFamilyGroup | null> {
  const activeGroups = settings.familyGroups.filter(
    (g) => g.active && g.inviteLink.trim().length > 0
  );
  if (activeGroups.length === 0) return null;

  const occupiedOrders = await prisma.order.findMany({
    where: {
      type: GOOGLE_PRO_ORDER_TYPE,
      status: { in: ["paid", "completed", "processing"] },
    },
    select: { status: true, details: true },
  });

  const usage = computeFamilySlotUsage(activeGroups, occupiedOrders);
  return activeGroups.find((g) => (usage[g.id] || 0) < g.maxSlots) || null;
}

export async function generateUniqueGoogleProOrderCode(): Promise<string> {
  for (let i = 0; i < 8; i++) {
    const candidate = generateOrderCode();
    const exists = await prisma.order.findUnique({
      where: { code: candidate },
      select: { id: true },
    });
    if (!exists) return candidate;
  }
  const fallbackSuffix = Date.now().toString(36).slice(-4).toUpperCase();
  return `GG18M-${fallbackSuffix}`;
}

export async function prepareAiProActivationDetails(
  currentDetails: Record<string, unknown>,
  targetStatus: string,
  settings: AiProSettingsPayload,
  overrides: {
    activationLink?: string;
    familyGroupId?: string | null;
    paidAt?: string;
    activatedAt?: string;
    expiresAt?: string;
    amount?: number;
    durationMonths?: number;
    notes?: string;
    paymentMethod?: string;
    transferAmount?: number;
    rawWebhookContent?: string;
  } = {}
): Promise<Record<string, unknown>> {
  const nowIso = new Date().toISOString();
  const durationMonths =
    overrides.durationMonths ??
    (Number(currentDetails.durationMonths) || settings.config.durationMonths);
  const amount =
    overrides.amount ?? (Number(currentDetails.amount) || settings.config.price);

  const next: Record<string, unknown> = {
    ...currentDetails,
    package: currentDetails.package || `Google Pro ${durationMonths} Months`,
    durationMonths,
    storageGb: currentDetails.storageGb || settings.config.storageGb,
    amount,
  };

  if (overrides.notes !== undefined) next.notes = overrides.notes;
  if (overrides.paymentMethod !== undefined) next.paymentMethod = overrides.paymentMethod;
  if (overrides.transferAmount !== undefined) next.transferAmount = overrides.transferAmount;
  if (overrides.rawWebhookContent !== undefined) {
    next.rawWebhookContent = overrides.rawWebhookContent;
  }

  // Handle explicit family group change
  if (overrides.familyGroupId !== undefined) {
    if (overrides.familyGroupId) {
      const matched = settings.familyGroups.find((g) => g.id === overrides.familyGroupId);
      if (matched) {
        next.familyGroupId = matched.id;
        next.familyGroupName = matched.name;
        if (!overrides.activationLink && matched.inviteLink) {
          next.activationLink = matched.inviteLink;
        }
      }
    } else {
      delete next.familyGroupId;
      delete next.familyGroupName;
    }
  }

  if (overrides.activationLink !== undefined) {
    next.activationLink = overrides.activationLink.trim();
  }

  const isPaidOrDone = targetStatus === "paid" || targetStatus === "completed";

  if (isPaidOrDone) {
    if (overrides.paidAt) {
      next.paidAt = overrides.paidAt;
    } else if (!next.paidAt) {
      next.paidAt = nowIso;
    }

    if (overrides.activatedAt) {
      next.activatedAt = overrides.activatedAt;
    } else if (!next.activatedAt) {
      next.activatedAt = next.paidAt || nowIso;
    }

    if (overrides.expiresAt) {
      next.expiresAt = overrides.expiresAt;
    } else if (!next.expiresAt) {
      next.expiresAt = computeExpiryDateIso(String(next.activatedAt), durationMonths);
    }

    // Auto-assign an available Family slot when becoming paid/completed if no custom link/group set
    const hasCustomLink =
      typeof next.activationLink === "string" &&
      next.activationLink.trim().length > 0 &&
      next.activationLink !== GOOGLE_PRO_CONFIG.defaultActivationLink &&
      next.activationLink !== settings.config.defaultActivationLink;

    if (!next.familyGroupId && settings.config.autoAssignSlot && !hasCustomLink) {
      const slotGroup = await pickAvailableFamilyGroup(settings);
      if (slotGroup) {
        next.familyGroupId = slotGroup.id;
        next.familyGroupName = slotGroup.name;
        next.activationLink = slotGroup.inviteLink;
      }
    }

    if (!next.activationLink) {
      next.activationLink = settings.config.defaultActivationLink;
    }
  }

  return next;
}

export function resolvePublicActivationLink(
  details: Record<string, unknown>,
  settings: AiProSettingsPayload
): string {
  const groupId = typeof details.familyGroupId === "string" ? details.familyGroupId : "";
  if (typeof details.activationLink === "string" && details.activationLink.trim()) {
    return details.activationLink.trim();
  }
  if (groupId) {
    const grp = settings.familyGroups.find((g) => g.id === groupId);
    if (grp?.inviteLink) return grp.inviteLink;
  }
  return settings.config.defaultActivationLink;
}
