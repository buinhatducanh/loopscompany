import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import {
  GOOGLE_PRO_ORDER_TYPE,
  getAiProLifecycle,
} from "@/lib/google-pro-config";
import {
  computeFamilySlotUsage,
  generateUniqueGoogleProOrderCode,
  getAiProSettings,
  prepareAiProActivationDetails,
  saveAiProSettings,
} from "@/lib/google-pro-server";

export const dynamic = "force-dynamic";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function GET() {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [settings, orders] = await Promise.all([
      getAiProSettings(),
      prisma.order.findMany({
        where: { type: GOOGLE_PRO_ORDER_TYPE },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const slotUsage = computeFamilySlotUsage(settings.familyGroups, orders);

    let pendingCount = 0;
    let paidCount = 0;
    let completedCount = 0;
    let cancelledCount = 0;
    let expiringSoonCount = 0;
    let expiredCount = 0;
    let totalRevenue = 0;

    const enrichedOrders = orders.map((o) => {
      const details = (o.details as Record<string, unknown>) || {};
      const lifecycle = getAiProLifecycle(details, o.status, o.createdAt);
      const amount = Number(details.amount || settings.config.price);

      if (o.status === "pending") pendingCount++;
      else if (o.status === "paid") paidCount++;
      else if (o.status === "completed") completedCount++;
      else if (o.status === "cancelled") cancelledCount++;

      if (o.status === "paid" || o.status === "completed") {
        totalRevenue += amount;
      }
      if (lifecycle.lifecycleState === "expiring_soon") expiringSoonCount++;
      if (lifecycle.lifecycleState === "expired") expiredCount++;

      return {
        ...o,
        lifecycle,
      };
    });

    return NextResponse.json({
      orders: enrichedOrders,
      config: settings.config,
      familyGroups: settings.familyGroups,
      slotUsage,
      hasEnvWebhookSecret: Boolean(process.env.PAYMENT_WEBHOOK_SECRET),
      stats: {
        total: orders.length,
        pending: pendingCount,
        paid: paidCount,
        completed: completedCount,
        cancelled: cancelledCount,
        expiringSoon: expiringSoonCount,
        expired: expiredCount,
        totalRevenue,
      },
    });
  } catch (error) {
    console.error("Lỗi lấy dữ liệu AI Pro admin:", error);
    return NextResponse.json(
      { error: "Lỗi khi lấy dữ liệu quản lý gói AI Pro" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const phone = typeof body.phone === "string" ? body.phone.trim() : "";
    const status = typeof body.status === "string" ? body.status.trim() : "pending";
    const paymentMethod =
      typeof body.paymentMethod === "string" && body.paymentMethod.trim()
        ? body.paymentMethod.trim()
        : "Thủ công (Admin)";
    const notes = typeof body.notes === "string" ? body.notes.trim() : "";
    const familyGroupId =
      typeof body.familyGroupId === "string" ? body.familyGroupId.trim() : undefined;
    const activationLink =
      typeof body.activationLink === "string" ? body.activationLink.trim() : undefined;

    if (!email || !EMAIL_RE.test(email)) {
      return NextResponse.json(
        { error: "Vui lòng nhập Gmail khách hàng hợp lệ." },
        { status: 400 }
      );
    }

    const settings = await getAiProSettings();
    const requestedCode =
      typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
    let code = /^GG18M-[A-Z0-9]{4,8}$/.test(requestedCode)
      ? requestedCode
      : await generateUniqueGoogleProOrderCode();

    const conflict = await prisma.order.findUnique({ where: { code } });
    if (conflict) {
      code = await generateUniqueGoogleProOrderCode();
    }

    const amount = Number(body.amount) || settings.config.price;
    const durationMonths =
      Number(body.durationMonths) || settings.config.durationMonths;

    const details = await prepareAiProActivationDetails({}, status, settings, {
      amount,
      durationMonths,
      familyGroupId,
      activationLink,
      paidAt: typeof body.paidAt === "string" && body.paidAt ? body.paidAt : undefined,
      activatedAt:
        typeof body.activatedAt === "string" && body.activatedAt
          ? body.activatedAt
          : undefined,
      expiresAt:
        typeof body.expiresAt === "string" && body.expiresAt
          ? body.expiresAt
          : undefined,
      notes,
      paymentMethod,
    });

    const order = await prisma.order.create({
      data: {
        code,
        name: name || email.split("@")[0] || "Khách hàng Google Pro",
        email,
        phone: phone || null,
        type: GOOGLE_PRO_ORDER_TYPE,
        status,
        details: details as object,
      },
    });

    return NextResponse.json({ success: true, order });
  } catch (error) {
    console.error("Lỗi tạo đơn AI Pro thủ công:", error);
    return NextResponse.json(
      { error: "Lỗi khi tạo đơn AI Pro" },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const updated = await saveAiProSettings({
      config: body.config,
      familyGroups: body.familyGroups,
    });
    return NextResponse.json({ success: true, ...updated });
  } catch (error) {
    console.error("Lỗi lưu cấu hình AI Pro:", error);
    return NextResponse.json(
      { error: "Không thể lưu cấu hình AI Pro" },
      { status: 500 }
    );
  }
}
