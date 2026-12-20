---
order: 15
chapter: 05-production
level: advanced
title: Docker Multi-stage Build & CI cơ bản với GitHub Actions
summary: Đóng gói ứng dụng Node.js TypeScript vào container nhỏ gọn, chạy bằng non-root user qua Multi-stage Dockerfile và tự động hoá kiểm chứng trên mọi Pull Request bằng GitHub Actions.
duration: 10 phút
tags: [Docker, Multi-stage Build, Non-root, CI/CD, GitHub Actions]
objectives:
  - Hiểu cách Multi-stage Build loại bỏ TypeScript compiler, devDependencies và mã nguồn thừa khỏi image runtime.
  - "Nắm quy tắc bảo mật container bắt buộc: chạy bằng USER node (không chạy root) và dùng npm ci."
  - Xây dựng pipeline CI tự động chạy npm ci -> db:generate -> check -> typecheck -> test -> build trên mỗi lần push/PR.
examples:
  - title: Dockerfile Multi-stage Build tối ưu cho Node.js TypeScript
    file: examples/05-production/Dockerfile.example
    lang: dockerfile
    runCommand: docker build -f examples/05-production/Dockerfile.example -t nodejs-be-demo .
    explanation: Tách 3 stage rõ ràng (build TS -> cài production node_modules -> runtime image Alpine tối giản chạy dưới quyền USER node).
  - title: GitHub Actions CI Workflow kiểm chứng toàn diện
    file: examples/05-production/github-actions-ci.yml
    lang: yaml
    explanation: Tự động cài đặt cache npm, sinh Prisma Client, kiểm tra kiểu Astro & Backend, chạy toàn bộ bộ test Vitest và build tĩnh trước khi cho merge.
officialDocs:
  - label: Docker Docs — Multi-stage Builds
    url: https://docs.docker.com/build/building/multi-stage/
  - label: GitHub Docs — Building and Testing Node.js
    url: https://docs.github.com/en/actions/use-cases-and-examples/building-and-testing/building-and-testing-nodejs
exercises:
  - So sánh kích thước image (`docker images`) nếu gom tất cả vào 1 stage duy nhất so với 3 stage trong `Dockerfile.example`.
  - Thêm chỉ thị `HEALTHCHECK CMD wget -qO- http://localhost:3000/health/live || exit 1` vào stage `runtime` của Dockerfile.
---

## 4 tối ưu vàng của Multi-stage Dockerfile cho Node.js

1. **Tận dụng Layer Cache:** luôn `COPY package*.json ./` và `RUN npm ci` *trước* khi `COPY` mã nguồn. Khi bạn chỉ sửa code, Docker bỏ qua bước cài `node_modules` và build nhanh hơn gấp nhiều lần.
2. **Tách `devDependencies`:** dùng `npm ci --omit=dev` ở stage `dependencies` giúp giảm kích thước image từ ~600MB xuống còn ~150MB và giảm bề mặt tấn công.
3. **Không chạy quyền `root`:** luôn chuyển sang `USER node` kèm `--chown=node:node` để hạn chế thiệt hại nếu ứng dụng bị khai thác.
4. **Dùng `.dockerignore`:** loại trừ `node_modules`, `.git`, `.env`, `dist` khỏi build context để tránh lộ secret và tăng tốc `docker build`.
