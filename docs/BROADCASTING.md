# Broadcasting infrastructure (B-1)

## Scope

B-1 adds a platform-neutral RTMP/RTMPS output process controlled by the existing Node server. It does not add YouTube OAuth, channel management, chat ingestion, TikTok integration, or automatic publishing.

The first source is a generated 640x360 / 24 fps test pattern with a 440 Hz tone. This validates the encoder-to-platform path without depending on the browser renderer. A later milestone will replace the test source with the composed studio scene/audio while keeping the RTMP output adapter.

## Requirements

- Node.js 20+
- FFmpeg available on PATH (or set FFMPEG_PATH)
- An authorized RTMP/RTMPS ingest URL and stream key from the destination platform

On Termux, install FFmpeg with: pkg install ffmpeg.
In Ubuntu under proot, install it with: sudo apt update && sudo apt install ffmpeg.

## Configuration

Copy .env.example to .env and set:

- VLS_RTMP_URL: ingest base URL, without a stream key (for YouTube, rtmps://a.rtmps.youtube.com:443/live2)
- VLS_STREAM_KEY: the private stream key
- VLS_BROADCAST_TOKEN: a long random bearer token required to enable start/stop controls
- FFMPEG_PATH: optional FFmpeg executable path

Never commit .env, paste the stream key into chat, or expose it in browser code. The server does not return the destination or key from its status endpoint and does not log the FFmpeg command.

## Protected API

- GET /api/broadcast/status returns safe status only; no secret values.
- POST /api/broadcast/start starts the synthetic test stream.
- POST /api/broadcast/stop requests graceful shutdown.

Start and stop require Authorization: Bearer followed by the VLS_BROADCAST_TOKEN value. The control API is disabled unless a token is configured. The only accepted start body is {"mode":"test"}; other source modes are rejected until a real scene-input adapter is implemented.

The repository includes operator commands:

    npm run broadcast:status
    npm run broadcast:start
    npm run broadcast:stop

These commands read local .env configuration and call the local server. Start the server in another Termux session first.

The destination platform may show an encoder preview before the creator explicitly starts the public broadcast. Confirm the destination's preview and privacy settings before going public. For YouTube, use the stream key only after the channel's live-streaming feature is activated.

## Termux operating notes

Run the Node server in a persistent Termux session and keep Android battery optimization from stopping the session during a test. A local phone server is not an always-on cloud service: network changes, Android process management, thermal limits, and battery state can interrupt it. Start with short 5–10 minute tests and monitor device temperature and data usage.

## Current limitations

- The source is a generated test pattern, not Nova/Milo/Zuri or the live browser scene.
- No automatic retry/reconnect loop is enabled; an unexpected FFmpeg exit is surfaced as an error.
- No multi-destination fan-out, recording, adaptive bitrate, or YouTube chat integration.
- The API is intended for local development. Do not expose port 8787 to the public internet; use a trusted local network and keep the bearer token secret.
