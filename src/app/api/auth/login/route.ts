import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  createSession,
  isAllowedAdminEmail,
  verifyPassword,
} from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const { allowed } = checkRateLimit(`login:${ip}`, {
    maxRequests: 10,
    windowMs: 60 * 1000,
  });
  if (!allowed) {
    return NextResponse.json(
      { error: "Quá nhiều lần thử. Vui lòng đợi 1 phút." },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => ({}));
  const normalizedEmail =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!normalizedEmail || !password) {
    return NextResponse.json(
      { error: "Vui lòng nhập đầy đủ Email và mật khẩu." },
      { status: 400 }
    );
  }

  if (!isAllowedAdminEmail(normalizedEmail)) {
    return NextResponse.json(
      { error: "Chỉ tài khoản ducanhnhatbui@gmail.com mới có quyền đăng nhập quản trị." },
      { status: 403 }
    );
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (!user || user.role !== "admin") {
      return NextResponse.json(
        { error: "Tài khoản chưa được cấp quyền quản trị." },
        { status: 403 }
      );
    }

    if (!user.password) {
      return NextResponse.json(
        {
          error:
            "Tài khoản này chưa thiết lập mật khẩu. Vui lòng sử dụng nút Đăng nhập bằng Google ở phía trên.",
        },
        { status: 401 }
      );
    }

    if (!(await verifyPassword(password, user.password))) {
      return NextResponse.json(
        { error: "Mật khẩu không chính xác." },
        { status: 401 }
      );
    }

    await createSession({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: "admin",
      authMethod: "password",
    });

    return NextResponse.json({ ok: true, name: user.name, email: user.email });
  } catch {
    return NextResponse.json(
      { error: "Hệ thống đang bảo trì, vui lòng thử lại sau" },
      { status: 503 }
    );
  }
}
