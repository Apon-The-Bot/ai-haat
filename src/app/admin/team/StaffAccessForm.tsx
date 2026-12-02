"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, Send, AlertCircle } from "lucide-react";
import { staffRoles } from "@/lib/staff-roles";

const fieldClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 outline-none transition focus:border-[#FC5C03] focus:ring-2 focus:ring-[#FC5C03]/15 disabled:bg-slate-50 disabled:text-slate-400";

export function StaffAccessForm({ requestId, expired }: { requestId?: string; expired?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setStatus(null);
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    try {
      const response = await fetch("/api/admin/team", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          requestId
            ? { ...fields, type: "decision", id: requestId }
            : { ...fields, type: "request" }
        ),
      });
      const result = await response.json();
      if (!response.ok) {
        setStatus({ type: "error", text: result.error || "Unable to save changes." });
        return;
      }
      form.reset();
      setStatus({
        type: "ok",
        text: requestId ? "Decision recorded successfully." : "Access request submitted for peer review.",
      });
      router.refresh();
    } catch {
      setStatus({ type: "error", text: "Unable to save. Refresh to check the latest state." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <fieldset
        disabled={busy}
        className={`grid gap-3.5 items-end ${requestId ? "sm:grid-cols-[160px_1fr_auto]" : "sm:grid-cols-2 lg:grid-cols-[1.4fr_0.9fr_0.9fr_1.4fr_auto]"}`}
      >
        {!requestId && (
          <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
            Account Email
            <input
              name="email"
              type="email"
              required
              maxLength={254}
              placeholder="staff@example.com"
              className={fieldClass}
            />
          </label>
        )}

        {requestId ? (
          <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
            Decision
            <select name="decision" className={fieldClass} defaultValue="reject">
              <option value="reject">Reject</option>
              <option value="approve" disabled={expired}>Approve</option>
            </select>
          </label>
        ) : (
          <>
            <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
              Change Type
              <select name="change" className={fieldClass}>
                <option value="grant">Grant access</option>
                <option value="revoke">Revoke access</option>
              </select>
            </label>
            <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
              Staff Role
              <select name="role" className={fieldClass}>
                {staffRoles.map((role) => (
                  <option key={role} value={role}>{role}</option>
                ))}
              </select>
            </label>
          </>
        )}

        <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
          Reason
          <input
            name="reason"
            required
            minLength={10}
            maxLength={500}
            placeholder="Minimum 10 characters explaining why..."
            className={fieldClass}
          />
        </label>

        <button
          type="submit"
          className="inline-flex h-[42px] items-center justify-center gap-2 rounded-xl bg-[#FC5C03] px-5 text-sm font-bold text-white shadow-xs transition hover:bg-[#EC4001] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          <span>{busy ? "Saving…" : requestId ? "Record Decision" : "Request Change"}</span>
        </button>
      </fieldset>

      {status && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
            status.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {status.type === "ok" ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertCircle className="h-4 w-4 shrink-0" />}
          <span>{status.text}</span>
        </div>
      )}
    </form>
  );
}
