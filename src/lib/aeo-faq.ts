import { prisma } from "@/lib/prisma";

export interface ProductAeoMeta {
  faqs?: Array<{ question: string; answer: string }>;
  imageAlt?: string;
}

export async function getProductAeoMeta(slug: string): Promise<ProductAeoMeta> {
  try {
    const row = await prisma.siteSetting.findUnique({ where: { key: "product_aeo_meta_v1" } });
    if (!row?.value) return {};
    const all = JSON.parse(row.value) as Record<string, ProductAeoMeta>;
    return all[slug] || {};
  } catch {
    return {};
  }
}

export function buildProductFaqJsonLd(params: {
  name: string;
  warranty?: string | null;
  deviceSupport?: string | null;
  customFaqs?: Array<{ question: string; answer: string }>;
}) {
  const validCustom = Array.isArray(params.customFaqs)
    ? params.customFaqs.filter((f) => f.question?.trim() && f.answer?.trim())
    : [];

  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity:
      validCustom.length > 0
        ? validCustom.map((f) => ({
            "@type": "Question",
            name: f.question.trim(),
            acceptedAnswer: {
              "@type": "Answer",
              text: f.answer.trim(),
            },
          }))
        : [
            {
              "@type": "Question",
              name: `${params.name} কেনার পর ডেলিভারি পেতে কতক্ষণ সময় লাগে?`,
              acceptedAnswer: {
                "@type": "Answer",
                text: `পেমেন্ট সম্পন্ন করার মাত্র ৫ থেকে ১৫ মিনিটের মধ্যে আপনার ইমেইল ও ড্যাশবোর্ড ভল্টে ${params.name} এর অফিসিয়াল লগইন বা অ্যাক্টিভেশন তথ্য পৌঁছে দেওয়া হয়।`,
              },
            },
            {
              "@type": "Question",
              name: `${params.name} এর সাথে কী কী ওয়ারেন্টি দেওয়া হয়?`,
              acceptedAnswer: {
                "@type": "Answer",
                text: `সম্পূর্ণ মেয়াদ জুড়ে ১০০% রিপ্লেসমেন্ট ওয়ারেন্টি দেওয়া হয় (${params.warranty || "ফুল মেয়াদ রিপ্লেসমেন্ট গ্যারান্টি"})।`,
              },
            },
            {
              "@type": "Question",
              name: "বিকাশ ও নগদ দিয়ে কীভাবে পেমেন্ট করবো?",
              acceptedAnswer: {
                "@type": "Answer",
                text: "AI Haat চেকআউট পেজে গিয়ে বিকাশ, নগদ, বা রকেট সিলেক্ট করে সরাসরি বাংলাদেশি টাকায় তাৎক্ষণিক পেমেন্ট সম্পন্ন করতে পারবেন।",
              },
            },
            {
              "@type": "Question",
              name: `${params.name} কোন কোন ডিভাইসে ব্যবহার করা যাবে?`,
              acceptedAnswer: {
                "@type": "Answer",
                text: `${params.deviceSupport || "Windows, Mac, Android, iOS ও Web ব্রাউজার"}-এ সরাসরি ব্যবহার করা যাবে।`,
              },
            },
          ],
  };
}
