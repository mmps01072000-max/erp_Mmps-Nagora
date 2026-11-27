import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, 'data');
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
  pinCode: '454660',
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
  media: Record<string, unknown>;
  authorizedEmails: unknown[];
  schoolsRegistry?: SchoolTenantEntry[];
}

function getDbFilePathForSchool(schoolId?: string): string {
  const cleanId = (schoolId || 'mmps_nagora').trim();
  if (!cleanId || cleanId === 'mmps_nagora') {
    return DB_FILE_PATH;
  }
  const safeId = cleanId.replace(/[^a-zA-Z0-9_-]/g, '_');
  return path.resolve(DATA_DIR, `school_${safeId}_database.json`);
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

    res.json({
      ok: true,
      schoolId: requestedSchoolId,
      androidSyncDisabled: true,
      updatedAt: dbData.updatedAt,
      modules: dbData.modules,
      media: dbData.media,
      authorizedEmails: dbData.authorizedEmails,
      schoolsRegistry,
    });
  });

  // 2) Save single module or full modules bundle to the requested school's isolated Website Server Database
  app.post('/api/web-erp-db', (req, res) => {
    try {
      const body = req.body as {
        schoolId?: string;
        moduleId?: string;
        data?: unknown;
        modules?: Record<string, unknown>;
        mediaItem?: { mediaId: string; doc: unknown };
        authorizedEmails?: unknown[];
        schoolsRegistry?: SchoolTenantEntry[];
      };

      const targetSchoolId =
        typeof body.schoolId === 'string' && body.schoolId.trim()
          ? body.schoolId.trim()
          : 'mmps_nagora';

      const dbData = ensureDatabaseFile(targetSchoolId);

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
