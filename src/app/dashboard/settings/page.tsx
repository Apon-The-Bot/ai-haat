"use client";

import { FormEvent, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { UserAvatar } from "@/components/admin/UserAvatar";
import { useToast } from "@/context/ToastContext";
import { Upload, Trash2 } from "@/components/animated-icons/lucide";

export default function ProfileSettingsPage() {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [image, setImage] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => { setName(user?.name || ""); setPhone(user?.phone || ""); setImage(user?.avatar); }, [user]);

  async function save(event: FormEvent) {
    event.preventDefault(); setSaving(true);
    try {
      const response = await fetch("/api/account/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, phone }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save profile");
      await refreshUser(); showToast("Profile updated successfully", "success");
    } catch (error) { showToast(error instanceof Error ? error.message : "Could not save profile", "error"); } finally { setSaving(false); }
  }

  async function upload(file: File) {
    setUploading(true);
    try {
      const form = new FormData(); form.append("file", file);
      const response = await fetch("/api/account/profile/avatar", { method: "POST", body: form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Upload failed");
      setImage(data.user.image); await refreshUser(); showToast("Profile photo updated", "success");
    } catch (error) { showToast(error instanceof Error ? error.message : "Upload failed", "error"); } finally { setUploading(false); }
  }

  async function removePhoto() {
    const response = await fetch("/api/account/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ image: null }) });
    if (response.ok) { await refreshUser(); showToast("Profile photo removed", "success"); }
  }

  return <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
    <div className="mb-8"><p className="text-xs font-bold uppercase tracking-widest text-[#FC5C03]">Account</p><h1 className="mt-2 text-3xl font-black text-[#1A1D26]">Profile settings</h1><p className="mt-2 text-sm text-slate-500">Manage your personal details and profile photo.</p></div>
    <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
      <section className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        <div className="flex flex-col items-center pt-2">
          <div className="rounded-full p-1 ring-4 ring-[#FFF2E8] border border-orange-200/70 shadow-sm">
            <UserAvatar image={image} name={name || user?.email || "AI Haat member"} email={user?.email} size="xl" />
          </div>
          <h2 className="mt-4 text-lg font-black tracking-tight text-[#1A1D26]">
            {name || "AI Haat member"}
          </h2>
          <p className="mt-0.5 break-all text-xs font-medium text-slate-500">
            {user?.email}
          </p>
        </div>

        <div className="mt-6 border-t border-slate-100 pt-5">
          <div className="space-y-2.5">
            <label className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#FC5C03] px-4 py-2.5 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#e05202]">
              <Upload className="h-4 w-4" />
              <span>{uploading ? "Uploading…" : "Upload photo"}</span>
              <input
                className="hidden"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={uploading}
                onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])}
              />
            </label>
            {image && (
              <button
                type="button"
                onClick={removePhoto}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Remove custom photo</span>
              </button>
            )}
          </div>
          <p className="mt-3.5 text-[11px] leading-relaxed text-slate-400">
            JPG, PNG or WebP · Max 10MB. Google photo is restored when a custom photo is removed.
          </p>
        </div>
      </section>
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"><h2 className="text-lg font-bold text-[#1A1D26]">Personal information</h2><form onSubmit={save} className="mt-5 space-y-4"><label className="block text-sm font-semibold text-[#1A1D26]">Full name<input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-[#FC5C03]" required /></label><label className="block text-sm font-semibold text-[#1A1D26]">Email address<input value={user?.email || ""} disabled className="mt-2 w-full rounded-xl border border-slate-100 bg-slate-50 px-4 py-3 text-sm text-slate-500" /></label><label className="block text-sm font-semibold text-[#1A1D26]">Phone number<input value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-[#FC5C03]" placeholder="Optional" /></label><button disabled={saving} className="rounded-xl bg-[#1A1D26] px-5 py-3 text-sm font-bold text-white disabled:opacity-60">{saving ? "Saving…" : "Save changes"}</button></form></section>
    </div>
  </main>;
}

