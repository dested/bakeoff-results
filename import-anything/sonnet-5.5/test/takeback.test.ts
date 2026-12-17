// Taking an import back when the same people have been mentioned since.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Workspace } from '../server/workspace.ts'

const list = (...rows: string[]) => new TextEncoder().encode(['Name,Email,Balance', ...rows].join('\n'))
const first = () => list('Ann Ash,a@x.example,1.00', 'Bo Bee,b@x.example,2.00')
const names = (ws: Workspace) => ws.book.list().map((c) => `${c.name} ${c.owesCents}`)

test('the same file twice, then the first is taken back: whoever it brought in is gone', () => {
  const ws = new Workspace()
  const a = ws.create('a', first())
  ws.commit(a.id)
  const b = ws.create('b', first())
  assert.deepEqual(ws.commit(b.id), { added: 0, changed: 0, waiting: 0 })
  assert.equal(ws.undoPreview(a.id).removed, 2)
  assert.equal(ws.undo(a.id).removed, 2)
  assert.deepEqual(names(ws), [])
  // the second copy can bring them in again
  assert.deepEqual(ws.commit(b.id), { added: 2, changed: 0, waiting: 0 })
})

test('the same file twice, then the second is taken back: nothing changes', () => {
  const ws = new Workspace()
  const a = ws.create('a', first())
  ws.commit(a.id)
  const b = ws.create('b', first())
  ws.commit(b.id)
  assert.deepEqual(ws.undo(b.id), { removed: 0, restored: 0, customers: 2 })
  assert.deepEqual(names(ws), ['Ann Ash 100', 'Bo Bee 200'])
})

test('somebody a newer list really did change stays when the older list is taken back', () => {
  const ws = new Workspace()
  const a = ws.create('a', first())
  ws.commit(a.id)
  const b = ws.create('b', list('Ann Ash,a@x.example,9.00'))
  assert.deepEqual(ws.commit(b.id), { added: 0, changed: 1, waiting: 0 })
  ws.undo(a.id)
  assert.deepEqual(names(ws), ['Ann Ash 900'])
  ws.undo(b.id)
  assert.deepEqual(names(ws), [])
})
