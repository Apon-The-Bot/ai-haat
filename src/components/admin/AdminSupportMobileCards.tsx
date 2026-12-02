"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Hash, User } from "@/components/animated-icons/lucide";

interface Props {
  tickets: any[];
  selectedIds: string[];
  onToggleRow: (id: string, shiftKey?: boolean) => void;
}

export function AdminSupportMobileCards({ tickets, selectedIds, onToggleRow }: Props) {
  return (
    <div className="md:hidden divide-y divide-slate-100">
      {tickets.map((ticket) => (
        <div key={ticket.id} className="p-4 space-y-3 bg-white">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <input
                type="checkbox"
                checked={selectedIds.includes(ticket.id)}
                onChange={() => {}}
                onClick={(e) => onToggleRow(ticket.id, e.shiftKey)}
                aria-label={`Select ticket ${ticket.ticketNumber || ticket.id}`}
                className="h-5 w-5 rounded border-slate-300 accent-[#FC5C03] cursor-pointer shrink-0"
              />
              <div className="min-w-0">
                <span className="text-xs font-black font-mono text-slate-900 block">
                  {ticket.ticketNumber || ticket.id}
                </span>
                <span className="text-[11px] text-slate-400">
                  {new Date(ticket.lastActivityAt || ticket.updatedAt).toLocaleString()}
                </span>
              </div>
            </div>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0 ${
                ticket.status === "WAITING_FOR_ADMIN"
                  ? "bg-amber-100 text-amber-700"
                  : ticket.status === "OPEN"
                    ? "bg-indigo-100 text-indigo-700"
                    : ticket.status === "WAITING_FOR_CUSTOMER"
                      ? "bg-blue-100 text-blue-700"
                      : ticket.status === "RESOLVED"
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-slate-100 text-slate-700"
              }`}
            >
              {String(ticket.status || "").replace(/_/g, " ")}
            </span>
          </div>

          <div className="space-y-1">
            <p className="text-sm font-bold text-slate-900 line-clamp-2">{ticket.subject}</p>
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="truncate font-semibold">{ticket.customerName || ticket.user?.name || "Customer"}</span>
              <span className="text-slate-300">•</span>
              <span className="truncate text-slate-400">{ticket.customerEmail || ticket.user?.email}</span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-600 uppercase">
                {ticket.category}
              </span>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                  ticket.priority === "URGENT"
                    ? "bg-rose-100 text-rose-700"
                    : ticket.priority === "HIGH"
                      ? "bg-orange-100 text-orange-700"
                      : "bg-slate-100 text-slate-700"
                }`}
              >
                {ticket.priority}
              </span>
              {ticket.order && (
                <span className="flex items-center gap-0.5 text-[10px] font-bold text-blue-600">
                  <Hash className="w-3 h-3" />
                  {ticket.order.trxId || "Order"}
                </span>
              )}
            </div>

            <Link
              href={`/admin/support/${ticket.id}`}
              className="min-h-[42px] px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl inline-flex items-center gap-1.5 shrink-0"
            >
              <span>Open</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      ))}
    </div>
  );
}
