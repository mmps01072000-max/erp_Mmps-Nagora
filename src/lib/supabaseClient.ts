import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { MediaDoc, ModuleId } from '../types/erp';
import { SCHOOL_ID } from './firebase';

const SUPABASE_URL = String(
  import.meta.env.VITE_SUPABASE_URL || 'https://cflamomnpkulhwjzzlix.supabase.co'
).trim();
const SUPABASE_ANON_KEY = String(
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
    'sb_publishable_A0EB1BbuZgJQiywCCBxJ1g_epx9YWhE'
).trim();

let cachedClient: SupabaseClient | null = null;

export function isSupabaseEnabled(): boolean {
  return Boolean(
    SUPABASE_URL &&
      SUPABASE_ANON_KEY &&
      SUPABASE_URL.startsWith('https://') &&
      !SUPABASE_URL.includes('YOUR_SUPABASE') &&
      !SUPABASE_ANON_KEY.includes('YOUR_SUPABASE')
  );
}

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseEnabled()) return null;
  if (!cachedClient) {
    cachedClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
      realtime: {
        params: {
          eventsPerSecond: 5,
        },
      },
    });
  }
  return cachedClient;
}

export function getSupabaseModuleDocId(targetSchoolId: string, moduleId: string): string {
  const cleanSchool = (targetSchoolId || SCHOOL_ID).trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  return cleanSchool === SCHOOL_ID ? `web_${moduleId}` : `web_${cleanSchool}_${moduleId}`;
}

export interface SupabaseReadResult {
  reachable: boolean;
  exists: boolean;
  unchanged?: boolean;
  data?: Record<string, unknown>;
  serializedJson?: string;
  updatedAtMs: number;
  errorMessage?: string;
}

export interface SupabaseWriteResult {
  ok: boolean;
  updatedAtMs: number;
  isOfflineError?: boolean;
  errorMessage?: string;
}

