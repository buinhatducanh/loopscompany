import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import {
  GOOGLE_PRO_ORDER_TYPE,
  getAiProLifecycle,
} from "@/lib/google-pro-config";
import {
  getAiProSettings,
  resolvePublicActivationLink,
} from "@/lib/google-pro-server";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [settings, orders] = await Promise.all([
      getAiProSettings(),
      prisma.order.findMany({
        where: {
          email: session.email.trim().toLowerCase(),
          type: { not: "invoice" },
        },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const mapped = orders.map((order) => {
      const details = (order.details as Record<string, unknown>) || {};
      if (order.type === GOOGLE_PRO_ORDER_TYPE) {
        const isPaid = order.status === "paid" || order.status === "completed";
        const lifecycle = getAiProLifecycle(details, order.status, order.createdAt);
        return {
          id: order.id,
          code: order.code,
          type: order.type,
          status: order.status,
          email: order.email,
          phone: order.phone,
          amount: Number(details.amount || settings.config.price),
          durationMonths: Number(
            details.durationMonths || settings.config.durationMonths
          ),
          activationLink: isPaid
            ? resolvePublicActivationLink(details, settings)
            : null,
          lifecycle,
          createdAt: order.createdAt,
        };
      }

      return {
        id: order.id,
        code: order.code,
        type: order.type,
        status: order.status,
        email: order.email,
        phone: order.phone,
        details,
        createdAt: order.createdAt,
      };
    });

    return NextResponse.json({ success: true, orders: mapped });
  } catch (error) {
    console.error("Lỗi lấy đơn hàng của user:", error);
    return NextResponse.json(
      { error: "Không thể tải danh sách đơn hàng" },
      { status: 500 }
    );
  }
}
