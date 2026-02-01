/**
 * YouTube Platform Extractor
 * Supports regular videos and Shorts
 */

const BasePlatform = require('./base');
const { buildResult, buildError } = require('../schema');
const downloader = require('../utils/downloader');
const { withRetry } = require('../utils/retry');
const captions = require('../transcription/captions');
const whisper = require('../transcription/whisper');

class YouTube extends BasePlatform {
  get name() {
    return 'youtube';
  }

  get urlPatterns() {
    return [
      /youtube\.com\/watch\?v=[\w-]+/i,
      /youtube\.com\/shorts\/[\w-]+/i,
      /youtu\.be\/[\w-]+/i,
      /youtube\.com\/embed\/[\w-]+/i,
      /youtube\.com\/v\/[\w-]+/i
    ];
  }

  isShorts(url) {
    return /youtube\.com\/shorts\//i.test(url);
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
      title: metadata.title,
      description: metadata.description,
      author: {
        username: metadata.channel_id,
        displayName: metadata.channel || metadata.uploader,
        url: metadata.channel_url || metadata.uploader_url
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
      audio: null,
      isShorts: this.isShorts(url),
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
      const contentType = this.isShorts(url) ? 'Shorts' : 'video';
      if (verbose) console.log(`📋 Fetching YouTube ${contentType} metadata...`);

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
      return buildResult({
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

module.exports = YouTube;
