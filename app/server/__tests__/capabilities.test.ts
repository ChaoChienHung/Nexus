import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  probeMentorion,
  resolveLiveMentorionEndpoints,
  type FetchLike,
} from '../integrations/mentorion';

const mentorionHealth = {
  ok: true,
  status: 200,
  json: async () => ({ status: 'ok', service: 'mentorion' }),
};

describe('probeMentorion capability detection', () => {
  it('returns unconfigured immediately when apiUrl is null', async () => {
    let called = false;
    const mockFetch: FetchLike = async () => {
      called = true;
      return mentorionHealth;
    };
    const cap = await probeMentorion(null, { fetchImpl: mockFetch });
    expect(called).toBe(false);
    expect(cap.configured).toBe(false);
    expect(cap.online).toBe(false);
    expect(cap.apiUrl).toBeNull();
  });

  it('reports online when /health succeeds', async () => {
    const urls: string[] = [];
    const mockFetch: FetchLike = async (url) => {
      urls.push(url);
      return mentorionHealth;
    };
    const cap = await probeMentorion('http://localhost:8000/', { fetchImpl: mockFetch });
    expect(urls).toEqual(['http://localhost:8000/health']);
    expect(cap.configured).toBe(true);
    expect(cap.online).toBe(true);
    expect(cap.apiUrl).toBe('http://localhost:8000');
  });

  it('reports offline when another app answers at the address', async () => {
    const answers = [
      { ok: false, status: 404, json: async () => ({ detail: 'Not Found' }) },
      { ok: true, status: 200, json: async () => ({ status: 'ok' }) },
      {
        ok: true,
        status: 200,
        json: async () => {
          throw new SyntaxError('not JSON');
        },
      },
    ];
    for (const answer of answers) {
      const urls: string[] = [];
      const mockFetch: FetchLike = async (url) => {
        urls.push(url);
        return answer;
      };
      const cap = await probeMentorion('http://localhost:8000', { fetchImpl: mockFetch });
      expect(urls).toEqual(['http://localhost:8000/health']);
      expect(cap.configured).toBe(true);
      expect(cap.online).toBe(false);
      expect(cap.error).toBeTruthy();
    }
  });

  it('reports offline cleanly when unreachable', async () => {
    const mockFetch: FetchLike = async () => {
      throw new Error('ECONNREFUSED');
    };
    const cap = await probeMentorion('http://localhost:8000', { fetchImpl: mockFetch });
    expect(cap.configured).toBe(true);
    expect(cap.online).toBe(false);
    expect(cap.error).toContain('ECONNREFUSED');
  });

  it('prefers live ~/.mentorion/runtime.json endpoints over static fallbacks', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mentorion-rt-'));
    try {
      const rtPath = path.join(tmpDir, 'runtime.json');
      fs.writeFileSync(
        rtPath,
        JSON.stringify({
          api_url: 'http://127.0.0.1:8088/',
          app_url: 'http://localhost:5175/',
        }),
      );
      const resolved = resolveLiveMentorionEndpoints(
        'http://localhost:8000',
        'http://localhost:5173',
        rtPath,
      );
      expect(resolved).toEqual({
        apiUrl: 'http://127.0.0.1:8088',
        appUrl: 'http://localhost:5175',
      });
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
