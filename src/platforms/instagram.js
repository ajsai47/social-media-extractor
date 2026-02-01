/**
 * Instagram Platform Extractor
 * Supports Reels, posts, and stories (with auth)
 */

const BasePlatform = require('./base');
const { buildResult, buildError } = require('../schema');
const downloader = require('../utils/downloader');
const { withRetry } = require('../utils/retry');
const captions = require('../transcription/captions');
const whisper = require('../transcription/whisper');

class Instagram extends BasePlatform {
  get name() {
    return 'instagram';
  }

  get urlPatterns() {
    return [
      /instagram\.com\/p\/[\w-]+/i,
      /instagram\.com\/reel\/[\w-]+/i,
      /instagram\.com\/reels\/[\w-]+/i,
      /instagram\.com\/tv\/[\w-]+/i,
      /instagram\.com\/stories\/[\w.-]+\/\d+/i
    ];
  }

  getContentType(url) {
    if (/\/reel\/|\/reels\//i.test(url)) return 'reel';
    if (/\/stories\//i.test(url)) return 'story';
    if (/\/tv\//i.test(url)) return 'igtv';
    return 'post';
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
        username: metadata.uploader_id || metadata.channel_id,
        displayName: metadata.uploader || metadata.channel,
        url: `https://www.instagram.com/${metadata.uploader_id || metadata.channel_id}`
      },
      publishedAt: metadata.upload_date
        ? `${metadata.upload_date.slice(0, 4)}-${metadata.upload_date.slice(4, 6)}-${metadata.upload_date.slice(6, 8)}`
        : metadata.timestamp ? new Date(metadata.timestamp * 1000).toISOString().split('T')[0] : null,
      stats: {
        views: metadata.view_count,
        likes: metadata.like_count,
        comments: metadata.comment_count
      },
      durationSeconds: metadata.duration,
      hashtags: this.extractHashtags(metadata.description),
      audio: metadata.track ? {
        title: metadata.track,
        artist: metadata.artist
      } : null,
      contentType: this.getContentType(url),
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
    const { noWhisper = false, verbose = false, cookies = null } = options;
    const warnings = [];
    const contentType = this.getContentType(url);

    try {
      if (verbose) console.log(`📋 Fetching Instagram ${contentType} metadata...`);

      // Check if authentication might be needed
      if (contentType === 'story' && !cookies) {
        warnings.push('stories_may_require_auth');
        if (verbose) console.log('⚠️ Stories may require authentication');
      }

      // Get metadata first
      let metadata;
      try {
        metadata = await this.getMetadata(url, options);
      } catch (error) {
        // Instagram often requires auth for private content
        if (error.message.includes('private') || error.message.includes('login')) {
          return buildError({
            platform: this.name,
            url,
            errors: ['Content requires authentication. Use --cookies option.'],
            warnings
          });
        }
        throw error;
      }

      const videoId = metadata.videoId;

      if (verbose) console.log(`✅ Content ID: ${videoId}`);

      // Check if this is a video or image post
      if (!metadata.durationSeconds || metadata.durationSeconds === 0) {
        warnings.push('not_video_content');
        if (verbose) console.log('ℹ️ This appears to be an image post, no transcript available');

        return buildResult({
          platform: this.name,
          url,
          transcript: null,
          transcriptSource: 'none',
          language: null,
          durationSeconds: 0,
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
      }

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

module.exports = Instagram;
