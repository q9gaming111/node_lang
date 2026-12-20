---
order: 5
chapter: 02-express-rest
level: basic
title: Middleware Pipeline & Request Tracing
summary: Hiểu cơ chế đường ống Middleware (next()) trong Express và viết custom middleware thực chiến gắn X-Request-Id, đo thời gian xử lý và bảo vệ route bằng API Key.
duration: 8 phút
tags: [Middleware, X-Request-Id, Latency, Observability, Express 5]
objectives:
  - Nắm vững thứ tự thực thi của chuỗi Middleware (application-level, route-level, error-level).
  - Biết cách gắn mã định danh X-Request-Id để truy vết log xuyên suốt một request.
  - Đo độ trễ (latency ms) chính xác bằng process.hrtime.bigint() gắn với sự kiện res.on('finish').
examples:
  - title: Custom Middleware Tracing (X-Request-Id + Latency) & API Key Guard
    file: examples/02-express-rest/02-request-id-latency-middleware.ts
    lang: ts
    runCommand: npx tsx examples/02-express-rest/02-request-id-latency-middleware.ts
    testHint: 'Invoke-RestMethod http://localhost:3000/internal/metrics -Headers @{"X-Api-Key"="internal-secret"}'
    explanation: Kết hợp middleware tracing áp dụng toàn cục với middleware requireApiKey chỉ gắn riêng cho nhóm route nội bộ /internal/*.
officialDocs:
  - label: Express — Writing & Using Middleware
    url: https://expressjs.com/en/guide/writing-middleware.html
  - label: Node.js API — process.hrtime.bigint()
    url: https://nodejs.org/api/process.html#processhrtimebigint
exercises:
  - "Thử gửi kèm header `X-Request-Id: trace-demo-123` từ client và kiểm tra server có giữ nguyên mã trace đó khi trả về hay không."
  - Viết thêm một middleware `timeoutGuard(ms)` trả về `503 Service Unavailable` nếu route xử lý quá lâu.
---

## Middleware Pipeline hoạt động ra sao?

Mỗi Middleware là một hàm `(req, res, next)` có 3 quyền:
1. **Chỉnh sửa hoặc bổ sung ngữ cảnh** (ví dụ gắn `res.locals.requestId`, parse JSON body) rồi gọi `next()`.
2. **Kết thúc sớm response** (ví dụ trả cache hoặc chặn request không hợp lệ).
3. **Chuyển thẳng sang Error Middleware** bằng `next(err)`.

### Vì sao dùng `process.hrtime.bigint()` thay vì `Date.now()`?

`Date.now()` lấy giờ đồng hồ hệ thống nên có thể bị nhảy lùi hoặc nhảy tới khi máy đồng bộ NTP. `process.hrtime.bigint()` là **monotonic clock** có độ chính xác đến nano-giây — lựa chọn chuẩn để đo latency API trong production.
