---
order: 17
chapter: 06-scaling
level: advanced
title: Background Jobs, Queue/Worker & Idempotency-Key
summary: Tách tác vụ nặng (gửi email, tạo PDF, gọi webhook) ra khỏi HTTP response bằng hàng đợi bất đồng bộ có retry/backoff + Dead-Letter Queue và chống tạo trùng giao dịch bằng Idempotency-Key.
duration: 12 phút
tags: [Job Queue, Worker, Exponential Backoff, DLQ, Idempotency-Key, BullMQ]
objectives:
  - Hiểu bản chất kiến trúc Producer -> Queue -> Worker (concurrency limit, exponential backoff retry, Dead-Letter Queue) trước khi dùng BullMQ/RabbitMQ.
  - Hiểu vì sao các API tài chính/đặt hàng bắt buộc phải có tính Idempotent khi client gặp lỗi mạng và tự gửi lại request.
  - Tự triển khai middleware Idempotency-Key bảo vệ POST /payments không bao giờ trừ tiền hai lần.
examples:
  - title: Async Job Queue / Worker có Concurrency, Exponential Backoff & Dead-Letter Queue
    file: examples/06-scaling/02-async-job-queue-worker.ts
    lang: ts
    runCommand: npx tsx examples/06-scaling/02-async-job-queue-worker.ts
    explanation: "Chạy trực tiếp trên Node 22 không cần Redis: xử lý đồng thời 3 kịch bản job thành công ngay, job lỗi tạm thời tự retry thành công và job lỗi vĩnh viễn chuyển sang Dead-Letter Queue."
  - title: Middleware Idempotency-Key chống tạo trùng giao dịch thanh toán
    file: examples/06-scaling/03-idempotency-key-middleware.ts
    lang: ts
    runCommand: npx tsx examples/06-scaling/03-idempotency-key-middleware.ts
    testHint: 'Gửi POST /payments 2 lần với cùng header Idempotency-Key: pay-001 -> lần 2 trả nguyên paymentId cũ kèm X-Idempotent-Replayed: true và chỉ trừ tiền 1 lần!'
    explanation: Lưu snapshot phản hồi theo khóa Idempotency-Key do client sinh ra, đảm bảo retry mạng an toàn tuyệt đối (chuẩn Stripe API).
officialDocs:
  - label: BullMQ Documentation — Queues, Workers & Retries
    url: https://docs.bullmq.io/
  - label: IETF Draft — The Idempotency-Key HTTP Header Field
    url: https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/
exercises:
  - Trong Ví dụ 2 (`Idempotency-Key`), xử lý thêm tình huống client gửi trùng `Idempotency-Key` nhưng **khác nội dung body** -> trả về `422 Unprocessable Entity` (chống dùng nhầm key cũ cho giao dịch mới).
  - Bổ sung giới hạn thời gian sống (TTL 24 giờ) cho `processedKeys` để không bị phình RAM theo thời gian.
---

## Tại sao không xử lý gửi Email / xuất PDF ngay trong HTTP Request?

1. **Độ trễ cao:** Dịch vụ SMTP hoặc bên thứ ba có thể mất 2–5 giây, làm người dùng phải nhìn vòng quay loading.
2. **Dễ mất tác vụ:** Nếu dịch vụ email lỗi tạm thời, HTTP request thất bại luôn dù đơn hàng đã lưu DB thành công.

Đẩy job vào **Queue** giúp API trả `202 Accepted` trong `< 20ms`, còn **Worker** xử lý nền kèm cơ chế **Exponential Backoff** (`1s -> 2s -> 4s`) và đẩy các job hỏng hẳn vào **Dead-Letter Queue (DLQ)** để kỹ sư kiểm tra sau.
