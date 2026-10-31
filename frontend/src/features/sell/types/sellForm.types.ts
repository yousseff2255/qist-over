import { z } from "zod";

export const sellFormSchema = z.object({
  // Step 1: Vehicle Information
  brand: z.string().min(1, "يرجى اختيار الماركة"),
  model: z.string().min(1, "يرجى كتابة الموديل"),
  year: z.number().min(2010, "سنة الصنع يجب أن تكون 2010 فما فوق").max(2027),
  mileageKm: z.number().min(0, "الكيلومترات غير صحيحة"),
  transmission: z.enum(["automatic", "manual"]),
  fuelType: z.enum(["petrol", "diesel", "hybrid", "electric"]),
  color: z.string().min(1, "يرجى كتابة اللون"),
  city: z.string().min(1, "يرجى اختيار المدينة"),
  description: z.string().optional(),

  // Step 2: Financing Information
  financingCompany: z.string().min(1, "يرجى اختيار أو كتابة جهة التمويل"),
  monthlyInstallment: z.number().min(500, "يرجى كتابة القسط الشهري بالجنيه"),
  remainingInstallments: z.number().min(1, "عدد الأقساط يجب أن يكون شهر واحد على الأقل").max(120),
  sellerCompensation: z.number().min(0, "يرجى كتابة مبلغ الأوفر المطلوب"),
  financingNotes: z.string().optional(),

  // Step 3: Photos
  images: z.array(z.string()).min(1, "يرجى إضافة صورة واحدة على الأقل للسيارة"),

  // Step 4: Legal Acknowledgement
  legalAcknowledged: z.boolean().refine((val) => val === true, {
    message: "يجب الموافقة على شروط نقل التمويل والموافقة البنكية",
  }),
});

export type SellFormData = z.infer<typeof sellFormSchema>;
