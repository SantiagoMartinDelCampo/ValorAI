/**
 * lib/multipart.ts
 * Parser de multipart/form-data sin dependencias externas.
 * Para usar con `export const config = { api: { bodyParser: false } }`.
 */
import type { NextApiRequest } from 'next';

export interface ParsedFile {
  fieldName: string;
  filename: string;
  contentType: string;
  data: Buffer;
}

export interface ParsedMultipart {
  files: ParsedFile[];
  fields: Record<string, string>;
}

export async function parseMultipart(req: NextApiRequest): Promise<ParsedMultipart> {
  return new Promise((resolve, reject) => {
    const ct = req.headers['content-type'] ?? '';
    const m = ct.match(/boundary=([^\s;]+)/);
    const boundary = m ? m[1] : null;
    if (!boundary) {
      reject(new Error('No multipart boundary found'));
      return;
    }

    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('error', reject);
    req.on('end', () => {
      const body = Buffer.concat(chunks);
      const files: ParsedFile[] = [];
      const fields: Record<string, string> = {};
      const sep = Buffer.from(`--${boundary}`);

      for (const part of splitBuffer(body, sep)) {
        if (!part.length) continue;
        const headerEnd = part.indexOf(Buffer.from('\r\n\r\n'));
        if (headerEnd === -1) continue;
        const headerStr = part.slice(0, headerEnd).toString('utf8');
        const content = part.slice(headerEnd + 4, part.length - 2); // quita CRLF final

        const nameMatch = headerStr.match(/name="([^"]+)"/);
        if (!nameMatch) continue;
        const fieldName = nameMatch[1];
        const filenameMatch = headerStr.match(/filename="([^"]*)"/);
        const contentTypeMatch = headerStr.match(/Content-Type:\s*([^\r\n]+)/i);

        if (filenameMatch) {
          files.push({
            fieldName,
            filename: filenameMatch[1] || 'upload',
            contentType: contentTypeMatch ? contentTypeMatch[1].trim() : 'application/octet-stream',
            data: content,
          });
        } else {
          fields[fieldName] = content.toString('utf8');
        }
      }

      resolve({ files, fields });
    });
  });
}

function splitBuffer(buf: Buffer, sep: Buffer): Buffer[] {
  const parts: Buffer[] = [];
  let start = 0;
  while (true) {
    const idx = buf.indexOf(sep, start);
    if (idx === -1) break;
    if (idx > start) parts.push(buf.slice(start, idx));
    start = idx + sep.length;
    if (buf[start] === 13 && buf[start + 1] === 10) start += 2; // saltar CRLF
    if (buf[start] === 45 && buf[start + 1] === 45) break; // boundary final --
  }
  return parts;
}
