import { Suspense } from "react";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { isAdminLoggedIn } from "@/lib/auth";
import { getEnquiries } from "@/lib/enquiries";
import { AdminDashboard } from "./AdminDashboard";

async function AdminContent() {
  await io();

  if (!(await isAdminLoggedIn())) {
    redirect("/login");
  }

  const rows = await getEnquiries();
  const enquiries = rows.map((row) => ({
    ...row,
    created_at: new Date(row.created_at).toISOString(),
  }));

  return <AdminDashboard initialEnquiries={enquiries} />;
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading enquiries...
        </div>
      }
    >
      <AdminContent />
    </Suspense>
  );
}
