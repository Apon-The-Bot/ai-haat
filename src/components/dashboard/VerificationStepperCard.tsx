"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check } from "@/components/animated-icons/lucide";
import { UserVerificationBadge } from "@/components/UserVerificationBadge";
import { VerificationStepFields } from "./VerificationStepFields";

export interface VerificationFormState {
  fullName: string;
  email: string;
  phone: string;
  city: string;
  country: string;
  state: string;
  zipCode: string;
  gender: string;
  dateOfBirth: string;
  step1Complete: boolean;
  step2Complete: boolean;
  step3Complete: boolean;
  isProfileVerified: boolean;
}

interface VerificationStepperCardProps {
  form: VerificationFormState;
  saving: boolean;
  onChange: (patch: Partial<VerificationFormState>) => void;
  onSaveStep: (step: 1 | 2 | 3) => Promise<boolean>;
}

export function VerificationStepperCard({
  form,
  saving,
  onChange,
  onSaveStep,
}: VerificationStepperCardProps) {
  const [activeStep, setActiveStep] = useState<1 | 2 | 3>(() => {
    if (!form.step2Complete) return 2;
    if (!form.step3Complete) return 3;
    return 1;
  });

  const sectionRef = useRef<HTMLElement | null>(null);
  const fullNameRef = useRef<HTMLInputElement | null>(null);
  const phoneRef = useRef<HTMLInputElement | null>(null);
  const cityRef = useRef<HTMLInputElement | null>(null);
  const countryRef = useRef<HTMLInputElement | null>(null);
  const stateRef = useRef<HTMLSelectElement | null>(null);
  const zipRef = useRef<HTMLInputElement | null>(null);
  const dobRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    function activateAndFocusFromHash() {
      if (typeof window === "undefined" || window.location.hash !== "#verification-stepper") return;
      const targetStep: 1 | 2 | 3 = !form.step1Complete ? 1 : !form.step2Complete ? 2 : 3;
      setActiveStep(targetStep);
      sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      setTimeout(() => {
        if (targetStep === 1) {
          fullNameRef.current?.focus();
        } else if (targetStep === 2) {
          if (!form.phone.trim()) phoneRef.current?.focus();
          else if (!form.city.trim()) cityRef.current?.focus();
          else if (!form.country.trim()) countryRef.current?.focus();
          else phoneRef.current?.focus();
        } else {
          if (!form.state.trim()) stateRef.current?.focus();
          else if (!form.zipCode.trim()) zipRef.current?.focus();
          else if (!form.dateOfBirth.trim()) dobRef.current?.focus();
          else stateRef.current?.focus();
        }
      }, 220);
    }

    activateAndFocusFromHash();
    window.addEventListener("hashchange", activateAndFocusFromHash);
    return () => window.removeEventListener("hashchange", activateAndFocusFromHash);
  }, [
    form.step1Complete,
    form.step2Complete,
    form.step3Complete,
    form.phone,
    form.city,
    form.country,
    form.state,
    form.zipCode,
    form.dateOfBirth,
  ]);

  const stepNodes: Array<{ step: 1 | 2 | 3; label: string; done: boolean }> = [
    { step: 1, label: "Basic Info", done: form.step1Complete },
    { step: 2, label: "Contact & City", done: form.step2Complete },
    { step: 3, label: "Full Details", done: form.step3Complete },
  ];

  async function handlePrimaryClick(e: React.FormEvent) {
    e.preventDefault();
    const ok = await onSaveStep(activeStep);
    if (ok && activeStep < 3) {
      setActiveStep((activeStep + 1) as 2 | 3);
    }
  }

  return (
    <section
      id="verification-stepper"
      ref={sectionRef}
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm scroll-mt-24"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-bold text-[#1A1D26]">Personal information</h2>
          <UserVerificationBadge isVerified={form.isProfileVerified} isCurrentUser={true} size="sm" showLabel />
        </div>
        <span className="text-xs font-bold text-slate-500">Step {activeStep} of 3</span>
      </div>

      {/* 3-Step Visual Progress Stepper */}
      <div className="mt-5">
        <div className="flex items-center justify-between">
          {stepNodes.map((node, idx) => {
            const isActive = activeStep === node.step;
            const prevDone = idx === 1 ? form.step1Complete : idx === 2 ? form.step2Complete : false;
            return (
              <React.Fragment key={node.step}>
                {idx > 0 && (
                  <div className="mx-2 h-1 flex-1 overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={`h-full transition-all duration-300 ${
                        prevDone ? "w-full bg-[#FC5C03]" : "w-0 bg-[#FC5C03]"
                      }`}
                    />
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setActiveStep(node.step)}
                  className="flex flex-col items-center gap-1.5 cursor-pointer group focus:outline-none"
                >
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-full border-2 text-xs font-black transition-all ${
                      node.done
                        ? "border-[#FC5C03] bg-[#FC5C03] text-white shadow-xs"
                        : isActive
                        ? "border-[#FC5C03] bg-orange-50 text-[#FC5C03]"
                        : "border-slate-300 bg-white text-slate-400 group-hover:border-slate-400"
                    }`}
                  >
                    {node.done ? <Check className="h-4 w-4 stroke-[3]" /> : node.step}
                  </span>
                  <span
                    className={`text-[11px] font-bold whitespace-nowrap ${
                      node.done || isActive ? "text-[#1A1D26]" : "text-slate-400"
                    }`}
                  >
                    {node.label}
                  </span>
                </button>
              </React.Fragment>
            );
          })}
        </div>

        <p className="mt-3 rounded-xl bg-slate-50 px-3.5 py-2 text-xs text-slate-600">
          {form.isProfileVerified ? (
            <span className="font-semibold text-emerald-700">
              All verification steps complete — your Orange Verified Badge is active across AI Haat.
            </span>
          ) : (
            <>
              Complete all required (<span className="font-bold text-[#FC5C03]">*</span>) fields across the 3 steps to unlock your{" "}
              <strong className="text-[#1A1D26]">Orange Verified Badge</strong>.
            </>
          )}
        </p>
      </div>

      {/* Step Form Body */}
      <form onSubmit={handlePrimaryClick} className="mt-5 space-y-4">
        <VerificationStepFields
          activeStep={activeStep}
          form={form}
          onChange={onChange}
          refs={{ fullNameRef, phoneRef, cityRef, countryRef, stateRef, zipRef, dobRef }}
        />

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-[#FC5C03] px-5 py-2.5 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#e05202] disabled:opacity-60 cursor-pointer"
          >
            {saving ? "Saving…" : activeStep === 3 ? "Save & Unlock Badge" : "Save & Continue"}
          </button>

          <button
            type="button"
            onClick={() => setActiveStep(activeStep < 3 ? ((activeStep + 1) as 2 | 3) : 1)}
            className="text-xs font-semibold text-slate-500 hover:text-[#FC5C03] cursor-pointer"
          >
            Skip for now
          </button>
        </div>
      </form>
    </section>
  );
}
