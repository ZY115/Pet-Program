/**
 * 本地预览管理后台：npm run admin  →  http://localhost:5180
 * 纯静态文件，无第三方依赖；正式部署可直接把 admin/ 目录放到任意静态托管。
 */
const http = require('http')
const fs = require('fs')
const path = require('path')

const root = path.resolve(__dirname, '../admin')
const port = Number(process.env.PORT) || 5180
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' }

http
  .createServer((req, res) => {
    const urlPath = decodeURIComponent(req.url.split('?')[0])
    const file = path.normalize(path.join(root, urlPath === '/' ? 'index.html' : urlPath))
    if (!file.startsWith(root)) {
      res.writeHead(403).end()
      return
    }
    fs.readFile(file, (err, buf) => {
      if (err) {
        res.writeHead(404).end('Not found')
        return
      }
      res.writeHead(200, { 'Content-Type': (TYPES[path.extname(file)] || 'application/octet-stream') + '; charset=utf-8' })
      res.end(buf)
    })
  })
  .listen(port, '127.0.0.1', () => console.log(`管理后台：http://localhost:${port}`))
