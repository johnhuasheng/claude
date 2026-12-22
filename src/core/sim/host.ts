/** SimHost：接收消息、推进世界、产出快照。Worker 与主线程回退模式共用。 */
import type { SceneDoc } from '../model'
import { registerMaterial, type Material } from '../materials'
import { SimWorld, type Patch, type SimEvent } from './world'

export type Msg =
  | { t: 'load'; doc: SceneDoc; mats: Material[] }
  | { t: 'patch'; patch: Patch; mats?: Material[] }
  | { t: 'tick'; dt: number; want: Want }
  | { t: 'step'; n: number; want: Want }
  | { t: 'grab'; id: string; x: number; y: number } | { t: 'gmove'; x: number; y: number } | { t: 'gend' }
  | { t: 'probe'; ids: string[] } | { t: 'keys'; keys: string[] } | { t: 'ui'; id: string; v: number }
  | { t: 'teleport'; list: { id: string; x: number; y: number; a: number; vx?: number; vy?: number; w?: number }[] }
export interface Want { contacts: boolean; auto: boolean }
export interface Snap {
  gen: number; t: number; steps: number; ver: number; order?: string[]; poses: Float32Array; contacts?: Float32Array
  jf: Record<string, [number, number, number]>; joints: number; values: Record<string, number[]>; scope: Record<string, number[][]>
  samples: number[][]; probes: string[]; events: SimEvent[]; fluid: { n: number; p: Float32Array; k: Uint8Array; drained: number; ms: number } | null
  ms: number; rate: number; iter: number; energy: number; asleep: number; pressed: number
}
export class SimHost {
  w: SimWorld | null = null; private acc = 0; private ver = -1; private ms = 0; private rate = 1; private over = 0; private gen = 0
  handle(m: Msg): Snap | null {
    if (m.t === 'load') {
      m.mats.forEach(registerMaterial); const pr = this.w?.probes ?? [], k = this.w?.logic.keys
      this.w = new SimWorld(m.doc); this.w.probes = pr; if (k) this.w.logic.keys = k; this.acc = 0; this.ver = -1; this.rate = 1; this.over = 0; this.gen++; return null
    }
    const w = this.w; if (!w) return null
    switch (m.t) {
      case 'patch': m.mats?.forEach(registerMaterial); w.apply(m.patch); return null
      case 'grab': w.grab(m.id, m.x, m.y); return null
      case 'gmove': w.grabMove(m.x, m.y); return null
      case 'gend': w.release(); return null
      case 'probe': w.probes = m.ids; w.samples = []; return null
      case 'keys': w.logic.keys = new Set(m.keys); return null
      case 'ui': w.logic.ui.set(m.id, m.v); return null
      case 'teleport': w.teleport(m.list); return null
      case 'step': for (let i = 0; i < m.n; i++) w.step(); return this.snap(m.want)
      case 'tick': {
        const dt = Math.min(m.dt, 0.1), ts = w.doc.settings.timeScale; this.acc += dt * ts
        const h = w.dt, need = Math.floor(this.acc / h + 1e-9), t0 = performance.now(); let n = 0
        while (n < need) { w.step(); n++; if (performance.now() - t0 > 28) break }
        const el = performance.now() - t0; this.ms += ((n ? el / n : this.ms) - this.ms) * 0.1
        this.acc = n < need ? 0 : this.acc - n * h // 计算跟不上时丢弃欠账，仿真变慢但不失真
        if (need) this.rate += (n / need - this.rate) * 0.08
        // 动态性能调节：持续超预算时降低求解迭代，恢复后逐步回升
        if (m.want.auto) { this.over += n < need ? 1 : -0.2; if (this.over > 20) { w.iterScale = Math.max(0.4, w.iterScale - 0.1); this.over = 0 } else if (this.over < -20) { w.iterScale = Math.min(1, w.iterScale + 0.1); this.over = 0 } } else w.iterScale = 1
        return this.snap(m.want)
      }
    }
    return null
  }
  snap(want: Want): Snap {
    const w = this.w!; const s: Snap = {
      gen: this.gen, t: w.t, steps: w.steps, ver: w.version, poses: w.poses(), jf: w.jointForces(), joints: w.joints.size, values: w.logic.values(), scope: w.logic.scope,
      samples: w.samples, probes: w.probes, events: w.events, fluid: w.fluid.n ? { ...w.fluid.snapshot(), drained: w.fluid.drained, ms: w.fluid.ms } : null,
      ms: this.ms, rate: this.rate, iter: w.iterScale, energy: w.energy(), asleep: 0, pressed: w.logic.keys.size,
    }
    if (this.ver !== w.version) { s.order = w.order.slice(); this.ver = w.version }
    if (want.contacts) s.contacts = w.contacts()
    w.samples = []; w.events = []; w.logic.scope = {}
    return s
  }
}
