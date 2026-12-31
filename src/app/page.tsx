import { EnquiryForm } from "@/components/EnquiryForm";

export default function HomePage() {
  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Send us an enquiry
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Have a question about pricing, bookings, or support? Fill in the form
          below and we will reply soon.
        </p>
      </div>
      <EnquiryForm />
    </div>
  );
}
