# Node.js Backend Roadmap (Astro 5 + Vite + Tailwind CSS v4)

Website học **Node.js trọng tâm Backend** đi từ **Cơ bản → Trung cấp (Job-Ready) → Nâng cao**, chia nhỏ thành **6 Chương / 18 Bài học độc lập**, mỗi bài kèm **1–2 ví dụ TypeScript thực chiến** chạy trực tiếp bằng `npx tsx`.

## Yêu cầu môi trường

- **Node.js** `>= 22.16.0`
- **Docker** *(tuỳ chọn — chỉ cần nếu muốn chạy PostgreSQL thật ở Chương 3)*

## Bắt đầu nhanh

```powershell
# 1. Cài đặt dependencies và sinh Prisma Client
npm install
npm run db:generate

# 2. Mở website học tập local (http://localhost:4321/)
npm run dev
```

## Chạy các ví dụ Backend

Mọi bài học đều nhúng mã nguồn sống trực tiếp từ thư mục `examples/` (Single Source of Truth):

```powershell
# Ví dụ Chương 1 — Event Loop
npx tsx examples/01-foundations/01-event-loop-order.ts

# Ví dụ Chương 2 — Express 5 CRUD phân lớp
npx tsx examples/02-express-rest/01-layered-tasks-crud.ts

# Ví dụ Chương 6 — Cache-Aside & Chống Cache Stampede (không cần Redis)
npx tsx examples/06-scaling/01-cache-aside-stampede.ts
```

### Chạy PostgreSQL thật cho Chương 3 (tuỳ chọn)

```powershell
Copy-Item .env.example .env
docker compose up -d
npx prisma migrate dev --name init
```

## Kiểm thử & Build Static Site

```powershell
# Kiểm tra kiểu Astro & Backend TypeScript
npm run check
npm run typecheck

# Chạy toàn bộ bộ test Vitest + Supertest & kiểm tra toàn vẹn 18 bài học
npm test

# Build bản tĩnh tại dist/ (deploy 0đ lên Cloudflare Pages / GitHub Pages)
npm run build
npm run preview
```

## Deploy miễn phí

### Cloudflare Pages (Khuyến nghị)

Repo đã cấu hình sẵn `.node-version` (`22`), `public/_headers` (bảo mật + cache immutable cho `/_astro/*`) và `wrangler.jsonc`.

1. Vào **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git** và chọn repo `node_lang`.
2. Điền thông số build:
   - **Framework preset:** `Astro`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
   - *(Node.js 22 được tự động nhận diện qua `.node-version`, không cần thêm `BASE_PATH`)*
3. Bấm **Save and Deploy**.

Hoặc deploy trực tiếp từ terminal bằng Wrangler:

```powershell
npm run build
npx wrangler pages deploy dist --project-name=node-lang
```

### GitHub Pages

Repo đã có sẵn `.github/workflows/deploy.yml` (tự động test + build với `BASE_PATH=/<repo>/`). Chỉ cần vào **Settings → Pages → Source: GitHub Actions**.
