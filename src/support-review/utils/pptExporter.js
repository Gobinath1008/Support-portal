import PptxGenJS from 'pptxgenjs';
import { loadClientInfo } from './clientInfoStorage';

const FONT_FAMILY = 'Cambria';
const FOREST_GREEN = '245E37';
const MEDIUM_GREEN = '2E7D4F';
const HEADER_LIGHT_GREEN = 'B7DDB0';
const SLIDE_BG = 'EEF5EA';
const TOTAL_BG = 'D9EAD3';
const ALT_ROW_BG = 'F4F8F2';
const AMBER_PILL = 'F4B427';
const TEXT_DARK = '1F2937';
const TEXT_MUTED = '4B5563';
const GREEN_GOOD = '1B7A3D';
const RED_BAD = 'DC2626';
const WHITE = 'FFFFFF';

function toHexByte(n) {
  return Math.max(0, Math.min(255, Math.round(n)))
    .toString(16)
    .padStart(2, '0')
    .toUpperCase();
}

function getGreenHeatmapHex(value, maxVal) {
  if (!maxVal || value <= 0) {
    return { fill: WHITE, color: TEXT_DARK };
  }
  const ratio = Math.min(1, value / maxVal);
  // Interpolate from very soft mint [242, 248, 240] to light green [156, 211, 164]
  const r = 242 - ratio * (242 - 156);
  const g = 248 - ratio * (248 - 211);
  const b = 240 - ratio * (240 - 164);
  return {
    fill: `${toHexByte(r)}${toHexByte(g)}${toHexByte(b)}`,
    color: FOREST_GREEN,
  };
}

function addCoverSlide(pptx) {
  const slide = pptx.addSlide();
  slide.background = { color: SLIDE_BG };

  // Decorative circles on the right (exact Slide 1 geometry)
  slide.addShape(pptx.ShapeType.ellipse, {
    x: 6.6,
    y: 1.0,
    w: 2.9,
    h: 2.9,
    fill: { color: HEADER_LIGHT_GREEN },
    line: { width: 0 },
  });
  slide.addShape(pptx.ShapeType.ellipse, {
    x: 6.2,
    y: 3.5,
    w: 1.2,
    h: 1.2,
    fill: { color: AMBER_PILL },
    line: { width: 0 },
  });

  // Title & Subtitle on the left (exact Slide 1 geometry)
  slide.addText('Tactive Review Meeting - Support', {
    x: 0.7,
    y: 1.7,
    w: 5.6,
    h: 1.6,
    fontFace: FONT_FAMILY,
    fontSize: 44,
    bold: true,
    color: FOREST_GREEN,
    valign: 'middle',
    margin: 0,
  });

  slide.addText('Client Information Overview', {
    x: 0.7,
    y: 3.4,
    w: 5.6,
    h: 0.6,
    fontFace: FONT_FAMILY,
    fontSize: 18,
    color: MEDIUM_GREEN,
    margin: 0,
  });
}

