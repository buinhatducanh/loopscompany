import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import {
  ALLOWED_ADMIN_EMAIL,
  isAllowedAdminEmail,
  normalizeAuthEmail,
} from "@/lib/admin-auth-config";

export { ALLOWED_ADMIN_EMAIL, isAllowedAdminEmail, normalizeAuthEmail };

export const COOKIE_NAME = "loops_admin_session";

const secret = new TextEncoder().encode(
  process.env.AUTH_SECRET ?? "loops-dev-secret-change-in-production",
);

export type SessionPayload = {
  userId: string;
  email: string;
  name: string;
  role?: string;
  authMethod?: "google" | "password";
};

export function isAdminSession(session: SessionPayload | null | undefined): boolean {
  return Boolean(
    session &&
      session.role === "admin" &&
      isAllowedAdminEmail(session.email)
  );
}

export async function createSession(payload: SessionPayload) {
  const token = await new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secret);

  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, secret);
    return payload as unknown as SessionPayload;
  } catch {
    return null;
  }
}

export async function getAdminSession(): Promise<SessionPayload | null> {
  const session = await getSession();
  if (!session || !isAdminSession(session)) return null;
  return session;
}

export async function destroySession() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}
