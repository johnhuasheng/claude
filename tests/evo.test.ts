import { expect, it, describe } from 'vitest'
import { appendFileSync } from 'node:fs'
import { BODIES, CFG, GOALS, Trial, evaluate, randomBody, randomGenome, rng, type Goal } from '../src/labs/evolution/creature'
import { generation, mainPool, newRun } from '../src/labs/evolution/ga'
const log = (s: string) => { if (process.env.V) appendFileSync('tr.log', s + '\n') }
describe('进化', () => {
  it('同一基因结果可重复', () => { const g = randomGenome(BODIES[0][2](), 10, rng(3)); expect(evaluate(g, CFG).fit).toBe(evaluate(g, CFG).fit) })
  it('不动的生物得分接近零（无出生位置收益）', () => { for (const [id, , b] of BODIES) { const g = randomGenome(b(), 10, rng(1)); g.w.fill(0); const r = evaluate(g, CFG); log(`${id} 静止 ${r.dist.toFixed(3)} ${r.dq}`); expect(r.dq).toBe(''); expect(r.dist).toBeLessThan(0.3) } })
  it('随机身体都能稳定模拟', () => { const r = rng(5); let dq = 0; for (let i = 0; i < 30; i++) { const x = evaluate(randomGenome(randomBody(r), 8, r), { ...CFG, T: 5 }); if (x.dq) { dq++; log('dq ' + x.dq) } } expect(dq).toBeLessThan(6) })
  it('异常检测：人为加速会被取消成绩', () => { const t = new Trial(randomGenome(BODIES[0][2](), 10, rng(3)), CFG); for (let i = 0; i < 30; i++) t.step(); t.segs[0].setLinearVelocity({ x: 80, y: 0 }); while (!t.done) t.step(); expect(t.result().dq).not.toBe(''); expect(t.result().fit).toBe(0) })
  const G = (process.env.GOAL ?? 'dist').split(',') as Goal[]
  for (const goal of G) it('训练使成绩提高：' + goal, async () => { const s = newRun({ ...CFG, goal, pop: 40, T: goal === 'finish' ? 15 : 8, hid: 8 }, BODIES.find(b => b[0] === (process.env.BODY ?? 'quad'))![2]()), p = mainPool(), n = +(process.env.N ?? 12), t = Date.now(); for (let i = 0; i < n; i++) await generation(s, p); log(goal + ' ' + s.hist.map(h => h.best.toFixed(2)).join(' ') + ` | ${s.best!.r.dist.toFixed(2)}m E${s.best!.r.energy.toFixed(0)} h${s.best!.r.height.toFixed(2)} dq ${s.hist.map(h => h.dq).join(',')} ${((Date.now() - t) / n).toFixed(0)}ms/代 v${s.best!.r.verified?.toFixed(2)}`); expect(s.hist[n - 1].best).toBeGreaterThan(s.hist[0].best * 1.2) }, 170000)
  void GOALS
})
