import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  root: '.',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        docsGettingStarted: resolve(__dirname, 'docs/getting-started/index.html'),
        docsSmtp: resolve(__dirname, 'docs/smtp/index.html'),
        docsTesting: resolve(__dirname, 'docs/testing/index.html'),
        docsAttachments: resolve(__dirname, 'docs/attachments/index.html'),
        docsErrors: resolve(__dirname, 'docs/errors/index.html'),
        docsSecurity: resolve(__dirname, 'docs/security/index.html'),
        docsArchitecture: resolve(__dirname, 'docs/architecture/index.html'),
        docsTroubleshooting: resolve(__dirname, 'docs/troubleshooting/index.html'),
        compareNodemailer: resolve(__dirname, 'compare/nodemailer/index.html'),
        benchmarks: resolve(__dirname, 'benchmarks/index.html'),
        playground: resolve(__dirname, 'playground/index.html'),
        changelog: resolve(__dirname, 'changelog/index.html'),
        guideExpress: resolve(__dirname, 'guides/express-email/index.html'),
        guideNextjs: resolve(__dirname, 'guides/nextjs-email/index.html'),
        guideFastify: resolve(__dirname, 'guides/fastify-email/index.html'),
        guideVitest: resolve(__dirname, 'guides/testing-email-with-vitest/index.html'),
        guideStreaming: resolve(__dirname, 'guides/streaming-large-attachments/index.html'),
      },
    },
  },
});
