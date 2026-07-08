'use strict';

const { errorHandler } = require('./errorHandler');
const { resolveEdgeVoice, addNaturalPauses } = require('../shared/voiceCatalog');

let edgeModule = null;

async function loadEdgeTts() {
  if (!edgeModule) {
    edgeModule = await import('edge-tts-universal');
  }
  return edgeModule;
}

class TtsService {
  constructor() {
    this.isSpeaking = false;
    this.abortController = null;
    this.cache = new Map();
    this.maxCache = 40;
  }

  formatProsody(value, unit = '%') {
    const rounded = Math.round(value);
    if (unit === '%') {
      return rounded >= 0 ? `+${rounded}%` : `${rounded}%`;
    }
    return rounded >= 0 ? `+${rounded}Hz` : `${rounded}Hz`;
  }

  async synthesize(text, options = {}) {
    const {
      locale = 'en-US',
      voiceId = 'auto',
      genderPreference = 'female',
      rate = 1,
      pitch = 0,
      volume = 1,
    } = options;

    if (!text?.trim()) {
      throw new Error('No text to synthesize.');
    }

    const edgeVoice = resolveEdgeVoice(voiceId, locale, genderPreference);
    const naturalText = addNaturalPauses(text)
      .replace(/<break time="[^"]+"\/>/g, '… ')
      .replace(/<\/?[^>]+(>|$)/g, '');

    const cacheKey = `${edgeVoice}|${rate}|${pitch}|${volume}|${naturalText.slice(0, 120)}`;
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey);
    }

    const { Communicate } = await loadEdgeTts();
    this.abortController = new AbortController();

    const ratePct = Math.round((rate - 1) * 100);
    const volPct = Math.round((volume - 1) * 100);

    const communicate = new Communicate(naturalText, {
      voice: edgeVoice,
      rate: this.formatProsody(ratePct, '%'),
      pitch: this.formatProsody(pitch, 'Hz'),
      volume: this.formatProsody(volPct, '%'),
    });

    const chunks = [];
    for await (const chunk of communicate.stream()) {
      if (this.abortController?.signal.aborted) {
        throw new Error('Speech cancelled.');
      }
      if (chunk.type === 'audio' && chunk.data) {
        chunks.push(Buffer.isBuffer(chunk.data) ? chunk.data : Buffer.from(chunk.data));
      }
    }

    const buffer = Buffer.concat(chunks);
    const result = {
      audioBase64: buffer.toString('base64'),
      mimeType: 'audio/mpeg',
      voice: edgeVoice,
      locale,
    };

    this.cache.set(cacheKey, result);
    if (this.cache.size > this.maxCache) {
      this.cache.delete(this.cache.keys().next().value);
    }

    return result;
  }

  async speak(text, options = {}) {
    this.isSpeaking = true;
    try {
      return await this.synthesize(text, options);
    } catch (error) {
      errorHandler.handle(error, 'ttsService.speak');
      throw error;
    } finally {
      this.isSpeaking = false;
    }
  }

  cancel() {
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
    this.isSpeaking = false;
  }

  getStatus() {
    return { isSpeaking: this.isSpeaking };
  }
}

let instance = null;

function getTtsService() {
  if (!instance) instance = new TtsService();
  return instance;
}

module.exports = { TtsService, getTtsService };
