import { z } from "zod";
import { INTENT_TAGS } from "./types";

const PHONE_REGEX = /^[+\d\s().-]{7,20}$/;

function toNullIfEmpty(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  return trimmed.length > 0 ? trimmed : null;
}

export const enquiryInputSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Name must be at least 2 characters")
      .max(100, "Name must be 100 characters or fewer"),
    email: z.string().optional().nullable().transform(toNullIfEmpty),
    phone: z.string().optional().nullable().transform(toNullIfEmpty),
    message: z
      .string()
      .trim()
      .min(10, "Message must be at least 10 characters")
      .max(2000, "Message must be 2000 characters or fewer"),
  })
  .superRefine((data, ctx) => {
    if (!data.email && !data.phone) {
      ctx.addIssue({
        code: "custom",
        path: ["email"],
        message: "Please provide an email address or a phone number",
      });
    }

    if (data.email && !z.email().safeParse(data.email).success) {
      ctx.addIssue({
        code: "custom",
        path: ["email"],
        message: "Please enter a valid email address",
      });
    }

    if (data.phone) {
      const digitCount = data.phone.replace(/\D/g, "").length;
      if (!PHONE_REGEX.test(data.phone) || digitCount < 7 || digitCount > 15) {
        ctx.addIssue({
          code: "custom",
          path: ["phone"],
          message: "Please enter a valid phone number",
        });
      }
    }
  });

export type EnquiryInput = z.infer<typeof enquiryInputSchema>;

export const aiResultSchema = z.object({
  intent: z.enum(INTENT_TAGS),
  draftReply: z.string().trim().min(5).max(1500),
});

export type AiResult = z.infer<typeof aiResultSchema>;

export const loginInputSchema = z.object({
  username: z.string().trim().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});

export function getFieldErrors(error: z.ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (typeof field === "string" && !fieldErrors[field]) {
      fieldErrors[field] = issue.message;
    }
  }
  return fieldErrors;
}