function addClientInfoSlide(pptx) {
  const clientInfo = loadClientInfo();
  const webTotal = clientInfo.webSupport + clientInfo.webDelivery + clientInfo.webImplementation;
  const windowsTotal = clientInfo.windowsSupport;
  const totalClients = webTotal + windowsTotal;

  const slide = pptx.addSlide();
  slide.background = { color: SLIDE_BG };

  // Title (exact Slide 2 geometry)
  slide.addText('Client Information', {
    x: 0.5,
    y: 0.3,
    w: 9.0,
    h: 0.7,
    fontFace: FONT_FAMILY,
    fontSize: 36,
    bold: true,
    color: FOREST_GREEN,
    margin: 0,
  });

  // Left Big Circle: 47 Total Clients (exact Slide 2 geometry)
  slide.addShape(pptx.ShapeType.ellipse, {
    x: 0.6,
    y: 1.5,
    w: 2.7,
    h: 2.7,
    fill: { color: HEADER_LIGHT_GREEN },
    line: { width: 0 },
  });
  slide.addText(String(totalClients), {
    x: 0.6,
    y: 2.0,
    w: 2.7,
    h: 1.2,
    fontFace: FONT_FAMILY,
    fontSize: 66,
    bold: true,
    color: FOREST_GREEN,
    align: 'center',
    valign: 'middle',
    margin: 0,
  });
  slide.addText('Total Clients', {
    x: 0.6,
    y: 3.15,
    w: 2.7,
    h: 0.5,
    fontFace: FONT_FAMILY,
    fontSize: 18,
    color: FOREST_GREEN,
    align: 'center',
    margin: 0,
  });

  // Top-right Web Container (exact Slide 2 geometry)
  slide.addShape(pptx.ShapeType.roundRect, {
    x: 3.7,
    y: 1.2,
    w: 5.8,
    h: 2.0,
    rectRadius: 0.12,
    fill: { color: TOTAL_BG },
    line: { width: 0 },
  });
  slide.addText(
    [
      { text: 'Web\n', options: { fontSize: 22, bold: true, color: FOREST_GREEN } },
      { text: `${webTotal} clients`, options: { fontSize: 14, bold: false, color: MEDIUM_GREEN } },
    ],
    {
      x: 3.9,
      y: 1.2,
      w: 1.2,
      h: 2.0,
      fontFace: FONT_FAMILY,
      valign: 'middle',
      margin: 0,
    }
  );

  const webCards = [
    { x: 5.15, num: String(clientInfo.webSupport), label: 'Support', amc: `${clientInfo.webSupportAmc} under AMC` },
    { x: 6.6, num: String(clientInfo.webDelivery), label: 'Delivery', amc: null },
    { x: 8.05, num: String(clientInfo.webImplementation), label: 'Implementation', amc: null },
  ];

  webCards.forEach((c) => {
    slide.addShape(pptx.ShapeType.roundRect, {
      x: c.x,
      y: 1.45,
      w: 1.35,
      h: 1.5,
      rectRadius: 0.1,
      fill: { color: WHITE },
      line: { width: 0 },
    });
    slide.addText(c.num, {
      x: c.x,
      y: 1.53,
      w: 1.35,
      h: 0.65,
      fontFace: FONT_FAMILY,
      fontSize: 38,
      bold: true,
      color: FOREST_GREEN,
      align: 'center',
      valign: 'middle',
      margin: 0,
    });
    slide.addText(c.label, {
      x: c.x,
      y: 2.17,
      w: 1.35,
      h: 0.3,
      fontFace: FONT_FAMILY,
      fontSize: 13,
      bold: true,
      color: MEDIUM_GREEN,
      align: 'center',
      margin: 0,
    });
    if (c.amc) {
      slide.addShape(pptx.ShapeType.roundRect, {
        x: c.x + 0.1,
        y: 2.53,
        w: 1.15,
        h: 0.32,
        rectRadius: 0.5,
        fill: { color: AMBER_PILL },
        line: { width: 0 },
      });
      slide.addText(c.amc, {
        x: c.x + 0.1,
        y: 2.53,
        w: 1.15,
        h: 0.32,
        fontFace: FONT_FAMILY,
        fontSize: 12,
        bold: true,
        color: TEXT_DARK,
        align: 'center',
        valign: 'middle',
        margin: 0,
      });
    }
  });

  // Bottom-right Windows Container (exact Slide 2 geometry)
  slide.addShape(pptx.ShapeType.roundRect, {
    x: 3.7,
    y: 3.4,
    w: 5.8,
    h: 1.8,
    rectRadius: 0.12,
    fill: { color: TOTAL_BG },
    line: { width: 0 },
  });
  slide.addText(
    [
      { text: 'Windows\n', options: { fontSize: 22, bold: true, color: FOREST_GREEN } },
      { text: `${windowsTotal} clients`, options: { fontSize: 14, bold: false, color: MEDIUM_GREEN } },
    ],
    {
      x: 3.9,
      y: 3.4,
      w: 1.2,
      h: 1.8,
      fontFace: FONT_FAMILY,
      valign: 'middle',
      margin: 0,
    }
  );

  // Windows inner Support card (exact Slide 2 geometry)
  slide.addShape(pptx.ShapeType.roundRect, {
    x: 5.15,
    y: 3.55,
    w: 1.35,
    h: 1.5,
    rectRadius: 0.1,
    fill: { color: WHITE },
    line: { width: 0 },
  });
  slide.addText(String(clientInfo.windowsSupport), {
    x: 5.15,
    y: 3.63,
    w: 1.35,
    h: 0.65,
    fontFace: FONT_FAMILY,
    fontSize: 38,
    bold: true,
    color: FOREST_GREEN,
    align: 'center',
    valign: 'middle',
    margin: 0,
  });
  slide.addText('Support', {
    x: 5.15,
    y: 4.27,
    w: 1.35,
    h: 0.3,
    fontFace: FONT_FAMILY,
    fontSize: 13,
    bold: true,
    color: MEDIUM_GREEN,
    align: 'center',
    margin: 0,
  });
  slide.addShape(pptx.ShapeType.roundRect, {
    x: 5.25,
    y: 4.63,
    w: 1.15,
    h: 0.32,
    rectRadius: 0.5,
    fill: { color: AMBER_PILL },
    line: { width: 0 },
  });
  slide.addText(`${clientInfo.windowsSupportAmc} under AMC`, {
    x: 5.25,
    y: 4.63,
    w: 1.15,
    h: 0.32,
    fontFace: FONT_FAMILY,
    fontSize: 12,
    bold: true,
    color: TEXT_DARK,
    align: 'center',
    valign: 'middle',
    margin: 0,
  });
}

