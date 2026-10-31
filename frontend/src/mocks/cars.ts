import { CarListing } from "@/types";

export const MOCK_CARS: CarListing[] = [
  {
    id: "car-1",
    title: {
      ar: "تويوتا كورولا 2023 - الفئة الثالثة",
      en: "Toyota Corolla 2023 - Comfort Edition",
    },
    brand: "Toyota",
    model: "Corolla",
    year: 2023,
    mileageKm: 28000,
    city: {
      ar: "القاهرة، التجمع الخامس",
      en: "Cairo, New Cairo",
    },
    transmission: "automatic",
    fuelType: "petrol",
    color: "أبيض لؤلؤي",
    images: [
      "https://images.unsplash.com/photo-1621007947382-bb3c3994e3fb?auto=format&fit=crop&w=800&q=80",
    ],
    financing: {
      sellerCompensation: 250000, // الأوفر المطلوب
      monthlyInstallment: 14500,  // القسط الشهري
      remainingInstallments: 34,   // متبقي 34 شهر
      totalRemainingAmount: 493000,
      financingCompany: "بنك القاهرة / شركة تأجير",
      isVerified: true,
      notes: "تم سداد 26 قسطاً بانتظام دون أي تأخير، رخصة سارية لسنتين.",
    },
    status: "verified",
    isFeatured: true,
    seller: {
      id: "seller-1",
      name: "أحمد الشناوي",
      phone: "+201012345678",
    },
    createdAt: "2026-10-25",
    description: {
      ar: "السيارة بحالة الوكالة تماماً، صيانات دورية في التوكيل، صالون جلد فاخر، شاشة وكاميرا خلفية.",
      en: "Car in pristine agency condition, full dealer service history, leather interior, rear camera.",
    },
  },
  {
    id: "car-2",
    title: {
      ar: "هيونداي توسان 2022 - تيربو بانوراما",
      en: "Hyundai Tucson 2022 - Turbo Panoramic",
    },
    brand: "Hyundai",
    model: "Tucson",
    year: 2022,
    mileageKm: 42000,
    city: {
      ar: "الجيزة، الشيخ زايد",
      en: "Giza, Sheikh Zayed",
    },
    transmission: "automatic",
    fuelType: "petrol",
    color: "رمادي تيتانيوم",
    images: [
      "https://images.unsplash.com/photo-1549399542-7e3f8b79c341?auto=format&fit=crop&w=800&q=80",
    ],
    financing: {
      sellerCompensation: 380000,
      monthlyInstallment: 18200,
      remainingInstallments: 28,
      totalRemainingAmount: 509600,
      financingCompany: "البنك الأهلي المصري",
      isVerified: true,
      notes: "موافقة النقل متوفرة بشرط استيفاء المستندات الائتمانية للمشتري.",
    },
    status: "verified",
    isFeatured: true,
    seller: {
      id: "seller-2",
      name: "كريم فهمي",
      phone: "+201123456789",
    },
    createdAt: "2026-10-28",
    description: {
      ar: "فابريكة بالكامل من الإكصدام للإكصدام، فتحة سقف بانوراما، نظام صوتي ممتاز.",
      en: "Factory paint completely intact, panoramic sunroof, premium audio system.",
    },
  },
  {
    id: "car-3",
    title: {
      ar: "كيا سبورتاج 2024 - الفئة الرابعة",
      en: "Kia Sportage 2024 - Top Line",
    },
    brand: "Kia",
    model: "Sportage",
    year: 2024,
    mileageKm: 12000,
    city: {
      ar: "الإسكندرية، سموحة",
      en: "Alexandria, Smouha",
    },
    transmission: "automatic",
    fuelType: "petrol",
    color: "أسود ملوكي",
    images: [
      "https://images.unsplash.com/photo-1619682817481-e994891cd1f5?auto=format&fit=crop&w=800&q=80",
    ],
    financing: {
      sellerCompensation: 420000,
      monthlyInstallment: 22000,
      remainingInstallments: 44,
      totalRemainingAmount: 968000,
      financingCompany: "كونتكت للتمويل",
      isVerified: true,
      notes: "السيارة شبه زيرو، تم تركيب حماية نانو سيراميك وتظليل حراري.",
    },
    status: "verified",
    isFeatured: true,
    seller: {
      id: "seller-3",
      name: "مروان النجار",
      phone: "+201234567890",
    },
    createdAt: "2026-10-29",
    description: {
      ar: "الجيل الجديد، شاشة ديجيتال منحنية مزدوجة، أنظمة أمان متطورة ADAS.",
      en: "New generation, dual curved panoramic screens, advanced ADAS safety tech.",
    },
  },
  {
    id: "car-4",
    title: {
      ar: "إم جي 6 2023 - تروفي لاكشري",
      en: "MG 6 2023 - Trophy Luxury",
    },
    brand: "MG",
    model: "6",
    year: 2023,
    mileageKm: 31000,
    city: {
      ar: "القاهرة، المعادي",
      en: "Cairo, Maadi",
    },
    transmission: "automatic",
    fuelType: "petrol",
    color: "أحمر ميتاليك",
    images: [
      "https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&w=800&q=80",
    ],
    financing: {
      sellerCompensation: 195000,
      monthlyInstallment: 11800,
      remainingInstallments: 30,
      totalRemainingAmount: 354000,
      financingCompany: "درايف للتمويل والخدمات",
      isVerified: true,
      notes: "إمكانية المعاينة طوال أيام الأسبوع بموعد مسبق.",
    },
    status: "verified",
    isFeatured: false,
    seller: {
      id: "seller-4",
      name: "عمر البسيوني",
      phone: "+201098765432",
    },
    createdAt: "2026-10-26",
    description: {
      ar: "محرك 1.5 تيربو نشيط واقتصادي في الوقود، فرش جلد بالكامل أحمر وأسود.",
      en: "1.5L Turbo engine, fuel efficient, red and black leather interior.",
    },
  },
];
