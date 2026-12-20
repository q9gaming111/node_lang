---
order: 2
chapter: 01-foundations
level: basic
title: Streams & Buffer xử lý dữ liệu lớn
summary: Xử lý file tải lên/tải xuống, export CSV hay log hàng trăm MB mà không làm tràn bộ nhớ RAM (OOM) bằng Node.js Streams và pipeline.
duration: 8 phút
tags: [Streams, Buffer, Backpressure, pipeline, Memory]
objectives:
  - Hiểu sự khác nhau giữa đọc toàn bộ dữ liệu vào Buffer và xử lý từng chunk bằng Stream.
  - Nắm khái niệm Backpressure và vì sao nên dùng stream/promises.pipeline thay vì .pipe().
  - Biết cách viết một Transform stream nhỏ để biến đổi hoặc thống kê dữ liệu đang chảy qua.
examples:
  - title: So sánh đọc Buffer toàn phần vs Stream theo chunk 64KB
    file: examples/01-foundations/03-stream-vs-buffer.ts
    lang: ts
    runCommand: npx tsx examples/01-foundations/03-stream-vs-buffer.ts
    explanation: Tự sinh file mẫu 2MB, đối chiếu tổng byte đọc qua fs.readFile (giữ trọn file trong RAM) với fs.createReadStream + Transform + pipeline.
officialDocs:
  - label: Node.js API — Stream & pipeline
    url: https://nodejs.org/api/stream.html
  - label: Node.js API — Buffer
    url: https://nodejs.org/api/buffer.html
exercises:
  - Tăng tham số `compareBufferAndStream(20)` lên 20MB và in `process.memoryUsage().rss` trước/sau để quan sát sự khác biệt RAM.
  - Gắn thêm `zlib.createGzip()` vào giữa `pipeline()` để nén file on-the-fly trước khi ghi ra đĩa.
---

## Vấn đề khi dùng `fs.readFile` cho file lớn

Nếu API của bạn cho phép tải báo cáo 100MB và dùng `await fs.readFile()`, chỉ cần **20 người bấm tải cùng lúc**, tiến trình Node.js sẽ phải cấp phát **~2GB RAM** tức thì và dễ bị hệ điều hành giết vì **OOM (Out Of Memory)**.

### Stream giải quyết như thế nào?

Thay vì ôm trọn file, `Readable` stream chỉ đọc từng mảnh nhỏ (mặc định `highWaterMark = 64KB`), đẩy qua `Transform` / `Writable` rồi giải phóng mảnh cũ ngay:

```text
Disk File (100MB) --[64KB chunks]--> createReadStream --> Transform --> HTTP Response / File
                                       (tự động điều tiết tốc độ nhờ Backpressure)
```

### Luôn ưu tiên `stream/promises.pipeline`

- `.pipe()` cũ **không tự chuyển tiếp lỗi (error)** và không đóng stream nguồn khi đích bị ngắt kết nối (dễ gây rò rỉ file descriptor).
- `await pipeline(source, transform, destination)` tự động dọn dẹp toàn bộ chuỗi stream khi có lỗi hoặc khi client hủy kết nối giữa chừng.
