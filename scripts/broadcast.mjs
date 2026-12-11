import '../server/config.js';

const command = process.argv[2] || 'status';
const actions = {
  status: { method: 'GET', path: '/api/broadcast/status' },
  start: { method: 'POST', path: '/api/broadcast/start', body: { mode: 'test' } },
  stop: { method: 'POST', path: '/api/broadcast/stop' }
};
const action = actions[command];
if (!action) {
  console.error('Usage: npm run broadcast:status | broadcast:start | broadcast:stop');
  process.exit(2);
}
const port = Number(process.env.PORT || 8787);
const headers = { 'content-type': 'application/json' };
if (action.method === 'POST') {
  if (!process.env.VLS_BROADCAST_TOKEN) {
    console.error('VLS_BROADCAST_TOKEN is not configured in .env.');
    process.exit(1);
  }
  headers.authorization = 'Bearer ' + process.env.VLS_BROADCAST_TOKEN;
}
try {
  const response = await fetch('http://127.0.0.1:' + port + action.path, {
    method: action.method,
    headers,
    body: action.body ? JSON.stringify(action.body) : undefined
  });
  const result = await response.json();
  console.log(JSON.stringify(result, null, 2));
  if (!response.ok) process.exitCode = 1;
} catch (error) {
  console.error('Could not reach the local studio server: ' + error.message);
  process.exitCode = 1;
}
