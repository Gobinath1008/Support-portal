import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

const FOREST_GREEN = [27, 67, 38]; // #1B4326
const MINT_CARD_BG = [243, 248, 241]; // #F3F8F1
const TOTAL_BG = [217, 234, 211]; // #D9EAD3
const ALT_ROW_BG = [244, 248, 242]; // #F4F8F2
const AMBER_PILL = [244, 180, 39]; // #F4B427
const TEXT_DARK = [31, 41, 55]; // #1F2937
const TEXT_MUTED = [75, 85, 99]; // #4B5563
const GREEN_GOOD = [27, 122, 61]; // #1B7A3D
const RED_BAD = [220, 38, 38]; // #DC2626

function getGreenHeatmapColors(value, maxVal) {
  if (!maxVal || value <= 0) {
    return { fillColor: [255, 255, 255], textColor: TEXT_DARK };
  }
  const ratio = Math.min(1, value / maxVal);
  // Interpolate from soft mint [237, 245, 235] to rich green [64, 151, 90]
  const r = Math.round(237 - ratio * (237 - 64));
  const g = Math.round(245 - ratio * (245 - 151));
  const b = Math.round(235 - ratio * (235 - 90));
  const textColor = ratio >= 0.68 ? [255, 255, 255] : FOREST_GREEN;
  return { fillColor: [r, g, b], textColor };
}

