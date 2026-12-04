import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from 'react';
import { parseExcelFile } from '../utils/excelParser';
import { uploadPortalJson, fetchPortalManifest, fetchPortalJson } from '../../utils/cloudSync';

const SUPPORT_REVIEW_STORAGE_KEY = 'tactive_support_review_data_v1';
const SUPPORT_REVIEW_FILTERS_KEY = 'tactive_support_review_filters_v1';
const SUPPORT_REVIEW_MEETING_SLIDES_KEY = 'tactive_support_review_meeting_slides_v1';

function createDefaultMeetingSlides() {
  return [
    {
      id: 'ai-analysis',
      title: 'AI Analysis – Support Issue Reduction',
      content:
        'We have started using AI analysis for critical, repeated, and reopened Support issues, with the AI team’s support. The findings are shared with the Development team, and we are awaiting their feedback to further strengthen this approach.\n\nA few fixes have been deployed to Live and monitored for 10–12 days, with no recurrence observed so far. The remaining fixes are under QA.\n\nOnce released, we will continue monitoring to assess the effectiveness of AI analysis in reducing recurring issues.',
    },
    {
      id: 'post-publish-resolution',
      title: 'Improved Post-Publish Issue Resolution',
      content:
        'To reduce delays in resolving post-publish issues, we have introduced a clear escalation process.\n\nAfter a publish update, teams are advised to monitor for 2–3 hours. If there is no progress on an issue, a meeting is immediately arranged with the respective Engineering Head to review and conclude the issue without further delays.\n\nThis approach helps reduce unnecessary handovers between Dev and QA and enables faster resolution.',
    },
    {
      id: 'data-update-initiative',
      title: 'Data Update Initiative',
      content:
        'Considering the Support team’s current workload, we have prioritized recurring issue fixes and postponed the Data Update initiative to next month.\n\nMeanwhile, based on PK Sir’s suggestion, we are tracking Worklist-based and query-based data update activities separately. We will present these findings in the next 15-day review.',
    },
  ];
}

function loadSupportReviewMeetingSlides() {
  try {
    const raw = localStorage.getItem(SUPPORT_REVIEW_MEETING_SLIDES_KEY);
    if (!raw) return createDefaultMeetingSlides();

    const parsed = JSON.parse(raw);
    if (
      !Array.isArray(parsed) ||
      parsed.some(
        (slide) =>
          !slide ||
          typeof slide.id !== 'string' ||
          typeof slide.title !== 'string' ||
          typeof slide.content !== 'string'
      )
    ) {
      throw new Error('Saved meeting slides have an invalid format.');
    }

    return parsed;
  } catch (err) {
    console.warn('[SupportReview] Could not load meeting slides:', err);
    return createDefaultMeetingSlides();
  }
}

