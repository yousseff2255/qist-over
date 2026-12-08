"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";
import { getFeaturedCars } from "@/features/cars/services/carService";
import { CarCard } from "@/features/cars/components/CarCard";
import {
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Plus,
  Minus,
  Star,
  Search,
  HandCoins,
  Building2,
} from "lucide-react";
import { Logo } from "@/components/shared/Logo";

export default function HomePage() {
  const { lang, t, dir } = useLanguage();
  const ArrowIcon = dir === "rtl" ? ArrowLeft : ArrowRight;

  // Fleet carousel index state
  const [fleetIndex, setFleetIndex] = useState(0);
  const [featuredCars, setFeaturedCars] = useState<Awaited<ReturnType<typeof getFeaturedCars>>>([]);
  const [featuredCarsLoading, setFeaturedCarsLoading] = useState(true);
  const [featuredCarsError, setFeaturedCarsError] = useState<string | null>(null);

  useEffect(() => {
    async function loadFeaturedCars() {
      try {
        const cars = await getFeaturedCars();
        setFeaturedCars(cars);
      } catch (err: any) {
        setFeaturedCarsError(err.message || "Failed to load featured cars");
      } finally {
        setFeaturedCarsLoading(false);
      }
    }
    loadFeaturedCars();
  }, []);

  // Testimonial content and active slide
  const testimonials = [
    {
      quote: {
        ar: "عملية التنازل والاتفاق على الأوفر كانت في غاية السلاسة، وتمت إجراءات البنك بكل أمان ووضوح! استرجعت ما دفعته في سيارتي السابقة بدون أي خسارة.",
        en: "The equity settlement and loan transfer was remarkably smooth, with full bank transparency! I recovered my paid equity without any unnecessary loss.",
      },
      name: {
        ar: "م. كريم عبد العزيز",
        en: "Eng. Karim Abdelaziz",
      },
      role: {
        ar: "بائع تويوتا كورولا 2023",
        en: "Seller of Toyota Corolla 2023",
      },
      rating: 5,
      avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80",
    },
    {
      quote: {
        ar: "وفرت مبالغ طائلة مقارنة بشراء سيارة زيرو جديدة بفائدة بنكية مرتفعة. أكملت أقساط سيارة كيا سبورتاج بحالة الوكالة وبأقساط قديمة وميسرة جداً.",
        en: "Saved a massive amount compared to buying brand new at current interest rates. Took over low legacy installments for an almost-new Kia Sportage.",
      },
      name: {
        ar: "أحمد منصور",
        en: "Ahmed Mansour",
      },
      role: {
        ar: "مشتري كيا سبورتاج 2024",
        en: "Buyer of Kia Sportage 2024",
      },
      rating: 5,
      avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80",
    },
  ];
  const [testimonialIndex, setTestimonialIndex] = useState(0);

  // FAQ Accordion state
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const faqs = [
    {
      q: {
        ar: "ما هو 'الأوفر' (Seller Compensation) وكيف يتم تحديده؟",
        en: "What is 'Seller Equity' and how is it calculated?",
      },
      a: {
        ar: "الأوفر هو المبلغ الذي يطلبه مالك السيارة الحالي تعويضاً عن الدفعة المقدمة والأقساط الشهرية التي سددها بالفعل لجهة التمويل حتى تاريخ البيع، مع مراعاة استهلاك السيارة والقيمة السوقية العادلة.",
        en: "Seller equity is the compensation amount requested by the current vehicle owner to recover part of their down payment and monthly installments already paid, factoring in vehicle depreciation and fair market value.",
      },
    },
    {
      q: {
        ar: "هل يتم التنازل ونقل الأقساط بشكل قانوني ورسمي؟",
        en: "Is the loan transfer conducted legally with the financing company?",
      },
      a: {
        ar: "نعم، تماماً وبشكل إلزامي. لا تتم أي صفقة إلا من خلال التوجه المباشر للبنك أو شركة التمويل المالكة للسيارة، واستيفاء المشتري للشروط الائتمانية وتوقيع عقد تحويل المديونية الرسمي.",
        en: "Yes, absolutely and mandatory. All transfers must be processed directly through the financing entity or bank, where the buyer fulfills credit prerequisites and signs official debt transfer agreements.",
      },
    },
    {
      q: {
        ar: "ما هي المستندات المطلوبة من المشتري لنقل التمويل؟",
        en: "What documents does the prospective buyer need?",
      },
      a: {
        ar: "تطلب جهات التمويل عادةً: بطاقة رقم قومي سارية، إثبات دخل أو مفردات مرتب معتمدة / كشف حساب بنكي لآخر 6 أشهر، إيصال مرافق حديث، ورخصة قيادة سارية.",
        en: "Financing companies typically request: valid National ID, verified proof of income / 6-month bank statement, recent utility bill, and a valid driver's license.",
      },
    },
    {
      q: {
        ar: "ما هي السيارات التي يمكن عرضها على المنصة؟",
        en: "Which vehicles can be listed on the platform?",
      },
      a: {
        ar: "أي سيارة ملاكي تخضع حالياً لعقد تمويل بنكي أو تأجير تمويلي أو تقسيط مباشر مع شركات التمويل المعتمدة في مصر، بشرط انتظام سداد الأقساط السابقة ووجود رخصة سارية.",
        en: "Any passenger vehicle currently under an active bank loan, leasing contract, or authorized installment program in Egypt, provided prior payments are up to date and registration is valid.",
      },
    },
    {
      q: {
        ar: "ماذا يحدث إذا رفضت جهة التمويل نقل العقد للمشتري؟",
        en: "What happens if the financing entity rejects the buyer's credit?",
      },
      a: {
        ar: "في حال عدم استيفاء المشتري للملاءة المالية للبنك، يُلغى الاتفاق المبدئي دون أي التزام على الطرفين، ويبقى الإعلان متاحاً لباحثين آخرين يستوفون المعايير المطلوبة.",
        en: "If the buyer does not meet the bank's credit standards, the initial deal is voided with zero liability on either party, and the listing remains active for other qualified buyers.",
      },
    },
    {
      q: {
        ar: "من يتحمل رسوم الفحص ومصاريف نقل التنازل؟",
        en: "Who pays for vehicle inspection and transfer fees?",
      },
      a: {
        ar: "عادةً يتحمل المشتري رسوم الفحص الفني للسيارة ومصاريف المعاملة الإدارية التي تقررها جهة التمويل، ما لم يتفق الطرفان على خلاف ذلك صراحةً.",
        en: "Typically, the buyer covers the mechanical inspection and administrative loan processing fees charged by the lender, unless both parties mutually agree otherwise.",
      },
    },
  ];

  const handleNextFleet = () => {
    setFleetIndex((prev) => (prev + 1) % featuredCars.length);
  };

  const handlePrevFleet = () => {
    setFleetIndex((prev) => (prev - 1 + featuredCars.length) % featuredCars.length);
  };

  return (
    <div className="flex flex-col bg-white">
      {/* =========================================================================
          1. HERO SECTION (Template: Dark aesthetic with bold title & accent CTA)
         ========================================================================= */}
      <section className="relative overflow-hidden bg-[#1E1E24] py-24 text-white lg:py-36">
        {/* Automotive Background Image + Dark Readability Overlay */}
        <img
          src="https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=1920&q=80"
          alt={t("سيارة حديثة — قسط أوفر", "Modern vehicle — Qest Awfar")}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/75 via-black/60 to-black/85" />
        <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[500px] w-[800px] rounded-full bg-brand-blue/15 blur-[120px]" />

        <div className="relative mx-auto max-w-5xl px-4 text-center sm:px-6 lg:px-8">
          {/* Main Headline */}
          <h1 className="text-4xl font-extrabold tracking-tight sm:text-6xl lg:text-7xl leading-relaxed">
            {t("قُد طريقك — استلم سيارتك بالأقساط بكل سهولة!", "Drive your way - Take over with ease!")}
          </h1>

          {/* Subtitle */}
          <p className="mx-auto mt-6 max-w-2xl text-base text-gray-300 sm:text-lg leading-relaxed">
            {t(
              "سوق السيارات الممولة الأول في مصر. تواصل مع البائع، اتفق على الأوفر، وأكمل باقي الأقساط بموافقة جهة التمويل الرسمية.",
              "The premier financed car marketplace. Connect with sellers, settle equity, and continue remaining installments under authorized lender approval."
            )}
          </p>

          {/* Template Accent CTA Button (Rounded Red/Orange #FF3E1B) */}
          <div className="mt-8 flex justify-center">
            <Link
              href="/cars"
              className="inline-flex items-center justify-center rounded-xl bg-brand-orange px-8 py-3.5 text-sm font-bold text-white shadow-lg shadow-brand-orange/30 transition-all duration-200 hover:bg-[#E5300E] hover:scale-105 active:scale-95"
            >
              <span>{t("تصفح أحدث السيارات", "Explore our fleet")}</span>
            </Link>
          </div>
        </div>
      </section>

      {/* =========================================================================
          2. EXPLORE OUR FLEET (Template: Fleet Section with Cards & Carousel Arrows)
         ========================================================================= */}
      <section className="py-20 lg:py-28 bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {/* Section Header with Carousel Controls */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-12 border-b border-brand-border">
            <div>
              <h2 className="text-3xl font-extrabold text-brand-dark sm:text-4xl lg:text-5xl tracking-tight">
                {t("تصفح أسطول السيارات", "Explore our fleet")}
              </h2>
              <p className="mt-3 max-w-md text-sm text-brand-dark/70 leading-relaxed">
                {t(
                  "سيارات حديثة معتمدة، يمكنك استلامها فوراً ومتابعة أقساطها الشهرية بتكلفة أوفر منافسة.",
                  "Certified modern vehicles ready for immediate equity transfer and manageable monthly payments."
                )}
              </p>
            </div>

            {/* Carousel Arrow Controls */}
            <div className="flex items-center gap-3">
              <button
                onClick={handlePrevFleet}
                className="flex h-11 w-11 items-center justify-center rounded-full border border-brand-border bg-white text-brand-dark transition-all hover:bg-brand-light hover:border-brand-dark/30 active:scale-95 cursor-pointer"
                aria-label="Previous cars"
              >
                {dir === "rtl" ? (
                  <ChevronRight className="h-5 w-5" />
                ) : (
                  <ChevronLeft className="h-5 w-5" />
                )}
              </button>
              <button
                onClick={handleNextFleet}
                className="flex h-11 w-11 items-center justify-center rounded-full border border-brand-border bg-white text-brand-dark transition-all hover:bg-brand-light hover:border-brand-dark/30 active:scale-95 cursor-pointer"
                aria-label="Next cars"
              >
                {dir === "rtl" ? (
                  <ChevronLeft className="h-5 w-5" />
                ) : (
                  <ChevronRight className="h-5 w-5" />
                )}
              </button>
            </div>
          </div>

          {/* Car Fleet Cards Grid */}
          <div className="mt-12">
            {featuredCarsLoading ? (
              <div className="flex min-h-[240px] items-center justify-center">
                <p className="text-brand-dark/60">{t("جاري تحميل القوائم...", "Loading listings...")}</p>
              </div>
            ) : featuredCarsError ? (
              <div className="flex min-h-[240px] items-center justify-center">
                <p className="text-red-500">
                  {t("حدث خطأ: ", "Error: ")}{featuredCarsError}
                </p>
              </div>
            ) : featuredCars.length > 0 ? (
              <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
                {(featuredCars.length > 3
                  ? Array.from({ length: 3 }, (_, index) => featuredCars[(fleetIndex + index) % featuredCars.length])
                  : featuredCars
                ).map((car) => (
                  <CarCard key={car.id} car={car} />
                ))}
              </div>
            ) : (
              <div className="py-16 text-center">
                <p className="text-brand-dark/60">
                  {t("لا توجد قوائم مميزة في الوقت الحالي", "No featured listings available right now")}
                </p>
              </div>
            )}
          </div>

          {/* Template Feature Promotional Cards (Two wide dark rounded cards) */}
          <div className="mt-16 grid grid-cols-1 gap-6 md:grid-cols-2">
            {/* Promo Card 1: For Sellers */}
            <div className="group relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#4A4A52] to-[#2D2D32] p-8 text-white transition-all duration-300 hover:shadow-xl sm:p-10">
              <div className="inline-flex rounded-full bg-white/20 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-white backdrop-blur-sm">
                {t("لأصحاب السيارات", "For Sellers")}
              </div>
              <h3 className="mt-6 text-2xl font-bold sm:text-3xl leading-snug">
                {t("استرجع الأوفر المدفوع دون خسارة مالية", "Recover your paid equity with zero hassle")}
              </h3>
              <p className="mt-3 text-sm text-gray-300 max-w-sm leading-relaxed">
                {t(
                  "لا تدع الأقساط تشكل عبئاً. اعرض سيارتك وعوّض ما دفعته من أقساط ومقدم قانونياً.",
                  "Stop stressing over monthly installments. Transfer your active loan and recoup your paid funds."
                )}
              </p>
              <div className="mt-8">
                <Link
                  href="/sell"
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-xs font-bold text-brand-dark transition-all hover:bg-gray-100"
                >
                  <span>{t("اعرض سيارتك الآن", "List Your Car")}</span>
                  <ArrowIcon className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            {/* Promo Card 2: For Buyers */}
            <div className="group relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#4A4A52] to-[#2D2D32] p-8 text-white transition-all duration-300 hover:shadow-xl sm:p-10">
              <div className="inline-flex rounded-full bg-white/20 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-white backdrop-blur-sm">
                {t("للمشترين", "For Buyers")}
              </div>
              <h3 className="mt-6 text-2xl font-bold sm:text-3xl leading-snug">
                {t("سيارات حديثة بأقساط سابقة ميسرة", "Long-term installments at legacy rates")}
              </h3>
              <p className="mt-3 text-sm text-gray-300 max-w-sm leading-relaxed">
                {t(
                  "استفد من عقود تمويلية قديمة بفوائد أقل وبدون الحاجة لدفع ثمن السيارة كاش بالكامل.",
                  "Take advantage of existing lower-rate financing contracts without needing massive upfront capital."
                )}
              </p>
              <div className="mt-8">
                <Link
                  href="/cars"
                  className="inline-flex items-center gap-2 rounded-xl bg-brand-orange px-5 py-2.5 text-xs font-bold text-white transition-all hover:bg-[#E5300E]"
                >
                  <span>{t("تصفح العروض المميزة", "Browse Verified Deals")}</span>
                  <ArrowIcon className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          3. MORE THAN JUST A RENTAL (Template: Value proposition & 3 columns stats)
         ========================================================================= */}
      <section className="py-20 lg:py-28 bg-[#FBFBFC] border-y border-brand-border">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row items-start gap-12 lg:gap-16">
            {/* Visual Accent Container (Trust & Verification Card) */}
            <div className="w-full lg:w-1/3">
              <div className="relative aspect-square w-full max-w-sm mx-auto overflow-hidden rounded-3xl bg-[#1D2433] text-white p-7 flex flex-col justify-between shadow-xl border border-white/10">
                {/* Subtle automotive background + gradient overlay */}
                <img
                  src="https://images.unsplash.com/photo-1549399542-7e3f8b79c341?auto=format&fit=crop&w=900&q=80"
                  alt={t("نقل تمويل آمن", "Verified Financing Transfer")}
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-25"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#0F172A]/90 via-[#1E293B]/80 to-brand-blue/40" />

                {/* Top Badge */}
                <div className="relative z-10 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 backdrop-blur-md px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white border border-white/15">
                    {t("معتمد وموثق", "Verified Platform")}
                  </span>
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-blue/90 text-white shadow-md">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                </div>

                {/* Center Visual Graphic */}
                <div className="relative z-10 my-auto py-4">
                  <div className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 p-4 space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-white/80 font-medium">
                        {t("عقود بنكية رسمية", "Official Bank Contracts")}
                      </span>
                      <span className="rounded-full bg-emerald-400/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                        {t("مؤمن", "Secured")}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
                      <div className="h-full w-full rounded-full bg-gradient-to-r from-brand-blue to-brand-orange" />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-white/70">
                      <span>{t("مراجعة الأقساط والأوفر", "Equity & Terms Audit")}</span>
                      <span className="font-bold text-white">✓</span>
                    </div>
                  </div>
                </div>

                {/* Bottom 100% Stat Block */}
                <div className="relative z-10 space-y-1.5 pt-2 border-t border-white/15">
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-extrabold tracking-tight text-white">100%</span>
                    <span className="text-xs font-bold text-brand-orange">
                      {t("إجراءات رسمية", "Official Process")}
                    </span>
                  </div>
                  <p className="text-xs text-white/80 font-medium leading-relaxed">
                    {t(
                      "جميع المعاملات تتم بتوقيع رسمي في مقرات جهات التمويل والبنوك المعتمدة.",
                      "All transfers executed officially at accredited bank and lender branches."
                    )}
                  </p>
                </div>
              </div>
            </div>

            {/* Right Side Content with 3 Key Columns */}
            <div className="w-full lg:w-2/3">
              <h2 className="text-3xl font-extrabold text-brand-dark sm:text-4xl lg:text-5xl tracking-tight leading-tight">
                {t(
                  "أكثر من مجرد سوق — تجربة تمويلية موثوقة وآمنة",
                  "More than just a marketplace - A better experience"
                )}
              </h2>

              <div className="mt-12 grid grid-cols-1 gap-8 sm:grid-cols-3">
                {/* Point 1 */}
                <div>
                  <span className="text-xs font-extrabold text-brand-orange uppercase tracking-wider">
                    01
                  </span>
                  <h3 className="mt-3 text-lg font-bold text-brand-dark">
                    {t("حماية قانونية رسمية", "Authorized Transfer")}
                  </h3>
                  <p className="mt-2 text-xs text-brand-dark/70 leading-relaxed">
                    {t(
                      "لا عقود عرفية ولا مخاطر مديونية. نقل كامل للالتزام التمويلي بموافقة البنك الصريحة.",
                      "Official legal reassignment of debt with formal credit entity verification."
                    )}
                  </p>
                </div>

                {/* Point 2 */}
                <div>
                  <span className="text-xs font-extrabold text-brand-orange uppercase tracking-wider">
                    02
                  </span>
                  <h3 className="mt-3 text-lg font-bold text-brand-dark">
                    {t("وضوح مالي للأوفر", "Clear Equity Terms")}
                  </h3>
                  <p className="mt-2 text-xs text-brand-dark/70 leading-relaxed">
                    {t(
                      "حساب دقيق للمبلغ المطلوب للبائع وقيمة الأقساط المتبقية وعدد الشهور بدون أي تكاليف خفية.",
                      "Accurate breakdown of seller compensation, monthly dues, and remaining periods."
                    )}
                  </p>
                </div>

                {/* Point 3 */}
                <div>
                  <span className="text-xs font-extrabold text-brand-orange uppercase tracking-wider">
                    03
                  </span>
                  <h3 className="mt-3 text-lg font-bold text-brand-dark">
                    {t("فحص ومطابقة حقيقية", "Verified Inspections")}
                  </h3>
                  <p className="mt-2 text-xs text-brand-dark/70 leading-relaxed">
                    {t(
                      "بيانات دقيقة للسيارة، سجل الصيانة، وحالة الرخصة لتضمن استلام سيارة جاهزة تماماً للطريق.",
                      "Accurate vehicle specifications, service logs, and licensing status guaranteed."
                    )}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          4. HIT THE ROAD IN 3 SIMPLE STEPS (Template: 3 Step Cards with Red Icons)
         ========================================================================= */}
      <section id="how-it-works" className="py-20 lg:py-28 bg-white scroll-mt-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-3xl font-extrabold text-brand-dark sm:text-4xl lg:text-5xl tracking-tight leading-relaxed">
              {t("انطلق بسيارتك في 3 خطوات بسيطة", "Hit the road in 3 simple steps")}
            </h2>
            <p className="mt-4 text-sm text-brand-dark/70 leading-relaxed">
              {t(
                "طريقك الأسهل لنقل السيارة الممولة دون تعقيدات وبأعلى درجات الأمان.",
                "The simplest pathway to trade financed vehicles with complete security."
              )}
            </p>
          </div>

          <div className="mt-16 grid grid-cols-1 gap-8 md:grid-cols-3">
            {/* Step 1 */}
            <div className="relative rounded-3xl border border-brand-border bg-white p-8 shadow-xs transition-all duration-300 hover:shadow-lg">
              {/* Circular Red/Orange Badge with Icon */}
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-orange text-white shadow-md shadow-brand-orange/20">
                <Search className="h-6 w-6" />
              </div>
              <h3 className="mt-6 text-xl font-bold text-brand-dark">
                {t("1. تصفح واختر سيارتك", "1. Search for your car")}
              </h3>
              <p className="mt-3 text-xs text-brand-dark/70 leading-relaxed">
                {t(
                  "استعرض الموديلات المتاحة، قارن قيمة الأوفر المطلوب والقسط الشهري وعدد الأقساط المتبقية.",
                  "Browse available models, compare the required seller compensation and monthly payment schedule."
                )}
              </p>
            </div>

            {/* Step 2 */}
            <div className="relative rounded-3xl border border-brand-border bg-white p-8 shadow-xs transition-all duration-300 hover:shadow-lg">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-orange text-white shadow-md shadow-brand-orange/20">
                <HandCoins className="h-6 w-6" />
              </div>
              <h3 className="mt-6 text-xl font-bold text-brand-dark">
                {t("2. اتفق على الأوفر والمعاينة", "2. Settle equity & inspect")}
              </h3>
              <p className="mt-3 text-xs text-brand-dark/70 leading-relaxed">
                {t(
                  "تواصل مع البائع مباشرة، قم بمعاينة السيارة وفحصها فنياً، واتفقا على قيمة التعويض النهائي.",
                  "Connect with the seller, conduct mechanical inspection, and finalize the agreed equity sum."
                )}
              </p>
            </div>

            {/* Step 3 */}
            <div className="relative rounded-3xl border border-brand-border bg-white p-8 shadow-xs transition-all duration-300 hover:shadow-lg">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-orange text-white shadow-md shadow-brand-orange/20">
                <Building2 className="h-6 w-6" />
              </div>
              <h3 className="mt-6 text-xl font-bold text-brand-dark">
                {t("3. موافقة البنك والتنازل", "3. Lender approval & transfer")}
              </h3>
              <p className="mt-3 text-xs text-brand-dark/70 leading-relaxed">
                {t(
                  "تقديم الأوراق لجهة التمويل لاعتماد المشتري، سداد الأوفر للبائع، واستلام السيارة رسمياً.",
                  "Submit paperwork to the finance company, pay the seller equity, and take over the vehicle."
                )}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          5. THE ROAD, REDEFINED (Template: Large Image Banner with Offset White Card)
         ========================================================================= */}
      <section className="py-12 bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-[32px] bg-[#E8E8EE] min-h-[460px] flex items-end justify-end p-6 sm:p-12">
            {/* Background Image Representation */}
            <img
              src="https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&w=1600&q=80"
              alt="Luxury Car on Road"
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />

            {/* Offset Floating White Card (Bottom Right/Left) */}
            <div className="relative z-10 w-full max-w-md rounded-3xl bg-white p-8 shadow-2xl">
              <h3 className="text-2xl font-extrabold text-brand-dark sm:text-3xl leading-snug">
                {t("إعادة تعريف ملكية السيارات الممولة", "The road, redefined")}
              </h3>
              <p className="mt-3 text-xs text-brand-dark/70 leading-relaxed">
                {t(
                  "لا تبدأ تمويلاً جديداً بفوائد مرتفعة ومصاريف إدارية باهظة. استفد من عقود سارية ونظم دفع سهلة عبر قسط أوفر.",
                  "Avoid starting new loans with high interest rates. Take over existing favorable terms seamlessly with Qest Awfar."
                )}
              </p>
              <div className="mt-6">
                <Link
                  href="/sell"
                  className="inline-flex items-center justify-center rounded-xl bg-brand-orange px-6 py-3 text-xs font-bold text-white transition-all hover:bg-[#E5300E]"
                >
                  <span>{t("اعرض سيارتك الآن", "List Your Car")}</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          6. TESTIMONIAL SECTION (Template: Giant Quote Mark + Prominent Review)
         ========================================================================= */}
      <section className="py-20 lg:py-28 bg-white border-b border-brand-border">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          {/* Giant Quote Icon */}
          <div className="text-6xl sm:text-7xl font-serif text-[#D8D7DF] select-none leading-none">
            “
          </div>

          {/* Testimonial Quote */}
          <blockquote className="mt-4 text-2xl sm:text-3xl lg:text-4xl font-bold text-brand-dark leading-snug tracking-tight">
            {testimonials[testimonialIndex].quote[lang]}
          </blockquote>

          {/* Reviewer Details & Carousel Arrows */}
          <div className="mt-10 flex items-center justify-between pt-6 border-t border-brand-border">
            <div className="flex items-center gap-4">
              <img
                src={testimonials[testimonialIndex].avatar}
                alt={testimonials[testimonialIndex].name[lang]}
                className="h-12 w-12 rounded-full object-cover border border-brand-border shadow-xs"
              />
              <div>
                <h4 className="text-sm font-bold text-brand-dark">
                  {testimonials[testimonialIndex].name[lang]}
                </h4>
                <p className="text-xs text-brand-dark/60">
                  {testimonials[testimonialIndex].role[lang]}
                </p>
                <div className="mt-1 flex items-center gap-0.5 text-amber-500">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="h-3 w-3 fill-amber-500" />
                  ))}
                </div>
              </div>
            </div>

            {/* Testimonial Controls */}
            <div className="flex items-center gap-2">
              <button
                onClick={() =>
                  setTestimonialIndex(
                    (prev) => (prev - 1 + testimonials.length) % testimonials.length
                  )
                }
                className="flex h-10 w-10 items-center justify-center rounded-full border border-brand-border text-brand-dark hover:bg-brand-light transition cursor-pointer"
                aria-label="Previous review"
              >
                {dir === "rtl" ? (
                  <ChevronRight className="h-4 w-4" />
                ) : (
                  <ChevronLeft className="h-4 w-4" />
                )}
              </button>
              <button
                onClick={() =>
                  setTestimonialIndex((prev) => (prev + 1) % testimonials.length)
                }
                className="flex h-10 w-10 items-center justify-center rounded-full border border-brand-border text-brand-dark hover:bg-brand-light transition cursor-pointer"
                aria-label="Next review"
              >
                {dir === "rtl" ? (
                  <ChevronLeft className="h-4 w-4" />
                ) : (
                  <ChevronRight className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          7. FAQ ACCORDION (Template: Light Grey Card with Expandable Questions)
         ========================================================================= */}
      <section className="py-20 lg:py-28 bg-[#F5F5F8]">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-xl mx-auto">
            <h2 className="text-3xl font-extrabold text-brand-dark sm:text-4xl tracking-tight">
              {t("لديك استفسارات؟ إليك كافة الإجابات", "Have questions? we've got answers")}
            </h2>
            <p className="mt-3 text-xs sm:text-sm text-brand-dark/70">
              {t(
                "كل ما تحتاج لمعرفته حول نقل الأقساط، حساب الأوفر، والموافقات البنكية.",
                "Everything you need to know about equity transfers and financing approval."
              )}
            </p>
          </div>

          <div className="mt-12 space-y-3">
            {faqs.map((faq, index) => {
              const isOpen = openFaq === index;
              return (
                <div
                  key={index}
                  className="overflow-hidden rounded-2xl bg-white border border-brand-border transition-all duration-200"
                >
                  <button
                    onClick={() => setOpenFaq(isOpen ? null : index)}
                    className="flex w-full items-center justify-between p-6 text-left font-bold text-sm sm:text-base text-brand-dark hover:text-brand-blue transition-colors gap-4"
                  >
                    <span>{faq.q[lang]}</span>
                    <span className="flex-shrink-0 flex h-7 w-7 items-center justify-center rounded-full bg-brand-light text-brand-dark">
                      {isOpen ? (
                        <Minus className="h-3.5 w-3.5" />
                      ) : (
                        <Plus className="h-3.5 w-3.5" />
                      )}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="px-6 pb-6 pt-1 text-xs sm:text-sm text-brand-dark/70 leading-relaxed border-t border-brand-border/40">
                      {faq.a[lang]}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 1. LANDING/HERO SECTION WITH BACKGROUND IMAGE */}
      <section className="relative py-16 overflow-hidden">
        <div className="absolute inset-0">
          <img
            src="https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&w=1600&q=80"
            alt="Financed car marketplace background"
            className="w-full h-full object-cover opacity-90"
          />
        </div>
        {/* Overlay to maintain readability */}
        <div className="absolute inset-0 bg-gradient-to-b from-brand-dark/60 via-brand-blue/40 to-brand-dark/80"></div>
        
        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid items-center grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7">
            <h2 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight mb-4 leading-tight">
              {t("ابدأ رحلتك اليوم مع قسط أوفر!", "Take over your car today!")}
            </h2>
            <p className="text-base sm:text-lg text-white/85 leading-relaxed mb-6 max-w-2xl">
              {t(
                "انضم لأول منصة ذكية في مصر متخصصة في السيارات الممولة. استرد أموالك أو اختر سيارتك القادمة بأقساط مريحة.",
                "Join Egypt's dedicated financed car marketplace. Recover your equity or drive your dream car with comfortable installments."
              )}
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/cars"
                className="inline-flex items-center gap-2 rounded-xl bg-brand-orange px-6 py-3 text-xs sm:text-sm font-bold text-white shadow-lg hover:bg-[#E5300E] transition"
              >
                <span>{t("تصفح السيارات المتاحة", "Browse Cars")}</span>
                <ArrowIcon className="h-4 w-4" />
              </Link>
              <Link
                href="/sell"
                className="inline-flex items-center gap-2 rounded-xl bg-white/15 backdrop-blur-sm border border-white/25 px-6 py-3 text-xs sm:text-sm font-bold text-white hover:bg-white/25 transition"
              >
                <span>{t("اعرض سيارتك", "List Your Car")}</span>
              </Link>
            </div>
          </div>

          {/* Brand showcase cleanly aligned without overlapping */}
          <div className="lg:col-span-5 flex flex-col items-start lg:items-end justify-center gap-3">
            <div className="rounded-2xl bg-black/35 backdrop-blur-md border border-white/15 px-6 py-5 flex flex-col items-start lg:items-end gap-2">
              <Logo variant="light" size="lg" />
              <p className="text-white/75 text-xs font-medium">
                {t("منصة السيارات الممولة في مصر", "Egypt's Financed Car Marketplace")}
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
