import React from "react";
import Link from "next/link";
import { HOME_FAQS } from "@/lib/seo/home-faq";

/** Visible FAQ for the homepage; mirrored in FAQPage JSON-LD in page.tsx. */
export function HomeFaq() {
  return (
    <section className="mx-auto w-[calc(100%-24px)] max-w-[1500px] py-8 md:w-[calc(100%-40px)]">
      <h2 className="mb-4 text-lg font-black text-[#1A1D26] sm:text-xl">Common questions</h2>
      <div className="divide-y divide-[#E8E8EE] overflow-hidden rounded-2xl border border-[#E8E8EE] bg-white">
        {HOME_FAQS.map((item) => (
          <details key={item.question} className="group p-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[15px] font-bold text-[#1A1D26]">
              {item.question}
              <span aria-hidden="true" className="text-[#7A8190] transition-transform group-open:rotate-45">+</span>
            </summary>
            <p className="mt-2 text-sm leading-relaxed text-[#4B5563]">{item.answer}</p>
          </details>
        ))}
      </div>
      <p className="mt-4 text-sm text-[#4B5563]">
        Still need help?{" "}
        <Link href="/contact" className="font-bold text-[#FC5C03] hover:underline">
          Contact us
        </Link>
      </p>
    </section>
  );
}
