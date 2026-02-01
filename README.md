# TikTok Transcribe

Dead simple TikTok video transcription. Downloads videos, extracts captions (free) or audio for Whisper API.

## Quick Start

```bash
# Install
npm install
./install-ytdlp.sh

# Transcribe
node transcribe.js "https://www.tiktok.com/t/ZThy3xKMN/"
```

## How It Works

1. **Download** — Uses yt-dlp (battle-tested, handles TikTok's anti-bot measures)
2. **Captions First** — Most TikToks have auto-generated captions. Free to extract.
3. **Whisper Fallback** — If no captions, extracts audio for OpenAI Whisper API

## Cost

| Method | Cost |
|--------|------|
| Built-in captions | $0 |
| Whisper API | ~$0.006/min |
| Whisper Mini | ~$0.003/min |

Most videos have captions. You'll rarely hit the API.

## Requirements

- Node.js 18+
- ffmpeg (for audio extraction)
- yt-dlp (auto-installed)

## API Keys (optional)

Only needed if video has no captions:

```bash
export OPENAI_API_KEY=sk-...
```

## License

MIT
