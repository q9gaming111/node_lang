---
order: 8
chapter: 03-postgresql
level: intermediate
title: Transaction (ACID) & Tối ưu Index với EXPLAIN ANALYZE
summary: Bảo vệ toàn vẹn dữ liệu tài chính/tồn kho bằng BEGIN/COMMIT/ROLLBACK + khóa dòng FOR UPDATE, và biết đọc EXPLAIN ANALYZE để xác minh truy vấn thực sự dùng Index.
duration: 12 phút
tags: [Transaction, ACID, FOR UPDATE, Deadlock, EXPLAIN ANALYZE, Indexing]
objectives:
  - Hiểu cách mượn đúng 1 client duy nhất từ pg.Pool (pool.connect()) để chạy toàn bộ Transaction và luôn gọi client.release() trong finally.
  - Biết dùng SELECT ... FOR UPDATE theo thứ tự ID cố định để vừa chống Race Condition vừa tránh Deadlock.
  - Biết đọc kế hoạch thực thi EXPLAIN (ANALYZE, BUFFERS) phân biệt Seq Scan và Index Scan.
examples:
  - title: Chuyển tiền nguyên tử (ACID) với FOR UPDATE và chống Deadlock
    file: examples/03-postgresql/02-pg-atomic-transaction.ts
    lang: ts
    runCommand: npx tsx examples/03-postgresql/02-pg-atomic-transaction.ts
    testHint: 'Thử gửi simulateFailure: true tới POST /transfers để quan sát DB tự ROLLBACK bảo toàn số dư.'
    explanation: Minh họa đủ vòng đời BEGIN -> SELECT ... FOR UPDATE -> kiểm tra số dư -> trừ/cộng -> COMMIT (hoặc ROLLBACK khi phát sinh lỗi) và trả client về pool.
  - title: Đọc và phân tích kết quả EXPLAIN (ANALYZE, BUFFERS)
    file: examples/03-postgresql/03-explain-analyze-query.ts
    lang: ts
    runCommand: npx tsx examples/03-postgresql/03-explain-analyze-query.ts
    explanation: Gửi truy vấn lọc theo status + sắp xếp createdAt qua EXPLAIN ANALYZE và tách tự động loại Scan (Seq Scan vs Index Scan) cùng Execution Time.
officialDocs:
  - label: PostgreSQL Docs — Transactions
    url: https://www.postgresql.org/docs/current/tutorial-transactions.html
  - label: PostgreSQL Docs — Using EXPLAIN
    url: https://www.postgresql.org/docs/current/using-explain.html
exercises:
  - Giải thích điều gì sẽ xảy ra nếu Request A chuyển từ tài khoản 1 -> 2 và Request B chuyển đồng thời từ 2 -> 1 mà KHÔNG sắp xếp `[firstId, secondId].sort()` trước khi `FOR UPDATE`.
  - Khi chạy Postgres local với 50.000 dòng trong bảng `Task`, so sánh `Execution Time` của `EXPLAIN ANALYZE` trước và sau khi tạo Composite Index `(status, createdAt)`.
---

## Lỗi kinh điển khi viết Transaction với `pg.Pool`

Tuyệt đối **KHÔNG** gọi `pool.query('BEGIN')` rồi `pool.query('UPDATE ...')`! Vì mỗi lần gọi `pool.query()`, pool có thể chọn **một kết nối khác nhau**, khiến câu lệnh `UPDATE` chạy ngoài Transaction.

Luôn tuân thủ khuôn mẫu 4 bước:
1. `const client = await pool.connect()`
2. `await client.query('BEGIN')`
3. Chạy toàn bộ truy vấn trên đúng `client` đó -> `COMMIT` (hoặc `ROLLBACK` trong `catch`).
4. `client.release()` trong khối `finally` (quên bước này sẽ làm kẹt cạn Pool và treo toàn bộ server!).

## Đọc nhanh `EXPLAIN (ANALYZE, BUFFERS)`

- **`Seq Scan`:** PostgreSQL phải quét toàn bộ bảng từ đầu tới cuối — chấp nhận được với bảng vài trăm dòng, nhưng cực chậm ở bảng hàng trăm nghìn dòng.
- **`Index Scan` / `Index Only Scan`:** Đi thẳng vào B-Tree Index (ví dụ `@@index([status, createdAt])`) giúp tốc độ phản hồi giữ ở mức `< 1–5 ms` ngay cả khi dữ liệu phình to.
