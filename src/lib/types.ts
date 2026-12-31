export const INTENT_TAGS = ["pricing", "booking", "complaint", "other"] as const;
export type IntentTag = (typeof INTENT_TAGS)[number];
export type AiStatus = "pending" | "completed" | "failed";

export interface Enquiry {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  message: string;
  intent_tag: IntentTag | null;
  draft_reply: string | null;
  ai_status: AiStatus;
  ai_error: string | null;
  created_at: string;
}
