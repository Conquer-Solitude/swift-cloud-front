import { cpSync } from 'node:fs'
import { join, resolve } from 'node:path'
import vue from '@vitejs/plugin-vue'
import { defineConfig, type ProxyOptions } from 'vite'

const backend = process.env.SWIFTCLOUD_DEV_TARGET || 'http://localhost:8080'

// Netty 会核对写请求和 WebSocket 握手的 Origin。仅转换来自当前本机页面的请求。
const proxy: ProxyOptions = {
  target: backend,
  changeOrigin: true,
  ws: true,
  configure(server) {
    function forwardOrigin(outgoing: import('node:http').ClientRequest, request: import('node:http').IncomingMessage) {
      const { host, origin } = request.headers
      if (host && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host) && origin === 'http://' + host) {
        outgoing.setHeader('Origin', new URL(backend).origin)
      }
    }
    server.on('proxyReq', forwardOrigin)
    server.on('proxyReqWs', forwardOrigin)
  },
}

export default defineConfig({
  plugins: [vue(), {
    name: 'local-pdf-assets',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (req.url?.startsWith('/pdfjs/')) req.url = req.url.replace('/pdfjs/', '/node_modules/pdfjs-dist/')
        next()
      })
    },
    writeBundle(options) {
      for (const folder of ['cmaps', 'standard_fonts', 'wasm']) {
        cpSync(resolve(import.meta.dirname, 'node_modules/pdfjs-dist', folder), join(options.dir!, 'pdfjs', folder), { recursive: true })
      }
    },
  }],
  server: {
    proxy: {
      '/api/v1/': proxy,
      '/ws/nftp': proxy,
    },
  },
})
