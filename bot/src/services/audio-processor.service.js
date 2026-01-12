const { spawn } = require('child_process');
const prism = require('prism-media');
const logger = require('../utils/logger');

/**
 * Audio Processor Service - Handles audio stream processing
 */
class AudioProcessorService {
  /**
   * Create decoder for Opus stream
   */
  createDecoder() {
    return new prism.opus.Decoder({
      rate: 48000,
      channels: 2,
      frameSize: 960,
    });
  }

  /**
   * Create FFmpeg process for MP3 encoding
   */
  createFFmpegProcess(outputPath) {
    return spawn('ffmpeg', [
      '-f', 's16le',           // PCM signed 16-bit little endian
      '-ar', '48000',          // 48kHz sample rate
      '-ac', '2',              // Stereo
      '-i', 'pipe:0',          // Read from stdin
      '-acodec', 'libmp3lame', // MP3 encoder
      '-b:a', '128k',          // 128kbps bitrate
      '-y',                    // Overwrite
      outputPath
    ], {
      windowsHide: true
    });
  }

  /**
   * Setup audio pipeline for separate user recording
   */
  setupSeparateRecording(opusStream, decoder, ffmpeg, username) {
    // Connect pipeline
    opusStream.pipe(decoder);
    decoder.pipe(ffmpeg.stdin);

    // Error handlers
    opusStream.on('error', (err) => {
      logger.error(`Opus stream error for ${username}:`, err);
    });

    decoder.on('error', (err) => {
      logger.error(`Decoder error for ${username}:`, err);
    });

    ffmpeg.stderr.on('data', (data) => {
      const msg = data.toString();
      if (msg.toLowerCase().includes('error')) {
        logger.error(`FFmpeg error for ${username}: ${msg}`);
      }
    });

    return { opusStream, decoder, ffmpeg };
  }

  /**
   * Setup audio pipeline for combined recording
   */
  setupCombinedRecording(opusStream, decoder, combinedStream, username) {
    // Connect pipeline - don't end the combined stream when this decoder ends
    opusStream.pipe(decoder);
    decoder.pipe(combinedStream, { end: false });

    // Error handlers
    opusStream.on('error', (err) => {
      logger.error(`Opus stream error for ${username} (combined):`, err);
    });

    decoder.on('error', (err) => {
      logger.error(`Decoder error for ${username} (combined):`, err);
    });

    return { opusStream, decoder };
  }

  /**
   * Cleanup audio streams
   */
  async cleanupSeparateStream(streamInfo) {
    if (streamInfo.opusStream && !streamInfo.opusStream.destroyed) {
      try {
        streamInfo.opusStream.destroy();
      } catch (err) {
        logger.debug('Error destroying opus stream:', err.message);
      }
    }

    if (streamInfo.decoder && !streamInfo.decoder.destroyed) {
      try {
        streamInfo.decoder.end();
      } catch (err) {
        logger.debug('Error ending decoder:', err.message);
      }
    }
    
    if (streamInfo.ffmpeg && !streamInfo.ffmpeg.killed) {
      try {
        streamInfo.ffmpeg.stdin.end();
        
        // Wait for FFmpeg to finish
        await new Promise((resolve) => {
          const timeout = setTimeout(() => {
            if (streamInfo.ffmpeg && !streamInfo.ffmpeg.killed) {
              streamInfo.ffmpeg.kill('SIGTERM');
            }
            resolve();
          }, 2000);

          streamInfo.ffmpeg.on('close', () => {
            clearTimeout(timeout);
            resolve();
          });
        });
      } catch (err) {
        logger.debug('Error closing FFmpeg:', err.message);
      }
    }
  }

  /**
   * Cleanup combined stream
   */
  cleanupCombinedStream(streamInfo) {
    if (streamInfo.opusStream && !streamInfo.opusStream.destroyed) {
      try {
        streamInfo.opusStream.destroy();
      } catch (err) {
        logger.debug('Error destroying opus stream:', err.message);
      }
    }

    if (streamInfo.decoder && !streamInfo.decoder.destroyed) {
      try {
        streamInfo.decoder.unpipe();
        streamInfo.decoder.end();
      } catch (err) {
        logger.debug('Error ending decoder:', err.message);
      }
    }
  }

  /**
   * Close combined FFmpeg process
   */
  async closeCombinedFFmpeg(ffmpeg) {
    try {
      ffmpeg.stdin.end();
      
      await new Promise((resolve) => {
        const timeout = setTimeout(() => {
          if (ffmpeg && !ffmpeg.killed) {
            ffmpeg.kill('SIGTERM');
          }
          resolve();
        }, 3000);

        ffmpeg.on('close', () => {
          clearTimeout(timeout);
          resolve();
        });
      });
    } catch (err) {
      logger.error('Error closing combined FFmpeg:', err);
    }
  }
}

module.exports = new AudioProcessorService();