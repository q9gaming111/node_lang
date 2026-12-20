---
order: 11
chapter: 04-auth-security
level: intermediate
title: Refresh Token Rotation & Logout an toàn
summary: Triển khai kiến trúc hai token (Access Token ngắn hạn + Refresh Token trong HttpOnly Cookie), xoay vòng mỗi lần cấp mới, thu hồi khi Logout và phát hiện tái sử dụng token bị đánh cắp.
duration: 10 phút
tags: [Refresh Token, Token Rotation, HttpOnly Cookie, Reuse Detection, Logout]
objectives:
  - Hiểu vì sao không thể "thu hồi" JWT stateless truyền thống và tại sao cần kết hợp Access Token (15 phút) + Refresh Token (7 ngày lưu DB).
  - Nắm cơ chế lưu Refresh Token trong HttpOnly Cookie (chống XSS đọc trộm qua document.cookie).
  - Triển khai được Refresh Token Rotation và Reuse Detection (thu hồi cả chuỗi phiên khi phát hiện token cũ bị gửi lại).
examples:
  - title: Access Token + Refresh Token Rotation (HttpOnly Cookie) & Reuse Detection
    file: examples/04-auth-security/02-refresh-token-rotation.ts
    lang: ts
    runCommand: npx tsx examples/04-auth-security/02-refresh-token-rotation.ts
    testHint: 'POST /auth/login (nhận Set-Cookie refresh_token) -> POST /auth/refresh (đổi sang token mới) -> gửi lại cookie cũ để kích hoạt Reuse Detection 401.'
    explanation: Mỗi lần gọi /auth/refresh, token cũ bị đánh dấu revoked và cấp cặp mới cùng familyId; nếu kẻ tấn công dùng lại token cũ, toàn bộ family bị thu hồi ngay lập tức.
officialDocs:
  - label: OWASP — JSON Web Token Cheat Sheet
    url: https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_for_Java_Cheat_Sheet.html
  - label: MDN — Using HTTP Cookies (HttpOnly & SameSite)
    url: https://developer.mozilla.org/en-US/docs/Web/HTTP/Cookies
exercises:
  - Thêm cờ `Secure` vào header `Set-Cookie` khi `process.env.NODE_ENV === 'production'` (chỉ truyền cookie qua HTTPS).
  - Thiết kế thêm bảng `RefreshToken` trong `prisma/schema.prisma` (lưu `tokenHash` bằng SHA-256 thay vì lưu nguyên chuỗi thô) để áp dụng vào PostgreSQL thật.
---

## Luồng Refresh Token Rotation hoạt động như thế nào?

```text
1. Login   --> Trả Access Token (15m, JSON) + Set-Cookie: refresh_token=R1 (HttpOnly)
2. Refresh --> Gửi R1 --> Đánh dấu R1 = revoked, cấp Access mới + R2 (cùng familyId)
3. Attack  --> Kẻ trộm gửi lại R1 đã revoked --> Phát hiện Reuse -> THU HỒI CẢ FAMILY!
4. Logout  --> Thu hồi toàn bộ familyId + xoá Cookie (Max-Age=0)
```

### Tại sao lưu Refresh Token vào `HttpOnly` Cookie thay vì `localStorage`?

- Mã JavaScript độc hại (tấn công XSS từ một thư viện frontend bị nhiễm) **có thể đọc toàn bộ `localStorage`**, đánh cắp Refresh Token sống 7–30 ngày.
- Cookie có cờ **`HttpOnly; SameSite=Lax`** không thể đọc từ `document.cookie`, giảm thiểu tối đa rủi ro lộ phiên dài hạn.