export async function readModuleFromSupabase(
  targetSchoolId: string,
  moduleId: ModuleId,
  knownUpdatedAtMs = 0
): Promise<SupabaseReadResult> {
  const client = getSupabaseClient();
  if (!client) {
    return { reachable: false, exists: false, updatedAtMs: 0, errorMessage: 'Supabase not configured' };
  }

  const docId = getSupabaseModuleDocId(targetSchoolId, moduleId);
  try {
    // Fast metadata check for large modules (like academic_ops) when local IndexedDB already has data
    if (knownUpdatedAtMs > 0 && moduleId === 'academic_ops') {
      const metaRes = await client
        .from('mmps_erp_modules')
        .select('updated_at_ms')
        .eq('doc_id', docId)
        .maybeSingle();

      if (metaRes.error) {
        return {
          reachable: false,
          exists: false,
          updatedAtMs: 0,
          errorMessage: metaRes.error.message,
        };
      }
      if (!metaRes.data) {
        return { reachable: true, exists: false, updatedAtMs: 0 };
      }
      const remoteTs = Number(metaRes.data.updated_at_ms || 0);
      if (remoteTs > 0 && remoteTs === knownUpdatedAtMs) {
        return {
          reachable: true,
          exists: true,
          unchanged: true,
          updatedAtMs: remoteTs,
        };
      }
    }

    const { data, error } = await client
      .from('mmps_erp_modules')
      .select('payload, updated_at_ms')
      .eq('doc_id', docId)
      .maybeSingle();

    if (error) {
      return {
        reachable: false,
        exists: false,
        updatedAtMs: 0,
        errorMessage: error.message,
      };
    }

    if (!data || !data.payload || typeof data.payload !== 'object') {
      return { reachable: true, exists: false, updatedAtMs: 0 };
    }

    const payloadObj = data.payload as Record<string, unknown>;
    const updatedAtMs = Number(data.updated_at_ms || 1);
    return {
      reachable: true,
      exists: true,
      data: payloadObj,
      serializedJson: JSON.stringify(payloadObj),
      updatedAtMs,
    };
  } catch (err) {
    return {
      reachable: false,
      exists: false,
      updatedAtMs: 0,
      errorMessage: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * Ultra-fast (~40 byte) remote version check so a stale device NEVER overwrites
 * a newer Cloud write made by another computer, phone, or teacher portal.
 */
export async function readModuleTimestampFromSupabase(
  targetSchoolId: string,
  moduleId: ModuleId
): Promise<number | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const docId = getSupabaseModuleDocId(targetSchoolId, moduleId);
  try {
    const { data, error } = await client
      .from('mmps_erp_modules')
      .select('updated_at_ms')
      .eq('doc_id', docId)
      .maybeSingle();
    if (error || !data) return null;
    const ts = Number(data.updated_at_ms || 0);
    return Number.isFinite(ts) && ts > 0 ? ts : null;
  } catch {
    return null;
  }
}

export async function writeModuleToSupabase(
  targetSchoolId: string,
  moduleId: ModuleId,
  serializedJson: string,
  updatedAtMs: number
): Promise<SupabaseWriteResult> {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, updatedAtMs, errorMessage: 'Supabase not configured' };
  }

  const cleanSchool = (targetSchoolId || SCHOOL_ID).trim() || SCHOOL_ID;
  const docId = getSupabaseModuleDocId(cleanSchool, moduleId);
  try {
    const payload = JSON.parse(serializedJson) as Record<string, unknown>;
    const { error } = await client.from('mmps_erp_modules').upsert(
      {
        doc_id: docId,
        school_id: cleanSchool,
        module_id: moduleId,
        payload,
        updated_at_ms: updatedAtMs,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'doc_id' }
    );

    if (error) {
      return {
        ok: false,
        updatedAtMs,
        isOfflineError: typeof navigator !== 'undefined' && !navigator.onLine,
        errorMessage: error.message,
      };
    }

    return { ok: true, updatedAtMs };
  } catch (err) {
    return {
      ok: false,
      updatedAtMs,
      isOfflineError: typeof navigator !== 'undefined' && !navigator.onLine,
      errorMessage: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function readAuxiliaryDocFromSupabase<T>(docId: string): Promise<T | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  try {
    const { data, error } = await client
      .from('mmps_erp_modules')
      .select('payload')
      .eq('doc_id', docId)
      .maybeSingle();
    if (error || !data || data.payload === undefined || data.payload === null) {
      return null;
    }
    return data.payload as T;
  } catch {
    return null;
  }
}

export async function writeAuxiliaryDocToSupabase(
  docId: string,
  targetSchoolId: string,
  payload: unknown,
  updatedAtMs: number
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  const cleanSchool = (targetSchoolId || SCHOOL_ID).trim() || SCHOOL_ID;
  try {
    const { error } = await client.from('mmps_erp_modules').upsert(
      {
        doc_id: docId,
        school_id: cleanSchool,
        module_id: docId,
        payload,
        updated_at_ms: updatedAtMs,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'doc_id' }
    );
    return !error;
  } catch {
    return false;
  }
}

export async function saveMediaToSupabase(mediaDoc: MediaDoc): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  try {
    const { error } = await client.from('mmps_erp_media').upsert(
      {
        media_id: mediaDoc.mediaId,
        school_id: mediaDoc.schoolId || SCHOOL_ID,
        entity_type: mediaDoc.entityType || 'STUDENT',
        entity_key: mediaDoc.entityKey || '',
        data_uri: mediaDoc.dataUri,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'media_id' }
    );
    return !error;
  } catch {
    return false;
  }
}

export async function loadMediaFromSupabase(
  targetSchoolId: string
): Promise<Record<string, MediaDoc>> {
  const client = getSupabaseClient();
  if (!client) return {};
  const cleanSchool = (targetSchoolId || SCHOOL_ID).trim() || SCHOOL_ID;
  try {
    const { data, error } = await client
      .from('mmps_erp_media')
      .select('media_id, school_id, entity_type, entity_key, data_uri, updated_at')
      .eq('school_id', cleanSchool);

    if (error || !Array.isArray(data)) return {};
    const out: Record<string, MediaDoc> = {};
    for (const row of data) {
      if (!row?.media_id || !row?.data_uri) continue;
      out[row.media_id] = {
        mediaId: row.media_id,
        schoolId: row.school_id || cleanSchool,
        entityType: (row.entity_type as MediaDoc['entityType']) || 'STUDENT',
        entityKey: row.entity_key || '',
        dataUri: row.data_uri,
        memberUids: [],
        updatedByUid: 'supabase',
        createdAt: row.updated_at || new Date().toISOString(),
        updatedAt: row.updated_at || new Date().toISOString(),
      };
    }
    return out;
  } catch {
    return {};
  }
}

export function subscribeSupabaseModules(
  targetSchoolId: string,
  onModuleRow: (row: {
    moduleId: ModuleId;
    payload: Record<string, unknown>;
    updatedAtMs: number;
  }) => void
): () => void {
  const client = getSupabaseClient();
  if (!client) return () => {};

  const cleanSchool = (targetSchoolId || SCHOOL_ID).trim() || SCHOOL_ID;
  const validModuleIds = new Set<string>([
    'core_directory',
    'students_data',
    'finance_data',
    'academic_ops',
    'access_control',
  ]);

  const channel = client
    .channel(`mmps_erp_live_${cleanSchool}_${Math.random().toString(36).slice(2, 7)}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'mmps_erp_modules',
        filter: `school_id=eq.${cleanSchool}`,
      },
      (change) => {
        const nextRow = change.new as {
          module_id?: string;
          payload?: Record<string, unknown>;
          updated_at_ms?: number | string;
        } | null;
        if (!nextRow?.module_id || !validModuleIds.has(nextRow.module_id)) return;
        if (!nextRow.payload || typeof nextRow.payload !== 'object') return;
        onModuleRow({
          moduleId: nextRow.module_id as ModuleId,
          payload: nextRow.payload,
          updatedAtMs: Number(nextRow.updated_at_ms || Date.now()),
        });
      }
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}
