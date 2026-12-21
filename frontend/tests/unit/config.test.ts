import { describe, expect, it } from 'vitest'
import { readConfig } from '../../src/config'

describe('runtime configuration', () => {
  it('CUF-20 enables demo mode only when VITE_DEMO_MODE is true outside production', () => {
    expect(readConfig({ MODE: 'development', VITE_DEMO_MODE: 'true', VITE_API_BASE_URL: '/api' })).toEqual({
      apiBaseUrl: '/api',
      demoMode: true,
    })
    expect(readConfig({ MODE: 'demo', VITE_DEMO_MODE: 'true' })).toEqual({
      apiBaseUrl: '/api',
      demoMode: true,
    })
    expect(readConfig({ MODE: 'development', VITE_DEMO_MODE: 'false' }).demoMode).toBe(false)
    expect(readConfig({ MODE: 'development' }).demoMode).toBe(false)
  })

  it('CUF-21 keeps demo mode off in production even if the flag is set, and normalizes the API base', () => {
    expect(readConfig({ MODE: 'production', VITE_DEMO_MODE: 'true' })).toEqual({
      apiBaseUrl: '/api',
      demoMode: false,
    })
    expect(
      readConfig({
        MODE: 'production',
        VITE_DEMO_MODE: 'true',
        VITE_API_BASE_URL: ' https://api.example.com/api/ ',
      }),
    ).toEqual({
      apiBaseUrl: 'https://api.example.com/api',
      demoMode: false,
    })
    expect(readConfig({ MODE: 'production', VITE_API_BASE_URL: '   ' }).apiBaseUrl).toBe('/api')
  })
})
