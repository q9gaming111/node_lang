---
order: 13
chapter: 05-production
level: advanced
title: Integration Test API với Vitest & Supertest
summary: Thiết kế Express app tách biệt hoàn toàn khỏi server.listen() để chạy bộ Integration Test tốc độ cao bằng Vitest + Supertest bao phủ đủ 200/201/400/401/404.
duration: 10 phút
tags: [Vitest, Supertest, Integration Testing, App Factory, Quality]
objectives:
  - Hiểu vì sao Integration Test tầng HTTP mang lại độ tin cậy cao nhất cho Backend REST API.
  - Biết cách tách createApp() khỏi server.listen() để test chạy song song không bao giờ đụng cổng (EADDRINUSE).
  - Viết được kịch bản test kiểm chứng đầy đủ happy path (201, 200) lẫn edge cases bảo mật & validation (401, 400, 404).
examples:
  - title: Mẫu Express App Factory sạch, dễ kiểm thử
    file: examples/05-production/01-testable-app-factory.ts
    lang: ts
    runCommand: npx tsx examples/05-production/01-testable-app-factory.ts
    explanation: Hàm createTestableOrdersApp() nhận cấu hình qua tham số và trả về Express app độc lập; chỉ mở port khi chạy trực tiếp bằng isMain().
  - title: Kịch bản Integration Test tự động bằng Supertest
    file: examples/05-production/02-supertest-suite-demo.ts
    lang: ts
    runCommand: npx tsx examples/05-production/02-supertest-suite-demo.ts
    explanation: Gọi trực tiếp Supertest(app) qua 5 trường hợp then chốt (401 thiếu token, 400 sai Zod, 201 tạo mới, 200 đọc lại và 404 không tìm thấy).
officialDocs:
  - label: Vitest — Getting Started
    url: https://vitest.dev/guide/
  - label: Supertest — HTTP Assertions for Node.js
    url: https://github.com/ladjs/supertest
exercises:
  - Thêm test case kiểm tra gửi JSON lỗi cú pháp (`{broken`) tới `POST /orders` để chắc chắn Global Error Middleware trả `400` chứ không trả `500`.
  - Chạy `npm test` tại gốc repo để xem toàn bộ bộ kiểm thử Vitest kiểm tra tất cả ví dụ của 6 chương.
---

## Tại sao Integration Test quan trọng hơn Unit Test đơn lẻ ở Backend?

Mock quá nhiều hàm nội bộ dễ khiến unit test "xanh 100%" nhưng lên môi trường thật vẫn lỗi vì sai thứ tự Middleware, quên `express.json()`, hay sai tên trường Zod schema.

Với **Supertest + Vitest**, mỗi test chạy thật toàn bộ đường ống:
`HTTP Request -> Middleware -> Zod Validation -> Controller -> Service -> Error Handler -> HTTP Response` chỉ trong vài mili-giây!
