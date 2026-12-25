import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { GOOGLE_PRO_ORDER_TYPE } from "@/lib/google-pro-config";
import {
  generateUniqueGoogleProOrderCode,
  getAiProSettings,
  prepareAiProActivationDetails,
} from "@/lib/google-pro-server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const typeFilter = searchParams.get("type")?.trim();
    const excludeInvoices = searchParams.get("excludeInvoices") === "true";

    const where: Record<string, unknown> = {};
    if (typeFilter) {
      where.type = typeFilter;
    } else if (excludeInvoices) {
      where.type = { not: "invoice" };
    }

    const orders = await prisma.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(orders);
  } catch {
    return NextResponse.json(
      { error: "Lỗi khi lấy danh sách đơn hàng" },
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
    const { leadId, name, email, phone, type, details, status = "pending" } = body;

    if (!name || !email || !type) {
      return NextResponse.json({ error: "Thiếu thông tin bắt buộc" }, { status: 400 });
    }

    let code: string;
    let finalDetails: Record<string, unknown> =
      details && typeof details === "object" ? { ...details } : {};

    if (type === GOOGLE_PRO_ORDER_TYPE) {
      code = await generateUniqueGoogleProOrderCode();
      const settings = await getAiProSettings();
      finalDetails = await prepareAiProActivationDetails(finalDetails, status, settings);
    } else {
      const count = await prisma.order.count();
      code = `ORD-${String(count + 1).padStart(4, "0")}-${Math.random()
        .toString(36)
        .slice(2, 5)
        .toUpperCase()}`;
    }

    const order = await prisma.order.create({
      data: {
        code,
        name: String(name).trim(),
        email: String(email).trim().toLowerCase(),
        phone: phone ? String(phone).trim() : null,
        type,
        details: finalDetails as object,
        status,
      },
    });

    if (leadId) {
      await prisma.contactLead.update({
        where: { id: leadId },
        data: { status: "đã lên đơn" },
      });
    }

    return NextResponse.json({ success: true, order });
  } catch (error) {
    console.error("Lỗi tạo đơn hàng:", error);
    return NextResponse.json(
      { error: "Lỗi khi tạo đơn hàng" },
      { status: 500 }
    );
  }
}
