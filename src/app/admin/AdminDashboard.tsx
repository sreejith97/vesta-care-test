"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { INTENT_TAGS, type Enquiry, type IntentTag } from "@/lib/types";

type FilterOption = "all" | IntentTag | "failed";

const TAG_STYLES: Record<IntentTag, string> = {
  pricing: "bg-blue-50 text-blue-700 border-blue-200",
  booking: "bg-emerald-50 text-emerald-700 border-emerald-200",
  complaint: "bg-rose-50 text-rose-700 border-rose-200",
  other: "bg-slate-100 text-slate-700 border-slate-200",
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function AdminDashboard({
  initialEnquiries,
}: {
  initialEnquiries: Enquiry[];
}) {
  const router = useRouter();
  const [enquiries, setEnquiries] = useState(initialEnquiries);
  const [filter, setFilter] = useState<FilterOption>("all");
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [sentIds, setSentIds] = useState<Record<string, boolean>>({});
  const [sendErrors, setSendErrors] = useState<Record<string, string>>({});

  const visibleEnquiries = enquiries.filter((item) => {
    if (filter === "all") return true;
    if (filter === "failed") return item.ai_status !== "completed";
    return item.intent_tag === filter;
  });

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  async function handleRetryAi(id: string) {
    setRetryingId(id);
    try {
      const res = await fetch(`/api/enquiries/${id}/retry`, { method: "POST" });
      if (!res.ok) return;

      const data = await res.json();
      if (data.enquiry) {
        setEnquiries((prev) =>
          prev.map((item) => (item.id === id ? data.enquiry : item))
        );
      }
    } finally {
      setRetryingId(null);
    }
  }

  async function handleCopyReply(id: string, text: string) {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 2000);
  }

  async function handleSendReply(id: string) {
    setSendingId(id);
    setSendErrors((prev) => ({ ...prev, [id]: "" }));

    try {
      const res = await fetch(`/api/enquiries/${id}/send-reply`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setSendErrors((prev) => ({
          ...prev,
          [id]: data.error || "Failed to send email",
        }));
        return;
      }

      setSentIds((prev) => ({ ...prev, [id]: true }));
    } catch {
      setSendErrors((prev) => ({ ...prev, [id]: "Network error" }));
    } finally {
      setSendingId(null);
    }
  }

  const filterButtons: { value: FilterOption; label: string }[] = [
    { value: "all", label: `All (${enquiries.length})` },
    ...INTENT_TAGS.map((tag) => ({
      value: tag as FilterOption,
      label: `${tag[0].toUpperCase()}${tag.slice(1)} (${
        enquiries.filter((e) => e.intent_tag === tag).length
      })`,
    })),
    {
      value: "failed",
      label: `AI Failed (${
        enquiries.filter((e) => e.ai_status !== "completed").length
      })`,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Enquiries
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Newest first, with AI intent tags and draft replies.
          </p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Sign out
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {filterButtons.map((btn) => {
          const active = filter === btn.value;
          return (
            <button
              key={btn.value}
              type="button"
              onClick={() => setFilter(btn.value)}
              className={`rounded-full border px-3 py-1 text-xs font-medium ${
                active
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
              }`}
            >
              {btn.label}
            </button>
          );
        })}
      </div>

      {visibleEnquiries.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          No enquiries found.
        </div>
      ) : (
        <div className="space-y-4">
          {visibleEnquiries.map((item) => (
            <article
              key={item.id}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    {item.name}
                  </h2>
                  <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                    {item.email && (
                      <a
                        href={`mailto:${item.email}`}
                        className="underline decoration-slate-300 hover:text-slate-900"
                      >
                        {item.email}
                      </a>
                    )}
                    {item.phone && (
                      <a
                        href={`tel:${item.phone}`}
                        className="underline decoration-slate-300 hover:text-slate-900"
                      >
                        {item.phone}
                      </a>
                    )}
                    <span className="text-slate-400">
                      {formatDate(item.created_at)}
                    </span>
                  </div>
                </div>

                {item.intent_tag ? (
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${
                      TAG_STYLES[item.intent_tag]
                    }`}
                  >
                    {item.intent_tag}
                  </span>
                ) : (
                  <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                    {item.ai_status === "failed" ? "AI Failed" : "Pending"}
                  </span>
                )}
              </div>

              <div className="mt-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Message
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-slate-800">
                  {item.message}
                </p>
              </div>

              <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    AI Draft Reply
                  </p>
                  {item.draft_reply && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopyReply(item.id, item.draft_reply!)}
                        className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        {copiedId === item.id ? "Copied!" : "Copy reply"}
                      </button>
                      {item.email && (
                        <button
                          type="button"
                          disabled={sendingId === item.id}
                          onClick={() => handleSendReply(item.id)}
                          className="rounded bg-slate-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
                        >
                          {sendingId === item.id
                            ? "Sending..."
                            : sentIds[item.id]
                              ? "Email sent"
                              : "Send email"}
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {sendErrors[item.id] && (
                  <p className="mt-1.5 text-xs text-red-600">
                    {sendErrors[item.id]}
                  </p>
                )}

                {item.draft_reply ? (
                  <p className="mt-1.5 whitespace-pre-wrap text-sm text-slate-700">
                    {item.draft_reply}
                  </p>
                ) : (
                  <div className="mt-1.5 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-amber-800">
                      AI triage did not complete
                      {item.ai_error ? `: ${item.ai_error}` : "."}
                    </p>
                    <button
                      type="button"
                      disabled={retryingId === item.id}
                      onClick={() => handleRetryAi(item.id)}
                      className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
                    >
                      {retryingId === item.id ? "Retrying..." : "Retry AI"}
                    </button>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
