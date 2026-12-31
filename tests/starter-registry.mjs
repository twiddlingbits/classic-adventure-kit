// npm must install this build, even if its version matches a published package.
// Run the loopback registry separately from the synchronous npm test commands.
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { parentPort, workerData } from 'node:worker_threads'

const { manifest, archive } = workerData
const { name, version } = manifest
const server = createServer(({ url }, response) => {
  if (url === '/kit.tgz') return response.end(readFileSync(archive))
  if (url !== '/' + name) return response.writeHead(404).end()
  const dist = { tarball: 'http://127.0.0.1:' + server.address().port + '/kit.tgz' }
  response.setHeader('Content-Type', 'application/json')
  response.end(JSON.stringify({ name, 'dist-tags': { latest: version },
    versions: { [version]: { ...manifest, dist } } }))
})
server.listen(0, '127.0.0.1', () => parentPort.postMessage('http://127.0.0.1:' + server.address().port))
