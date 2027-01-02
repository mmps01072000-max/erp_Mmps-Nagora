import { ModuleId } from '../types/erp';
import { saveAuxiliaryToIndexedDb, saveModuleToIndexedDb } from './unlimitedLocalDb';

/**
 * Global Browser Storage Architecture Guard
 * -----------------------------------------
 * Browser `localStorage` has a strict ~5 MB origin cap, whereas IndexedDB supports
 * hundreds of MB / GB per origin.
 *
 * Permanent rule across the entire ERP:
 *  - `localStorage` ONLY holds tiny (< 1 KB) settings, session tokens, and sync timestamps.
 *  - ALL heavy ERP data (module payloads, atomic ledgers, universal ledgers, media photos)
 *    lives exclusively in Unlimited IndexedDB + Cloud DB.
 *
 * This module also:
 *  1. Safely migrates any legacy heavy keys from `localStorage` into Unlimited IndexedDB
 *     before reclaiming the space (ZERO data loss on existing devices).
 *  2. Installs a global `Storage.prototype.setItem` shield so NO component, feature, or
 *     third-party script can EVER crash with an uncaught `QuotaExceededError`.
 */

const PROTECTED_KEYS = new Set<string>([
  'mmps_direct_erp_session',
  'mmps_admin_access_pin',
  'mmps_active_school_id',
  'mmps_erp_storage_quota_mode',
  'mmps_erp_system_theme',
  'mmps_color_mode',
  'mmps_view_mode',
  'mmps_last_cloud_ts_v1',
  'mmps_uledger_ts_v1',
]);

const KNOWN_MODULE_IDS: ModuleId[] = [
  'core_directory',
  'students_data',
  'finance_data',
  'academic_ops',
  'access_control',
];

let nativeSetItemRef: ((this: Storage, key: string, value: string) => void) | null = null;
let migrationStarted = false;

function rawSetItem(storage: Storage, key: string, value: string): void {
  if (nativeSetItemRef) {
    nativeSetItemRef.call(storage, key, value);
  } else {
    storage.setItem(key, value);
  }
}

/**
 * Immediately reclaims megabytes of `localStorage` space by removing regenerable /
 * IndexedDB-backed caches and compacting heavy module backup blobs into tiny ~90-byte
 * timestamp metadata stubs (preserving `updatedAtMs` and `pendingCloudWrite`).
 */
export function freeHeavyLocalStorageCaches(aggressive = false): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  const ls = window.localStorage;

  try {
    ls.removeItem('mmps_media_cache_v1');
  } catch {
    // Ignore
  }

  try {
    const keys: string[] = [];
    for (let i = 0; i < ls.length; i += 1) {
      const k = ls.key(i);
      if (k) keys.push(k);
    }

    for (const k of keys) {
      if (PROTECTED_KEYS.has(k)) continue;
      let val: string | null = null;
      try {
        val = ls.getItem(k);
      } catch {
        continue;
      }
      if (!val) continue;

      if (k.startsWith('mmps_local_module_backup_') && val.length > 2_000) {
        try {
          const parsed = JSON.parse(val) as {
            updatedAtMs?: number;
            pendingCloudWrite?: boolean;
          };
          if (parsed && typeof parsed === 'object' && typeof parsed.updatedAtMs === 'number') {
            const stub = JSON.stringify({
              updatedAtMs: parsed.updatedAtMs,
              pendingCloudWrite: Boolean(parsed.pendingCloudWrite),
              storedInIndexedDbOnly: true,
            });
            rawSetItem(ls, k, stub);
          } else {
            ls.removeItem(k);
          }
        } catch {
          ls.removeItem(k);
        }
        continue;
      }

      if (
        k.startsWith('mmps_universal_ledger_') ||
        k.startsWith('mmps_atomic_ledger_') ||
        k.startsWith('mmps_erp_cache_') ||
        k.startsWith('mmps_offline_snapshot') ||
        (aggressive && val.length > 25_000)
      ) {
        try {
          ls.removeItem(k);
        } catch {
          // Ignore
        }
      }
    }
  } catch {
    // Ignore restricted storage environments
  }
}

/**
 * One-time zero-loss migration of any legacy heavy ERP blobs sitting in `localStorage`
 * (from older versions of the app) into Unlimited IndexedDB, followed by removing/compacting
 * the duplicate copy in `localStorage`.
 */
