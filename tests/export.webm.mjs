// Minimal EBML inspection for the WebM produced by Chromium MediaRecorder.
// Browser decoding is tested separately; parsing a container alone is not validation.
export function inspectWebM(buffer) {
  function vint(at, id = false) { let n = 1, mask = 128; while (!(buffer[at] & mask) && n < 8) { n++; mask >>= 1 } let value = id ? buffer[at] : buffer[at] & (mask - 1); let unknown = !id && value === mask - 1; for (let i = 1; i < n; i++) { value = value * 256 + buffer[at + i]; unknown &&= buffer[at + i] === 255 } return { n, value, unknown } }
  function elements(start, end) { const list = []; for (let at = start; at < end;) { const id = vint(at, true), size = vint(at + id.n), from = at + id.n + size.n, to = size.unknown ? end : Math.min(end, from + size.value); if (!(to > at)) throw new Error('Invalid EBML element'); list.push({ id: id.value, from, to }); at = to } return list }
  const uint = e => { let n = 0; for (let i = e.from; i < e.to; i++) n = n * 256 + buffer[i]; return n }
  const str = e => buffer.subarray(e.from, e.to).toString('utf8')
  const segment = elements(0, buffer.length).find(e => e.id === 0x18538067); if (!segment) throw new Error('No WebM segment')
  const children = elements(segment.from, segment.to), tracks = [], blocks = []
  const info = children.find(e => e.id === 0x1549a966), scaleElement = info && elements(info.from, info.to).find(e => e.id === 0x2ad7b1), scale = scaleElement ? uint(scaleElement) / 1e9 : .001
  const trackRoot = children.find(e => e.id === 0x1654ae6b)
  for (const entry of elements(trackRoot.from, trackRoot.to).filter(e => e.id === 0xae)) {
    const items = elements(entry.from, entry.to), value = id => { const e = items.find(e => e.id === id); return e && uint(e) }, codec = items.find(e => e.id === 0x86), video = items.find(e => e.id === 0xe0)
    const dimensions = video ? elements(video.from, video.to) : []
    tracks.push({ number: value(0xd7), type: value(0x83), codec: codec && str(codec), width: dimensions.find(e => e.id === 0xb0) && uint(dimensions.find(e => e.id === 0xb0)), height: dimensions.find(e => e.id === 0xba) && uint(dimensions.find(e => e.id === 0xba)) })
  }
  function scanCluster(cluster) {
    const items = elements(cluster.from, cluster.to), timestamp = uint(items.find(e => e.id === 0xe7))
    for (const item of items) {
      // Live WebM clusters may have unknown sizes, terminated by a sibling Cluster ID.
      if (item.id === 0x1f43b675) { scanCluster(item); continue }
      const block = item.id === 0xa3 ? item : item.id === 0xa0 ? elements(item.from, item.to).find(e => e.id === 0xa1) : null
      if (!block) continue
      const track = vint(block.from), time = (timestamp + buffer.readInt16BE(block.from + track.n)) * scale
      blocks.push({ track: track.value, time, bytes: block.to - block.from })
    }
  }
  for (const cluster of children.filter(e => e.id === 0x1f43b675)) scanCluster(cluster)
  return { tracks, timing: tracks.map(track => { const times = blocks.filter(b => b.track === track.number).map(b => b.time); return { track: track.number, frames: times.length, first: Math.min(...times), last: Math.max(...times), effectiveFps: (times.length - 1) / (Math.max(...times) - Math.min(...times)) } }) }
}
