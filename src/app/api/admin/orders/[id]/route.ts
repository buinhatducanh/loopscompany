import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { GOOGLE_PRO_ORDER_TYPE } from "@/lib/google-pro-config";
import {
  getAiProSettings,
  prepareAiProActivationDetails,
} from "@/lib/google-pro-server";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> | { id: string } }
) {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const {
      name,
      email,
      phone,
      status,
      details,
      activationLink,
      familyGroupId,
      paidAt,
      activatedAt,
      expiresAt,
      notes,
      paymentMethod,
    } = body;
    const resolvedParams = await params;

    const existing = await prisma.order.findUnique({
      where: { id: resolvedParams.id },
    });

    if (!existing) {
      return NextResponse.json({ error: "Không tìm thấy đơn hàng" }, { status: 404 });
    }

    const currentDetails = (existing.details as Record<string, unknown>) || {};
    const targetStatus = typeof status === "string" && status ? status : existing.status;

    let updatedDetails: Record<string, unknown> = details
      ? { ...currentDetails, ...(details as Record<string, unknown>) }
      : { ...currentDetails };

    if (existing.type === GOOGLE_PRO_ORDER_TYPE) {
      const settings = await getAiProSettings();
      updatedDetails = await prepareAiProActivationDetails(
        updatedDetails,
        targetStatus,
        settings,
        {
          activationLink:
            typeof activationLink === "string" ? activationLink : undefined,
          familyGroupId:
            familyGroupId !== undefined ? (familyGroupId as string | null) : undefined,
          paidAt: typeof paidAt === "string" ? paidAt : undefined,
          activatedAt: typeof activatedAt === "string" ? activatedAt : undefined,
          expiresAt: typeof expiresAt === "string" ? expiresAt : undefined,
          notes: typeof notes === "string" ? notes : undefined,
          paymentMethod: typeof paymentMethod === "string" ? paymentMethod : undefined,
        }
      );
    } else if (typeof activationLink === "string") {
      updatedDetails.activationLink = activationLink.trim();
    }

    const updateData: Record<string, unknown> = {
      details: updatedDetails,
    };
    if (typeof status === "string" && status) updateData.status = status;
    if (typeof name === "string" && name.trim()) updateData.name = name.trim();
    if (typeof email === "string" && email.trim()) {
      updateData.email = email.trim().toLowerCase();
    }
    if (phone !== undefined) {
      updateData.phone = typeof phone === "string" && phone.trim() ? phone.trim() : null;
    }

    const updated = await prisma.order.update({
      where: { id: resolvedParams.id },
      data: updateData,
    });

    return NextResponse.json({ success: true, order: updated });
  } catch (error) {
    console.error("Lỗi cập nhật đơn hàng:", error);
    return NextResponse.json(
      { error: "Lỗi khi cập nhật trạng thái đơn hàng" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> | { id: string } }
) {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const resolvedParams = await params;
    await prisma.order.delete({
      where: { id: resolvedParams.id },
    });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Lỗi khi xóa đơn hàng" },
      { status: 500 }
    );
  }
}
