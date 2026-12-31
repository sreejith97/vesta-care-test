import { NextResponse } from "next/server";
import { z } from "zod";
import { getErrorMessage } from "@/lib/ai";
import { isAdminLoggedIn } from "@/lib/auth";
import { sendEnquiryReplyEmail } from "@/lib/email";
import { getEnquiryById } from "@/lib/enquiries";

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

  const enquiry = await getEnquiryById(id);
  if (!enquiry) {
    return NextResponse.json({ error: "Enquiry not found" }, { status: 404 });
  }

  if (!enquiry.email) {
    return NextResponse.json(
      { error: "This enquiry has no email address" },
      { status: 400 }
    );
  }

  try {
    await sendEnquiryReplyEmail(enquiry, true);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = getErrorMessage(error);
    console.error("[POST /api/enquiries/[id]/send-reply] Error:", message);
    return NextResponse.json(
      { error: `Failed to send email: ${message}` },
      { status: 500 }
    );
  }
}
