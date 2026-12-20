---
order: 18
chapter: 06-scaling
level: advanced
title: Modular Monolith, Domain Events & Token Bucket Rate Limiter
summary: Giữ codebase lớn luôn sạch bằng kiến trúc Modular Monolith giao tiếp qua Typed Domain Event Bus và tự xây thuật toán Token Bucket Rate Limiter hỗ trợ burst lưu lượng.
duration: 12 phút
tags: [Modular Monolith, Domain Events, Event Bus, Token Bucket, Rate Limiting, Architecture]
objectives:
  - Hiểu vì sao Modular Monolith là lựa chọn thực tế tốt nhất trước khi tách Microservices.
  - Biết cách tách ranh giới module bằng Typed Domain Event Bus để giảm phụ thuộc chéo (loose coupling).
  - Hiểu và tự cài đặt thuật toán Token Bucket Rate Limiter (khắc phục nhược điểm đột biến ở ranh giới phút của Fixed-Window).
examples:
  - title: Modular Monolith giao tiếp lỏng qua Typed Domain Event Bus
    file: examples/06-scaling/04-modular-event-bus.ts
    lang: ts
    runCommand: npx tsx examples/06-scaling/04-modular-event-bus.ts
    explanation: Module Orders chỉ phát sự kiện order.placed; các module Notifications và Analytics tự đăng ký lắng nghe mà không tạo vòng lặp phụ thuộc import.
  - title: Token Bucket Rate Limiter hỗ trợ Burst + Refill đều trên Express 5
    file: examples/06-scaling/05-token-bucket-limiter.ts
    lang: ts
    runCommand: npx tsx examples/06-scaling/05-token-bucket-limiter.ts
    testHint: 'Gọi GET /search 4 lần liên tiếp với cùng X-Client-Id -> 3 lần đầu 200 OK (dùng burst), lần 4 trả 429 kèm Retry-After.'
    explanation: Mỗi client có 1 xô chứa tối đa capacity token được nạp lại liên tục theo thời gian thực; cho phép tăng vọt ngắn hạn hợp lệ nhưng chặn triệt để spam liên tục.
officialDocs:
  - label: Martin Fowler — Monolith First
    url: https://martinfowler.com/bliki/MonolithFirst.html
  - label: roadmap.sh — Backend Developer Roadmap
    url: https://roadmap.sh/backend
exercises:
  - Bổ sung cơ chế `try/catch` cô lập lỗi bên trong `DomainEventBus.emit()` để nếu module Analytics ném lỗi cũng không làm hỏng luồng Notifications.
  - Giải thích cách chuyển `TokenBucketLimiter` từ `Map` trong RAM sang **Redis Lua Script** khi ứng dụng chạy nhiều bản sao (multi-instance) đằng sau Nginx Load Balancer.
---

## Modular Monolith trước, Microservices sau

Phần lớn hệ thống chưa cần đến độ phức tạp vận hành của Microservices (network latency, distributed transaction, tracing xuyên service). **Modular Monolith** cho bạn cả hai lợi ích:
- **Triển khai đơn giản** (1 repo, 1 tiến trình, 1 lần deploy).
- **Ranh giới rõ ràng:** mỗi domain (`orders`, `users`, `billing`, `notifications`) đóng gói dữ liệu và logic riêng, chỉ giao tiếp qua Public API hoặc **Domain Events**. Khi một module thực sự cần scale độc lập, bạn có thể nhấc nó ra thành service riêng rất nhẹ nhàng!
