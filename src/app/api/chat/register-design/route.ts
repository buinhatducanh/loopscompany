import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { GOOGLE_PRO_ORDER_TYPE } from "@/lib/google-pro-config";
import {
  generateUniqueGoogleProOrderCode,
  getAiProSettings,
} from "@/lib/google-pro-server";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const { allowed } = checkRateLimit(`chat-register:${ip}`, {
    maxRequests: 5,
    windowMs: 60 * 1000,
  });

  if (!allowed) {
    return NextResponse.json(
      { error: "Bạn đã thao tác quá nhanh. Vui lòng đợi trong giây lát." },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const {
      name,
      phone,
      email = "",
      serviceType = "Thiết kế Website",
      budget = "Thỏa thuận",
      templateTitle = "",
      features = [],
      notes = "",
    } = body;

    if (!name?.trim() || !phone?.trim()) {
      return NextResponse.json(
        { error: "Vui lòng nhập họ tên và số điện thoại / Zalo để nhận tư vấn." },
        { status: 400 }
      );
    }

    const isAiProOrder = String(serviceType).toLowerCase().includes("ai pro");

    let requestCode: string;
    let orderType = "web_design";
    let orderStatus = "pending_quote";
    let leadDetails: Record<string, unknown>;

    if (isAiProOrder) {
      const settings = await getAiProSettings();
      requestCode = await generateUniqueGoogleProOrderCode();
      orderType = GOOGLE_PRO_ORDER_TYPE;
      orderStatus = "pending";
      leadDetails = {
        requestCode,
        package: `Google Pro ${settings.config.durationMonths} Months`,
        amount: settings.config.price,
        durationMonths: settings.config.durationMonths,
        storageGb: settings.config.storageGb,
        paymentMethod: "Chatbox Quick Register",
        notes,
        submittedVia: "chat_fast_intake",
      };
    } else {
      const timestamp = Date.now().toString().slice(-4);
      const randomHex = Math.random().toString(36).substring(2, 5).toUpperCase();
      requestCode = `WEB-${timestamp}-${randomHex}`;
      leadDetails = {
        requestCode,
        serviceType,
        budget,
        templateTitle,
        features,
        notes,
        submittedVia: "chat_fast_intake",
      };
    }

    const normalizedEmail =
      email.trim().toLowerCase() || `${phone.replace(/\D/g, "")}@lead.loops.vn`;

    // 1. Tạo Lead trong ContactLead
    const contactMessage = isAiProOrder
      ? `[Đăng Ký Nhanh AI Pro Qua Chat] Mã: ${requestCode} | Gmail: ${normalizedEmail} | Ghi chú: ${notes}`
      : `[Đăng Ký Nhanh Qua Chat] Gói: ${serviceType} | Ngân sách: ${budget} | Mẫu: ${
          templateTitle || "Không chọn mẫu"
        } | Tính năng: ${features.join(", ") || "Cơ bản"} | Ghi chú: ${notes}`;

    await prisma.contactLead.create({
      data: {
        name: name.trim(),
        phone: phone.trim(),
        email: normalizedEmail,
        message: contactMessage,
        source: isAiProOrder ? "chatbox_ai_pro" : "chatbox_quick_register",
        status: "Mới",
        details: leadDetails as object,
      },
    });

    // 2. Tạo Order tương ứng
    try {
      await prisma.order.create({
        data: {
          code: requestCode,
          name: name.trim(),
          phone: phone.trim(),
          email: normalizedEmail,
          type: orderType,
          status: orderStatus,
          details: leadDetails as object,
        },
      });
    } catch (orderErr) {
      console.warn("Could not auto-create order record:", orderErr);
    }

    return NextResponse.json({
      success: true,
      requestCode,
      message: "Đã tiếp nhận yêu cầu thành công!",
      summary: {
        name,
        phone,
        serviceType,
        budget,
        templateTitle,
        requestCode,
      },
    });
  } catch (error) {
    console.error("Lỗi tiếp nhận đăng ký:", error);
    return NextResponse.json(
      { error: "Đã có lỗi xảy ra khi lưu thông tin. Vui lòng liên hệ hotline/Zalo." },
      { status: 500 }
    );
  }
}
