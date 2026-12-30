import { request } from 'node:http';

export const socket = '/run/openclaw-login-bridge.sock';
export const profiles = Object.freeze(['demo-ok', 'demo-manual']);
const demoStatuses = Object.freeze(['demo_ok', 'demo_manual']);
export const statuses = Object.freeze([...demoStatuses, 'unavailable', 'invalid_profile']);

// socketPath and deadline are dependency-injection arguments for tests only.
export async function invoke(profile, { socketPath = socket, deadline = 1500 } = {}) {
  if (!profiles.includes(profile)) return 'invalid_profile';
  return new Promise((resolve) => {
    const payload = JSON.stringify({ profile });
    let req, timer;
    function finish(status) {
      clearTimeout(timer);
      resolve(status);
      req?.destroy();
    }
    try {
      req = request({
        socketPath, path: '/v1/login', method: 'POST', agent: false, maxHeaderSize: 4096,
        headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) },
      }, (res) => {
        res.on('error', () => finish('unavailable'));
        if (res.statusCode !== 200 || res.headers['content-type'] !== 'application/json') {
          finish('unavailable');
          return;
        }
        let count = 0;
        const chunks = [];
        res.on('data', (chunk) => {
          count += chunk.length;
          if (count > 128) finish('unavailable');
          else chunks.push(chunk);
        });
        res.on('end', () => {
          try {
            const obj = JSON.parse(Buffer.concat(chunks).toString('utf8'));
            const valid = obj && Object.keys(obj).length === 1 && Object.hasOwn(obj, 'status');
            finish(valid && demoStatuses.includes(obj.status) ? obj.status : 'unavailable');
          } catch { finish('unavailable'); }
        });
      });
      timer = setTimeout(() => finish('unavailable'), deadline);
      req.on('error', () => finish('unavailable'));
      req.end(payload);
    } catch { finish('unavailable'); }
  });
}
