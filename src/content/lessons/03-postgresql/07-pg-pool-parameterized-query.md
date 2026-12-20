---
order: 7
chapter: 03-postgresql
level: intermediate
title: Kết nối PostgreSQL (pg), Connection Pool & Parameterized Query
summary: Làm chủ pg.Pool, viết truy vấn tham số hóa ($1, $2) chống triệt để SQL Injection và xây dựng API lọc, sắp xếp whitelist, phân trang chuẩn thực tế.
duration: 10 phút
tags: [PostgreSQL, pg, Connection Pool, SQL Injection, Pagination]
objectives:
  - Hiểu vì sao backend phải dùng Connection Pool (pg.Pool) thay vì mở/đóng kết nối mới cho từng HTTP request.
  - Biết cách xây dựng câu SQL lọc động an toàn bằng tham số hóa ($1, $2) chống SQL Injection.
  - Biết dùng whitelist cho mệnh đề ORDER BY (vì SQL không cho tham số hóa tên cột) và tính toán metadata phân trang.
examples:
  - title: API lọc, sắp xếp whitelist và phân trang với pg.Pool
    file: examples/03-postgresql/01-pg-pool-pagination.ts
    lang: ts
    runCommand: npx tsx examples/03-postgresql/01-pg-pool-pagination.ts
    testHint: 'Invoke-RestMethod "http://localhost:3000/products?category=laptop&minPrice=1000&sort=price_asc&page=1&limit=10"'
    explanation: Tách query dữ liệu và query đếm tổng chạy song song bằng Promise.all, dùng tham số $1..$n cho mọi giá trị người dùng nhập và chặn tuyệt đối SQL Injection ở ORDER BY.
officialDocs:
  - label: node-postgres (pg) — Pooling & Parameterized Queries
    url: https://node-postgres.com/features/pooling
  - label: PostgreSQL Official Docs — SELECT & LIMIT/OFFSET
    url: https://www.postgresql.org/docs/current/queries-limit.html
exercises:
  - Mở rộng `SORT_WHITELIST` để hỗ trợ sắp xếp theo `name_asc` và kiểm tra điều gì xảy ra nếu client gửi `?sort=DROP TABLE products`.
  - Nghiên cứu sự khác nhau giữa `OFFSET Pagination` và `Keyset / Cursor Pagination` khi bảng vượt mốc 1 triệu dòng.
---

## Tại sao luôn phải dùng `pg.Pool`?

Tạo một kết nối TCP + xác thực TLS tới PostgreSQL tốn khoảng 20–50ms và tiêu tốn RAM trên DB server. `pg.Pool` duy trì sẵn một nhóm kết nối tái sử dụng (ví dụ `max: 10`), tự động cấp phát cho từng query và trả lại pool sau khi xong.

## Hai quy tắc sống còn chống SQL Injection

1. **Mọi giá trị từ người dùng PHẢI đi qua mảng tham số (`$1, $2...`)**: tuyệt đối không ghép chuỗi kiểu `` `WHERE category = '${req.query.category}'` ``.
2. **Tên cột / hướng sắp xếp (`ORDER BY`) phải ánh xạ qua Whitelist cố định:** PostgreSQL không hỗ trợ truyền tên cột vào `$1`, do đó ta dùng bảng map `SORT_WHITELIST[q.sort]` đã validate bằng Zod để chỉ cho phép các biểu thức hợp lệ.
