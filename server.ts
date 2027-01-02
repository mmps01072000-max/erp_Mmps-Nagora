import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import zlib from 'zlib';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.resolve(__dirname, 'data');
const DB_FILE_PATH = path.resolve(DATA_DIR, 'mmps_web_erp_database.json');

interface SchoolTenantEntry {
  id: string;
  code: string;
  schoolName: string;
  tagLine?: string;
  address: string;
  district: string;
  state: string;
  pinCode?: string;
  phone: string;
  email?: string;
  uDiseCode?: string;
  affiliationBoard?: string;
  principalName: string;
  adminLoginId: string;
  adminPassword: string;
  isPrimary?: boolean;
  isActive: boolean;
  planName?: string;
  validUntil?: string;
  createdAt: string;
}

const DEFAULT_PRIMARY_SCHOOL: SchoolTenantEntry = {
  id: 'mmps_nagora',
  code: 'MMPS-01',
  schoolName: 'Madani Memorial Public School',
  tagLine: 'Knowledge · Character · Excellence',
  address: 'Nagora, Tehsil Badnawar',
  district: 'Dhar',
  state: 'Madhya Pradesh',
  pinCode: '454001',
  phone: '',
  email: 'mmps55864@gmail.com',
  uDiseCode: '',
  affiliationBoard: 'MPBSE / CBSE',
  principalName: 'Master Super Admin',
  adminLoginId: 'mmps55864@gmail.com',
  adminPassword: '1234',
  isPrimary: true,
  isActive: true,
  planName: 'Master Owner (Primary School)',
  validUntil: 'Lifetime',
  createdAt: '2026-01-01',
};

interface WebsiteErpDatabase {
  version: number;
  updatedAt: string;
  androidSyncDisabled: boolean;
  modules: Record<string, unknown>;
  moduleTimestamps?: Record<string, number>;
  media: Record<string, unknown>;
  authorizedEmails: unknown[];
  schoolsRegistry?: SchoolTenantEntry[];
}

function getDbFilePathForSchool(schoolId?: string): string {
  const cleanId = (schoolId || 'mmps_nagora').trim();
  if (!cleanId || cleanId === 'mmps_nagora') {
    return DB_FILE_PATH;
  }
  const safeId = cleanId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80);
  const resolved = path.resolve(DATA_DIR, `school_${safeId}_database.json`);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    return DB_FILE_PATH;
  }
  return resolved;
}

function normalizeSchoolsRegistry(list?: SchoolTenantEntry[]): SchoolTenantEntry[] {
  const existing = Array.isArray(list) ? list : [];
  const primary = existing.find((s) => s.id === 'mmps_nagora');
  const mergedPrimary: SchoolTenantEntry = primary
    ? { ...DEFAULT_PRIMARY_SCHOOL, ...primary, id: 'mmps_nagora', isPrimary: true, isActive: true }
    : DEFAULT_PRIMARY_SCHOOL;
  const others = existing.filter((s) => s && s.id && s.id !== 'mmps_nagora');
  return [mergedPrimary, ...others];
}

