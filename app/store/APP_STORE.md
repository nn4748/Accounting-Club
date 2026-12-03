# رفع تطبيق نادي المحاسبة على App Store

كل شي جاهز في المشروع. اللي باقي يحتاج حسابك في Apple، فلازم تسوينه أنتِ.

---

## ١. قبل كل شي
- لازم يكون عندك **Apple Developer Program** مدفوع (99$ بالسنة) على https://developer.apple.com/programs
  الحساب المجاني ما يرفع للمتجر.
- سجّلي دخول في Xcode: **Xcode ← Settings ← Accounts ← +**.

## ٢. في Xcode
1. افتحي المشروع:
   ```
   cd app
   npx cap open ios
   ```
2. من اليسار اضغطي **App** (الأيقونة الزرقاء) ← **Signing & Capabilities** ← **Team** واختاري فريقك.
3. من فوق، بدل المحاكي اختاري **Any iOS Device (arm64)**.
4. **Product ← Archive** وانتظري يخلص.
5. بتطلع نافذة Organizer: **Distribute App ← App Store Connect ← Upload**، وكمّلي بالإعدادات الافتراضية.

## ٣. في App Store Connect (https://appstoreconnect.apple.com)
1. **Apps ← + ← New App**:
   - Platform: iOS
   - Name: `نادي المحاسبة | جامعة الإمام`
   - Primary Language: Arabic
   - Bundle ID: `com.accclubimamu.app`
   - SKU: `accclub-ios-1`
2. انسخي النصوص اللي تحت في صفحة التطبيق.
3. ارفعي الصور من مجلد `app/store/screenshots` (مقاس 6.9 إنش: 1320×2868)، وصور الآيباد من `app/store/screenshots-ipad-13` (مقاس 13 إنش: 2064×2752).
4. اختاري النسخة (Build) اللي رفعتيها من Xcode.
5. **Add for Review ← Submit**.

---

## نصوص صفحة المتجر

**الاسم (Name)** — حد أقصى ٣٠ حرف
```
نادي المحاسبة | جامعة الإمام
```

**العنوان الفرعي (Subtitle)** — حد أقصى ٣٠ حرف
```
فعاليات وزيارات ومجتمع محاسبي
```

**النص الترويجي (Promotional Text)**
```
تابع فعاليات نادي المحاسبة أول بأول، سجّل فيها بضغطة، وخلّنا نذكّرك قبل موعدها.
```

**الوصف (Description)**
```
التطبيق الرسمي لنادي المحاسبة بكلية الأعمال في جامعة الإمام محمد بن سعود الإسلامية.

نادي طلابي يهدف إلى تطوير معارف الطلبة ومهاراتهم في مجال المحاسبة، وتعزيز جاهزيتهم للحياة المهنية وسوق العمل.

مع التطبيق تقدر:
• تشوف الفعاليات المتاحة للتسجيل وتسجّل فيها مباشرة
• تتابع فعالياتنا القادمة بتاريخها ومكانها ووقتها
• تفعّل تذكير قبل الفعالية بيوم وقبلها بساعة
• تتصفح أرشيف فعاليات النادي وزياراته الميدانية لنخبة من الجهات الحكومية وشركات المحاسبة والاستشارات
• تستعلم عن ساعاتك التطوعية
• تكتشف شخصيتك المحاسبية والمجال اللي يناسبك
• تتعرف على رؤية النادي وأهدافه وهيكلته
• تتواصل مع النادي مباشرة من التطبيق

نحو أثر يبقى.. وبصمة تلهم.
```

**الكلمات المفتاحية (Keywords)** — حد أقصى ١٠٠ حرف
```
محاسبة,نادي,جامعة الإمام,فعاليات,طلاب,مراجعة,زكاة,ضريبة,SOCPA,CMA,تطوع,كلية الأعمال
```

**روابط**
- Support URL: `https://accclubimamu.com`
- Marketing URL: `https://accclubimamu.com`
- Privacy Policy URL: `https://accclubimamu.com/privacy`

**التصنيف (Category)**
- Primary: Education
- Secondary: Business

**التقييم العمري (Age Rating)**: جاوبي "None" على كل الأسئلة ← 4+

**الحقوق (Copyright)**
```
© 2026 نادي المحاسبة — جامعة الإمام محمد بن سعود الإسلامية
```

---

## الخصوصية (App Privacy)
- **Tracking (التتبع):** No
- **Data Collected:** Yes
  - Contact Info ← **Name**: التسجيل بالفعاليات + «تواصل معنا»
  - Contact Info ← **Email Address**: التسجيل بالفعاليات + «تواصل معنا»
  - Contact Info ← **Phone Number**: التسجيل بالفعاليات
  - Other Data ← **Other Data Types**: التخصص (التسجيل بالفعاليات)
  - User Content ← **Other User Content**: نص الرسالة في «تواصل معنا»
  - لكل نوع: Purpose = **App Functionality**، Linked to User = **Yes**، Used for Tracking = **No**

