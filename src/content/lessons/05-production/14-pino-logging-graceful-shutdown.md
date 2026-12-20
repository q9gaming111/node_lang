---
order: 14
chapter: 05-production
level: advanced
title: Structured Logging (Pino), Healthcheck & Graceful Shutdown
summary: Thay thế console.log bằng JSON Structured Logging siêu nhẹ (Pino) có ẩn thông tin nhạy cảm, tách Liveness/Readiness probes và đóng server mượt mà khi deploy.
duration: 10 phút
tags: [Pino, Structured Logging, Redaction, Healthcheck, Graceful Shutdown, SIGTERM]
objectives:
  - Hiểu vì sao production không dùng console.log mà dùng JSON logger (Pino) kèm child logger gắn requestId và cấu hình redact ẩn mật khẩu/token.
  - Phân biệt /health/live (tiến trình còn sống) và /health/ready (sẵn sàng nhận traffic mới từ Load Balancer).
  - Triển khai được Graceful Shutdown khi nhận SIGTERM/SIGINT để không cắt đứt giữa chừng các request đang xử lý.
examples:
  - title: Structured JSON Logging với Pino + Tự động Redact trường nhạy cảm
    file: examples/05-production/03-pino-structured-logging.ts
    lang: ts
    runCommand: npx tsx examples/05-production/03-pino-structured-logging.ts
    testHint: 'Invoke-RestMethod http://localhost:3000/payments -Headers @{"Authorization"="Bearer secret-123"}  (quan sát log ẩn [REDACTED])'
    explanation: Tạo child logger gắn requestId riêng cho từng request và tự động che các trường authorization, cookie, password trước khi ghi log JSON.
  - title: Health Probes (/health/live, /health/ready) & Graceful Shutdown
    file: examples/05-production/04-health-graceful-shutdown.ts
    lang: ts
    runCommand: npx tsx examples/05-production/04-health-graceful-shutdown.ts
    testHint: 'Bấm Ctrl+C (SIGINT) khi server đang chạy để quan sát quy trình draining kết nối sạch sẽ.'
    explanation: Khi nhận SIGTERM/SIGINT, lập tức đổi /health/ready sang 503, gọi server.close() đợi request đang chạy hoàn tất rồi mới thoát tiến trình (kèm timeout an toàn 10s).
officialDocs:
  - label: Pino — Super Fast Node.js JSON Logger
    url: https://getpino.io/
  - label: Kubernetes — Configure Liveness & Readiness Probes
    url: https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/
exercises:
  - Mở rộng `onCleanup` trong `attachGracefulShutdown` để đóng thêm `await pool.end()` hoặc `await prisma.$disconnect()` trước khi `process.exit(0)`.
  - Thử gửi request tới `/slow` đồng thời bấm `Ctrl+C` trong terminal để thấy request đang dở vẫn trả về `200 OK` rồi server mới tắt hẳn.
---

## Tại sao Deploy không có Graceful Shutdown sẽ làm lỗi 502?

Khi Docker / Kubernetes / Render triển khai phiên bản mới, hệ thống gửi tín hiệu **`SIGTERM`** tới container cũ:
- Nếu server tắt ngay lập tức, mọi request thanh toán hoặc ghi DB đang chạy dở sẽ bị đứt kết nối (client nhận **502 Bad Gateway**, dữ liệu dễ nửa vời).
- Với **Graceful Shutdown**:
  1. Đánh dấu `shuttingDown = true` -> `/health/ready` trả **`503`** để Load Balancer chuyển traffic mới sang bản mới.
  2. Gọi `server.close()` để ngừng nhận kết nối mới nhưng chờ các request cũ chạy xong.
  3. Đóng DB pool sạch sẽ rồi thoát `process.exit(0)` (có `setTimeout(...).unref()` phòng treo vô hạn).
