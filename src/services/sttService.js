'use strict';

const { errorHandler } = require('./errorHandler');
const { whisperLangToLocale } = require('../shared/whisperLocales');

const DEFAULT_BASE_URL = 'https://api.meshapi.ai';

const TRANSCRIPTION_MODEL_CANDIDATES = [
  'openai/gpt-4o-mini-transcribe',
  'openai/gpt-4o-transcribe',
  'openai/whisper-1',
  'gpt-4o-mini-transcribe',
  'gpt-4o-transcribe',
  'whisper-1',
];

class SttService {
  constructor() {
    this.baseUrl = (process.env.MESH_API_BASE_URL || DEFAULT_BASE_URL).replace(/\/$/, '');
    this.apiKey = process.env.MESH_API_KEY || '';
    this.resolvedModel = null;
    this.modelChecked = false;
    this.lastError = null;
  }

  isConfigured() {
    return Boolean(this.apiKey && this.apiKey !== 'rsk_your_key_here');
  }

  async fetchAvailableModels() {
    try {
      const response = await fetch(`${this.baseUrl}/v1/models`, {
        headers: { Authorization: `Bearer ${this.apiKey}` },
      });
      if (!response.ok) return [];
      const body = await response.json();
      return (body.data || []).map((m) => m.id);
    } catch (error) {
      errorHandler.handle(error, 'sttService.fetchAvailableModels');
      return [];
    }
  }

  async resolveModel() {
    if (this.resolvedModel) return this.resolvedModel;
    if (process.env.WHISPER_MODEL) {
      this.resolvedModel = process.env.WHISPER_MODEL;
      this.modelChecked = true;
      return this.resolvedModel;
    }

    const available = await this.fetchAvailableModels();
    if (available.length) {
      for (const candidate of TRANSCRIPTION_MODEL_CANDIDATES) {
        if (available.includes(candidate)) {
          this.resolvedModel = candidate;
          this.modelChecked = true;
          return candidate;
        }
      }
      const whisperLike = available.find(
        (id) => /whisper|transcribe/i.test(id) && !/realtime/i.test(id)
      );
      if (whisperLike) {
        this.resolvedModel = whisperLike;
        this.modelChecked = true;
        return whisperLike;
      }
    }

    this.resolvedModel = 'openai/gpt-4o-mini-transcribe';
    this.modelChecked = true;
    return this.resolvedModel;
  }

  async getStatus() {
    const model = this.modelChecked ? this.resolvedModel : await this.resolveModel();
    const available = await this.fetchAvailableModels();
    return {
      configured: this.isConfigured(),
      model,
      meshAvailable: available.length > 0,
      transcriptionModels: available.filter((id) => /whisper|transcribe/i.test(id)),
      lastError: this.lastError,
      fallbackRecommended: !this.isConfigured(),
    };
  }

  async transcribeWithModel(audioBuffer, mimeType, languageHint, model) {
    const form = new FormData();
    const blob = new Blob([audioBuffer], { type: mimeType });
    form.append('file', blob, 'speech.webm');
    form.append('model', model);

    const supportsVerbose = /whisper-1/i.test(model);
    form.append('response_format', supportsVerbose ? 'verbose_json' : 'json');

    if (languageHint && languageHint !== 'auto') {
      form.append('language', languageHint.split('-')[0]);
    }

    const response = await fetch(`${this.baseUrl}/v1/audio/transcriptions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.apiKey}` },
      body: form,
    });

    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      const detail = body?.error?.message || body?.message || response.statusText;
      throw new Error(detail);
    }

    const text = (body.text || '').trim();
    const detectedLang = body.language
      ? whisperLangToLocale(body.language) || 'en-US'
      : null;

    return { text, language: detectedLang || 'en-US', duration: body.duration || null, model };
  }

  async transcribe(audioBuffer, mimeType = 'audio/webm', languageHint = null) {
    if (!this.isConfigured()) {
      return {
        ok: false,
        useFallback: true,
        error: 'Mesh API key not configured. Using browser speech recognition.',
      };
    }

    const primary = await this.resolveModel();
    const modelsToTry = [primary, ...TRANSCRIPTION_MODEL_CANDIDATES.filter((m) => m !== primary)];

    for (const model of modelsToTry) {
      try {
        const result = await this.transcribeWithModel(audioBuffer, mimeType, languageHint, model);
        this.resolvedModel = model;
        this.lastError = null;
        return { ok: true, ...result, source: 'mesh' };
      } catch (error) {
        this.lastError = error.message;
        errorHandler.handle(error, `sttService.transcribe.${model}`);
      }
    }

    return {
      ok: false,
      useFallback: true,
      error: this.lastError || 'Speech recognition unavailable via Mesh API.',
    };
  }
}

let instance = null;

function getSttService() {
  if (!instance) instance = new SttService();
  return instance;
}

module.exports = { SttService, getSttService, TRANSCRIPTION_MODEL_CANDIDATES };
