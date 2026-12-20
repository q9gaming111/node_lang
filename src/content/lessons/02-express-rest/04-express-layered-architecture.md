---
order: 4
chapter: 02-express-rest
level: basic
title: Express 5, Routing & Kiến trúc phân lớp
summary: Tổ chức REST API theo 3 lớp Routes → Controllers → Services để tách biệt hoàn toàn nghiệp vụ khỏi tầng HTTP và tận dụng async error handling của Express 5.
duration: 10 phút
tags: [Express 5, REST API, Layered Architecture, TypeScript, CRUD]
objectives:
  - Hiểu cách tách rõ trách nhiệm giữa Router/Controller (HTTP) và Service (Business Logic).
  - "Biết điểm nâng cấp quan trọng của Express 5: tự động bắt Promise rejection trong async route handler."
  - Xây dựng đầy đủ REST API CRUD (GET, POST, PATCH, DELETE) trả đúng mã trạng thái HTTP.
examples:
  - title: REST API CRUD Tasks phân lớp Service -> Router/Controller trên Express 5
    file: examples/02-express-rest/01-layered-tasks-crud.ts
    lang: ts
    runCommand: npx tsx examples/02-express-rest/01-layered-tasks-crud.ts
    testHint: 'Invoke-RestMethod -Method Post -Uri http://localhost:3000/tasks -ContentType "application/json" -Body ''{"title":"Viết unit test"}'''
    explanation: Minh họa tách TaskService độc lập khỏi req/res, gắn vào express.Router(), và dùng chung middleware bắt 404 + xử lý lỗi tập trung.
officialDocs:
  - label: Express 5 — Routing & Migration Guide
    url: https://expressjs.com/en/guide/routing.html
  - label: Express 5 — Migrating to Express 5
    url: https://expressjs.com/en/guide/migrating-5.html
exercises:
  - Thêm endpoint `PUT /tasks/:id` để đổi tiêu đề của một task và viết validate không cho phép tiêu đề trùng lặp (`409 Conflict`).
  - Thử thêm lọc query `?done=true` vào `GET /tasks` ngay trong `TaskService.list(filter)`.
---

## Tại sao không nên viết mọi thứ vào trong `app.post(...)`?

Khi dự án lớn dần từ 5 lên 50 endpoint, nhét toàn bộ logic validate, truy vấn DB và xử lý nghiệp vụ vào callback của Express sẽ khiến code cực kỳ khó đọc, khó tái sử dụng và khó viết unit test.

```text
HTTP Request
   │
   ▼
[ Router / Controller ]  --> Đọc params, query, body; gọi Service; trả status + JSON
   │
   ▼
[ Service Layer ]        --> Quy tắc nghiệp vụ thuần (không biết req/res là gì!)
   │
   ▼
[ Repository / DB ]      --> Truy vấn PostgreSQL / Prisma
```

### Điểm sáng của Express 5

Ở Express 4, nếu một `async` handler bị `throw new Error()`, server có thể bị treo request nếu bạn quên bọc `try/catch` gọi `next(err)`. Từ **Express 5**, mọi `Promise` bị reject trong route hoặc middleware đều tự động chuyển thẳng tới Error Middleware ở cuối chuỗi!
