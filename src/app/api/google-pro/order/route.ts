import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  GOOGLE_PRO_ORDER_TYPE,
  getAiProLifecycle,
} from "@/lib/google-pro-config";
import {
  generateUniqueGoogleProOrderCode,
  getAiProSettings,
  resolvePublicActivationLink,
} from "@/lib/google-pro-server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const { allowed } = checkRateLimit(`gp-order-post:${ip}`, {
    maxRequests: 15,
    windowMs: 60 * 1000,
  });
  if (!allowed) {
    return NextResponse.json(
      { error: "Bạn thao tác quá nhanh. Vui lòng đợi vài giây rồi thử lại." },
      { status: 429 }
    );
  }

  try {
    const body = await req.json();
    const rawEmail = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const rawPhone = typeof body.phone === "string" ? body.phone.trim() : "";
    const rawCode = typeof body.orderCode === "string" ? body.orderCode.trim().toUpperCase() : "";

    if (!rawEmail || !EMAIL_RE.test(rawEmail)) {
      return NextResponse.json(
        { error: "Vui lòng nhập địa chỉ Gmail / Email hợp lệ." },
        { status: 400 }
      );
    }

    const settings = await getAiProSettings();
    const normalizedCode = /^GG18M-[A-Z0-9]{4,8}$/.test(rawCode)
      ? rawCode
      : await generateUniqueGoogleProOrderCode();

    const existing = await prisma.order.findUnique({
      where: { code: normalizedCode },
    });

    // BẢO MẬT: Không cho phép ghi đè email/phone lên đơn hàng đã thanh toán hoặc loại đơn khác
    if (existing) {
      if (existing.type !== GOOGLE_PRO_ORDER_TYPE || existing.status !== "pending") {
        const freshCode = await generateUniqueGoogleProOrderCode();
        return NextResponse.json(
          {
            error: "Mã đơn hàng này đã được xử lý trước đó. Vui lòng dùng mã đơn mới.",
            shouldRegenerate: true,
            newOrderCode: freshCode,
          },
          { status: 409 }
        );
      }

      const currentDetails = (existing.details as Record<string, unknown>) || {};
      const updated = await prisma.order.update({
        where: { code: normalizedCode },
        data: {
          name: rawEmail.split("@")[0] || existing.name,
          email: rawEmail,
          phone: rawPhone || null,
          details: {
            ...currentDetails,
            package: `Google Pro ${settings.config.durationMonths} Months`,
            amount: settings.config.price,
            durationMonths: settings.config.durationMonths,
            storageGb: settings.config.storageGb,
            updatedAt: new Date().toISOString(),
          },
        },
      });

      return NextResponse.json({
        success: true,
        order: {
          code: updated.code,
          status: updated.status,
          amount: settings.config.price,
          activationLink: null,
        },
      });
    }

    // Tạo đơn mới ở trạng thái pending — KHÔNG lưu/trả activationLink khi chưa thanh toán
    const order = await prisma.order.create({
      data: {
        code: normalizedCode,
        name: rawEmail.split("@")[0] || "Khách hàng Google Pro",
        email: rawEmail,
        phone: rawPhone || null,
        type: GOOGLE_PRO_ORDER_TYPE,
        status: "pending",
        details: {
          package: `Google Pro ${settings.config.durationMonths} Months`,
          amount: settings.config.price,
          durationMonths: settings.config.durationMonths,
          storageGb: settings.config.storageGb,
          paymentMethod: "VietQR",
          createdAt: new Date().toISOString(),
        },
      },
    });

    return NextResponse.json({
      success: true,
      order: {
        code: order.code,
        status: order.status,
        amount: settings.config.price,
        activationLink: null,
      },
    });
  } catch (error) {
    console.error("Lỗi lưu đơn hàng Google Pro:", error);
    return NextResponse.json(
      { error: "Không thể tạo đơn hàng, vui lòng thử lại sau" },
      { status: 500 }
    );
  }
}

export async function GET(req: Request) {
  const ip = getClientIp(req);
  const { allowed } = checkRateLimit(`gp-order-get:${ip}`, {
    maxRequests: 60,
    windowMs: 60 * 1000,
  });
  if (!allowed) {
    return NextResponse.json(
      { error: "Bạn tra cứu quá nhanh. Vui lòng đợi một lát." },
      { status: 429 }
    );
  }

  try {
    const { searchParams } = new URL(req.url);
    const code = searchParams.get("code")?.trim().toUpperCase();
    const email = searchParams.get("email")?.trim().toLowerCase();

    if (!code && !email) {
      return NextResponse.json(
        { error: "Vui lòng cung cấp mã đơn hàng hoặc địa chỉ Gmail" },
        { status: 400 }
      );
    }

    const settings = await getAiProSettings();

    const matchedOrders = code
      ? await prisma.order.findMany({
          where: { code, type: GOOGLE_PRO_ORDER_TYPE },
          take: 1,
        })
      : email
      ? await prisma.order.findMany({
          where: { email, type: GOOGLE_PRO_ORDER_TYPE },
          orderBy: { createdAt: "desc" },
          take: 10,
        })
      : [];

    if (matchedOrders.length === 0) {
      return NextResponse.json(
        { error: "Không tìm thấy đơn hàng tương ứng" },
        { status: 404 }
      );
    }

    const formatOrder = (order: (typeof matchedOrders)[number]) => {
      const details = (order.details as Record<string, unknown>) || {};
      const isPaid = order.status === "paid" || order.status === "completed";
      const lifecycle = getAiProLifecycle(details, order.status, order.createdAt);

      return {
        id: order.id,
        code: order.code,
        name: order.name,
        email: order.email,
        phone: order.phone,
        status: order.status,
        amount: Number(details.amount || settings.config.price),
        durationMonths: Number(details.durationMonths || settings.config.durationMonths),
        activationLink: isPaid ? resolvePublicActivationLink(details, settings) : null,
        paidAt: lifecycle.paidAt,
        activatedAt: lifecycle.activatedAt,
        expiresAt: lifecycle.expiresAt,
        daysRemaining: lifecycle.daysRemaining,
        lifecycleState: lifecycle.lifecycleState,
        createdAt: order.createdAt,
      };
    };

    const formattedList = matchedOrders.map(formatOrder);
    // Ưu tiên đơn đã thanh toán gần nhất nếu tra cứu bằng email có nhiều đơn, nếu không lấy đơn mới nhất
    const primaryOrder = code
      ? formattedList[0]
      : formattedList.find((o) => o.status === "paid" || o.status === "completed") ||
        formattedList[0];

    return NextResponse.json({
      success: true,
      order: primaryOrder,
      orders: formattedList,
    });
  } catch (error) {
    console.error("Lỗi kiểm tra đơn hàng:", error);
    return NextResponse.json(
      { error: "Lỗi hệ thống khi kiểm tra đơn hàng" },
      { status: 500 }
    );
  }
}
