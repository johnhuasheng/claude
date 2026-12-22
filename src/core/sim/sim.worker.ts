import { SimHost, type Msg } from './host'
const h = new SimHost()
self.onmessage = (e: MessageEvent<Msg>) => {
  try {
    const s = h.handle(e.data)
    if (s) (self as any).postMessage(s, [s.poses.buffer, ...(s.contacts ? [s.contacts.buffer] : []), ...(s.fluid ? [s.fluid.p.buffer, s.fluid.k.buffer] : [])])
  } catch (err) { (self as any).postMessage({ error: (err as Error).message, stack: (err as Error).stack }) }
}
