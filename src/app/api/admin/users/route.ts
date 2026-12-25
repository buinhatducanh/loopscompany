import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        createdAt: true,
        updatedAt: true,
        avatar: true,
        googleId: true,
        password: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(
      users.map(({ password, ...rest }) => ({
        ...rest,
        hasPassword: Boolean(password),
      }))
    );
  } catch {
    return NextResponse.json({ error: "Failed to fetch users" }, { status: 500 });
  }
}
