---
order: 1
chapter: 01-foundations
level: basic
title: Event Loop, Non-blocking I/O & ESM trên Node 22
summary: Hiểu cách Node.js xử lý hàng nghìn kết nối đồng thời trên một luồng JavaScript duy nhất và tránh làm nghẽn Event Loop.
duration: 8 phút
tags: [Event Loop, Non-blocking I/O, Microtask, fs/promises, ESM]
objectives:
  - Hiểu rõ thứ tự chạy giữa Call Stack, process.nextTick, Promise microtask và Timers/Check phase.
  - Phân biệt Blocking I/O (*Sync) với Non-blocking I/O (fs/promises) trong backend server.
  - Biết kết hợp Promise.all để đọc/ghi nhiều tài nguyên song song đúng cách.
examples:
  - title: Thứ tự ưu tiên của Node.js Event Loop
    file: examples/01-foundations/01-event-loop-order.ts
    lang: ts
    runCommand: npx tsx examples/01-foundations/01-event-loop-order.ts
    explanation: Minh họa thứ tự thực thi thực tế giữa code đồng bộ, process.nextTick, Promise.then, setTimeout(0) và setImmediate.
  - title: Đọc nhiều file song song với fs/promises
    file: examples/01-foundations/02-non-blocking-fs.ts
    lang: ts
    runCommand: npx tsx examples/01-foundations/02-non-blocking-fs.ts
    explanation: So sánh tư duy non-blocking bằng Promise.all giúp tận dụng I/O bất đồng bộ của libuv thay vì chặn luồng chính bằng readFileSync.
officialDocs:
  - label: Node.js Learn — The Event Loop
    url: https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick
  - label: Node.js API — File System (fs/promises)
    url: https://nodejs.org/api/fs.html
exercises:
  - Thêm một vòng lặp CPU nặng (ví dụ tính Fibonacci lớn) trước `setTimeout` trong Ví dụ 1 và quan sát timer bị trễ bao nhiêu mili-giây.
  - Sửa Ví dụ 2 để so sánh thời gian chạy giữa đọc tuần tự bằng `for ... of await readFile()` và đọc song song bằng `Promise.all()`.
---

## Tại sao Backend Node.js phải hiểu Event Loop?

Khác với mô hình mỗi request tạo một OS thread, Node.js chạy mã JavaScript trên **một luồng chính (single-threaded Event Loop)** và ủy thác tác vụ I/O (mạng, ổ đĩa, DNS) cho hệ điều hành / `libuv` thread pool.

```text
Incoming Request -> Call Stack (Sync) -> nextTick Queue -> Promise Microtasks
                                                              |
                          <-------- Event Loop Phases <-------+
                          (Timers -> Pending I/O -> Poll -> Check)
```

### Quy tắc vàng khi viết Backend Node.js

1. **Tuyệt đối không dùng hàm `*Sync`** (`readFileSync`, `pbkdf2Sync`, `execSync`) bên trong route handler HTTP — một lời gọi đồng bộ 200ms sẽ làm đứng toàn bộ request của người dùng khác.
2. **Đừng lạm dụng `process.nextTick` đệ quy:** vì `nextTick` chạy trước cả `Promise` và trước mọi phase I/O, gọi đệ quy vô hạn sẽ gây *Event Loop Starvation* (server không bao giờ nhận thêm request mới).
3. **Dùng ESM (`"type": "module"`) và prefix `node:`** (`import { readFile } from 'node:fs/promises'`) để phân biệt rõ module tích hợp sẵn với thư viện bên ngoài.
