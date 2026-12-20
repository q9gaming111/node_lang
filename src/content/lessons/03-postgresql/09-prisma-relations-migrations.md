---
order: 9
chapter: 03-postgresql
level: intermediate
title: Prisma ORM, Quan hệ 1-N / N-N & Migration
summary: Thiết kế ERD thực chiến bằng Prisma Schema (Category 1-N Task và Task N-N Tag), quản lý Migration chuẩn và viết Express API tách Dependency Injection dễ test.
duration: 10 phút
tags: [Prisma ORM, ERD, 1-N, N-N, Migration, Dependency Injection]
objectives:
  - Thiết kế được quan hệ 1-N (Category -> Task) và N-N (Task <-> Tag) kèm Composite Index trong prisma/schema.prisma.
  - Hiểu cách dùng connectOrCreate, include và lọc lồng nhau (some) trong Prisma Client mà không bị lỗi N+1 query.
  - Nắm kỹ thuật truyền Prisma delegate qua Dependency Injection để viết integration test siêu nhanh không cần bật Docker.
examples:
  - title: Prisma Schema ERD 1-N & N-N kèm Composite Index
    file: prisma/schema.prisma
    lang: prisma
    runCommand: npm run db:generate
    explanation: Khai báo enum TaskStatus, 4 model User/Category/Task/Tag với quan hệ 1-N, N-N và chỉ mục ghép @@index([status, createdAt]) tối ưu truy vấn lọc + sắp xếp.
  - title: Express 5 API thao tác quan hệ 1-N / N-N với Prisma Client
    file: examples/03-postgresql/04-prisma-relations-crud.ts
    lang: ts
    runCommand: npx tsx examples/03-postgresql/04-prisma-relations-crud.ts
    testHint: 'Invoke-RestMethod -Method Post -Uri http://localhost:3000/tasks -ContentType "application/json" -Body ''{"title":"Học Prisma","categoryName":"Backend","tagNames":["sql","orm"]}'''
    explanation: Dùng connectOrCreate để tự tạo Category/Tag nếu chưa tồn tại và lọc danh sách task theo status, category, tag kết hợp phân trang skip/take.
officialDocs:
  - label: Prisma Docs — Relations (1-N & M-N)
    url: https://www.prisma.io/docs/orm/prisma-schema/data-model/relations
  - label: Prisma Docs — Prisma Migrate
    url: https://www.prisma.io/docs/orm/prisma-migrate/understanding-prisma-migrate/overview
exercises:
  - Bật PostgreSQL bằng `docker compose up -d`, chạy `npx prisma migrate dev --name init` và xem file SQL migration Prisma tự sinh ra trong `prisma/migrations/`.
  - Bổ sung endpoint `PATCH /tasks/:id` cho phép đổi trạng thái `TODO -> DOING -> DONE` và gắn thêm tag mới.
---

## Khi nào dùng Raw SQL (`pg`) vs ORM (`Prisma`)?

Trong dự án thực tế, hai công cụ này **bổ trợ** chứ không triệt tiêu nhau:
- **Prisma ORM:** Tuyệt vời cho 85% nghiệp vụ CRUD, quản lý schema + migration có kiểm soát phiên bản, và sinh TypeScript types khớp 100% với database.
- **Raw SQL (`pg` / `prisma.$queryRaw`):** Dành cho báo cáo phức tạp (`GROUP BY`, Window Functions, CTE), tối ưu hiệu năng sâu hoặc kiểm soát khóa dòng `SELECT ... FOR UPDATE`.

### Lưu ý tránh bẫy N+1 Query

Đừng bao giờ lặp `for (const task of tasks)` rồi gọi `prisma.tag.findMany(...)` bên trong vòng lặp! Hãy dùng `include: { category: true, tags: true }` (hoặc `select`) để Prisma gom truy vấn gọn gàng chỉ trong 1–2 câu SQL.
