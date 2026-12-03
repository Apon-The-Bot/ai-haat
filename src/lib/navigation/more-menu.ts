/**
 * Full shortcut directory for signed-in customers, shown in the mobile "More" sheet.
 * Items are grouped; the sheet sorts each group A→Z by the English name.
 */
export interface MoreMenuItem {
  name: string;
  nameBn: string;
  href: string;
}

export interface MoreMenuGroup {
  key: string;
  title: string;
  titleBn: string;
  items: MoreMenuItem[];
}

export const CUSTOMER_MORE_MENU: MoreMenuGroup[] = [
  {
    key: "shop",
    title: "Shop",
    titleBn: "শপ",
    items: [
      { name: "Blog & Guides", nameBn: "ব্লগ ও গাইড", href: "/blog" },
      { name: "Compare", nameBn: "তুলনা", href: "/compare" },
      { name: "Deals", nameBn: "অফার", href: "/deals" },
      { name: "Gift Cards", nameBn: "গিফট কার্ড", href: "/gift-cards" },
      { name: "Home", nameBn: "হোম", href: "/" },
      { name: "Order Tracking", nameBn: "অর্ডার ট্র্যাকিং", href: "/order-tracking" },
      { name: "Product Request", nameBn: "প্রোডাক্ট রিকোয়েস্ট", href: "/product-request" },
      { name: "Proofs", nameBn: "প্রুফ", href: "/proofs" },
      { name: "Shop All", nameBn: "সব প্রোডাক্ট", href: "/shop" },
    ],
  },
  {
    key: "account",
    title: "My account",
    titleBn: "আমার অ্যাকাউন্ট",
    items: [
      { name: "Email Preferences", nameBn: "ইমেইল প্রেফারেন্স", href: "/dashboard/preferences" },
      { name: "Notifications", nameBn: "নোটিফিকেশন", href: "/dashboard/notifications" },
      { name: "Orders", nameBn: "আমার অর্ডার", href: "/dashboard/orders" },
      { name: "Overview", nameBn: "ওভারভিউ", href: "/dashboard" },
      { name: "Profile Settings", nameBn: "প্রোফাইল সেটিংস", href: "/dashboard/settings" },
      { name: "Security", nameBn: "সিকিউরিটি", href: "/dashboard/security" },
      { name: "Vault", nameBn: "ভল্ট (কী ও অ্যাকাউন্ট)", href: "/dashboard/keys" },
      { name: "Wallet", nameBn: "ওয়ালেট", href: "/dashboard/wallet" },
      { name: "Wishlist", nameBn: "উইশলিস্ট", href: "/dashboard/wishlist" },
    ],
  },
  {
    key: "rewards",
    title: "Rewards & money",
    titleBn: "রিওয়ার্ড ও টাকা",
    items: [
      { name: "Affiliate Program", nameBn: "অ্যাফিলিয়েট প্রোগ্রাম", href: "/dashboard/affiliate" },
      { name: "Refer & Earn", nameBn: "রেফার ও আয়", href: "/dashboard/referrals" },
      { name: "Refund Requests", nameBn: "রিফান্ড রিকোয়েস্ট", href: "/dashboard/refunds" },
      { name: "Rewards Club", nameBn: "রিওয়ার্ড ক্লাব", href: "/dashboard/rewards" },
      { name: "Warranty Claims", nameBn: "ওয়ারেন্টি ক্লেইমস", href: "/dashboard/replacements" },
    ],
  },
  {
    key: "help",
    title: "Help & policies",
    titleBn: "সাহায্য ও নীতি",
    items: [
      { name: "About Us", nameBn: "আমাদের সম্পর্কে", href: "/about" },
      { name: "Cancellation Policy", nameBn: "বাতিলের নীতি", href: "/cancellation-policy" },
      { name: "Delivery Policy", nameBn: "ডেলিভারি নীতি", href: "/delivery-policy" },
      { name: "Privacy Policy", nameBn: "প্রাইভেসি পলিসি", href: "/privacy" },
      { name: "Refund Policy", nameBn: "রিফান্ড নীতি", href: "/refund-policy" },
      { name: "Subscription Policy", nameBn: "সাবস্ক্রিপশন নীতি", href: "/subscription-policy" },
      { name: "Support & Help", nameBn: "সাপোর্ট ও সহায়তা", href: "/dashboard/support" },
      { name: "Terms & Conditions", nameBn: "শর্তাবলি", href: "/terms" },
    ],
  },
];
