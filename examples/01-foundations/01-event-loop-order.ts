import { isMain } from '../_shared/is-main.js'

/**
 * Minh hoạ thứ tự ưu tiên trong Node.js Event Loop:
 * 1. Code đồng bộ (Call Stack)
 * 2. process.nextTick queue (microtask ưu tiên cao nhất)
 * 3. Promise microtask queue
 * 4. Timers phase (setTimeout 0ms) & Check phase (setImmediate)
 */
export function runEventLoopOrder(): Promise<string[]> {
  const trace: string[] = []

  // Bắt đầu từ một phase sạch của Event Loop (giống callback của 1 HTTP request thật)
  return new Promise((resolve) => {
    setImmediate(() => {
      trace.push('1. sync: start')

      setTimeout(() => {
        trace.push('5. timer: setTimeout(0)')
        setImmediate(() => {
          trace.push('6. check: setImmediate inside timer')
          resolve(trace)
        })
      }, 0)

      Promise.resolve().then(() => {
        trace.push('4. microtask: Promise.then')
      })

      process.nextTick(() => {
        trace.push('3. nextTick: process.nextTick')
      })

      trace.push('2. sync: end')
    })
  })
}

if (isMain(import.meta.url)) {
  const steps = await runEventLoopOrder()
  console.log('Thứ tự thực thi thực tế của Event Loop:')
  for (const line of steps) console.log(' ', line)
}
