import assert from 'node:assert/strict'
import test from 'node:test'
import { captureCount, geometry, layouts } from '../src/strip/layouts.ts'

for (const layout of layouts) {
  test(layout + ' prints exactly the captured frames by default', () => {
    const count = captureCount(layout)
    assert.equal(count, layout === 'Polaroid' ? 1 : layout === 'Mini' ? 3 : 4)
    for (const people of [1, 2]) {
      const { slots } = geometry({ layout, favorite: 0, omit: 3 }, people, 80)
      assert.deepEqual(slots, Array.from({ length: count * people }, (_, i) => i))
    }
  })

  test(layout + ' fits the page and keeps matching poses adjacent', () => {
    for (const participants of [1, 2]) {
      for (const margin of [48, 80, 120]) {
        const p = geometry({ layout, favorite: 2, omit: 1 }, participants, margin)
        const poses = layout === 'Mini' ? [0, 2, 3] : layout === 'Polaroid' ? [2] : [0, 1, 2, 3]
        assert.deepEqual(p.slots, participants === 1 ? poses : poses.flatMap(i => [2 * i, 2 * i + 1]))
        assert.equal(p.columns % participants, 0)
        assert.equal(p.rows * p.columns, p.slots.length)
        assert.ok(p.left >= margin && p.width >= p.left + p.columns * p.w + (p.columns - 1) * p.gap)
        assert.ok(p.height - p.bottom >= 160)
        assert.ok(p.w > 0 && p.h > 0)
        if (layout === 'Story') assert.equal(p.width / p.height, 9 / 16)
        if (layout === 'Polaroid') assert.equal(p.w, p.h)
        if (layout === 'Strip' && participants === 1) assert.equal(p.width / p.height, 1 / 3)
      }
    }
  })
}
