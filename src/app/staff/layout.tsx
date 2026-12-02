import Link from "next/link";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Staff Workspace | AI Haat",
  robots: {
    index: false,
    follow: false,
    googleBot: {
      index: false,
      follow: false,
    },
  },
};

export const dynamic = "force-dynamic";

export default function StaffLayout({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto max-w-6xl space-y-5 p-6">
      <Link className="underline" href="/staff">Staff workspace</Link>
      {children}
    </main>
  );
}
