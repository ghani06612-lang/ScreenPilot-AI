'use strict';

const { desktopCapturer, screen } = require('electron');
const { errorHandler } = require('./errorHandler');

class ScreenService {
  constructor() {
    this.watchTimer = null;
    this.isWatching = false;
    this.lastScreenshotBase64 = null;
    this.onFrameCallback = null;
    this.permissionGranted = false;
    this.intervalMs = parseInt(process.env.SCREEN_WATCH_INTERVAL_MS || '5000', 10);
  }

  hasPermission() {
    return this.permissionGranted;
  }

  grantPermission() {
    this.permissionGranted = true;
    return { granted: true };
  }

  revokePermission() {
    this.permissionGranted = false;
    this.stopWatching();
    this.lastScreenshotBase64 = null;
    return { granted: false };
  }

  assertPermission() {
    if (!this.permissionGranted) {
      throw new Error(
        'Screen access denied. Grant permission before capturing or sharing your screen.'
      );
    }
  }

  async getSources() {
    this.assertPermission();

    const displays = screen.getAllDisplays();
    const maxWidth = Math.max(...displays.map((d) => d.size.width * d.scaleFactor), 1920);
    const maxHeight = Math.max(...displays.map((d) => d.size.height * d.scaleFactor), 1080);

    const sources = await desktopCapturer.getSources({
      types: ['screen', 'window'],
      thumbnailSize: {
        width: Math.min(maxWidth, 2560),
        height: Math.min(maxHeight, 1440),
      },
      fetchWindowIcons: true,
    });

    return sources.map((source) => ({
      id: source.id,
      name: source.name,
      displayId: source.display_id,
      appIcon: source.appIcon ? source.appIcon.toDataURL() : null,
      thumbnail: source.thumbnail.toDataURL(),
    }));
  }

  async capturePrimaryScreen() {
    this.assertPermission();

    try {
      const primaryDisplay = screen.getPrimaryDisplay();
      const sources = await desktopCapturer.getSources({
        types: ['screen'],
        thumbnailSize: {
          width: Math.min(primaryDisplay.size.width * primaryDisplay.scaleFactor, 2560),
          height: Math.min(primaryDisplay.size.height * primaryDisplay.scaleFactor, 1440),
        },
      });

      const match =
        sources.find((s) => s.display_id === String(primaryDisplay.id)) || sources[0];

      if (!match) {
        throw new Error('No screen source available for capture.');
      }

      const pngBuffer = match.thumbnail.toPNG();
      this.lastScreenshotBase64 = pngBuffer.toString('base64');

      return {
        base64: this.lastScreenshotBase64,
        dataUrl: `data:image/png;base64,${this.lastScreenshotBase64}`,
        capturedAt: new Date().toISOString(),
        sourceName: match.name,
      };
    } catch (error) {
      errorHandler.handle(error, 'screenService.capturePrimaryScreen');
      throw error;
    }
  }

  async captureSourceById(sourceId) {
    this.assertPermission();

    const sources = await desktopCapturer.getSources({
      types: ['screen', 'window'],
      thumbnailSize: { width: 2560, height: 1440 },
    });

    const match = sources.find((s) => s.id === sourceId);
    if (!match) {
      throw new Error(`Screen source not found: ${sourceId}`);
    }

    const pngBuffer = match.thumbnail.toPNG();
    this.lastScreenshotBase64 = pngBuffer.toString('base64');

    return {
      base64: this.lastScreenshotBase64,
      dataUrl: `data:image/png;base64,${this.lastScreenshotBase64}`,
      capturedAt: new Date().toISOString(),
      sourceName: match.name,
    };
  }

  getLastScreenshot() {
    if (!this.permissionGranted || !this.lastScreenshotBase64) {
      return null;
    }
    return {
      base64: this.lastScreenshotBase64,
      dataUrl: `data:image/png;base64,${this.lastScreenshotBase64}`,
    };
  }

  startWatching(onFrame) {
    this.assertPermission();

    if (this.isWatching) {
      return { watching: true, intervalMs: this.intervalMs };
    }

    this.onFrameCallback = onFrame;
    this.isWatching = true;

    const tick = async () => {
      if (!this.isWatching) return;
      try {
        const shot = await this.capturePrimaryScreen();
        if (this.onFrameCallback) {
          this.onFrameCallback(shot);
        }
      } catch (error) {
        errorHandler.handle(error, 'screenService.watchTick');
      }
    };

    tick();
    this.watchTimer = setInterval(tick, this.intervalMs);

    return { watching: true, intervalMs: this.intervalMs };
  }

  stopWatching() {
    this.isWatching = false;
    if (this.watchTimer) {
      clearInterval(this.watchTimer);
      this.watchTimer = null;
    }
    this.onFrameCallback = null;
    return { watching: false };
  }

  getWatchStatus() {
    return {
      watching: this.isWatching,
      intervalMs: this.intervalMs,
      hasLastScreenshot: Boolean(this.lastScreenshotBase64),
      permissionGranted: this.permissionGranted,
    };
  }
}

let screenServiceInstance = null;

function getScreenService() {
  if (!screenServiceInstance) {
    screenServiceInstance = new ScreenService();
  }
  return screenServiceInstance;
}

module.exports = { ScreenService, getScreenService };
