import { describe, expect, it } from 'vitest'
import {
  buildVibratePattern,
  REST_ALERT_GAP_MS,
  REST_ALERT_ON_MS,
  REST_ALERT_REPEAT,
  REST_ALERT_ROUND_MS,
} from './restAlertPattern'

describe('restAlertPattern', () => {
  it('建立與音效一致的固定輪數雙脈衝 pattern', () => {
    const pattern = buildVibratePattern()

    expect(REST_ALERT_ROUND_MS).toBe(REST_ALERT_ON_MS * 2 + REST_ALERT_GAP_MS)
    expect(pattern).toHaveLength(REST_ALERT_REPEAT * 3)
    expect(pattern.slice(0, 6)).toEqual([
      REST_ALERT_ON_MS,
      REST_ALERT_GAP_MS,
      REST_ALERT_ON_MS,
      REST_ALERT_ON_MS,
      REST_ALERT_GAP_MS,
      REST_ALERT_ON_MS,
    ])
  })
})
