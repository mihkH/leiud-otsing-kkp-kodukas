import { toNodeHandler } from '@modelcontextprotocol/node';
import { createMcpHandler } from '@modelcontextprotocol/server';
import type { FastifyInstance } from 'fastify';
import type { Config } from '../config.js';
import type { FindingsStore } from '../data/store.js';
import { createFindingsMcpServer } from './server.js';

/**
 * Mounts the MCP Streamable HTTP endpoint at /mcp.
 * The SDK's createMcpHandler implements protocol 2026-07-28 (stateless, per-request
 * server instance, server/discover, header checks); 2025-era clients are served by
 * its stateless legacy fallback. Origin validation is ours (the spec makes it a MUST).
 */
export function registerMcp(app: FastifyInstance, store: FindingsStore, config: Config): void {
  const handler = createMcpHandler(() => createFindingsMcpServer(store), {
    legacy: 'stateless',
    onerror: (err) => app.log.warn({ err }, 'MCP request rejected'),
  });
  const node = toNodeHandler(handler, { onerror: (err) => app.log.error({ err }, 'MCP handler failed') });
  const allowed = new Set(config.mcpAllowedOrigins);

  app.route({
    method: ['GET', 'POST', 'DELETE'],
    url: '/mcp',
    handler: async (req, reply) => {
      reply.hijack();
      const origin = req.headers.origin;

      if (origin !== undefined && !allowed.has(origin)) {
        // Written raw (chunked, like the SDK's own responses): some local antivirus
        // HTTP proxies rewrite fixed-length responses on */mcp paths and corrupt them.
        reply.raw.writeHead(403, { 'content-type': 'application/json' });
        reply.raw.end(
          JSON.stringify({
            jsonrpc: '2.0',
            id: null,
            error: { code: -32600, message: `Forbidden: origin ${origin} is not allowed` },
          }),
        );

        return;
      }

      await node(req.raw, reply.raw, req.body);
    },
  });
}
