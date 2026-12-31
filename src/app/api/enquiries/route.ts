import { NextResponse } from "next/server";
import { isAdminLoggedIn } from "@/lib/auth";
import { createEnquiry, getEnquiries } from "@/lib/enquiries";
import { INTENT_TAGS, type IntentTag } from "@/lib/types";
import { enquiryInputSchema, getFieldErrors } from "@/lib/validation";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = enquiryInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Please check the form fields.",
        fieldErrors: getFieldErrors(parsed.error),
      },
      { status: 400 }
    );
  }

  try {
    const saved = await createEnquiry(parsed.data);
    return NextResponse.json(
      { id: saved.id, message: "Thank you! Your enquiry has been received." },
      { status: 201 }
    );
  } catch (error) {
    console.error("[POST /api/enquiries] Error:", error);
    return NextResponse.json(
      { error: "Could not save your enquiry. Please try again." },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  if (!(await isAdminLoggedIn())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const rawIntent = searchParams.get("intent");
  const intent =
    rawIntent && INTENT_TAGS.includes(rawIntent as IntentTag)
      ? (rawIntent as IntentTag)
      : undefined;

  try {
    const enquiries = await getEnquiries(intent);
    return NextResponse.json({ enquiries });
  } catch (error) {
    console.error("[GET /api/enquiries] Error:", error);
    return NextResponse.json(
      { error: "Failed to load enquiries" },
      { status: 500 }
    );
  }
}
