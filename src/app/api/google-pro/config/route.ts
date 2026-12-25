import { NextResponse } from "next/server";
import { getAiProSettings, toPublicGoogleProConfig } from "@/lib/google-pro-server";

export const dynamic = "force-dynamic";

export async function GET() {
  const settings = await getAiProSettings();
  return NextResponse.json({
    config: toPublicGoogleProConfig(settings.config),
  });
}
