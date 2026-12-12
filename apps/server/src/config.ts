import { readFileSync } from 'node:fs';
import { isIP } from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

// Works from src/config.ts and the bundled dist/index.js.
export const PROJECT_ROOT = fileURLToPath(new URL('../../../', import.meta.url));
export const ENVIRONMENTS = ['demo', 'test', 'load', 'tournament'] as const;
export type GameEnvironment = typeof ENVIRONMENTS[number];

export interface ServerConfig {
  environment: GameEnvironment;
  host: string;
  port: number;
  dataDir: string;
  databasePath: string;
  webOrigin: string;
  additionalWebOrigins: string[];
  hostSecret: string;
}

export function readConfig(
  env: NodeJS.ProcessEnv = process.env,
  root = PROJECT_ROOT,
): ServerConfig {
  let fileValues: NodeJS.ProcessEnv = {};
  if (env.GAME_ENV_FILE !== 'none') {
    try {
      fileValues = parseEnv(readFileSync(path.resolve(root, env.GAME_ENV_FILE || '.env'), 'utf8'));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }
  const values = { ...fileValues, ...env };
  const environment = values.GAME_ENV || 'demo';
  if (!ENVIRONMENTS.includes(environment as GameEnvironment)) {
    throw new Error('GAME_ENV phải là demo, test, load hoặc tournament.');
  }
  const host = values.GAME_HOST || '0.0.0.0';
  if (!isIP(host) && host !== 'localhost') throw new Error('GAME_HOST phải là địa chỉ IP hoặc localhost.');
  const portText = values.GAME_PORT || '3001';
  const port = Number(portText);
  if (!/^\d+$/.test(portText) || !Number.isInteger(port) || port > 65535 || port < (environment === 'test' || environment === 'load' ? 0 : 1)) {
    throw new Error('GAME_PORT phải là số nguyên từ 1 đến 65535 (test/load cho phép 0).');
  }
  const hostSecret = values.GAME_HOST_SECRET || '';
  if (hostSecret.length < 32 || hostSecret === 'replace-with-a-random-secret' || hostSecret.trim() !== hostSecret) {
    throw new Error('GAME_HOST_SECRET cần ít nhất 32 ký tự, hãy tạo bí mật mới trong .env.');
  }
  const parseOrigin = (value: string, variable: string): string => {
    let origin: URL;
    try { origin = new URL(value); }
    catch { throw new Error(`${variable} phải là origin HTTP/HTTPS hợp lệ.`); }
    if (!['http:', 'https:'].includes(origin.protocol) || origin.username || origin.password || origin.pathname !== '/' || origin.search || origin.hash) {
      throw new Error(`${variable} chỉ gồm giao thức, tên máy và cổng.`);
    }
    return origin.origin;
  };
  const webOrigin = parseOrigin(values.GAME_WEB_ORIGIN || 'http://localhost:5173', 'GAME_WEB_ORIGIN');
  const additionalWebOrigins = (values.GAME_ADDITIONAL_WEB_ORIGINS || '')
    .split(',').map((value) => value.trim()).filter(Boolean)
    .map((value) => parseOrigin(value, 'GAME_ADDITIONAL_WEB_ORIGINS'))
    .filter((value) => value !== webOrigin);
  const dataDir = path.resolve(root, values.GAME_DATA_DIR || 'data');
  return {
    environment: environment as GameEnvironment,
    host, port, hostSecret, dataDir,
    databasePath: path.join(dataDir, environment, 'game.sqlite'),
    webOrigin,
    additionalWebOrigins: [...new Set(additionalWebOrigins)],
  };
}
