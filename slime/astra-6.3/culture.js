export const WIDTH = 2304,
  HEIGHT = 1296,
  POPULATION = 1769472

// Each checkpoint record is an individual, with a 16-bit position on
// each axis, an 8-bit angle and an 8-bit phenotype. Species are interleaved
// in workgroup-sized blocks. The remaining four planes are chemical densities.
export function resume(gpu, sim, data) {
  const { w, h, count } = sim
  const words = new Uint16Array(data)
  const bytes = new Uint8Array(data)
  const particles = new Float32Array(4 * count)
  for (let i = 0; i < count; i++) {
    particles[i * 4] = (words[3 * i] * w) / 65536
    particles[i * 4 + 1] = (words[3 * i + 1] * h) / 65536
    particles[i * 4 + 2] = (bytes[6 * i + 4] + 0.5) * ((2 * Math.PI) / 256)
    particles[i * 4 + 3] = ((i >> 7) % 3) + (bytes[6 * i + 5] + 0.5) / 256
  }
  const field = new Uint16Array(w * h * 4)
  const stride = WIDTH / w
  const lut = new Uint16Array(256)
  for (let channel = 0; channel < 4; channel++) {
    for (let k = 1; k < 256; k++) {
      const v = (k / (channel === 3 ? 40 : 30)) ** 2
      const e = Math.floor(Math.log2(v))
      lut[k] = Math.round((e + 14 + v / 2 ** e) * 1024)
    }
    const start = POPULATION * 6 + WIDTH * HEIGHT * channel
    for (let y = 0; y < h; y++) {
      const row = start + y * stride * WIDTH
      for (let x = 0; x < w; x++) field[4 * (y * w + x) + channel] = lut[bytes[row + x * stride]]
    }
  }
  const queue = gpu.device.queue
  queue.writeBuffer(sim.agents, 0, particles)
  queue.writeTexture({ texture: sim.fields[0] }, field, { bytesPerRow: w * 8 }, [w, h])
}
