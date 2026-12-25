"use client";

import { useState, useEffect, useMemo } from "react";
import {
  Sparkles,
  RefreshCw,
  Plus,
  Search,
  CheckCircle2,
  Clock,
  TrendingUp,
  Zap,
  AlertTriangle,
  Copy,
  ExternalLink,
  Eye,
  Trash2,
  X,
  Check,
  Users,
  Settings,
  Download,
  ShieldAlert,
  Pencil,
  Calendar,
} from "lucide-react";
import type { TC } from "./types";
import {
  getAiProStatusMeta,
  type AiProAdminConfig,
  type AiProFamilyGroup,
  type AiProLifecycleInfo,
} from "@/lib/google-pro-config";

interface AiProOrder {
  id: string;
  code: string;
  name: string;
  email: string;
  phone: string | null;
  type: string;
  status: string;
  details: Record<string, unknown> | null;
  createdAt: string;
  updatedAt?: string;
  lifecycle: AiProLifecycleInfo;
}

interface AiProStats {
  total: number;
  pending: number;
  paid: number;
  completed: number;
  cancelled: number;
  expiringSoon: number;
  expired: number;
  totalRevenue: number;
}

interface Props {
  t: TC;
  isDark: boolean;
  onPendingCountChange?: (count: number) => void;
}

