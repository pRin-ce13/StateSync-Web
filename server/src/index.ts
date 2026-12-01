import { env, isSupabaseConfigured } from './config/env.js';
import { createApp } from './app.js';

const app = createApp();

app.listen(env.port, () => {
  console.log(
    `[StateSync API] Listening on http://localhost:${env.port} (storage=${
      isSupabaseConfigured ? 'supabase' : 'local-file'
    }, demoMode=${env.enableDemoMode})`
  );
});
