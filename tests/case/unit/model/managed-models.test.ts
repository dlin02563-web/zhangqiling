import { describe, expect, it } from 'vitest'

import { officialUrl } from '../../../../src/shared/appPreferences'
import { parseManagedModels } from '../../../../src/shared/managedModels'

const rates = { input: '2.000000000000', cachedInput: null, output: '4.000000000000' }

const managedModel = (overrides?: Record<string, unknown>) => ({
  id: '2008',
  kind: 'managed',
  label: 'Fixture DeepSeek',
  description: null,
  capabilities: ['text'],
  iconUrl: officialUrl('domestic', '/llm/guanzhang.png'),
  pricing: { discountRate: '1', allDay: { reference: rates, sale: rates } },
  ...overrides
})

describe('parseManagedModels visionRelay', () => {
  it('keeps visionRelay=true without adding a vision capability', () => {
    const [model] = parseManagedModels({
      protocolVersion: 1,
      models: [managedModel({ visionRelay: true })]
    })
    expect(model.visionRelay).toBe(true)
    expect(model.capabilities).toEqual(['text'])
  })

  it('omits visionRelay when the catalog does not flag it', () => {
    const [model] = parseManagedModels({ protocolVersion: 1, models: [managedModel()] })
    expect(model).not.toHaveProperty('visionRelay')
  })

  it('ignores non-boolean visionRelay values', () => {
    const [model] = parseManagedModels({
      protocolVersion: 1,
      models: [managedModel({ visionRelay: 'yes' })]
    })
    expect(model).not.toHaveProperty('visionRelay')
  })
})
