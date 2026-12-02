"use client";

import { useState } from "react";

export function EpsTestButton() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function testConnection() {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/eps-payments/test", { method: "POST" });
      const result = await response.json();
      setMessage(response.ok && result.connected === true ? "EPS authentication succeeded." : "EPS authentication could not be confirmed.");
    } catch {
      setMessage("EPS authentication could not be confirmed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-1.5 text-right">
      <button
        type="button"
        onClick={testConnection}
        disabled={busy}
        className="rounded-xl bg-[#FC5C03] hover:bg-[#EC4001] px-4 py-2 text-xs font-bold text-white shadow-xs transition disabled:opacity-60 cursor-pointer"
      >
        {busy ? "Testing…" : "Test EPS Authentication"}
      </button>
      {message && <p role="status" className="text-xs font-semibold text-slate-600">{message}</p>}
    </div>
  );
}
