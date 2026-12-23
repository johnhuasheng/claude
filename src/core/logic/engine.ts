/** 信号流引擎：每个物理步求值一次。节点按拓扑序执行，环路自动引入一步延迟。 */
import { Vec2, WeldJoint, type Fixture } from 'planck'
import type { LogicNode, Wire } from '../model'
import type { SimWorld } from '../sim/world'
import { NODE_TYPES } from './nodes'

interface RT { n: LogicNode; out: number[]; st: any; ins: ({ r: RT; p: number } | null)[] }
const hi = (v: number) => v > 0.5

export class LogicEngine {
  nodes: RT[] = []; private map = new Map<string, RT>()
  keys = new Set<string>(); ui = new Map<string, number>()
  /** 示波器采样：节点 → [t, ch1..ch4] 环形缓冲增量 */
  scope: Record<string, number[][]> = {}
  constructor(private w: SimWorld) { this.load() }
  load() {
    const old = this.map; this.map = new Map()
    const { nodes, wires } = this.w.doc.logic
    for (const n of nodes) { const T = NODE_TYPES[n.type]; if (!T) continue; const o = old.get(n.id); this.map.set(n.id, { n, out: o?.out ?? T.outs.map(() => 0), st: o?.st ?? {}, ins: T.ins.map(() => null) }) }
    for (const w of wires as Wire[]) { const a = this.map.get(w.from), b = this.map.get(w.to); if (a && b && w.tp < b.ins.length) b.ins[w.tp] = { r: a, p: w.fp } }
    for (const [id, r] of old) if (r.st.hold && !this.map.has(id) && this.held(r.st.hold)) this.w.world.destroyJoint(r.st.hold.j)
    // 拓扑排序
    const seen = new Set<RT>(), out: RT[] = [], act = new Set<RT>()
    const visit = (r: RT) => { if (seen.has(r) || act.has(r)) return; act.add(r); r.ins.forEach(i => i && visit(i.r)); act.delete(r); seen.add(r); out.push(r) }
    for (const r of this.map.values()) visit(r)
    this.nodes = out
  }
  values() { const o: Record<string, number[]> = {}; for (const r of this.nodes) o[r.n.id] = r.out.length ? r.out : r.ins.map(i => i ? i.r.out[i.p] : 0); return o }
  /** 吸附约束是否仍有效（物体可能已被删除或打碎） */
  private held(h: { j: any }) { for (let j = this.w.world.getJointList(); j; j = j.getNext()) if (j === h.j) return true; return false }
  private ray(b: any, lx: number, ly: number, ang: number, max: number) {
    const o = b.getWorldPoint(new Vec2(lx, ly)), a = b.getAngle() + ang, e = new Vec2(o.x + Math.cos(a) * max, o.y + Math.sin(a) * max); let best = 1, hit: any = null
    this.w.world.rayCast(o, e, (f: Fixture, _p: any, _n: any, fr: number) => { if (f.getBody() === b || f.isSensor() || f.getFilterCategoryBits() === 0) return -1; best = fr; hit = f.getBody(); return fr })
    return { d: best * max, hit }
  }
  step(dt: number) {
    const w = this.w, t = w.t
    for (const r of this.nodes) {
      const p = r.n.p, I = (i: number, d = 0) => { const q = r.ins[i]; return q ? q.r.out[q.p] : d }, wired = (i: number) => !!r.ins[i], s = r.st, o = r.out
      const rb = p.body ? w.bodies.get(p.body) : undefined, b = rb?.body
      switch (r.n.type) {
        // —— 传感器
        case 'pos': if (b) { const q = b.getPosition(); o[0] = q.x; o[1] = q.y } break
        case 'vel': if (b) { const v = b.getLinearVelocity(); o[0] = v.x; o[1] = v.y; o[2] = v.length() } break
        case 'angle': if (b) { o[0] = b.getAngle() * 180 / Math.PI; o[1] = b.getAngularVelocity() * 180 / Math.PI } break
        case 'jangle': { const j = w.joints.get(p.joint); const k = j?.doc.type === 'prismatic' || j?.doc.type === 'hydraulic' ? 1 : 180 / Math.PI; o[0] = w.jointAngle(p.joint) * k; o[1] = w.jointSpeed(p.joint) * (k === 1 ? 1 : 30 / Math.PI); break }
        case 'range': if (b) { const h = this.ray(b, p.lx ?? 0, p.ly ?? 0, (p.dir ?? 0) * Math.PI / 180, p.max ?? 5); o[0] = h.d; o[1] = h.hit ? 1 : 0; s.len = h.d } break
        case 'photo': if (b) { const h = this.ray(b, p.lx ?? 0, p.ly ?? 0, (p.dir ?? -90) * Math.PI / 180, p.max ?? 3); const id = h.hit?.getUserData(); const d = id && w.bodies.get(id)?.doc; o[0] = d && (!p.filter || d.name.includes(p.filter) || d.material === p.filter) ? 1 : 0; s.len = h.d } break
        case 'force': if (rb) { const c = w.contactForce(rb); o[0] = Math.hypot(c.fx, c.fy); o[1] = c.n > 0 ? 1 : 0 } break
        case 'touch': if (b) { let q = 0; for (let c = b.getContactList(); c; c = c.next) if (c.contact.isTouching() && (!p.other || c.other?.getUserData() === p.other)) q = 1; o[0] = q } break
        case 'jforce': { const j = w.joints.get(p.joint); o[0] = j ? Math.hypot(j.fx, j.fy) : 0; o[1] = j?.torque ?? 0; break }
        case 'zone': { let q = 0; for (const x of w.bodies.values()) { const c = x.body.getPosition(); if (!x.doc.fixed && Math.abs(c.x - p.x) < p.w / 2 && Math.abs(c.y - p.y) < p.h / 2 && (!p.filter || x.doc.name.includes(p.filter) || x.doc.material === p.filter)) q++ } o[0] = q > 0 ? 1 : 0; o[1] = q; break }
        // —— 信号源
        case 'const': o[0] = +p.v || 0; break
        case 'slider': o[0] = this.ui.get(r.n.id) ?? (+p.v || 0); break
        case 'button': o[0] = (this.ui.get(r.n.id) ?? (p.v ? 1 : 0)) ? 1 : 0; break
        case 'key': o[0] = this.keys.has(p.key) ? 1 : 0; break
        case 'wave': { const T = 1 / (+p.f || 1), u = ((t + (+p.ph || 0) * T) / T) % 1; const k = p.kind === 'square' ? (u < (p.duty ?? 0.5) ? 1 : -1) : p.kind === 'saw' ? 2 * u - 1 : p.kind === 'tri' ? 1 - 4 * Math.abs(u - 0.5) : Math.sin(2 * Math.PI * u); o[0] = (+p.off || 0) + (+p.amp || 0) * k; break }
        case 'seq': {
          if (s.src !== p.pts) { s.src = p.pts; s.k = String(p.pts).split(/[,，;]/).map(q => q.split(/[:：]/).map(Number)).filter(q => q.length === 2 && q.every(Number.isFinite)) }
          const K = s.k as number[][]; if (!K.length) break; const T = K[K.length - 1][0], u = p.loop && T > 0 ? t % T : t; let i = 0; while (i < K.length - 1 && K[i + 1][0] <= u) i++
          const a = K[i], c = K[i + 1]; o[0] = !c || u <= a[0] ? a[1] : a[1] + (c[1] - a[1]) * (u - a[0]) / (c[0] - a[0]); break
        }
        case 'time': o[0] = t; break
        // —— 逻辑
        case 'and': o[0] = r.ins.some(Boolean) && r.ins.every((q, i) => !q || hi(I(i))) ? 1 : 0; break
        case 'or': o[0] = r.ins.some((_, i) => hi(I(i))) ? 1 : 0; break
        case 'not': o[0] = hi(I(0)) ? 0 : 1; break
        case 'xor': o[0] = hi(I(0)) !== hi(I(1)) ? 1 : 0; break
        case 'cmp': { const a = I(0), c = wired(1) ? I(1) : +p.v || 0, h = +p.hys || 0; const q = p.op === '<' ? a < c + (s.q ? h : -h) : p.op === '=' ? Math.abs(a - c) <= Math.max(h, 1e-6) : a > c + (s.q ? -h : h); s.q = q; o[0] = q ? 1 : 0; break }
        case 'timer': { const x = hi(I(0)); if (p.mode === 'pulse') { if (x && !s.p) s.t = 0; s.t = (s.t ?? 1e9) + dt; o[0] = s.t <= p.T ? 1 : 0 } else if (p.mode === 'off') { if (x) s.t = 0; else s.t = (s.t ?? 1e9) + dt; o[0] = x || s.t < p.T ? 1 : 0 } else { s.t = x ? (s.t ?? 0) + dt : 0; o[0] = x && s.t >= p.T ? 1 : 0 } s.p = x; break }
        case 'counter': { const x = hi(I(0)); if (hi(I(1))) s.c = 0; else if (x && !s.p) s.c = (s.c ?? 0) + 1; s.p = x; if (p.wrap && (s.c ?? 0) >= p.n && p.n > 0) { o[1] = 1; if (p.wrap) s.c = 0 } else o[1] = (s.c ?? 0) >= p.n ? 1 : 0; o[0] = s.c ?? 0; break }
        case 'latch': if (hi(I(1))) s.q = 0; else if (hi(I(0))) s.q = 1; o[0] = s.q ?? 0; o[1] = o[0] ? 0 : 1; break
        case 'pid': {
          const sp = wired(0) ? I(0) : +p.sp || 0, pv = I(1), e = sp - pv, rec = (u: number) => { if (w.steps % 2) return; const L = this.scope[r.n.id] ??= []; if (L.length < 4000) L.push([t, sp, pv, u, e]) }, en = wired(2) ? hi(I(2)) : true, lim = +p.lim || 1e9
          if (!en) { s.i = 0; s.d = 0; s.pv = pv; o[0] = 0; o[1] = e; rec(0); break }
          const N = 150, dr = s.pv === undefined ? 0 : -(pv - s.pv) / dt; s.d = (s.d ?? 0) + (dr - (s.d ?? 0)) * Math.min(1, N * dt); s.pv = pv
          const u0 = p.kp * e + (s.i ?? 0) + p.kd * s.d, u = Math.max(-lim, Math.min(lim, u0))
          if (u === u0 || Math.sign(e * p.ki) !== Math.sign(u0)) s.i = (s.i ?? 0) + p.ki * e * dt // 条件积分抗饱和
          o[0] = u; o[1] = e; rec(u); break
        }
        case 'math': {
          const a = I(0), c = wired(1) ? I(1) : +p.v || 0
          switch (p.op) { case '+': o[0] = a + c; break; case '-': o[0] = a - c; break; case '×': o[0] = a * c; break; case '÷': o[0] = c ? a / c : 0; break; case 'min': o[0] = Math.min(a, c); break; case 'max': o[0] = Math.max(a, c); break; case 'abs': o[0] = Math.abs(a); break; case 'sin': o[0] = Math.sin(a); break; case 'clamp': o[0] = Math.max(-c, Math.min(c, a)); break; case 'mod': o[0] = c ? ((a % c) + c) % c : 0; break; case '∫': s.v = (s.v ?? 0) + a * dt; o[0] = s.v; break; case 'd/dt': o[0] = s.v === undefined ? 0 : (a - s.v) / dt; s.v = a; break }
          break
        }
        case 'mix': o[0] = (hi(I(0)) ? I(1, +p.a || 0) : I(2, +p.b || 0)); break
        // —— 执行器
        case 'motor': { const j = w.joints.get(p.joint); if (!j) break; if (wired(1) && !hi(I(1))) { j.cmd = 0; j.torqueCmd = undefined; if (p.free) j.torqueCmd = 0; break } if (p.mode === 'torque') { const u = I(0) * (+p.gain || 1); j.cmd = Math.sign(u) * 3000; j.torqueCmd = Math.abs(u); } else { j.cmd = wired(0) ? I(0) * (+p.gain || 1) : undefined; j.torqueCmd = undefined } break }
        case 'dcmotor': { const j = w.joints.get(p.joint); if (!j) break; const U = Math.max(-p.Um, Math.min(p.Um, I(0))), om = w.jointSpeed(p.joint), L = Math.max(1e-5, +p.L); s.i = ((s.i ?? 0) + dt / L * (U - p.K * om)) / (1 + dt * p.R / L); const T = p.K * s.i; j.cmd = Math.sign(T) * 3000; j.torqueCmd = Math.abs(T); o[0] = s.i; o[1] = om * 30 / Math.PI; break }
        case 'cyl': { const j = w.joints.get(p.joint); if (j) j.cmd = Math.max(0, Math.min(1, I(0))); break }
        case 'brake': { const j = w.joints.get(p.joint); if (j) j.brake = hi(I(0)); break }
        case 'switch': { const on = hi(I(0)) !== !!p.inv; if (s.on !== on) { s.on = on; w.setJointEnabled(p.joint, on) } break }
        case 'thrust': if (b) { const u = I(0) * (+p.F || 0); s.u = u; if (u) { const a = b.getAngle() + (p.dir ?? 90) * Math.PI / 180; b.applyForce(new Vec2(Math.cos(a) * u, Math.sin(a) * u), b.getWorldPoint(new Vec2(p.lx ?? 0, p.ly ?? 0)), true) } } break
        case 'magnet': {
          s.on = hi(I(0)); if (s.hold && !this.held(s.hold)) s.hold = null
          if (!b || !s.on) { if (s.hold) { w.world.destroyJoint(s.hold.j); s.hold = null } break }
          const q = b.getWorldPoint(new Vec2(p.lx ?? 0, p.ly ?? 0)), R = +p.range || 1.5, Fm = +p.F || 500
          if (s.hold) { const f = s.hold.j.getReactionForce(1 / dt).length(); if (f <= Fm) break;; w.world.destroyJoint(s.hold.j); s.hold = null; s.cool = 0.3 }
          s.cool = (s.cool ?? 0) - dt; if (s.cool > 0) break
          for (const x of w.bodies.values()) {
            if (x === rb || !x.body.isDynamic() || x.doc.material !== 'steel') continue
            const c = x.body.getWorldCenter(), dx = q.x - c.x, dy = q.y - c.y, d = Math.hypot(dx, dy); if (d > R || d < 1e-3) continue
            const F = Fm / (1 + (d / (R * 0.3)) ** 2), f = new Vec2(dx / d * F, dy / d * F); x.body.applyForce(f, c, true); b.applyForce(new Vec2(-f.x, -f.y), q, true)
            // 贴合后吸住：用焊接约束表示静吸附，拉脱力超过最大吸力即松开
            let touch = 0; for (let e = b.getContactList(); e; e = e.next) if (e.other === x.body && e.contact.isTouching()) touch = 1
            const va = b.getLinearVelocityFromWorldPoint(c), vb = x.body.getLinearVelocity()
            if (touch && Math.hypot(va.x - vb.x, va.y - vb.y) < 1.5) { s.hold = { j: w.world.createJoint(new WeldJoint({ collideConnected: true }, b, x.body, q)) }; break }
          }
          break
        }
        case 'conveyor': if (rb) { const v = I(0) * (+p.v || 1); if (rb.doc.surface !== v) { rb.doc = { ...rb.doc, surface: v || undefined }; for (let c = b!.getContactList(); c; c = c.next) c.other?.setAwake(true) } } break
        case 'collider': { const on = hi(I(0)); if (s.on !== on) { s.on = on; w.setCollide(p.body, on) } break }
        case 'spawner': {
          const x = hi(I(0)); if (x && !s.p && (s.n ?? 0) < (+p.max || 200) && p.items?.length) { const it = p.items[(s.n ?? 0) % p.items.length]; w.spawn({ ...it, id: w.newId('sp'), x: p.x, y: p.y }); s.n = (s.n ?? 0) + 1 } s.p = x; o[0] = s.n ?? 0; break
        }
        case 'remover': { let n = 0; for (const [id, x] of [...w.bodies]) { const c = x.body.getPosition(); if (!x.doc.fixed && id.includes('~') && Math.abs(c.x - p.x) < p.w / 2 && Math.abs(c.y - p.y) < p.h / 2) { w.despawn(id); n++ } } s.n = (s.n ?? 0) + n; o[0] = s.n; break }
        case 'scope': if (w.steps % 2 === 0) { const L = this.scope[r.n.id] ??= []; if (L.length < 4000) L.push([t, I(0), I(1), I(2), I(3)]) } break
      }
      for (let i = 0; i < o.length; i++) if (!Number.isFinite(o[i])) o[i] = 0
    }
  }
}
