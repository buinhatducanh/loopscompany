"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Sparkles,
  CheckCircle2,
  Clock,
  ExternalLink,
  Copy,
  ShoppingBag,
  Search,
  ArrowRight,
  LogIn,
} from "lucide-react";
import {
  GOOGLE_PRO_ORDER_TYPE,
  getAiProStatusMeta,
  type AiProLifecycleInfo,
} from "@/lib/google-pro-config";

interface MyOrder {
  id: string;
  code: string;
  type: string;
  status: string;
  email: string;
  phone: string | null;
  amount?: number;
  durationMonths?: number;
  activationLink?: string | null;
  lifecycle?: AiProLifecycleInfo;
  details?: Record<string, unknown>;
  createdAt: string;
}

export default function MyOrdersPage() {
  const [orders, setOrders] = useState<MyOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [unauthenticated, setUnauthenticated] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/orders/my", { cache: "no-store" })
      .then(async (res) => {
        if (res.status === 401) {
          setUnauthenticated(true);
          return;
        }
        const data = await res.json();
        if (data?.orders) {
          setOrders(data.orders);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleCopy = (val: string, key: string) => {
    navigator.clipboard.writeText(val);
    setCopiedId(key);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="min-h-screen pt-32 pb-24 px-4 sm:px-6 text-white">
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-bold mb-2">
              <Sparkles size={13} />
              <span>TÀI KHOẢN CỦA TÔI</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              Đơn Hàng &amp; Gói AI Pro Của Tôi
            </h1>
            <p className="text-xs sm:text-sm text-white/60 mt-1">
              Theo dõi trạng thái đăng ký gói Google AI Pro (5TB), link kích hoạt và thời hạn sử dụng gắn với Gmail của bạn.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/google-pro/tra-cuu"
              className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold flex items-center gap-1.5 transition"
            >
              <Search size={14} />
              <span>Tra cứu theo mã đơn</span>
            </Link>
            <Link
              href="/google-pro"
              className="px-4 py-2 rounded-xl bg-[#d43b1f] hover:bg-[#b82e14] text-white text-xs font-bold flex items-center gap-1.5 transition"
            >
              <span>Đăng ký thêm gói AI Pro</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>

        {loading ? (
          <div className="p-16 text-center rounded-3xl bg-white/[0.03] border border-white/10">
            <div className="inline-block h-8 w-8 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" />
            <p className="text-xs text-white/50 mt-3">Đang tải danh sách đơn hàng...</p>
          </div>
        ) : unauthenticated ? (
          <div className="p-10 rounded-3xl bg-white/[0.03] border border-white/10 text-center space-y-4">
            <LogIn className="mx-auto h-10 w-10 text-amber-400" />
            <h2 className="text-lg font-bold">Vui lòng đăng nhập để xem đơn hàng</h2>
            <p className="text-xs text-white/60 max-w-md mx-auto">
              Đăng nhập bằng Google để tự động xem các gói AI Pro &amp; đơn hàng theo Gmail của bạn, hoặc dùng trang tra cứu nhanh bằng mã đơn.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <Link
                href="/dang-nhap"
                className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs transition"
              >
                Đăng nhập Google
              </Link>
              <Link
                href="/google-pro/tra-cuu"
                className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-xs transition"
              >
                Tra cứu theo mã đơn
              </Link>
            </div>
          </div>
        ) : orders.length === 0 ? (
          <div className="p-12 rounded-3xl bg-white/[0.03] border border-white/10 text-center space-y-4">
            <ShoppingBag className="mx-auto h-10 w-10 text-white/25" />
            <h2 className="text-lg font-bold">Bạn chưa có đơn hàng nào</h2>
            <p className="text-xs text-white/60">
              Nếu bạn đặt gói AI Pro bằng Gmail khác, hãy dùng công cụ tra cứu theo mã đơn `GG18M-XXXX`.
            </p>
            <div className="pt-2">
              <Link
                href="/google-pro"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#d43b1f] hover:bg-[#b82e14] text-white font-bold text-xs transition"
              >
                <span>Khám phá gói Google AI Pro 5TB — 299K</span>
                <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => {
              const isAiPro = order.type === GOOGLE_PRO_ORDER_TYPE;
              const meta = getAiProStatusMeta(order.status);
              const isPaid = order.status === "paid" || order.status === "completed";

              return (
                <div
                  key={order.id}
                  className="p-6 rounded-3xl bg-white/[0.04] border border-white/12 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-black text-amber-400 text-base">
                          {order.code}
                        </span>
                        <span className="text-xs px-2 py-0.5 rounded-md bg-white/10 text-white/80 font-semibold">
                          {isAiPro ? "Google AI Pro 5TB · 18 Tháng" : order.type}
                        </span>
                      </div>
                      <p className="text-xs text-white/50 mt-1">
                        Ngày đặt: {new Date(order.createdAt).toLocaleString("vi-VN")}
                      </p>
                    </div>

                    <span className={`px-3 py-1 rounded-full text-xs ${meta.badgeClass}`}>
                      {meta.label}
                    </span>
                  </div>

                  {isAiPro ? (
                    <div className="space-y-4">
                      <div className="grid sm:grid-cols-3 gap-3 text-xs">
                        <div className="p-3 rounded-xl bg-black/30 border border-white/10">
                          <span className="text-white/40 block">Gmail đăng ký</span>
                          <strong className="font-mono text-white mt-0.5 block">
                            {order.email}
                          </strong>
                        </div>
                        <div className="p-3 rounded-xl bg-black/30 border border-white/10">
                          <span className="text-white/40 block">Chi phí</span>
                          <strong className="text-emerald-400 mt-0.5 block">
                            {(order.amount || 299000).toLocaleString("vi-VN")}đ
                          </strong>
                        </div>
                        <div className="p-3 rounded-xl bg-black/30 border border-white/10">
                          <span className="text-white/40 block">Thời hạn 18 tháng</span>
                          <strong className="text-white mt-0.5 block">
                            {order.lifecycle?.expiresAt
                              ? `Đến ${new Date(order.lifecycle.expiresAt).toLocaleDateString("vi-VN")} (${order.lifecycle.daysRemaining ?? 0} ngày)`
                              : isPaid
                              ? "Đang hoạt động"
                              : "Chưa kích hoạt"}
                          </strong>
                        </div>
                      </div>

                      {isPaid && order.activationLink ? (
                        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <CheckCircle2 size={18} className="text-emerald-400 shrink-0" />
                            <span className="text-xs font-mono text-emerald-200 truncate">
                              {order.activationLink}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              onClick={() =>
                                handleCopy(order.activationLink || "", order.id)
                              }
                              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <Copy size={12} />
                              <span>{copiedId === order.id ? "Đã chép" : "Chép link"}</span>
                            </button>
                            <a
                              href={order.activationLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-black flex items-center gap-1"
                            >
                              <span>Mở kích hoạt</span>
                              <ExternalLink size={12} />
                            </a>
                          </div>
                        </div>
                      ) : order.status === "pending" ? (
                        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-2 text-xs text-amber-200">
                            <Clock size={16} className="text-amber-400 shrink-0" />
                            <span>
                              Đơn hàng đang chờ thanh toán VietQR. Quét mã để mở khóa link 5TB tự động.
                            </span>
                          </div>
                          <Link
                            href={`/google-pro/tra-cuu?code=${order.code}`}
                            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold transition"
                          >
                            Thanh toán / Xem QR
                          </Link>
                        </div>
                      ) : null}
                    </div>
                  ) : (
                    <div className="text-xs text-white/70">
                      Trạng thái: <strong>{order.status}</strong> · Chi tiết:{" "}
                      {String(
                        order.details?.packageName ||
                          order.details?.serviceType ||
                          "Đơn dịch vụ website"
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
