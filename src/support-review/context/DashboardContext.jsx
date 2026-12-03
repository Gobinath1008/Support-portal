import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
import { parseExcelFile } from '../utils/excelParser';

const DashboardContext = createContext(null);

const INITIAL_FILTERS = {
  defectSummary: { years: [], months: [], fromDate: '', toDate: '' },
  liveStatus: { years: [], months: [], fromDate: '', toDate: '' },
  releasedSummary: { years: [], months: [], fromDate: '', toDate: '' },
  raisedVsReleased: { years: [], months: [], fromDate: '', toDate: '' },
  monthlyTracker: { years: [], months: [], fromDate: '', toDate: '' },
};

export function DashboardProvider({ children }) {
  const [data, setData] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState(null);
  const [reportItems, setReportItems] = useState([]);
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const fileInputRef = useRef(null);

  const uploadFile = useCallback(async (file) => {
    if (!file) return null;
    setIsProcessing(true);
    setError(null);
    try {
      const parsed = await parseExcelFile(file);
      setData(parsed);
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