function ensureDatabaseFile(schoolId?: string): WebsiteErpDatabase {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const targetPath = getDbFilePathForSchool(schoolId);
  const isPrimary = targetPath === DB_FILE_PATH;

  if (!fs.existsSync(targetPath)) {
    const initial: WebsiteErpDatabase = {
      version: 2,
      updatedAt: new Date().toISOString(),
      androidSyncDisabled: true,
      modules: {},
      moduleTimestamps: {},
      media: {},
      authorizedEmails: [],
      ...(isPrimary ? { schoolsRegistry: [DEFAULT_PRIMARY_SCHOOL] } : {}),
    };
    fs.writeFileSync(targetPath, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(targetPath, 'utf-8');
    const parsed = JSON.parse(raw) as WebsiteErpDatabase;
    return {
      version: 2,
      updatedAt: parsed.updatedAt || new Date().toISOString(),
      androidSyncDisabled: true,
      modules: parsed.modules || {},
      moduleTimestamps: parsed.moduleTimestamps && typeof parsed.moduleTimestamps === 'object' ? parsed.moduleTimestamps : {},
      media: parsed.media || {},
      authorizedEmails: Array.isArray(parsed.authorizedEmails) ? parsed.authorizedEmails : [],
      ...(isPrimary
        ? { schoolsRegistry: normalizeSchoolsRegistry(parsed.schoolsRegistry) }
        : {}),
    };
  } catch {
    return {
      version: 2,
      updatedAt: new Date().toISOString(),
      androidSyncDisabled: true,
      modules: {},
      moduleTimestamps: {},
      media: {},
      authorizedEmails: [],
      ...(isPrimary ? { schoolsRegistry: [DEFAULT_PRIMARY_SCHOOL] } : {}),
    };
  }
}

function writeDatabaseFile(dbData: WebsiteErpDatabase, schoolId?: string): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const targetPath = getDbFilePathForSchool(schoolId);
  dbData.updatedAt = new Date().toISOString();
  dbData.androidSyncDisabled = true;
  const tmpPath = `${targetPath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(dbData, null, 2), 'utf-8');
  fs.renameSync(tmpPath, targetPath);
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '50mb' }));

  // Health check endpoint for Render / Railway / Cloud Run / VPS uptime monitoring
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'mmps-nagora-school-erp',
      timestamp: new Date().toISOString(),
    });
  });

  // One-click server JSON full backup export (can also be called by scheduled cron jobs)
  app.get('/api/export-full-backup', (req, res) => {
    const requestedSchoolId =
      typeof req.query.schoolId === 'string' && req.query.schoolId.trim()
        ? req.query.schoolId.trim()
        : 'mmps_nagora';
    const dbData = ensureDatabaseFile(requestedSchoolId);
    const stamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="MMPS_Server_Backup_${stamp}.json"`
    );
    res.send(
      JSON.stringify(
        {
          schoolId: requestedSchoolId,
          exportedAt: new Date().toISOString(),
          version: 2,
          modules: dbData.modules,
        },
        null,
        2
      )
    );
  });

  // 1) Read full Website ERP Database for the requested schoolId (defaults to primary school 'mmps_nagora')
  app.get('/api/web-erp-db', (req, res) => {
    const requestedSchoolId =
      typeof req.query.schoolId === 'string' && req.query.schoolId.trim()
        ? req.query.schoolId.trim()
        : 'mmps_nagora';
    const primaryDb = ensureDatabaseFile('mmps_nagora');
    const schoolsRegistry = normalizeSchoolsRegistry(primaryDb.schoolsRegistry);
    const dbData =
      requestedSchoolId === 'mmps_nagora'
        ? primaryDb
        : ensureDatabaseFile(requestedSchoolId);

    const payloadJson = JSON.stringify({
      ok: true,
      schoolId: requestedSchoolId,
      androidSyncDisabled: true,
      updatedAt: dbData.updatedAt,
      modules: dbData.modules,
      moduleTimestamps: dbData.moduleTimestamps || {},
      media: dbData.media,
      authorizedEmails: dbData.authorizedEmails,
      schoolsRegistry,
    });
    const acceptEnc = String(req.headers['accept-encoding'] || '');
    if (acceptEnc.includes('gzip') && payloadJson.length > 1024) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Vary', 'Accept-Encoding');
      res.send(zlib.gzipSync(payloadJson));
      return;
    }
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.send(payloadJson);
  });

  // 2) Save single module or full modules bundle to the requested school's isolated Website Server Database
  app.post('/api/web-erp-db', (req, res) => {
    try {
      const body = req.body as {
        schoolId?: string;
        moduleId?: string;
        data?: unknown;
        updatedAtMs?: number;
        modules?: Record<string, unknown>;
        moduleTimestamps?: Record<string, number>;
        forceOverwrite?: boolean;
        mediaItem?: { mediaId: string; doc: unknown };
        authorizedEmails?: unknown[];
        schoolsRegistry?: SchoolTenantEntry[];
      };

      const targetSchoolId =
        typeof body.schoolId === 'string' && body.schoolId.trim()
          ? body.schoolId.trim()
          : 'mmps_nagora';

      const dbData = ensureDatabaseFile(targetSchoolId);
      if (!dbData.moduleTimestamps) {
        dbData.moduleTimestamps = {};
      }

      if (body.moduleId && body.data !== undefined) {
        const incomingTs =
          typeof body.updatedAtMs === 'number' && Number.isFinite(body.updatedAtMs)
            ? body.updatedAtMs
            : Date.now();
        const existingTs = dbData.moduleTimestamps[body.moduleId] || 0;
        if (body.forceOverwrite || incomingTs >= existingTs) {
          dbData.modules[body.moduleId] = body.data;
          dbData.moduleTimestamps[body.moduleId] = incomingTs;
        }
      }
      if (body.modules && typeof body.modules === 'object') {
        const incomingMap = body.moduleTimestamps || {};
        for (const [mId, mVal] of Object.entries(body.modules)) {
          const incomingTs =
            typeof incomingMap[mId] === 'number' && Number.isFinite(incomingMap[mId])
              ? incomingMap[mId]
              : Date.now();
          const existingTs = dbData.moduleTimestamps[mId] || 0;
          if (body.forceOverwrite || incomingTs >= existingTs) {
            dbData.modules[mId] = mVal;
            dbData.moduleTimestamps[mId] = incomingTs;
          }
        }
      }
      if (body.mediaItem && body.mediaItem.mediaId) {
        dbData.media[body.mediaItem.mediaId] = body.mediaItem.doc;
      }
      if (Array.isArray(body.authorizedEmails)) {
        dbData.authorizedEmails = body.authorizedEmails;
      }

      if (Array.isArray(body.schoolsRegistry)) {
        const primaryDb =
          targetSchoolId === 'mmps_nagora' ? dbData : ensureDatabaseFile('mmps_nagora');
        primaryDb.schoolsRegistry = normalizeSchoolsRegistry(body.schoolsRegistry);
        if (targetSchoolId !== 'mmps_nagora') {
          writeDatabaseFile(primaryDb, 'mmps_nagora');
        }
      }

      writeDatabaseFile(dbData, targetSchoolId);
      res.json({
        ok: true,
        schoolId: targetSchoolId,
        androidSyncDisabled: true,
        updatedAt: dbData.updatedAt,
        moduleTimestamps: dbData.moduleTimestamps,
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to save to website server database',
      });
    }
  });

  // 3) Generate a 100% self-contained single-file production index.html for https://mmpsnagora.in
  //    so the browser URL bar ALWAYS stays https://mmpsnagora.in (no redirect, no iframe) and syncs live via Firestore!
  app.get('/api/download-standalone-html', (_req, res) => {
    try {
      const distAssetsDir = path.resolve(__dirname, 'dist', 'assets');
      if (!fs.existsSync(distAssetsDir)) {
        res.status(404).send('Production build not found. Please build first.');
        return;
      }

      const assetFiles = fs.readdirSync(distAssetsDir);
      const cssFile = assetFiles.find((f) => f.startsWith('index-') && f.endsWith('.css'));
      const jsFile = assetFiles.find(
        (f) => f.startsWith('index-') && f.endsWith('.js') && !f.includes('index.es-')
      );

      if (!cssFile || !jsFile) {
        res.status(404).send('Compiled CSS/JS bundle files not found in dist/assets.');
        return;
      }

      const cssContent = fs.readFileSync(path.join(distAssetsDir, cssFile), 'utf-8');
      const jsContent = fs
        .readFileSync(path.join(distAssetsDir, jsFile), 'utf-8')
        .replace(/<\/script/gi, '<\\/script');

      // Inline official school crest logo as base64 data URI
      let inlineLogoDataUri = '';
      const logoPath = path.resolve(
        __dirname,
        'public',
        'assets',
        'aistudio',
        'Mmps_Logo_and_Name_734e7e60.jpeg'
      );
      if (fs.existsSync(logoPath)) {
        const buf = fs.readFileSync(logoPath);
        inlineLogoDataUri = `data:image/jpeg;base64,${buf.toString('base64')}`;
      }

      // Inline official square school app icons (favicon, apple-touch-icon, 192x192 & 512x512 PWA icons)
      const readPngDataUri = (fileName: string, fallbackUri: string): string => {
        const p = path.resolve(__dirname, 'public', fileName);
        if (fs.existsSync(p)) {
          return `data:image/png;base64,${fs.readFileSync(p).toString('base64')}`;
        }
        return fallbackUri;
      };

      const icon192Uri = readPngDataUri('pwa-192x192.png', inlineLogoDataUri);
      const icon512Uri = readPngDataUri('pwa-512x512.png', icon192Uri);
      const appleTouchUri = readPngDataUri('apple-touch-icon.png', icon192Uri);

      const inlineManifest = JSON.stringify({
        id: '/',
        name: 'Madani Memorial Public School ERP',
        short_name: 'MMPS ERP',
        description:
          'Official School ERP Portal for Madani Memorial Public School (Nagora, Badnawar, Dhar - M.P.)',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#0B1D51',
        theme_color: '#0B1D51',
        icons: [
          {
            src: icon192Uri,
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: icon512Uri,
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
        ],
      });
      const manifestDataUri = `data:application/manifest+json;charset=utf-8,${encodeURIComponent(
        inlineManifest
      )}`;

      // Embed current primary school database snapshot so initial load on mmpsnagora.in has all records immediately
      const primaryDb = ensureDatabaseFile('mmps_nagora');
      const embeddedDbJson = JSON.stringify({
        schoolId: 'mmps_nagora',
        updatedAt: primaryDb.updatedAt,
        embeddedAtMs: Date.now(),
        modules: primaryDb.modules,
        moduleTimestamps: primaryDb.moduleTimestamps || {},
        media: primaryDb.media,
        authorizedEmails: primaryDb.authorizedEmails,
        schoolsRegistry: normalizeSchoolsRegistry(primaryDb.schoolsRegistry),
      }).replace(/<\/script/gi, '<\\/script');

      const standaloneHtml = `<!doctype html>
<html lang="hi">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, minimum-scale=0.3, maximum-scale=5.0, user-scalable=yes" />
    <meta name="theme-color" content="#0B1D51" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <meta name="apple-mobile-web-app-title" content="MMPS ERP" />
    <link rel="icon" type="image/png" sizes="192x192" href="${icon192Uri}" />
    <link rel="icon" type="image/png" sizes="512x512" href="${icon512Uri}" />
    <link rel="shortcut icon" type="image/png" href="${icon192Uri}" />
    <link rel="apple-touch-icon" sizes="180x180" href="${appleTouchUri}" />
    <link rel="manifest" href="${manifestDataUri}" />
    <title>Madani Memorial Public School, Nagora — Official School ERP Portal (mmpsnagora.in)</title>
    <meta
      name="description"
      content="Official Bilingual School ERP Portal for Madani Memorial Public School (Nagora, Badnawar, Dhar - M.P.) — https://mmpsnagora.in"
    />
    <meta property="og:title" content="Madani Memorial Public School, Nagora — Official ERP (mmpsnagora.in)" />
    <meta
      property="og:description"
      content="Admission, Fee Receipt, Admit Card, Report Card & School Management Portal for Madani Memorial Public School, Nagora."
    />
    <meta property="og:type" content="website" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,400..700;1,9..40,400..700&family=JetBrains+Mono:wght@400;500;600&family=Noto+Sans+Devanagari:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap"
      rel="stylesheet"
    />
    <style>${cssContent}</style>
    <script>
      window.__MMPS_STANDALONE_DOMAIN__ = "mmpsnagora.in";
      window.__MMPS_INLINE_LOGO__ = ${JSON.stringify(inlineLogoDataUri)};
      window.__MMPS_EMBEDDED_DB__ = ${embeddedDbJson};
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistrations().then(function(regs) {
          for (var i = 0; i < regs.length; i++) { regs[i].unregister(); }
        }).catch(function(){});
      }
    </script>
  </head>
  <body class="bg-slate-50 text-slate-900 antialiased selection:bg-sky-100 selection:text-sky-900">
    <div id="root"></div>
    <script type="module">
${jsContent}
    </script>
  </body>
</html>`;

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="index.html"');
      res.send(standaloneHtml);
    } catch (err) {
      res.status(500).send(
        err instanceof Error ? err.message : 'Failed to generate standalone index.html'
      );
    }
  });

  // Mount Vite middleware in development or static dist in production
  const distPath = path.resolve(__dirname, 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distPath);

  if (!isProd) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        watch:
          process.env.DISABLE_HMR === 'true'
            ? null
            : { ignored: ['**/dist/**', '**/data/**', '**/public/assets/aistudio/**', '**/.aistudio/**'] },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Zero-cost in-memory Gzip cache for hashed JS/CSS/HTML bundles (cuts mobile 4G download by ~70%)
    const gzipCache = new Map<string, { mtimeMs: number; buf: Buffer; mime: string }>();
    const COMPRESSIBLE_MIMES: Record<string, string> = {
      '.js': 'application/javascript; charset=utf-8',
      '.mjs': 'application/javascript; charset=utf-8',
      '.css': 'text/css; charset=utf-8',
      '.html': 'text/html; charset=utf-8',
      '.svg': 'image/svg+xml',
      '.json': 'application/json; charset=utf-8',
      '.webmanifest': 'application/manifest+json; charset=utf-8',
    };

    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        next();
        return;
      }
      const acceptEnc = String(req.headers['accept-encoding'] || '');
      if (!acceptEnc.includes('gzip')) {
        next();
        return;
      }
      const urlPath = decodeURIComponent((req.path || '/').split('?')[0]);
      const ext = path.extname(urlPath).toLowerCase();
      const mime = COMPRESSIBLE_MIMES[ext];
      if (!mime) {
        next();
        return;
      }
      const filePath = path.resolve(distPath, `.${urlPath}`);
      if (!filePath.startsWith(distPath + path.sep) || !fs.existsSync(filePath)) {
        next();
        return;
      }
      try {
        const stat = fs.statSync(filePath);
        if (!stat.isFile() || stat.size < 1024) {
          next();
          return;
        }
        let cached = gzipCache.get(filePath);
        if (!cached || cached.mtimeMs !== stat.mtimeMs) {
          const raw = fs.readFileSync(filePath);
          cached = { mtimeMs: stat.mtimeMs, buf: zlib.gzipSync(raw, { level: 6 }), mime };
          gzipCache.set(filePath, cached);
        }
        res.setHeader('Content-Type', cached.mime);
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Vary', 'Accept-Encoding');
        if (urlPath.startsWith('/assets/')) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
        if (req.method === 'HEAD') {
          res.end();
          return;
        }
        res.send(cached.buf);
      } catch {
        next();
      }
    });

    app.use(
      express.static(distPath, {
        maxAge: '7d',
        setHeaders: (res, filePath) => {
          if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MMPS Standalone Website ERP Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
