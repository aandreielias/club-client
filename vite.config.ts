/// <reference types="vitest/config" />
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

const MAP_TILES = 'https://tiles.openfreemap.org';

/** http builds: every import of the mock (code, seed data, demo files) resolves to an empty module, so none of it ships. */
function withoutMock(env: Record<string, string>): Plugin {
  const empty = '\0empty-mock';
  return {
    name: 'without-mock',
    apply: 'build',
    enforce: 'pre',
    resolveId: (id) => (env.VITE_API_MODE === 'http' && /(^|\/)mock(\/[\w.-]+)?$/.test(id) ? empty : null),
    load: (id) => (id === empty ? 'export {};' : null),
  };
}

/**
 * Content Security Policy as a meta tag (kept with the build; Cloudflare Pages could send it as a header too), built only: the dev server needs its own
 * HMR socket and inline helpers. API, Supabase (auth), the file storage (presigned R2 links) and map tiles are the only other origins.
 */
function csp(env: Record<string, string>): Plugin {
  const api = env.VITE_API_URL ?? '';
  const supabase = env.VITE_SUPABASE_URL ?? '';
  const storage = env.VITE_STORAGE_URL ?? '';
  // blob: document previews read the content they downloaded as an object URL (mock links are object URLs too).
  const connect = ["'self'", 'blob:', api, api.replace(/^http/, 'ws'), supabase, storage, MAP_TILES].filter(Boolean).join(' ');
  const images = ["'self'", 'blob:', 'data:', storage, MAP_TILES].filter(Boolean).join(' ');
  const policy = [
    "default-src 'self'",
    "script-src 'self'",
    // ThemeService writes a <style> tag and Svelte sets style attributes.
    "style-src 'self' 'unsafe-inline'",
    `img-src ${images}`,
    "font-src 'self' data:",
    `connect-src ${connect}`,
    "worker-src 'self' blob:",
    "frame-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');
  return {
    name: 'club-csp',
    apply: 'build',
    transformIndexHtml: (html) => html.replace('<head>', `<head>\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`),
  };
}

// Root base: the app lives at app.<domain>/, and deep links (`/tasks/<id>`) load the same index.html and assets.
export default defineConfig(({ mode }) => ({
  base: '/',
  plugins: [svelte(), withoutMock(loadEnv(mode, '.', 'VITE_')), csp(loadEnv(mode, '.', 'VITE_'))],
  // MapLibre's worker is a module (src/ui/LocationMap.svelte loads it by URL).
  worker: { format: 'es' },
  // the mock-server flows take ~1 s locally and several on CI runners
  test: { include: ['src/**/*.test.ts'], testTimeout: 20_000, css: { include: [/\.css/] } },
}));
