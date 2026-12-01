export interface OrderCommunicationItem {
  productName: string;
  variationName?: string | null;
  quantity: number;
}

export interface OrderCommunicationInput {
  id: string;
  orderNumber?: string;
  customerName?: string | null;
  customerEmail?: string | null;
  customerPhone?: string | null;
  items: OrderCommunicationItem[];
  totalBDT: number;
  paymentMethod?: string | null;
  trxId?: string | null;
  paymentStatus?: string | null;
  deliveryStatus?: string | null;
  date?: string | null;
  createdAt?: string | null;
}

/**
 * Formats a Bangladesh phone number into international WhatsApp digits (8801XXXXXXXXX).
 * Returns null if the number is missing or invalid.
 */
export function formatBdWhatsAppPhone(phone?: string | null): string | null {
  if (!phone) return null;
  const cleaned = phone.replace(/[\s\-()]/g, "").replace(/[^\d+]/g, "");
  if (!cleaned) return null;

  let digits = cleaned.startsWith("+") ? cleaned.slice(1) : cleaned;
  if (/^01\d{9}$/.test(digits)) {
    digits = `88${digits}`;
  } else if (/^1\d{9}$/.test(digits)) {
    digits = `880${digits}`;
  }

  if (/^8801\d{9}$/.test(digits)) {
    return digits;
  }
  return /^\d{10,15}$/.test(digits) ? digits : null;
}

function formatBanglaTimestamp(createdAt?: string | null, dateFallback?: string | null): string {
  if (createdAt) {
    const parsed = new Date(createdAt);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });
    }
  }
  return dateFallback || "N/A";
}

function resolveStatusClosing(paymentStatus: string, deliveryStatus: string): string {
  const pay = paymentStatus.trim().toLowerCase();
  const del = deliveryStatus.trim().toLowerCase();

  if (del === "delivered" || del === "completed") {
    return (
      "আপনার অর্ডারটি সফলভাবে ডেলিভারি সম্পন্ন হয়েছে। AI Haat-এর সাথে থাকার জন্য আন্তরিক ধন্যবাদ! " +
      "অনুগ্রহ করে আপনার ইমেইল ইনবক্স/স্প্যাম ফোল্ডার ও ড্যাশবোর্ড চেক করুন। সেটআপ বা ওয়ারেন্টি সংক্রান্ত যেকোনো সহায়তার জন্য নির্দ্বিধায় আমাদের সাথে যোগাযোগ করুন।"
    );
  }

  if (pay === "failed" || pay === "declined" || pay === "cancelled" || del === "cancelled") {
    return (
      "দুঃখিত, আপনার এই অর্ডারটির পেমেন্ট সম্পন্ন হয়নি অথবা বাতিল হয়েছে। " +
      "পেমেন্ট গেটওয়েতে কোনো সমস্যা হয়ে থাকলে বা অর্ডারটি পুনরায় সম্পন্ন করতে চাইলে আমাদের জানান—আমরা দ্রুত সহায়তা করতে প্রস্তুত।"
    );
  }

  if (pay === "completed" || pay === "paid" || pay === "success" || pay === "verified") {
    return (
      "আপনার পেমেন্ট সফলভাবে নিশ্চিত করার জন্য ধন্যবাদ! আপনার ডিজিটাল প্রোডাক্টটি বর্তমানে ডেলিভারির জন্য প্রসেস করা হচ্ছে এবং খুব শীঘ্রই পৌঁছে দেওয়া হবে।"
    );
  }

  return (
    "আপনার অর্ডারটি আমাদের সিস্টেমে গ্রহণ করা হয়েছে, তবে পেমেন্ট এখনো অপেক্ষমাণ (Pending) অবস্থায় রয়েছে। " +
    "পেমেন্ট সম্পন্ন হওয়ার সাথে সাথেই আপনার প্রোডাক্ট ডেলিভারি প্রসেস শুরু করা হবে। পেমেন্ট করতে কোনো সহায়তা লাগলে আমাদের জানান।"
  );
}

export function buildOrderCommunicationMessage(order: OrderCommunicationInput): string {
  const orderId = order.orderNumber || order.id;
  const customerName = order.customerName?.trim() || "সম্মানিত গ্রাহক";
  const paymentStatus = order.paymentStatus || "Pending";
  const deliveryStatus = order.deliveryStatus || "Order Placed";
  const trxDisplay = order.trxId?.trim() || "অপেক্ষমাণ (Pending)";
  const timestamp = formatBanglaTimestamp(order.createdAt, order.date);

  const itemsText =
    order.items.length > 0
      ? order.items
          .map((item) => {
            const variant = item.variationName ? ` (${item.variationName})` : "";
            return `• ${item.productName}${variant} × ${item.quantity || 1}`;
          })
          .join("\n")
      : "• ডিজিটাল প্রোডাক্ট × 1";

  const closing = resolveStatusClosing(paymentStatus, deliveryStatus);

  return [
    `আসসালামু আলাইকুম ${customerName},`,
    "",
    "AI Haat থেকে আপনার অর্ডারের বিস্তারিত তথ্য নিচে দেওয়া হলো:",
    "",
    `• অর্ডার আইডি: #${orderId}`,
    "• প্রোডাক্ট ও পরিমাণ:",
    itemsText,
    `• মোট মূল্য: ৳${order.totalBDT}`,
    `• পেমেন্ট মাধ্যম: ${(order.paymentMethod || "Gateway").toUpperCase()}`,
    `• ট্রানজেকশন আইডি: ${trxDisplay}`,
    `• সময় ও তারিখ: ${timestamp}`,
    `• পেমেন্ট স্ট্যাটাস: ${paymentStatus}`,
    `• অর্ডার স্ট্যাটাস: ${deliveryStatus}`,
    "",
    closing,
    "",
    "ধন্যবাদান্তে,",
    "AI Haat টিম",
  ].join("\n");
}

export function buildWhatsAppOrderUrl(order: OrderCommunicationInput): string | null {
  const formattedPhone = formatBdWhatsAppPhone(order.customerPhone);
  if (!formattedPhone) return null;
  const message = buildOrderCommunicationMessage(order);
  return `https://wa.me/${formattedPhone}?text=${encodeURIComponent(message)}`;
}

export function buildGmailOrderComposeUrl(order: OrderCommunicationInput): string | null {
  const email = order.customerEmail?.trim();
  if (!email || !email.includes("@")) return null;
  const orderId = order.orderNumber || order.id;
  const statusSummary = `${order.deliveryStatus || "Order Placed"} / ${order.paymentStatus || "Pending"}`;
  const subject = `AI Haat অর্ডার আপডেট - #${orderId} (${statusSummary})`;
  const body = buildOrderCommunicationMessage(order);
  return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(email)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
