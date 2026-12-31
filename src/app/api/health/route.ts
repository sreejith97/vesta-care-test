import { NextResponse } from "next/server";
import { checkDbConnection } from "@/lib/db";

export async function GET() {
  const connected = await checkDbConnection();

  if (!connected) {
    return NextResponse.json(
      { ok: false, db: "disconnected" },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, db: "connected" });
}
