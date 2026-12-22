# اتصال به پنل مدیریت

یک هندلر برای هر فرایند Node.js بسازید. در هر درخواست، نشست و مجوز کاربر را در سرور بررسی کنید. هر کاربر تأییدشده به همهٔ نمایه‌های این هندلر دسترسی دارد.

## ساخت هندلر

این کد را در `server/redis-eye.ts` قرار دهید. متغیر `REDIS_URL` را در سرور تنظیم کنید. مقدار `origin` باید مبدأ واقعی مرورگر با پروتکل و پورت باشد و مسیر یا اسلش پایانی نداشته باشد.

```ts
import { createRedisEye } from "@alirezashon/redis-eye";

export function createPanel(
  verify: (req: Request) => Promise<string | null>
) {
  return createRedisEye({
    origin: "https://admin.example.org",
    basePath: "/redis",
    backPath: "/",
    language: "fa",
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

تابع تأیید باید شناسهٔ اپراتور مجاز یا `null` برگرداند. برای پاسخ سفارشی ورود می‌توانید یک `Response` برگردانید. گزینهٔ `backPath` مسیر بازگشت به پنل است. برای دیدن `store:cart:42` فقط `cart:42` را جست‌وجو کنید.

## اتصال مسیر

درخواست‌های GET و POST مسیر `/redis` و همهٔ زیرمسیرهایش را با بدنه، هدرها و مسیر اصلی به هندلر بدهید. این کار را پیش از خواندن بدنه انجام دهید. در Next.js می‌توانید از مسیر زیر و تابع بررسی نشست خودتان استفاده کنید.

```ts
// app/redis/[[...path]]/route.ts
import { createPanel } from "@/server/redis-eye";
import { verifyOperator } from "@/server/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const handle = createPanel(verifyOperator);
export { handle as GET, handle as POST };
```

برای ذخیرهٔ فایل‌ها کنار کد، نام پکیج را در `serverExternalPackages` قرار دهید. در استقرار مستقل، کل پوشهٔ ماژول شامل `ui` و `dist` را منتقل کنید. برای اتصال به ردیس به محیط اجرای Node.js نیاز دارید.

## چند اتصال

آرایهٔ زیر را به `profiles` بدهید یا در یک فایل خصوصی خارج از پوشهٔ عمومی ذخیره کنید. در خط فرمان، `REDIS_EYE_CONFIG` را به مسیر فایل تنظیم کنید. این آرایه جای تنظیمات تک‌اتصالی آدرس، پیشوند و نوشتن را می‌گیرد.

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

برای هر اتصال از `url`، ترکیب `host` و `port` یا `socketPath` استفاده کنید. مقدار صریح `database` اولویت دارد. برای اتصال رمزگذاری‌شده از `rediss://` یا `tls: true` استفاده کنید. اطلاعات ورود و گواهی‌های `ca`، `cert` و `key` را در سرور نگه دارید. هر نمایه مستقیماً به یک سرور وصل می‌شود. کشف خودکار کلاستر و جابه‌جایی خودکار با Sentinel پشتیبانی نمی‌شود.
