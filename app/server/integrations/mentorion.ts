import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { MentorionCapability } from '../types';

export const DEFAULT_MENTORION_RUNTIME_FILE = path.join(
  os.homedir(),
  '.mentorion',
  'runtime.json',
);

export interface MentorionRuntimeInfo {
  apiUrl: string | null;
  appUrl: string | null;
}

export function readMentorionRuntimeFile(
  runtimeFilePath: string = DEFAULT_MENTORION_RUNTIME_FILE,
): MentorionRuntimeInfo | null {
  try {
    if (!fs.existsSync(runtimeFilePath)) return null;
    const raw = JSON.parse(fs.readFileSync(runtimeFilePath, 'utf-8')) as {
      api_url?: string;
      app_url?: string;
    };
    const apiUrl = raw.api_url?.trim().replace(/\/+$/, '') || null;
    const appUrl = raw.app_url?.trim().replace(/\/+$/, '') || null;
    if (!apiUrl && !appUrl) return null;
    return { apiUrl, appUrl };
  } catch {
    return null;
  }
}

export function resolveLiveMentorionEndpoints(
  fallbackApiUrl: string | null,
  fallbackAppUrl: string | null,
  runtimeFilePath: string = DEFAULT_MENTORION_RUNTIME_FILE,
): MentorionRuntimeInfo {
  const runtime = readMentorionRuntimeFile(runtimeFilePath);
  return {
    apiUrl: runtime?.apiUrl ?? fallbackApiUrl ?? null,
    appUrl: runtime?.appUrl ?? fallbackAppUrl ?? null,
  };
}

export type FetchLike = (
  input: string,
  init?: { method?: string; signal?: AbortSignal; headers?: Record<string, string>; body?: string },
) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

/**
 * Probes a configured Mentorion backend with a short timeout so Nexus startup
 * never blocks when Mentorion is offline.
 * Only a `/health` that names the `mentorion` service counts: `runtime.json` can be
 * stale, and another local app may be answering at the same address.
 */
export async function probeMentorion(
  apiUrl: string | null,
  options: { timeoutMs?: number; fetchImpl?: FetchLike } = {},
): Promise<MentorionCapability> {
  const checkedAt = new Date().toISOString();
  if (!apiUrl) {
    return { configured: false, online: false, apiUrl: null, checkedAt };
  }

  const fetchImpl: FetchLike = options.fetchImpl ?? (globalThis.fetch as unknown as FetchLike);
  const base = apiUrl.replace(/\/+$/, '');
  const offline = (error: string): MentorionCapability => ({
    configured: true,
    online: false,
    apiUrl: base,
    checkedAt,
    error,
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 400);
  try {
    const res = await fetchImpl(`${base}/health`, { method: 'GET', signal: controller.signal });
    if (!res.ok) return offline(`HTTP ${res.status}`);
    const body = (await res.json().catch(() => null)) as { service?: unknown } | null;
    if (body?.service !== 'mentorion') return offline('Another app is answering at this address');
    return { configured: true, online: true, apiUrl: base, checkedAt };
  } catch (err) {
    return offline(err instanceof Error ? err.message : String(err));
  } finally {
    clearTimeout(timer);
  }
}
