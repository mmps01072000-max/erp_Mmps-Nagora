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

function openUnlimitedDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB not supported'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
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
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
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
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(`${targetSchoolId}_${moduleId}`);
      req.onsuccess = () => {
        db.close();
        const res = req.result as (StoredModuleRecord<T> & { key: string }) | undefined;
        resolve(res || null);
      };
      req.onerror = () => {
        db.close();
        reject(req.error);
      };
    });
  } catch {
    return null;
  }
}

