import { NextResponse } from "next/server";
import { OAuth2Client } from "google-auth-library";
import { prisma } from "@/lib/prisma";
import { createSession, isAllowedAdminEmail } from "@/lib/auth";

const client = new OAuth2Client(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID);

export async function POST(request: Request) {
  try {
    const { token } = await request.json();

    if (!token) {
      return NextResponse.json({ error: "No token provided" }, { status: 400 });
    }

    const ticket = await client.verifyIdToken({
      idToken: token,
      audience: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();
    if (!payload || !payload.email || payload.email_verified === false) {
      return NextResponse.json(
        { error: "Tài khoản Google chưa xác thực email hợp lệ." },
        { status: 401 }
      );
    }

    const normalizedEmail = payload.email.trim().toLowerCase();
    const targetRole = isAllowedAdminEmail(normalizedEmail) ? "admin" : "user";

    let user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (!user) {
      user = await prisma.user.create({
        data: {
          email: normalizedEmail,
          name: payload.name || "User",
          avatar: payload.picture || null,
          googleId: payload.sub,
          role: targetRole,
        },
      });
    } else {
      const updateData: { googleId?: string; role?: string } = {};
      if (!user.googleId) {
        updateData.googleId = payload.sub;
      }
      if (user.role !== targetRole) {
        updateData.role = targetRole;
      }
      if (Object.keys(updateData).length > 0) {
        user = await prisma.user.update({
          where: { id: user.id },
          data: updateData,
        });
      }
    }

    await createSession({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: targetRole,
      authMethod: "google",
    });

    return NextResponse.json({
      ok: true,
      name: user.name,
      email: user.email,
      isAdmin: targetRole === "admin",
    });
  } catch (error) {
    console.error("Google Auth Error:", error);
    return NextResponse.json({ error: "Lỗi đăng nhập Google" }, { status: 500 });
  }
}
