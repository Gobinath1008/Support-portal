import type { WorkBook } from 'xlsx';
export declare const SUPPORT_REVIEW_DATA_EVENT: string;
export declare function ingestSupportReviewWorkbook(
  workbook: WorkBook,
  file: { name: string; size: number }
): boolean;
