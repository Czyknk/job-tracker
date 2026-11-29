/**
 * A small, valid one-page PDF with a title and some lines of text, as a data URL. The demo documents get real
 * files this way, so "Download" opens something sensible, without shipping binary files.
 */
export function samplePdf(title: string, lines: string[]): { dataUrl: string, size: number } {
  const escape = (text: string) => text.replace(/[\\()]/g, (char) => `\\${char}`)
  const textLines = [
    `BT /F1 20 Tf 72 770 Td (${escape(title)}) Tj ET`,
    ...lines.map((line, index) => `BT /F1 11 Tf 72 ${735 - index * 18} Td (${escape(line)}) Tj ET`),
  ].join('\n')

  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R '
      + '/Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${textLines.length} >>\nstream\n${textLines}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ]

  // The cross-reference table needs the byte offset of every object; the text is ASCII, so characters are bytes
  let pdf = '%PDF-1.4\n'
  const offsets = objects.map((body, index) => {
    const offset = pdf.length
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`
    return offset
  })
  const xrefOffset = pdf.length
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  pdf += offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`

  return { dataUrl: `data:application/pdf;base64,${btoa(pdf)}`, size: pdf.length }
}