## ملاحظات للمراجع (App Review Information ← Notes) — للإصدار 1.1 (build 5)
```
This is the official app of the Accounting Club at Imam Mohammad Ibn Saud Islamic University (College of Business). It is built for accounting students and club members.

No login is required. To try the membership card, open the "My Card" tab and enter the demo membership number: 900001

What the app does (all native screens bundled in the app):

1. Accountant's Toolbox tab (works fully offline):
   - 7 financial calculators: VAT (add/extract 15%), Zakat, Depreciation schedule (straight-line / double-declining), Financing installment (flat / APR), Break-even point, Financial ratios analysis, Time value of money.
   - Accounting dictionary: 85 Arabic/English terms with definitions and examples, searchable and grouped by topic.
   - Flashcards to memorize the terms, with saved progress.
   - Formula sheet: 27 accounting formulas and ratios.
   - Accounting Challenge: 50 questions in 5 domains (financial accounting, cost accounting, auditing, zakat & tax, accounting information systems) with an explanation after every answer and best scores saved on the device.
   - "Accounting Personality" quiz and "Build Your Company" simulation (generates an income statement and balance sheet).

2. My Card tab: members enter their membership number to see their digital membership card with a QR code and add it to Apple Wallet (signed PassKit pass). The tab also lists the events the user registered for, and volunteer hours lookup.

3. Events tab: live events from the club's Google Sheet with native in-app registration, local "Remind me" notifications, upcoming calendar, past-events archive and field visits gallery.

4. Home: Question of the Day, open registrations, highlights and club statistics.

5. Club tab: about, vision, goals, organization chart, contact form, privacy policy (with a button to erase on-device data).

Only external links (social accounts, event map / WhatsApp group) open in an in-app Safari view. No ads, no tracking, no payments.
```
- Sign-in required: **No**
- Contact: اكتبي اسمك وجوالك وإيميلك (Apple تتواصل معك لو عندها سؤال)

## الإصدار 1.2 (build 6) — تحديث بعد قبول 1.1
**What's New (ما الجديد):**
```
- بطاقتي: تحقق برمز يوصل لإيميلك عشان تبقى بطاقتك لك وحدك
- تكبير الهيكل التنظيمي بإصبعين أو بالضغط مرتين
- رمز QR أوضح لأجهزة المسح
- تحسينات على الحاسبات المالية
```

## ✅ من build 9: بطاقتي برقم العضوية فقط (بدون رمز)
في Notes يكفي:
```
To try the membership card: open the "My Card" tab and enter the demo membership number 900001.
```

## (قديم) build 6–8: بطاقتي كانت تحتاج رمز تحقق
في Notes بدّلي سطر الرقم التجريبي بهذا:
```
To try the membership card: open the "My Card" tab, enter the demo membership number 900001, tap "عرض بطاقتي" (Show my card), then enter the demo verification code 246810. Real members receive a one-time code by email.
```

## الرد على رفض 4.2 (Reply to App Review)
```
Hello App Review team,

Thank you for your feedback. We have substantially expanded the app in build 5 to provide real utility and content for accounting students, much of which works offline:

- A new "Accountant's Toolbox" tab with 7 financial calculators (VAT, Zakat, depreciation schedules, financing, break-even, financial ratios, time value of money).
- An 85-term Arabic/English accounting dictionary, flashcards with saved progress, and a 27-formula sheet.
- An "Accounting Challenge" with 50 questions across 5 domains, with an explanation for every answer, plus a daily question on the home screen.
- A "My Card" tab where members view their digital membership card and add it to Apple Wallet. Demo membership number: 900001
- Native event registration with local reminders, plus the quiz and the company-building simulation.

We believe the app now provides lasting value beyond our website. Thank you for your time.
```

## ما الجديد في 1.1 (What's New)
```
- تبويب «أدوات المحاسب»: ٧ حاسبات مالية (الضريبة، الزكاة، الإهلاك، التمويل، نقطة التعادل، النسب المالية، القيمة الزمنية للنقود)
- قاموس محاسبي بـ ٨٥ مصطلح عربي وإنجليزي، وبطاقات مراجعة، و٢٧ معادلة
- تحدي المحاسبة: ٥٠ سؤال في ٥ مجالات مع شرح كل إجابة، وسؤال اليوم
- «بطاقتي»: بطاقة العضوية الرقمية وإضافتها لـ Apple Wallet
- التسجيل في الفعاليات من داخل التطبيق مع التذكير
- ساعاتي التطوعية، واختبار «شخصيتك المحاسبية»، ولعبة «ابنِ شركتك»
```
- App Privacy ما يحتاج تعديل: رقم العضوية والرقم الجامعي للبحث فقط، ونتائج الأدوات والاختبارات تبقى على الجهاز.
- **صور المتجر:** حدّثيها عشان تبين «أدوات المحاسب» و«بطاقتي» (المراجع يقارن الصور بالتطبيق).

## Export Compliance
مضبوطة بالمشروع (`ITSAppUsesNonExemptEncryption = NO`)، فما بيسألك عنها.
