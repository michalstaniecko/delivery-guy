import { createGameServer } from './gameServer';
import { readServerConfig } from './serverConfig';

const config = readServerConfig(process.env);
const server = createGameServer(config);
if (config.simulatedLatencyMs > 0) server.simulateLatency(config.simulatedLatencyMs);
await server.listen(config.port);
console.log(`Rattletown server listens on port ${config.port}`);
