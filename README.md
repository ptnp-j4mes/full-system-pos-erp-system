# Showhuay ERP POS

ระบบ POS + ERP สำหรับร้านโชว์ห่วย/มินิมาร์ทไทย — Phase 1 (POS MVP) production-ready + แอป Android

## ฟีเจอร์

- Product master + หลาย barcode ต่อสินค้า (ขายปลีก/ขายแพ็ก ตัดสต็อกหน่วยฐานถูกต้อง)
- POS checkout: สแกน barcode, เงินสด (ปุ่ม 20/50/100/500/1000 + เงินทอน), PromptPay/โอน manual reference
- ใบเสร็จอย่างย่อ + VAT 7% (ราคารวม VAT) + เลขเอกสาร `POS-YYYYMMDD-####`
- ตัดสต็อกใน transaction + `InventoryMovement` audit ทุกรายการ
- เปิดกะ/ปิดกะ พร้อมสรุปส่วนต่างเงินสด
- Dashboard: ยอดขาย กำไรขั้นต้น จำนวนบิล ช่องทางชำระ สินค้าใกล้หมด
- **Auth**: PIN login → JWT (หมดอายุ 12 ชม.), ทุก endpoint ต้องมี token, rate limit login
- **RBAC**: Role + permission ราย action (`pos`, `products.manage`, `reports`, `branches.manage`, `users.manage`) เช็คสดจาก DB ทุก request — แก้สิทธิ์/ปิด user มีผลทันที; จัดการได้ที่ `/settings/users`
- **PostgreSQL** + Docker, **Android app** (Capacitor)

## Dev

```bash
docker compose up -d db          # PostgreSQL on :5436

cd api
bun install
bunx prisma db push && bun run db:seed   # users: PIN 1234 (owner), 1111 (cashier)
bun run dev                      # API :3002

cd web
bun install && bun run dev       # :3000
```

เปิด http://localhost:3000 → login PIN `1111` → เปิดกะ → สแกน เช่น `8850999320007` (ขวด) / `8850999320014` (แพ็ก 12)

ทดสอบ: `cd api && bun test`

## Production (Docker)

```bash
cp .env.example .env             # ตั้ง DB_PASSWORD, JWT_SECRET (openssl rand -hex 32), PUBLIC_API_URL
docker compose --profile prod up -d --build
```

- api container รัน `prisma db push` ตอน boot แล้ว start บน :3002
- web บน :3000 (ตั้ง `PUBLIC_API_URL` เป็น IP เครื่อง server ที่ tablet/มือถือเข้าถึงได้)
- Backup: `docker compose exec db pg_dump -U showhuay showhuay > backup_$(date +%F).sql` (ตั้ง cron รายวัน)
- แนะนำใส่ Nginx + TLS ถ้าเปิดออกนอกร้าน

## Android (Capacitor)

```bash
cd web
CAP_BUILD=1 bun run build        # static export → out/
bunx cap sync android
cd android
JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home \
  ./gradlew assembleDebug bundleRelease
```

- Debug APK (ติดตั้งตรง): `android/app/build/outputs/apk/debug/app-debug.apk`
- **Play Store AAB (เซ็นแล้ว)**: `android/app/build/outputs/bundle/release/app-release.aab`
- Keystore: `web/android/showhuay-release.keystore` + รหัสใน `web/android/keystore.properties` — **ห้าม commit, ห้ามหาย** (หายแล้วอัปเดตแอปบน Play Store ไม่ได้)
- ครั้งแรกที่เปิดแอป: ไปหน้า ⚙️ ตั้งค่า → ใส่ API Server URL เช่น `http://192.168.1.10:3002`
- ก่อนส่ง Play Store: เปลี่ยนไอคอน/splash (`bunx @capacitor/assets generate`), ทำ privacy policy URL, กรอก Data Safety form

## โครงสร้าง

- `api/` — Bun + Elysia + Prisma + PostgreSQL (JWT auth)
- `web/` — Next.js + Tailwind: `/login`, `/pos/sell`, `/pos/receipt?id=`, `/products`, `/dashboard`, `/settings`
- `web/android/` — Capacitor Android project

## Phase ถัดไป (ตาม roadmap ใน XML)

Purchase/Supplier/GR → Customer credit/Loyalty/Promotion → Accounting/Tax invoice → Multi-branch → Offline PWA sync
