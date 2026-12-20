---
order: 6
chapter: 02-express-rest
level: basic
title: Input Validation với Zod & Global Error Handling
summary: Chặn dữ liệu rác ngay tại cửa ngõ API bằng Zod schema kết hợp hệ thống AppError và Error Middleware tập trung để không bao giờ lộ stack trace ở production.
duration: 10 phút
tags: [Zod, Validation, Error Handling, AppError, 400, 500]
objectives:
  - Viết middleware validateBody(schema) dùng chung với Zod v4 để suy luận kiểu TypeScript tự động.
  - Chuẩn hóa định dạng JSON lỗi đồng nhất cho toàn bộ hệ thống (code, message, issues).
  - Phân biệt rõ lỗi nghiệp vụ dự kiến (Operational Errors 4xx) với lỗi hệ thống bất ngờ (500).
examples:
  - title: Generic Middleware Validate Request Body bằng Zod
    file: examples/02-express-rest/03-zod-validation-middleware.ts
    lang: ts
    runCommand: npx tsx examples/02-express-rest/03-zod-validation-middleware.ts
    testHint: 'Invoke-RestMethod -Method Post -Uri http://localhost:3000/orders -ContentType "application/json" -Body ''{"customerEmail":"dev@example.com","items":[{"sku":"KB-01","quantity":2,"unitPrice":500}]}'''
    explanation: Kiểm tra email, mảng items không rỗng, số lượng nguyên dương bằng Zod safeParse và trả về danh sách issues chi tiết từng trường bị sai.
  - title: Lớp HttpError & Global Error Handling Middleware
    file: examples/02-express-rest/04-global-error-handler.ts
    lang: ts
    runCommand: npx tsx examples/02-express-rest/04-global-error-handler.ts
    testHint: 'Invoke-RestMethod http://localhost:3000/users/0  (trả 404)  |  http://localhost:3000/users/crash (trả 500 ẩn chi tiết)'
    explanation: Tập trung toàn bộ xử lý lỗi vào một middleware 4 tham số duy nhất; lỗi dự kiến trả đúng 404/409, lỗi crash 500 che giấu chi tiết nội bộ ở production.
officialDocs:
  - label: Zod Documentation
    url: https://zod.dev/
  - label: Express — Error Handling
    url: https://expressjs.com/en/guide/error-handling.html
exercises:
  - Mở rộng `validateBody` thành `validate({ body, query, params })` để kiểm tra cùng lúc cả 3 nguồn dữ liệu HTTP.
  - Thêm mã lỗi `422 Unprocessable Entity` khi tổng giá trị đơn hàng vượt quá hạn mức tín dụng.
---

## Đừng bao giờ tin dữ liệu từ Client

TypeScript chỉ kiểm tra kiểu lúc **biên dịch (compile-time)** và biến mất hoàn toàn khi chạy thực tế. Bất kỳ ai cũng có thể gửi `quantity: -5` hoặc `email: 12345` tới API của bạn.

**Zod** đóng vai trò lớp khiên ở **runtime**: vừa kiểm tra tính hợp lệ, vừa ép kiểu an toàn (`coerce`), vừa tự động suy luận kiểu TypeScript qua `z.infer<typeof schema>`.

### Nguyên tắc thiết kế Error Middleware chuẩn Production

- Error Middleware trong Express **bắt buộc có đúng 4 tham số** `(err, req, res, next)` và luôn đặt **cuối cùng** sau mọi route.
- Mọi lỗi 4xx (`400`, `401`, `403`, `404`, `409`) nên kế thừa một lớp `HttpError` / `AppError` duy nhất để format JSON trả về luôn nhất quán.
- Với lỗi 500 không mong muốn (mất kết nối DB, lỗi lập trình), hãy ghi log chi tiết ở server nhưng **chỉ trả thông báo chung** cho client để tránh lộ kiến trúc bên trong.
