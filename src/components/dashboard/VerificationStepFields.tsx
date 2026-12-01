"use client";

import React from "react";
import type { VerificationFormState } from "./VerificationStepperCard";

const BD_DIVISIONS = [
  "Dhaka",
  "Chattogram",
  "Rajshahi",
  "Sylhet",
  "Khulna",
  "Barishal",
  "Rangpur",
  "Mymensingh",
];

interface VerificationStepFieldsProps {
  activeStep: 1 | 2 | 3;
  form: VerificationFormState;
  onChange: (patch: Partial<VerificationFormState>) => void;
  refs: {
    fullNameRef: React.RefObject<HTMLInputElement>;
    phoneRef: React.RefObject<HTMLInputElement>;
    cityRef: React.RefObject<HTMLInputElement>;
    countryRef: React.RefObject<HTMLInputElement>;
    stateRef: React.RefObject<HTMLSelectElement>;
    zipRef: React.RefObject<HTMLInputElement>;
    dobRef: React.RefObject<HTMLInputElement>;
  };
}

export function VerificationStepFields({
  activeStep,
  form,
  onChange,
  refs,
}: VerificationStepFieldsProps) {
  if (activeStep === 1) {
    return (
      <div className="space-y-4">
        <label className="block text-sm font-semibold text-[#1A1D26]">
          Full name <span className="text-[#FC5C03]">*</span>
          <input
            ref={refs.fullNameRef}
            value={form.fullName}
            onChange={(e) => onChange({ fullName: e.target.value })}
            maxLength={100}
            required
            className="mt-1.5 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-[#FC5C03]"
          />
        </label>
        <label className="block text-sm font-semibold text-[#1A1D26]">
          Email address <span className="text-[#FC5C03]">*</span>
          <input
            value={form.email}
            disabled
            className="mt-1.5 w-full rounded-xl border border-slate-100 bg-slate-50 px-4 py-2.5 text-sm text-slate-500"
          />
        </label>
        <p className="text-xs text-slate-500">
          Your profile photo can be updated anytime from the avatar card on the left.
        </p>
      </div>
    );
  }

  if (activeStep === 2) {
    return (
      <div className="space-y-4">
        <label className="block text-sm font-semibold text-[#1A1D26]">
          Phone number (Bangladesh) <span className="text-[#FC5C03]">*</span>
          <input
            ref={refs.phoneRef}
            type="tel"
            value={form.phone}
            onChange={(e) => onChange({ phone: e.target.value })}
            maxLength={30}
            placeholder="e.g. 01712345678 or 8801712345678"
            className="mt-1.5 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-[#FC5C03]"
          />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-semibold text-[#1A1D26]">
            City / District <span className="text-[#FC5C03]">*</span>
            <input
              ref={refs.cityRef}
              type="text"
              value={form.city}
              onChange={(e) => onChange({ city: e.target.value })}
              maxLength={80}
              placeholder="e.g. Dhaka, Gazipur, Chattogram"
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-[#FC5C03]"
            />
          </label>
          <label className="block text-sm font-semibold text-[#1A1D26]">
            Country <span className="text-[#FC5C03]">*</span>
            <input
              ref={refs.countryRef}
              type="text"
              value={form.country}
              onChange={(e) => onChange({ country: e.target.value })}
              maxLength={80}
              placeholder="Bangladesh"
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-[#FC5C03]"
            />
          </label>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold text-[#1A1D26]">
          Division / State <span className="text-[#FC5C03]">*</span>
          <select
            ref={refs.stateRef}
            value={form.state}
            onChange={(e) => onChange({ state: e.target.value })}
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-[#FC5C03]"
          >
            <option value="">Select division...</option>
            {BD_DIVISIONS.map((div) => (
              <option key={div} value={div}>{div}</option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-semibold text-[#1A1D26]">
          Postal / Zip Code <span className="text-[#FC5C03]">*</span>
          <input
            ref={refs.zipRef}
            type="text"
            value={form.zipCode}
            onChange={(e) => onChange({ zipCode: e.target.value })}
            maxLength={20}
            placeholder="e.g. 1207"
            className="mt-1.5 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-[#FC5C03]"
          />
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <span className="block text-sm font-semibold text-[#1A1D26]">
            Gender <span className="text-[#FC5C03]">*</span>
          </span>
          <div className="mt-1.5 flex gap-2">
            {(["Male", "Female", "Other"] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => onChange({ gender: g })}
                className={`flex-1 rounded-xl border px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                  form.gender === g
                    ? "border-[#FC5C03] bg-[#FC5C03] text-white"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        <label className="block text-sm font-semibold text-[#1A1D26]">
          Date of Birth <span className="text-[#FC5C03]">*</span>
          <input
            ref={refs.dobRef}
            type="date"
            value={form.dateOfBirth}
            onChange={(e) => onChange({ dateOfBirth: e.target.value })}
            className="mt-1.5 w-full rounded-xl border border-slate-200 px-4 py-2 text-sm outline-none focus:border-[#FC5C03]"
          />
        </label>
      </div>
    </div>
  );
}
