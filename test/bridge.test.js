import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { invoke } from '../client.js';
import { createDemoServer } from '../demo-service.js';

async function fixture(t, server) {
  const dir = await mkdtemp(join(tmpdir(), 'oc-lb-'));
  const socketPath = join(dir, 's');
  await new Promise((resolve, reject) => server.once('error', reject).listen(socketPath, resolve));
  t.after(async () => {
    await new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); });
    await rm(dir, { recursive: true, force: true });
  });
  return { socketPath, deadline: 750 };
}

function raw(socketPath, path, body) {
  return new Promise((resolve, reject) => {
    const req = request({ socketPath, path, method: 'POST', agent: false, headers: {
      'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body),
    } }, (res) => {
      let out = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => { out += chunk; });
      res.on('end', () => resolve([res.statusCode, JSON.parse(out)]));
    }).on('error', reject);
    req.end(body);
  });
}

test('fixed profiles return only documented demo statuses', async (t) => {
  const options = await fixture(t, createDemoServer());
  assert.equal(await invoke('demo-ok', options), 'demo_ok');
  assert.equal(await invoke('demo-manual', options), 'demo_manual');
  assert.equal(await invoke('https://example.invalid/', options), 'invalid_profile');
});

test('the service rejects added fields, unknown paths and malformed JSON without echo', async (t) => {
  const { socketPath } = await fixture(t, createDemoServer());
  assert.deepEqual(await raw(socketPath, '/v1/login', '{"profile":"demo-ok","token":"FAKE"}'), [400, { status: 'rejected' }]);
  assert.deepEqual(await raw(socketPath, '/v1/login?FAKE', '{"profile":"demo-ok"}'), [404, { status: 'rejected' }]);
  assert.deepEqual(await raw(socketPath, '/v1/login', 'FAKE'), [400, { status: 'rejected' }]);
  assert.deepEqual(await raw(socketPath, '/v1/login', 'x'.repeat(100)), [400, { status: 'rejected' }]);
});

for (const [label, body] of [
  ['extra fields', '{"status":"demo_ok","secret":"FAKE"}'],
  ['unexpected status', '{"status":"FAKE"}'],
  ['invalid JSON', 'FAKE'], ['oversize', 'FAKE'.repeat(100)],
]) {
  test('the client suppresses ' + label, async (t) => {
    const options = await fixture(t, createServer((_req, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(body);
    }));
    assert.equal(await invoke('demo-ok', options), 'unavailable');
  });
}

test('missing socket and a stalled service fail closed', async (t) => {
  const options = await fixture(t, createServer(() => {}));
  assert.equal(await invoke('demo-ok', { ...options, socketPath: options.socketPath + '-missing' }), 'unavailable');
  assert.equal(await invoke('demo-ok', { ...options, deadline: 40 }), 'unavailable');
});
