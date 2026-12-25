import { AdminLoginForm } from "@/components/admin/admin-login-form";
import {
  ALLOWED_ADMIN_EMAIL,
  getSession,
  isAdminSession,
} from "@/lib/auth";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function AdminLoginPage() {
  const session = await getSession();
  if (isAdminSession(session)) {
    redirect("/admin");
  }

  const currentNonAdminEmail = session?.email;

  return (
    <AdminLoginForm
      defaultEmail={ALLOWED_ADMIN_EMAIL}
      currentNonAdminEmail={currentNonAdminEmail}
    />
  );
}
