# بناء تطبيق Home Inspector Mobile (HIM v3.5.0) نيتف للآيفون (iOS / Xcode)

يتطابق هذا المشروع بنسبة **100%** مع مستودع `engayeidh-art/home-inspector-mobile` (الإصدار `3.5.0` — 148 ملاحظة قياسية، الكاميرا المباشرة، التحديد على الصور، قوائم التحقق، تقارير PDF، Excel `.xlsx`، أرشيف ZIP، وتسليم الكمبيوتر `/api/handoff`) مع جسر نيتف مدمج لنظام iOS (`public/ios-bridge.js`).

---

## الطريقة 1: التشغيل الفوري على الآيفون الآن (بدون Mac)
1. افتح رابط التطبيق من متصفح **Safari** على الآيفون.
2. اضغط زر القائمة (الأيقونة العلوية) ثم اضغط **تثبيت التطبيق على الشاشة الرئيسية** (أو زر المشاركة `Share` ← `Add to Home Screen`).
3. سيعمل التطبيق بأيقونته المستقلة بكامل الشاشة وبدون إنترنت (Offline).

---

## الطريقة 2: بناء تطبيق iOS نيتف حقيقي عبر SwiftUI + Xcode (بدون أي مكتبات خارجية)
1. افتح **Xcode** على جهاز Mac ← **File → New → Project → iOS → App** (Interface: **SwiftUI**).
2. استبدل ملف التطبيق الرئيسي بملف `ios-native/HomeInspectorApp.swift`.
3. اسحب مجلد `public` بالكامل داخل Xcode واختر **Create folder references** (المجلد الأزرق — مهم جداً للحفاظ على مسارات الملفات).
4. أضف مفاتيح الأذونات الموجودة في `ios-native/Info.plist.xml` إلى ملف `Info.plist` الخاص بالمشروع (الكاميرا، الألبوم، المايكروفون، الإملاء الصوتي).
5. اختر جهاز الآيفون الخاص بك واضغط **Run (⌘R)** — أو **Product → Archive** للرفع إلى **TestFlight / App Store**.

### مزايا الجسر النيتف المدمج (`HomeInspectorApp.swift` + `public/ios-bridge.js`)
- تشغيل 100% محلي داخل حزمة التطبيق عبر بروتوكول `him://app/` بدون الحاجة لإنترنت أو سيرفر خارجي.
- تفعيل تلقائي لصلاحيات كاميرا الآيفون المباشرة داخل `WKWebView`.
- استجابة اهتزاز **Taptic Engine** الأصلية عند التصوير والحفظ وتبديل الغرف.
- مشاركة تقارير PDF وملفات Excel وZIP عبر نافذة مشاركة الآيفون الأصلية (`UIActivityViewController`) وطباعة `AirPrint`.

---

## الطريقة 3: البناء عبر Capacitor iOS بسطر واحد على Mac
```bash
chmod +x ios-native/build-capacitor-ios.sh
./ios-native/build-capacitor-ios.sh
```
