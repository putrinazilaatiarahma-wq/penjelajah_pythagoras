import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  HttpError,
  handleArriveStation,
  handleSubmitAnswer,
  handleTeacherRoomAction,
  isAdminSdkConfigured,
  verifyAdminRtdbConnection,
  verifyFirebaseIdToken,
} from './server/firebaseBackend.ts';
import { PUBLIC_QUESTIONS } from './server/questions.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT || 3000);

  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (req.query.deep === '1') {
      const dbStatus = await verifyAdminRtdbConnection();
      res.json({
        ok: true,
        adminSdkConfigured: dbStatus.configured,
        adminRtdbConnected: dbStatus.connected,
        adminReason: dbStatus.reason || null,
        questionCount: PUBLIC_QUESTIONS.length,
        serverNow: Date.now(),
      });
      return;
    }
    res.json({
      ok: true,
      adminSdkConfigured: isAdminSdkConfigured(),
      questionCount: PUBLIC_QUESTIONS.length,
      serverNow: Date.now(),
    });
  });

  let pendingBuild: Promise<void> | null = null;
  async function ensureBuiltDist(): Promise<string> {
    const distDir = path.resolve(__dirname, 'dist');
    const distIndex = path.join(distDir, 'index.html');
    if (fs.existsSync(distIndex)) {
      return distDir;
    }
    if (!pendingBuild) {
      pendingBuild = (async () => {
        const { build } = await import('vite');
        await build();
      })().finally(() => {
        pendingBuild = null;
      });
    }
    await pendingBuild;
    return distDir;
  }

  app.get('/api/questions', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ questions: PUBLIC_QUESTIONS, serverNow: Date.now() });
  });

  app.get('/api/download-html', async (req, res) => {
    try {
      const mode = req.query.mode === 'source' ? 'source' : 'bundle';
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Type', 'text/html; charset=utf-8');

      if (mode === 'source') {
        const srcHtmlPath = path.resolve(__dirname, 'index.html');
        const html = fs.readFileSync(srcHtmlPath, 'utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="index.html"');
        res.send(html);
        return;
      }

      const distDir = await ensureBuiltDist();
      const distIndexPath = path.join(distDir, 'index.html');
      let html = fs.readFileSync(distIndexPath, 'utf-8');

      const assetDataUriCache = new Map<string, string>();
      const mimeByExt: Record<string, string> = {
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.png': 'image/png',
        '.webp': 'image/webp',
        '.svg': 'image/svg+xml',
        '.gif': 'image/gif',
      };

      const inlineLocalImages = (text: string): string =>
        text.replace(
          /\/(src\/assets\/images|assets)\/([A-Za-z0-9_.\-/]+\.(?:png|jpe?g|webp|svg|gif))/gi,
          (fullMatch, folder: string, fileRel: string) => {
            const cacheKey = `/${folder}/${fileRel}`;
            const cached = assetDataUriCache.get(cacheKey);
            if (cached) return cached;

            const ext = path.extname(fileRel).toLowerCase();
            const mime = mimeByExt[ext];
            if (!mime) return fullMatch;

            const candidateRoots = [
              path.resolve(distDir, folder),
              path.resolve(__dirname, folder),
            ];
            for (const rootDir of candidateRoots) {
              const candidatePath = path.resolve(rootDir, fileRel);
              if (
                candidatePath.startsWith(rootDir + path.sep) &&
                fs.existsSync(candidatePath) &&
                fs.statSync(candidatePath).isFile()
              ) {
                const b64 = fs.readFileSync(candidatePath).toString('base64');
                const dataUri = `data:${mime};base64,${b64}`;
                assetDataUriCache.set(cacheKey, dataUri);
                return dataUri;
              }
            }
            return fullMatch;
          }
        );

      // Inline compiled stylesheets from dist/assets
      html = html.replace(
        /<link\s+[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["'][^>]*>/gi,
        (tag, href: string) => {
          const cleanRel = href.replace(/^\/+/, '').split('?')[0];
          const assetPath = path.resolve(distDir, cleanRel);
          if (!assetPath.startsWith(distDir + path.sep) || !fs.existsSync(assetPath)) {
            return tag;
          }
          const css = inlineLocalImages(fs.readFileSync(assetPath, 'utf-8')).replace(
            /<\/style/gi,
            '<\\/style'
          );
          return `<style>\n${css}\n</style>`;
        }
      );

      // Remove modulepreload links for local assets since scripts are inlined
      html = html.replace(
        /<link\s+[^>]*rel=["']modulepreload["'][^>]*href=["']\/?assets\/[^"']+["'][^>]*>\s*/gi,
        ''
      );

      // Inline compiled ES module scripts safely using base64 data URI (with local images embedded)
      html = html.replace(
        /<script\s+[^>]*type=["']module["'][^>]*src=["']([^"']+)["'][^>]*><\/script>/gi,
        (tag, src: string) => {
          const cleanRel = src.replace(/^\/+/, '').split('?')[0];
          const assetPath = path.resolve(distDir, cleanRel);
          if (!assetPath.startsWith(distDir + path.sep) || !fs.existsSync(assetPath)) {
            return tag;
          }
          const jsText = inlineLocalImages(fs.readFileSync(assetPath, 'utf-8'));
          const jsB64 = Buffer.from(jsText, 'utf-8').toString('base64');
          return `<script type="module" src="data:text/javascript;base64,${jsB64}"></script>`;
        }
      );

      html = inlineLocalImages(html);

      res.setHeader(
        'Content-Disposition',
        'attachment; filename="petualangan-pythagoras.html"'
      );
      res.send(html);
    } catch (err) {
      console.error('[/api/download-html] Error:', err);
      res.status(500).json({ error: 'Gagal menyiapkan file HTML untuk diunduh.' });
    }
  });

  app.post('/api/stations/arrive', async (req, res) => {
    try {
      const user = await verifyFirebaseIdToken(req.headers.authorization);
      const result = await handleArriveStation(user, {
        roomId: req.body?.roomId,
        questionIndex: req.body?.questionIndex,
      });
      res.json(result);
    } catch (err) {
      if (err instanceof HttpError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      console.error('[/api/stations/arrive] Error:', err);
      res.status(500).json({ error: 'Terjadi kesalahan server saat mencatat kedatangan pos.' });
    }
  });

  app.post('/api/answers/submit', async (req, res) => {
    try {
      const user = await verifyFirebaseIdToken(req.headers.authorization);
      const result = await handleSubmitAnswer(user, {
        roomId: req.body?.roomId,
        questionIndex: req.body?.questionIndex,
        choice: req.body?.choice,
        timeout: req.body?.timeout,
      });
      res.json(result);
    } catch (err) {
      if (err instanceof HttpError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      console.error('[/api/answers/submit] Error:', err);
      res.status(500).json({ error: 'Terjadi kesalahan server saat menilai jawaban.' });
    }
  });

  app.post('/api/teacher/room-action', async (req, res) => {
    try {
      const user = await verifyFirebaseIdToken(req.headers.authorization);
      const result = await handleTeacherRoomAction(user, {
        action: req.body?.action,
        roomId: req.body?.roomId,
        expectedIndex: req.body?.expectedIndex,
        duration: req.body?.duration,
      });
      res.json(result);
    } catch (err) {
      if (err instanceof HttpError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      console.error('[/api/teacher/room-action] Error:', err);
      res.status(500).json({ error: 'Terjadi kesalahan server saat memproses room.' });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Petualangan Pythagoras server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
