"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "@/context/AuthContext";
import { OrderInvestigation } from "./OrderInvestigation";
import { SavedOrderFilters } from "./SavedOrderFilters";
import { ShoppingBag, Search, Send, CheckCircle2, KeyRound, Mail, Phone, Copy, Check, X, MessageSquare, Download, ExternalLink, Eye, Ban, RotateCcw, AlertTriangle, ChevronLeft, ChevronRight, Filter, FileSpreadsheet, ShieldCheck, User, CreditCard, Layers, ChevronDown, ChevronUp, RefreshCw, Plus, CheckSquare, Square, Trash2 } from "@/components/animated-icons/lucide";
import { Edit3 } from "@/components/animated-icons/lucide";
import { useCurrency } from "@/context/CurrencyContext";
import { useToast } from "@/context/ToastContext";
import VerifyPaymentButton from "@/components/admin/VerifyPaymentButton";
import OrderAttributionBadge from "@/components/admin/OrderAttributionBadge";
import OrderAttributionCard from "@/components/admin/OrderAttributionCard";
import { generateDeliveryHtml } from "@/utils/emailTemplate";
import { BulkActionBar, BulkActionItem } from "@/components/admin/BulkActionBar";
import { ConfirmModal } from "@/components/ConfirmModal";
import { buildGmailOrderComposeUrl, buildWhatsAppOrderUrl } from "@/lib/orderCommunication";
import { OrderItemSourcingBadge } from "@/components/admin/OrderItemSourcingBadge";
import type { OrderItemSourcingInfo } from "@/types/sourcing";

interface OrderItemDetail {
  id?: string;
  productId?: string;
  productSlug?: string | null;
  productName: string;
  variationName: string;
  quantity: number;
  priceBDT: number;
  image?: string;
  deliveryStatus?: string;
  fulfillmentType?: string;
  sourcing?: OrderItemSourcingInfo;
}

interface AdminOrder {
  id: string;
  orderNumber: string;
  userId?: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  items: OrderItemDetail[];
  totalBDT: number;
  subtotalBDT: number;
  discountBDT: number;
  paymentMethod: string;
  senderNumber?: string;
  trxId?: string;
  paymentStatus: string;
  deliveryStatus: string;
  rawDeliveryStatus?: string;
  rawPaymentStatus?: string;
  notes?: string | null;
  date: string;
  createdAt: string;
  hasDeliveredKeys?: boolean;
}

const PAYMENT_STATUS_STYLES = {
  success: {
    badge: "bg-emerald-100 text-emerald-700 border-emerald-200",
    trxId: "text-emerald-600",
  },
  pending: {
    badge: "bg-amber-100 text-amber-700 border-amber-200",
    trxId: "text-amber-600",
  },
  failed: {
    badge: "bg-red-100 text-red-700 border-red-200",
    trxId: "text-red-600",
  },
  processing: {
    badge: "bg-blue-100 text-blue-700 border-blue-200",
    trxId: "text-blue-600",
  },
  refunded: {
    badge: "bg-purple-100 text-purple-700 border-purple-200",
    trxId: "text-slate-500",
  },
  default: {
    badge: "bg-slate-100 text-slate-700 border-slate-200",
    trxId: "text-slate-500",
  },
} as const;

function getPaymentStatusStyle(status?: string | null) {
  const normalized = (status || "").trim().toLowerCase();
  if (normalized === "paid" || normalized === "success" || normalized === "completed" || normalized === "verified") {
    return PAYMENT_STATUS_STYLES.success;
  }
  if (normalized === "pending" || normalized === "unpaid") {
    return PAYMENT_STATUS_STYLES.pending;
  }
  if (normalized === "failed" || normalized === "declined" || normalized === "cancelled" || normalized === "canceled") {
    return PAYMENT_STATUS_STYLES.failed;
  }
  if (normalized === "processing" || normalized === "verifying") {
    return PAYMENT_STATUS_STYLES.processing;
  }
  if (normalized === "refunded") {
    return PAYMENT_STATUS_STYLES.refunded;
  }
  return PAYMENT_STATUS_STYLES.default;
}

interface OrderDetailFull {
  id: string;
  orderNumber: string;
  userId?: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  notes?: string | null;
  subtotalBDT: number;
  discountBDT: number;
  totalBDT: number;
  paymentMethod: string;
  senderNumber?: string | null;
  trxId?: string | null;
  paymentStatus: string;
  deliveryStatus: string;
  createdAt: string;
  updatedAt: string;
  items: Array<{
    id: string;
    productId?: string;
    productName: string;
    variationName: string;
    priceBDT: number;
    quantity: number;
    image?: string;
    deliveryStatus: string;
    fulfillmentType: string;
    sourcing?: OrderItemSourcingInfo;
    deliveredKeys?: Array<{
      id: string;
      productName: string;
      accountType: string;
      warrantyExpiresAt?: string | null;
      isReplacement: boolean;
      deliveredAt: string;
    }>;
    digitalStocks?: Array<{
      id: string;
      status: string;
      type: string;
      batchRef?: string;
      costPriceBDT?: number;
    }>;
  }>;
  deliveredKeys: Array<{
    id: string;
    orderItemId?: string;
    productName: string;
    accountType: string;
    instructions?: string;
    warrantyExpiresAt?: string | null;
    isReplacement: boolean;
    deliveredAt: string;
  }>;
  timelineEvents: Array<{
    id: string;
    status: string;
    actor: string;
    actorEmail?: string | null;
    note?: string | null;
    createdAt: string;
  }>;
  user?: {
    id: string;
    name?: string;
    email: string;
    phone?: string;
    role: string;
    walletBalanceBDT: number;
    createdAt: string;
  } | null;
}

