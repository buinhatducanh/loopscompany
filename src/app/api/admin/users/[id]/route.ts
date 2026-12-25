import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  ALLOWED_ADMIN_EMAIL,
  getAdminSession,
  hashPassword,
  isAllowedAdminEmail,
} from "@/lib/auth";

export async function PATCH(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const params = await props.params;
    const { role, password } = await request.json();

    const existing = await prisma.user.findUnique({ where: { id: params.id } });
    if (!existing) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    if (params.id === session.userId && role && role !== "admin") {
      return NextResponse.json(
        { error: "Bạn không thể tự hạ quyền quản trị của chính mình" },
        { status: 400 }
      );
    }

    if (role === "admin" && !isAllowedAdminEmail(existing.email)) {
      return NextResponse.json(
        {
          error: `Chỉ gmail ${ALLOWED_ADMIN_EMAIL} được phép có quyền quản trị.`,
        },
        { status: 400 }
      );
    }

    if (isAllowedAdminEmail(existing.email) && role && role !== "admin") {
      return NextResponse.json(
        {
          error: `Không thể hạ quyền tài khoản quản trị chính ${ALLOWED_ADMIN_EMAIL}.`,
        },
        { status: 400 }
      );
    }

    const updateData: { role?: string; password?: string } = {};
    if (role) {
      updateData.role = isAllowedAdminEmail(existing.email) ? "admin" : "user";
    }

    if (typeof password === "string" && password.trim().length > 0) {
      if (password.trim().length < 6) {
        return NextResponse.json(
          { error: "Mật khẩu phải có ít nhất 6 ký tự." },
          { status: 400 }
        );
      }
      updateData.password = await hashPassword(password.trim());
    }

    const user = await prisma.user.update({
      where: { id: params.id },
      data: updateData,
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        avatar: true,
        googleId: true,
        password: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    const { password: updatedPassword, ...rest } = user;
    return NextResponse.json({
      ...rest,
      hasPassword: Boolean(updatedPassword),
    });
  } catch {
    return NextResponse.json({ error: "Failed to update user" }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  props: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const params = await props.params;
    const existing = await prisma.user.findUnique({ where: { id: params.id } });
    if (!existing) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    if (params.id === session.userId || isAllowedAdminEmail(existing.email)) {
      return NextResponse.json(
        { error: "Bạn không thể tự xóa tài khoản quản trị đang sử dụng" },
        { status: 400 }
      );
    }

    await prisma.user.delete({
      where: { id: params.id },
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete user" }, { status: 500 });
  }
}
