# HIM — تطبيق iOS (xtool)

غلاف أصلي للـ PWA الموجود في `../public`. الملفات تنحزم داخل التطبيق ويشتغل بدون إنترنت.

- خادم محلي على `127.0.0.1:8765` يخدم الملفات (عشان الكاميرا المباشرة و IndexedDB تشتغل مثل الموقع بالضبط).
- طلبات `/api/*` (إرسال للمكتب) تتحول إلى `home-inspector-v3.eng-ayeidh.workers.dev`.
- التصدير (ZIP / XLSX / PDF) يفتح قائمة المشاركة في iOS.

## أول مرة (WSL Ubuntu)

1. نزّل `Xcode.xip` من https://developer.apple.com/download/all/ (يحتاج Apple ID).
2. `xtool setup` ← يسجّل دخول Apple ID ويثبّت الـ SDK من ملف الـ xip.
3. وصّل الآيفون بالكيبل، وفي Windows شغّل `usbipd` لتمرير الجهاز إلى WSL (أو استخدم شبكة الـ Wi-Fi بعد أول اقتران).

## البناء والتثبيت

```bash
cd ios
./sync-web.sh     # ينسخ آخر نسخة من ../public
xtool dev         # يبني ويوقّع ويثبّت على الجوال
```

بحساب Apple مجاني التوقيع صالح 7 أيام، بعدها أعد `xtool dev`.
