import assert from 'node:assert/strict'
import request from 'supertest'
import { isMain } from '../_shared/is-main.js'
import { createTestableOrdersApp } from './01-testable-app-factory.js'

/**
 * Kịch bản Integration Test dùng Supertest gọi trực tiếp Express app:
 * kiểm tra 401 thiếu quyền, 400 sai schema Zod, 201 tạo mới, 200 đọc lại và 404 không tồn tại.
 */
export async function runOrdersIntegrationSuite() {
  const app = createTestableOrdersApp('demo-token')

  // 1. Chưa có token -> 401
  const unauth = await request(app).post('/orders').send({ product: 'Book', quantity: 1 })
  assert.equal(unauth.status, 401)

  // 2. Sai dữ liệu Zod -> 400
  const invalid = await request(app)
    .post('/orders')
    .set('Authorization', 'Bearer demo-token')
    .send({ product: 'A', quantity: 0 })
  assert.equal(invalid.status, 400)

  // 3. Hợp lệ -> 201 & đọc lại -> 200
  const created = await request(app)
    .post('/orders')
    .set('Authorization', 'Bearer demo-token')
    .send({ product: 'Node.js Handbook', quantity: 2 })
  assert.equal(created.status, 201)
  assert.equal(created.body.id, 1)

  const fetched = await request(app).get('/orders/1')
  assert.equal(fetched.status, 200)
  assert.equal(fetched.body.product, 'Node.js Handbook')

  // 4. ID không tồn tại -> 404
  const missing = await request(app).get('/orders/999')
  assert.equal(missing.status, 404)

  return { passedChecks: 5 }
}

if (isMain(import.meta.url)) {
  const result = await runOrdersIntegrationSuite()
  console.log('Supertest integration checks passed:', result)
}
