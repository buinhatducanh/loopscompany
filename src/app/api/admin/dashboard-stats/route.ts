import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { GOOGLE_PRO_ORDER_TYPE } from "@/lib/google-pro-config";
import { getAiProSettings } from "@/lib/google-pro-server";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [
      userCount,
      articleCount,
      teamCount,
      contactCount,
      orderCount,
      aiProOrders,
      settings,
      recentOrders,
      recentLeads,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.article.count(),
      prisma.teamMember.count(),
      prisma.contactLead.count(),
      prisma.order.count({ where: { type: { not: "invoice" } } }),
      prisma.order.findMany({
        where: { type: GOOGLE_PRO_ORDER_TYPE },
        select: { status: true, details: true },
      }),
      getAiProSettings(),
      prisma.order.findMany({
        where: { type: { not: "invoice" } },
        orderBy: { createdAt: "desc" },
        take: 5,
        select: {
          code: true,
          name: true,
          email: true,
          type: true,
          status: true,
          createdAt: true,
        },
      }),
      prisma.contactLead.findMany({
        orderBy: { createdAt: "desc" },
        take: 5,
        select: {
          name: true,
          message: true,
          source: true,
          createdAt: true,
        },
      }),
    ]);

    const aiProOrderCount = aiProOrders.length;
    const aiProPendingCount = aiProOrders.filter((o) => o.status === "pending").length;
    const aiProPaidCount = aiProOrders.filter((o) => o.status === "paid").length;
    const aiProCompletedCount = aiProOrders.filter((o) => o.status === "completed").length;
    const aiProRevenue = aiProOrders
      .filter((o) => o.status === "paid" || o.status === "completed")
      .reduce((sum, o) => {
        const d = (o.details as Record<string, unknown>) || {};
        return sum + Number(d.amount || settings.config.price);
      }, 0);

    const activities = [
      ...recentOrders.map((o) => ({
        action:
          o.type === GOOGLE_PRO_ORDER_TYPE
            ? `Đơn AI Pro ${o.code} (${o.email}) — ${o.status}`
            : `Đơn hàng ${o.code} từ ${o.name} (${o.type})`,
        time: o.createdAt,
        type: o.type === GOOGLE_PRO_ORDER_TYPE ? "aiPro" : "pricing",
      })),
      ...recentLeads.map((l) => ({
        action: `Liên hệ mới từ ${l.name} (nguồn: ${l.source})`,
        time: l.createdAt,
        type: "portfolio",
      })),
    ];

    activities.sort((a, b) => b.time.getTime() - a.time.getTime());
    const recentActivities = activities.slice(0, 6).map((act) => {
      const diffMs = Date.now() - act.time.getTime();
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMins / 60);
      const diffDays = Math.floor(diffHours / 24);

      let timeStr = "";
      if (diffMins < 1) timeStr = "Vừa xong";
      else if (diffMins < 60) timeStr = `${diffMins} phút trước`;
      else if (diffHours < 24) timeStr = `${diffHours} giờ trước`;
      else timeStr = `${diffDays} ngày trước`;

      return {
        action: act.action,
        time: timeStr,
        type: act.type,
      };
    });

    return NextResponse.json({
      userCount,
      articleCount,
      teamCount,
      contactCount,
      orderCount,
      aiProOrderCount,
      aiProPendingCount,
      aiProPaidCount,
      aiProCompletedCount,
      aiProRevenue,
      recentActivities,
    });
  } catch (error) {
    console.error("Dashboard stats error:", error);
    return NextResponse.json({ error: "Failed to fetch dashboard stats" }, { status: 500 });
  }
}
