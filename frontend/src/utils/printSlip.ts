/**
 * Prints a single thermal ticket/receipt element in an isolated hidden iframe
 * sized tightly to 80mm width and the element's exact rendered height.
 * Prevents duplicate pages from background app height / `position: fixed`
 * and removes unused bottom whitespace on printed KOT tickets.
 */
export function printThermalSlip(element: HTMLElement | null, title = 'Kitchen Order Ticket'): void {
  if (!element) {
    window.print();
    return;
  }

  const ticketHtml = element.outerHTML;

  // Gather active stylesheets (Vite dev <style> tags and production <link> tags)
  const styleNodes = Array.from(
    document.head.querySelectorAll('link[rel="stylesheet"], style')
  ).map((node) => node.outerHTML);

  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.left = '-9999px';
  iframe.style.top = '0';
  iframe.style.width = '80mm';
  iframe.style.height = '1px';
  iframe.style.border = '0';
  iframe.style.visibility = 'hidden';
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  const win = iframe.contentWindow;
  if (!doc || !win) {
    iframe.remove();
    window.print();
    return;
  }

  doc.open();
  doc.write(`<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>${title.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</title>
    ${styleNodes.join('\n')}
    <style id="thermal-base">
      html, body {
        margin: 0 !important;
        padding: 0 !important;
        width: 80mm !important;
        height: auto !important;
        min-height: 0 !important;
        background: #ffffff !important;
        color: #000000 !important;
        overflow: visible !important;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      .print-slip-root {
        width: 76mm !important;
        margin: 0 auto !important;
        padding: 2mm 0 !important;
        box-sizing: border-box !important;
      }
      .print-slip,
      .print-slip * {
        visibility: visible !important;
        position: static !important;
        background: #ffffff !important;
        color: #000000 !important;
        border-color: #111827 !important;
        box-shadow: none !important;
        max-height: none !important;
        overflow: visible !important;
      }
      .print-slip {
        width: 100% !important;
        max-width: 76mm !important;
        margin: 0 !important;
        padding: 6px 4px !important;
        border: none !important;
        border-radius: 0 !important;
      }
      .no-print {
        display: none !important;
      }
    </style>
  </head>
  <body>
    <div class="print-slip-root">${ticketHtml}</div>
  </body>
</html>`);
  doc.close();

  const cleanup = () => {
    setTimeout(() => {
      iframe.remove();
    }, 500);
  };

  let printed = false;
  const triggerPrint = () => {
    if (printed) return;
    printed = true;

    const root = doc.querySelector('.print-slip-root') as HTMLElement | null;
    const measuredPx = Math.ceil((root || doc.body).getBoundingClientRect().height || doc.body.scrollHeight);
    // 1 CSS px = 25.4 / 96 mm ≈ 0.264583mm; add small bottom buffer so Chrome never clips or spills to page 2
    const pageHeightMm = Math.max(45, Math.ceil(measuredPx * 0.264583) + 8);

    const pageStyle = doc.createElement('style');
    pageStyle.textContent = `
      @page {
        size: 80mm ${pageHeightMm}mm;
        margin: 0mm;
      }
    `;
    doc.head.appendChild(pageStyle);

    win.addEventListener('afterprint', cleanup, { once: true });
    win.focus();
    win.print();
    // Fallback cleanup in case the browser doesn't fire afterprint
    setTimeout(() => {
      if (document.body.contains(iframe)) {
        iframe.remove();
      }
    }, 60_000);
  };

  const links = Array.from(doc.head.querySelectorAll('link[rel="stylesheet"]')) as HTMLLinkElement[];
  if (links.length === 0) {
    setTimeout(triggerPrint, 60);
    return;
  }

  let remaining = links.length;
  const done = () => {
    remaining -= 1;
    if (remaining <= 0) {
      setTimeout(triggerPrint, 50);
    }
  };
  links.forEach((link) => {
    if (link.sheet) {
      done();
    } else {
      link.addEventListener('load', done, { once: true });
      link.addEventListener('error', done, { once: true });
    }
  });
  setTimeout(triggerPrint, 1200);
}
