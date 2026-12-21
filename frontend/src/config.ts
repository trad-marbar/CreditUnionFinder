export interface AppConfig {
  apiBaseUrl: string
  demoMode: boolean
}

type EnvLike = {
  MODE?: string
  VITE_API_BASE_URL?: string
  VITE_DEMO_MODE?: string
}

export function readConfig(env: EnvLike): AppConfig {
  const rawBaseUrl = env.VITE_API_BASE_URL?.trim() ?? ''
  const apiBaseUrl = (rawBaseUrl || '/api').replace(/\/+$/, '')
  const demoMode = env.VITE_DEMO_MODE === 'true' && env.MODE !== 'production'

  return { apiBaseUrl, demoMode }
}
