# الدمج مع التطبيق

أنشئ معالج Fetch مرة واحدة لكل عملية Node.js. تحقّق من الجلسة والصلاحيات على الخادم عند كل طلب. يستطيع المستخدم المقبول فحص كل ملفات الاتصال الممررة إلى المعالج.

## إعداد المعالج

ضع المثال في `server/redis-eye.ts` واضبط `REDIS_URL` على الخادم. استبدل `origin` بأصل الصفحة الذي يراه المتصفح مع البروتوكول والمنفذ دون مسار أو شرطة مائلة في النهاية.

```ts
import { createRedisEye } from "@alirezashon/redis-eye";

export function createPanel(
  verify: (req: Request) => Promise<string | null>
) {
  return createRedisEye({
    origin: "https://admin.example.org",
    basePath: "/redis",
    backPath: "/",
    language: "ar",
    rtlFont: "tanha",
    profiles: [
      { id: "store", url: process.env.REDIS_URL, prefix: "store:" }
    ],
    async authorize(req) {
      const subject = await verify(req);
      return subject ? { subject, write: false } : null;
    }
  });
}
```

أعد معرّف المشغّل المصرّح له أو `null`. يمكن أيضًا إرجاع `Response` مخصص لتسجيل الدخول. الخيار `backPath` رابط محلي للعودة. لفحص `store:cart:42` ابحث عن `cart:42` فقط.

## توجيه الطلبات

مرّر طلبات GET وPOST للمسار `/redis` وكل فروعه مع الحفاظ على المسار والترويسات والجسم قبل تحليله. في Next.js استخدم المسار التالي ودالة التحقق من الجلسة الخاصة بتطبيقك.

```ts
// app/redis/[[...path]]/route.ts
import { createPanel } from "@/server/redis-eye";
import { verifyOperator } from "@/server/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const handle = createPanel(verifyOperator);
export { handle as GET, handle as POST };
```

أضف الحزمة إلى `serverExternalPackages` في Next.js. انقل مجلد الحزمة بالكامل مع `ui` و`dist` عند النشر المستقل. يتطلب الاتصال بخادم Redis بيئة Node.js.

## اتصالات متعددة

مرّر المصفوفة إلى `profiles` أو خزّنها في ملف خاص خارج مجلد الويب. وجّه `REDIS_EYE_CONFIG` إلى الملف لاستبدال إعدادات العنوان والبادئة والكتابة للاتصال الفردي. اسمح لمالك الملف فقط بقراءته.

```json
[
  {
    "id": "store",
    "host": "127.0.0.1",
    "port": 6379,
    "database": 1,
    "prefix": "store:",
    "shortcuts": [
      {
        "label": { "en": "Carts", "fa": "سبدها", "ar": "السلال" },
        "pattern": "cart:*"
      }
    ]
  },
  { "id": "jobs", "socketPath": "/run/redis/redis.sock", "database": 2 }
]
```

اختر `url` أو `host` مع `port` أو `socketPath`. تتقدم قيمة `database` الصريحة على رقم القاعدة في العنوان. للتشفير استخدم `rediss://` أو `tls: true`. احتفظ ببيانات الاعتماد وشهادات `ca` و`cert` و`key` على الخادم. يتصل كل ملف بمثيل مباشر ولا يدعم اكتشاف العناقيد أو التحويل التلقائي عبر Sentinel.
