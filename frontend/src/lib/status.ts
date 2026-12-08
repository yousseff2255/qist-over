import { ListingStatus, PaymentStatus, SupportedLanguage } from "@/types";

export interface StatusDisplayMeta {
  status: string;
  label: {
    ar: string;
    en: string;
  };
  badgeClass: string;
}

const STATUS_MAP: Record<ListingStatus, StatusDisplayMeta> = {
  draft: {
    status: "draft",
    label: {
      ar: "مسودة",
      en: "Draft",
    },
    badgeClass: "bg-slate-100 text-slate-700 border border-slate-200",
  },
  pending_payment: {
    status: "pending_payment",
    label: {
      ar: "في انتظار الدفع",
      en: "Awaiting payment",
    },
    badgeClass: "bg-orange-100 text-orange-800 border border-orange-200",
  },
  pending_review: {
    status: "pending_review",
    label: {
      ar: "قيد المراجعة",
      en: "Pending review",
    },
    badgeClass: "bg-amber-100 text-amber-800 border border-amber-200",
  },
  approved: {
    status: "approved",
    label: {
      ar: "معتمد",
      en: "Approved",
    },
    badgeClass: "bg-green-100 text-status-success border border-green-200",
  },
  rejected: {
    status: "rejected",
    label: {
      ar: "مرفوض",
      en: "Rejected",
    },
    badgeClass: "bg-red-100 text-status-error border border-red-200",
  },
  sold: {
    status: "sold",
    label: {
      ar: "مباع",
      en: "Sold",
    },
    badgeClass: "bg-slate-200 text-slate-700 border border-slate-300",
  },
};

export function getListingStatusMeta(
  status?: string | null
): StatusDisplayMeta {
  const normalized = (status || "").trim().toLowerCase() as ListingStatus;
  if (normalized in STATUS_MAP) {
    return STATUS_MAP[normalized];
  }
  return STATUS_MAP.pending_review;
}

export function getListingStatusLabel(
  status: string | null | undefined,
  lang: SupportedLanguage
): string {
  return getListingStatusMeta(status).label[lang];
}

export function getSellerWorkflowStatusMeta(
  listingStatus?: string | null,
  paymentStatus?: PaymentStatus | string | null
): StatusDisplayMeta {
  const lStatus = (listingStatus || "").trim().toLowerCase();
  const pStatus = (paymentStatus || "unpaid").trim().toLowerCase();

  if (lStatus === "approved") {
    return {
      status: "approved",
      label: { ar: "معتمد ومنشور", en: "Approved and published" },
      badgeClass: "bg-green-100 text-status-success border border-green-200",
    };
  }
  if (lStatus === "rejected") {
    return {
      status: "rejected",
      label: { ar: "تم رفض الإعلان", en: "Listing rejected" },
      badgeClass: "bg-red-100 text-status-error border border-red-200",
    };
  }
  if (lStatus === "sold") {
    return STATUS_MAP.sold;
  }
  if (lStatus === "pending_review") {
    return {
      status: "pending_review",
      label: {
        ar: "تم تأكيد الدفع — قيد مراجعة الإعلان",
        en: "Payment verified — awaiting listing review",
      },
      badgeClass: "bg-amber-100 text-amber-800 border border-amber-200",
    };
  }
  if (pStatus === "pending_verification") {
    return {
      status: "pending_verification",
      label: {
        ar: "تم إرسال الدفع — بانتظار التحقق",
        en: "Payment submitted — awaiting verification",
      },
      badgeClass: "bg-blue-100 text-brand-blue border border-blue-200",
    };
  }
  if (pStatus === "rejected") {
    return {
      status: "payment_rejected",
      label: {
        ar: "تم رفض الدفع",
        en: "Payment rejected",
      },
      badgeClass: "bg-red-100 text-status-error border border-red-200",
    };
  }
  return {
    status: "pending_payment",
    label: {
      ar: "في انتظار الدفع",
      en: "Awaiting payment",
    },
    badgeClass: "bg-orange-100 text-orange-800 border border-orange-200",
  };
}