function addThankYouSlide(pptx) {
  const slide = pptx.addSlide();
  slide.background = { color: SLIDE_BG };

  slide.addShape(pptx.ShapeType.ellipse, {
    x: 6.6,
    y: 1.0,
    w: 2.9,
    h: 2.9,
    fill: { color: HEADER_LIGHT_GREEN },
    line: { width: 0 },
  });
  slide.addShape(pptx.ShapeType.ellipse, {
    x: 6.2,
    y: 3.5,
    w: 1.2,
    h: 1.2,
    fill: { color: AMBER_PILL },
    line: { width: 0 },
  });

  slide.addText('Thank You', {
    x: 0.7,
    y: 1.9,
    w: 5.6,
    h: 1.0,
    fontFace: FONT_FAMILY,
    fontSize: 44,
    bold: true,
    color: FOREST_GREEN,
    valign: 'middle',
    margin: 0,
  });

  slide.addText('Tactive Review Meeting - Support', {
    x: 0.7,
    y: 3.0,
    w: 5.6,
    h: 0.6,
    fontFace: FONT_FAMILY,
    fontSize: 18,
    color: MEDIUM_GREEN,
    margin: 0,
  });
}

function addMeetingTextSlide(pptx, meetingSlide, slideNumber) {
  const slide = pptx.addSlide();
  slide.background = { color: SLIDE_BG };

  slide.addText(meetingSlide.title.trim() || 'Meeting Update', {
    x: 0.5,
    y: 0.38,
    w: 9.0,
    h: 0.55,
    fontFace: FONT_FAMILY,
    fontSize: 28,
    bold: true,
    color: FOREST_GREEN,
    margin: 0,
    valign: 'middle',
    fit: 'shrink',
  });

  const paragraphs = meetingSlide.content
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
  if (paragraphs.length > 0) {
    slide.addText(
      paragraphs.map((paragraph, index) => ({
        text: paragraph,
        options: {
          bullet: { indent: 22.5 },
          paraSpaceBefore: index > 0 ? 14 : 0,
        },
      })),
      {
        x: 0.9,
        y: 1.4,
        w: 8.2,
        h: 3.25,
        fontFace: FONT_FAMILY,
        fontSize: 17,
        color: '374151',
        valign: 'middle',
        margin: 0,
        fit: 'shrink',
      }
    );
  }

  slide.addText(String(slideNumber), {
    x: 9.2,
    y: 5.2,
    w: 0.4,
    h: 0.25,
    fontFace: FONT_FAMILY,
    fontSize: 10,
    color: TEXT_MUTED,
    align: 'right',
    margin: 0,
  });
}

