import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    return {
      server: {
        port: 3000,
        host: '0.0.0.0',
      },
      plugins: [react()],
      define: {
        'process.env.REACT_APP_API_URL': JSON.stringify(env.REACT_APP_API_URL || 'https://nodejs-security-backend-93963fc0a87b.herokuapp.com'),
        'process.env.REACT_APP_WS_URL': JSON.stringify(env.REACT_APP_WS_URL || 'wss://nodejs-security-backend-93963fc0a87b.herokuapp.com')
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      }
    };
});
