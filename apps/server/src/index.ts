import { readConfig } from './config.js';
import { createGameServer } from './server.js';

let server: ReturnType<typeof createGameServer> | undefined;
try {
  const config = readConfig();
  server = createGameServer(config);
  const port = await server.listen();
  console.log(`GAME_READY ${JSON.stringify({ host: config.host, port, environment: config.environment })}`);
  const shutdown = () => {
    void server?.close().then(() => {
      process.exitCode = 0;
      if (process.connected) process.disconnect();
    }).catch(() => {
      process.exitCode = 1;
      if (process.connected) process.disconnect();
    });
  };
  process.on('message', message => {
    if (message && typeof message === 'object' && 'type' in message && message.type === 'game.shutdown') shutdown();
  });
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
} catch (error) {
  console.error(`Không khởi động được GAME server: ${error instanceof Error ? error.message : 'Lỗi không xác định'}`);
  await server?.close();
  process.exitCode = 1;
}