export async function exportReportToPpt(reportItems, meetingSlides = []) {
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9'; // 10 x 5.625 inches
  pptx.title = 'Tactive Review Meeting - Support';

  const slideW = 10;
  const marginX = 0.5;
  const contentW = slideW - marginX * 2;

  // Default Slide 1 & Slide 2
  addCoverSlide(pptx);
  addClientInfoSlide(pptx);

  // Dynamic Middle Slides from Data Report
  reportItems.forEach((item, idx) => {
    const slide = pptx.addSlide();
    slide.background = { color: SLIDE_BG };
    const isIopPage = item.id === 'iop';

    let y = 0.38;

    // Slide Title
    slide.addText(item.title || item.sourceTab || 'Summary', {
      x: marginX,
      y,
      w: contentW,
      h: 0.55,
      fontFace: FONT_FAMILY,
      fontSize: 28,
      bold: true,
      color: FOREST_GREEN,
      margin: 0,
    });
    y += 0.68;

    // KPI Cards Row
    if (item.kpis && item.kpis.length > 0) {
      const count = item.kpis.length;
      const gap = 0.16;
      const cardW = (contentW - gap * (count - 1)) / count;
      const cardH = 0.98;

      item.kpis.forEach((kpi, kIdx) => {
        const cx = marginX + kIdx * (cardW + gap);

        slide.addShape(pptx.ShapeType.roundRect, {
          x: cx,
          y,
          w: cardW,
          h: cardH,
          rectRadius: 0.14,
          fill: { color: WHITE },
          line: isIopPage ? { color: '3F3F3F', width: 1.2 } : { width: 0 },
        });

        slide.addText(String(kpi.label || ''), {
          x: cx + 0.16,
          y: y + 0.12,
          w: cardW - 0.45,
          h: 0.24,
          fontFace: FONT_FAMILY,
          fontSize: 10.5,
          color: TEXT_MUTED,
          margin: 0,
        });

        if (kpi.dotColor) {
          slide.addShape(pptx.ShapeType.ellipse, {
            x: cx + cardW - 0.3,
            y: y + 0.14,
            w: 0.16,
            h: 0.16,
            fill: { color: kpi.dotColor.replace('#', '') },
            line: { width: 0 },
          });
        }

        const valStr = String(kpi.value ?? '');
        slide.addText(valStr, {
          x: cx + 0.16,
          y: y + 0.4,
          w: kpi.badge ? cardW * 0.52 : cardW - 0.32,
          h: 0.46,
          fontFace: FONT_FAMILY,
          fontSize: 26,
          bold: true,
          color: FOREST_GREEN,
          margin: 0,
        });

        if (kpi.badge) {
          const badgeText = String(kpi.badge);
          const badgeW = Math.min(cardW * 0.46, Math.max(0.6, badgeText.length * 0.088 + 0.22));
          const badgeH = 0.26;
          const bx = cx + cardW - badgeW - 0.14;
          const by = y + 0.5;

          slide.addShape(pptx.ShapeType.roundRect, {
            x: bx,
            y: by,
            w: badgeW,
            h: badgeH,
            rectRadius: 0.5,
            fill: { color: AMBER_PILL },
            line: { width: 0 },
          });

          slide.addText(badgeText, {
            x: bx,
            y: by,
            w: badgeW,
            h: badgeH,
            fontFace: FONT_FAMILY,
            fontSize: 9,
            bold: true,
            color: TEXT_DARK,
            align: 'center',
            valign: 'middle',
            margin: 0,
          });
        }
      });

      y += cardH + 0.26;
    }

    // Optional sub-table title (e.g. Temporary Solution Summary)
    if (item.subTableTitle) {
      slide.addText(item.subTableTitle, {
        x: marginX,
        y,
        w: contentW,
        h: 0.34,
        fontFace: FONT_FAMILY,
        fontSize: 16,
        bold: true,
        color: FOREST_GREEN,
        margin: 0,
      });
      y += 0.38;
    }

    // Native PPTX Table
    if (item.table && item.table.headers && item.table.rows) {
      const { headers, rows, hasTotalRow, hasChangeRow } = item.table;
      const totalRowIdx = hasChangeRow
        ? rows.length - 2
        : hasTotalRow
        ? rows.length - 1
        : -1;
      const changeRowIdx = hasChangeRow ? rows.length - 1 : -1;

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

      const headerRow = headers.map((h) => ({
        text: String(h),
        options: {
          fill: { color: HEADER_LIGHT_GREEN },
          color: FOREST_GREEN,
          bold: true,
          fontFace: FONT_FAMILY,
          // 12 columns (all modules): smaller header with narrow cell margins, so long names are not cut
          fontSize: headers.length > 11 ? 7 : headers.length > 8 ? 8.5 : 10.5,
          ...(headers.length > 11 ? { margin: [0.03, 0.02, 0.03, 0.02] } : {}),
          align: h === 'IOP Code' ? 'left' : 'center',
          valign: 'middle',
          border: { pt: 1.5, color: WHITE },
        },
      }));

      const bodyRows = rows.map((r, rIdx) =>
        r.map((cell, cIdx) => {
          const isFirstCol = cIdx === 0;
          const isIopRankCol = isIopPage && headers[cIdx] === 'Rank';
          const isIopCodeCol = headers[cIdx] === 'IOP Code';
          const isLastCol = cIdx === headers.length - 1;
          const isTotalRow = rIdx === totalRowIdx;
          const isChangeRow = rIdx === changeRowIdx;

          let text = String(cell ?? '');
          const num = Number(cell);
          if (!isFirstCol && Number.isFinite(num)) {
            if (isChangeRow) {
              text = num > 0 ? `+${num}` : String(num);
            } else if (item.zeroAsDash && num === 0 && !isTotalRow) {
              text = '–';
            } else {
              text = String(num);
            }
          }

          let fill = WHITE;
          let color = TEXT_DARK;
          let bold = isFirstCol || isTotalRow || isLastCol || isChangeRow;

          if (isChangeRow) {
            fill = WHITE;
            if (!isFirstCol && Number.isFinite(num)) {
              color = num < 0 ? GREEN_GOOD : num > 0 ? RED_BAD : TEXT_DARK;
            }
          } else if (isTotalRow) {
            fill = TOTAL_BG;
            color = FOREST_GREEN;
          } else if (isFirstCol) {
            fill = !item.hasHeatmap && rIdx % 2 === 1 ? ALT_ROW_BG : WHITE;
            color = TEXT_DARK;
          } else if (isLastCol) {
            fill = TOTAL_BG;
            color = FOREST_GREEN;
          } else if (item.hasHeatmap) {
            const hm = getGreenHeatmapHex(Number(cell) || 0, maxHeatmapVal);
            fill = hm.fill;
            color = hm.color;
            bold = true;
          } else {
            fill = rIdx % 2 === 1 ? ALT_ROW_BG : WHITE;
            color = FOREST_GREEN;
          }

          return {
            text,
            options: {
              fill: { color: fill },
              color,
              bold,
              fontFace: FONT_FAMILY,
              fontSize: headers.length > 8 ? 10 : 11,
              align: isIopRankCol ? 'center' : isFirstCol || isIopCodeCol ? 'left' : 'center',
              valign: 'middle',
              border: { pt: 1.2, color: WHITE },
            },
          };
        })
      );

      const hasChart = Boolean(item.chart && item.chart.labels && item.chart.series);
      const chartH = 3.65;
      const totalTableRows = rows.length + 1;
      const chartTableRowH = Math.max(0.42, Math.min(0.68, (chartH - 0.2) / totalTableRows));
      const tableW = hasChart ? 4.65 : contentW;
      const firstColW = headers.length > 8 ? 0.9 : hasChart ? 1.15 : 1.75;
      const otherColW = (tableW - firstColW) / (headers.length - 1);
      const colW =
        isIopPage && headers.length === 4
          ? [1.1, 3.1, 2.4, 2.4]
          : [firstColW, ...Array(headers.length - 1).fill(otherColW)];

      slide.addTable([headerRow, ...bodyRows], {
        x: marginX,
        y: hasChart ? y + 0.1 : y,
        w: tableW,
        colW,
        rowH: hasChart ? chartTableRowH : headers.length > 8 ? 0.46 : 0.42,
        autoPage: false,
      });

      if (hasChart) {
        const chartX = marginX + tableW + 0.25;
        const chartW = contentW - tableW - 0.25;

        slide.addShape(pptx.ShapeType.roundRect, {
          x: chartX,
          y,
          w: chartW,
          h: chartH,
          rectRadius: 0.12,
          fill: { color: WHITE },
          line: { color: TEXT_DARK, width: 1.5 },
        });

        const chartData = item.chart.series.map((s) => ({
          name: s.name,
          labels: item.chart.labels,
          values: s.values,
        }));

        slide.addChart(pptx.ChartType.bar, chartData, {
          x: chartX + 0.12,
          y: y + 0.12,
          w: chartW - 0.24,
          h: chartH - 0.24,
          barDir: 'col',
          barGrouping: 'clustered',
          chartColors: [HEADER_LIGHT_GREEN, MEDIUM_GREEN, AMBER_PILL],
          showLegend: true,
          legendPos: 'b',
          legendFontFace: FONT_FAMILY,
          legendFontSize: 9.5,
          catAxisLabelFontFace: FONT_FAMILY,
          catAxisLabelFontSize: 10,
          valAxisLabelFontFace: FONT_FAMILY,
          valAxisLabelFontSize: 9.5,
          showValue: true,
          dataLabelFontFace: FONT_FAMILY,
          dataLabelFontSize: 8.5,
          dataLabelColor: FOREST_GREEN,
        });
      }
    }

    // Slide number at bottom-right
    slide.addText(String(idx + 3), {
      x: slideW - 0.8,
      y: 5.2,
      w: 0.4,
      h: 0.25,
      fontFace: FONT_FAMILY,
      fontSize: 10,
      color: TEXT_MUTED,
      align: 'right',
      margin: 0,
    });
  });

  meetingSlides
    .filter((meetingSlide) => meetingSlide.title.trim() || meetingSlide.content.trim())
    .forEach((meetingSlide, idx) => {
      addMeetingTextSlide(pptx, meetingSlide, reportItems.length + idx + 3);
    });

  // Default Last Slide
  addThankYouSlide(pptx);

  const dateStamp = new Date().toISOString().slice(0, 10);
  await pptx.writeFile({ fileName: `Tactive_Review_Meeting_Support_${dateStamp}.pptx` });
}
