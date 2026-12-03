import { describe, expect, it } from 'vitest'

import freeSpec from '../../../defillama-openapi-free.json'
import proSpec from '../../../defillama-openapi-pro.json'
import { freeToProPaths, toPlanAnchor } from './plan-anchor'

const paths = freeToProPaths(freeSpec, proSpec)

describe('plan-anchor', () => {
  it('maps every free path the pro spec serves to its pro path, whichever prefix pro-api gives it', () => {
    expect(paths.get('/protocols')).toBe('/api/protocols')
    expect(paths.get('/prices/current/{coins}')).toBe('/coins/prices/current/{coins}')
    expect(paths.get('/stablecoins')).toBe('/stablecoins/stablecoins')
    expect(paths.get('/pools')).toBe('/yields/v1/pools')
    expect(paths.get('/chart/{pool}')).toBe('/yields/v1/chart/{pool}')
    expect(paths.get('/chart/{coins}')).toBe('/coins/chart/{coins}')
    expect(paths.size).toBe(Object.keys(freeSpec.paths).length)
  })

  it('points a free link at the pro path for a visitor with a key', () => {
    expect(toPlanAnchor('#tag/tvl/GET/protocols', paths, true)).toBe('#tag/tvl/GET/api/protocols')
    expect(toPlanAnchor('#tag/fees-and-revenue/GET/overview/fees/{chain}', paths, true)).toBe(
      '#tag/fees-and-revenue/GET/api/overview/fees/{chain}',
    )
    expect(toPlanAnchor('#tag/tvl/GET/protocol/%7Bprotocol%7D', paths, true)).toBe(
      '#tag/tvl/GET/api/protocol/{protocol}',
    )
  })

  it('points a pro link at the free path for a visitor without a key', () => {
    expect(toPlanAnchor('#tag/tvl/GET/api/protocols', paths, false)).toBe('#tag/tvl/GET/protocols')
    expect(toPlanAnchor('#tag/stablecoins/GET/stablecoins/stablecoins', paths, false)).toBe(
      '#tag/stablecoins/GET/stablecoins',
    )
  })

  it('leaves a link that already matches the rendered document', () => {
    expect(toPlanAnchor('#tag/tvl/GET/protocols', paths, false)).toBe('#tag/tvl/GET/protocols')
    expect(toPlanAnchor('#tag/tvl/GET/api/protocols', paths, true)).toBe('#tag/tvl/GET/api/protocols')
  })

  it('leaves API-plan-only endpoints, tags, description links and malformed escapes alone', () => {
    for (const hash of [
      '#tag/main-page/GET/api/raises',
      '#tag/dimensions/GET/api/v2/metrics/{metric}',
      '#tag/tvl',
      '#description/introduction',
      '',
      '#tag/tvl/GET/%E0%A4%A',
    ]) {
      expect(toPlanAnchor(hash, paths, true)).toBe(hash)
      expect(toPlanAnchor(hash, paths, false)).toBe(hash)
    }
  })
})