export default function AdminOrdersPage() {
  const { formatPrice } = useCurrency();
  const { showToast } = useToast();
  const accountId = useAuth().user?.id;
  const detailRequest = useRef(0);

  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [paymentFilter, setPaymentFilter] = useState("ALL");
  const [paymentMethodFilter, setPaymentMethodFilter] = useState("ALL");
  const [sourceFilter, setSourceFilter] = useState("ALL");

  useEffect(() => {
    const filters = new URLSearchParams(window.location.search);
    const delivery = filters.get("deliveryStatus") ?? "";
    const payment = filters.get("paymentStatus") ?? "";
    const method = filters.get("paymentMethod") ?? "";
    if (["ORDER_PLACED", "PROCESSING", "DELIVERED", "CANCELLED"].includes(delivery)) setStatusFilter(delivery);
    if (["VERIFIED", "PENDING", "FAILED"].includes(payment)) setPaymentFilter(payment);
    if (["bkash", "nagad", "rocket", "wallet"].includes(method)) setPaymentMethodFilter(method);
  }, []);

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [totalOrders, setTotalOrders] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // Selected Order for Detail Drawer
  const [selectedOrderNumber, setSelectedOrderNumber] = useState<string | null>(null);
  const [orderDetail, setOrderDetail] = useState<OrderDetailFull | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Manual Delivery / Email Dispatch Modal
  const [dispatchOrder, setDispatchOrder] = useState<AdminOrder | OrderDetailFull | null>(null);
  const [emailTo, setEmailTo] = useState("");
  const [emailSubject, setEmailSubject] = useState("");
  const [credentials, setCredentials] = useState("");
  const [downloadUrl, setDownloadUrl] = useState("");
  const [instructions, setInstructions] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [dispatchModalTab, setDispatchModalTab] = useState<"COMPOSE" | "PREVIEW">("COMPOSE");

  // Cancellation Modal
  const [cancellingOrder, setCancellingOrder] = useState<AdminOrder | OrderDetailFull | null>(null);
  const [cancelReason, setCancelReason] = useState("Invalid TrxID / Payment Not Received");


  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Row selection state for bulk actions
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [isBulkActionLoading, setIsBulkActionLoading] = useState(false);

  // Bulk action confirmation modal state
  const [bulkConfirmModal, setBulkConfirmModal] = useState<{
    isOpen: boolean;
    actionType: "MARK_DELIVERED" | "MARK_PAID" | "CANCEL_ORDERS" | null;
    title: string;
    message: string;
    confirmText: string;
    variant: "primary" | "warning" | "danger";
  }>({
    isOpen: false,
    actionType: null,
    title: "",
    message: "",
    confirmText: "নিশ্চিত করুন",
    variant: "primary",
  });

  // Fetch Orders from Server-Side API
  const fetchOrders = useCallback(
    async (silent = false) => {
      try {
        if (!silent) setLoading(true);
        const params = new URLSearchParams();
        params.set("page", String(currentPage));
        params.set("pageSize", String(pageSize));

        if (statusFilter !== "ALL") {
          params.set("deliveryStatus", statusFilter);
        }
        if (paymentFilter !== "ALL") {
          params.set("paymentStatus", paymentFilter);
        }
        if (paymentMethodFilter !== "ALL") {
          params.set("paymentMethod", paymentMethodFilter);
        }
        if (sourceFilter !== "ALL") {
          params.set("utmSource", sourceFilter);
        }
        if (search.trim()) {
          params.set("search", search.trim());
        }

        const res = await fetch(`/api/orders?${params.toString()}`);
        if (res.ok) {
          const data = await res.json();
          if (data.orders) {
            setOrders(data.orders);
            if (data.pagination) {
              setTotalOrders(data.pagination.total);
              setTotalPages(data.pagination.totalPages || 1);
            }
          }
        }
      } catch (err) {
        console.error("Failed to load orders:", err);
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [currentPage, pageSize, statusFilter, paymentFilter, paymentMethodFilter, sourceFilter, search]
  );

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  // Periodic Sensible Refresh (30s)
  useEffect(() => {
    const interval = setInterval(() => {
      fetchOrders(true);
    }, 30000);
    return () => clearInterval(interval);
  }, [fetchOrders]);

  // Fetch Full Order Details for Drawer
  const openOrderDetail = useCallback(async (orderNumberOrId: string) => {
    const request = ++detailRequest.current;
    setSelectedOrderNumber(orderNumberOrId);
    setOrderDetail(null);
    setLoadingDetail(true);
    try {
      const res = await fetch(`/api/orders?orderId=${encodeURIComponent(orderNumberOrId)}`);
      if (!res.ok) throw new Error("Order detail unavailable");
      const data = await res.json();
      if (request === detailRequest.current && data.success && data.order) setOrderDetail(data.order);
    } catch {
      if (request === detailRequest.current) showToast("অর্ডার ডিটেইল লোড করা যায়নি", "error");
    } finally {
      if (request === detailRequest.current) setLoadingDetail(false);
    }
  }, [showToast]);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("orderId");
    if (id) void openOrderDetail(id);
  }, [openOrderDetail]);

  const closeOrderDetail = () => {
    detailRequest.current += 1;
    setSelectedOrderNumber(null);
    setOrderDetail(null);
    setLoadingDetail(false);
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    showToast("Copied!", "success");
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Instant Auto-Fulfillment Trigger
  const handleAutoFulfill = async (orderId: string) => {
    try {
      const res = await fetch("/api/admin/orders/auto-fulfill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast(data.message || "অর্ডার সফলভাবে অটো-ডেলিভারি হয়েছে!", "success");
        fetchOrders(true);
        if (selectedOrderNumber) {
          openOrderDetail(selectedOrderNumber);
        }
      } else {
        showToast(data.message || data.error || "স্টক পুলে পর্যাপ্ত কি পাওয়া যায়নি। ম্যানুয়ালি ডেলিভার করুন।", "error");
      }
    } catch {
      showToast("সার্ভার এরর। আবার চেষ্টা করুন।", "error");
    }
  };

  // Open Manual Dispatch Modal
  const handleOpenDispatchModal = (order: AdminOrder | OrderDetailFull) => {
    setDispatchOrder(order);
    setDispatchModalTab("COMPOSE");
    setEmailTo(order.customerEmail);
    const summary = order.items.map((it) => `${it.productName} (${it.variationName})`).join(", ");
    setEmailSubject(`Your AI Haat Delivery: ${summary} (Order #${order.orderNumber || order.id})`);
    setCredentials("");
    setDownloadUrl("");
    setInstructions("Log in using the credentials above. Do not change recovery or account settings. Full replacement warranty active.");
  };

  // Dispatch Email & Mark Delivered
  const handleSendDelivery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dispatchOrder) return;
    if (!credentials.trim() && !downloadUrl.trim()) {
      showToast("ক্রেডেনশিয়াল অথবা ডাউনলোড লিংক প্রদান করুন।", "error");
      return;
    }

    setIsSending(true);
    try {
      const orderNum = dispatchOrder.orderNumber || dispatchOrder.id;
      const prodSummary = dispatchOrder.items.map((it) => `${it.productName} (${it.variationName})`).join(", ");

      // Send Delivery Email via API
      const response = await fetch("/api/admin/send-delivery-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: dispatchOrder.customerName,
          customerEmail: emailTo,
          orderId: orderNum,
          productName: prodSummary,
          variationName: dispatchOrder.items[0]?.variationName || "Standard",
          credentials,
          downloadUrl: downloadUrl.trim() || null,
          instructions,
          subject: emailSubject,
        }),
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        showToast(result.error || "Could not deliver order.", "error");
        return;
      }
      showToast("Delivery saved to the customer's vault.", "success");
      setDispatchOrder(null);
      fetchOrders(true);
      if (selectedOrderNumber) {
        openOrderDetail(selectedOrderNumber);
      }
    } catch {
      showToast("ডেলিভারি ইমেইল পাঠাতে ব্যর্থ হয়েছে।", "error");
    } finally {
      setIsSending(false);
    }
  };

  // Confirm Cancellation
  const handleConfirmCancel = async () => {
    if (!cancellingOrder) return;
    const orderNum = cancellingOrder.orderNumber || cancellingOrder.id;

    try {
      const res = await fetch("/api/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderNumber: orderNum,
          deliveryStatus: "CANCELLED",
          paymentStatus: "FAILED",
          cancelReason,
        }),
      });

      if (res.ok) {
        showToast(`Order #${orderNum} cancelled.`, "info");
        setCancellingOrder(null);
        fetchOrders(true);
        if (selectedOrderNumber) {
          openOrderDetail(selectedOrderNumber);
        }
      }
    } catch {
      showToast("অর্ডার বাতিল করতে সমস্যা হয়েছে", "error");
    }
  };

  // Reopen Order
  const handleReopenOrder = async (orderNum: string) => {
    try {
      const res = await fetch("/api/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderNumber: orderNum,
          deliveryStatus: "PROCESSING",
        }),
      });
      if (res.ok) {
        showToast(`Order #${orderNum} moved back to Processing!`, "success");
        fetchOrders(true);
        if (selectedOrderNumber) {
          openOrderDetail(selectedOrderNumber);
        }
      }
    } catch {
      showToast("অর্ডার রিওপেন করতে সমস্যা হয়েছে", "error");
    }
  };


  // Safe Export Orders to CSV (Zero secrets)
  const handleExportCSV = () => {
    if (orders.length === 0) {
      showToast("এক্সপোর্ট করার জন্য কোনো অর্ডার পাওয়া যায়নি।", "error");
      return;
    }

    const headers = [
      "Order Number",
      "Created At",
      "Customer Name",
      "Customer Email",
      "Customer Phone",
      "Products Summary",
      "Total (BDT)",
      "Payment Method",
      "TrxID",
      "Payment Status",
      "Delivery Status",
    ];

    const rows = orders.map((o) => [
      `"${o.orderNumber}"`,
      `"${o.createdAt}"`,
      `"${o.customerName.replace(/"/g, '""')}"`,
      `"${o.customerEmail}"`,
      `"${o.customerPhone}"`,
      `"${o.items.map((it) => `${it.productName} (${it.variationName}) x${it.quantity}`).join("; ").replace(/"/g, '""')}"`,
      o.totalBDT,
      `"${o.paymentMethod}"`,
      `"${o.trxId || "N/A"}"`,
      `"${o.paymentStatus}"`,
      `"${o.deliveryStatus}"`,
    ]);

    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `AI_Haat_Orders_${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("অর্ডার ডাটা CSV হিসেবে সফলভাবে এক্সপোর্ট হয়েছে!", "success");
  };

  // Row selection handlers
  const handleToggleSelectOrder = (orderId: string) => {
    setSelectedOrderIds((prev) =>
      prev.includes(orderId) ? prev.filter((id) => id !== orderId) : [...prev, orderId]
    );
  };

  const isCurrentPageAllSelected =
    orders.length > 0 && orders.every((o) => selectedOrderIds.includes(o.id || o.orderNumber));

  const handleSelectAllCurrentPage = () => {
    if (isCurrentPageAllSelected) {
      const pageIds = new Set(orders.map((o) => o.id || o.orderNumber));
      setSelectedOrderIds((prev) => prev.filter((id) => !pageIds.has(id)));
    } else {
      const pageIds = orders.map((o) => o.id || o.orderNumber);
      setSelectedOrderIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const handleClearSelection = () => {
    setSelectedOrderIds([]);
  };

  // Bulk Export Selected Orders to CSV
  const handleBulkExportCSV = async () => {
    if (selectedOrderIds.length === 0) return;

    try {
      showToast("সিলেক্টেড অর্ডার এক্সপোর্ট হচ্ছে...", "info");
      const res = await fetch("/api/admin/orders/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "EXPORT",
          orderIds: selectedOrderIds,
        }),
      });

      if (!res.ok) {
        throw new Error("Failed to export selected orders");
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `AI_Haat_Selected_Orders_${new Date().toISOString().split("T")[0]}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`${selectedOrderIds.length} টি অর্ডার সফলভাবে CSV তে এক্সপোর্ট হয়েছে!`, "success");
    } catch (err: any) {
      showToast(err.message || "সিলেক্টেড অর্ডার এক্সপোর্ট করতে সমস্যা হয়েছে", "error");
    }
  };

  // Bulk Action Initiators
  const triggerBulkMarkDelivered = () => {
    setBulkConfirmModal({
      isOpen: true,
      actionType: "MARK_DELIVERED",
      title: `${selectedOrderIds.length} টি অর্ডার 'Delivered' করবেন?`,
      message: `আপনি কি নিশ্চিত যে সিলেক্টেড ${selectedOrderIds.length} টি অর্ডারের ডেলিভারি স্ট্যাটাস DELIVERED করতে চান?`,
      confirmText: "ডেলিভার নিশ্চিত করুন",
      variant: "primary",
    });
  };

  const triggerBulkMarkPaid = () => {
    setBulkConfirmModal({
      isOpen: true,
      actionType: "MARK_PAID",
      title: `${selectedOrderIds.length} টি অর্ডার 'Paid' (Verified) করবেন?`,
      message: `সিলেক্টেড ${selectedOrderIds.length} টি অর্ডারের পেমেন্ট স্ট্যাটাস VERIFIED করা হবে।`,
      confirmText: "পেমেন্ট ভেরিফাই করুন",
      variant: "warning",
    });
  };

  const triggerBulkCancel = () => {
    setBulkConfirmModal({
      isOpen: true,
      actionType: "CANCEL_ORDERS",
      title: `${selectedOrderIds.length} টি অর্ডার বাতিল (Cancel) করবেন?`,
      message: `সাবধান! সিলেক্টেড ${selectedOrderIds.length} টি অর্ডার বাতিল করা হবে এবং পেমেন্ট FAILED হিসেবে চিহ্নিত হবে। (ইতিমধ্যে ডেলিভার হওয়া অর্ডার সুরক্ষিত থাকবে)`,
      confirmText: "অর্ডার বাতিল করুন",
      variant: "danger",
    });
  };

  // Execute Bulk Action from ConfirmModal
  const handleExecuteBulkAction = async () => {
    if (!bulkConfirmModal.actionType || selectedOrderIds.length === 0) return;

    setIsBulkActionLoading(true);
    try {
      let body: any = { orderIds: selectedOrderIds };

      if (bulkConfirmModal.actionType === "MARK_DELIVERED") {
        body.action = "STATUS";
        body.deliveryStatus = "DELIVERED";
      } else if (bulkConfirmModal.actionType === "MARK_PAID") {
        body.action = "STATUS";
        body.paymentStatus = "VERIFIED";
      } else if (bulkConfirmModal.actionType === "CANCEL_ORDERS") {
        body.action = "CANCEL";
        body.cancelReason = "Cancelled in bulk by admin";
      }

      const res = await fetch("/api/admin/orders/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        showToast(data.message || "বাল্ক অপারেশন সফলভাবে সম্পন্ন হয়েছে!", "success");
        setBulkConfirmModal((prev) => ({ ...prev, isOpen: false, actionType: null }));
        setSelectedOrderIds([]);
        fetchOrders(true);
      } else {
        showToast(data.error || "বাল্ক অপারেশন সম্পন্ন করা যায়নি", "error");
      }
    } catch {
      showToast("সার্ভার ত্রুটি। আবার চেষ্টা করুন।", "error");
    } finally {
      setIsBulkActionLoading(false);
    }
  };

  // Bulk action items configuration for BulkActionBar
  const bulkActions: BulkActionItem[] = [
    {
      id: "bulk-mark-delivered",
      label: "Mark Delivered",
      icon: CheckCircle2,
      variant: "success",
      onClick: triggerBulkMarkDelivered,
      disabled: isBulkActionLoading,
    },
    {
      id: "bulk-mark-paid",
      label: "Mark Paid",
      icon: CreditCard,
      variant: "warning",
      onClick: triggerBulkMarkPaid,
      disabled: isBulkActionLoading,
    },
    {
      id: "bulk-auto-fulfill",
      label: "Auto-Fulfill",
      icon: KeyRound,
      variant: "default",
      onClick: async () => {
        setIsBulkActionLoading(true);
        try {
          const res = await fetch("/api/admin/orders/bulk", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "AUTO_FULFILL", orderIds: selectedOrderIds }),
          });
          const data = await res.json();
          if (res.ok && data.success) {
            showToast(data.message, "success");
            setSelectedOrderIds([]);
            fetchOrders(true);
          } else {
            showToast(data.error || "Auto-fulfill failed", "error");
          }
        } finally {
          setIsBulkActionLoading(false);
        }
      },
      disabled: isBulkActionLoading,
    },
    {
      id: "bulk-export-csv",
      label: "Export CSV",
      icon: Download,
      variant: "default",
      onClick: handleBulkExportCSV,
      disabled: isBulkActionLoading,
    },
    {
      id: "bulk-cancel",
      label: "Cancel Orders",
      icon: Ban,
      variant: "danger",
      onClick: triggerBulkCancel,
      disabled: isBulkActionLoading,
    },
  ];

  return (
    <div className="space-y-6 w-full pb-20">
      
      {/* Header & Global Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#FFF2E8] text-[#FC5C03] rounded-full text-xs font-bold uppercase tracking-wider mb-2">
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Operations Hub</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Orders Management
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Manage multi-item purchases, digital instant dispatch, warranty tracking, and customer communications.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={handleExportCSV}
            className="px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold rounded-xl border border-slate-200 shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer"
            title="Export current order list to CSV without sensitive credentials"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span>Export CSV</span>
          </button>

          <button
            onClick={() => fetchOrders()}
            className="p-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-all cursor-pointer"
            title="Refresh order queue"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Filter Tabs & Advanced Search */}
      <div className="space-y-4">
        {/* Status Tab Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-none">
          {[
            { id: "ALL", label: "All Orders" },
            { id: "ORDER_PLACED", label: "Placed / Pending Delivery" },
            { id: "PROCESSING", label: "Processing" },
            { id: "DELIVERED", label: "Delivered" },
            { id: "CANCELLED", label: "Cancelled" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                setStatusFilter(tab.id);
                setCurrentPage(1);
              }}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                statusFilter === tab.id
                  ? "bg-[#FC5C03] text-white shadow-xs"
                  : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label htmlFor="orders-source-filter" className="font-semibold text-slate-600">Traffic source</label>
          <select
            id="orders-source-filter"
            value={sourceFilter}
            onChange={(e) => { setSourceFilter(e.target.value); setCurrentPage(1); }}
            className="rounded-lg border border-slate-200 bg-white px-2 py-1"
          >
            <option value="ALL">All sources</option>
            <option value="direct">Direct (no UTM)</option>
            <option value="facebook">facebook</option>
            <option value="google">google</option>
            <option value="instagram">instagram</option>
            <option value="youtube">youtube</option>
            <option value="telegram">telegram</option>
            <option value="whatsapp">whatsapp</option>
          </select>
        </div>

        {accountId && <SavedOrderFilters
          key={accountId}
          accountId={accountId}
          filters={{ deliveryStatus: statusFilter, paymentStatus: paymentFilter, paymentMethod: paymentMethodFilter }}
          onApply={(filters) => {
            setStatusFilter(filters.deliveryStatus);
            setPaymentFilter(filters.paymentStatus);
            setPaymentMethodFilter(filters.paymentMethod);
            setSearch("");
            setCurrentPage(1);
            setSelectedOrderIds([]);
          }}
        />}

        {/* Search & Secondary Filter Dropdowns */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="relative w-full md:w-96">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by Order ID, customer, email, phone, TrxID..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:outline-hidden focus:border-[#FC5C03] transition-all"
            />
          </div>

          <div className="flex flex-col md:flex-row md:items-center gap-3 w-full md:w-auto">
            {/* Payment Status Filter */}
            <select
              value={paymentFilter}
              onChange={(e) => {
                setPaymentFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full md:w-auto px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-hidden min-h-[44px]"
            >
              <option value="ALL">Payment: All</option>
              <option value="VERIFIED">Verified (Paid)</option>
              <option value="PENDING">Pending Payment</option>
              <option value="FAILED">Failed</option>
            </select>

            {/* Payment Method Filter */}
            <select
              value={paymentMethodFilter}
              onChange={(e) => {
                setPaymentMethodFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full md:w-auto px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-hidden min-h-[44px]"
            >
              <option value="ALL">Gateway: All</option>
              <option value="bkash">bKash</option>
              <option value="nagad">Nagad</option>
              <option value="rocket">Rocket</option>
              <option value="wallet">Wallet</option>
            </select>

            <div className="text-xs font-semibold text-slate-500 hidden lg:block">
              Showing <strong className="text-slate-900">{orders.length}</strong> of{" "}
              <strong className="text-slate-900">{totalOrders}</strong>
            </div>
          </div>
        </div>
      </div>

      {/* Orders Table & Priority View */}
      <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-2xs">
        
        {/* Mobile View: Responsive Stacked Cards */}
        <div className="mobile-cards-only p-4 space-y-4 bg-slate-50/50">
          {orders.length > 0 && (
            <div className="flex items-center justify-between px-1 py-1">
              <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isCurrentPageAllSelected}
                  onChange={handleSelectAllCurrentPage}
                  className="w-4 h-4 rounded text-[#FC5C03] focus:ring-[#FC5C03] border-slate-300 cursor-pointer"
                />
                <span>Select All Visible ({orders.length})</span>
              </label>
              {selectedOrderIds.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearSelection}
                  className="text-xs text-slate-500 hover:text-slate-800 font-semibold"
                >
                  Clear ({selectedOrderIds.length})
                </button>
              )}
            </div>
          )}
          {orders.length > 0 ? (
            orders.map((order) => {
              const orderKey = order.id || order.orderNumber;
              const isSelected = selectedOrderIds.includes(orderKey);

              return (
                <div
                  key={order.id}
                  className={`bg-white rounded-2xl border p-4 space-y-3 mobile-card-interactive shadow-sm transition-colors ${
                    isSelected ? "border-[#FC5C03] ring-1 ring-[#FC5C03]/20 bg-orange-50/10" : "border-[#E8E8EE]"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => handleToggleSelectOrder(orderKey)}
                        className="w-4 h-4 rounded text-[#FC5C03] focus:ring-[#FC5C03] border-slate-300 cursor-pointer"
                        aria-label={`Select order ${order.orderNumber || order.id}`}
                      />
                      <span className="text-sm font-black text-[#1A1D26]">#{order.orderNumber || order.id}</span>
                      <OrderAttributionBadge utmSource={(order as unknown as { utmSource?: string | null }).utmSource} utmCampaign={(order as unknown as { utmCampaign?: string | null }).utmCampaign} />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        order.paymentStatus === "VERIFIED" ? "bg-emerald-50 text-emerald-700 border border-emerald-200" :
                        order.paymentStatus === "FAILED" ? "bg-red-50 text-red-700 border border-red-200" :
                        "bg-amber-50 text-amber-700 border border-amber-200"
                      }`}>
                        {order.paymentStatus}
                      </span>
                      {order.paymentStatus === "PENDING" && (
                        <VerifyPaymentButton orderId={order.id} onResolved={() => fetchOrders(true)} />
                      )}
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        order.deliveryStatus === "Delivered" || order.deliveryStatus === "DELIVERED" ? "bg-blue-50 text-blue-700 border border-blue-200" :
                        order.deliveryStatus === "Cancelled" || order.deliveryStatus === "CANCELLED" ? "bg-red-50 text-red-700 border border-red-200" :
                        order.deliveryStatus === "Processing" || order.deliveryStatus === "PROCESSING" ? "bg-amber-50 text-amber-700 border border-amber-200" :
                        "bg-slate-100 text-slate-700 border border-slate-200"
                      }`}>
                        {order.deliveryStatus}
                      </span>
                    </div>
                  </div>
                  
                  <div className="text-xs text-[#7A8190]">
                    <span className="font-semibold text-slate-700">{order.customerName}</span> • {order.customerPhone || order.customerEmail}
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-[#FC5C03]">{formatPrice(order.totalBDT)}</span>
                    <span className="text-[10px] text-gray-400 font-medium">{order.date || new Date(order.createdAt).toLocaleDateString()}</span>
                  </div>
                  
                  <div className="flex gap-2 pt-2 border-t border-slate-100">
                    <button 
                      onClick={() => openOrderDetail(order.orderNumber || order.id)} 
                      className="flex-1 min-h-[44px] bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
                    >
                      <Eye className="w-4 h-4" />
                      View Details
                    </button>
                    {order.deliveryStatus !== "Delivered" && order.deliveryStatus !== "DELIVERED" && order.deliveryStatus !== "Cancelled" && order.deliveryStatus !== "CANCELLED" && (
                      <>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleAutoFulfill(order.orderNumber || order.id);
                          }}
                          className="min-h-[44px] px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl transition-colors flex items-center justify-center"
                          title="Auto Fulfill"
                        >
                          <KeyRound className="w-4 h-4" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenDispatchModal(order);
                          }}
                          className="min-h-[44px] px-4 bg-[#FC5C03] hover:bg-[#EC4001] text-white rounded-xl transition-colors flex items-center justify-center"
                          title="Send Email"
                        >
                          <Mail className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })
          ) : (
            <div className="py-12 text-center text-slate-400">
              <ShoppingBag className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="font-bold text-slate-700 text-xs">No orders matching criteria</p>
            </div>
          )}
        </div>

        {/* Desktop View: Full Data Table */}
        <div className="desktop-table-only overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50/80 text-slate-500 border-b border-slate-200 uppercase tracking-wider text-[11px] font-bold">
              <tr>
                <th className="py-4 px-4 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={isCurrentPageAllSelected}
                    onChange={handleSelectAllCurrentPage}
                    className="w-4 h-4 rounded text-[#FC5C03] focus:ring-[#FC5C03] border-slate-300 cursor-pointer"
                    aria-label="Select all orders on this page"
                  />
                </th>
                <th className="py-4 px-5">Order ID</th>
                <th className="py-4 px-5">Customer Details</th>
                <th className="py-4 px-5">Products & Multi-Items</th>
                <th className="py-4 px-5">Payment & TrxID</th>
                <th className="py-4 px-5">Total</th>
                <th className="py-4 px-5">Delivery Status</th>
                <th className="py-4 px-5 text-right">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 font-medium">
              {orders.length > 0 ? (
                orders.map((order) => {
                  const itemsCount = order.items.reduce((acc, it) => acc + (it.quantity || 1), 0);
                  const firstItem = order.items[0];
                  const additionalCount = order.items.length - 1;
                  const orderKey = order.id || order.orderNumber;
                  const isSelected = selectedOrderIds.includes(orderKey);

                  return (
                    <tr
                      key={order.id}
                      className={`hover:bg-slate-50/80 transition-colors group cursor-pointer ${
                        isSelected ? "bg-orange-50/20" : ""
                      }`}
                      onClick={() => openOrderDetail(order.orderNumber || order.id)}
                    >
                      {/* Checkbox */}
                      <td className="py-4 px-4 text-center" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleSelectOrder(orderKey)}
                          className="w-4 h-4 rounded text-[#FC5C03] focus:ring-[#FC5C03] border-slate-300 cursor-pointer"
                          aria-label={`Select order ${order.orderNumber || order.id}`}
                        />
                      </td>

                      {/* Order ID & Created */}
                      <td className="py-4 px-5" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => openOrderDetail(order.orderNumber || order.id)}
                            className="font-mono font-bold text-sm text-slate-900 hover:text-[#FC5C03] transition-colors"
                          >
                            {order.orderNumber || order.id}
                            <OrderAttributionBadge utmSource={(order as unknown as { utmSource?: string | null }).utmSource} utmCampaign={(order as unknown as { utmCampaign?: string | null }).utmCampaign} />
                          </button>
                          <button
                            onClick={() => handleCopy(order.id, order.orderNumber || order.id)}
                            className="text-slate-400 hover:text-slate-800 cursor-pointer"
                            title="Copy Order ID"
                          >
                            {copiedId === order.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                        <span className="text-[11px] text-slate-400 block mt-0.5">{order.date}</span>
                      </td>

                      {/* Customer Info */}
                      <td className="py-4 px-5" onClick={(e) => e.stopPropagation()}>
                        {(() => {
                          const waUrl = buildWhatsAppOrderUrl(order);
                          const gmailUrl = buildGmailOrderComposeUrl(order);
                          return (
                            <>
                              <span className="font-bold text-sm text-slate-900 block truncate max-w-[190px]">
                                {order.customerName}
                              </span>
                              <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-0.5">
                                <span className="font-mono">{order.customerPhone || "—"}</span>
                                {order.customerPhone && (
                                  <button
                                    type="button"
                                    onClick={() => handleCopy(`${order.id}-phone`, order.customerPhone)}
                                    className="text-slate-400 hover:text-slate-800 cursor-pointer"
                                    title="Copy Phone"
                                  >
                                    {copiedId === `${order.id}-phone` ? (
                                      <Check className="w-3 h-3 text-emerald-600" />
                                    ) : (
                                      <Copy className="w-3 h-3" />
                                    )}
                                  </button>
                                )}
                                {waUrl ? (
                                  <a
                                    href={waUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-emerald-600 hover:text-emerald-700 font-bold inline-flex items-center gap-0.5 text-[11px]"
                                    title="Send Order Update on WhatsApp"
                                  >
                                    <MessageSquare className="w-3 h-3" />
                                    <span>WA</span>
                                  </a>
                                ) : (
                                  <span
                                    className="text-slate-300 font-bold inline-flex items-center gap-0.5 text-[11px] cursor-not-allowed"
                                    title="Invalid or missing WhatsApp phone number"
                                  >
                                    <MessageSquare className="w-3 h-3" />
                                    <span>WA</span>
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 text-[10.5px] text-slate-400 mt-0.5">
                                <span className="truncate max-w-[140px]" title={order.customerEmail}>
                                  {order.customerEmail || "—"}
                                </span>
                                {order.customerEmail && (
                                  <button
                                    type="button"
                                    onClick={() => handleCopy(`${order.id}-email`, order.customerEmail)}
                                    className="text-slate-400 hover:text-slate-800 cursor-pointer shrink-0"
                                    title={copiedId === `${order.id}-email` ? "Copied!" : "Copy Email"}
                                  >
                                    {copiedId === `${order.id}-email` ? (
                                      <Check className="w-3 h-3 text-emerald-600" />
                                    ) : (
                                      <Copy className="w-3 h-3" />
                                    )}
                                  </button>
                                )}
                                {gmailUrl ? (
                                  <a
                                    href={gmailUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-[#FC5C03] hover:text-[#d94d00] font-bold inline-flex items-center gap-0.5 text-[11px] shrink-0"
                                    title="Compose Order Update in Gmail"
                                  >
                                    <Mail className="w-3 h-3" />
                                    <span>Gmail</span>
                                  </a>
                                ) : (
                                  <span
                                    className="text-slate-300 font-bold inline-flex items-center gap-0.5 text-[11px] shrink-0 cursor-not-allowed"
                                    title="No email address available"
                                  >
                                    <Mail className="w-3 h-3" />
                                    <span>Gmail</span>
                                  </span>
                                )}
                              </div>
                            </>
                          );
                        })()}
                      </td>

                      {/* Products Summary */}
                      <td className="py-4 px-5" onClick={(e) => e.stopPropagation()}>
                        <div className="space-y-1 max-w-[260px]">
                          {order.items.length > 0 ? (
                            order.items.map((item, idx) => {
                              const qty = item.quantity || 1;
                              const label = item.variationName
                                ? `${item.productName} (${item.variationName})`
                                : item.productName;
                              return (
                                <div key={item.id || `${order.id}-item-${idx}`} className="space-y-0.5">
                                  <div className="flex items-center gap-1.5 text-xs">
                                    {item.productSlug ? (
                                      <a
                                        href={`/product/${encodeURIComponent(item.productSlug)}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="group/link inline-flex items-center gap-1 font-bold text-slate-900 hover:text-[#FC5C03] hover:underline truncate"
                                        title={`${label} — Open storefront page`}
                                      >
                                        <span className="truncate">{label}</span>
                                        <ExternalLink className="w-3 h-3 shrink-0 opacity-0 group-hover/link:opacity-100 transition-opacity" />
                                      </a>
                                    ) : (
                                      <span
                                        className="font-semibold text-slate-400 truncate cursor-default"
                                        title="Product unavailable on storefront"
                                      >
                                        {label}
                                      </span>
                                    )}
                                    <span className="shrink-0 rounded-full bg-slate-100 border border-slate-200 px-1.5 py-0.2 text-[10px] font-bold text-slate-600">
                                      × {qty}
                                    </span>
                                  </div>
                                  <OrderItemSourcingBadge sourcing={item.sourcing} compact />
                                </div>
                              );
                            })
                          ) : (
                            <span className="font-semibold text-xs text-slate-400" title="Product unavailable on storefront">
                              Digital Product
                            </span>
                          )}
                          {additionalCount > 0 && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[10px] font-bold border border-blue-200">
                              {order.items.length} items ({itemsCount} total qty)
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Payment */}
                      <td className="py-4 px-5" onClick={(e) => e.stopPropagation()}>
                        {(() => {
                          const paymentStyle = getPaymentStatusStyle(order.paymentStatus);
                          return (
                            <>
                              <div className="flex items-center gap-1.5">
                                <span className="font-bold text-xs text-slate-800 uppercase">
                                  {order.paymentMethod}
                                </span>
                                <span
                                  className={`px-1.5 py-0.5 rounded-full border text-[9.5px] font-black uppercase ${paymentStyle.badge}`}
                                >
                                  {order.paymentStatus}
                                </span>
                                {order.paymentStatus === "PENDING" && (
                                  <VerifyPaymentButton orderId={order.id} onResolved={() => fetchOrders(true)} />
                                )}
                              </div>
                              <span className={`font-mono text-[11px] font-bold block mt-0.5 ${paymentStyle.trxId}`}>
                                TrxID: {order.trxId || "N/A"}
                              </span>
                            </>
                          );
                        })()}
                      </td>

                      {/* Total Amount */}
                      <td className="py-4 px-5 font-black text-sm text-slate-900">
                        {formatPrice(order.totalBDT)}
                      </td>

                      {/* Delivery Status */}
                      <td className="py-4 px-5">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${
                            order.deliveryStatus === "Delivered" || order.deliveryStatus === "DELIVERED"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : order.deliveryStatus === "Cancelled" || order.deliveryStatus === "CANCELLED"
                              ? "bg-red-50 text-red-700 border border-red-200"
                              : order.deliveryStatus === "Processing" || order.deliveryStatus === "PROCESSING"
                              ? "bg-blue-50 text-blue-700 border border-blue-200"
                              : "bg-amber-50 text-amber-800 border border-amber-200"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              order.deliveryStatus === "Delivered" || order.deliveryStatus === "DELIVERED"
                                ? "bg-emerald-500"
                                : order.deliveryStatus === "Cancelled" || order.deliveryStatus === "CANCELLED"
                                ? "bg-red-500"
                                : order.deliveryStatus === "Processing" || order.deliveryStatus === "PROCESSING"
                                ? "bg-blue-500"
                                : "bg-amber-500"
                            }`}
                          />
                          <span>{order.deliveryStatus}</span>
                        </span>
                      </td>

                      {/* Action Column */}
                      <td className="py-4 px-5 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1.5">
                          {order.deliveryStatus !== "Delivered" && order.deliveryStatus !== "DELIVERED" && order.deliveryStatus !== "Cancelled" && order.deliveryStatus !== "CANCELLED" && (
                            <>
                              <button
                                onClick={() => handleAutoFulfill(order.orderNumber || order.id)}
                                className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg shadow-2xs transition-colors inline-flex items-center gap-1 cursor-pointer"
                                title="Attempt instant automatic fulfillment from digital stock pool"
                              >
                                <KeyRound className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">Auto</span>
                              </button>

                              <button
                                onClick={() => handleOpenDispatchModal(order)}
                                className="px-2.5 py-1.5 bg-[#FC5C03] hover:bg-[#EC4001] text-white text-xs font-bold rounded-lg shadow-2xs transition-colors inline-flex items-center gap-1 cursor-pointer"
                                title="Open Manual Dispatch & Email Compose"
                              >
                                <Mail className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">Send</span>
                              </button>
                            </>
                          )}

                          <button
                            onClick={() => openOrderDetail(order.orderNumber || order.id)}
                            className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition-colors cursor-pointer"
                            title="View Full Order Details"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={8} className="py-16 text-center text-slate-400">
                    <div className="max-w-xs mx-auto space-y-2">
                      <ShoppingBag className="w-10 h-10 text-slate-300 mx-auto" />
                      <p className="font-bold text-slate-700 text-sm">No orders matching criteria</p>
                      <p className="text-xs text-slate-400">Adjust filters or search parameters.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Server-Side Pagination Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="text-xs font-semibold text-slate-500">
            Page <strong className="text-slate-900">{currentPage}</strong> of{" "}
            <strong className="text-slate-900">{totalPages}</strong> ({totalOrders} total orders)
          </div>

          <div className="flex items-center gap-2">
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-700 focus:outline-hidden"
            >
              <option value="10">10 per page</option>
              <option value="20">20 per page</option>
              <option value="50">50 per page</option>
              <option value="100">100 per page</option>
            </select>

            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage <= 1}
              className="p-1.5 bg-white hover:bg-slate-100 disabled:opacity-40 border border-slate-200 rounded-lg text-slate-700 transition-colors cursor-pointer"
              title="Previous Page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage >= totalPages}
              className="p-1.5 bg-white hover:bg-slate-100 disabled:opacity-40 border border-slate-200 rounded-lg text-slate-700 transition-colors cursor-pointer"
              title="Next Page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* FULL ORDER DETAIL DRAWER / MODAL */}
      {selectedOrderNumber && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex justify-end animate-in fade-in duration-150">
          <div className="bg-white w-full max-w-3xl h-full shadow-2xl flex flex-col justify-between overflow-hidden animate-in slide-in-from-right duration-200">
            
            {/* Drawer Header */}
            <div className="p-6 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#FFF2E8] text-[#FC5C03] flex items-center justify-center font-bold">
                  <ShoppingBag className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-black text-slate-900 font-mono">
                      Order #{selectedOrderNumber}
                    </h3>
                    <button
                      onClick={() => handleCopy(selectedOrderNumber, selectedOrderNumber)}
                      className="text-slate-400 hover:text-slate-800 cursor-pointer"
                      title="Copy"
                    >
                      {copiedId === selectedOrderNumber ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                  <span className="text-xs text-slate-400 block mt-0.5">
                    {orderDetail?.createdAt ? new Date(orderDetail.createdAt).toLocaleString() : "Loading..."}
                  </span>
                </div>
              </div>

              <button
                onClick={closeOrderDetail}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {orderDetail && (
                <div className="mb-4">
                  <OrderAttributionCard
                    attributionData={(orderDetail as unknown as { attributionData?: unknown }).attributionData}
                    fbclid={(orderDetail as unknown as { fbclid?: string | null }).fbclid}
                    gclid={(orderDetail as unknown as { gclid?: string | null }).gclid}
                    ga4PurchaseSentAt={(orderDetail as unknown as { ga4PurchaseSentAt?: string | null }).ga4PurchaseSentAt}
                  />
                </div>
              )}
              {loadingDetail || !orderDetail ? (
                <div className="py-20 text-center flex flex-col items-center justify-center gap-2 text-slate-400">
                  <RefreshCw className="w-6 h-6 animate-spin text-[#FC5C03]" />
                  <span className="text-xs font-semibold">অর্ডার ডিটেইল লোড হচ্ছে...</span>
                </div>
              ) : (
                <>
                  {/* Status & Financial Banner */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-slate-50 rounded-2xl border border-slate-200 text-xs">
                    <div>
                      <span className="text-slate-400 font-bold block mb-1">Delivery</span>
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10.5px] font-bold ${
                          orderDetail.deliveryStatus === "DELIVERED"
                            ? "bg-emerald-100 text-emerald-800"
                            : orderDetail.deliveryStatus === "CANCELLED"
                            ? "bg-red-100 text-red-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {orderDetail.deliveryStatus}
                      </span>
                    </div>

                    <div>
                      <span className="text-slate-400 font-bold block mb-1">Payment</span>
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10.5px] font-bold ${
                          orderDetail.paymentStatus === "VERIFIED"
                            ? "bg-emerald-100 text-emerald-800"
                            : orderDetail.paymentStatus === "FAILED"
                            ? "bg-red-100 text-red-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {orderDetail.paymentStatus}
                      </span>
                    </div>

                    <div>
                      <span className="text-slate-400 font-bold block mb-0.5">Method</span>
                      <span className="font-bold text-slate-900 uppercase">{orderDetail.paymentMethod}</span>
                      <span className="text-[10px] text-slate-400 block font-mono">Trx: {orderDetail.trxId || "N/A"}</span>
                    </div>

                    <div>
                      <span className="text-slate-400 font-bold block mb-0.5">Total Paid</span>
                      <span className="text-base font-black text-slate-900">{formatPrice(orderDetail.totalBDT)}</span>
                      {orderDetail.discountBDT > 0 && (
                        <span className="text-[10px] text-emerald-600 block">Saved ৳{orderDetail.discountBDT}</span>
                      )}
                    </div>
                  </div>

                  {/* Customer Information Card */}
                  <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-2xs">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                      <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                        <User className="w-4 h-4 text-slate-500" />
                        <span>Customer Profile</span>
                      </h4>
                      {orderDetail.customerPhone && (
                        <a
                          href={`https://wa.me/88${orderDetail.customerPhone.replace(/[^0-9]/g, "")}`}
                          target="_blank"
                          rel="noreferrer"
                          className="px-3 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-bold transition-all flex items-center gap-1"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>WhatsApp Customer</span>
                        </a>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div>
                        <span className="text-slate-400 block">Customer Name</span>
                        <strong className="text-slate-900 font-semibold">{orderDetail.customerName}</strong>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Email Address</span>
                        <strong className="text-slate-900 font-semibold">{orderDetail.customerEmail}</strong>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Phone Number</span>
                        <strong className="text-slate-900 font-mono">{orderDetail.customerPhone}</strong>
                      </div>
                    </div>
                  </div>

                  {/* Itemized Order Items */}
                  <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-2xs">
                    <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-slate-100">
                      <Layers className="w-4 h-4 text-slate-500" />
                      <span>Purchased Items ({orderDetail.items.length})</span>
                    </h4>

                    <div className="space-y-3">
                      {orderDetail.items.map((it) => (
                        <div
                          key={it.id}
                          className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                        >
                          <div>
                            <span className="font-bold text-slate-900 text-sm block">{it.productName}</span>
                            <span className="text-slate-500 block">
                              Plan: <b>{it.variationName}</b> • Qty: <b>{it.quantity}</b> • Type: <b>{it.fulfillmentType}</b>
                            </span>
                            {it.deliveredKeys && it.deliveredKeys.length > 0 && (
                              <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 font-semibold mt-1">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                <span>{it.deliveredKeys.length} digital key(s) delivered</span>
                              </span>
                            )}
                            <OrderItemSourcingBadge sourcing={it.sourcing} />
                          </div>

                          <div className="text-right">
                            <span className="text-sm font-black text-slate-900 block">
                              {formatPrice(it.priceBDT * it.quantity)}
                            </span>
                            <span className="text-[10.5px] text-slate-400">
                              (৳{it.priceBDT} each)
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Delivered Digital Credentials History */}
                  {orderDetail.deliveredKeys && orderDetail.deliveredKeys.length > 0 && (
                    <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-2xs">
                      <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-slate-100">
                        <KeyRound className="w-4 h-4 text-emerald-600" />
                        <span>Issued Digital Credentials ({orderDetail.deliveredKeys.length})</span>
                      </h4>

                      <div className="space-y-2">
                        {orderDetail.deliveredKeys.map((k) => (
                          <div key={k.id} className="p-3 bg-emerald-50/50 rounded-xl border border-emerald-100 text-xs">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-emerald-900">{k.productName} ({k.accountType})</span>
                              <span className="text-[10px] text-slate-400 font-mono">
                                Delivered: {new Date(k.deliveredAt).toLocaleString()}
                              </span>
                            </div>
                            {k.warrantyExpiresAt && (
                              <span className="text-[10.5px] text-slate-500 block mt-0.5">
                                Warranty valid until: {new Date(k.warrantyExpiresAt).toLocaleDateString()}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <OrderInvestigation key={orderDetail.id} id={orderDetail.id} legacy={orderDetail.timelineEvents ?? []} />
                </>
              )}
            </div>

            {/* Drawer Actions Footer */}
            {orderDetail && (
              <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  {orderDetail.deliveryStatus === "CANCELLED" ? (
                    <button
                      onClick={() => handleReopenOrder(orderDetail.orderNumber || orderDetail.id)}
                      className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reopen Order</span>
                    </button>
                  ) : (
                    <button
                      onClick={() => setCancellingOrder(orderDetail)}
                      className="px-4 py-2 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      <span>Cancel Order</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {orderDetail.deliveryStatus !== "DELIVERED" && orderDetail.deliveryStatus !== "CANCELLED" && (
                    <>
                      <button
                        onClick={() => handleAutoFulfill(orderDetail.orderNumber || orderDetail.id)}
                        className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                      >
                        <KeyRound className="w-4 h-4" />
                        <span>Auto-Deliver Pool</span>
                      </button>

                      <button
                        onClick={() => handleOpenDispatchModal(orderDetail)}
                        className="px-5 py-2.5 bg-[#FC5C03] hover:bg-[#EC4001] text-white text-xs font-bold rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                      >
                        <Mail className="w-4 h-4" />
                        <span>Manual Email Delivery</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}

          </div>
        </div>
      )}

      {/* MANUAL DISPATCH & EMAIL COMPOSER MODAL */}
      {dispatchOrder && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-150">
          <div className="bg-white border border-slate-200 rounded-3xl max-w-3xl w-full p-6 sm:p-8 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto">
            
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-[#FFF2E8] text-[#FC5C03] flex items-center justify-center">
                  <Mail className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-xl font-black text-slate-900">
                    Send Delivery Email
                  </h3>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200 inline-flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      delivery@aihaat.shop
                    </span>
                    <span className="text-xs text-slate-400">• Order #{dispatchOrder.orderNumber || dispatchOrder.id}</span>
                  </div>
                </div>
              </div>

              <button
                onClick={() => setDispatchOrder(null)}
                className="p-2 text-slate-400 hover:text-black rounded-xl hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Compose vs Live HTML Preview Tabs */}
            <div className="flex items-center justify-between">
              <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
                <button
                  type="button"
                  onClick={() => setDispatchModalTab("COMPOSE")}
                  className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                    dispatchModalTab === "COMPOSE"
                      ? "bg-white text-[#FC5C03] shadow-xs"
                      : "text-slate-600 hover:text-black"
                  }`}
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Email Form</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDispatchModalTab("PREVIEW")}
                  className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                    dispatchModalTab === "PREVIEW"
                      ? "bg-white text-[#FC5C03] shadow-xs"
                      : "text-slate-600 hover:text-black"
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Live Preview</span>
                </button>
              </div>

              <span className="text-xs font-semibold text-slate-500 hidden sm:block">
                Recipient: <strong className="text-slate-900">{emailTo}</strong>
              </span>
            </div>

            {/* Form vs Preview */}
            {dispatchModalTab === "COMPOSE" ? (
              <form onSubmit={handleSendDelivery} className="space-y-4">
                {dispatchOrder.items.some((it) => it.sourcing) && (
                  <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-3">
                    <div className="text-xs font-black text-slate-800">Supplier Pickup Reference</div>
                    {dispatchOrder.items.map((it, idx) => (
                      <OrderItemSourcingBadge
                        key={it.id || idx}
                        sourcing={it.sourcing}
                        productName={it.productName}
                        variationName={it.variationName}
                      />
                    ))}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                  <div className="sm:col-span-5 space-y-1.5">
                    <label className="text-sm font-bold text-slate-800 block">Recipient Email</label>
                    <input
                      type="email"
                      required
                      value={emailTo}
                      readOnly
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-900 focus:outline-hidden focus:border-[#FC5C03]"
                    />
                  </div>

                  <div className="sm:col-span-7 space-y-1.5">
                    <label className="text-sm font-bold text-slate-800 block">Subject</label>
                    <input
                      type="text"
                      required
                      value={emailSubject}
                      onChange={(e) => setEmailSubject(e.target.value)}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-900 focus:outline-hidden focus:border-[#FC5C03]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-sm font-bold text-slate-800 block">
                    Account Credentials / License Key *
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={credentials}
                    onChange={(e) => setCredentials(e.target.value)}
                    placeholder="Email: ...&#10;Password: ...&#10;PIN: ..."
                    className="w-full p-4 bg-slate-900 text-emerald-400 font-mono text-sm rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#FC5C03] leading-relaxed"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-sm font-bold text-slate-800 block">
                    APK / Software File Download URL (Optional)
                  </label>
                  <div className="relative">
                    <Download className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={downloadUrl}
                      onChange={(e) => setDownloadUrl(e.target.value)}
                      placeholder="https://drive.google.com/... or direct download link"
                      className="w-full pl-11 pr-4 py-3 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-hidden focus:border-[#FC5C03]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-sm font-bold text-slate-800 block">
                    Usage Instructions & Warranty Guidelines
                  </label>
                  <input
                    type="text"
                    value={instructions}
                    onChange={(e) => setInstructions(e.target.value)}
                    placeholder="e.g. Log in with PIN lock. Full 30 days replacement warranty."
                    className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-hidden focus:border-[#FC5C03]"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setDispatchOrder(null)}
                    className="px-6 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm rounded-xl transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={isSending}
                    className="px-8 py-3 bg-[#FC5C03] hover:bg-[#EC4001] text-white font-bold text-sm rounded-xl shadow-xs transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {isSending ? (
                      <span>Sending...</span>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        <span>Send Delivery Email</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-4">
                <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-inner bg-slate-100 p-2 max-h-[500px] overflow-y-auto">
                  <iframe
                    title="HTML Email Preview"
                    srcDoc={generateDeliveryHtml({
                      customerName: dispatchOrder.customerName,
                      customerEmail: emailTo,
                      orderId: dispatchOrder.orderNumber || dispatchOrder.id,
                      productName: dispatchOrder.items.map((it) => it.productName).join(", "),
                      variationName: dispatchOrder.items[0]?.variationName || "Standard",
                      credentials,
                      downloadUrl,
                      instructions,
                    })}
                    className="w-full min-h-[550px] bg-white rounded-xl border-0"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setDispatchModalTab("COMPOSE")}
                    className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm rounded-xl cursor-pointer"
                  >
                    Back to Edit
                  </button>

                  <button
                    type="button"
                    disabled={isSending}
                    onClick={handleSendDelivery}
                    className="px-8 py-2.5 bg-[#FC5C03] hover:bg-[#EC4001] text-white font-bold text-sm rounded-xl shadow-xs transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <Send className="w-4 h-4" />
                    <span>Send Delivery Email</span>
                  </button>
                </div>
              </div>
            )}

          </div>
        </div>
      )}

      {/* CANCEL ORDER CONFIRMATION MODAL */}
      {cancellingOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white border border-slate-200 rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl space-y-4">
            
            <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>

            <div className="text-center">
              <h3 className="text-lg font-black text-slate-900">
                Cancel Order #{cancellingOrder.orderNumber || cancellingOrder.id}?
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Customer: <b>{cancellingOrder.customerName}</b>
              </p>
            </div>

            <div className="space-y-1.5 text-left">
              <label className="text-xs font-bold text-slate-800 block">
                Select Cancellation Reason:
              </label>
              <select
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-hidden focus:border-red-500"
              >
                <option value="Invalid TrxID / Payment Not Received">
                  ❌ Invalid TrxID / Payment Not Received
                </option>
                <option value="Customer Requested Cancellation">
                  ❌ Customer Requested Cancellation
                </option>
                <option value="Duplicate Order / Double Click">
                  ❌ Duplicate Order
                </option>
                <option value="Out of Stock / Account Unavailable">
                  ❌ Out of Stock / Account Unavailable
                </option>
              </select>
            </div>

            <div className="flex items-center gap-3 pt-3">
              <button
                type="button"
                onClick={() => setCancellingOrder(null)}
                className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-colors cursor-pointer"
              >
                Keep Order
              </button>

              <button
                type="button"
                onClick={handleConfirmCancel}
                className="flex-1 py-2.5 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer"
              >
                Confirm Cancel
              </button>
            </div>

          </div>
        </div>
      )}

      {/* FLOATING BULK ACTION BAR */}
      <BulkActionBar
        selectedCount={selectedOrderIds.length}
        totalCount={orders.length}
        onClearSelection={handleClearSelection}
        onSelectAll={handleSelectAllCurrentPage}
        isAllSelected={isCurrentPageAllSelected}
        actions={bulkActions}
        itemName="order"
      />

      {/* BULK ACTION CONFIRMATION MODAL */}
      <ConfirmModal
        isOpen={bulkConfirmModal.isOpen}
        onClose={() =>
          !isBulkActionLoading &&
          setBulkConfirmModal((prev) => ({ ...prev, isOpen: false, actionType: null }))
        }
        onConfirm={handleExecuteBulkAction}
        title={bulkConfirmModal.title}
        message={bulkConfirmModal.message}
        confirmText={bulkConfirmModal.confirmText}
        cancelText="বাতিল"
        variant={bulkConfirmModal.variant}
        isLoading={isBulkActionLoading}
      />

    </div>
  );
}
