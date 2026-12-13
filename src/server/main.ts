import { buildApp } from './app.js';
import { loadConfig } from './config.js';
import { loadFindings } from './data/load.js';
import { createStore } from './data/store.js';
import { installShutdownHandlers } from './shutdown.js';

const config = loadConfig();
const result = await loadFindings(config.findingsPath);
const app = await buildApp({ store: createStore(result), config, logger: true });

app.log.info(result.stats, 'Leiud laaditud ja normaliseeritud');
installShutdownHandlers(app);
await app.listen({ port: config.port, host: config.host });
