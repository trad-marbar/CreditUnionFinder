import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import { handleDirectoryRequest, handleFacetsRequest } from './directory-handler'

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
}

function endpointPath(apiBaseUrl: string, leaf: string): string {
  let base = apiBaseUrl.trim()
  if (/^https?:\/\//i.test(base)) {
    base = new URL(base).pathname
  }
  return `${base.replace(/\/+$/, '')}/v1/${leaf}`
}

export function directoryDemoPlugin(apiBaseUrl: string, delayMs = 350): Plugin {
  const listPath = endpointPath(apiBaseUrl, 'credit-unions')
  const facetsPath = endpointPath(apiBaseUrl, 'facets')

  const middleware = (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    if (!req.url) {
      next()
      return
    }
    const url = new URL(req.url, 'http://localhost')
    if (url.pathname !== listPath && url.pathname !== facetsPath) {
      next()
      return
    }

    res.setHeader('Content-Type', JSON_HEADERS['Content-Type'])
    res.setHeader('Cache-Control', JSON_HEADERS['Cache-Control'])

    if (req.method !== 'GET') {
      res.statusCode = 405
      res.setHeader('Allow', 'GET')
      res.end(
        JSON.stringify({
          error: {
            code: 'METHOD_NOT_ALLOWED',
            message: 'The demo directory endpoint accepts GET only.',
            details: {},
          },
        }),
      )
      return
    }

    const response = url.pathname === listPath ? handleDirectoryRequest(url) : handleFacetsRequest()
    const timer = setTimeout(() => {
      if (res.writableEnded || res.destroyed) return
      res.statusCode = response.status
      res.end(JSON.stringify(response.body))
    }, delayMs)
    res.on('close', () => clearTimeout(timer))
  }

  return {
    name: 'credit-union-directory-demo-api',
    configureServer(server) {
      server.middlewares.use(middleware)
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware)
    },
  }
}
