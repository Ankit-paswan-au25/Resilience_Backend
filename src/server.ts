import 'dotenv/config';
import { createApp } from './app';
import { env } from './utils/env';

const app = createApp();

app.listen(env.port, () => {
  console.log(`Server listening on port ${env.port} (${env.nodeEnv})`);
});
