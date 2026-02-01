/**
 * TikTok Platform Extractor
 */

const BasePlatform = require('./base');
const { buildResult, buildError, addWarning } = require('../schema');
const downloader = require('../utils/downloader');
const { withRetry } = require('../utils/retry');
const captions = require('../transcription/captions');
const whisper = require('../transcription/whisper');

class TikTok extends BasePlatform {
  get name() {
    return 'tiktok';
  }

  get urlPatterns() {
    return [
      /tiktok\.com\/@[\w.-]+\/video\/\d+/i,
      /tiktok\.com\/t\/[\w]+/i,
      /vm\.tiktok\.com\/[\w]+/i,
      /tiktok\.com\/v\/\d+/i
    ];
  }

  async getVideoId(url) {
    return await downloader.getVideoId(url);
  }

  async getMetadata(url, options = {}) {
    const metadata = await withRetry(
      () => downloader.getMetadata(url),
      { onRetry: options.verbose ? ({ attempt }) => console.log(`Retry ${attempt} for metadata...`) : null }
    );

    return {
      videoId: metadata.id,
      title: metadata.title || metadata.description?.slice(0, 100),
      description: metadata.description,
      author: {
        username: metadata.uploader_id || metadata.creator,
        displayName: metadata.uploader || metadata.creator,
        url: metadata.uploader_url || `https://www.tiktok.com/@${metadata.uploader_id}`
      },
      publishedAt: metadata.upload_date
        ? `${metadata.upload_date.slice(0, 4)}-${metadata.upload_date.slice(4, 6)}-${metadata.upload_date.slice(6, 8)}`
        : null,
      stats: {
        views: metadata.view_count,
        likes: metadata.like_count,
        comments: metadata.comment_count
      },
      durationSeconds: metadata.duration,
      hashtags: this.extractHashtags(metadata.description),
      audio: {
        title: metadata.track || 'Original Sound',
        artist: metadata.artist || metadata.creator
      },
      raw: metadata
    };
  }

  extractHashtags(text) {
    if (!text) return [];
    const matches = text.match(/#[\w]+/g) || [];
    return matches.map(tag => tag.slice(1));
  }

  async getCaptions(url, options = {}) {
    const videoId = options.videoId || await this.getVideoId(url);
    const vttPath = await downloader.downloadCaptions(url, { videoId, language: 'en' });

    if (!vttPath) {
      return null;
    }

    const fs = require('fs');
    const vttContent = fs.readFileSync(vttPath, 'utf8');
    return captions.parseVTT(vttContent);
  }

  async downloadAudio(url, options = {}) {
    const videoId = options.videoId || await this.getVideoId(url);
    return await downloader.downloadAudio(url, { videoId });
  }

  async extract(url, options = {}) {
    const { noWhisper = false, verbose = false } = options;
    const warnings = [];

    try {
      if (verbose) console.log('📋 Fetching TikTok metadata...');

      // Get metadata first
      const metadata = await this.getMetadata(url, options);
      const videoId = metadata.videoId;

      if (verbose) console.log(`✅ Video ID: ${videoId}`);

      // Try to get captions
      if (verbose) console.log('📝 Checking for captions...');
      let transcript = await this.getCaptions(url, { videoId });
      let transcriptSource = 'captions';

      if (!transcript) {
        warnings.push('captions_unavailable');

        if (!noWhisper && process.env.OPENAI_API_KEY) {
          if (verbose) console.log('🎙️ Using Whisper fallback...');

          try {
            const audioPath = await this.downloadAudio(url, { videoId });
            const whisperResult = await whisper.transcribe(audioPath);
            transcript = whisperResult.text;
            transcriptSource = 'whisper';
            warnings.push('used_whisper_fallback');
            if (verbose) console.log('✅ Whisper transcription complete');
          } catch (error) {
            warnings.push('whisper_failed');
            if (verbose) console.log('⚠️ Whisper failed:', error.message);
          }
        } else {
          if (verbose) {
            if (noWhisper) {
              console.log('⚠️ No captions found (Whisper disabled)');
            } else {
              console.log('⚠️ No captions found (set OPENAI_API_KEY for Whisper)');
            }
          }
        }
      } else {
        if (verbose) console.log('✅ Captions extracted!');
      }

      // Build result
      let result = buildResult({
        platform: this.name,
        url,
        transcript,
        transcriptSource: transcript ? transcriptSource : 'none',
        language: 'en',
        durationSeconds: metadata.durationSeconds,
        title: metadata.title,
        description: metadata.description,
        author: metadata.author,
        publishedAt: metadata.publishedAt,
        stats: metadata.stats,
        hashtags: metadata.hashtags,
        audio: metadata.audio,
        raw: options.includeRaw ? metadata.raw : {},
        warnings
      });

      return result;
    } catch (error) {
      return buildError({
        platform: this.name,
        url,
        errors: [error.message],
        warnings
      });
    }
  }
}

module.exports = TikTok;
