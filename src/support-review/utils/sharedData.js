// Support Review data comes from the main Dashboard upload (As On sheet).
// The parsed data (~6 MB for the As On file) is too big for localStorage,
// so it is kept in IndexedDB + memory, and shared via portal/support-review.json in the cloud.
import { parseSupportReviewWorkbook, groupNature } from './excelParser';
import { uploadPortalJson } from '../../utils/cloudSync';

const IDB_NAME = 'support_review_db';
const IDB_STORE = 'cache';
const IDB_KEY = 'supportReviewData';
const LEGACY_LS_KEY = 'tactive_support_review_data_v1';
export const SUPPORT_REVIEW_DATA_EVENT = 'support-review-data-updated';

let memoryData = null;

function openIDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(IDB_STORE)) {
        req.result.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

// Data saved before the Nature grouping fix still has Logical / Performance etc.
// Group them on load too, so Defect = Defect + Logical + Performance (+ similar).
function normalizeNature(data) {
  if (!data?.records?.length) return data;
  for (const r of data.records) {
    const g = groupNature(r.nat);
    if (g !== r.nat) r.nat = g;
  }
  return data;
}

export function getSupportReviewMemory() {
  return memoryData;
}

export async function loadSupportReviewStored() {
  if (memoryData) return memoryData;
  try {
    const db = await openIDB();
    const stored = await new Promise((resolve) => {
      const req = db.transaction(IDB_STORE, 'readonly').objectStore(IDB_STORE).get(IDB_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
    if (stored) {
      memoryData = normalizeNature(stored);
      return stored;
    }
  } catch {
    /* IndexedDB not available */
  }
  // Older versions cached in localStorage
  try {
    const raw = localStorage.getItem(LEGACY_LS_KEY);
    return raw ? normalizeNature(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export async function saveSupportReviewStored(data) {
  memoryData = data;
  try {
    localStorage.removeItem(LEGACY_LS_KEY);
  } catch {
    /* ignore */
  }
  try {
    const db = await openIDB();
    const store = db.transaction(IDB_STORE, 'readwrite').objectStore(IDB_STORE);
    if (data) store.put(data, IDB_KEY);
    else store.delete(IDB_KEY);
  } catch (err) {
    console.warn('[SupportReview] Could not cache data:', err);
  }
}

function publish(data) {
  window.dispatchEvent(new CustomEvent(SUPPORT_REVIEW_DATA_EVENT, { detail: data }));
}

// Called from the main Dashboard upload with the workbook it already read.
// Files without Support Analysis / Points data (e.g. Audit Log export) are ignored,
// so the previous Support Review data stays.
export function ingestSupportReviewWorkbook(workbook, file) {
  let parsed;
  try {
    parsed = parseSupportReviewWorkbook(workbook, { name: file.name, size: file.size });
  } catch (err) {
    console.info('[SupportReview] Uploaded file has no Support Review data:', err?.message);
    return false;
  }
  if (!parsed?.records?.length) return false;

  saveSupportReviewStored(parsed);
  publish(parsed);
  setTimeout(() => {
    uploadPortalJson('portal/support-review.json', parsed);
  }, 300);
  return true;
}

// Data loaded from the cloud copy (other users' uploads)
export function setSupportReviewFromCloud(data) {
  normalizeNature(data);
  saveSupportReviewStored(data);
  publish(data);
}
