'use strict';

const fs = require('fs');
const path = require('path');

class ErrorHandler {
  constructor() {
    this.listeners = new Set();
    this.recentErrors = [];
    this.maxRecent = 50;
  }

  onError(callback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  handle(error, context = 'unknown') {
    const entry = {
      timestamp: new Date().toISOString(),
      context,
      message: error?.message || String(error),
      stack: error?.stack || null,
    };

    this.recentErrors.push(entry);
    if (this.recentErrors.length > this.maxRecent) {
      this.recentErrors.shift();
    }

    console.error(`[screenpilot][${context}]`, entry.message);
    if (entry.stack) {
      console.error(entry.stack);
    }

    for (const listener of this.listeners) {
      try {
        listener(entry);
      } catch (listenerError) {
        console.error('[screenpilot] Error listener failed:', listenerError.message);
      }
    }

    return entry;
  }

  getRecentErrors() {
    return [...this.recentErrors];
  }

  clearRecentErrors() {
    this.recentErrors = [];
  }
}

const errorHandler = new ErrorHandler();

function setupGlobalErrorHandlers() {
  process.on('uncaughtException', (error) => {
    errorHandler.handle(error, 'uncaughtException');
  });

  process.on('unhandledRejection', (reason) => {
    const error = reason instanceof Error ? reason : new Error(String(reason));
    errorHandler.handle(error, 'unhandledRejection');
  });
}

function wrapAsync(fn, context) {
  return async (...args) => {
    try {
      return await fn(...args);
    } catch (error) {
      errorHandler.handle(error, context);
      throw error;
    }
  };
}

function ensureDirectory(dirPath) {
  try {
    fs.mkdirSync(dirPath, { recursive: true });
  } catch (error) {
    errorHandler.handle(error, 'ensureDirectory');
    throw error;
  }
}

function safeReadJson(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) {
      return fallback;
    }
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw);
  } catch (error) {
    errorHandler.handle(error, 'safeReadJson');
    return fallback;
  }
}

function safeWriteJson(filePath, data) {
  try {
    ensureDirectory(path.dirname(filePath));
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
    return true;
  } catch (error) {
    errorHandler.handle(error, 'safeWriteJson');
    return false;
  }
}

module.exports = {
  errorHandler,
  setupGlobalErrorHandlers,
  wrapAsync,
  ensureDirectory,
  safeReadJson,
  safeWriteJson,
};
