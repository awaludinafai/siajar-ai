import { marked } from 'marked';
import { cleanMarkdownForDisplay } from './formatMarkdown';

export function slugifyFilename(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .slice(0, 60) || 'perangkat-ajar'
  );
}

function postProcessWordTables(html: string): string {
  if (typeof DOMParser === 'undefined') return html;
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
  const root = doc.body.firstElementChild;
  if (!root) return html;

  const tables = Array.from(root.querySelectorAll('table'));
  for (const table of tables) {
    const rows = Array.from(table.querySelectorAll('tr'));
    if (rows.length === 0) continue;
    const firstCells = Array.from(rows[0].querySelectorAll('th, td'));
    if (firstCells.length !== 2) continue;

    const fullText = (table.textContent || '').toLowerCase();
    const firstCellText = (firstCells[0].textContent || '').trim().toLowerCase();
    const headerCol1Text = (firstCells[1].textContent || '').trim().toLowerCase();

    const looksLikeIdentityTable = rows.some((row) => {
      const col0 = (row.querySelector('th, td')?.textContent || '').trim();
      return /^(komponen identitas|satuan pendidikan|nama sekolah|mata pelajaran|alokasi waktu|tahun ajaran|tahun pelajaran|dimensi profil|sarana & prasarana|jenjang)/i.test(
        col0
      );
    });

    const isSignature =
      rows.length >= 2 &&
      rows.length <= 6 &&
      !looksLikeIdentityTable &&
      (firstCellText.includes('mengetahui') || firstCellText.includes('kepala sekolah')) &&
      (headerCol1Text.includes('guru') ||
        headerCol1Text.includes('penyusun') ||
        fullText.includes('guru mata pelajaran') ||
        fullText.includes('guru kelas'));

    if (isSignature) {
      const rightHeaderText = (firstCells[1].textContent || '').replace(/\s+/g, ' ').trim();
      let placeDate = '[Kota/Kabupaten], [Tanggal]';
      const matchPlace = rightHeaderText.match(/^(.*?)(?:—|-|Guru)/i);
      if (matchPlace && matchPlace[1]) {
        const cand = matchPlace[1].replace(/[,—-]+$/g, '').trim();
        if (cand && !cand.toLowerCase().includes('guru')) {
          placeDate = cand;
        }
      }

      let leftName = '[Nama Kepala Sekolah]';
      let leftNip = 'NIP. -';
      let rightName = '[Nama Guru Penyusun]';
      let rightNip = 'NIP. -';

      for (const row of rows.slice(1)) {
        const cells = Array.from(row.querySelectorAll('th, td'));
        const l = (cells[0]?.textContent || '').replace(/\u00A0/g, ' ').trim();
        const r = (cells[1]?.textContent || '').replace(/\u00A0/g, ' ').trim();
        if (l && !/^nip/i.test(l) && !/kepala sekolah|mengetahui/i.test(l)) leftName = l;
        if (r && !/^nip/i.test(r) && !/^guru\b|guru mata pelajaran|guru kelas/i.test(r)) {
          rightName = r;
        }
        if (l && /^nip/i.test(l)) leftNip = l;
        if (r && /^nip/i.test(r)) rightNip = r;
      }

      const sigTable = doc.createElement('table');
      sigTable.setAttribute('class', 'signature-table');
      sigTable.setAttribute(
        'style',
        'width:100%; border-collapse:collapse; border:none; margin-top:26pt;'
      );
      sigTable.innerHTML = `
        <tr>
          <td style="width:50%; border:none; background:transparent; text-align:center; vertical-align:top; padding:4pt;">
            Mengetahui,<br />Kepala Sekolah<br /><br /><br /><br />
            <strong style="text-decoration:underline;">${escapeHtml(leftName)}</strong><br />
            <span>${escapeHtml(leftNip)}</span>
          </td>
          <td style="width:50%; border:none; background:transparent; text-align:center; vertical-align:top; padding:4pt;">
            ${escapeHtml(placeDate)}<br />Guru Mata Pelajaran<br /><br /><br /><br />
            <strong style="text-decoration:underline;">${escapeHtml(rightName)}</strong><br />
            <span>${escapeHtml(rightNip)}</span>
          </td>
        </tr>
      `;
      table.replaceWith(sigTable);
    } else if (
      firstCellText.includes('nama sekolah') ||
      firstCellText.includes('satuan pendidikan') ||
      firstCellText === 'mata pelajaran'
    ) {
      table.setAttribute(
        'style',
        'width:100%; border-collapse:collapse; border:none; margin:8pt 0 12pt 0;'
      );
      for (const row of rows) {
        const cells = Array.from(row.querySelectorAll('th, td'));
        if (cells[0]) {
          cells[0].setAttribute(
            'style',
            'width:170pt; border:none; background:transparent; font-weight:bold; text-align:left; padding:2.5pt 6pt 2.5pt 0; color:#0f172a;'
          );
        }
        if (cells[1]) {
          const val = (cells[1].textContent || '').trim();
          if (!val.startsWith(':')) {
            cells[1].textContent = `: ${val}`;
          }
          cells[1].setAttribute(
            'style',
            'border:none; background:transparent; font-weight:normal; text-align:left; padding:2.5pt 0; color:#0f172a;'
          );
        }
      }
    }
  }

  return root.innerHTML;
}

