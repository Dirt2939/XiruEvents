import { createReadStream, existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';

const rootDir = resolve(process.cwd());
const sourceDir = resolve(rootDir, 'src');
const publicConfigKeys = ['APP_NAME', 'APP_ENV', 'APP_PORT', 'SUPABASE_URL', 'SUPABASE_ANON_KEY', 'PAYMENTS_MODE'];
const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon'
};

function parseEnvFile() {
  const envPath = join(rootDir, '.env');
  if (!existsSync(envPath)) return {};

  return readFileSync(envPath, 'utf8')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'))
    .reduce((env, line) => {
      const index = line.indexOf('=');
      if (index === -1) return env;
      const key = line.slice(0, index).trim();
      const value = line.slice(index + 1).trim().replace(/^["']|["']$/g, '');
      env[key] = value;
      return env;
    }, {});
}

function getPublicConfig() {
  const fileEnv = parseEnvFile();
  return publicConfigKeys.reduce((config, key) => {
    config[key] = process.env[key] ?? fileEnv[key] ?? '';
    return config;
  }, {});
}

function sendConfig(response) {
  const config = JSON.stringify(getPublicConfig());
  response.writeHead(200, responseHeaders('text/javascript; charset=utf-8'));
  response.end(`window.__XIRU_CONFIG__ = ${config};`);
}

function responseHeaders(contentType) {
  return {
    'Content-Type': contentType,
    'Content-Security-Policy': "default-src 'self'; script-src 'self' https://esm.sh; style-src 'self'; img-src 'self' data:; connect-src 'self' https:; font-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY'
  };
}

function sendFile(filePath, response) {
  const type = contentTypes[extname(filePath)] ?? 'application/octet-stream';
  response.writeHead(200, responseHeaders(type));
  createReadStream(filePath).pipe(response);
}

function resolveRequestPath(url) {
  const pathname = decodeURIComponent(new URL(url, 'http://localhost').pathname);
  if (pathname === '/' || pathname === '/index.html') return join(rootDir, 'index.html');
  if (pathname.split('/').some((segment) => segment.startsWith('.'))) return null;
  if (!pathname.startsWith('/src/')) {
    return extname(pathname) ? null : join(rootDir, 'index.html');
  }

  const relativePath = normalize(pathname.slice('/src/'.length));
  const filePath = resolve(sourceDir, relativePath);
  if (filePath !== sourceDir && !filePath.startsWith(`${sourceDir}\\`)) return null;
  return existsSync(filePath) ? filePath : null;
}

const server = createServer((request, response) => {
  if (request.url === '/config.js') {
    sendConfig(response);
    return;
  }

  const filePath = resolveRequestPath(request.url);
  if (!filePath) {
    response.writeHead(404, responseHeaders('text/plain; charset=utf-8'));
    response.end('Not found');
    return;
  }

  sendFile(filePath, response);
});

const config = getPublicConfig();
const port = Number(config.APP_PORT || process.env.PORT || 3000);

server.listen(port, () => {
  console.log(`Xiru Events rodando em http://localhost:${port}`);
});
