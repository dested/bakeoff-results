// The journal: one line per thing that happened, on disk before anybody acts on it.
// Lines are appended in batches and each batch is fsync'd (group commit), so a record whose
// promise has resolved survives kill -9 and a power cut. A torn last line is cut off on start.
import fs from 'node:fs'
import path from 'node:path'

/** For testing only: pretend every sync to disk takes this much longer. */
const SLOW_DISK_MS = Number(process.env.PINWHEEL_TEST_SLOW_DISK_MS || 0)

export function openJournal(file) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  /** Everything that was whole on disk. */
  const records = []
  if (fs.existsSync(file)) {
    const buf = fs.readFileSync(file)
    let good = 0
    let start = 0
    while (start < buf.length) {
      const nl = buf.indexOf(10, start)
      if (nl < 0) break // torn tail: no newline, never acknowledged
      const line = buf.toString('utf8', start, nl)
      start = nl + 1
      if (line.trim() === '') { good = start; continue }
      try {
        records.push(JSON.parse(line))
        good = start
      } catch {
        // A broken line in the middle can only be a torn write that was followed by a restart.
        // It was never acknowledged, so nothing was built on it.
        good = start
      }
    }
    if (good < buf.length) fs.truncateSync(file, good)
  }
  const fd = fs.openSync(file, 'a')
  // Make the file's existence durable too.
  try {
    const dfd = fs.openSync(path.dirname(file), 'r')
    fs.fsyncSync(dfd)
    fs.closeSync(dfd)
  } catch {}

  let queue = []
  let flushing = false
  let closed = false
  let written = records.length

  async function flush() {
    if (flushing) return
    flushing = true
    while (queue.length && !closed) {
      const batch = queue
      queue = []
      const data = batch.map((b) => b.line).join('')
      try {
        await new Promise((res, rej) => fs.write(fd, data, (e) => (e ? rej(e) : res())))
        await new Promise((res, rej) => fs.fdatasync(fd, (e) => (e ? rej(e) : res())))
        if (SLOW_DISK_MS) await new Promise((res) => setTimeout(res, SLOW_DISK_MS))
        written += batch.length
        for (const b of batch) b.resolve()
      } catch (e) {
        for (const b of batch) b.reject(e)
      }
    }
    flushing = false
    if (closed) shut()
  }
  // Never close the file under a write that is still on its way: the number could be given to
  // another file, and the line would land there.
  let shutDone = false
  function shut() {
    if (shutDone) return
    shutDone = true
    try { fs.closeSync(fd) } catch {}
  }

  return {
    records,
    count: () => written,
    /** Resolves once the record is safely on disk. */
    append(rec) {
      if (closed) return new Promise(() => {})
      return new Promise((resolve, reject) => {
        queue.push({ line: JSON.stringify(rec) + '\n', resolve, reject })
        void flush()
      })
    },
    close() {
      closed = true
      if (!flushing) shut()
    },
  }
}
