import { createApp } from './app.js';
import { loadConfig } from './config.js';

const config = loadConfig();

createApp().listen(config.PORT, (error) => {
  if (error) {
    throw error;
  }
  console.log(`API listening on http://localhost:${config.PORT}`);
});
