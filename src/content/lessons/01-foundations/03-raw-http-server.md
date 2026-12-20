---
order: 3
chapter: 01-foundations
level: basic
title: HTTP Server thuần với node:http
summary: "Tự dựng JSON API không dùng framework để hiểu rõ điều Express/Fastify đang làm ngầm bên dưới: routing, headers, status code và đọc body stream."
duration: 10 phút
tags: [node:http, HTTP Status, Headers, JSON Stream, 413]
objectives:
  - Hiểu vòng đời một HTTP Request (IncomingMessage là Readable Stream) và HTTP Response (ServerResponse là Writable Stream).
  - Tự đọc và parse JSON body an toàn kèm giới hạn dung lượng (trả 413 Payload Too Large).
  - Thiết lập đúng Content-Type, Content-Length và mã trạng thái 200/201/400/404/413/500.
examples:
  - title: JSON API server thuần bằng node:http có giới hạn kích thước body
    file: examples/01-foundations/04-raw-http-json-server.ts
    lang: ts
    runCommand: npx tsx examples/01-foundations/04-raw-http-json-server.ts
    testHint: 'Invoke-RestMethod http://localhost:3000/users  |  Invoke-RestMethod -Method Post -Uri http://localhost:3000/users -ContentType "application/json" -Body ''{"name":"Minh"}'''
    explanation: Tự xử lý routing cho GET /health, GET /users, POST /users, đọc body bằng for await (const chunk of req) và chặn payload vượt quá 16KB.
officialDocs:
  - label: Node.js API — HTTP module
    url: https://nodejs.org/api/http.html
  - label: MDN — HTTP Response Status Codes
    url: https://developer.mozilla.org/en-US/docs/Web/HTTP/Status
exercises:
  - Bổ sung route `DELETE /users/:id` bằng cách tách ID từ `url.pathname` và trả về `204 No Content` (hoặc `404` nếu không thấy).
  - Thử gửi một chuỗi JSON lỗi cú pháp hoặc body lớn hơn 16KB để kiểm chứng server trả `400` và `413` thay vì crash.
---

## Express đang che giấu điều gì bên dưới?

Trong Node.js, đối tượng `req` (`IncomingMessage`) bản chất là một **Readable Stream**. Khi client gửi `POST /users` kèm JSON body, dữ liệu không có sẵn ngay trong `req.body` mà đến theo từng gói TCP nhỏ.

### 3 chi tiết Backend hay bị bỏ qua ở tầng HTTP

1. **Luôn đặt giới hạn kích thước Body:** Nếu không kiểm tra `total > MAX_BODY_BYTES`, kẻ tấn công chỉ cần gửi 1 request 500MB là đủ làm tràn RAM server.
2. **Đặt đúng Status Code:** `200 OK` (đọc/cập nhật), `201 Created` (tạo mới), `400 Bad Request` (dữ liệu sai), `404 Not Found` (sai route/ID), `413 Payload Too Large` (body quá lớn).
3. **Tách `createServer()` khỏi `.listen()`:** Giúp hàm tạo server dễ dàng import vào file test để chạy trên cổng ngẫu nhiên.