function loadSupportReviewCache() {
  try {
    const raw = localStorage.getItem(SUPPORT_REVIEW_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function loadSupportReviewFilters() {
  try {
    const raw = localStorage.getItem(SUPPORT_REVIEW_FILTERS_KEY);
    if (!raw) return INITIAL_FILTERS;
    const parsed = JSON.parse(raw);
    return {
      defectSummary: { ...INITIAL_FILTERS.defectSummary, ...(parsed.defectSummary || {}) },
      iop: { ...INITIAL_FILTERS.iop, ...(parsed.iop || {}) },
      liveStatus: { ...INITIAL_FILTERS.liveStatus, ...(parsed.liveStatus || {}) },
      releasedSummary: { ...INITIAL_FILTERS.releasedSummary, ...(parsed.releasedSummary || {}) },
      raisedVsReleased: { ...INITIAL_FILTERS.raisedVsReleased, ...(parsed.raisedVsReleased || {}) },
      monthlyTracker: { ...INITIAL_FILTERS.monthlyTracker, ...(parsed.monthlyTracker || {}) },
    };
  } catch {
    return INITIAL_FILTERS;
  }
}

function saveSupportReviewCache(data) {
  try {
    if (!data) {
      localStorage.removeItem(SUPPORT_REVIEW_STORAGE_KEY);
      return;
    }
    localStorage.setItem(SUPPORT_REVIEW_STORAGE_KEY, JSON.stringify(data));
  } catch (err) {
    console.warn('[SupportReview] Could not cache to localStorage:', err);
  }
}

const DashboardContext = createContext(null);

const INITIAL_FILTERS = {
  defectSummary: { years: [], months: [], fromDate: '', toDate: '' },
  iop: { years: [], months: [], fromDate: '', toDate: '' },
  liveStatus: { years: [], months: [], fromDate: '', toDate: '' },
  releasedSummary: { years: [], months: [], fromDate: '', toDate: '' },
  raisedVsReleased: { years: [], months: [], fromDate: '', toDate: '' },
  monthlyTracker: { years: [], months: [], fromDate: '', toDate: '' },
};

export function DashboardProvider({ children }) {
  const [data, setData] = useState(() => loadSupportReviewCache());
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState(null);
  const [reportItems, setReportItems] = useState([]);
  const [filters, setFilters] = useState(() => loadSupportReviewFilters());
  const [meetingSlides, setMeetingSlides] = useState(() => loadSupportReviewMeetingSlides());
  const fileInputRef = useRef(null);

  // Persist user's local filters in browser localStorage only (not shared to cloud)
  useEffect(() => {
    try {
      localStorage.setItem(SUPPORT_REVIEW_FILTERS_KEY, JSON.stringify(filters));
    } catch (err) {
      console.warn('[SupportReview] Could not persist filters:', err);
    }
  }, [filters]);

  useEffect(() => {
    try {
      localStorage.setItem(SUPPORT_REVIEW_MEETING_SLIDES_KEY, JSON.stringify(meetingSlides));
    } catch (err) {
      console.warn('[SupportReview] Could not persist meeting slides:', err);
    }
  }, [meetingSlides]);

  // Hydrate latest shared Support Review sheet from Vercel Blob on mount
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const files = await fetchPortalManifest();
      if (!files || cancelled) return;

      const entry = files['portal/support-review.json'];
      if (!entry) return;

      const localData = loadSupportReviewCache();
      const localMs = localData?.uploadedAt ? new Date(localData.uploadedAt).getTime() : 0;
      const cloudMs = entry.uploadedAt ? new Date(entry.uploadedAt).getTime() : 0;

      if (!localData || cloudMs > localMs) {
        const cloudData = await fetchPortalJson(entry.url);
        if (cloudData && !cancelled) {
          setData(cloudData);
          saveSupportReviewCache(cloudData);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const uploadFile = useCallback(async (file) => {
    if (!file) return null;
    setIsProcessing(true);
    setError(null);
    try {
      const parsed = await parseExcelFile(file);
      setData(parsed);
      setReportItems([]);
      saveSupportReviewCache(parsed);

      // Replace previous Support Review sheet in Vercel Blob in background
      setTimeout(() => {
        uploadPortalJson('portal/support-review.json', parsed);
      }, 50);

      return parsed;
    } catch (err) {
      const message = err?.message || 'Failed to process the Excel file.';
      setError(message);
      throw err;
    } finally {
      setIsProcessing(false);
    }
  }, []);

  const clearData = useCallback(() => {
    setData(null);
    setError(null);
    setReportItems([]);
    setFilters(INITIAL_FILTERS);
    saveSupportReviewCache(null);
  }, []);

  const triggerUpload = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const updateTabFilter = useCallback((tabKey, patch) => {
    setFilters((prev) => ({
      ...prev,
      [tabKey]: { ...prev[tabKey], ...patch },
    }));
  }, []);

  const resetTabFilter = useCallback((tabKey) => {
    setFilters((prev) => ({
      ...prev,
      [tabKey]: { years: [], months: [], fromDate: '', toDate: '' },
    }));
  }, []);

  const updateMeetingSlide = useCallback((slideId, patch) => {
    setMeetingSlides((prev) =>
      prev.map((slide) => (slide.id === slideId ? { ...slide, ...patch } : slide))
    );
  }, []);

  const addMeetingSlide = useCallback(() => {
    const id = `meeting-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setMeetingSlides((prev) => [...prev, { id, title: '', content: '' }]);
  }, []);

  const removeMeetingSlide = useCallback((slideId) => {
    setMeetingSlides((prev) => prev.filter((slide) => slide.id !== slideId));
  }, []);

  const resetMeetingSlides = useCallback(() => {
    setMeetingSlides(createDefaultMeetingSlides());
  }, []);

  const addReportItem = useCallback((item) => {
    setReportItems((prev) => [
      ...prev,
      {
        ...item,
        id: `${item.sourceTab || 'item'}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        addedAt: new Date().toISOString(),
      },
    ]);
  }, []);

  const removeReportItem = useCallback((id) => {
    setReportItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const clearReportItems = useCallback(() => {
    setReportItems([]);
  }, []);

  return (
    <DashboardContext.Provider
      value={{
        data,
        isProcessing,
        error,
        setError,
        uploadFile,
        clearData,
        triggerUpload,
        fileInputRef,
        filters,
        updateTabFilter,
        resetTabFilter,
        meetingSlides,
        updateMeetingSlide,
        addMeetingSlide,
        removeMeetingSlide,
        resetMeetingSlides,
        reportItems,
        addReportItem,
        removeReportItem,
        clearReportItems,
      }}
    >
      {children}
    </DashboardContext.Provider>
  );
}

export function useDashboard() {
  const ctx = useContext(DashboardContext);
  if (!ctx) {
    throw new Error('useDashboard must be used within a DashboardProvider');
  }
  return ctx;
}
