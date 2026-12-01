"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { UserAvatar } from "@/components/admin/UserAvatar";
import { UserVerificationBadge } from "@/components/UserVerificationBadge";
import {
  VerificationStepperCard,
  type VerificationFormState,
} from "@/components/dashboard/VerificationStepperCard";
import { useToast } from "@/context/ToastContext";
import { Upload, Trash2 } from "@/components/animated-icons/lucide";

export default function ProfileSettingsPage() {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();
  const [image, setImage] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [form, setForm] = useState<VerificationFormState>({
    fullName: "",
    email: "",
    phone: "",
    city: "",
    country: "Bangladesh",
    state: "",
    zipCode: "",
    gender: "",
    dateOfBirth: "",
    step1Complete: true,
    step2Complete: false,
    step3Complete: false,
    isProfileVerified: false,
  });

  useEffect(() => {
    setImage(user?.avatar);
    fetch("/api/account/profile", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.user || d.verification) {
          setForm((prev) => ({
            ...prev,
            fullName: d.user?.name || user?.name || "",
            email: d.user?.email || user?.email || "",
            phone: d.user?.phone || "",
            city: d.verification?.city || "",
            country: d.verification?.country || "Bangladesh",
            state: d.verification?.state || "",
            zipCode: d.verification?.zipCode || "",
            gender: d.verification?.gender || "",
            dateOfBirth: d.verification?.dateOfBirth || "",
            step1Complete: d.verification?.step1Complete ?? true,
            step2Complete: d.verification?.step2Complete ?? false,
            step3Complete: d.verification?.step3Complete ?? false,
            isProfileVerified: d.verification?.isProfileVerified ?? false,
          }));
        }
      })
      .catch(() => {});
  }, [user]);

  async function saveStep(step: 1 | 2 | 3): Promise<boolean> {
    setSaving(true);
    try {
      const payload =
        step === 1
          ? { name: form.fullName }
          : step === 2
          ? { phone: form.phone, city: form.city, country: form.country }
          : {
              state: form.state,
              zipCode: form.zipCode,
              gender: form.gender,
              dateOfBirth: form.dateOfBirth,
            };

      const response = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save profile");

      if (data.verification) {
        setForm((prev) => ({
          ...prev,
          step1Complete: data.verification.step1Complete,
          step2Complete: data.verification.step2Complete,
          step3Complete: data.verification.step3Complete,
          isProfileVerified: data.verification.isProfileVerified,
        }));
      }
      await refreshUser();
      showToast(
        data.verification?.isProfileVerified
          ? "Profile verified! Orange Verified Badge unlocked."
          : "Progress saved successfully",
        "success"
      );
      return true;
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Could not save profile", "error");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function upload(file: File) {
    setUploading(true);
    try {
      const formBody = new FormData();
      formBody.append("file", file);
      const response = await fetch("/api/account/profile/avatar", { method: "POST", body: formBody });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Upload failed");
      setImage(data.user.image);
      await refreshUser();
      showToast("Profile photo updated", "success");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Upload failed", "error");
    } finally {
      setUploading(false);
    }
  }

  async function removePhoto() {
    const response = await fetch("/api/account/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image: null }),
    });
    if (response.ok) {
      await refreshUser();
      showToast("Profile photo removed", "success");
    }
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="mb-8">
        <p className="text-xs font-bold uppercase tracking-widest text-[#FC5C03]">Account</p>
        <div className="mt-2 flex flex-wrap items-center gap-2.5">
          <h1 className="text-3xl font-black text-[#1A1D26]">Profile settings</h1>
          <UserVerificationBadge isVerified={form.isProfileVerified} isCurrentUser={true} size="md" showLabel />
        </div>
        <p className="mt-2 text-sm text-slate-500">Manage your personal details, verification progress, and profile photo.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <section className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <div className="flex flex-col items-center pt-2">
            <div className="rounded-full p-1 ring-4 ring-[#FFF2E8] border border-orange-200/70 shadow-sm">
              <UserAvatar image={image} name={form.fullName || user?.email || "AI Haat member"} email={user?.email} size="xl" />
            </div>
            <h2 className="mt-4 inline-flex items-center justify-center gap-1.5 text-lg font-black tracking-tight text-[#1A1D26]">
              <span>{form.fullName || "AI Haat member"}</span>
              <UserVerificationBadge isVerified={form.isProfileVerified} isCurrentUser={true} size="md" />
            </h2>
            <p className="mt-0.5 break-all text-xs font-medium text-slate-500">{user?.email}</p>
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

        <VerificationStepperCard
          form={form}
          saving={saving}
          onChange={(patch) => setForm((prev) => ({ ...prev, ...patch }))}
          onSaveStep={saveStep}
        />
      </div>
    </main>
  );
}
