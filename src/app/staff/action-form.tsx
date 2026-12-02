"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Loader2, CheckCircle2, AlertCircle } from "lucide-react";

export function StaffActionForm({ action, label, children }: {
  action: (data: FormData) => Promise<{ message: string; success?: boolean }>;
  label: string;
  children?: ReactNode;
}) {
  const [message, setMessage] = useState("");
  const [succeeded, setSucceeded] = useState<boolean | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    setPending(true);
    setMessage("");
    setSucceeded(null);
    try {
      const result = await action(data);
      setMessage(result.message);
      setSucceeded(Boolean(result.success));
      if (result.success) form.reset();
    } catch {
      setMessage("Could not confirm the outcome. Refresh before retrying.");
      setSucceeded(false);
    } finally {
      setPending(false);
    }
  }

  return (
    <form method="post" onSubmit={submit} className="space-y-3">
      {children}
      <button
        disabled={pending}
        className="inline-flex items-center gap-2 rounded-xl bg-[#FC5C03] hover:bg-[#EC4001] px-4 py-2 text-xs font-bold text-white shadow-xs transition disabled:opacity-50 cursor-pointer"
      >
        {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
        <span>{pending ? "Working…" : label}</span>
      </button>
      {message && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold ${
            succeeded === false
              ? "border-red-200 bg-red-50 text-red-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-700"
          }`}
        >
          {succeeded === false ? <AlertCircle className="h-3.5 w-3.5 shrink-0" /> : <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />}
          <span>{message}</span>
        </div>
      )}
    </form>
  );
}
