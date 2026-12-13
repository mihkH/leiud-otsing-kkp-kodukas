import type { FastifyInstance } from 'fastify';
import type { FindingsStore } from '../data/store.js';
import { BadRequestError, parseSearchParams } from './params.js';

export async function registerApi(app: FastifyInstance, store: FindingsStore): Promise<void> {
  const { index } = store;

  app.get('/api/findings', async (req, reply) => {
    try {
      return index.search(parseSearchParams(req.query as Record<string, string | string[]>));
    } catch (err) {
      if (err instanceof BadRequestError) {
        return reply.code(400).send({ error: err.message });
      }

      throw err;
    }
  });

  app.get<{ Params: { id: string } }>('/api/findings/:id', async (req, reply) => {
    const finding = index.get(req.params.id);

    if (!finding) {
      return reply.code(404).send({ error: `Leidu ${req.params.id} ei leitud` });
    }

    const related = index.byEntity(finding.entity).filter((f) => f.id !== finding.id);

    return { finding, related };
  });

  app.get('/api/cases', async () => index.listCases());
  app.get('/api/types', async () => index.listTypes());
  app.get('/api/stats', async () => store.stats);

  app.all('/api/*', async (_req, reply) => reply.code(404).send({ error: 'Tundmatu API otspunkt' }));
}
