import { ModuleId } from '../types/erp';
import { SCHOOL_ID } from './firebase';

const IDB_NAME = 'mmps_unlimited_school_erp_db';
const IDB_VERSION = 1;
const STORE_NAME = 'erp_modules';

export interface StoredModuleRecord<T = unknown> {
  moduleId: ModuleId;
  schoolId: string;
  updatedAtMs: number;
  pendingCloudWrite: boolean;
  data: T;
}

// Reuse a single healthy IDBDatabase connection so rapid edits to multi-MB modules
// (e.g. 2.5 MB academic_ops) NEVER trigger onblocked / open timeouts.
let cachedDbPromise: Promise<IDBDatabase> | null = null;

// Serialize writes per storage key so overlapping edits always land in exact chronological order
const keyWriteQueues = new Map<string, Promise<boolean>>();

function resetCachedDb() {
  cachedDbPromise = null;
}

function openUnlimitedDb(timeoutMs = 8000): Promise<IDBDatabase> {
  if (cachedDbPromise) {
    return cachedDbPromise;
  }

  const promise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB not supported'));
      return;
    }
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resetCachedDb();
        reject(new Error('IndexedDB open timed out'));
      }
    }, timeoutMs);

    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      fn();
    };

    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        if (settled) {
          try {
            db.close();
          } catch {
            // Ignore close error
          }
          return;
        }
        db.onversionchange = () => {
          try {
            db.close();
          } catch {
            // Ignore close error
          }
          resetCachedDb();
        };
        db.onclose = () => {
          resetCachedDb();
        };
        finish(() => resolve(db));
      };
      req.onerror = () => {
        resetCachedDb();
        finish(() => reject(req.error || new Error('Failed to open IndexedDB')));
      };
      req.onblocked = () => {
        resetCachedDb();
        finish(() => reject(new Error('IndexedDB open blocked')));
      };
    } catch (err) {
      resetCachedDb();
      finish(() => reject(err));
    }
  });

  cachedDbPromise = promise;
  return promise;
}

async function performSingleIdbWrite<T>(
  storageKey: string,
  record: StoredModuleRecord<T> & { key: string }
): Promise<boolean> {
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      const db = await openUnlimitedDb();
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => {
          reject(new Error('IndexedDB write timed out'));
        }, 15_000);
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        store.put(record);
        tx.oncomplete = () => {
          clearTimeout(timer);
          resolve();
        };
        tx.onerror = () => {
          clearTimeout(timer);
          reject(tx.error || new Error('IndexedDB transaction error'));
        };
        tx.onabort = () => {
          clearTimeout(timer);
          reject(tx.error || new Error('IndexedDB write aborted'));
        };
      });
      return true;
    } catch {
      resetCachedDb();
      if (attempt < 2) {
        await new Promise((r) => setTimeout(r, 200));
      }
    }
  }
  return false;
}

export function saveModuleToIndexedDb<T>(
  moduleId: ModuleId,
  data: T,
  pendingCloudWrite: boolean,
  schoolId: string = SCHOOL_ID,
  updatedAtMs: number = Date.now()
): Promise<boolean> {
  const targetSchoolId = (schoolId || SCHOOL_ID).trim() || SCHOOL_ID;
  const storageKey = `${targetSchoolId}_${moduleId}`;
  const record: StoredModuleRecord<T> & { key: string } = {
    key: storageKey,
    moduleId,
    schoolId: targetSchoolId,
    updatedAtMs,
    pendingCloudWrite,
    data,
  };

  const prev = keyWriteQueues.get(storageKey) || Promise.resolve(true);
  const next = prev
    .catch(() => true)
    .then(() => performSingleIdbWrite(storageKey, record));

  keyWriteQueues.set(storageKey, next);
  next.finally(() => {
    if (keyWriteQueues.get(storageKey) === next) {
      keyWriteQueues.delete(storageKey);
    }
  });
  return next;
}

export async function loadModuleFromIndexedDb<T>(
  moduleId: ModuleId,
  schoolId: string = SCHOOL_ID
): Promise<StoredModuleRecord<T> | null> {
  const targetSchoolId = (schoolId || SCHOOL_ID).trim() || SCHOOL_ID;
  const storageKey = `${targetSchoolId}_${moduleId}`;

  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      const db = await openUnlimitedDb();
      return await new Promise<StoredModuleRecord<T> | null>((resolve, reject) => {
        const timer = setTimeout(() => {
          resolve(null);
        }, 8000);
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(storageKey);
        req.onsuccess = () => {
          clearTimeout(timer);
          const res = req.result as (StoredModuleRecord<T> & { key: string }) | undefined;
          resolve(res || null);
        };
        req.onerror = () => {
          clearTimeout(timer);
          reject(req.error);
        };
        tx.onabort = () => {
          clearTimeout(timer);
          resolve(null);
        };
      });
    } catch {
      resetCachedDb();
      if (attempt < 2) {
        await new Promise((r) => setTimeout(r, 150));
      }
    }
  }
  return null;
}

/**
 * Persists arbitrary auxiliary records (such as Universal CRDT Ledgers) in Unlimited IndexedDB
 * so large ledgers NEVER hit the browser's 5 MB localStorage quota.
 */
export function saveAuxiliaryToIndexedDb<T>(
  storageKey: string,
  data: T,
  updatedAtMs: number = Date.now()
): Promise<boolean> {
  const cleanKey = `aux_${storageKey}`;
  const record = {
    key: cleanKey,
    moduleId: 'core_directory' as ModuleId,
    schoolId: 'aux',
    updatedAtMs,
    pendingCloudWrite: false,
    data,
  };

  const prev = keyWriteQueues.get(cleanKey) || Promise.resolve(true);
  const next = prev
    .catch(() => true)
    .then(() => performSingleIdbWrite(cleanKey, record));

  keyWriteQueues.set(cleanKey, next);
  next.finally(() => {
    if (keyWriteQueues.get(cleanKey) === next) {
      keyWriteQueues.delete(cleanKey);
    }
  });
  return next;
}

export async function loadAuxiliaryFromIndexedDb<T>(
  storageKey: string
): Promise<{ data: T; updatedAtMs: number } | null> {
  const cleanKey = `aux_${storageKey}`;
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      const db = await openUnlimitedDb();
      return await new Promise<{ data: T; updatedAtMs: number } | null>((resolve, reject) => {
        const timer = setTimeout(() => {
          resolve(null);
        }, 6000);
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(cleanKey);
        req.onsuccess = () => {
          clearTimeout(timer);
          const res = req.result as { data?: T; updatedAtMs?: number } | undefined;
          if (res && res.data !== undefined) {
            resolve({ data: res.data, updatedAtMs: Number(res.updatedAtMs || 0) });
          } else {
            resolve(null);
          }
        };
        req.onerror = () => {
          clearTimeout(timer);
          reject(req.error);
        };
        tx.onabort = () => {
          clearTimeout(timer);
          resolve(null);
        };
      });
    } catch {
      resetCachedDb();
      if (attempt < 2) {
        await new Promise((r) => setTimeout(r, 150));
      }
    }
  }
  return null;
}

