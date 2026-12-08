"use client";

import React from "react";
import { useLanguage } from "@/context/LanguageContext";
import { SellFormData } from "../types/sellForm.types";

interface CarInfoStepProps {
  data: Partial<SellFormData>;
  onChange: (partial: Partial<SellFormData>) => void;
}

const BRANDS = [
  "Toyota",
  "Hyundai",
  "Kia",
  "MG",
  "Nissan",
  "Mercedes-Benz",
  "Chery",
  "Peugeot",
  "BMW",
  "Renault",
  "Skoda",
  "Volkswagen",
];

const CITIES = [
  { ar: "القاهرة", en: "Cairo" },
  { ar: "الجيزة", en: "Giza" },
  { ar: "الإسكندرية", en: "Alexandria" },
  { ar: "طنطا", en: "Tanta" },
  { ar: "المنصورة", en: "Mansoura" },
  { ar: "السويس", en: "Suez" },
  { ar: "بورسعيد", en: "Port Said" },
  { ar: "أسيوط", en: "Asyut" },
];

export function CarInfoStep({ data, onChange }: CarInfoStepProps) {
  const { lang, t } = useLanguage();

  return (
    <div className="space-y-6">
      {/* Seller Contact Information */}
      <div className="border-b border-brand-border pb-4">
        <h3 className="text-lg font-bold text-brand-dark">
          {t("بيانات البائع ومعلومات التواصل", "Seller Contact Information")}
        </h3>
        <p className="text-xs text-brand-dark/60 mt-1">
          {t(
            "معلوماتك محفوظة بسرية تامة وتُستخدم فقط لإجراءات التحقق الإداري والتواصل بشأن الفحص.",
            "Your contact info is strictly confidential and used solely for administrative review and transfer verification."
          )}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Seller Name */}
        <div>
          <label className="block text-xs font-bold text-brand-dark mb-1.5">
            {t("الاسم بالكامل *", "Full Name *")}
          </label>
          <input
            type="text"
            required
            value={data.sellerName || ""}
            onChange={(e) => onChange({ sellerName: e.target.value })}
            placeholder={t("مثال: أحمد محمود", "e.g. Ahmed Mahmoud")}
            className="w-full rounded-xl border border-brand-border bg-white px-3.5 py-2.5 text-xs text-brand-dark shadow-2xs focus:border-brand-blue focus:outline-none"
          />
        </div>

        {/* Seller Phone */}
        <div>
          <label className="block text-xs font-bold text-brand-dark mb-1.5">
            {t("رقم الهاتف (واتساب) *", "Phone Number (WhatsApp) *")}
          </label>
          <input
            type="tel"
            required
            value={data.sellerPhone || ""}
            onChange={(e) => onChange({ sellerPhone: e.target.value })}
            placeholder={t("مثال: 01012345678", "e.g. 01012345678")}
            className="w-full rounded-xl border border-brand-border bg-white px-3.5 py-2.5 text-xs text-brand-dark shadow-2xs focus:border-brand-blue focus:outline-none"
          />
        </div>

        {/* Seller Email */}
        <div className="sm:col-span-2">
          <label className="block text-xs font-bold text-brand-dark mb-1.5">
            {t("البريد الإلكتروني (اختياري)", "Email Address (Optional)")}
          </label>
          <input
            type="email"
            value={data.sellerEmail || ""}
            onChange={(e) => onChange({ sellerEmail: e.target.value })}
            placeholder="name@example.com"
            className="w-full rounded-xl border border-brand-border bg-white px-3.5 py-2.5 text-xs text-brand-dark shadow-2xs focus:border-brand-blue focus:outline-none"
          />
        </div>
      </div>

      <div className="border-b border-brand-border pb-4 pt-2">
        <h3 className="text-lg font-bold text-brand-dark">
          {t("المعلومات الأساسية للسيارة", "Basic Vehicle Details")}
        </h3>
        <p className="text-xs text-brand-dark/60 mt-1">
          {t(
            "أدخل بيانات السيارة بدقة كما هي مسجلة في رخصة التسيير لتسهيل الفحص والموافقة.",
            "Enter accurate specifications as registered in your official vehicle license."
          )}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Brand */}
        <div>
          <label className="block text-xs font-bold text-brand-dark mb-1.5">
            {t("الماركة / الشركة المصنعة *", "Make / Brand *")}
          </label>
          <select
            value={data.brand || ""}
            onChange={(e) => onChange({ brand: e.target.value })}
            className="w-full rounded-xl border border-brand-border bg-white px-3.5 py-2.5 text-xs text-brand-dark shadow-2xs focus:border-brand-blue focus:outline-none"
          >
            <option value="">{t("اختر الماركة", "Select Brand")}</option>
            {BRANDS.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>

        {/* Model */}
        <div>
          <label className="block text-xs font-bold text-brand-dark mb-1.5">
            {t("الموديل والفئة *", "Model & Trim *")}
          </label>
          <input
            type="text"
            value={data.model || ""}
            onChange={(e) => onChange({ model: e.target.value })}
            placeholder={t("مثال: كورولا الفئة الثالثة", "e.g. Corolla Comfort")}
            className="w-full rounded-xl border border-brand-border bg-white px-3.5 py-2.5 text-xs text-brand-dark shadow-2xs focus:border-brand-blue focus:outline-none"
          />
        </div>

        {/* Year */}
        <div>
          <label className="block text-xs font-bold text-brand-dark mb-1.5">
            {t("سنة الصنع (الموديل) *", "Manufacturing Year *")}
          </label>
          <select
            value={data.year || 2023}
            onChange={(e) => onChange({ year: Number(e.target.value) })}
            className="w-full rounded-xl border border-brand-border bg-white px-3.5 py-2.5 text-xs text-brand-dark shadow-2xs focus:border-brand-blue focus:outline-none"
          >
            {[2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018, 2017, 2016].map(
              (y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              )
            )}
          </select>
        </div>

        {/* Mileage */}
        <div>
          <label className="block text-xs font-bold text-brand-dark mb-1.5">
            {t("الكيلومترات المقطوعة (كم) *", "Mileage (KM) *")}
          </label>
          <input
            type="number"
            min="0"
            step="1000"
            value={data.mileageKm ?? 30000}
            onChange={(e) => onChange({ mileageKm: Number(e.target.value) })}
            className="w-full rounded-xl border border-brand-border bg-white px-3.5 py-2.5 text-xs text-brand-dark shadow-2xs focus:border-brand-blue focus:outline-none"
          />
        </div>

        {/* Transmission */}
        <div>
          <label className="block text-xs font-bold text-brand-dark mb-1.5">
            {t("ناقل الحركة *", "Transmission *")}
          </label>
          <select
            value={data.transmission || "automatic"}
            onChange={(e) =>
              onChange({ transmission: e.target.value as "automatic" | "manual" })
            }
            className="w-full rounded-xl border border-brand-border bg-white px-3.5 py-2.5 text-xs text-brand-dark shadow-2xs focus:border-brand-blue focus:outline-none"
          >
            <option value="automatic">{t("أوتوماتيك", "Automatic")}</option>
            <option value="manual">{t("مانيوال", "Manual")}</option>
          </select>
        </div>

        {/* Fuel Type */}
        <div>
          <label className="block text-xs font-bold text-brand-dark mb-1.5">
            {t("نوع الوقود *", "Fuel Type *")}
          </label>
          <select
            value={data.fuelType || "petrol"}
            onChange={(e) =>
              onChange({
                fuelType: e.target.value as
                  | "petrol"
                  | "diesel"
                  | "hybrid"
                  | "electric",
              })
            }
            className="w-full rounded-xl border border-brand-border bg-white px-3.5 py-2.5 text-xs text-brand-dark shadow-2xs focus:border-brand-blue focus:outline-none"
          >
            <option value="petrol">{t("بنزين", "Petrol")}</option>
            <option value="hybrid">{t("هايبرد / هجين", "Hybrid")}</option>
            <option value="electric">{t("كهربائي بالكامل", "Electric")}</option>
            <option value="diesel">{t("ديزل", "Diesel")}</option>
          </select>
        </div>

        {/* Color */}
        <div>
          <label className="block text-xs font-bold text-brand-dark mb-1.5">
            {t("اللون الخارجي *", "Exterior Color *")}
          </label>
          <input
            type="text"
            value={data.color || ""}
            onChange={(e) => onChange({ color: e.target.value })}
            placeholder={t("مثال: أبيض لؤلؤي، أسود ميتاليك", "e.g. Pearl White")}
            className="w-full rounded-xl border border-brand-border bg-white px-3.5 py-2.5 text-xs text-brand-dark shadow-2xs focus:border-brand-blue focus:outline-none"
          />
        </div>

        {/* City */}
        <div>
          <label className="block text-xs font-bold text-brand-dark mb-1.5">
            {t("المحافظة / المدينة *", "City / Governorate *")}
          </label>
          <select
            value={data.city || ""}
            onChange={(e) => onChange({ city: e.target.value })}
            className="w-full rounded-xl border border-brand-border bg-white px-3.5 py-2.5 text-xs text-brand-dark shadow-2xs focus:border-brand-blue focus:outline-none"
          >
            <option value="">{t("اختر المحافظة", "Select City")}</option>
            {CITIES.map((c) => (
              <option key={c.en} value={c[lang]}>
                {c[lang]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Description */}
      <div>
        <label className="block text-xs font-bold text-brand-dark mb-1.5">
          {t("وصف إضافي وحالة الصيانة والتأمين", "Additional Description & Maintenance")}
        </label>
        <textarea
          rows={3}
          value={data.description || ""}
          onChange={(e) => onChange({ description: e.target.value })}
          placeholder={t(
            "اذكر تفاصيل الصيانات الدورية في التوكيل، حالة الدهان، مدة صلاحية الرخصة، والتأمين الشامل...",
            "Describe service history, paint condition, license validity, and comprehensive insurance details..."
          )}
          className="w-full rounded-xl border border-brand-border bg-white px-3.5 py-2.5 text-xs text-brand-dark shadow-2xs focus:border-brand-blue focus:outline-none"
        />
      </div>
    </div>
  );
}
