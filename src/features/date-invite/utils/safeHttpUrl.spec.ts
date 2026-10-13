import { describe, expect, it } from 'vitest'
import { safeHttpUrl } from './safeHttpUrl'

describe('safeHttpUrl', () => {
  it('接受 http 與 https', () => {
    expect(safeHttpUrl('https://maps.google.com/?q=a')).toBe('https://maps.google.com/?q=a')
    expect(safeHttpUrl('http://example.com/')).toBe('http://example.com/')
  })

  it('拒絕 javascript:、data:、vbscript: 與大小寫／空白變形', () => {
    expect(safeHttpUrl('javascript:alert(1)')).toBeUndefined()
    expect(safeHttpUrl('  JavaScript:alert(1)')).toBeUndefined()
    expect(safeHttpUrl('data:text/html,<script>1</script>')).toBeUndefined()
    expect(safeHttpUrl('vbscript:x')).toBeUndefined()
  })

  it('拒絕空值與無法解析的字串', () => {
    expect(safeHttpUrl(null)).toBeUndefined()
    expect(safeHttpUrl(undefined)).toBeUndefined()
    expect(safeHttpUrl('')).toBeUndefined()
    expect(safeHttpUrl('not a url')).toBeUndefined()
  })
})
