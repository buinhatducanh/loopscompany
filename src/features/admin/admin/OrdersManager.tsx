import { useState, useEffect } from "react";
import {
  Trash2,
  X,
  Check,
  Eye,
  Search,
  ShoppingBag,
  ExternalLink,
  Copy,
  CheckCircle2,
  Clock,
  Sparkles,
  Zap,
  RefreshCw,
  TrendingUp,
  ArrowUpRight,
} from "lucide-react";
import type { TC } from "./types";
import {
  GOOGLE_PRO_CONFIG,
  GOOGLE_PRO_ORDER_TYPE,
  getAiProStatusMeta,
} from "@/lib/google-pro-config";

interface Order {
  id: string;
  code: string;
  name: string;
  email: string;
  phone: string | null;
  type: string;
  details: Record<string, unknown> | null;
  status: string;
  createdAt: string;
  updatedAt?: string;
}

interface Props {
  t: TC;
  isDark?: boolean;
  onNavigate?: (tab: string) => void;
}

export function OrdersManager({ t, isDark = true, onNavigate }: Props) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<Order | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState<"all" | "google_pro" | "web">("all");
  const [viewOrder, setViewOrder] = useState<Order | null>(null);
  const [copiedText, setCopiedText] = useState<string | null>(null);

  const [customLink, setCustomLink] = useState("");
  const [isSavingLink, setIsSavingLink] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const fetchOrders = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/admin/orders?excludeInvoices=true", {
        cache: "no-store",
      });
      const data = await res.json();
      if (Array.isArray(data)) {
        setOrders(data);
      } else {
        setOrders([]);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let ignore = false;
    const load = async () => {
      try {
        const res = await fetch("/api/admin/orders?excludeInvoices=true", {
          cache: "no-store",
        });
        const data = await res.json();
        if (!ignore) {
          setOrders(Array.isArray(data) ? data : []);
        }
      } catch (e) {
        console.error(e);
      } finally {
        if (!ignore) setLoading(false);
      }
    };
    void load();
    return () => {
      ignore = true;
    };
  }, []);

  useEffect(() => {
    if (viewOrder) {
      const link =
        (viewOrder.details as Record<string, string> | null)?.activationLink ||
        GOOGLE_PRO_CONFIG.defaultActivationLink;
      const tId = setTimeout(() => {
        setCustomLink(String(link));
        setSaveSuccess(false);
      }, 0);
      return () => clearTimeout(tId);
    }
  }, [viewOrder]);

  const updateStatus = async (id: string, status: string) => {
    try {
      const res = await fetch(`/api/admin/orders/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      const updatedOrder: Order | undefined = data?.order;
      setOrders((prev) =>
        prev.map((o) =>
          o.id === id ? (updatedOrder ? { ...o, ...updatedOrder } : { ...o, status }) : o
        )
      );
      if (viewOrder && viewOrder.id === id) {
        setViewOrder(updatedOrder ? { ...viewOrder, ...updatedOrder } : { ...viewOrder, status });
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleSaveActivationLink = async () => {
    if (!viewOrder) return;
    setIsSavingLink(true);
    try {
      const res = await fetch(`/api/admin/orders/${viewOrder.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          activationLink: customLink.trim(),
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const updatedOrder: Order | undefined = data?.order;
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 2500);
        setOrders((prev) =>
          prev.map((o) =>
            o.id === viewOrder.id
              ? updatedOrder || {
                  ...o,
                  details: {
                    ...(o.details || {}),
                    activationLink: customLink.trim(),
                  },
                }
              : o
          )
        );
        setViewOrder((prev) =>
          prev
            ? updatedOrder || {
                ...prev,
                details: {
                  ...(prev.details || {}),
                  activationLink: customLink.trim(),
                },
              }
            : null
        );
      }
    } catch (err) {
      console.error("Lỗi lưu link kích hoạt:", err);
    } finally {
      setIsSavingLink(false);
    }
  };

  const doDelete = async () => {
    if (deleteTarget) {
      try {
        await fetch(`/api/admin/orders/${deleteTarget.id}`, { method: "DELETE" });
        setOrders((prev) => prev.filter((o) => o.id !== deleteTarget.id));
        if (viewOrder?.id === deleteTarget.id) setViewOrder(null);
      } catch (e) {
        console.error(e);
      }
    }
    setDeleteTarget(null);
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(label);
    setTimeout(() => setCopiedText(null), 2000);
  };

  const googleProOrders = orders.filter((o) => o.type === GOOGLE_PRO_ORDER_TYPE);
  const paidGoogleProOrders = googleProOrders.filter(
    (o) => o.status === "paid" || o.status === "completed"
  );
  const totalGoogleRevenue = paidGoogleProOrders.reduce((sum, o) => {
    const d = (o.details || {}) as Record<string, unknown>;
    return sum + Number(d.amount || GOOGLE_PRO_CONFIG.price);
  }, 0);

  const filteredOrders = orders.filter((o) => {
    const q = search.toLowerCase();
    const matchesSearch =
      !q ||
      o.name.toLowerCase().includes(q) ||
      o.email.toLowerCase().includes(q) ||
      o.code.toLowerCase().includes(q) ||
      Boolean(o.phone && o.phone.includes(search));

    const matchesStatus = statusFilter === "all" || o.status === statusFilter;

    let matchesType = true;
    if (typeFilter === "google_pro") {
      matchesType = o.type === GOOGLE_PRO_ORDER_TYPE;
    } else if (typeFilter === "web") {
      matchesType = o.type !== GOOGLE_PRO_ORDER_TYPE;
    }

    return matchesSearch && matchesStatus && matchesType;
  });

  const getOrderTypeLabel = (o: Order) => {
    if (o.type === GOOGLE_PRO_ORDER_TYPE) {
      return { title: "Gói AI Pro / Google Pro 18T", sub: "5TB Drive & Gemini AI" };
    }
    if (o.type === "rental") {
      return {
        title: "Thuê Web",
        sub: String(o.details?.packageName || "Gói thuê web"),
      };
    }
    if (o.type === "web_design") {
      return {
        title: "Đăng ký Thiết kế Web (Chatbox)",
        sub: String(o.details?.serviceType || o.details?.templateTitle || "Yêu cầu báo giá"),
      };
    }
    return {
      title: "Mua Web",
      sub: String(o.details?.packageName || "Gói web"),
    };
  };

  const getDisplayTotal = (o: Order) => {
    const d = (o.details || {}) as Record<string, unknown>;
    if (o.type === GOOGLE_PRO_ORDER_TYPE) {
      return `${Number(d.amount || GOOGLE_PRO_CONFIG.price).toLocaleString("vi-VN")}đ`;
    }
    if (o.type === "rental") {
      return `${Number(d.packagePrice || 0).toLocaleString("vi-VN")} đ/tháng`;
    }
    if (o.type === "web_design") {
      return String(d.budget || "Chờ báo giá");
    }
    const pkgPrice = Number(d.packagePrice || 0);
    const domainsPrice = ((d.domains as { price?: number }[] | undefined) || []).reduce(
      (sum: number, dom: { price?: number }) => sum + Number(dom.price || 0),
      0
    );
    const hostingPrice = Number((d.hosting as { price?: number } | undefined)?.price || 0);
    const seoPrice = Number((d.seoPackage as { price?: number } | undefined)?.price || 0);
    const subtotal = pkgPrice + domainsPrice + hostingPrice + seoPrice;
    const vat = Math.round(subtotal * 0.1);
    return `${(subtotal + vat).toLocaleString("vi-VN")}đ`;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className={`text-2xl font-bold tracking-tight ${t.text} flex items-center gap-2.5 flex-wrap`}>
            <span>Quản Lý Đơn Hàng</span>
            <span className={`text-xs px-2.5 py-0.5 rounded-full font-bold ${t.badgeAmber}`}>
              AI Pro &amp; Website
            </span>
          </h2>
          <p className={`mt-1 text-sm ${t.textMuted}`}>
            Theo dõi đơn Google AI Pro (VietQR Techcombank), đơn thuê/mua web và yêu cầu báo giá từ Chatbox.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {onNavigate && (
            <button
              onClick={() => onNavigate("aiPro")}
              className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-xl flex items-center gap-1.5 transition cursor-pointer ${t.btn}`}
            >
              <Sparkles size={14} />
              <span>Quản lý chuyên sâu AI Pro</span>
              <ArrowUpRight size={14} />
            </button>
          )}
          <button
            onClick={fetchOrders}
            className={`px-3 py-2 text-sm rounded-xl flex items-center gap-2 transition cursor-pointer ${t.btnGhost}`}
            title="Làm mới dữ liệu"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
            <span>Làm mới</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className={`p-5 rounded-2xl ${t.card} flex flex-col justify-between`}>
          <div className={`flex items-center justify-between text-xs font-semibold ${t.textMuted}`}>
            <span>TỔNG ĐƠN AI PRO</span>
            <Zap size={18} className="text-red-400" />
          </div>
          <div className="mt-3">
            <div className={`text-3xl font-black ${t.text}`}>{googleProOrders.length}</div>
            <p className={`text-xs mt-1 ${t.textFaint}`}>Gói 18 tháng (5TB + Gemini AI)</p>
          </div>
        </div>

        <div className={`p-5 rounded-2xl ${t.card} flex flex-col justify-between`}>
          <div className="flex items-center justify-between text-xs font-semibold text-emerald-500">
            <span>ĐÃ THANH TOÁN (VIETQR)</span>
            <CheckCircle2 size={18} className="text-emerald-500" />
          </div>
          <div className="mt-3">
            <div className="text-3xl font-black text-emerald-500">
              {paidGoogleProOrders.length}
            </div>
            <p className={`text-xs mt-1 ${t.textFaint}`}>
              Tỷ lệ thanh toán:{" "}
              {googleProOrders.length > 0
                ? Math.round((paidGoogleProOrders.length / googleProOrders.length) * 100)
                : 0}
              %
            </p>
          </div>
        </div>

        <div className={`p-5 rounded-2xl ${t.card} flex flex-col justify-between`}>
          <div className="flex items-center justify-between text-xs font-semibold text-amber-500">
            <span>DOANH THU AI PRO</span>
            <TrendingUp size={18} className="text-amber-500" />
          </div>
          <div className="mt-3">
            <div className="text-2xl sm:text-3xl font-black text-amber-500">
              {totalGoogleRevenue.toLocaleString("vi-VN")}đ
            </div>
            <p className={`text-xs mt-1 ${t.textFaint}`}>Đơn giá 299.000đ / đơn</p>
          </div>
        </div>

        <div className={`p-5 rounded-2xl ${t.card} flex flex-col justify-between`}>
          <div className={`flex items-center justify-between text-xs font-semibold ${t.textMuted}`}>
            <span>CHỜ THANH TOÁN</span>
            <Clock size={18} className="text-amber-400" />
          </div>
          <div className="mt-3">
            <div className={`text-3xl font-black ${t.text}`}>
              {googleProOrders.filter((o) => o.status === "pending").length}
            </div>
            <p className={`text-xs mt-1 ${t.textFaint}`}>Khách đã nhập email chờ quét QR</p>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <div className={`flex items-center gap-1.5 p-1 rounded-xl border ${t.divider} ${isDark ? "bg-black/30" : "bg-white"}`}>
          <button
            onClick={() => setTypeFilter("all")}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer ${
              typeFilter === "all" ? t.btn : t.textMuted
            }`}
          >
            Tất cả ({orders.length})
          </button>
          <button
            onClick={() => setTypeFilter("google_pro")}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition flex items-center gap-1.5 cursor-pointer ${
              typeFilter === "google_pro" ? t.btn : t.textMuted
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span>AI Pro / Google Pro ({googleProOrders.length})</span>
          </button>
          <button
            onClick={() => setTypeFilter("web")}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer ${
              typeFilter === "web" ? t.btn : t.textMuted
            }`}
          >
            Website / Thuê Web ({orders.filter((o) => o.type !== GOOGLE_PRO_ORDER_TYPE).length})
          </button>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={`text-xs sm:text-sm px-3 py-2 rounded-xl transition ${t.input} ${isDark ? "bg-[#0a0b1a]" : "bg-white"} cursor-pointer min-w-[160px]`}
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="paid">Đã thanh toán (VietQR)</option>
            <option value="pending">Chờ thanh toán</option>
            <option value="pending_quote">Chờ báo giá</option>
            <option value="completed">Đã hoàn thành</option>
            <option value="processing">Đang thực thi</option>
            <option value="cancelled">Đã hủy</option>
          </select>

          <div className="relative w-full max-w-xs">
            <Search className={`absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 ${t.textMuted}`} />
            <input
              type="text"
              placeholder="Tìm theo mã, email, SĐT..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={`w-full pl-9 pr-4 py-2 text-xs sm:text-sm rounded-xl transition ${t.input}`}
            />
          </div>
        </div>
      </div>

      {/* Table */}
      <div className={`overflow-hidden rounded-2xl ${t.card}`}>
        {loading ? (
          <div className="p-12 text-center">
            <div className="inline-block h-8 w-8 animate-spin rounded-full border-2 border-red-500 border-t-transparent" />
            <p className={`text-xs mt-3 ${t.textMuted}`}>Đang tải dữ liệu đơn hàng...</p>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className={`p-16 text-center ${t.textMuted}`}>
            <ShoppingBag className="mx-auto mb-3 h-10 w-10 opacity-20" />
            <p className={`text-base font-semibold ${t.text}`}>Không tìm thấy đơn hàng nào.</p>
            <p className="text-xs mt-1">Hãy thử đổi bộ lọc hoặc từ khóa tìm kiếm.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className={`text-xs uppercase ${t.tableHead}`}>
                <tr>
                  <th className="px-5 py-4 font-semibold">Mã Đơn</th>
                  <th className="px-5 py-4 font-semibold">Khách Hàng</th>
                  <th className="px-5 py-4 font-semibold">Dịch Vụ / Gói</th>
                  <th className="px-5 py-4 font-semibold">Số Tiền</th>
                  <th className="px-5 py-4 font-semibold">Trạng Thái</th>
                  <th className="px-5 py-4 font-semibold">Thời Gian</th>
                  <th className="px-5 py-4 font-semibold text-right">Thao Tác</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((o) => {
                  const isGooglePro = o.type === GOOGLE_PRO_ORDER_TYPE;
                  const typeLabel = getOrderTypeLabel(o);
                  const statusMeta = getAiProStatusMeta(o.status);

                  return (
                    <tr key={o.id} className={t.tableRow}>
                      <td className="px-5 py-4">
                        <span
                          className={`font-mono font-bold ${
                            isGooglePro ? "text-red-400" : "text-amber-500"
                          }`}
                        >
                          {o.code}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <div className={`font-semibold ${t.text}`}>{o.email}</div>
                        <div className={`text-xs mt-0.5 ${t.textMuted}`}>
                          {o.name}
                          {o.phone ? ` · ${o.phone}` : ""}
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <div className={`font-semibold ${t.text} flex items-center gap-1.5`}>
                          {isGooglePro && (
                            <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" />
                          )}
                          <span>{typeLabel.title}</span>
                        </div>
                        <div className={`text-xs mt-0.5 ${t.textFaint}`}>{typeLabel.sub}</div>
                      </td>

                      <td className={`px-5 py-4 font-bold ${t.text}`}>
                        {getDisplayTotal(o)}
                      </td>

                      <td className="px-5 py-4">
                        <select
                          value={o.status}
                          onChange={(e) => updateStatus(o.id, e.target.value)}
                          className={`text-xs font-bold px-2.5 py-1.5 rounded-xl outline-none cursor-pointer ${
                            isDark ? statusMeta.badgeClass : statusMeta.badgeLightClass
                          } ${isDark ? "bg-[#0a0b1a]" : "bg-white"}`}
                        >
                          <option value="paid">✓ Đã thanh toán (VietQR)</option>
                          <option value="pending">⏳ Chờ thanh toán</option>
                          <option value="pending_quote">📝 Chờ báo giá</option>
                          <option value="completed">★ Đã hoàn tất</option>
                          <option value="processing">⚙ Đang thực thi</option>
                          <option value="cancelled">✕ Đã hủy</option>
                        </select>
                      </td>

                      <td className={`px-5 py-4 whitespace-nowrap text-xs ${t.textMuted}`}>
                        {new Date(o.createdAt).toLocaleDateString("vi-VN", {
                          hour: "2-digit",
                          minute: "2-digit",
                          day: "2-digit",
                          month: "2-digit",
                          year: "numeric",
                        })}
                      </td>

                      <td className="px-5 py-4 text-right">
                        <div className="flex justify-end items-center gap-1.5">
                          <button
                            onClick={() => setViewOrder(o)}
                            className={`px-2.5 py-1.5 text-xs font-bold rounded-lg transition flex items-center gap-1 cursor-pointer ${t.btnGhost}`}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>Chi tiết</span>
                          </button>
                          <button
                            onClick={() => setDeleteTarget(o)}
                            className="p-1.5 rounded-lg hover:bg-red-500/20 text-red-400 transition cursor-pointer"
                            title="Xóa đơn hàng"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Chi tiết */}
      {viewOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4 overflow-y-auto">
          <div className={`w-full max-w-xl rounded-3xl p-6 sm:p-8 shadow-2xl ${t.modal} my-8`}>
            <div className={`flex justify-between items-start mb-6 pb-4 border-b ${t.divider}`}>
              <div>
                <div className="flex items-center gap-2">
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-md ${t.badgeAmber}`}>
                    {getOrderTypeLabel(viewOrder).title}
                  </span>
                  <h3 className={`text-xl font-black ${t.text}`}>{viewOrder.code}</h3>
                </div>
                <p className={`text-xs mt-1 ${t.textMuted}`}>
                  Tạo lúc: {new Date(viewOrder.createdAt).toLocaleString("vi-VN")}
                </p>
              </div>

              <button
                onClick={() => setViewOrder(null)}
                className={`p-2 rounded-xl transition cursor-pointer ${t.btnGhost}`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-5">
              <div className={`rounded-2xl p-4 space-y-2 border ${t.divider} ${isDark ? "bg-white/[0.04]" : "bg-gray-50"}`}>
                <div className="flex justify-between items-center">
                  <span className={`text-xs font-semibold uppercase ${t.textMuted}`}>Khách hàng:</span>
                  <strong className={`text-sm ${t.text}`}>{viewOrder.name}</strong>
                </div>
                <div className={`flex justify-between items-center pt-2 border-t ${t.divider}`}>
                  <span className={`text-xs font-semibold uppercase ${t.textMuted}`}>Email:</span>
                  <div className="flex items-center gap-2">
                    <strong className={`text-sm font-mono ${t.text}`}>{viewOrder.email}</strong>
                    <button
                      onClick={() => copyToClipboard(viewOrder.email, "email")}
                      className={`${t.textMuted} cursor-pointer`}
                    >
                      <Copy size={14} />
                    </button>
                  </div>
                </div>
                {viewOrder.phone && (
                  <div className={`flex justify-between items-center pt-2 border-t ${t.divider}`}>
                    <span className={`text-xs font-semibold uppercase ${t.textMuted}`}>SĐT / Zalo:</span>
                    <strong className={`text-sm ${t.text}`}>{viewOrder.phone}</strong>
                  </div>
                )}
                <div className={`flex justify-between items-center pt-2 border-t ${t.divider}`}>
                  <span className={`text-xs font-semibold uppercase ${t.textMuted}`}>Trạng thái:</span>
                  <span className={`px-2.5 py-0.5 rounded-md text-xs font-bold ${isDark ? getAiProStatusMeta(viewOrder.status).badgeClass : getAiProStatusMeta(viewOrder.status).badgeLightClass}`}>
                    {getAiProStatusMeta(viewOrder.status).label}
                  </span>
                </div>
              </div>

              {viewOrder.type === GOOGLE_PRO_ORDER_TYPE ? (
                <div className={`border-2 border-red-500/40 rounded-2xl p-5 space-y-4 ${isDark ? "bg-black/30" : "bg-red-50/40"}`}>
                  <div className="flex items-center justify-between">
                    <div className={`flex items-center gap-2 text-sm font-bold ${t.text}`}>
                      <Sparkles size={18} className="text-amber-400" />
                      <span>Link Kích Hoạt Google One (Gia Đình)</span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={customLink}
                        onChange={(e) => setCustomLink(e.target.value)}
                        placeholder="https://one.google.com/family/join?token=..."
                        className={`flex-1 rounded-xl px-3 py-2 text-xs font-mono ${t.input}`}
                      />
                      <button
                        onClick={handleSaveActivationLink}
                        disabled={isSavingLink}
                        className={`px-4 py-2 font-bold text-xs rounded-xl transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${t.btn}`}
                      >
                        {isSavingLink ? <RefreshCw size={13} className="animate-spin" /> : <Check size={13} />}
                        <span>Lưu Link</span>
                      </button>
                    </div>

                    {saveSuccess && (
                      <p className="text-xs text-emerald-400 font-semibold flex items-center gap-1">
                        <CheckCircle2 size={13} />
                        <span>Đã cập nhật link kích hoạt cho đơn hàng {viewOrder.code}!</span>
                      </p>
                    )}

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        onClick={() => copyToClipboard(customLink, "link")}
                        className={`text-xs flex items-center gap-1 px-2.5 py-1 rounded-lg transition cursor-pointer ${t.btnGhost}`}
                      >
                        <Copy size={12} />
                        <span>{copiedText === "link" ? "Đã sao chép link!" : "Sao chép link"}</span>
                      </button>

                      <a
                        href={customLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-sky-400 hover:text-sky-300 flex items-center gap-1 bg-sky-500/10 px-2.5 py-1 rounded-lg transition"
                      >
                        <ExternalLink size={12} />
                        <span>Mở thử link</span>
                      </a>
                    </div>
                  </div>
                </div>
              ) : (
                viewOrder.details && (
                  <div className={`rounded-2xl p-4 border space-y-2 text-xs ${t.divider} ${isDark ? "bg-white/[0.03]" : "bg-gray-50"}`}>
                    <div className={`font-bold uppercase tracking-wider ${t.textMuted}`}>
                      Chi tiết cấu hình / Yêu cầu
                    </div>
                    <pre className={`whitespace-pre-wrap font-mono text-[11px] overflow-x-auto ${t.text}`}>
                      {JSON.stringify(viewOrder.details, null, 2)}
                    </pre>
                  </div>
                )
              )}

              <div className={`flex flex-wrap items-center justify-between gap-3 pt-4 border-t ${t.divider}`}>
                <div className="flex items-center gap-2">
                  {viewOrder.status !== "paid" && (
                    <button
                      onClick={() => updateStatus(viewOrder.id, "paid")}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 size={14} />
                      <span>Duyệt Đã Thanh Toán</span>
                    </button>
                  )}

                  {viewOrder.status !== "completed" && (
                    <button
                      onClick={() => updateStatus(viewOrder.id, "completed")}
                      className="px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs rounded-xl transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <Check size={14} />
                      <span>Đánh Dấu Hoàn Tất</span>
                    </button>
                  )}
                </div>

                <button
                  onClick={() => setViewOrder(null)}
                  className={`px-5 py-2 text-xs font-bold rounded-xl transition cursor-pointer ${t.btnGhost}`}
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Xóa */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className={`w-full max-w-sm rounded-3xl p-6 shadow-2xl ${t.modal}`}>
            <h3 className={`text-lg font-bold ${t.text}`}>Xóa đơn {deleteTarget.code}?</h3>
            <p className={`mt-2 text-xs ${t.textMuted}`}>
              Bạn có chắc chắn muốn xóa vĩnh viễn đơn hàng này? Thao tác không thể hoàn tác.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setDeleteTarget(null)}
                className={`px-4 py-2 text-xs font-bold rounded-xl cursor-pointer ${t.btnGhost}`}
              >
                Hủy
              </button>
              <button
                onClick={doDelete}
                className="px-4 py-2 text-xs font-bold rounded-xl bg-red-600 hover:bg-red-500 text-white cursor-pointer"
              >
                Xóa vĩnh viễn
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