function hexToRgb(hex) {
  const clean = (hex || '').replace('#', '');
  if (clean.length !== 6) return FOREST_GREEN;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

export function exportReportToPdf(reportItems) {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'pt',
    format: [960, 540],
  });

  const slideW = 960;
  const marginX = 48;
  const contentW = slideW - marginX * 2;

  reportItems.forEach((item, slideIdx) => {
    if (slideIdx > 0) {
      doc.addPage([960, 540], 'landscape');
    }

    let y = 62;

    // Slide Title
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(28);
    doc.setTextColor(...FOREST_GREEN);
    doc.text(item.title || item.sourceTab || 'Summary', marginX, y);
    y += 28;

    // KPI Cards Row
    if (item.kpis && item.kpis.length > 0) {
      const count = item.kpis.length;
      const gap = 16;
      const cardW = (contentW - gap * (count - 1)) / count;
      const cardH = 82;

      item.kpis.forEach((kpi, idx) => {
        const cx = marginX + idx * (cardW + gap);
        doc.setFillColor(...MINT_CARD_BG);
        doc.roundedRect(cx, y, cardW, cardH, 10, 10, 'F');

        // Label
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(11);
        doc.setTextColor(...TEXT_MUTED);
        doc.text(String(kpi.label || ''), cx + 16, y + 24);

        // Optional status dot
        if (kpi.dotColor) {
          doc.setFillColor(...hexToRgb(kpi.dotColor));
          doc.circle(cx + cardW - 20, y + 20, 6, 'F');
        }

        // Big Value
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(26);
        doc.setTextColor(...FOREST_GREEN);
        const valStr = String(kpi.value ?? '');
        doc.text(valStr, cx + 16, y + 60);

        // Optional Amber Pill Badge
        if (kpi.badge) {
          const valWidth = doc.getTextWidth(valStr);
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(9.5);
          const badgeText = String(kpi.badge);
          const badgeW = Math.max(48, doc.getTextWidth(badgeText) + 18);
          const badgeH = 20;
          const bx = Math.min(cx + 16 + valWidth + 12, cx + cardW - badgeW - 12);
          const by = y + 42;

          doc.setFillColor(...AMBER_PILL);
          doc.roundedRect(bx, by, badgeW, badgeH, 10, 10, 'F');
          doc.setTextColor(...TEXT_DARK);
          doc.text(badgeText, bx + badgeW / 2, by + 13.5, { align: 'center' });
        }
      });

      y += cardH + 26;
    }

    // Optional sub-table title (e.g. Temporary Solution Summary)
    if (item.subTableTitle) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      doc.setTextColor(...FOREST_GREEN);
      doc.text(item.subTableTitle, marginX, y);
      y += 14;
    }

    // Main Table
    if (item.table && item.table.headers && item.table.rows) {
      const { headers, rows, hasTotalRow, hasChangeRow, highlightTotalCol } = item.table;
      const totalRowIdx = hasChangeRow
        ? rows.length - 2
        : hasTotalRow
        ? rows.length - 1
        : -1;
      const changeRowIdx = hasChangeRow ? rows.length - 1 : -1;

      // Compute max value for heatmap across regular data cells
      let maxHeatmapVal = 0;
      if (item.hasHeatmap) {
        rows.forEach((r, rIdx) => {
          if (rIdx === totalRowIdx || rIdx === changeRowIdx) return;
          r.forEach((cell, cIdx) => {
            if (cIdx === 0 || cIdx === headers.length - 1) return;
            const num = Number(cell);
            if (Number.isFinite(num) && num > maxHeatmapVal) {
              maxHeatmapVal = num;
            }
          });
        });
      }

      const formattedRows = rows.map((r, rIdx) =>
        r.map((cell, cIdx) => {
          if (cIdx === 0) return String(cell);
          const num = Number(cell);
          if (!Number.isFinite(num)) return String(cell);
          if (rIdx === changeRowIdx) {
            return num > 0 ? `+${num}` : String(num);
          }
          if (item.zeroAsDash && num === 0 && rIdx !== totalRowIdx) {
            return '–';
          }
          return String(num);
        })
      );

      autoTable(doc, {
        startY: y,
        head: [headers],
        body: formattedRows,
        margin: { left: marginX, right: marginX },
        tableWidth: contentW,
        theme: 'grid',
        styles: {
          font: 'helvetica',
          fontSize: headers.length > 8 ? 9.5 : 11,
          cellPadding: { top: 9, right: 6, bottom: 9, left: 6 },
          halign: 'center',
          valign: 'middle',
          lineColor: [255, 255, 255],
          lineWidth: 1.5,
        },
        headStyles: {
          fillColor: FOREST_GREEN,
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: headers.length > 8 ? 9 : 11,
          minCellHeight: 36,
        },
        columnStyles: {
          0: { halign: 'left', fontStyle: 'bold', textColor: TEXT_DARK },
        },
        didParseCell: (hookData) => {
          if (hookData.section !== 'body') return;
          const rIdx = hookData.row.index;
          const cIdx = hookData.column.index;
          const rawVal = rows[rIdx]?.[cIdx];

          // Change row (e.g. Oct vs Aug)
          if (rIdx === changeRowIdx) {
            hookData.cell.styles.fillColor = [255, 255, 255];
            hookData.cell.styles.fontStyle = 'bold';
            if (cIdx > 0) {
              const num = Number(rawVal);
              if (num < 0) hookData.cell.styles.textColor = GREEN_GOOD;
              else if (num > 0) hookData.cell.styles.textColor = RED_BAD;
              else hookData.cell.styles.textColor = TEXT_DARK;
            }
            return;
          }

          // Total / Grand Total row
          if (rIdx === totalRowIdx) {
            hookData.cell.styles.fillColor = TOTAL_BG;
            hookData.cell.styles.textColor = FOREST_GREEN;
            hookData.cell.styles.fontStyle = 'bold';
            return;
          }

          // First column (Month)
          if (cIdx === 0) {
            hookData.cell.styles.fillColor =
              !item.hasHeatmap && rIdx % 2 === 1 ? ALT_ROW_BG : [255, 255, 255];
            hookData.cell.styles.textColor = TEXT_DARK;
            return;
          }

          // Last Total column
          if (cIdx === headers.length - 1) {
            hookData.cell.styles.fillColor = highlightTotalCol ? TOTAL_BG : TOTAL_BG;
            hookData.cell.styles.textColor = FOREST_GREEN;
            hookData.cell.styles.fontStyle = 'bold';
            return;
          }

          // Heatmap cells
          if (item.hasHeatmap) {
            const num = Number(rawVal) || 0;
            const { fillColor, textColor } = getGreenHeatmapColors(num, maxHeatmapVal);
            hookData.cell.styles.fillColor = fillColor;
            hookData.cell.styles.textColor = textColor;
            hookData.cell.styles.fontStyle = 'bold';
          } else {
            hookData.cell.styles.fillColor = rIdx % 2 === 1 ? ALT_ROW_BG : [255, 255, 255];
            hookData.cell.styles.textColor = FOREST_GREEN;
          }
        },
      });
    }
  });

  const dateStamp = new Date().toISOString().slice(0, 10);
  doc.save(`Tactive_Support_Report_${dateStamp}.pdf`);
}
