import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { profiles } from './client.js';

export function createDemoServer() {
  const server = createServer({ maxHeaderSize: 4096, keepAliveTimeout: 250, requestTimeout: 2000 }, (req, res) => {
    req.on('error', () => res.destroy());
    function send(code, status) {
      res.writeHead(code, { 'Content-Type': 'application/json', Connection: 'close' });
      res.end(JSON.stringify({ status }));
    }
    if (req.method !== 'POST' || req.url !== '/v1/login') return send(404, 'rejected');
    const length = req.headers['content-length'] ?? '';
    if (req.headers['content-type'] !== 'application/json' || !/^[1-9][0-9]?$/.test(length)) {
      return send(400, 'rejected');
    }
    const chunks = [];
    let count = 0;
    req.on('data', (chunk) => {
      count += chunk.length;
      if (count > Number(length)) req.destroy();
      else chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const obj = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (!obj || Object.keys(obj).length !== 1 || !Object.hasOwn(obj, 'profile') || !profiles.includes(obj.profile)) {
          return send(400, 'rejected');
        }
        return send(200, obj.profile === 'demo-ok' ? 'demo_ok' : 'demo_manual');
      } catch { return send(400, 'rejected'); }
    });
  });
  server.maxConnections = 16;
  server.on('connection', (conn) => {
    const deadline = setTimeout(() => conn.destroy(), 2500);
    conn.once('close', () => clearTimeout(deadline));
  });
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.env.LISTEN_PID !== String(process.pid) || process.env.LISTEN_FDS !== '1') {
    console.error('Beta demo requires one systemd activation socket.');
    process.exitCode = 1;
  } else {
    const server = createDemoServer();
    server.on('error', () => { console.error('Beta demo socket failed.'); process.exitCode = 1; });
    server.listen({ fd: 3 });
  }
}
