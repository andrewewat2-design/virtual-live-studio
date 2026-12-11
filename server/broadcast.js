import { spawn } from 'node:child_process';

const KEY_PATTERN = /^[A-Za-z0-9._~-]{1,256}$/;

export function buildRtmpTarget(baseUrl, streamKey) {
  if (typeof baseUrl !== 'string' || typeof streamKey !== 'string' || !KEY_PATTERN.test(streamKey)) {
    throw new Error('A valid RTMP destination and stream key are required.');
  }
  let destination;
  try { destination = new URL(baseUrl); } catch {
    throw new Error('The RTMP destination URL is invalid.');
  }
  if (!['rtmp:', 'rtmps:'].includes(destination.protocol) || !destination.hostname ||
      destination.username || destination.password || destination.search || destination.hash) {
    throw new Error('Only RTMP or RTMPS destinations without embedded credentials are supported.');
  }
  destination.pathname = destination.pathname.replace(/\/+$/, '') + '/' + encodeURIComponent(streamKey);
  return destination.toString();
}

export function createBroadcastController({
  env = process.env,
  spawnProcess = spawn,
  ffmpegPath = env.FFMPEG_PATH || 'ffmpeg'
} = {}) {
  let child = null;
  let state = 'idle';
  let startedAt = null;
  let lastError = null;

  function getStatus() {
    return {
      state,
      startedAt,
      lastError,
      configured: Boolean(env.VLS_RTMP_URL && env.VLS_STREAM_KEY),
      mode: state === 'idle' ? null : 'test-pattern'
    };
  }

  function start({ mode = 'test' } = {}) {
    if (mode !== 'test') throw new Error('Only the synthetic test-pattern source is enabled in this milestone.');
    if (child && !['stopped', 'error'].includes(state)) throw new Error('A broadcast process is already active.');
    const target = buildRtmpTarget(env.VLS_RTMP_URL, env.VLS_STREAM_KEY);
    const args = [
      '-hide_banner', '-loglevel', 'warning', '-re',
      '-f', 'lavfi', '-i', 'testsrc2=size=640x360:rate=24',
      '-re', '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=44100',
      '-c:v', 'libx264', '-preset', 'ultrafast', '-tune', 'zerolatency',
      '-pix_fmt', 'yuv420p', '-r', '24', '-g', '48',
      '-c:a', 'aac', '-b:a', '96k', '-ar', '44100',
      '-f', 'flv', target
    ];
    lastError = null;
    startedAt = new Date().toISOString();
    state = 'starting';
    try {
      child = spawnProcess(ffmpegPath, args, { stdio: ['ignore', 'ignore', 'ignore'] });
    } catch {
      child = null;
      state = 'error';
      lastError = 'FFmpeg could not be started. Check its installation and configuration.';
      throw new Error(lastError);
    }
    child.once('spawn', () => { if (state === 'starting') state = 'running'; });
    child.once('error', () => {
      state = 'error';
      lastError = 'FFmpeg failed to start. Check that FFmpeg is installed and executable.';
      child = null;
    });
    child.once('close', (code) => {
      if (state !== 'error') {
        state = code === 0 || state === 'stopping' ? 'stopped' : 'error';
        if (state === 'error') lastError = 'FFmpeg exited unexpectedly (code ' + (code ?? 'unknown') + ').';
      }
      child = null;
    });
    return getStatus();
  }

  function stop() {
    if (!child || ['stopped', 'error'].includes(state)) return getStatus();
    state = 'stopping';
    child.kill('SIGINT');
    return getStatus();
  }

  return { start, stop, getStatus };
}
