import { readFile } from 'node:fs/promises';
import { normalizeFindings } from './normalize.js';
import type { NormalizeResult } from './types.js';

/** Reads findings.json (`{ _meta, findings: [...] }` or a bare array) and normalises it. */
export async function loadFindings(path: string): Promise<NormalizeResult> {
  const json: unknown = JSON.parse(await readFile(path, 'utf8'));
  const list = Array.isArray(json) ? json : (json as { findings?: unknown }).findings;

  if (!Array.isArray(list)) {
    throw new Error(`${path}: expected an array of findings`);
  }

  return normalizeFindings(list);
}
