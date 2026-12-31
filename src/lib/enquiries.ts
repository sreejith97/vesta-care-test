import { analyzeEnquiry, getErrorMessage } from "./ai";
import { query, type Enquiry, type IntentTag } from "./db";
import type { EnquiryInput } from "./validation";

async function runAiAndUpdate(enquiry: Enquiry): Promise<Enquiry> {
  try {
    const ai = await analyzeEnquiry(enquiry.name, enquiry.message);
    const updated = await query<Enquiry>(
      `UPDATE enquiries
       SET intent_tag = $1, draft_reply = $2, ai_status = 'completed', ai_error = NULL
       WHERE id = $3
       RETURNING *`,
      [ai.intent, ai.draftReply, enquiry.id]
    );
    return updated.rows[0];
  } catch (error) {
    const aiError = getErrorMessage(error);
    console.error("[enquiries] AI failed:", aiError);

    try {
      const updated = await query<Enquiry>(
        `UPDATE enquiries
         SET ai_status = 'failed', ai_error = $1
         WHERE id = $2
         RETURNING *`,
        [aiError, enquiry.id]
      );
      return updated.rows[0];
    } catch (dbError) {
      console.error("[enquiries] Failed to save AI error:", dbError);
      return enquiry;
    }
  }
}

export async function createEnquiry(input: EnquiryInput): Promise<Enquiry> {
  // 1. Save to PostgreSQL first so the enquiry is never lost if AI fails
  const inserted = await query<Enquiry>(
    `INSERT INTO enquiries (name, email, phone, message, ai_status)
     VALUES ($1, $2, $3, $4, 'pending')
     RETURNING *`,
    [input.name, input.email, input.phone, input.message]
  );

  // 2. Run Gemini AI and update the saved row
  return runAiAndUpdate(inserted.rows[0]);
}

export async function getEnquiries(intent?: IntentTag): Promise<Enquiry[]> {
  if (intent) {
    const result = await query<Enquiry>(
      `SELECT * FROM enquiries WHERE intent_tag = $1 ORDER BY created_at DESC`,
      [intent]
    );
    return result.rows;
  }

  const result = await query<Enquiry>(
    `SELECT * FROM enquiries ORDER BY created_at DESC`
  );
  return result.rows;
}

export async function retryEnquiryAi(id: string): Promise<Enquiry | null> {
  const existing = await query<Enquiry>(
    `SELECT * FROM enquiries WHERE id = $1`,
    [id]
  );

  if (existing.rows.length === 0) {
    return null;
  }

  return runAiAndUpdate(existing.rows[0]);
}
