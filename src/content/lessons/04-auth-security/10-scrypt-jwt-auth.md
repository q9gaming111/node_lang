---
order: 10
chapter: 04-auth-security
level: intermediate
title: Hash mật khẩu an toàn (scrypt) & JWT Access Token
summary: Xây dựng luồng Register/Login đúng chuẩn bảo mật với node:crypto scrypt + random salt + timingSafeEqual và xác thực Bearer JWT bằng jsonwebtoken.
duration: 10 phút
tags: [scrypt, Password Hashing, JWT, jsonwebtoken, Bearer Token, 401]
objectives:
  - Hiểu vì sao tuyệt đối không lưu mật khẩu dạng plain-text hoặc băm bằng SHA-256/MD5 thông thường.
  - Nắm cách băm mật khẩu chậm chống brute-force bằng node:crypto scrypt kèm salt 16 byte ngẫu nhiên và so sánh bằng timingSafeEqual.
  - Hiểu cấu trúc JWT (Header.Payload.Signature), cách ký bằng jsonwebtoken với expiresIn ngắn hạn và middleware requireAuth.
examples:
  - title: Đăng ký, Đăng nhập (scrypt) & Xác thực Bearer JWT
    file: examples/04-auth-security/01-scrypt-jwt-login.ts
    lang: ts
    runCommand: npx tsx examples/04-auth-security/01-scrypt-jwt-login.ts
    testHint: 'POST /auth/register -> POST /auth/login (lấy accessToken) -> GET /auth/me kèm header Authorization: Bearer <token>'
    explanation: 'Kết hợp hashPassword/verifyPassword dùng node:crypto thuần với jwt.sign/jwt.verify (chỉ định rõ algorithms: ["HS256"] để chặn lỗi algorithm confusion).'
officialDocs:
  - label: Node.js API — crypto.scrypt & timingSafeEqual
    url: https://nodejs.org/api/crypto.html#cryptoscryptpassword-salt-keylen-options-callback
  - label: OWASP — Password Storage Cheat Sheet
    url: https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
exercises:
  - Giải mã chuỗi `accessToken` trả về từ `/auth/login` (tách theo dấu `.` và `Buffer.from(part, 'base64url').toString()`) để thấy Payload JWT KHÔNG được mã hóa bí mật — vì thế tuyệt đối không nhét mật khẩu hay số thẻ vào JWT!
  - "Thử gửi sai chữ ký JWT hoặc để `expiresIn: '1s'` rồi đợi 2 giây gọi `/auth/me` để quan sát server trả `401`."
---

## 3 sai lầm bảo mật Auth phổ biến nhất của người mới

1. **Dùng `SHA-256` để hash mật khẩu:** SHA-256 quá nhanh (GPU thử được hàng tỷ mật khẩu/giây). Luôn dùng hàm băm chậm tốn RAM như **`scrypt`** (tích hợp sẵn trong Node.js), **`argon2id`** hoặc **`bcrypt`**.
2. **So sánh chuỗi hash bằng `===`:** Dùng `crypto.timingSafeEqual()` để ngăn tấn công đo thời gian (timing attack).
3. **Không giới hạn `algorithms` khi gọi `jwt.verify()`:** Luôn truyền `{ algorithms: ['HS256'] }` (hoặc `['RS256']`) để chặn lỗ hổng hạ cấp thuật toán chữ ký.