export function downloadAsWordDoc(markdown: string, title: string): void {
  const cleaned = cleanMarkdownForDisplay(markdown, { preserveBreakToken: true }).replace(
    /\s*\[\[SIAJAR_BR\]\]\s*/g,
    '<br />'
  );
  const rawHtml = marked.parse(cleaned, { gfm: true, breaks: true }) as string;
  const renderedHtml = postProcessWordTables(rawHtml);

  const htmlDocument = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40"
      lang="id">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<style>
  @page {
    size: A4;
    margin: 2.2cm 2.2cm 2.2cm 2.2cm;
  }
  body {
    font-family: "Calibri", "Segoe UI", Arial, sans-serif;
    font-size: 11pt;
    line-height: 1.55;
    color: #1e293b;
  }
  h1 {
    font-size: 16pt;
    color: #1e1b4b;
    border-bottom: 1.5pt solid #4338ca;
    padding-bottom: 6pt;
    margin-top: 0;
    margin-bottom: 12pt;
  }
  h2 {
    font-size: 13pt;
    color: #1e3a8a;
    margin-top: 16pt;
    margin-bottom: 6pt;
  }
  h3 {
    font-size: 11.5pt;
    color: #0f172a;
    margin-top: 12pt;
    margin-bottom: 4pt;
  }
  p {
    margin: 0 0 8pt 0;
  }
  ul, ol {
    margin: 4pt 0 10pt 0;
    padding-left: 18pt;
  }
  li {
    margin-bottom: 3pt;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    margin: 10pt 0 14pt 0;
    font-size: 10pt;
  }
  th, td {
    border: 1pt solid #cbd5e1;
    padding: 6pt 8pt;
    text-align: left;
    vertical-align: top;
  }
  th {
    background-color: #eef2ff;
    color: #1e1b4b;
    font-weight: bold;
  }
  table.signature-table td {
    border: none !important;
    background-color: transparent !important;
  }
  blockquote {
    border: 1pt solid #cbd5e1;
    background-color: #f8fafc;
    padding: 8pt 12pt;
    margin: 8pt 0;
  }
  code {
    font-family: "Consolas", monospace;
    font-size: 9.5pt;
    background-color: #f1f5f9;
    padding: 1pt 3pt;
  }
</style>
</head>
<body>
${renderedHtml}
</body>
</html>`;

  const blob = new Blob(['\ufeff', htmlDocument], {
    type: 'application/msword;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${slugifyFilename(title)}.doc`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
