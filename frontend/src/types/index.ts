export type ListingStatus =
  | "draft"
  | "pending_payment"
  | "pending_review"
  | "approved"
  | "rejected"
  | "sold";

export type PaymentStatus =
  | "unpaid"
  | "pending_verification"
  | "paid"
  | "rejected";

export type VerificationStatus = "verified" | "pending" | "illustrative";

export interface CarFinancing {
  sellerCompensation: number; // المبلغ المطلوب للبائع (الأوفر)
  monthlyInstallment: number;  // القسط الشهري
  remainingInstallments: number; // عدد الأقساط المتبقية
  totalRemainingAmount: number; // إجمالي الأقساط المتبقية
  financingCompany: string;    // شركة التمويل / البنك
  isVerified: boolean;
  notes?: string;
}

export interface CarListing {
  id: string;
  title: {
    ar: string;
    en: string;
  };
  brand: string;
  model: string;
  year: number;
  mileageKm: number;
  city: {
    ar: string;
    en: string;
  };
  transmission: "automatic" | "manual";
  fuelType: "petrol" | "diesel" | "hybrid" | "electric";
  color: string;
  images: string[];
  financing: CarFinancing;
  status: ListingStatus;
  paymentStatus?: PaymentStatus;
  paymentRejectionReason?: string | null;
  paymentTransactionReference?: string | null;
  paymentAmount?: number | null;
  isFeatured?: boolean;
  seller: {
    id: string;
    name: string;
    phone?: string;
  };
  createdAt: string;
  statusUpdatedAt?: string;
  verificationNote?: string | null;
  description?: {
    ar: string;
    en: string;
  };
}

export interface Inquiry {
  id: string;
  carId: string;
  carTitle: string;
  buyerName: string;
  buyerPhone: string;
  buyerEmail?: string;
  message: string;
  createdAt: string;
  status: "new" | "contacted" | "closed";
}

export type SupportedLanguage = "ar" | "en";

