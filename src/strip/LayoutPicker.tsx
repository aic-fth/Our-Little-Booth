import { captureCount, layouts, type Layout } from './layouts'

type Props = { layout: Layout; pair: boolean; select: (layout: Layout) => void; disabled?: boolean; available?: number }

export function LayoutPicker({ layout, select, disabled, available = 4 }: Props) {
  return (
    <fieldset className="layout-picker" disabled={disabled}>
      <legend className="sr-only">Print layout</legend>
      {layouts.filter(item => item !== 'Story' && item !== 'Film').map(item => {
        const n = item === 'Grid' ? 2 : 1
        const count = captureCount(item)
        return (
          <label key={item}>
            <input type="radio" name="layout" disabled={count > available} value={item} checked={layout === item} onChange={() => select(item)} />
            <span aria-hidden="true" className="layout-glyph" data-shape={item}
              style={{ gridTemplateColumns: `repeat(${n},1fr)` }}>
              {Array.from({ length: count }, (_, i) => <i key={i} />)}
            </span>
            {item}
          </label>
        )
      })}
    </fieldset>
  )
}