function toDateInputValue(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function AiProManager({ t, isDark, onPendingCountChange }: Props) {
  const [subTab, setSubTab] = useState<"orders" | "families" | "config">("orders");
  const [orders, setOrders] = useState<AiProOrder[]>([]);
  const [config, setConfig] = useState<AiProAdminConfig | null>(null);
  const [familyGroups, setFamilyGroups] = useState<AiProFamilyGroup[]>([]);
  const [slotUsage, setSlotUsage] = useState<Record<string, number>>({});
  const [hasEnvWebhookSecret, setHasEnvWebhookSecret] = useState(false);
  const [stats, setStats] = useState<AiProStats>({
    total: 0,
    pending: 0,
    paid: 0,
    completed: 0,
    cancelled: 0,
    expiringSoon: 0,
    expired: 0,
    totalRevenue: 0,
  });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [copiedText, setCopiedText] = useState<string | null>(null);

  // Create manual order modal
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    email: "",
    name: "",
    phone: "",
    status: "paid",
    paymentMethod: "Zalo / Chuyển khoản trực tiếp",
    amount: "299000",
    durationMonths: "18",
    familyGroupId: "",
    activationLink: "",
    notes: "",
  });
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");

  // Edit/Detail modal
  const [selectedOrder, setSelectedOrder] = useState<AiProOrder | null>(null);
  const [editForm, setEditForm] = useState({
    name: "",
    email: "",
    phone: "",
    status: "pending",
    familyGroupId: "",
    activationLink: "",
    paidAt: "",
    activatedAt: "",
    expiresAt: "",
    paymentMethod: "",
    notes: "",
  });
  const [savingOrder, setSavingOrder] = useState(false);
  const [saveOrderMsg, setSaveOrderMsg] = useState("");

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = useState<AiProOrder | null>(null);

  // Family Group modal
  const [isFamilyModalOpen, setIsFamilyModalOpen] = useState(false);
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [familyForm, setFamilyForm] = useState({
    name: "",
    ownerEmail: "",
    inviteLink: "",
    maxSlots: "5",
    active: true,
    notes: "",
  });
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState("");

  const fetchAll = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/admin/ai-pro", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load AI Pro data");
      const data = await res.json();
      setOrders(Array.isArray(data.orders) ? data.orders : []);
      setConfig(data.config || null);
      setFamilyGroups(Array.isArray(data.familyGroups) ? data.familyGroups : []);
      setSlotUsage(data.slotUsage || {});
      setHasEnvWebhookSecret(Boolean(data.hasEnvWebhookSecret));
      if (data.stats) {
        setStats(data.stats);
        onPendingCountChange?.((data.stats.pending || 0) + (data.stats.paid || 0));
      }
      if (data.config) {
        setCreateForm((prev) => ({
          ...prev,
          amount: String(data.config.price),
          durationMonths: String(data.config.durationMonths),
        }));
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let ignore = false;
    const loadInitial = async () => {
      try {
        const res = await fetch("/api/admin/ai-pro", { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        if (ignore) return;
        setOrders(Array.isArray(data.orders) ? data.orders : []);
        setConfig(data.config || null);
        setFamilyGroups(Array.isArray(data.familyGroups) ? data.familyGroups : []);
        setSlotUsage(data.slotUsage || {});
        setHasEnvWebhookSecret(Boolean(data.hasEnvWebhookSecret));
        if (data.stats) {
          setStats(data.stats);
          onPendingCountChange?.((data.stats.pending || 0) + (data.stats.paid || 0));
        }
        if (data.config) {
          setCreateForm((prev) => ({
            ...prev,
            amount: String(data.config.price),
            durationMonths: String(data.config.durationMonths),
          }));
        }
      } catch (e) {
        console.error(e);
      } finally {
        if (!ignore) setLoading(false);
      }
    };
    void loadInitial();
    return () => {
      ignore = true;
    };
  }, [onPendingCountChange]);

  const copyText = (value: string, key: string) => {
    navigator.clipboard.writeText(value);
    setCopiedText(key);
    setTimeout(() => setCopiedText(null), 2000);
  };

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      const details = (o.details || {}) as Record<string, unknown>;
      const familyName = String(details.familyGroupName || "").toLowerCase();
      const matchSearch =
        !q ||
        o.code.toLowerCase().includes(q) ||
        o.email.toLowerCase().includes(q) ||
        o.name.toLowerCase().includes(q) ||
        (o.phone && o.phone.toLowerCase().includes(q)) ||
        familyName.includes(q);

      if (!matchSearch) return false;

      if (statusFilter === "all") return true;
      if (statusFilter === "expiring_soon") {
        return o.lifecycle?.lifecycleState === "expiring_soon";
      }
      if (statusFilter === "expired") {
        return o.lifecycle?.lifecycleState === "expired";
      }
      return o.status === statusFilter;
    });
  }, [orders, search, statusFilter]);

  const openDetailModal = (order: AiProOrder) => {
    const details = (order.details || {}) as Record<string, unknown>;
    setSelectedOrder(order);
    setSaveOrderMsg("");
    setEditForm({
      name: order.name || "",
      email: order.email || "",
      phone: order.phone || "",
      status: order.status || "pending",
      familyGroupId: String(details.familyGroupId || ""),
      activationLink: String(
        details.activationLink || config?.defaultActivationLink || ""
      ),
      paidAt: toDateInputValue(order.lifecycle?.paidAt),
      activatedAt: toDateInputValue(order.lifecycle?.activatedAt),
      expiresAt: toDateInputValue(order.lifecycle?.expiresAt),
      paymentMethod: String(details.paymentMethod || ""),
      notes: String(details.notes || ""),
    });
  };

  const quickUpdateStatus = async (order: AiProOrder, nextStatus: string) => {
    try {
      const res = await fetch(`/api/admin/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        await fetchAll();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleSaveOrderDetails = async () => {
    if (!selectedOrder) return;
    setSavingOrder(true);
    setSaveOrderMsg("");
    try {
      const res = await fetch(`/api/admin/orders/${selectedOrder.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editForm.name,
          email: editForm.email,
          phone: editForm.phone,
          status: editForm.status,
          familyGroupId: editForm.familyGroupId || null,
          activationLink: editForm.activationLink,
          paidAt: editForm.paidAt ? new Date(editForm.paidAt).toISOString() : undefined,
          activatedAt: editForm.activatedAt
            ? new Date(editForm.activatedAt).toISOString()
            : undefined,
          expiresAt: editForm.expiresAt
            ? new Date(editForm.expiresAt).toISOString()
            : undefined,
          paymentMethod: editForm.paymentMethod,
          notes: editForm.notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSaveOrderMsg(data.error || "Không thể cập nhật đơn hàng.");
      } else {
        setSaveOrderMsg("Đã lưu thay đổi thành công!");
        await fetchAll();
      }
    } catch {
      setSaveOrderMsg("Lỗi kết nối khi lưu đơn hàng.");
    } finally {
      setSavingOrder(false);
    }
  };

  const handleCreateManualOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError("");
    setCreating(true);
    try {
      const res = await fetch("/api/admin/ai-pro", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: createForm.email,
          name: createForm.name,
          phone: createForm.phone,
          status: createForm.status,
          paymentMethod: createForm.paymentMethod,
          amount: Number(createForm.amount) || config?.price || 299000,
          durationMonths:
            Number(createForm.durationMonths) || config?.durationMonths || 18,
          familyGroupId: createForm.familyGroupId || undefined,
          activationLink: createForm.activationLink || undefined,
          notes: createForm.notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCreateError(data.error || "Không thể tạo đơn.");
      } else {
        setIsCreateOpen(false);
        setCreateForm({
          email: "",
          name: "",
          phone: "",
          status: "paid",
          paymentMethod: "Zalo / Chuyển khoản trực tiếp",
          amount: String(config?.price || 299000),
          durationMonths: String(config?.durationMonths || 18),
          familyGroupId: "",
          activationLink: "",
          notes: "",
        });
        await fetchAll();
      }
    } catch {
      setCreateError("Lỗi kết nối server.");
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteOrder = async () => {
    if (!deleteTarget) return;
    try {
      const res = await fetch(`/api/admin/orders/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        if (selectedOrder?.id === deleteTarget.id) setSelectedOrder(null);
        await fetchAll();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setDeleteTarget(null);
    }
  };

  const handleExportCsv = () => {
    const header = [
      "Code",
      "Email",
      "Name",
      "Phone",
      "Status",
      "Amount",
      "FamilyGroup",
      "PaidAt",
      "ActivatedAt",
      "ExpiresAt",
      "CreatedAt",
    ];
    const rows = filteredOrders.map((o) => {
      const d = (o.details || {}) as Record<string, unknown>;
      return [
        o.code,
        o.email,
        o.name,
        o.phone || "",
        o.status,
        String(d.amount || config?.price || 299000),
        String(d.familyGroupName || ""),
        o.lifecycle?.paidAt || "",
        o.lifecycle?.activatedAt || "",
        o.lifecycle?.expiresAt || "",
        o.createdAt,
      ].map((cell) => `"${String(cell).replace(/"/g, '""')}"`);
    });
    const csv = "\uFEFF" + [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ai-pro-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const openAddFamily = () => {
    setEditingGroupId(null);
    setFamilyForm({
      name: `Family #${familyGroups.length + 1}`,
      ownerEmail: "",
      inviteLink: "",
      maxSlots: "5",
      active: true,
      notes: "",
    });
    setIsFamilyModalOpen(true);
  };

  const openEditFamily = (g: AiProFamilyGroup) => {
    setEditingGroupId(g.id);
    setFamilyForm({
      name: g.name,
      ownerEmail: g.ownerEmail,
      inviteLink: g.inviteLink,
      maxSlots: String(g.maxSlots),
      active: g.active,
      notes: g.notes || "",
    });
    setIsFamilyModalOpen(true);
  };

  const persistSettings = async (
    nextConfig: AiProAdminConfig | null,
    nextGroups: AiProFamilyGroup[],
    msg: string
  ) => {
    setSavingSettings(true);
    setSettingsMsg("");
    try {
      const res = await fetch("/api/admin/ai-pro", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          config: nextConfig,
          familyGroups: nextGroups,
        }),
      });
      if (res.ok) {
        setSettingsMsg(msg);
        await fetchAll();
        setTimeout(() => setSettingsMsg(""), 3000);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveFamilyGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    const maxSlots = Math.max(1, Math.min(20, Number(familyForm.maxSlots) || 5));
    let nextGroups: AiProFamilyGroup[];
    if (editingGroupId) {
      nextGroups = familyGroups.map((g) =>
        g.id === editingGroupId
          ? {
              ...g,
              name: familyForm.name.trim(),
              ownerEmail: familyForm.ownerEmail.trim().toLowerCase(),
              inviteLink: familyForm.inviteLink.trim(),
              maxSlots,
              active: familyForm.active,
              notes: familyForm.notes.trim(),
            }
          : g
      );
    } else {
      const newGroup: AiProFamilyGroup = {
        id: `fam_${Date.now().toString(36)}`,
        name: familyForm.name.trim(),
        ownerEmail: familyForm.ownerEmail.trim().toLowerCase(),
        inviteLink: familyForm.inviteLink.trim(),
        maxSlots,
        active: familyForm.active,
        notes: familyForm.notes.trim(),
        createdAt: new Date().toISOString(),
      };
      nextGroups = [...familyGroups, newGroup];
    }

    await persistSettings(config, nextGroups, "Đã cập nhật kho nhóm Google Family!");
    setIsFamilyModalOpen(false);
  };

  const handleDeleteFamilyGroup = async (groupId: string) => {
    if (!confirm("Xóa nhóm Google Family này? Các đơn cũ vẫn giữ nguyên lịch sử.")) return;
    const nextGroups = familyGroups.filter((g) => g.id !== groupId);
    await persistSettings(config, nextGroups, "Đã xóa nhóm Google Family.");
  };

  const handleSaveConfigForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config) return;
    await persistSettings(config, familyGroups, "Đã lưu cấu hình gói AI Pro!");
  };

  const extendBy18Months = () => {
    const base = editForm.activatedAt || new Date().toISOString().slice(0, 10);
    const d = new Date(base);
    d.setMonth(d.getMonth() + (config?.durationMonths || 18));
    setEditForm((f) => ({
      ...f,
      activatedAt: base,
      expiresAt: toDateInputValue(d.toISOString()),
    }));
  };

  const renderLifecycleBadge = (order: AiProOrder) => {
    const lc = order.lifecycle;
    if (!lc || lc.lifecycleState === "unactivated") {
      return <span className={`text-xs ${t.textFaint}`}>Chưa kích hoạt</span>;
    }
    if (lc.lifecycleState === "cancelled") {
      return <span className={`text-xs ${t.textFaint}`}>Đã hủy</span>;
    }
    const expStr = lc.expiresAt
      ? new Date(lc.expiresAt).toLocaleDateString("vi-VN")
      : "—";
    if (lc.lifecycleState === "expired") {
      return (
        <div>
          <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold bg-red-500/15 text-red-400">
            Hết hạn ({expStr})
          </span>
        </div>
      );
    }
    if (lc.lifecycleState === "expiring_soon") {
      return (
        <div>
          <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold bg-amber-500/15 text-amber-400">
            Còn {lc.daysRemaining} ngày
          </span>
          <div className={`text-[11px] mt-0.5 ${t.textFaint}`}>Hết: {expStr}</div>
        </div>
      );
    }
    return (
      <div>
        <span className={`text-xs font-semibold ${isDark ? "text-emerald-300" : "text-emerald-700"}`}>
          Còn {lc.daysRemaining ?? "—"} ngày
        </span>
        <div className={`text-[11px] mt-0.5 ${t.textFaint}`}>Hết: {expStr}</div>
      </div>
    );
  };

  const webhookMissingSecret = !hasEnvWebhookSecret && !config?.webhookSecret;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className={`text-2xl font-bold tracking-tight ${t.text}`}>
              Quản Lý Gói AI Pro (Google One 5TB + Gemini)
            </h2>
            <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${t.badgeAmber}`}>
              {config?.durationMonths || 18} tháng · {(config?.price || 299000).toLocaleString("vi-VN")}đ
            </span>
          </div>
          <p className={`mt-1 text-sm ${t.textMuted}`}>
            Quản lý đơn đăng ký gói AI Pro, duyệt VietQR, gán nhóm Google Family (5 slot/nhóm), theo dõi hạn 18 tháng và cấu hình link kích hoạt.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={fetchAll}
            className={`px-3 py-2 text-xs sm:text-sm rounded-xl flex items-center gap-1.5 transition cursor-pointer ${t.btnGhost}`}
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            <span>Làm mới</span>
          </button>
          <button
            onClick={handleExportCsv}
            className={`px-3 py-2 text-xs sm:text-sm rounded-xl flex items-center gap-1.5 transition cursor-pointer ${t.btnGhost}`}
          >
            <Download size={14} />
            <span>Xuất CSV</span>
          </button>
          <button
            onClick={() => setIsCreateOpen(true)}
            className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl flex items-center gap-1.5 transition cursor-pointer ${t.btn}`}
          >
            <Plus size={15} />
            <span>Tạo đơn AI Pro</span>
          </button>
        </div>
      </div>

      {/* Security Alert if webhook secret not configured */}
      {webhookMissingSecret && (
        <div
          className={`rounded-2xl p-4 border flex flex-wrap items-center justify-between gap-3 ${
            isDark
              ? "bg-amber-500/10 border-amber-500/30 text-amber-200"
              : "bg-amber-50 border-amber-200 text-amber-800"
          }`}
        >
          <div className="flex items-start gap-2.5 text-xs sm:text-sm">
            <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5 text-amber-400" />
            <div>
              <strong>Cảnh báo bảo mật Webhook:</strong> Chưa cấu hình{" "}
              <code>PAYMENT_WEBHOOK_SECRET</code> hoặc mã bí mật Webhook. Vào tab{" "}
              <strong>Cấu hình Gói & VietQR</strong> để đặt Webhook Secret chống giả mạo giao dịch.
            </div>
          </div>
          <button
            onClick={() => setSubTab("config")}
            className="text-xs font-bold px-3 py-1.5 rounded-lg bg-amber-500 text-black hover:bg-amber-400 transition cursor-pointer"
          >
            Cấu hình ngay
          </button>
        </div>
      )}

      {/* Sub-tabs */}
      <div className={`flex flex-wrap gap-2 border-b pb-3 ${t.divider}`}>
        {[
          { id: "orders" as const, label: `Đơn đăng ký (${stats.total})`, icon: Zap },
          {
            id: "families" as const,
            label: `Kho nhóm Google Family (${familyGroups.length})`,
            icon: Users,
          },
          { id: "config" as const, label: "Cấu hình Gói & VietQR", icon: Settings },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setSubTab(tab.id)}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 transition cursor-pointer ${
                active ? t.btn : t.btnGhost
              }`}
            >
              <Icon size={15} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* SUB-TAB 1: ORDERS */}
      {subTab === "orders" && (
        <div className="space-y-5">
          {/* KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
            <div className={`p-4 rounded-2xl ${t.card}`}>
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className={t.textMuted}>TỔNG ĐƠN AI PRO</span>
                <Zap size={16} className="text-red-400" />
              </div>
              <div className={`text-2xl font-black mt-2 ${t.text}`}>{stats.total}</div>
              <div className={`text-xs mt-1 ${t.textFaint}`}>
                Hoàn tất: {stats.completed}
              </div>
            </div>

            <div className={`p-4 rounded-2xl ${t.card}`}>
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className={t.textMuted}>CHỜ THANH TOÁN</span>
                <Clock size={16} className="text-amber-400" />
              </div>
              <div className="text-2xl font-black mt-2 text-amber-400">{stats.pending}</div>
              <div className={`text-xs mt-1 ${t.textFaint}`}>Chờ quét VietQR</div>
            </div>

            <div className={`p-4 rounded-2xl ${t.card}`}>
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className={t.textMuted}>ĐÃ TT / CẦN KÍCH HOẠT</span>
                <CheckCircle2 size={16} className="text-emerald-400" />
              </div>
              <div className="text-2xl font-black mt-2 text-emerald-400">
                {stats.paid + stats.completed}
              </div>
              <div className={`text-xs mt-1 ${t.textFaint}`}>
                Chờ bấm kích hoạt: {stats.paid}
              </div>
            </div>

            <div className={`p-4 rounded-2xl ${t.card}`}>
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className={t.textMuted}>DOANH THU AI PRO</span>
                <TrendingUp size={16} className="text-sky-400" />
              </div>
              <div className="text-xl sm:text-2xl font-black mt-2 text-sky-400">
                {stats.totalRevenue.toLocaleString("vi-VN")}đ
              </div>
              <div className={`text-xs mt-1 ${t.textFaint}`}>
                Đơn giá {(config?.price || 299000).toLocaleString("vi-VN")}đ
              </div>
            </div>

            <div className={`p-4 rounded-2xl ${t.card}`}>
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className={t.textMuted}>SẮP / ĐÃ HẾT HẠN</span>
                <AlertTriangle size={16} className="text-orange-400" />
              </div>
              <div className="text-2xl font-black mt-2 text-orange-400">
                {stats.expiringSoon + stats.expired}
              </div>
              <div className={`text-xs mt-1 ${t.textFaint}`}>
                Sắp hết: {stats.expiringSoon} · Hết: {stats.expired}
              </div>
            </div>
          </div>

          {/* Filters */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: "all", label: "Tất cả" },
                { id: "pending", label: "Chờ TT" },
                { id: "paid", label: "Đã TT (VietQR)" },
                { id: "completed", label: "Đã kích hoạt" },
                { id: "expiring_soon", label: "Sắp hết hạn" },
                { id: "expired", label: "Đã hết hạn" },
                { id: "cancelled", label: "Đã hủy" },
              ].map((f) => (
                <button
                  key={f.id}
                  onClick={() => setStatusFilter(f.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                    statusFilter === f.id ? t.btn : t.btnGhost
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-72">
              <Search
                className={`absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 ${t.textMuted}`}
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm mã GG18M, Gmail, SĐT, Family..."
                className={`w-full pl-9 pr-4 py-2 text-xs sm:text-sm rounded-xl ${t.input}`}
              />
            </div>
          </div>

          {/* Orders Table */}
          <div className={`overflow-hidden rounded-2xl ${t.card}`}>
            {loading ? (
              <div className="p-12 text-center">
                <div className="inline-block h-7 w-7 animate-spin rounded-full border-2 border-red-500 border-t-transparent" />
                <p className={`text-xs mt-3 ${t.textMuted}`}>Đang tải danh sách đơn AI Pro...</p>
              </div>
            ) : filteredOrders.length === 0 ? (
              <div className={`p-14 text-center ${t.textMuted}`}>
                <Sparkles className="mx-auto mb-3 h-9 w-9 opacity-25" />
                <p className={`text-sm font-semibold ${t.text}`}>
                  Chưa có đơn hàng AI Pro nào khớp bộ lọc.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className={`text-xs uppercase ${t.tableHead}`}>
                    <tr>
                      <th className="px-4 py-3.5 font-semibold">Mã Đơn</th>
                      <th className="px-4 py-3.5 font-semibold">Gmail / Khách</th>
                      <th className="px-4 py-3.5 font-semibold">Nhóm Family / Nguồn</th>
                      <th className="px-4 py-3.5 font-semibold">Số Tiền</th>
                      <th className="px-4 py-3.5 font-semibold">Trạng Thái</th>
                      <th className="px-4 py-3.5 font-semibold">Hạn 18 Tháng</th>
                      <th className="px-4 py-3.5 font-semibold text-right">Thao Tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOrders.map((o) => {
                      const d = (o.details || {}) as Record<string, unknown>;
                      const amount = Number(d.amount || config?.price || 299000);
                      const familyName = String(d.familyGroupName || "");
                      const paymentMethod = String(d.paymentMethod || "VietQR");
                      const statusMeta = getAiProStatusMeta(o.status);
                      const link = String(
                        d.activationLink || config?.defaultActivationLink || ""
                      );
                      const isPlaceholderLink = link.includes("ACTIVE_LOOP_GOOGLE_PRO_18M");

                      return (
                        <tr key={o.id} className={t.tableRow}>
                          <td className="px-4 py-3.5">
                            <button
                              onClick={() => copyText(o.code, `code-${o.id}`)}
                              className="font-mono font-bold text-red-400 hover:underline cursor-pointer text-left"
                              title="Click để sao chép mã"
                            >
                              {o.code}
                            </button>
                            <div className={`text-[11px] mt-0.5 ${t.textFaint}`}>
                              {new Date(o.createdAt).toLocaleDateString("vi-VN")}
                            </div>
                          </td>

                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-1.5">
                              <span className={`font-semibold ${t.text}`}>{o.email}</span>
                              <button
                                onClick={() => copyText(o.email, `email-${o.id}`)}
                                className={`${t.textFaint} hover:opacity-100 cursor-pointer`}
                                title="Sao chép Gmail"
                              >
                                <Copy size={12} />
                              </button>
                              {copiedText === `email-${o.id}` && (
                                <span className="text-[10px] text-emerald-400 font-semibold">
                                  Đã chép
                                </span>
                              )}
                            </div>
                            <div className={`text-xs mt-0.5 ${t.textMuted}`}>
                              {o.name}
                              {o.phone ? ` · ${o.phone}` : ""}
                            </div>
                          </td>

                          <td className="px-4 py-3.5">
                            {familyName ? (
                              <span className={`text-xs font-semibold px-2 py-0.5 rounded-md ${t.badgeGreen}`}>
                                {familyName}
                              </span>
                            ) : (
                              <span className={`text-xs ${t.textFaint}`}>
                                {isPlaceholderLink ? "Chưa gán link thực" : "Link mặc định/riêng"}
                              </span>
                            )}
                            <div className={`text-[11px] mt-1 ${t.textFaint}`}>
                              {paymentMethod}
                            </div>
                          </td>

                          <td className={`px-4 py-3.5 font-bold ${t.text}`}>
                            {amount.toLocaleString("vi-VN")}đ
                          </td>

                          <td className="px-4 py-3.5">
                            <select
                              value={o.status}
                              onChange={(e) => quickUpdateStatus(o, e.target.value)}
                              className={`text-xs px-2.5 py-1.5 rounded-xl cursor-pointer outline-none ${
                                isDark ? statusMeta.badgeClass : statusMeta.badgeLightClass
                              } ${isDark ? "bg-[#0a0b1a]" : "bg-white"}`}
                            >
                              <option value="pending">Chờ thanh toán</option>
                              <option value="paid">Đã thanh toán (VietQR)</option>
                              <option value="processing">Đang xử lý</option>
                              <option value="completed">Đã kích hoạt 5TB</option>
                              <option value="cancelled">Đã hủy</option>
                            </select>
                          </td>

                          <td className="px-4 py-3.5">{renderLifecycleBadge(o)}</td>

                          <td className="px-4 py-3.5 text-right">
                            <div className="flex justify-end items-center gap-1.5">
                              {o.status === "pending" && (
                                <button
                                  onClick={() => quickUpdateStatus(o, "paid")}
                                  className="px-2.5 py-1.5 text-xs font-bold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition cursor-pointer"
                                  title="Xác nhận đã nhận tiền"
                                >
                                  Duyệt TT
                                </button>
                              )}
                              {o.status === "paid" && (
                                <button
                                  onClick={() => quickUpdateStatus(o, "completed")}
                                  className="px-2.5 py-1.5 text-xs font-bold rounded-lg bg-sky-600 hover:bg-sky-500 text-white transition cursor-pointer"
                                  title="Đánh dấu khách đã vào Family thành công"
                                >
                                  Kích hoạt
                                </button>
                              )}
                              <button
                                onClick={() => openDetailModal(o)}
                                className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg flex items-center gap-1 cursor-pointer ${t.btnGhost}`}
                              >
                                <Eye size={13} />
                                <span>Quản lý</span>
                              </button>
                              <button
                                onClick={() => setDeleteTarget(o)}
                                className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/15 transition cursor-pointer"
                                title="Xóa đơn"
                              >
                                <Trash2 size={15} />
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
        </div>
      )}

      {/* SUB-TAB 2: FAMILY GROUPS */}
      {subTab === "families" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className={`text-lg font-bold ${t.text}`}>
                Kho Nhóm Google Family (Tự động cấp slot khi khách thanh toán)
              </h3>
              <p className={`text-xs mt-1 ${t.textMuted}`}>
                Mỗi nhóm Google Family thường chứa tối đa 5 thành viên. Khi đơn được duyệt, hệ thống tự chọn nhóm còn trống nếu bật Tự động gán slot.
              </p>
            </div>
            <button
              onClick={openAddFamily}
              className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer ${t.btn}`}
            >
              <Plus size={15} />
              <span>Thêm nhóm Family</span>
            </button>
          </div>

          {settingsMsg && (
            <div className="p-3 rounded-xl bg-emerald-500/15 text-emerald-400 text-xs font-semibold">
              {settingsMsg}
            </div>
          )}

          {familyGroups.length === 0 ? (
            <div className={`p-12 rounded-2xl text-center ${t.card}`}>
              <Users className={`mx-auto mb-3 h-9 w-9 opacity-25 ${t.text}`} />
              <p className={`text-sm font-semibold ${t.text}`}>
                Chưa có nhóm Google Family nào trong kho.
              </p>
              <p className={`text-xs mt-1 ${t.textMuted}`}>
                Thêm nhóm Family kèm link mời để tự động phân phối slot cho khách hàng đăng ký gói AI Pro.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {familyGroups.map((g) => {
                const used = slotUsage[g.id] || 0;
                const pct = Math.min(100, Math.round((used / g.maxSlots) * 100));
                const members = orders.filter((o) => {
                  const d = (o.details || {}) as Record<string, unknown>;
                  return (
                    d.familyGroupId === g.id &&
                    (o.status === "paid" || o.status === "completed" || o.status === "processing")
                  );
                });

                return (
                  <div key={g.id} className={`p-5 rounded-2xl space-y-3 ${t.card}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className={`font-bold ${t.text}`}>{g.name}</h4>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              g.active ? t.badgeGreen : t.badge
                            }`}
                          >
                            {g.active ? "Đang hoạt động" : "Tạm tắt"}
                          </span>
                        </div>
                        {g.ownerEmail && (
                          <div className={`text-xs mt-0.5 ${t.textMuted}`}>
                            Chủ Family: {g.ownerEmail}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => openEditFamily(g)}
                          className={`p-1.5 rounded-lg cursor-pointer ${t.btnGhost}`}
                          title="Chỉnh sửa"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          onClick={() => handleDeleteFamilyGroup(g.id)}
                          className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/15 cursor-pointer"
                          title="Xóa nhóm"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    {/* Slot bar */}
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className={t.textMuted}>Slot đã dùng</span>
                        <span className={`font-bold ${used >= g.maxSlots ? "text-red-400" : t.text}`}>
                          {used} / {g.maxSlots} slot
                        </span>
                      </div>
                      <div className={`h-2 rounded-full overflow-hidden ${isDark ? "bg-white/10" : "bg-gray-200"}`}>
                        <div
                          className={`h-full transition-all ${
                            used >= g.maxSlots ? "bg-red-500" : "bg-emerald-500"
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className={`font-mono truncate ${t.textFaint}`}>
                        {g.inviteLink || "Chưa có link mời"}
                      </span>
                      {g.inviteLink && (
                        <button
                          onClick={() => copyText(g.inviteLink, `fam-${g.id}`)}
                          className={`px-2 py-1 rounded-md shrink-0 cursor-pointer ${t.btnGhost}`}
                        >
                          {copiedText === `fam-${g.id}` ? "Đã chép" : "Chép link"}
                        </button>
                      )}
                    </div>

                    {members.length > 0 && (
                      <div className={`pt-2 border-t text-xs space-y-1 ${t.divider}`}>
                        <div className={`font-semibold ${t.textMuted}`}>
                          Thành viên trong nhóm:
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {members.map((m) => (
                            <button
                              key={m.id}
                              onClick={() => openDetailModal(m)}
                              className={`px-2 py-0.5 rounded-md text-[11px] cursor-pointer ${t.badge}`}
                            >
                              {m.email} ({m.code})
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 3: CONFIG */}
      {subTab === "config" && config && (
        <form onSubmit={handleSaveConfigForm} className={`p-6 rounded-2xl space-y-5 ${t.card}`}>
          <div className="flex items-center justify-between">
            <div>
              <h3 className={`text-lg font-bold ${t.text}`}>
                Cấu Hình Gói AI Pro, VietQR & Webhook
              </h3>
              <p className={`text-xs mt-1 ${t.textMuted}`}>
                Các thiết lập này được lưu trong CSDL và áp dụng ngay cho trang /google-pro, tra cứu và Webhook.
              </p>
            </div>
            <button
              type="submit"
              disabled={savingSettings}
              className={`px-5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer ${t.btn}`}
            >
              {savingSettings ? "Đang lưu..." : "Lưu cấu hình"}
            </button>
          </div>

          {settingsMsg && (
            <div className="p-3 rounded-xl bg-emerald-500/15 text-emerald-400 text-xs font-semibold">
              {settingsMsg}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${t.textMuted}`}>
                Giá bán ưu đãi (VNĐ)
              </label>
              <input
                type="number"
                value={config.price}
                onChange={(e) => setConfig({ ...config, price: Number(e.target.value) || 0 })}
                className={`w-full px-3.5 py-2.5 rounded-xl text-sm ${t.input}`}
              />
            </div>

            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${t.textMuted}`}>
                Giá gốc hiển thị (VNĐ)
              </label>
              <input
                type="number"
                value={config.originalPrice}
                onChange={(e) =>
                  setConfig({ ...config, originalPrice: Number(e.target.value) || 0 })
                }
                className={`w-full px-3.5 py-2.5 rounded-xl text-sm ${t.input}`}
              />
            </div>

            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${t.textMuted}`}>
                Thời hạn mặc định (Tháng)
              </label>
              <input
                type="number"
                min={1}
                value={config.durationMonths}
                onChange={(e) =>
                  setConfig({ ...config, durationMonths: Number(e.target.value) || 18 })
                }
                className={`w-full px-3.5 py-2.5 rounded-xl text-sm ${t.input}`}
              />
            </div>

            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${t.textMuted}`}>
                Dung lượng lưu trữ (GB)
              </label>
              <input
                type="number"
                value={config.storageGb}
                onChange={(e) =>
                  setConfig({ ...config, storageGb: Number(e.target.value) || 5000 })
                }
                className={`w-full px-3.5 py-2.5 rounded-xl text-sm ${t.input}`}
              />
            </div>

            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${t.textMuted}`}>
                Mã ngân hàng VietQR (VD: TCB, MB, VCB)
              </label>
              <input
                type="text"
                value={config.bankId}
                onChange={(e) => setConfig({ ...config, bankId: e.target.value })}
                className={`w-full px-3.5 py-2.5 rounded-xl text-sm ${t.input}`}
              />
            </div>

            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${t.textMuted}`}>
                Tên ngân hàng
              </label>
              <input
                type="text"
                value={config.bankName}
                onChange={(e) => setConfig({ ...config, bankName: e.target.value })}
                className={`w-full px-3.5 py-2.5 rounded-xl text-sm ${t.input}`}
              />
            </div>

            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${t.textMuted}`}>
                Số tài khoản nhận tiền
              </label>
              <input
                type="text"
                value={config.accountNumber}
                onChange={(e) => setConfig({ ...config, accountNumber: e.target.value })}
                className={`w-full px-3.5 py-2.5 rounded-xl text-sm ${t.input}`}
              />
            </div>

            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${t.textMuted}`}>
                Tên chủ tài khoản
              </label>
              <input
                type="text"
                value={config.accountName}
                onChange={(e) => setConfig({ ...config, accountName: e.target.value })}
                className={`w-full px-3.5 py-2.5 rounded-xl text-sm ${t.input}`}
              />
            </div>

            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${t.textMuted}`}>
                Link Zalo hỗ trợ
              </label>
              <input
                type="text"
                value={config.zaloSupport}
                onChange={(e) => setConfig({ ...config, zaloSupport: e.target.value })}
                className={`w-full px-3.5 py-2.5 rounded-xl text-sm ${t.input}`}
              />
            </div>

            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${t.textMuted}`}>
                Hotline
              </label>
              <input
                type="text"
                value={config.hotline}
                onChange={(e) => setConfig({ ...config, hotline: e.target.value })}
                className={`w-full px-3.5 py-2.5 rounded-xl text-sm ${t.input}`}
              />
            </div>
          </div>

          <div>
            <label className={`block text-xs font-semibold mb-1.5 ${t.textMuted}`}>
              Link kích hoạt mặc định (dùng khi không còn nhóm Family tự động)
            </label>
            <input
              type="text"
              value={config.defaultActivationLink}
              onChange={(e) =>
                setConfig({ ...config, defaultActivationLink: e.target.value })
              }
              className={`w-full px-3.5 py-2.5 rounded-xl text-sm font-mono ${t.input}`}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${t.textMuted}`}>
                Webhook Secret (SePay / Casso / PayOS)
              </label>
              <input
                type="password"
                value={config.webhookSecret}
                onChange={(e) => setConfig({ ...config, webhookSecret: e.target.value })}
                placeholder={
                  hasEnvWebhookSecret
                    ? "Đang dùng PAYMENT_WEBHOOK_SECRET từ env"
                    : "Nhập mã bí mật để bảo vệ Webhook..."
                }
                className={`w-full px-3.5 py-2.5 rounded-xl text-sm font-mono ${t.input}`}
              />
            </div>

            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2.5 cursor-pointer text-sm">
                <input
                  type="checkbox"
                  checked={config.autoAssignSlot}
                  onChange={(e) =>
                    setConfig({ ...config, autoAssignSlot: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#C8A261]"
                />
                <span className={t.text}>
                  Tự động gán nhóm Family còn trống khi thanh toán thành công
                </span>
              </label>
            </div>
          </div>

          <div className={`p-3.5 rounded-xl text-xs ${isDark ? "bg-white/5" : "bg-gray-50"}`}>
            <div className={`font-semibold mb-1 ${t.text}`}>Endpoint Webhook Ngân Hàng:</div>
            <div className="flex items-center justify-between gap-2">
              <code className={t.textMuted}>
                POST {typeof window !== "undefined" ? window.location.origin : ""}/api/google-pro/webhook
              </code>
              <button
                type="button"
                onClick={() =>
                  copyText(
                    `${typeof window !== "undefined" ? window.location.origin : ""}/api/google-pro/webhook`,
                    "webhook-url"
                  )
                }
                className={`px-2.5 py-1 rounded-lg cursor-pointer ${t.btnGhost}`}
              >
                {copiedText === "webhook-url" ? "Đã chép" : "Chép URL"}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* MODAL: CREATE MANUAL ORDER */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto">
          <div className={`w-full max-w-lg rounded-3xl p-6 ${t.modal} my-8`}>
            <div className="flex items-center justify-between mb-5">
              <h3 className={`text-lg font-bold ${t.text}`}>Tạo Đơn Đăng Ký AI Pro Thủ Công</h3>
              <button
                onClick={() => setIsCreateOpen(false)}
                className={`p-1.5 rounded-lg cursor-pointer ${t.btnGhost}`}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateManualOrder} className="space-y-3.5 text-sm">
              <div>
                <label className={`block text-xs font-semibold mb-1 ${t.textMuted}`}>
                  Gmail khách hàng *
                </label>
                <input
                  type="email"
                  required
                  value={createForm.email}
                  onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                  placeholder="khachhang@gmail.com"
                  className={`w-full px-3.5 py-2 rounded-xl text-sm ${t.input}`}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={`block text-xs font-semibold mb-1 ${t.textMuted}`}>
                    Tên khách hàng
                  </label>
                  <input
                    type="text"
                    value={createForm.name}
                    onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                    placeholder="Anh Minh..."
                    className={`w-full px-3.5 py-2 rounded-xl text-sm ${t.input}`}
                  />
                </div>
                <div>
                  <label className={`block text-xs font-semibold mb-1 ${t.textMuted}`}>
                    SĐT / Zalo
                  </label>
                  <input
                    type="tel"
                    value={createForm.phone}
                    onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })}
                    placeholder="0901234567"
                    className={`w-full px-3.5 py-2 rounded-xl text-sm ${t.input}`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={`block text-xs font-semibold mb-1 ${t.textMuted}`}>
                    Trạng thái ban đầu
                  </label>
                  <select
                    value={createForm.status}
                    onChange={(e) => setCreateForm({ ...createForm, status: e.target.value })}
                    className={`w-full px-3 py-2 rounded-xl text-sm ${t.input} ${isDark ? "bg-[#0a0b1a]" : "bg-white"}`}
                  >
                    <option value="pending">Chờ thanh toán</option>
                    <option value="paid">Đã thanh toán (299K)</option>
                    <option value="completed">Đã kích hoạt 5TB</option>
                  </select>
                </div>

                <div>
                  <label className={`block text-xs font-semibold mb-1 ${t.textMuted}`}>
                    Phương thức / Nguồn
                  </label>
                  <input
                    type="text"
                    value={createForm.paymentMethod}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, paymentMethod: e.target.value })
                    }
                    className={`w-full px-3.5 py-2 rounded-xl text-sm ${t.input}`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={`block text-xs font-semibold mb-1 ${t.textMuted}`}>
                    Số tiền (VNĐ)
                  </label>
                  <input
                    type="number"
                    value={createForm.amount}
                    onChange={(e) => setCreateForm({ ...createForm, amount: e.target.value })}
                    className={`w-full px-3.5 py-2 rounded-xl text-sm ${t.input}`}
                  />
                </div>
                <div>
                  <label className={`block text-xs font-semibold mb-1 ${t.textMuted}`}>
                    Thời hạn (tháng)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={createForm.durationMonths}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, durationMonths: e.target.value })
                    }
                    className={`w-full px-3.5 py-2 rounded-xl text-sm ${t.input}`}
                  />
                </div>
              </div>

              {familyGroups.length > 0 && (
                <div>
                  <label className={`block text-xs font-semibold mb-1 ${t.textMuted}`}>
                    Gán vào Nhóm Google Family (tùy chọn)
                  </label>
                  <select
                    value={createForm.familyGroupId}
                    onChange={(e) => {
                      const gid = e.target.value;
                      const matched = familyGroups.find((g) => g.id === gid);
                      setCreateForm({
                        ...createForm,
                        familyGroupId: gid,
                        activationLink: matched?.inviteLink || createForm.activationLink,
                      });
                    }}
                    className={`w-full px-3 py-2 rounded-xl text-sm ${t.input} ${isDark ? "bg-[#0a0b1a]" : "bg-white"}`}
                  >
                    <option value="">-- Tự động hoặc dùng link mặc định --</option>
                    {familyGroups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name} ({slotUsage[g.id] || 0}/{g.maxSlots} slot)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className={`block text-xs font-semibold mb-1 ${t.textMuted}`}>
                  Link kích hoạt riêng (để trống nếu dùng tự động)
                </label>
                <input
                  type="text"
                  value={createForm.activationLink}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, activationLink: e.target.value })
                  }
                  placeholder="https://one.google.com/family/join?token=..."
                  className={`w-full px-3.5 py-2 rounded-xl text-xs font-mono ${t.input}`}
                />
              </div>

              <div>
                <label className={`block text-xs font-semibold mb-1 ${t.textMuted}`}>
                  Ghi chú nội bộ
                </label>
                <textarea
                  rows={2}
                  value={createForm.notes}
                  onChange={(e) => setCreateForm({ ...createForm, notes: e.target.value })}
                  className={`w-full px-3.5 py-2 rounded-xl text-sm resize-none ${t.input}`}
                  placeholder="Khách nhắn qua Zalo, đã gửi hướng dẫn..."
                />
              </div>

              {createError && (
                <div className="p-2.5 rounded-xl bg-red-500/15 text-red-400 text-xs font-semibold">
                  {createError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${t.btnGhost}`}
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className={`px-5 py-2 rounded-xl text-xs font-bold cursor-pointer ${t.btn}`}
                >
                  {creating ? "Đang tạo..." : "Tạo đơn AI Pro"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: VIEW & EDIT ORDER DETAILS */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
          <div className={`w-full max-w-2xl rounded-3xl p-6 ${t.modal} my-8 space-y-5`}>
            <div className="flex items-start justify-between border-b pb-4 border-white/10">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-red-500/15 text-red-400">
                    AI PRO 18 THÁNG
                  </span>
                  <h3 className={`text-xl font-black font-mono ${t.text}`}>
                    {selectedOrder.code}
                  </h3>
                </div>
                <p className={`text-xs mt-1 ${t.textMuted}`}>
                  Tạo lúc: {new Date(selectedOrder.createdAt).toLocaleString("vi-VN")}
                </p>
              </div>
              <button
                onClick={() => setSelectedOrder(null)}
                className={`p-1.5 rounded-xl cursor-pointer ${t.btnGhost}`}
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm">
              <div>
                <label className={`block text-xs font-semibold mb-1 ${t.textMuted}`}>
                  Gmail nhận gói (có thể sửa nếu webhook fallback)
                </label>
                <input
                  type="email"
                  value={editForm.email}
                  onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                  className={`w-full px-3.5 py-2 rounded-xl text-sm font-mono ${t.input}`}
                />
              </div>

              <div>
                <label className={`block text-xs font-semibold mb-1 ${t.textMuted}`}>
                  Tên khách hàng
                </label>
                <input
                  type="text"
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className={`w-full px-3.5 py-2 rounded-xl text-sm ${t.input}`}
                />
              </div>

              <div>
                <label className={`block text-xs font-semibold mb-1 ${t.textMuted}`}>
                  SĐT / Zalo
                </label>
                <input
                  type="tel"
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  className={`w-full px-3.5 py-2 rounded-xl text-sm ${t.input}`}
                />
              </div>

              <div>
                <label className={`block text-xs font-semibold mb-1 ${t.textMuted}`}>
                  Trạng thái đơn
                </label>
                <select
                  value={editForm.status}
                  onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl text-sm ${t.input} ${isDark ? "bg-[#0a0b1a]" : "bg-white"}`}
                >
                  <option value="pending">Chờ thanh toán</option>
                  <option value="paid">Đã thanh toán (VietQR)</option>
                  <option value="processing">Đang xử lý</option>
                  <option value="completed">Đã kích hoạt 5TB</option>
                  <option value="cancelled">Đã hủy</option>
                </select>
              </div>
            </div>

            {/* Family & Activation Link */}
            <div className={`p-4 rounded-2xl border space-y-3 ${isDark ? "bg-white/[0.03] border-white/10" : "bg-gray-50 border-gray-200"}`}>
              <div className="flex items-center justify-between">
                <div className={`text-sm font-bold flex items-center gap-1.5 ${t.text}`}>
                  <Sparkles size={16} className="text-amber-400" />
                  <span>Cấp phát Nhóm Google Family & Link Kích Hoạt</span>
                </div>
              </div>

              {familyGroups.length > 0 && (
                <div>
                  <label className={`block text-xs font-semibold mb-1 ${t.textMuted}`}>
                    Nhóm Google Family
                  </label>
                  <select
                    value={editForm.familyGroupId}
                    onChange={(e) => {
                      const gid = e.target.value;
                      const matched = familyGroups.find((g) => g.id === gid);
                      setEditForm({
                        ...editForm,
                        familyGroupId: gid,
                        activationLink: matched?.inviteLink || editForm.activationLink,
                      });
                    }}
                    className={`w-full px-3 py-2 rounded-xl text-sm ${t.input} ${isDark ? "bg-[#0a0b1a]" : "bg-white"}`}
                  >
                    <option value="">-- Không gán nhóm cụ thể --</option>
                    {familyGroups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name} ({slotUsage[g.id] || 0}/{g.maxSlots} slot)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className={`block text-xs font-semibold mb-1 ${t.textMuted}`}>
                  Link kích hoạt gửi cho khách
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={editForm.activationLink}
                    onChange={(e) =>
                      setEditForm({ ...editForm, activationLink: e.target.value })
                    }
                    className={`flex-1 px-3 py-2 rounded-xl text-xs font-mono ${t.input}`}
                  />
                  <button
                    type="button"
                    onClick={() => copyText(editForm.activationLink, "modal-link")}
                    className={`px-3 py-2 rounded-xl text-xs cursor-pointer flex items-center gap-1 ${t.btnGhost}`}
                  >
                    <Copy size={13} />
                    <span>{copiedText === "modal-link" ? "Đã chép" : "Chép"}</span>
                  </button>
                  {editForm.activationLink && (
                    <a
                      href={editForm.activationLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`px-3 py-2 rounded-xl text-xs flex items-center gap-1 ${t.btnGhost}`}
                    >
                      <ExternalLink size={13} />
                    </a>
                  )}
                </div>
              </div>
            </div>

            {/* Subscription dates */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className={`block text-xs font-semibold mb-1 ${t.textMuted}`}>
                  Ngày thanh toán
                </label>
                <input
                  type="date"
                  value={editForm.paidAt}
                  onChange={(e) => setEditForm({ ...editForm, paidAt: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl text-xs ${t.input}`}
                />
              </div>
              <div>
                <label className={`block text-xs font-semibold mb-1 ${t.textMuted}`}>
                  Ngày kích hoạt
                </label>
                <input
                  type="date"
                  value={editForm.activatedAt}
                  onChange={(e) =>
                    setEditForm({ ...editForm, activatedAt: e.target.value })
                  }
                  className={`w-full px-3 py-2 rounded-xl text-xs ${t.input}`}
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className={`text-xs font-semibold ${t.textMuted}`}>
                    Ngày hết hạn
                  </label>
                  <button
                    type="button"
                    onClick={extendBy18Months}
                    className="text-[11px] text-amber-400 hover:underline flex items-center gap-0.5 cursor-pointer"
                  >
                    <Calendar size={11} /> +{config?.durationMonths || 18}T
                  </button>
                </div>
                <input
                  type="date"
                  value={editForm.expiresAt}
                  onChange={(e) => setEditForm({ ...editForm, expiresAt: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl text-xs ${t.input}`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={`block text-xs font-semibold mb-1 ${t.textMuted}`}>
                  Phương thức thanh toán
                </label>
                <input
                  type="text"
                  value={editForm.paymentMethod}
                  onChange={(e) =>
                    setEditForm({ ...editForm, paymentMethod: e.target.value })
                  }
                  className={`w-full px-3.5 py-2 rounded-xl text-xs ${t.input}`}
                />
              </div>
              <div>
                <label className={`block text-xs font-semibold mb-1 ${t.textMuted}`}>
                  Ghi chú nội bộ
                </label>
                <input
                  type="text"
                  value={editForm.notes}
                  onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                  placeholder="Ghi chú hỗ trợ khách..."
                  className={`w-full px-3.5 py-2 rounded-xl text-xs ${t.input}`}
                />
              </div>
            </div>

            {Boolean((selectedOrder.details as Record<string, unknown> | null)?.rawWebhookContent) && (
              <div className={`p-3 rounded-xl text-xs ${isDark ? "bg-black/40" : "bg-gray-100"}`}>
                <div className={`font-semibold mb-1 ${t.textMuted}`}>
                  Log Webhook ngân hàng:
                </div>
                <div className="font-mono break-all text-amber-400">
                  {String((selectedOrder.details as Record<string, unknown>).rawWebhookContent)}
                </div>
              </div>
            )}

            {saveOrderMsg && (
              <div className="p-2.5 rounded-xl bg-emerald-500/15 text-emerald-400 text-xs font-semibold">
                {saveOrderMsg}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/10">
              <div className="flex gap-2">
                {editForm.status !== "paid" && (
                  <button
                    type="button"
                    onClick={() => setEditForm((f) => ({ ...f, status: "paid" }))}
                    className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                  >
                    Đặt Đã Thanh Toán
                  </button>
                )}
                {editForm.status !== "completed" && (
                  <button
                    type="button"
                    onClick={() => setEditForm((f) => ({ ...f, status: "completed" }))}
                    className="px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer"
                  >
                    Đặt Đã Kích Hoạt
                  </button>
                )}
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${t.btnGhost}`}
                >
                  Đóng
                </button>
                <button
                  type="button"
                  disabled={savingOrder}
                  onClick={handleSaveOrderDetails}
                  className={`px-5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${t.btn}`}
                >
                  <Check size={14} />
                  <span>{savingOrder ? "Đang lưu..." : "Lưu thay đổi"}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: ADD / EDIT FAMILY GROUP */}
      {isFamilyModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className={`w-full max-w-md rounded-3xl p-6 ${t.modal}`}>
            <div className="flex items-center justify-between mb-4">
              <h3 className={`text-lg font-bold ${t.text}`}>
                {editingGroupId ? "Chỉnh sửa Nhóm Family" : "Thêm Nhóm Google Family"}
              </h3>
              <button
                onClick={() => setIsFamilyModalOpen(false)}
                className={`p-1.5 rounded-lg cursor-pointer ${t.btnGhost}`}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveFamilyGroup} className="space-y-3.5 text-sm">
              <div>
                <label className={`block text-xs font-semibold mb-1 ${t.textMuted}`}>
                  Tên nhóm *
                </label>
                <input
                  type="text"
                  required
                  value={familyForm.name}
                  onChange={(e) => setFamilyForm({ ...familyForm, name: e.target.value })}
                  placeholder="Family #1 - Tháng 12"
                  className={`w-full px-3.5 py-2 rounded-xl text-sm ${t.input}`}
                />
              </div>

              <div>
                <label className={`block text-xs font-semibold mb-1 ${t.textMuted}`}>
                  Gmail chủ Family
                </label>
                <input
                  type="email"
                  value={familyForm.ownerEmail}
                  onChange={(e) =>
                    setFamilyForm({ ...familyForm, ownerEmail: e.target.value })
                  }
                  placeholder="familyowner@gmail.com"
                  className={`w-full px-3.5 py-2 rounded-xl text-sm ${t.input}`}
                />
              </div>

              <div>
                <label className={`block text-xs font-semibold mb-1 ${t.textMuted}`}>
                  Link mời Google One Family *
                </label>
                <input
                  type="url"
                  required
                  value={familyForm.inviteLink}
                  onChange={(e) =>
                    setFamilyForm({ ...familyForm, inviteLink: e.target.value })
                  }
                  placeholder="https://one.google.com/family/join?token=..."
                  className={`w-full px-3.5 py-2 rounded-xl text-xs font-mono ${t.input}`}
                />
              </div>

              <div className="grid grid-cols-2 gap-3 items-end">
                <div>
                  <label className={`block text-xs font-semibold mb-1 ${t.textMuted}`}>
                    Số slot tối đa
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={familyForm.maxSlots}
                    onChange={(e) =>
                      setFamilyForm({ ...familyForm, maxSlots: e.target.value })
                    }
                    className={`w-full px-3.5 py-2 rounded-xl text-sm ${t.input}`}
                  />
                </div>
                <label className="flex items-center gap-2 pb-2 cursor-pointer text-xs">
                  <input
                    type="checkbox"
                    checked={familyForm.active}
                    onChange={(e) =>
                      setFamilyForm({ ...familyForm, active: e.target.checked })
                    }
                    className="h-4 w-4 accent-[#C8A261]"
                  />
                  <span className={t.text}>Đang bật cấp phát</span>
                </label>
              </div>

              <div>
                <label className={`block text-xs font-semibold mb-1 ${t.textMuted}`}>
                  Ghi chú
                </label>
                <input
                  type="text"
                  value={familyForm.notes}
                  onChange={(e) => setFamilyForm({ ...familyForm, notes: e.target.value })}
                  className={`w-full px-3.5 py-2 rounded-xl text-xs ${t.input}`}
                />
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setIsFamilyModalOpen(false)}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${t.btnGhost}`}
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={savingSettings}
                  className={`px-5 py-2 rounded-xl text-xs font-bold cursor-pointer ${t.btn}`}
                >
                  {savingSettings ? "Đang lưu..." : "Lưu nhóm"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: DELETE CONFIRM */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className={`w-full max-w-sm rounded-3xl p-6 ${t.modal}`}>
            <h3 className={`text-lg font-bold ${t.text}`}>Xóa đơn {deleteTarget.code}?</h3>
            <p className={`mt-2 text-xs ${t.textMuted}`}>
              Đơn hàng của <strong>{deleteTarget.email}</strong> sẽ bị xóa vĩnh viễn và không thể khôi phục.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setDeleteTarget(null)}
                className={`px-4 py-2 text-xs font-bold rounded-xl cursor-pointer ${t.btnGhost}`}
              >
                Hủy
              </button>
              <button
                onClick={handleDeleteOrder}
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
