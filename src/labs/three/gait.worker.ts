import { Sim3, init3 } from './phys3'
import { evalGait, type Gait } from './scenes3'
const ok = init3(); onmessage = async (e: MessageEvent<{ i: number; g: Gait; T: number }>) => { await ok; postMessage({ i: e.data.i, f: evalGait(Sim3, e.data.g, e.data.T) }) }
