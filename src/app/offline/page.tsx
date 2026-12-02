// Static offline notice. Served from the service worker cache when navigation fails.
import Link from "next/link";
import Image from "next/image";
export const metadata = {
  title: "অফলাইন | AI Haat",
  robots: { index: false, follow: false },
};

export default function OfflinePage() {
  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
        textAlign: "center",
        fontFamily: "system-ui, sans-serif",
        background: "#ffffff",
        color: "#1A1D26",
      }}
    >
      <Image src="/icons/icon-192.png" width={96} height={96} alt="AI Haat" style={{ borderRadius: 20 }} />
      <h1 style={{ fontSize: 22, margin: "16px 0 8px" }}>ইন্টারনেট সংযোগ বিচ্ছিন্ন হয়েছে</h1>
      <p style={{ margin: 0, color: "#475569", maxWidth: 360, lineHeight: 1.6 }}>
        সংযোগ ফিরে এলে পুনরায় চেষ্টা করুন।
      </p>
      <p style={{ margin: "8px 0 0", color: "#64748b", fontSize: 14 }}>
        You are offline. Reconnect and try again.
      </p>
      <Link
        href="/"
        style={{
          marginTop: 20,
          padding: "12px 22px",
          borderRadius: 12,
          background: "#FC5C03",
          color: "#ffffff",
          fontWeight: 700,
          textDecoration: "none",
        }}
      >
        আবার চেষ্টা করুন / Retry
      </Link>
    </main>
  );
}
