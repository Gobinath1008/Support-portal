export const CLIENT_INFO_STORAGE_KEY = 'support_review_client_info_v1';

export const DEFAULT_CLIENT_INFO = {
  webSupport: 24,
  webSupportAmc: 10,
  webDelivery: 3,
  webImplementation: 15,
  windowsSupport: 5,
  windowsSupportAmc: 2,
};

export function loadClientInfo() {
  try {
    const raw = localStorage.getItem(CLIENT_INFO_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CLIENT_INFO };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_CLIENT_INFO };
    const toNonNegInt = (val, fallback) => {
      const n = Number(val);
      return Number.isFinite(n) && n >= 0 ? Math.floor(n) : fallback;
    };
    return {
      webSupport: toNonNegInt(parsed.webSupport, DEFAULT_CLIENT_INFO.webSupport),
      webSupportAmc: toNonNegInt(parsed.webSupportAmc, DEFAULT_CLIENT_INFO.webSupportAmc),
      webDelivery: toNonNegInt(parsed.webDelivery, DEFAULT_CLIENT_INFO.webDelivery),
      webImplementation: toNonNegInt(parsed.webImplementation, DEFAULT_CLIENT_INFO.webImplementation),
      windowsSupport: toNonNegInt(parsed.windowsSupport, DEFAULT_CLIENT_INFO.windowsSupport),
      windowsSupportAmc: toNonNegInt(parsed.windowsSupportAmc, DEFAULT_CLIENT_INFO.windowsSupportAmc),
    };
  } catch {
    return { ...DEFAULT_CLIENT_INFO };
  }
}

export function saveClientInfo(info) {
  try {
    localStorage.setItem(CLIENT_INFO_STORAGE_KEY, JSON.stringify(info));
  } catch {
    // ignore storage quota errors
  }
}
