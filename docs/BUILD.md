# بناء التطبيقات — ويندوز وأندرويد وويب

## ١) النسخة الويب / PWA

```bash
bash build.sh          # src/  →  erp.html
bash tools/mk-dist.sh  # erp.html  →  dist/
```

`dist/` فيه `index.html` + `manifest.webmanifest` + `sw.js` — ارفعه على أي استضافة ثابتة
(GitHub Pages / Netlify / Blogger داخل iframe) وهيشتغل بدون إنترنت بعد أول فتح.

على الموبايل: افتح الرابط ← «إضافة إلى الشاشة الرئيسية» → بيشتغل كتطبيق.

## ٢) أندرويد (APK)

المطلوب: JDK 17 + Android SDK (build-tools 35 + platform 35).

```bash
cd android
bash build.sh madar-erp-1.2.0.apk
```

السكربت بيعمل:
1. ينسخ `../erp.html` → `assets/index.html`
2. يبني الـ resources بـ `aapt2`
3. يترجم الجافا بـ `javac`
4. يعمل dex بـ `d8` ويحزم
5. يوقّع بـ `debug.keystore` (`apksigner verify` للتأكيد)

**قبل التوزيع الحقيقي:** اعمل keystore خاص بيك بدل الـ debug، واحفظه في مكان آمن —
لو ضاع مش هتقدر تعمل تحديث لنفس التطبيق على أجهزة العملاء.

```bash
keytool -genkeypair -keystore madar-release.keystore -alias madar \
  -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Madar, O=Madar, C=EG"
```

وبعدها في `build.sh` بدّل سطر التوقيع:
```bash
apksigner sign --ks madar-release.keystore --out "$OUT_NAME" build/aligned.apk
```

## ٣) ويندوز (EXE / مثبّت)

```bash
cd electron
npm install
cp ../erp.html index.html
npx electron-builder --win nsis
```

الناتج في `electron/dist/` — مثبّت NSIS جاهز للتوزيع.

**ملاحظة:** التطبيق بيحفظ البيانات في ملف على الجهاز (عن طريق `preload.js`)، مش في المتصفح —
فبيانات الويندوز منفصلة عن بيانات المتصفح وحتى لو حد مسح الكاش ما بتتمسحش.

## ٤) سيرفر الترخيص (اختياري)

فيه نسختين في `server/`:

- `server/node/server.js` — `node server.js` (المتغيرات: `PORT`, `ADMIN_KEY`)
- `server/php/index.php` — ارفعه على أي استضافة PHP

لوحة التحكم: افتح `/` من المتصفح، وادخل بمفتاح الإدارة.

**غيّر `ADMIN_KEY` قبل النشر** (افتراضياً موجود في الكود — ده خطر لو السيرفر مكشوف).

## ٥) التحديث الذاتي

1. عدّل في `src/` وابني `erp.html` جديد
2. من لوحة الترخيص: ارفع `erp.html` + رقم النسخة الجديد
3. البرنامج عند العميل بيفحص كل ٢٤ ساعة، بيظهر بانر «فيه تحديث»، والزرار بيستبدل **الواجهة بس**
4. البيانات (فواتير/أصناف/عملاء) في تخزين منفصل — **ما بتتمسحش أبداً** وقت التحديث

## ٦) اختبار سريع قبل أي نشر

```bash
bash build.sh                 # لازم يطلع JS_OK
node --check <(cat src/*.js)  # فحص سريع للصياغة (اختياري)
```

وبعدها افتح `dist/index.html` في المتصفح وتأكد من: تسجيل الدخول · فاتورة جديدة · مرتجع · طباعة · المزامنة.
