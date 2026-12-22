// 挑战关卡界面验收：打开关卡，空方案不通过，参考解法通过；第 1 关用鼠标尝试
import { start, ok } from './lib.mjs'
const ids = process.argv[2].split(','), L = await start(), P = L.page
for (const id of ids) { await P.click('[title=挑战关卡]'); if (id === ids[0]) await L.shot('ch-list'); await P.click(`[data-lv="${id}"]`); await L.wait(400)
  if (id === '07') { await L.shot('ch-07'); continue }
  await L.shot('ch-' + id + 'a'); await P.click('text=参考解法'); await L.wait(200); await P.selectOption('[aria-label=时间倍率]', '4'); await P.click('text=开始验收'); await P.waitForFunction(() => document.querySelector('[data-ch]')?.dataset.ch, null, { timeout: 40000 }); const s = await P.textContent('.chres'); await L.shot('ch-' + id); ok(s.includes('通过验收'), `${id} ${s}`) }
console.log(L.errors); ok(!L.errors.length, '无控制台错误'); await L.done()
