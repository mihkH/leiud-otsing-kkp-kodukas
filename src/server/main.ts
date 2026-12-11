import { buildApp } from './app.js';
import { loadConfig } from './config.js';

const config = loadConfig();
const app = await buildApp({ store: {}, config });
await app.listen({ port: config.port, host: config.host });
console.log(`Leiud-otsing kuulab aadressil http://${config.host}:${config.port}`);
