import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";
import {
  isAllowedAdminEmail,
  normalizeAuthEmail,
} from "@/lib/admin-auth-config";

const COOKIE_NAME = "loops_admin_session";
const secret = new TextEncoder().encode(
  process.env.AUTH_SECRET ?? "loops-dev-secret-change-in-production",
);

interface AdminSessionPayload {
  role?: string;
  email?: string;
  authMethod?: string;
}

function isAuthorizedAdmin(payload: AdminSessionPayload): boolean {
  return (
    payload.role === "admin" &&
    isAllowedAdminEmail(payload.email) &&
    (payload.authMethod === "google" || payload.authMethod === "password")
  );
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/admin") && !pathname.startsWith("/admin/dang-nhap")) {
    const token = request.cookies.get(COOKIE_NAME)?.value;
    if (!token) {
      return NextResponse.redirect(new URL("/admin/dang-nhap", request.url));
    }

    try {
      const { payload } = await jwtVerify(token, secret);
      const sessionPayload = payload as unknown as AdminSessionPayload;

      if (!isAllowedAdminEmail(normalizeAuthEmail(sessionPayload.email))) {
        return NextResponse.redirect(new URL("/", request.url));
      }

      if (!isAuthorizedAdmin(sessionPayload)) {
        return NextResponse.redirect(new URL("/admin/dang-nhap", request.url));
      }

      return NextResponse.next();
    } catch {
      return NextResponse.redirect(new URL("/admin/dang-nhap", request.url));
    }
  }

  if (pathname.startsWith("/admin/dang-nhap")) {
    const token = request.cookies.get(COOKIE_NAME)?.value;
    if (token) {
      try {
        const { payload } = await jwtVerify(token, secret);
        const sessionPayload = payload as unknown as AdminSessionPayload;
        if (isAuthorizedAdmin(sessionPayload)) {
          return NextResponse.redirect(new URL("/admin", request.url));
        }
      } catch {
        // invalid token — show login
      }
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*"],
};
