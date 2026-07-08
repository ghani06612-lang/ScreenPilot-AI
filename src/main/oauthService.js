'use strict';

const { BrowserWindow, session } = require('electron');
const http = require('http');
const crypto = require('crypto');
const { URL } = require('url');

const PROVIDERS = {
  google: {
    authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    userUrl: 'https://www.googleapis.com/oauth2/v2/userinfo',
    scope: 'openid email profile',
    envId: 'GOOGLE_CLIENT_ID',
    envSecret: 'GOOGLE_CLIENT_SECRET',
  },
  github: {
    authUrl: 'https://github.com/login/oauth/authorize',
    tokenUrl: 'https://github.com/login/oauth/access_token',
    userUrl: 'https://api.github.com/user',
    scope: 'read:user user:email',
    envId: 'GITHUB_CLIENT_ID',
    envSecret: 'GITHUB_CLIENT_SECRET',
    headers: { Accept: 'application/json', 'User-Agent': 'ScreenPilot-AI' },
  },
  microsoft: {
    authUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize',
    tokenUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/token',
    userUrl: 'https://graph.microsoft.com/v1.0/me',
    scope: 'openid profile email User.Read',
    envId: 'MICROSOFT_CLIENT_ID',
    envSecret: 'MICROSOFT_CLIENT_SECRET',
  },
};

function base64Url(buf) {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function createPkce() {
  const verifier = base64Url(crypto.randomBytes(32));
  const challenge = base64Url(crypto.createHash('sha256').update(verifier).digest());
  return { verifier, challenge };
}

function startCallbackServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer();
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      resolve({
        port,
        redirectUri: `http://127.0.0.1:${port}/callback`,
        waitForCode: () =>
          new Promise((res, rej) => {
            server.on('request', (req, resHttp) => {
              try {
                const u = new URL(req.url, `http://127.0.0.1:${port}`);
                if (u.pathname !== '/callback') {
                  resHttp.writeHead(404);
                  resHttp.end();
                  return;
                }
                const code = u.searchParams.get('code');
                const error = u.searchParams.get('error');
                resHttp.writeHead(200, { 'Content-Type': 'text/html' });
                resHttp.end(
                  '<html><body style="font-family:sans-serif;text-align:center;padding:40px"><h2>Login complete</h2><p>You can close this window and return to ScreenPilot AI.</p></body></html>'
                );
                server.close();
                if (error) rej(new Error(error));
                else if (code) res(code);
                else rej(new Error('No authorization code received.'));
              } catch (err) {
                server.close();
                rej(err);
              }
            });
          }),
      });
    });
    server.on('error', reject);
  });
}

async function exchangeToken(provider, code, redirectUri, verifier) {
  const cfg = PROVIDERS[provider];
  const clientId = process.env[cfg.envId];
  const clientSecret = process.env[cfg.envSecret] || '';

  const body = new URLSearchParams({
    client_id: clientId,
    code,
    redirect_uri: redirectUri,
    grant_type: 'authorization_code',
    code_verifier: verifier,
  });
  if (clientSecret) body.set('client_secret', clientSecret);

  const response = await fetch(cfg.tokenUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      ...(cfg.headers || {}),
    },
    body,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error_description || data.error || 'Token exchange failed');
  return data.access_token;
}

async function fetchProfile(provider, accessToken) {
  const cfg = PROVIDERS[provider];
  const response = await fetch(cfg.userUrl, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(cfg.headers || {}),
    },
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message || 'Could not fetch profile');

  if (provider === 'google') {
    return { name: data.name, email: data.email, avatar: data.picture };
  }
  if (provider === 'github') {
    return {
      name: data.name || data.login,
      email: data.email || `${data.login}@users.noreply.github.com`,
      avatar: data.avatar_url,
    };
  }
  if (provider === 'microsoft') {
    return {
      name: data.displayName,
      email: data.mail || data.userPrincipalName,
      avatar: null,
    };
  }
  return { name: 'User', email: '', avatar: null };
}

async function startOAuthLogin(provider) {
  const cfg = PROVIDERS[provider];
  if (!cfg) throw new Error(`Unknown provider: ${provider}`);

  const clientId = process.env[cfg.envId];
  if (!clientId) {
    throw new Error(
      `${cfg.envId} is not set. Add your OAuth client ID to the .env file to enable ${provider} login.`
    );
  }

  const { port, redirectUri, waitForCode } = await startCallbackServer();
  const { verifier, challenge } = createPkce();

  const authParams = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: cfg.scope,
    code_challenge: challenge,
    code_challenge_method: 'S256',
    prompt: 'select_account',
  });

  const authWindow = new BrowserWindow({
    width: 520,
    height: 720,
    show: true,
    autoHideMenuBar: true,
    title: `Sign in with ${provider}`,
    webPreferences: { nodeIntegration: false, contextIsolation: true },
  });

  const authUrl = `${cfg.authUrl}?${authParams}`;
  authWindow.loadURL(authUrl);

  authWindow.webContents.on('will-redirect', (_e, url) => {
    if (url.startsWith(redirectUri)) authWindow.close();
  });
  authWindow.webContents.on('will-navigate', (_e, url) => {
    if (url.startsWith(redirectUri)) authWindow.close();
  });
  authWindow.on('closed', () => {
    /* user closed early — waitForCode may reject via timeout */
  });

  const codePromise = waitForCode();
  const timeout = new Promise((_, rej) =>
    setTimeout(() => rej(new Error('Login timed out. Please try again.')), 120000)
  );

  const code = await Promise.race([codePromise, timeout]);
  authWindow.destroy();

  const token = await exchangeToken(provider, code, redirectUri, verifier);
  return fetchProfile(provider, token);
}

module.exports = { startOAuthLogin, PROVIDERS };