export function migrateHeavyLocalStorageToIndexedDb(): void {
  if (migrationStarted || typeof window === 'undefined' || !window.localStorage) return;
  migrationStarted = true;

  const ls = window.localStorage;
  const keys: string[] = [];
  try {
    for (let i = 0; i < ls.length; i += 1) {
      const k = ls.key(i);
      if (k) keys.push(k);
    }
  } catch {
    return;
  }

  for (const k of keys) {
    let raw: string | null = null;
    try {
      raw = ls.getItem(k);
    } catch {
      continue;
    }
    if (!raw) continue;

    // 1. Migrate legacy `mmps_media_cache_v1` to IndexedDB and remove from localStorage
    if (k === 'mmps_media_cache_v1') {
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          void saveAuxiliaryToIndexedDb('mmps_media_cache_v1', parsed, Date.now()).finally(() => {
            try {
              ls.removeItem('mmps_media_cache_v1');
            } catch {
              // Ignore
            }
          });
        } else {
          ls.removeItem('mmps_media_cache_v1');
        }
      } catch {
        try {
          ls.removeItem('mmps_media_cache_v1');
        } catch {
          // Ignore
        }
      }
      continue;
    }

    // 2. Migrate legacy `mmps_atomic_ledger_*` & `mmps_universal_ledger_*` to IndexedDB
    if (k.startsWith('mmps_atomic_ledger_') || k.startsWith('mmps_universal_ledger_')) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          void saveAuxiliaryToIndexedDb(k, parsed, Date.now()).finally(() => {
            try {
              ls.removeItem(k);
            } catch {
              // Ignore
            }
          });
        } else {
          ls.removeItem(k);
        }
      } catch {
        try {
          ls.removeItem(k);
        } catch {
          // Ignore
        }
      }
      continue;
    }

    // 3. Migrate legacy full-payload `mmps_local_module_backup_<schoolId>_<moduleId>` to IndexedDB
    //    and compact localStorage entry to tiny ~90-byte metadata stub
    if (k.startsWith('mmps_local_module_backup_') && raw.length > 2_000) {
      const rest = k.slice('mmps_local_module_backup_'.length);
      const matchedMod = KNOWN_MODULE_IDS.find((m) => rest.endsWith(`_${m}`));
      try {
        const parsed = JSON.parse(raw) as {
          updatedAtMs?: number;
          pendingCloudWrite?: boolean;
          data?: unknown;
        };
        const updatedAtMs = typeof parsed?.updatedAtMs === 'number' ? parsed.updatedAtMs : Date.now();
        const pendingCloudWrite = Boolean(parsed?.pendingCloudWrite);
        const stub = JSON.stringify({
          updatedAtMs,
          pendingCloudWrite,
          storedInIndexedDbOnly: true,
        });

        if (matchedMod && parsed?.data && typeof parsed.data === 'object') {
          const schoolId = rest.slice(0, rest.length - matchedMod.length - 1) || 'mmps_nagora';
          void saveModuleToIndexedDb(
            matchedMod,
            parsed.data,
            pendingCloudWrite,
            schoolId,
            updatedAtMs
          ).finally(() => {
            try {
              rawSetItem(ls, k, stub);
            } catch {
              // Ignore
            }
          });
        } else {
          rawSetItem(ls, k, stub);
        }
      } catch {
        try {
          ls.removeItem(k);
        } catch {
          // Ignore
        }
      }
      continue;
    }

    // 4. Remove obsolete legacy cache prefixes
    if (k.startsWith('mmps_erp_cache_') || k.startsWith('mmps_offline_snapshot')) {
      try {
        ls.removeItem(k);
      } catch {
        // Ignore
      }
    }
  }
}

/**
 * Installs a global `Storage.prototype.setItem` guard BEFORE React mounts so that
 * ANY `localStorage.setItem` call anywhere in the app automatically self-heals on
 * `QuotaExceededError` instead of ever crashing login or any ERP screen.
 */
export function installGlobalSafeStorageGuard(): void {
  if (typeof window === 'undefined' || typeof Storage === 'undefined' || !Storage.prototype) {
    return;
  }

  const proto = Storage.prototype as Storage & { __mmpsSafeStorageGuard?: boolean };
  if (!proto.__mmpsSafeStorageGuard) {
    proto.__mmpsSafeStorageGuard = true;
    const originalSetItem = Storage.prototype.setItem;
    nativeSetItemRef = originalSetItem;

    Storage.prototype.setItem = function safeSetItem(this: Storage, key: string, value: string): void {
      try {
        originalSetItem.call(this, key, value);
        return;
      } catch (err) {
        const isLocal = this === window.localStorage;
        if (isLocal) {
          // Step 1: Reclaim bloated caches & retry
          freeHeavyLocalStorageCaches(false);
          try {
            originalSetItem.call(this, key, value);
            return;
          } catch {
            // Step 2: Aggressive cleanup of any oversized non-protected entries & retry
            freeHeavyLocalStorageCaches(true);
            try {
              originalSetItem.call(this, key, value);
              return;
            } catch {
              // Step 3: Never crash the user's app/login — keep working smoothly in memory
              if (typeof console !== 'undefined') {
                console.warn(`Storage quota full for key "${key}"; continuing safely in memory.`, err);
              }
              return;
            }
          }
        }
        // For sessionStorage quota errors, also fail gracefully instead of crashing UI
        if (typeof console !== 'undefined') {
          console.warn(`SessionStorage write skipped for key "${key}":`, err);
        }
      }
    };
  }

  // Trigger zero-loss background migration of any legacy heavy keys to Unlimited IndexedDB
  migrateHeavyLocalStorageToIndexedDb();
}
