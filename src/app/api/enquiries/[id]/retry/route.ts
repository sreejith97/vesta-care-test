import { NextResponse } from "next/server";
import { z } from "zod";
import { isAdminLoggedIn } from "@/lib/auth";
import { retryEnquiryAi } from "@/lib/enquiries";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminLoggedIn())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  if (!z.uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Invalid enquiry ID" }, { status: 400 });
  }

  try {
    const updated = await retryEnquiryAi(id);
    if (!updated) {
      return NextResponse.json({ error: "Enquiry not found" }, { status: 404 });
    }
    return NextResponse.json({ enquiry: updated });
  } catch (error) {
    console.error("[POST /api/enquiries/[id]/retry] Error:", error);
    return NextResponse.json(
      { error: "Failed to retry AI" },
      { status: 500 }
    );
  }
}
