'use strict';

const { errorHandler } = require('./errorHandler');

const { getMultilingualSystemPrompt } = require('../shared/systemPrompt');

const DEFAULT_BASE_URL = 'https://api.meshapi.ai';
const DEFAULT_MODEL = 'openai/gpt-4o-mini';

class MeshClient {
  constructor() {
    this.baseUrl = (process.env.MESH_API_BASE_URL || DEFAULT_BASE_URL).replace(/\/$/, '');
    this.apiKey = process.env.MESH_API_KEY || '';
    this.model = process.env.MESH_MODEL || DEFAULT_MODEL;
  }

  isConfigured() {
    return Boolean(this.apiKey && this.apiKey !== 'rsk_your_key_here');
  }

  buildHeaders() {
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${this.apiKey}`,
    };
  }

  async chat(messages, options = {}) {
    if (!this.isConfigured()) {
      throw new Error(
        'Mesh API key is not configured. Copy .env.example to .env and set MESH_API_KEY.'
      );
    }

    const payload = {
      model: options.model || this.model,
      messages,
      temperature: options.temperature ?? 0.7,
      max_tokens: options.maxTokens ?? 2048,
    };

    const response = await fetch(`${this.baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: this.buildHeaders(),
      body: JSON.stringify(payload),
    });

    const body = await response.json().catch(() => ({}));

    if (!response.ok) {
      const detail = body?.error?.message || body?.message || response.statusText;
      const err = new Error(`Mesh API error (${response.status}): ${detail}`);
      errorHandler.handle(err, 'meshClient.chat');
      throw err;
    }

    const content = body?.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error('Mesh API returned an empty response.');
    }

    return content;
  }

  async chatWithScreenshot(messages, screenshotBase64, userPrompt, language) {
    const visionMessages = [
      ...messages.filter((m) => m.role !== 'system'),
      {
        role: 'user',
        content: [
          {
            type: 'text',
            text: userPrompt || 'Analyze this screenshot and help me with what you see on screen.',
          },
          {
            type: 'image_url',
            image_url: {
              url: `data:image/png;base64,${screenshotBase64}`,
            },
          },
        ],
      },
    ];

    const systemMessage = messages.find((m) => m.role === 'system');
    const apiMessages = systemMessage
      ? [systemMessage, ...visionMessages]
      : [
          {
            role: 'system',
            content: getMultilingualSystemPrompt(language),
          },
          ...visionMessages,
        ];

    return this.chat(apiMessages, { model: this.model });
  }

  async streamChat(messages, onChunk, options = {}) {
    if (!this.isConfigured()) {
      throw new Error('Mesh API key is not configured.');
    }

    const payload = {
      model: options.model || this.model,
      messages,
      temperature: options.temperature ?? 0.7,
      max_tokens: options.maxTokens ?? 2048,
      stream: true,
    };

    const response = await fetch(`${this.baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: this.buildHeaders(),
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      const detail = body?.error?.message || response.statusText;
      throw new Error(`Mesh API stream error (${response.status}): ${detail}`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let fullText = '';
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        const data = trimmed.slice(5).trim();
        if (data === '[DONE]') continue;

        try {
          const parsed = JSON.parse(data);
          const delta = parsed?.choices?.[0]?.delta?.content;
          if (delta) {
            fullText += delta;
            onChunk(delta, fullText);
          }
        } catch {
          // Skip malformed SSE chunks
        }
      }
    }

    return fullText;
  }
}

let clientInstance = null;

function getMeshClient() {
  if (!clientInstance) {
    clientInstance = new MeshClient();
  }
  return clientInstance;
}

module.exports = { MeshClient, getMeshClient };
