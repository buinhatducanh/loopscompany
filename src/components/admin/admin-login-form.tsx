"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { GoogleOAuthProvider, GoogleLogin } from "@react-oauth/google";
import { RED, TEXT, TEXT60, BG, GLASS, BORDER } from "@/features/legacy-core/tokens";

import {
  ALLOWED_ADMIN_EMAIL,
  isAllowedAdminEmail,
} from "@/lib/admin-auth-config";

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "";

export function AdminLoginForm({
  defaultEmail = ALLOWED_ADMIN_EMAIL,
  currentNonAdminEmail,
}: {
  defaultEmail?: string;
  currentNonAdminEmail?: string;
}) {
  const router = useRouter();
  const [email, setEmail] = useState(defaultEmail);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleGoogleSuccess(credentialResponse: { credential?: string }) {
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/auth/google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: credentialResponse.credential }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data.error ?? "Đăng nhập Google thất bại");
        setLoading(false);
        return;
      }

      if (!data.isAdmin) {
        setError(
          `Tài khoản ${data.email || "này"} không có quyền quản trị. Chỉ gmail ducanhnhatbui@gmail.com được phép truy cập.`
        );
        setLoading(false);
        return;
      }

      router.push("/admin");
      router.refresh();
    } catch {
      setError("Lỗi kết nối máy chủ khi xác thực Google.");
      setLoading(false);
    }
  }

  function handleGoogleError() {
    setError("Đăng nhập Google thất bại. Vui lòng thử lại.");
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      setLoading(false);

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Đăng nhập thất bại");
        return;
      }

      router.push("/admin");
      router.refresh();
    } catch {
      setLoading(false);
      setError("Không thể kết nối đến máy chủ.");
    }
  }

  return (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      <div
        style={{
          minHeight: "100vh",
          background: BG,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 24,
        }}
      >
        <form
          onSubmit={onSubmit}
          style={{
            width: "100%",
            maxWidth: 440,
            padding: 32,
            borderRadius: 24,
            border: `1px solid ${BORDER}`,
            ...GLASS,
          }}
        >
          <Link href="/" style={{ color: TEXT60, textDecoration: "none", fontSize: 13 }}>
            ← Về trang chủ
          </Link>
          <h1 style={{ color: TEXT, margin: "16px 0 8px", fontSize: 28 }}>Admin LOOP</h1>
          <p style={{ color: TEXT60, marginBottom: 20, fontSize: 14, lineHeight: 1.5 }}>
            Chỉ gmail <strong style={{ color: TEXT }}>ducanhnhatbui@gmail.com</strong> có quyền truy cập khu vực quản trị.
          </p>

          {currentNonAdminEmail && (
            <div
              style={{
                marginBottom: 16,
                padding: "10px 12px",
                borderRadius: 12,
                background: "rgba(245, 158, 11, 0.12)",
                border: "1px solid rgba(245, 158, 11, 0.3)",
                color: "#fcd34d",
                fontSize: 12,
                lineHeight: 1.5,
              }}
            >
              {isAllowedAdminEmail(currentNonAdminEmail)
                ? "Phiên hiện tại của bạn cần làm mới quyền quản trị. Vui lòng bấm Đăng nhập với Google bên dưới."
                : `Phiên hiện tại (${currentNonAdminEmail}) không có quyền quản trị. Vui lòng đăng nhập bằng gmail ${ALLOWED_ADMIN_EMAIL}.`}
            </div>
          )}

          {/* Google Sign-In for ducanhnhatbui@gmail.com */}
          <div style={{ marginBottom: 20 }}>
            {GOOGLE_CLIENT_ID ? (
              <div
                style={{
                  display: "flex",
                  justifyContent: "center",
                  pointerEvents: loading ? "none" : "auto",
                  opacity: loading ? 0.7 : 1,
                }}
              >
                <GoogleLogin
                  onSuccess={handleGoogleSuccess}
                  onError={handleGoogleError}
                  theme="outline"
                  size="large"
                  text="signin_with"
                  shape="pill"
                  width="340"
                />
              </div>
            ) : (
              <p style={{ color: RED, fontSize: 12, textAlign: "center" }}>
                Chưa cấu hình NEXT_PUBLIC_GOOGLE_CLIENT_ID.
              </p>
            )}
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              margin: "16px 0 18px",
              color: TEXT60,
              fontSize: 11,
            }}
          >
            <div style={{ flex: 1, height: 1, background: BORDER }} />
            <span>HOẶC DÙNG MẬT KHẨU QUẢN TRỊ</span>
            <div style={{ flex: 1, height: 1, background: BORDER }} />
          </div>

          <label style={{ display: "block", color: TEXT60, fontSize: 13, marginBottom: 8 }}>
            Email quản trị
          </label>
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            type="email"
            required
            style={{
              width: "100%",
              marginBottom: 16,
              padding: "12px 14px",
              borderRadius: 12,
              border: `1px solid ${BORDER}`,
              background: "transparent",
              color: TEXT,
              boxSizing: "border-box",
            }}
          />

          <label style={{ display: "block", color: TEXT60, fontSize: 13, marginBottom: 8 }}>
            Mật khẩu
          </label>
          <input
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            type="password"
            required
            placeholder="Nhập mật khẩu (nếu đã thiết lập)"
            style={{
              width: "100%",
              marginBottom: 16,
              padding: "12px 14px",
              borderRadius: 12,
              border: `1px solid ${BORDER}`,
              background: "transparent",
              color: TEXT,
              boxSizing: "border-box",
            }}
          />

          {error && (
            <p
              style={{
                color: "#fca5a5",
                background: "rgba(212, 59, 31, 0.14)",
                border: "1px solid rgba(212, 59, 31, 0.35)",
                borderRadius: 10,
                padding: "10px 12px",
                fontSize: 13,
                marginBottom: 14,
              }}
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{
              width: "100%",
              padding: "14px 16px",
              borderRadius: 999,
              border: "none",
              background: RED,
              color: "#fff",
              fontWeight: 700,
              cursor: loading ? "wait" : "pointer",
            }}
          >
            {loading ? "Đang đăng nhập..." : "Đăng nhập bằng mật khẩu"}
          </button>
        </form>
      </div>
    </GoogleOAuthProvider>
  );
}
