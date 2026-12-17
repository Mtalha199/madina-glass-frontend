// Print and PDF export for quotation / invoice sheets.
// Both work from the rendered sheet, so what you see is what you get.

const A4_WIDTH_PX = 794; // 210 mm at 96 dpi
const A4_HEIGHT_PX = 1123; // 297 mm at 96 dpi
const PAGE_TOP_PX = 36; // top margin on pages after the first
const PAGE_BOTTOM_PX = 40; // room for the page number
// A sheet up to this much taller than one page is shrunk to fit on it, so a
// quotation that just runs over is not split for its last few lines. Text
// stays at least ~87% of its size; anything longer flows onto more pages.
const FIT_ONE_PAGE = 1.15;
// Print uses the page margin from globals.css (@page 10 mm): 190 × 277 mm.
const PRINT_WIDTH_PX = 718;
const PRINT_HEIGHT_PX = 1040;

async function waitForImages(root: HTMLElement) {
  await Promise.all(Array.from(root.querySelectorAll("img")).map((img) =>
    img.complete ? Promise.resolve() : img.decode().catch(() => undefined)));
}

/**
 * Save the sheet as an A4 PDF. It fits on one page when it can; longer
 * documents continue on new pages, breaking between table rows or blocks,
 * never through the middle of one.
 */
export async function downloadSheetPdf(sheet: HTMLElement, filename: string) {
  const pdf = await buildSheetPdf(sheet);
  pdf.save(filename.endsWith(".pdf") ? filename : `${filename}.pdf`);
}

export async function buildSheetPdf(sheet: HTMLElement) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import("html2canvas"), import("jspdf")]);

  const clone = sheet.cloneNode(true) as HTMLElement;
  clone.removeAttribute("id");
  Object.assign(clone.style, { position: "fixed", left: "-10000px", top: "0", width: `${A4_WIDTH_PX}px`, maxWidth: `${A4_WIDTH_PX}px`, margin: "0", boxShadow: "none", borderRadius: "0" });
  clone.classList.add("doc-exporting");
  // html2canvas paints box-shadows (the sheet's ring) as a grey wash.
  clone.style.setProperty("box-shadow", "none", "important");
  document.body.appendChild(clone);
  // html2canvas measures font baselines with an <img> inside a <span>.
  // Tailwind's base style makes every img display:block, which breaks that
  // measurement and draws all text a few pixels too low. Restore inline
  // images while capturing only.
  const metricsFix = document.createElement("style");
  metricsFix.textContent = "img { display: inline-block; }";
  document.head.appendChild(metricsFix);
  try {
    await waitForImages(clone);
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

    const top = clone.getBoundingClientRect().top;
    const height = clone.scrollHeight;
    // Safe places to cut a page: the bottom of each row or block.
    const breaks = Array.from(clone.querySelectorAll("tr, [data-pdf-block]"))
      .map((el) => Math.round(el.getBoundingClientRect().bottom - top))
      .filter((y) => y > 0 && y < height)
      .sort((a, b) => a - b);

    // 3× and lossless PNG keep small text sharp and dark on paper.
    const scale = 3;
    const canvas = await html2canvas(clone, { scale, backgroundColor: "#ffffff", useCORS: true, width: A4_WIDTH_PX, height, windowWidth: A4_WIDTH_PX, windowHeight: height });

    const pdf = new jsPDF({ orientation: "p", unit: "mm", format: "a4", compress: true });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const mmPerPx = pageWidth / A4_WIDTH_PX;

    if (height <= A4_HEIGHT_PX * FIT_ONE_PAGE) {
      const fit = Math.min(1, A4_HEIGHT_PX / height);
      const w = pageWidth * fit;
      pdf.addImage(canvas, "PNG", (pageWidth - w) / 2, 0, w, height * mmPerPx * fit, undefined, "FAST");
      return pdf;
    }

    // Work out each page's slice in CSS pixels.
    const slices: Array<[number, number]> = [];
    let start = 0;
    while (start < height - 1) {
      const room = A4_HEIGHT_PX - PAGE_BOTTOM_PX - (slices.length ? PAGE_TOP_PX : 0);
      let end = Math.min(height, start + room);
      if (end < height) {
        const fit = breaks.filter((y) => y > start + room * 0.4 && y <= end);
        if (fit.length) end = fit[fit.length - 1];
      }
      slices.push([start, end]);
      start = end;
    }

    slices.forEach(([from, to], index) => {
      const part = document.createElement("canvas");
      part.width = canvas.width;
      part.height = Math.ceil((to - from) * scale);
      const ctx = part.getContext("2d");
      if (!ctx) return;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, part.width, part.height);
      ctx.drawImage(canvas, 0, -from * scale);
      if (index > 0) pdf.addPage();
      const y = index > 0 ? PAGE_TOP_PX * mmPerPx : 0;
      pdf.addImage(part, "PNG", 0, y, pageWidth, (to - from) * mmPerPx, undefined, "FAST");
      if (slices.length > 1) {
        pdf.setFontSize(8);
        pdf.setTextColor(90);
        pdf.text(`Page ${index + 1} of ${slices.length}`, pageWidth / 2, pageHeight - 6, { align: "center" });
      }
    });
    return pdf;
  } finally {
    metricsFix.remove();
    clone.remove();
  }
}

/** Print only the sheet, using the browser's print dialog. */
export function printSheet(sheet: HTMLElement) {
  const rootId = "doc-print-root";
  document.getElementById(rootId)?.remove();
  const root = document.createElement("div");
  root.id = rootId;
  root.innerHTML = sheet.outerHTML;
  document.body.appendChild(root);
  // Same rule as the PDF: shrink a sheet that only just runs over one page.
  const probe = sheet.cloneNode(true) as HTMLElement;
  probe.removeAttribute("id");
  Object.assign(probe.style, { position: "fixed", left: "-10000px", top: "0", width: `${PRINT_WIDTH_PX}px`, maxWidth: "none", padding: "0", margin: "0" });
  document.body.appendChild(probe);
  const printHeight = probe.scrollHeight;
  probe.remove();
  if (printHeight > PRINT_HEIGHT_PX && printHeight <= PRINT_HEIGHT_PX * FIT_ONE_PAGE) root.style.zoom = String(PRINT_HEIGHT_PX / printHeight);
  document.body.classList.add("printing-doc");
  const cleanup = () => {
    document.body.classList.remove("printing-doc");
    document.getElementById(rootId)?.remove();
  };
  window.addEventListener("afterprint", cleanup, { once: true });
  void waitForImages(root).then(() => {
    window.print();
    setTimeout(cleanup, 1500);
  });
}
