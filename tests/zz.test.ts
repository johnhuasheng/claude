import { it } from 'vitest'
import { appendFileSync } from 'node:fs'
import { EXAMPLES, defaults } from '../src/content/examples'
import { SimWorld } from '../src/core/sim/world'
it.runIf(process.env.TR)('trace', () => { for (const [id, T, st, names] of JSON.parse(process.env.TR!)) { const e = EXAMPLES.find(q => q.id === id)!, w = new SimWorld(e.build!(defaults(e))); const n = Math.round(T / w.dt), k = Math.round(st / w.dt); for (let i = 0; i <= n; i++) { if (i % k === 0) appendFileSync('tr.log', `${id} t=${w.t.toFixed(2)} ` + [...w.bodies.values()].filter(r => names.some((q: string) => r.doc.name === q)).map(r => { const p = r.body.getPosition(); return `${r.doc.name}(${p.x.toFixed(2)},${p.y.toFixed(2)},a${(r.body.getAngle() * 57.3).toFixed(0)})` }).join(' ') + '\n'); w.step(); w.samples = []; for (const ev of w.events) if (ev.type !== 'hit') appendFileSync('tr.log', JSON.stringify(ev).slice(0, 200) + '\n'); w.events = [] } } })
