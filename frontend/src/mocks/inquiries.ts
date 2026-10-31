import { Inquiry } from "@/types";

export const MOCK_INQUIRIES: Inquiry[] = [
  {
    id: "inq-1",
    carId: "car-1",
    carTitle: "تويوتا كورولا 2023 - الفئة الثالثة",
    buyerName: "محمود عبد الرحيم",
    buyerPhone: "01099887766",
    buyerEmail: "mahmoud@example.com",
    message: "جاهز للمعاينة غداً في التجمع الخامس ومستندات الدخل والبنك جاهزة لنقل التمويل.",
    createdAt: "منذ ساعتين",
    status: "new",
  },
  {
    id: "inq-2",
    carId: "car-1",
    carTitle: "تويوتا كورولا 2023 - الفئة الثالثة",
    buyerName: "أحمد فريد",
    buyerPhone: "01122334455",
    buyerEmail: "farid@example.com",
    message: "هل يمكن التفاوض البسيط في مبلغ الأوفر المطلوب؟ أنا موظف قطاع بترول وحسابي في نفس البنك.",
    createdAt: "منذ يوم واحد",
    status: "contacted",
  },
  {
    id: "inq-3",
    carId: "car-2",
    carTitle: "هيونداي توسان 2022 - تيربو بانوراما",
    buyerName: "د. سامح جلال",
    buyerPhone: "01233445566",
    message: "هل تم فحص السيارة في التوكيل مؤخراً؟ أرغب في إتمام النقل خلال هذا الأسبوع.",
    createdAt: "منذ 3 أيام",
    status: "new",
  },
];
