import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { buildRtmpTarget, createBroadcastController } from '../server/broadcast.js';

test('builds an RTMPS destination from a base URL and separate stream key', () => {
  assert.equal(
    buildRtmpTarget('rtmps://a.rtmps.youtube.com:443/live2', 'abcd-1234-efgh-5678'),
    'rtmps://a.rtmps.youtube.com:443/live2/abcd-1234-efgh-5678'
  );
});

test('rejects unsafe RTMP destination forms and malformed stream keys', () => {
  assert.throws(() => buildRtmpTarget('https://example.com/live', 'stream-key'));
  assert.throws(() => buildRtmpTarget('rtmp://user:pass@example.com/live', 'stream-key'));
  assert.throws(() => buildRtmpTarget('rtmp://example.com/live', 'bad/key'));
});

test('starts a synthetic stream with argument-safe FFmpeg invocation', () => {
  let invocation;
  class FakeChild extends EventEmitter {
    constructor() { super(); this.stderr = new EventEmitter(); }
    kill() { return true; }
  }
  const controller = createBroadcastController({
    env: { VLS_RTMP_URL: 'rtmp://localhost:1935/live', VLS_STREAM_KEY: 'local-test-key' },
    ffmpegPath: '/usr/bin/ffmpeg',
    spawnProcess: (...args) => { invocation = args; return new FakeChild(); }
  });
  assert.equal(controller.start().state, 'starting');
  assert.throws(() => controller.start(), /already active/);
  assert.equal(invocation[0], '/usr/bin/ffmpeg');
  assert.ok(invocation[1].includes('testsrc2=size=640x360:rate=24'));
  assert.equal(invocation[2].stdio[0], 'ignore');
  assert.equal(controller.getStatus().configured, true);
  assert.equal(JSON.stringify(controller.getStatus()).includes('local-test-key'), false);
});

test('stop requests a graceful FFmpeg shutdown', () => {
  let processHandle;
  class FakeChild extends EventEmitter {
    constructor() { super(); this.stderr = new EventEmitter(); }
    kill(signal) { this.signal = signal; return true; }
  }
  const controller = createBroadcastController({
    env: { VLS_RTMP_URL: 'rtmp://localhost/live', VLS_STREAM_KEY: 'local-test-key' },
    spawnProcess: () => (processHandle = new FakeChild())
  });
  controller.start();
  assert.equal(controller.stop().state, 'stopping');
  assert.equal(processHandle.signal, 'SIGINT');
});

test('requires destination credentials and refuses unimplemented source modes', () => {
  const controller = createBroadcastController({ env: {}, spawnProcess: () => { throw new Error('must not spawn'); } });
  assert.throws(() => controller.start(), /destination and stream key/);
  assert.throws(() => controller.start({ mode: 'browser' }), /test-pattern source/);
});
