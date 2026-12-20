---
order: 12
chapter: 04-auth-security
level: intermediate
title: RBAC, Chống IDOR, Helmet/Rate-Limit & OpenAPI/Swagger
summary: Phân biệt rạch ròi 401 vs 403, bảo vệ tài nguyên người dùng khỏi lỗ hổng IDOR, gia cố biên HTTP bằng Helmet/CORS/Rate-Limit và tự động xuất tài liệu Swagger UI.
duration: 12 phút
tags: [RBAC, IDOR, 401 vs 403, Helmet, CORS, Rate Limit, Swagger, OpenAPI]
objectives:
  - Phân biệt rõ Authentication (401 Unauthorized) với Authorization (403 Forbidden).
  - Viết được middleware RBAC (requireRole) kết hợp kiểm tra quyền sở hữu tài nguyên (Ownership check) chống IDOR.
  - Cấu hình bộ ba bảo vệ biên HTTP (Helmet, CORS whitelist, express-rate-limit trả 429) và phục vụ tài liệu Swagger UI tại /api-docs.
examples:
  - title: Phân quyền RBAC (ADMIN/USER) & Chống lỗ hổng IDOR
    file: examples/04-auth-security/03-rbac-idor-protection.ts
    lang: ts
    runCommand: npx tsx examples/04-auth-security/03-rbac-idor-protection.ts
    testHint: 'Dùng Alice JWT gọi GET /admin/stats hoặc PATCH /notes/2 (của Bob) -> đều bị chặn 403 Forbidden.'
    explanation: 'Minh họa kiểm tra kép: tầng role (requireRole("ADMIN")) và tầng ownership (note.ownerId !== user.id && user.role !== "ADMIN").'
  - title: Security Headers (Helmet), CORS, Rate Limiter (429) & Swagger UI
    file: examples/04-auth-security/04-security-headers-swagger.ts
    lang: ts
    runCommand: npx tsx examples/04-auth-security/04-security-headers-swagger.ts
    testHint: 'Mở http://localhost:3000/api-docs để xem Swagger UI, hoặc gọi /public/status 6 lần liên tiếp để thấy 429 Too Many Requests.'
    explanation: Gia cố HTTP headers tự động với helmet(), giới hạn origin CORS rõ ràng, chặn spam với express-rate-limit và xuất chuẩn OpenAPI 3.0.3.
officialDocs:
  - label: OWASP — Broken Object Level Authorization (IDOR)
    url: https://owasp.org/API-Security/editions/2023/en/0xa1-broken-object-level-authorization/
  - label: Swagger / OpenAPI 3.0 Specification
    url: https://swagger.io/specification/
exercises:
  - Mở rộng `openApiSpec` trong Ví dụ 2 để mô tả thêm endpoint `POST /tasks` kèm `requestBody` và bảo mật `bearerAuth`.
  - Áp dụng mức Rate Limit chặt hơn (ví dụ 5 lần / 15 phút) riêng cho route `/auth/login` để chống brute-force mật khẩu.
---

## Lỗ hổng số 1 trên API thực tế: IDOR (BOLA)

**IDOR (Insecure Direct Object Reference)** xảy ra khi API đã kiểm tra user đăng nhập (có JWT hợp lệ), nhưng **quên kiểm tra user đó có sở hữu bản ghi đang thao tác hay không**.

Ví dụ: Alice (`id = 101`) gửi `PATCH /notes/2` (ghi chú của Bob, `ownerId = 202`). Nếu backend chỉ chạy `UPDATE notes WHERE id = 2` mà không kiểm tra `ownerId === req.user.id`, Alice đã chiếm quyền sửa dữ liệu của Bob!

### Bảng nhớ nhanh mã lỗi bảo mật

- **`401 Unauthorized`:** Chưa gửi token, token sai chữ ký hoặc đã hết hạn.
- **`403 Forbidden`:** Đã xác thực danh tính, nhưng không có vai trò (`ADMIN`) hoặc không phải chủ sở hữu tài nguyên.
- **`429 Too Many Requests`:** Vượt ngưỡng gọi API cho phép trong cửa sổ thời gian (Rate Limit).
