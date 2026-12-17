// Independent teaching model. No network calls or production code.
import test from 'node:test'
import assert from 'node:assert/strict'

function inbox() {
  const tenants = new Map()
  return function apply(workspace, key, event) {
    if (!tenants.has(workspace)) tenants.set(workspace, new Map())
    const records = tenants.get(workspace)
    const state = records.get(key)
    if (event === 'enqueue' && !state) records.set(key, 'queued')
    if (event === 'ack' && state === 'queued') records.set(key, 'accepted')
    if (event === 'receipt' && state === 'accepted') records.set(key, 'delivered')
    return records.get(key)
  }
}
test('acceptance is separate from delivery', () => {
  const apply = inbox()
  assert.equal(apply('A', 1, 'enqueue'), 'queued')
  assert.equal(apply('A', 1, 'ack'), 'accepted')
  assert.equal(apply('A', 1, 'receipt'), 'delivered')
  assert.equal(apply('A', 1, 'ack'), 'delivered')
  assert.equal(apply('A', 1, 'enqueue'), 'delivered')
})
test('identical keys are scoped to one workspace', () => {
  const apply = inbox()
  apply('A', 1, 'enqueue')
  assert.equal(apply('B', 1, 'ack'), undefined)
  assert.equal(apply('B', 1, 'enqueue'), 'queued')
  assert.equal(apply('A', 1, 'ack'), 'accepted')
  assert.equal(apply('B', 1, 'read'), 'queued')
})
