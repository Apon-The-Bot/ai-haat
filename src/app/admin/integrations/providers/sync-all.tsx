"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function SyncAll({ ids, sync }: {
  ids: string[];
  sync: (id: string) => Promise<"ok" | "failed" | "mfa">;
}) {
  const router = useRouter();
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState("");

  async function run() {
    setRunning(true);
    let completed = 0;
    let failed = 0;
    let mfaRequired = false;
    setMessage(`Syncing 0 of ${ids.length} providers in parallel…`);

    try {
      await Promise.all(
        ids.map(async (id) => {
          const result = await sync(id).catch(() => "failed" as const);
          completed++;
          if (result === "mfa") {
            mfaRequired = true;
            return;
          }
          if (result === "failed") {
            failed++;
          } else {
            router.refresh();
          }
          if (!mfaRequired) {
            setMessage(
              `Synced ${completed}/${ids.length} (${completed - failed} ok, ${failed} failed)…`
            );
          }
        })
      );

      if (mfaRequired) {
        setMessage("Verify admin two-factor authentication before syncing.");
        return;
      }

      setMessage(
        `${ids.length - failed} of ${ids.length} catalogs synced. ${failed} failed or were already running.`
      );
      router.refresh();
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        disabled={running}
        onClick={run}
        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 disabled:opacity-50"
      >
        {running ? "Syncing..." : "Sync all providers"}
      </button>
      {message && (
        <p role="status" className="text-xs font-semibold text-slate-600">
          {message}
        </p>
      )}
    </div>
  );
}
