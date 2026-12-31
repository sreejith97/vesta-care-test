# Enquiry Tracker

A simple enquiry tracker built with Next.js (App Router), TypeScript, Tailwind CSS, PostgreSQL (Supabase), and the Google Gemini API.

Visitors can submit an enquiry on the home page. The app saves it to PostgreSQL first, asks Gemini to pick an intent tag and draft a short reply, and shows all enquiries newest-first on a login-protected admin page.

---

## How to run it locally

You will need Node.js 20+, a PostgreSQL database (I used Supabase), and a Google Gemini API key.

1. Install packages:
   ```bash
   npm install
   ```

2. Create a `.env` file from `.env.example`:
   ```bash
   cp .env.example .env
   ```
   Fill in these values:
   - `DATABASE_URL` (use the Supabase **Session pooler** connection string)
   - `GEMINI_API_KEY` (and optional `GEMINI_MODEL`, defaults to `gemini-3.5-flash-lite`)
   - `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `SESSION_SECRET`
   - `GMAIL_USER` and `GMAIL_APP_PASSWORD` (optional, for sending email replies)

3. Create the database table by running `sql/schema.sql` in the Supabase SQL Editor.

4. Start the app:
   ```bash
   npm run dev
   ```

Open `http://localhost:3000` for the enquiry form, `http://localhost:3000/admin` for the admin page, and `http://localhost:3000/api/health` to check the DB connection.

---

## How I approached it (Architecture & Data Model)

Before writing code, I started on a whiteboard to sketch out the basic flow (visitor submits form -> validate -> save to database -> call AI -> admin checks enquiries) and the columns needed in the `enquiries` table.

From there, I built it step by step in small commits:
1. Set up the Next.js project and connected plain PostgreSQL (`pg`) to Supabase, plus a `/api/health` check to verify the DB connection first.
2. Added Zod input validation, the Gemini AI helper, and simple cookie-based admin login.
3. Built the save-first enquiry API routes, then the public form, login page, and admin dashboard.
4. Added Gmail email replies (and a manual "Send email" button in the admin page), tested locally, and deployed to Vercel.

### How the code is structured

- `/` (`src/app/page.tsx`, `src/components/EnquiryForm.tsx`): Public form for name, email and/or phone, and message. Validated on both the browser and the server using Zod (`src/lib/validation.ts`).
- `POST /api/enquiries` (`src/lib/enquiries.ts`):
  1. Saves the enquiry to PostgreSQL first with `ai_status = 'pending'`.
  2. Calls Gemini (`src/lib/ai.ts`) to classify the intent (`pricing`, `booking`, `complaint`, or `other`) and write a short draft reply.
  3. Updates the row with the AI result. If Gemini fails or times out, the row stays saved with `ai_status = 'failed'` and the error message stored.
  4. Sends an email reply via Gmail (`src/lib/email.ts`) if Gmail credentials are set, wrapped in try/catch so email issues never break saving.
- `/login` and `/admin`: Protected using a signed `HttpOnly` cookie (`src/lib/auth.ts`) checked in `src/proxy.ts` and on the server. The admin page lists enquiries newest first, lets you filter by tag, copy or send the reply email (`POST /api/enquiries/[id]/send-reply`), and retry failed AI calls (`POST /api/enquiries/[id]/retry`).

### Database table (`enquiries`)

One table defined in `sql/schema.sql`:

- `id` (uuid, primary key)
- `name` (text, required)
- `email` (text, nullable)
- `phone` (text, nullable - database `CHECK` ensures email or phone is provided)
- `message` (text, required)
- `intent_tag` (text: `pricing`, `booking`, `complaint`, or `other`)
- `draft_reply` (text)
- `ai_status` (text: `pending`, `completed`, or `failed`)
- `ai_error` (text)
- `created_at` (timestamptz, indexed descending for newest-first listing)

---

## Main decisions and trade-offs

