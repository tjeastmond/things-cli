import { homedir } from 'node:os';
import { join } from 'node:path';
import { mkdir } from 'node:fs/promises';

export interface ThingsConfig {
  authToken?: string;
}

let configDirOverride: string | null = null;

export function setConfigDirOverride(dir: string | null): void {
  configDirOverride = dir;
}

export function getConfigDir(): string {
  if (configDirOverride) {
    return configDirOverride;
  }
  return join(homedir(), '.config', 'things');
}

export function getConfigPath(): string {
  return join(getConfigDir(), 'config.json');
}

export async function readConfig(): Promise<ThingsConfig> {
  const path = getConfigPath();
  const file = Bun.file(path);
  if (!(await file.exists())) {
    return {};
  }
  try {
    return (await file.json()) as ThingsConfig;
  } catch {
    return {};
  }
}

export async function writeConfig(config: ThingsConfig): Promise<void> {
  const dir = getConfigDir();
  await mkdir(dir, { recursive: true });
  await Bun.write(getConfigPath(), JSON.stringify(config, null, 2) + '\n');
}

export async function setAuthToken(token: string): Promise<void> {
  const config = await readConfig();
  config.authToken = token;
  await writeConfig(config);
}

export async function resolveAuthToken(flagToken?: string): Promise<string | null> {
  if (flagToken) {
    return flagToken;
  }
  const envToken = process.env.THINGS_AUTH_TOKEN;
  if (envToken) {
    return envToken;
  }
  const config = await readConfig();
  return config.authToken ?? null;
}

export async function hasAuthToken(): Promise<boolean> {
  const token = await resolveAuthToken();
  return token !== null && token.length > 0;
}
