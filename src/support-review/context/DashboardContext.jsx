import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { fetchPortalManifest, fetchPortalJson } from '../../utils/cloudSync';
import {
  SUPPORT_REVIEW_DATA_EVENT,
  getSupportReviewMemory,
  loadSupportReviewStored,
  saveSupportReviewStored,
  setSupportReviewFromCloud,
} from '../utils/sharedData';

const SUPPORT_REVIEW_FILTERS_KEY = 'tactive_support_review_filters_v1';
const SUPPORT_REVIEW_MEETING_SLIDES_KEY = 'tactive_support_review_meeting_slides_v1';

// Old default slides: now only shown as light example text (placeholders) on the Additional Slides page
export function getMeetingSlideExamples() {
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
        "Considering the Support team's current workload, we have prioritized recurring issue fixes and postponed the Data Update initiative to next month.\n\nMeanwhile, based on PK Sir's suggestion, we are tracking Worklist-based and query-based data update activities separately. We will present these findings in the next 15-day review.",
    },
  ];
}

function newBlankMeetingSlide() {
  return { id: `meeting-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, title: '', content: '' };
}

// Default: one empty slide; more can be added
function createDefaultMeetingSlides() {
  return [newBlankMeetingSlide()];
}

// Saved slides that are still the untouched old default text are dropped (they were examples)
function dropUntouchedOldDefaults(slides) {
  const examples = getMeetingSlideExamples();
  const kept = slides.filter(
    (slide) => !examples.some((ex) => ex.id === slide.id && ex.title === slide.title && ex.content === slide.content)
  );
  return kept.length > 0 ? kept : createDefaultMeetingSlides();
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

    return dropUntouchedOldDefaults(parsed);
  } catch (err) {
    console.warn('[SupportReview] Could not load meeting slides:', err);
    return createDefaultMeetingSlides();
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
  // Data comes from the main Dashboard upload (see utils/sharedData.js)
  const [data, setData] = useState(() => getSupportReviewMemory());
  const [error, setError] = useState(null);
  const [reportItems, setReportItems] = useState([]);
  const [filters, setFilters] = useState(() => loadSupportReviewFilters());
  const [meetingSlides, setMeetingSlides] = useState(() => loadSupportReviewMeetingSlides());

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

  // New data from a Dashboard upload (or cloud) while this screen is open
  useEffect(() => {
    const onData = (e) => {
      setData(e.detail || null);
      setReportItems([]);
    };
    window.addEventListener(SUPPORT_REVIEW_DATA_EVENT, onData);
    return () => window.removeEventListener(SUPPORT_REVIEW_DATA_EVENT, onData);
  }, []);

  // Load saved data (IndexedDB), then the latest shared copy from Vercel Blob if it is newer
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const stored = await loadSupportReviewStored();
      if (cancelled) return;
      if (stored) setData((prev) => prev || stored);

      const files = await fetchPortalManifest();
      if (!files || cancelled) return;

      const entry = files['portal/support-review.json'];
      if (!entry) return;

      const localData = getSupportReviewMemory() || stored;
      const localMs = localData?.uploadedAt ? new Date(localData.uploadedAt).getTime() : 0;
      const cloudMs = entry.uploadedAt ? new Date(entry.uploadedAt).getTime() : 0;

      if (!localData || cloudMs > localMs) {
        const cloudData = await fetchPortalJson(entry.url);
        if (cloudData && !cancelled) {
          setSupportReviewFromCloud(cloudData);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const clearData = useCallback(() => {
    setData(null);
    setError(null);
    setReportItems([]);
    setFilters(INITIAL_FILTERS);
    saveSupportReviewStored(null);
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
    setMeetingSlides((prev) => [...prev, newBlankMeetingSlide()]);
  }, []);

  // Always keep at least one (empty) slide on the page
  const removeMeetingSlide = useCallback((slideId) => {
    setMeetingSlides((prev) => {
      const next = prev.filter((slide) => slide.id !== slideId);
      return next.length > 0 ? next : createDefaultMeetingSlides();
    });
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
        error,
        setError,
        clearData,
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