- **Plain `pg` SQL instead of an ORM**: Since there is only one table and a few simple queries, writing plain parameterized SQL felt faster and easier to read than setting up Prisma or Drizzle.
- **Save to DB before calling AI**: I run the AI call right after inserting into Postgres (with a 15-second timeout) instead of setting up a separate background queue. The user waits about 1-2 seconds on submit, which is fine for a small app, and the enquiry is never lost if AI fails.
- **Separate email and phone fields**: Having two optional fields with a rule that at least one must be filled is cleaner than guessing whether a single text box is an email or a phone number.
- **Simple cookie auth**: Instead of adding NextAuth for one admin user, I wrote a small HMAC-signed cookie check with Node `crypto`. Trade-off is it only supports one admin account from env vars.
- **How I used AI**: I used AI tools to help plan the basic flow, speed up the Tailwind UI layout and design, and write some of the boilerplate routes, while keeping the TypeScript simple and checking each step myself.

---

## What I would do with more time

- **Background job queue for AI and email**: Move Gemini calls and email sending to a queue (like BullMQ or Inngest) so form submissions return instantly and failed jobs retry automatically.
- **Edit replies and track status**: Let admins edit the AI draft inside `/admin` before clicking send, track enquiry status (`new`, `in_progress`, `replied`, `closed`), and save who replied and when.
- **Transactional email and instant alerts**: Replace Gmail SMTP with a proper email service (like Resend or Postmark) on a custom domain, and send instant Slack or WhatsApp alerts to staff whenever a `complaint` comes in.
- **Search and pagination**: Add search by name, email, phone, or message, date filters, and pagination on `/admin` so the dashboard stays fast with thousands of rows.
- **Spam and brute-force protection**: Add IP rate limiting and a CAPTCHA/honeypot on the public enquiry form, plus login attempt limits on `/api/auth/login`.
- **Multi-user admin accounts**: Move admin users into a `users` table with hashed passwords (bcrypt/Argon2) and basic roles instead of a single env-var login.
- **Better AI accuracy and fallback**: Feed real business FAQs/pricing info into the prompt so draft replies are more accurate, and add a fallback LLM provider in case Gemini is down.
- **WhatsApp and SMS replies**: If a visitor only leaves a phone number instead of an email, support sending replies or confirmations via WhatsApp Business API or SMS (e.g. Twilio).
- **Multilingual support (Arabic and English)**: Detect the language of the enquiry in Gemini and automatically draft the reply in the same language, with an English summary for staff if needed.
- **Urgency / priority scoring**: Have the AI also assign a priority level (`low`, `medium`, `high`) so urgent bookings or angry complaints stand out at the top of `/admin`.
- **Tests, CI/CD, and monitoring**: Add automated tests (validation, auth, and AI-failure saving), a GitHub Actions CI pipeline for lint/typecheck/tests, Sentry error tracking, and automated database backups.

---

## Where AI tools got something wrong and how I fixed it

1. **Importing `pg` into client components**: The AI initially exported shared types and `INTENT_TAGS` from `src/lib/db.ts`. When client components imported them, Next.js tried to bundle `pg` (`net`, `tls`, `dns`) for the browser and failed the build. I fixed it by moving shared types into `src/lib/types.ts`.
2. **Next.js 16 proxy and `Date.now()` error**: The AI first suggested `middleware.ts` and `export const dynamic = "force-dynamic"`, which caused build errors in Next.js 16.5 (`cacheComponents` enabled). Checking `Date.now()` for token expiry in `/admin` also threw a prerender error. I checked the local Next.js docs, switched to `src/proxy.ts`, and wrapped the admin content in `<Suspense>` with `await io()` from `next/cache`.
3. **Gemini timing out**: The AI initially used `gemini-helium` without turning down thinking, so requests took longer than the 8-second timeout. I tested response times directly against the API, added `thinking_level: "minimal"`, raised the timeout to 15s, and switched the default model to `gemini-3.5-flash-lite` (takes ~1.3s).
4. **Supabase connection error locally**: Using the Supabase direct DB host (`db.*.supabase.co`) failed with `ENOTFOUND` because it is IPv6-only. Switching `DATABASE_URL` to the Supabase Session Pooler fixed it.
5. **Admin login redirect stuck in production**: Because the header link to `/admin` prefetched the redirect while logged out, `router.push("/admin")` after login bounced back to `/login` on Vercel. I disabled prefetch on the Admin link and switched login redirect to a full navigation (`window.location.href = "/admin"`).

---

## Time spent

About **4 to 5 hours** in total, including planning, building step by step, debugging the Next.js 16 / Gemini / Supabase issues above, adding Gmail replies, deploying to Vercel, and writing this README.
