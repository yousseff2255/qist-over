# قسط أوفر — Qest Awfar
## سوق السيارات الممولة | Financed Car Marketplace

منصة تربط ملاك السيارات الممولة بالراغبين في إكمال الأقساط وتعويض البائع، تحت إشراف وموافقة جهات التمويل المعتمدة.

---

## 🛠 المتطلبات التقنية (Tech Stack)

- **Frontend**: Next.js (App Router), React 19, TypeScript
- **Styling**: Tailwind CSS v4, Alexandria Font (عربي / English)
- **Containerization**: Docker & Docker Compose
- **Deployment**: Vercel (Production)

---

## 🐳 التشغيل عبر Docker (Local Development Environment)

تم إعداد بيئة Docker متوافقة تماماً مع Windows (WSL2) وتدعم التحديث الفوري للكود (Hot-Reloading) دون تعارض في حزم `node_modules`.

### 1. تشغيل التطبيق لأول مرة (Build & Start)
```bash
docker compose up --build
```
سيعمل التطبيق على الرابط: [http://localhost:3000](http://localhost:3000)

### 2. التشغيل العادي (بعد أول بناء)
```bash
docker compose up
```
أو في الخلفية (Detached):
```bash
docker compose up -d
```

### 3. إيقاف الحاويات (Stop)
```bash
docker compose down
```

### 4. إعادة بناء الحاوية بعد تعديل الحزم (Rebuild after package.json changes)
```bash
docker compose up --build
```

### 5. متابعة سجلات الحاوية (Logs)
```bash
docker compose logs -f frontend
```

### 6. تثبيت حزمة جديدة عبر الحاوية (Install npm packages)
```bash
docker compose run --rm frontend npm install <package-name>
```

---

## 💻 التشغيل المحلي المباشر (Without Docker)

إذا أردت تشغيل المشروع محلياً عبر Node.js مباشرة:

```bash
cd frontend
npm install
npm run dev
```
افتح المتصفح على [http://localhost:3000](http://localhost:3000).

---

## 🚀 النشر على Vercel (Production Deployment)

المشروع متوافق تماماً مع منصة Vercel بدون الحاجة إلى Docker في بيئة الإنتاج:
- **Root Directory**: `frontend`
- **Framework Preset**: `Next.js`
- **Build Command**: `npm run build`
- **Output Directory**: `.next`

---

## 🧭 خارطة الطريق (Development Roadmap)

- [x] **Milestone 0**: تحليل الهوية البصرية، هندسة المشروع، وتصميم نظام الرموز (Design System).
- [x] **Milestone 1**: إطلاق أساس المشروع، خط الإسكندرية، شريط التنقل (Navbar)، التذييل (Footer)، ودعم Docker.
- [ ] **Milestone 2**: الصفحة الرئيسية التفاعلية الكاملة (Homepage).
- [ ] **Milestone 3**: سوق السيارات وقوائم البحث والفلاتر (Marketplace).
- [ ] **Milestone 4**: صفحة تفاصيل السيارة والحاسبة التمويلية (Car Details).
- [ ] **Milestone 5**: نموذج إضافة سيارة متعدد الخطوات (Sell a Car Form).
- [ ] **Milestone 6**: لوحة تحكم المستخدم (User Dashboard).
- [ ] **Milestone 7**: لوحة إدارة المنصة (Admin Portal).
- [ ] **Milestone 8**: التحسينات النهائية والنشر على Vercel.

