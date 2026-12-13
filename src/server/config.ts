import path from 'node:path';

export interface Config {
  port: number;
  host: string;
  findingsPath: string;
  /** Origins allowed to call /mcp (MCP spec: servers MUST validate Origin). */
  mcpAllowedOrigins: string[];
  /** Directory with the built React app (index.html + assets). */
  webDistPath: string;
}

type Env = Record<string, string | undefined>;

export function loadConfig(env: Env = process.env): Config {
  const port = Number.parseInt(env.PORT ?? '', 10) || 3000;
  const origins = (env.MCP_ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  return {
    port,
    host: env.HOST || '127.0.0.1',
    findingsPath: env.FINDINGS_PATH || './findings.json',
    mcpAllowedOrigins: origins.length > 0 ? origins : [`http://localhost:${port}`, `http://127.0.0.1:${port}`],
    webDistPath: env.WEB_DIST_PATH || path.resolve('dist/web'),
  };
}
