"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, ExternalLink, RefreshCw, Save, Send, Smartphone } from "@/components/animated-icons/lucide";
import { useToast } from "@/context/ToastContext";
import { WhatsAppAlertRecipientsSection, type AlertRecipientRow } from "./WhatsAppAlertRecipientsSection";

interface AccountOption {
  id: string;
  label: string;
  state: string;
  paired: boolean;
}

interface ConfigState {
  isEnabled: boolean;
  accountId: string | null;
  notifyOnNewOrder: boolean;
  notifyOnPaymentVerified: boolean;
  notifyOnStockAlert: boolean;
  sendImmediately: boolean;
  recipients: AlertRecipientRow[];
}

export function WhatsAppOrderAlertsPanel({ hideManageLink = false }: { hideManageLink?: boolean }) {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [config, setConfig] = useState<ConfigState>({
    isEnabled: false,
    accountId: null,
    notifyOnNewOrder: true,
    notifyOnPaymentVerified: true,
    notifyOnStockAlert: false,
    sendImmediately: true,
    recipients: [],
  });
  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [envStatus, setEnvStatus] = useState({ whatsappEnabled: false, sendingEnabled: false });
  const [newLabel, setNewLabel] = useState("");
  const [newPhone, setNewPhone] = useState("");

  const loadConfig = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/admin/settings/whatsapp-alerts", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Failed to load WhatsApp alert settings");
      setConfig(data.config);
      setAccounts(data.accounts || []);
      if (data.envStatus) setEnvStatus(data.envStatus);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to load WhatsApp alert settings", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  const persistConfig = async (nextConfig: ConfigState, customSuccess?: string) => {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings/whatsapp-alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(nextConfig),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Failed to save WhatsApp alert settings");
      setConfig(data.config);
      showToast(customSuccess || "WhatsApp order alert settings saved!", "success");
      return true;
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to save settings", "error");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleAddRecipient = async () => {
    const raw = newPhone.trim();
    if (!raw) {
      showToast("একটি WhatsApp নাম্বার অথবা গ্রুপ আইডি লিখুন।", "error");
      return;
    }
    const draft: AlertRecipientRow = {
      id: `wa-rec-${Date.now()}`,
      label: newLabel.trim() || `Order Alert ${config.recipients.length + 1}`,
      phoneOrJid: raw,
      address: raw,
      enabled: true,
    };
    const ok = await persistConfig({ ...config, recipients: [...config.recipients, draft] }, "WhatsApp recipient added!");
    if (ok) {
      setNewLabel("");
      setNewPhone("");
    }
  };

  const handleTest = async (recipientId?: string) => {
    setTestingId(recipientId || "ALL");
    try {
      const res = await fetch("/api/admin/settings/whatsapp-alerts/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountId: config.accountId, recipients: config.recipients, recipientId }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Test alert failed");
      showToast(data.message || "Test WhatsApp order alert sent!", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Test WhatsApp alert failed", "error");
    } finally {
      setTestingId(null);
    }
  };

  const pairedCount = accounts.filter((a) => a.paired).length;
  const readySystem = envStatus.whatsappEnabled && envStatus.sendingEnabled && pairedCount > 0;

  if (loading) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200 p-6 flex items-center gap-3 text-xs font-bold text-slate-600 shadow-2xs">
        <RefreshCw className="w-4 h-4 animate-spin text-[#FC5C03]" />
        <span>Loading WhatsApp Order Alert settings...</span>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-6 shadow-2xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-black text-slate-900">WhatsApp Instant Order Alerts</h3>
            <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${readySystem ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-amber-50 text-amber-800 border border-amber-200"}`}>
              {readySystem ? <CheckCircle2 className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
              {readySystem ? "Sender Ready" : pairedCount === 0 ? "Account Pairing Needed" : "Env Flag Needed"}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            টেলিগ্রাম বটের মতোই নতুন অর্ডার বা পেমেন্ট কনফার্ম হলে এক বা একাধিক WhatsApp নাম্বারে ইনস্ট্যান্ট অ্যালার্ট পাঠান।
          </p>
        </div>
        {!hideManageLink && (
          <Link href="/admin/whatsapp" className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-white text-xs font-bold text-slate-700 shrink-0">
            <Smartphone className="w-3.5 h-3.5 text-[#FC5C03]" />
            <span>Manage WhatsApp Device</span>
            <ExternalLink className="w-3 h-3" />
          </Link>
        )}
      </div>

      {(!envStatus.whatsappEnabled || !envStatus.sendingEnabled || pairedCount === 0) && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900 space-y-1">
          <div className="font-bold">Activation Checklist:</div>
          <ul className="list-disc pl-4 space-y-0.5 text-amber-800">
            {pairedCount === 0 && <li>Pair at least one WhatsApp sender account via QR or phone number in Admin → WhatsApp Automation.</li>}
            {(!envStatus.whatsappEnabled || !envStatus.sendingEnabled) && (
              <li>Set <code className="font-mono font-bold">WHATSAPP_ENABLED=&quot;true&quot;</code> and <code className="font-mono font-bold">WHATSAPP_SENDING_ENABLED=&quot;true&quot;</code> on the server environment to dispatch live messages.</li>
            )}
          </ul>
        </div>
      )}

      <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-200">
        <div>
          <span className="text-xs font-bold text-slate-900 block">Enable WhatsApp Order Alerts</span>
          <span className="text-[11px] text-slate-500">সক্রিয় করলে কনফিগার করা সব নাম্বার/গ্রুপে অটোমেটিক অর্ডার অ্যালার্ট যাবে</span>
        </div>
        <button
          type="button"
          onClick={() => setConfig((prev) => ({ ...prev, isEnabled: !prev.isEnabled }))}
          aria-label="Toggle WhatsApp Order Alerts"
          className={`w-12 h-6.5 rounded-full transition-colors relative cursor-pointer ${config.isEnabled ? "bg-[#FC5C03]" : "bg-slate-200"}`}
        >
          <span className={`w-4.5 h-4.5 bg-white rounded-full absolute top-1 transition-transform ${config.isEnabled ? "right-1" : "left-1"}`} />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-800 block">Sender WhatsApp Account</label>
          <select
            value={config.accountId || ""}
            onChange={(e) => setConfig((prev) => ({ ...prev, accountId: e.target.value || null }))}
            className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:outline-hidden focus:border-[#FC5C03]"
          >
            <option value="">Auto-select latest paired WhatsApp account</option>
            {accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.label} ({acc.paired ? acc.state : "Not Paired"})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2 pt-1">
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input type="checkbox" checked={config.notifyOnNewOrder} onChange={(e) => setConfig((p) => ({ ...p, notifyOnNewOrder: e.target.checked }))} className="rounded text-[#FC5C03] focus:ring-0" />
            <span>New order placed (নতুন অর্ডার আসলে)</span>
          </label>
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input type="checkbox" checked={config.notifyOnPaymentVerified} onChange={(e) => setConfig((p) => ({ ...p, notifyOnPaymentVerified: e.target.checked }))} className="rounded text-[#FC5C03] focus:ring-0" />
            <span>Payment confirmed (Wallet / bKash / Nagad / EPS)</span>
          </label>
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input type="checkbox" checked={config.notifyOnStockAlert} onChange={(e) => setConfig((p) => ({ ...p, notifyOnStockAlert: e.target.checked }))} className="rounded text-[#FC5C03] focus:ring-0" />
            <span>Low stock / out of stock alerts</span>
          </label>
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input type="checkbox" checked={config.sendImmediately} onChange={(e) => setConfig((p) => ({ ...p, sendImmediately: e.target.checked }))} className="rounded text-[#FC5C03] focus:ring-0" />
            <span>Dispatch immediately on event (recommended)</span>
          </label>
        </div>
      </div>

      <WhatsAppAlertRecipientsSection
        recipients={config.recipients}
        newLabel={newLabel}
        newPhone={newPhone}
        saving={saving}
        testingId={testingId}
        onLabelChange={setNewLabel}
        onPhoneChange={setNewPhone}
        onAdd={handleAddRecipient}
        onToggle={(id) =>
          setConfig((prev) => ({
            ...prev,
            recipients: prev.recipients.map((item) => (item.id === id ? { ...item, enabled: !item.enabled } : item)),
          }))
        }
        onRemove={(id) => setConfig((prev) => ({ ...prev, recipients: prev.recipients.filter((i) => i.id !== id) }))}
        onTestOne={(id) => void handleTest(id)}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
        <button
          type="button"
          disabled={testingId !== null || config.recipients.every((r) => !r.enabled)}
          onClick={() => void handleTest()}
          className="px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-white text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <Send className="w-3.5 h-3.5 text-[#FC5C03]" />
          <span>{testingId === "ALL" ? "Sending Test..." : "Send Test Alert to All Active"}</span>
        </button>

        <button
          type="button"
          disabled={saving}
          onClick={() => void persistConfig(config)}
          className="px-6 py-2.5 bg-[#FC5C03] hover:bg-[#EC4001] text-white font-bold text-xs rounded-xl shadow-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? "Saving..." : "Save WhatsApp Alert Settings"}</span>
        </button>
      </div>
    </div>
  );
}
