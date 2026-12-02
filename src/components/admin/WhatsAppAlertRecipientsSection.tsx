"use client";

import React from "react";
import { Bell, Plus, Send, Trash2 } from "@/components/animated-icons/lucide";

export interface AlertRecipientRow {
  id: string;
  label: string;
  phoneOrJid: string;
  address: string;
  enabled: boolean;
}

interface WhatsAppAlertRecipientsSectionProps {
  recipients: AlertRecipientRow[];
  newLabel: string;
  newPhone: string;
  saving: boolean;
  testingId: string | null;
  onLabelChange: (v: string) => void;
  onPhoneChange: (v: string) => void;
  onAdd: () => void;
  onToggle: (id: string) => void;
  onRemove: (id: string) => void;
  onTestOne: (id: string) => void;
}

export function WhatsAppAlertRecipientsSection({
  recipients,
  newLabel,
  newPhone,
  saving,
  testingId,
  onLabelChange,
  onPhoneChange,
  onAdd,
  onToggle,
  onRemove,
  onTestOne,
}: WhatsAppAlertRecipientsSectionProps) {
  return (
    <div className="space-y-3 pt-2 border-t border-slate-100">
      <div>
        <h4 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
          <Bell className="w-3.5 h-3.5 text-[#FC5C03]" />
          <span>Alert Recipient Numbers / Groups ({recipients.length})</span>
        </h4>
        <p className="text-[11px] text-slate-500 mt-0.5">
          বাংলাদেশি নাম্বার (<code className="font-mono">01712345678</code>), ইন্টারন্যাশনাল (<code className="font-mono">+88017...</code>), অথবা WhatsApp গ্রুপ আইডি (<code className="font-mono">1203...@g.us</code>) / ইনভাইট লিংক যোগ করুন।
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5">
        <input
          type="text"
          value={newLabel}
          onChange={(e) => onLabelChange(e.target.value)}
          placeholder="Label (e.g. Owner, Fulfillment)"
          className="sm:w-52 px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:outline-hidden focus:border-[#FC5C03]"
        />
        <input
          type="text"
          value={newPhone}
          onChange={(e) => onPhoneChange(e.target.value)}
          placeholder="01712345678 or +880... or group@g.us"
          className="flex-1 px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-900 focus:outline-hidden focus:border-[#FC5C03]"
        />
        <button
          type="button"
          disabled={saving}
          onClick={onAdd}
          className="px-4 py-2.5 rounded-xl bg-[#1A1D26] hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Number</span>
        </button>
      </div>

      {recipients.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 p-4 text-center text-xs text-slate-500">
          এখনো কোনো WhatsApp নাম্বার যোগ করা হয়নি। উপরে একটি নাম্বার লিখে <b>Add Number</b> ক্লিক করুন।
        </div>
      ) : (
        <div className="space-y-2">
          {recipients.map((rec) => (
            <div key={rec.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl border border-slate-200 bg-slate-50/70">
              <div className="min-w-0 flex flex-wrap items-center gap-2">
                <span className="font-bold text-xs text-slate-900">{rec.label}</span>
                <span className="font-mono text-xs text-[#FC5C03] font-semibold">{rec.phoneOrJid}</span>
                <span className="text-[10.5px] font-mono text-slate-400 truncate">({rec.address})</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onToggle(rec.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                    rec.enabled ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-slate-100 text-slate-500 border-slate-200"
                  }`}
                >
                  {rec.enabled ? "Active" : "Paused"}
                </button>
                <button
                  type="button"
                  disabled={testingId !== null}
                  onClick={() => onTestOne(rec.id)}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-bold text-slate-700 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3 h-3 text-[#FC5C03]" />
                  <span>{testingId === rec.id ? "Sending..." : "Test"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onRemove(rec.id)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                  title="Remove recipient"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
