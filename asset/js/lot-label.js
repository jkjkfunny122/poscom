'use strict';

((root, factory) => {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.LotLabel = api;
  }
})(typeof window !== 'undefined' ? window : globalThis, () => {
  const CODE128_PATTERNS = [
    '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213',
    '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132',
    '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211',
    '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
    '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331',
    '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
    '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214',
    '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
    '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141',
    '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141',
    '114131', '311141', '411131', '211412', '211214', '211232', '2331112',
  ];

  const A4_WIDTH_MM = 210;
  const A4_HEIGHT_MM = 297;
  const DEFAULT_MARGIN_MM = 10;
  const DEFAULT_GAP_MM = 2;

  function encodeCode128B(text) {
    const input = String(text ?? '').trim();
    if (!input) {
      throw new Error('กรุณาระบุข้อมูลสำหรับสร้างบาร์โค้ด');
    }
    const codes = [104]; // Start Code B
    let checksum = 104;
    for (let i = 0; i < input.length; i += 1) {
      const charCode = input.charCodeAt(i);
      if (charCode < 32 || charCode > 126) {
        throw new Error('รหัสบาร์โค้ดรองรับเฉพาะอักขระ ASCII มาตรฐาน');
      }
      const value = charCode - 32;
      codes.push(value);
      checksum += value * (i + 1);
    }
    codes.push(checksum % 103);
    codes.push(106); // Stop

    return codes.map((code) => CODE128_PATTERNS[code]).join('');
  }

  function renderBarcodeSvg(text, options = {}) {
    const pattern = encodeCode128B(text);
    const quietZone = options.quietZone ?? 10;
    const height = options.height ?? 44;
    let totalModules = quietZone * 2;
    for (let i = 0; i < pattern.length; i += 1) {
      totalModules += Number(pattern[i]);
    }

    let x = quietZone;
    const bars = [];
    for (let i = 0; i < pattern.length; i += 1) {
      const width = Number(pattern[i]);
      if (i % 2 === 0) {
        bars.push(`<rect x="${x}" y="0" width="${width}" height="${height}" />`);
      }
      x += width;
    }

    return `<svg viewBox="0 0 ${totalModules} ${height}" preserveAspectRatio="none" aria-hidden="true" style="width:100%;height:100%;display:block;shape-rendering:crispEdges;fill:#000000;">${bars.join('')}</svg>`;
  }

  function calculateA4LabelLayout({
    widthMm,
    heightMm,
    count,
    marginMm = DEFAULT_MARGIN_MM,
    gapMm = DEFAULT_GAP_MM,
  }) {
    const w = Number(widthMm);
    const h = Number(heightMm);
    const n = Math.max(0, Math.floor(Number(count) || 0));
    const usableWidthMm = A4_WIDTH_MM - marginMm * 2;
    const usableHeightMm = A4_HEIGHT_MM - marginMm * 2;

    if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) {
      return {
        valid: false,
        usableWidthMm,
        usableHeightMm,
        cols: 0,
        rows: 0,
        perPage: 0,
        pagesNeeded: 0,
        fitsOneA4: false,
        remainingSlots: 0,
        overflowCount: n,
      };
    }

    const cols = w <= usableWidthMm ? Math.floor((usableWidthMm + gapMm) / (w + gapMm)) : 0;
    const rows = h <= usableHeightMm ? Math.floor((usableHeightMm + gapMm) / (h + gapMm)) : 0;
    const perPage = cols * rows;
    const pagesNeeded = perPage > 0 && n > 0 ? Math.ceil(n / perPage) : 0;
    const fitsOneA4 = perPage > 0 && n > 0 && n <= perPage;

    return {
      valid: perPage > 0,
      usableWidthMm,
      usableHeightMm,
      cols,
      rows,
      perPage,
      pagesNeeded,
      fitsOneA4,
      remainingSlots: perPage > 0 ? Math.max(0, perPage - n) : 0,
      overflowCount: perPage > 0 ? Math.max(0, n - perPage) : n,
    };
  }

  return {
    A4_WIDTH_MM,
    A4_HEIGHT_MM,
    DEFAULT_MARGIN_MM,
    DEFAULT_GAP_MM,
    CODE128_PATTERNS,
    encodeCode128B,
    renderBarcodeSvg,
    calculateA4LabelLayout,
  };
});
