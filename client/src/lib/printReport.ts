export interface PrintReportOptions {
  title: string;
  subtitle?: string;
  columns: { header: string; align?: "left" | "right" }[];
  rows: string[][];
  summary?: { label: string; value: string }[];
}

export function formatAssociateReportIdentity(
  name: string | null | undefined,
  associateId: string | null | undefined
): string {
  return `Associate: ${name?.trim() || "Unknown"} · Associate ID: ${associateId?.trim() || "Unknown"}`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function openPrintWindow(title: string): Window | null {
  const printWindow = window.open("", "_blank");
  if (!printWindow) return null;

  printWindow.opener = null;
  printWindow.document.open();
  printWindow.document.write(
    `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title></head><body><p>Preparing report for printing…</p></body></html>`
  );
  printWindow.document.close();
  return printWindow;
}

export function closePrintWindow(printWindow: Window): void {
  if (!printWindow.closed) printWindow.close();
}

export function printReport(
  options: PrintReportOptions,
  existingWindow?: Window
): void {
  const printWindow = existingWindow ?? openPrintWindow(options.title);
  if (!printWindow) {
    throw new Error("Allow pop-ups for this site to print reports.");
  }

  const columns = options.columns
    .map(
      (column) =>
        `<th style="text-align:${column.align ?? "left"}">${escapeHtml(column.header)}</th>`
    )
    .join("");
  const rows = options.rows
    .map(
      (row) =>
        `<tr>${row
          .map(
            (cell, index) =>
              `<td style="text-align:${options.columns[index]?.align ?? "left"}">${escapeHtml(cell)}</td>`
          )
          .join("")}</tr>`
    )
    .join("");
  const summary = options.summary?.length
    ? `<dl class="summary">${options.summary
        .map(
          (item) =>
            `<div><dt>${escapeHtml(item.label)}</dt><dd>${escapeHtml(item.value)}</dd></div>`
        )
        .join("")}</dl>`
    : "";
  const printedAt = new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date());

  printWindow.document.open();
  printWindow.document.write(`<!doctype html>
    <html>
      <head>
        <meta charset="utf-8">
        <title>${escapeHtml(options.title)}</title>
        <style>
          @page { size: landscape; margin: 14mm; }
          * { box-sizing: border-box; }
          body { color: #172033; font: 12px Arial, sans-serif; margin: 0; }
          h1 { font-size: 20px; margin: 0 0 4px; }
          .brand { color: #24334d; font-size: 11px; font-weight: 700; margin-bottom: 16px; }
          .subtitle { color: #566174; margin: 0 0 16px; }
          .summary { display: flex; flex-wrap: wrap; gap: 12px 24px; margin: 0 0 18px; }
          .summary div { min-width: 130px; }
          dt { color: #566174; font-size: 10px; font-weight: 700; text-transform: uppercase; }
          dd { font-size: 12px; font-weight: 700; margin: 4px 0 0; }
          table { border-collapse: collapse; width: 100%; }
          thead { display: table-header-group; }
          tr { break-inside: avoid; }
          th, td { border: 1px solid #cbd2dc; padding: 7px 8px; text-align: left; vertical-align: top; }
          th { background: #eef1f5; font-size: 10px; text-transform: uppercase; }
          td { overflow-wrap: anywhere; }
          .printed-at { color: #667085; font-size: 10px; margin-top: 16px; }
          @media print { body { print-color-adjust: exact; -webkit-print-color-adjust: exact; } }
        </style>
      </head>
      <body>
        <p class="brand">Sky Vision Infra &amp; Developers</p>
        <h1>${escapeHtml(options.title)}</h1>
        ${options.subtitle ? `<p class="subtitle">${escapeHtml(options.subtitle)}</p>` : ""}
        ${summary}
        <table>
          <thead><tr>${columns}</tr></thead>
          <tbody>${rows || `<tr><td colspan="${options.columns.length}">No records</td></tr>`}</tbody>
        </table>
        <p class="printed-at">Printed ${escapeHtml(printedAt)}</p>
      </body>
    </html>`);
  printWindow.document.close();
  printWindow.focus();
  printWindow.onafterprint = () => closePrintWindow(printWindow);
  window.setTimeout(() => {
    if (!printWindow.closed) printWindow.print();
  }, 250);
}

export async function fetchAllPages<T>(
  loadPage: (
    page: number,
    pageSize: number
  ) => Promise<{ rows: T[]; totalPages: number }>,
  pageSize = 100
): Promise<T[]> {
  const firstPage = await loadPage(1, pageSize);
  const rows = [...firstPage.rows];
  const parallelPageCount = 4;
  for (let firstPageInBatch = 2; firstPageInBatch <= firstPage.totalPages; firstPageInBatch += parallelPageCount) {
    const lastPageInBatch = Math.min(firstPage.totalPages, firstPageInBatch + parallelPageCount - 1);
    const pageResults = await Promise.all(
      Array.from({ length: lastPageInBatch - firstPageInBatch + 1 }, (_, index) =>
        loadPage(firstPageInBatch + index, pageSize)
      )
    );
    for (const result of pageResults) rows.push(...result.rows);
  }
  return rows;
}
