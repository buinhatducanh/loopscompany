export const ALLOWED_ADMIN_EMAIL = "ducanhnhatbui@gmail.com";

export function normalizeAuthEmail(email?: string | null): string {
  return (email ?? "").trim().toLowerCase();
}

export function isAllowedAdminEmail(email?: string | null): boolean {
  return normalizeAuthEmail(email) === ALLOWED_ADMIN_EMAIL;
}
