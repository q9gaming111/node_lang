---
order: 16
chapter: 06-scaling
level: advanced
title: Caching Patterns — Cache-Aside, TTL & Chống Cache Stampede
summary: Hiểu bản chất Cache-Aside, cơ chế đào thải LRU/TTL, bẫy Cache Stampede (Thundering Herd) làm sập DB khi hot key hết hạn và thiết kế CacheAdapter sẵn sàng cắm Redis.
duration: 10 phút
tags: [Caching, Cache-Aside, TTL, LRU, Cache Stampede, Singleflight, Redis]
objectives:
  - Nắm luồng Cache-Aside (đọc cache -> miss thì đọc DB -> ghi cache kèm TTL) và nguyên tắc Cache Invalidation khi dữ liệu thay đổi.
  - Hiểu và tự cài đặt kỹ thuật Singleflight (in-flight promise deduplication) chống Cache Stampede khi hàng chục request cùng miss 1 hot key.
  - Thiết kế interface CacheAdapter sạch để chạy nhẹ trên Memory ở local/test và đổi sang Redis (ioredis) ở production mà không sửa nghiệp vụ.
examples:
  - title: Cache-Aside + LRU/TTL + Singleflight chống Cache Stampede (kèm CacheAdapter cho Redis)
    file: examples/06-scaling/01-cache-aside-stampede.ts
    lang: ts
    runCommand: npx tsx examples/06-scaling/01-cache-aside-stampede.ts
    explanation: Mô phỏng 20 request đồng thời truy cập cùng 1 sản phẩm đang miss cache — nhờ bảng inflight Map, toàn bộ 20 request gộp lại chỉ gọi DB đúng 1 lần duy nhất!
officialDocs:
  - label: Redis Docs — Caching Strategies & Patterns
    url: https://redis.io/glossary/cache-aside/
  - label: MDN — HTTP Caching Concepts
    url: https://developer.mozilla.org/en-US/docs/Web/HTTP/Caching
exercises:
  - Bổ sung TTL Jitter (cộng ngẫu nhiên ±10% thời gian TTL) vào `set()` để tránh hàng nghìn key hết hạn đồng loạt cùng 1 giây.
  - Viết một class `RedisCacheAdapter implements CacheAdapter` mẫu sử dụng `JSON.stringify` / `JSON.parse` và `redis.set(key, val, 'PX', ttlMs)`.
---

## Cache Stampede (Thundering Herd) là gì?

Giả sử trang chủ của bạn cache danh sách sản phẩm bán chạy (`top-products`) trong 60 giây. Đúng giây thứ 60, key này hết hạn và có **200 người dùng tải trang cùng lúc**:
- Nếu không bảo vệ, cả 200 request đều thấy `cache miss` và **cùng lúc bắn 200 câu SQL nặng xuống PostgreSQL** -> DB quá tải CPU 100%, sập dây chuyền!
- Với **Singleflight (`inflight` Map):** Request đầu tiên khởi tạo Promise gọi DB và lưu vào `inflight.set(key, promise)`; 199 request đến sau chỉ cần `await` chung đúng Promise đó -> DB chỉ chịu **1 truy vấn duy nhất**.
