import type React from "react";
import {
  LayoutDashboard,
  Sparkles,
  ShoppingBag,
  Layers,
  Boxes,
  Tag,
  RotateCcw,
  Undo2,
  Truck,
  Package,
  FolderTree,
  Users,
  Wallet,
  Share2,
  LifeBuoy,
  Send,
  Radio,
  FileCode,
  UserCheck,
  CalendarClock,
  ShieldBan,
  Inbox,
  Sliders,
  FileText,
  ShieldCheck,
  TrendingUp,
  Settings,
  Bell,
  Activity,
  Search,
  Calculator,
  UserRound,
  BarChart3,
  ClipboardCheck,
  ListChecks,
} from "@/components/animated-icons/lucide";

export type AdminNavigationItem = { name: string; href: string; icon: React.ComponentType<{ className?: string }> };
export type AdminNavigationGroup = { group: string; items: AdminNavigationItem[] };

export function getActiveAdminHref(pathname: string | null | undefined): string | null {
  if (!pathname) return null;
  return adminNavigation
    .flatMap((group) => group.items)
    .filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href || null;
}

export const adminNavigation: AdminNavigationGroup[] = [
    {
      group: "DASHBOARD",
      items: [
        { name: "Overview", href: "/admin", icon: LayoutDashboard },
        { name: "Command Center", href: "/admin/command-center", icon: LayoutDashboard },
        { name: "Action Queue", href: "/admin/operations", icon: Activity },
        { name: "Automated Alerts", href: "/admin/alerts", icon: Bell },
        { name: "WhatsApp Automation", href: "/admin/whatsapp", icon: Send },
        { name: "Global Search", href: "/admin/search", icon: Search },
        { name: "Bulk Operations", href: "/admin/bulk-operations", icon: ListChecks },
      ],
    },
    {
      group: "COMMERCE",
      items: [
        { name: "Orders", href: "/admin/orders", icon: ShoppingBag },
        { name: "Digital Vault Pools", href: "/admin/inventory", icon: Layers },
        { name: "Inventory Batches", href: "/admin/inventory/batches", icon: Boxes },
        { name: "Coupons", href: "/admin/coupons", icon: Tag },
        { name: "Abandoned Checkouts", href: "/admin/abandoned-checkouts", icon: Inbox },
        { name: "System Health", href: "/admin/system-health", icon: ShieldCheck },
        { name: "Coupon Simulator", href: "/admin/coupons/simulator", icon: Calculator },
        { name: "Replacements", href: "/admin/replacements", icon: RotateCcw },
        { name: "Refunds", href: "/admin/refunds", icon: Undo2 },
        { name: "Suppliers", href: "/admin/suppliers", icon: Truck },
        { name: "Supplier Scorecard", href: "/admin/suppliers/scorecard", icon: BarChart3 },
      ],
    },
    {
      group: "PRODUCTS & CATALOG",
      items: [
        { name: "All Products", href: "/admin/products", icon: Package },
        { name: "Launch Checklist", href: "/admin/products/launch", icon: ClipboardCheck },
        { name: "Launch Reviews", href: "/admin/products/launch/review", icon: ShieldCheck },
        { name: "Add New Product", href: "/admin/products/new", icon: Tag },
        { name: "Categories & Brands", href: "/admin/categories", icon: FolderTree },
      ],
    },
    {
      group: "CUSTOMERS & FINANCE",
      items: [
        { name: "Users & Customers", href: "/admin/users", icon: Users },
        { name: "Customer 360", href: "/admin/customers", icon: UserRound },
        { name: "Subscription Desk", href: "/admin/subscriptions", icon: CalendarClock },
        { name: "Renewals", href: "/admin/renewals", icon: CalendarClock },
        { name: "Traffic Attribution", href: "/admin/attribution", icon: TrendingUp },
        { name: "Wallet Transactions", href: "/admin/wallet", icon: Wallet },
        { name: "Affiliates & Payouts", href: "/admin/affiliates", icon: Share2 },
        { name: "Support Queue", href: "/admin/support", icon: LifeBuoy },
      ],
    },
    {
      group: "EMAIL & REACH MARKETING",
      items: [
        { name: "Marketing Dashboard", href: "/admin/email-marketing", icon: LayoutDashboard },
        { name: "Create Campaign", href: "/admin/email-marketing/campaigns/new", icon: Send },
        { name: "Campaigns", href: "/admin/email-marketing/campaigns", icon: Radio },
        { name: "Email Templates", href: "/admin/email-marketing/templates", icon: FileCode },
        { name: "Audience & Contacts", href: "/admin/email-marketing/contacts", icon: UserCheck },
        { name: "Segments", href: "/admin/email-marketing/segments", icon: Layers },
        { name: "Scheduled Emails", href: "/admin/email-marketing/scheduled", icon: CalendarClock },
        { name: "Suppression List", href: "/admin/email-marketing/suppressions", icon: ShieldBan },
        { name: "Email Logs", href: "/admin/email-marketing/logs", icon: Inbox },
        { name: "Email Settings", href: "/admin/email-marketing/settings", icon: Sliders },
      ],
    },
    {
      group: "CONTENT & PROOF",
      items: [
        { name: "Articles & Guides", href: "/admin/blogs", icon: FileText },
        { name: "Delivery Proofs", href: "/admin/proofs", icon: ShieldCheck },
      ],
    },
    {
      group: "ANALYTICS & REPORTS",
      items: [
        { name: "Reports & Insights", href: "/admin/reports", icon: TrendingUp },
        { name: "Payment Reconciliation", href: "/admin/reconciliation", icon: Wallet },
        { name: "EPS Payments", href: "/admin/eps-payments", icon: Wallet },
        { name: "Payment Provider", href: "/admin/payment-provider", icon: Wallet },
        { name: "Demand & Waitlist", href: "/admin/demand", icon: ListChecks },
      ],
    },
    {
      group: "SYSTEM & AUDIT",
      items: [
        { name: "Security Dashboard", href: "/admin/security", icon: ShieldCheck },
        { name: "Site Settings", href: "/admin/settings", icon: Settings },
        { name: "Settings Center", href: "/admin/settings-center", icon: Sliders },
        { name: "Meta Tracking", href: "/admin/integrations/meta", icon: Settings },
        { name: "Provider Products", href: "/admin/integrations/providers", icon: Package },
        { name: "Pricing & Markup", href: "/admin/integrations/pricing", icon: Calculator },
        { name: "AI Gateway & SEO", href: "/admin/integrations/ai", icon: Sparkles },
        { name: "Notification Logs", href: "/admin/notifications", icon: Bell },
        { name: "Audit Logs", href: "/admin/audit-logs", icon: Activity },
        { name: "Activity Timeline", href: "/admin/activity", icon: Activity },
        { name: "Team Access", href: "/admin/team", icon: ShieldCheck },
        { name: "Admin Approvals", href: "/admin/approvals", icon: ShieldCheck },
      ],
    },
  ];
