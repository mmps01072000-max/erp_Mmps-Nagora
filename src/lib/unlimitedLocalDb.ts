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

function openUnlimitedDb(timeoutMs = 2500): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB not supported'));
      return;
    }
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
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
        if (settled) {
          try {
            req.result.close();
          } catch {
            // Ignore close error
          }
          return;
        }
        finish(() => resolve(req.result));
      };
      req.onerror = () => finish(() => reject(req.error || new Error('Failed to open IndexedDB')));
      req.onblocked = () => finish(() => reject(new Error('IndexedDB open blocked')));
    } catch (err) {
      finish(() => reject(err));
    }
  });
}

export async function saveModuleToIndexedDb<T>(
  moduleId: ModuleId,
  data: T,
  pendingCloudWrite: boolean,
  schoolId: string = SCHOOL_ID,
  updatedAtMs: number = Date.now()
): Promise<void> {
  try {
    const targetSchoolId = (schoolId || SCHOOL_ID).trim() || SCHOOL_ID;
    const db = await openUnlimitedDb();
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        try {
          db.close();
        } catch {
          // Ignore close error
        }
        reject(new Error('IndexedDB write timed out'));
      }, 3000);
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const record: StoredModuleRecord<T> & { key: string } = {
        key: `${targetSchoolId}_${moduleId}`,
        moduleId,
        schoolId: targetSchoolId,
        updatedAtMs,
        pendingCloudWrite,
        data,
      };
      store.put(record);
      tx.oncomplete = () => {
        clearTimeout(timer);
        db.close();
        resolve();
      };
      tx.onerror = () => {
        clearTimeout(timer);
        db.close();
        reject(tx.error);
      };
      tx.onabort = () => {
        clearTimeout(timer);
        db.close();
        reject(tx.error || new Error('IndexedDB write aborted'));
      };
    });
  } catch {
    // Fallback to localStorage already handled by caller
  }
}

export async function loadModuleFromIndexedDb<T>(
  moduleId: ModuleId,
  schoolId: string = SCHOOL_ID
): Promise<StoredModuleRecord<T> | null> {
  try {
    const targetSchoolId = (schoolId || SCHOOL_ID).trim() || SCHOOL_ID;
    const db = await openUnlimitedDb();
    return await new Promise<StoredModuleRecord<T> | null>((resolve, reject) => {
      const timer = setTimeout(() => {
        try {
          db.close();
        } catch {
          // Ignore close error
        }
        resolve(null);
      }, 2500);
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(`${targetSchoolId}_${moduleId}`);
      req.onsuccess = () => {
        clearTimeout(timer);
        db.close();
        const res = req.result as (StoredModuleRecord<T> & { key: string }) | undefined;
        resolve(res || null);
      };
      req.onerror = () => {
        clearTimeout(timer);
        db.close();
        reject(req.error);
      };
      tx.onabort = () => {
        clearTimeout(timer);
        db.close();
        resolve(null);
      };
    });
  } catch {
    return null;
  }
}

