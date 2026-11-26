import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, 'data');
const DB_FILE_PATH = path.resolve(DATA_DIR, 'mmps_web_erp_database.json');

interface WebsiteErpDatabase {
  version: number;
  updatedAt: string;
  androidSyncDisabled: boolean;
  modules: Record<string, unknown>;
  media: Record<string, unknown>;
  authorizedEmails: unknown[];
}

function ensureDatabaseFile(): WebsiteErpDatabase {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE_PATH)) {
    const initial: WebsiteErpDatabase = {
      version: 2,
      updatedAt: new Date().toISOString(),
      androidSyncDisabled: true,
      modules: {},
      media: {},
      authorizedEmails: [],
    };
    fs.writeFileSync(DB_FILE_PATH, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_FILE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as WebsiteErpDatabase;
    return {
      version: 2,
      updatedAt: parsed.updatedAt || new Date().toISOString(),
      androidSyncDisabled: true,
      modules: parsed.modules || {},
      media: parsed.media || {},
      authorizedEmails: Array.isArray(parsed.authorizedEmails) ? parsed.authorizedEmails : [],
    };
  } catch {
    return {
      version: 2,
      updatedAt: new Date().toISOString(),
      androidSyncDisabled: true,
      modules: {},
      media: {},
      authorizedEmails: [],
    };
  }
}

function writeDatabaseFile(dbData: WebsiteErpDatabase): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  dbData.updatedAt = new Date().toISOString();
  dbData.androidSyncDisabled = true;
  const tmpPath = `${DB_FILE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(dbData, null, 2), 'utf-8');
  fs.renameSync(tmpPath, DB_FILE_PATH);
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '50mb' }));

  // 1) Read full Website ERP Database (100% Standalone Website Storage, Android App Sync Disabled)
  app.get('/api/web-erp-db', (_req, res) => {
    const dbData = ensureDatabaseFile();
    res.json({
      ok: true,
      androidSyncDisabled: true,
      updatedAt: dbData.updatedAt,
      modules: dbData.modules,
      media: dbData.media,
      authorizedEmails: dbData.authorizedEmails,
    });
  });

  // 2) Save single module or full modules bundle to Website Server Database
  app.post('/api/web-erp-db', (req, res) => {
    try {
      const dbData = ensureDatabaseFile();
      const body = req.body as {
        moduleId?: string;
        data?: unknown;
        modules?: Record<string, unknown>;
        mediaItem?: { mediaId: string; doc: unknown };
        authorizedEmails?: unknown[];
      };

      if (body.moduleId && body.data !== undefined) {
        dbData.modules[body.moduleId] = body.data;
      }
      if (body.modules && typeof body.modules === 'object') {
        dbData.modules = {
          ...dbData.modules,
          ...body.modules,
        };
      }
      if (body.mediaItem && body.mediaItem.mediaId) {
        dbData.media[body.mediaItem.mediaId] = body.mediaItem.doc;
      }
      if (Array.isArray(body.authorizedEmails)) {
        dbData.authorizedEmails = body.authorizedEmails;
      }

      writeDatabaseFile(dbData);
      res.json({
        ok: true,
        androidSyncDisabled: true,
        updatedAt: dbData.updatedAt,
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to save to website server database',
      });
    }
  });

  // Mount Vite middleware in development or static dist in production
  const distPath = path.resolve(__dirname, 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distPath);

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MMPS Standalone Website ERP Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
