import Link from "next/link";
import { isQueue, queues, queueKeys, type Assignment } from "./queues";
import { QueueList } from "./QueueList";

type Filters = Record<string, string | string[] | undefined>;

export default async function OperationsPage({ searchParams }: { searchParams: Promise<Filters> }) {
  const filters = await searchParams;
  const queue = isQueue(filters.queue) ? filters.queue : "fulfillment";
  const rawPage = typeof filters.page === "string" ? Number(filters.page) : 1;
  const page = Number.isSafeInteger(rawPage) && rawPage >= 1 && rawPage <= 10000 ? rawPage : 1;
  const assignment: Assignment = queue === "support" && (filters.assignment === "mine" || filters.assignment === "unassigned")
    ? filters.assignment
    : "all";

  return (
    <div className="dashboard-page space-y-6 pb-12">
      <header className="dashboard-page-header border-b border-slate-200 pb-5">
        <div>
          <span className="inline-flex items-center rounded-full border border-[#FFD9C2] bg-[#FFF2E8] px-3 py-1 text-[11px] font-black uppercase tracking-wider text-[#FC5C03]">
            Operations Queue
          </span>
          <h1 className="dashboard-page-title mt-2">Action Queue</h1>
          <p className="dashboard-page-description">Review open operational work across fulfillment, payments, support, and suppliers—oldest first.</p>
        </div>
      </header>
      <nav aria-label="Operations queues" className="flex flex-wrap gap-2">
        {queueKeys.map((key) => (
          <Link key={key} href={`?queue=${key}`} aria-current={key === queue ? "page" : undefined}
            className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${key === queue ? "bg-[#FC5C03] text-white shadow-xs" : "border border-slate-200 bg-white text-slate-700 hover:border-[#FC5C03] hover:text-[#FC5C03]"}`}>
            {queues[key].label}
          </Link>
        ))}
      </nav>
      {queue === "support" && (
        <nav aria-label="Support assignment" className="flex flex-wrap gap-2">
          {(["all", "mine", "unassigned"] as const).map((value) => (
            <Link key={value} href={`?queue=support&assignment=${value}`}
              aria-current={value === assignment ? "page" : undefined}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${value === assignment ? "bg-slate-900 text-white" : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}>
              {{ all: "All tickets", mine: "My work", unassigned: "Unassigned" }[value]}
            </Link>
          ))}
        </nav>
      )}
      <QueueList key={`${queue}:${assignment}:${page}`} queue={queue} page={page} assignment={assignment} />
    </div>
  );
}
