import { createServer, preview } from 'vite'

for (const [index, name] of ['admin', 'company', 'agency'].entries()) {
  const port = 3000 + index
  const options = { build: { outDir: 'build' }, root: 'apps/' + name, server: { port, strictPort: true }, preview: { port: port + 1000, strictPort: true } }
  const production = process.argv[2] === 'preview'
  const server = production ? await preview(options) : await createServer(options)
  if (!production) await server.listen()
  server.printUrls()
}