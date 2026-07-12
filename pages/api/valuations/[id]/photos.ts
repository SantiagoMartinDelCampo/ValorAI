/**
 * /api/valuations/[id]/photos
 *
 * POST — Sube una o más fotos a Supabase Storage y registra las URLs en la valuación
 * DELETE — Elimina una foto de Storage y la quita de la lista
 *
 * Usa multipart/form-data para recibir los archivos.
 * Almacena URLs públicas en valuations.photos (JSONB array).
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getReqT } from '@/lib/api-locale';
import { getApiSession } from '@/lib/api-auth';
import { getServiceClient } from '@/lib/supabase';

// Next.js necesita este config para manejar multipart (deshabilitamos el bodyParser)
export const config = {
  api: {
    bodyParser: false,
  },
};

// ─── Parsear multipart/form-data sin dependencias externas ──────────────────
async function parseMultipart(req: NextApiRequest): Promise<{ files: ParsedFile[]; fields: Record<string, string> }> {
  return new Promise((resolve, reject) => {
    const boundary = (() => {
      const ct = req.headers['content-type'] ?? '';
      const m = ct.match(/boundary=([^\s;]+)/);
      return m ? m[1] : null;
    })();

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

      // Split por boundary
      const sep = Buffer.from(`--${boundary}`);
      const parts = splitBuffer(body, sep);

      for (const part of parts) {
        if (!part.length) continue;
        // Separar headers del body (doble CRLF)
        const headerEnd = part.indexOf(Buffer.from('\r\n\r\n'));
        if (headerEnd === -1) continue;
        const headerStr = part.slice(0, headerEnd).toString('utf8');
        const partBody = part.slice(headerEnd + 4);

        // Eliminar trailing CRLF
        const content = partBody.slice(0, partBody.length - 2);

        const nameMatch = headerStr.match(/name="([^"]+)"/);
        const filenameMatch = headerStr.match(/filename="([^"]*)"/);
        const contentTypeMatch = headerStr.match(/Content-Type:\s*([^\r\n]+)/i);

        if (!nameMatch) continue;
        const fieldName = nameMatch[1];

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

interface ParsedFile {
  fieldName: string;
  filename: string;
  contentType: string;
  data: Buffer;
}

function splitBuffer(buf: Buffer, sep: Buffer): Buffer[] {
  const parts: Buffer[] = [];
  let start = 0;
  while (true) {
    const idx = buf.indexOf(sep, start);
    if (idx === -1) break;
    if (idx > start) parts.push(buf.slice(start, idx));
    start = idx + sep.length;
    // Saltar CRLF después del boundary
    if (buf[start] === 13 && buf[start + 1] === 10) start += 2;
    // Detectar boundary final (--)
    if (buf[start] === 45 && buf[start + 1] === 45) break;
  }
  return parts;
}

// ─── Handler principal ────────────────────────────────────────────────────────
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const tt = getReqT(req);
  const session = await getApiSession(req, res);
  if (!session?.user?.id) {
    return res.status(401).json({ error: tt('No autenticado') });
  }

  const { id } = req.query as { id: string };
  if (!id || typeof id !== 'string') {
    return res.status(400).json({ error: tt('ID inválido') });
  }

  const db = getServiceClient();

  // Verificar ownership de la valuación
  const { data: valuation, error: fetchError } = await db
    .from('valuations')
    .select('id, photos')
    .eq('id', id)
    .eq('user_id', session.user.id)
    .single();

  if (fetchError || !valuation) {
    return res.status(404).json({ error: tt('Valuación no encontrada') });
  }

  const currentPhotos: string[] = Array.isArray(valuation.photos) ? valuation.photos : [];

  // ── POST: subir fotos ──────────────────────────────────────────────────────
  if (req.method === 'POST') {
    let parsed: { files: ParsedFile[]; fields: Record<string, string> };
    try {
      parsed = await parseMultipart(req);
    } catch (e) {
      return res.status(400).json({ error: tt('Error al procesar archivos: ') + (e instanceof Error ? e.message : 'Error desconocido') });
    }

    if (!parsed.files.length) {
      return res.status(400).json({ error: tt('No se recibieron archivos') });
    }

    // Límite: máximo 10 fotos totales por valuación
    if (currentPhotos.length + parsed.files.length > 10) {
      return res.status(400).json({ error: `Límite de 10 fotos por valuación. Ya tienes ${currentPhotos.length}.` });
    }

    const uploadedUrls: string[] = [];
    const errors: string[] = [];

    for (const file of parsed.files) {
      // Validar tipo de archivo
      if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.contentType)) {
        errors.push(`${file.filename}: tipo no permitido (solo JPG, PNG, WebP)`);
        continue;
      }

      // Validar tamaño (máx 8MB)
      if (file.data.length > 8 * 1024 * 1024) {
        errors.push(`${file.filename}: excede 8MB`);
        continue;
      }

      // Generar nombre único
      const ext = file.filename.split('.').pop() ?? 'jpg';
      const storagePath = `valuations/${id}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;

      const { error: uploadError } = await db.storage
        .from('property-photos')
        .upload(storagePath, file.data, {
          contentType: file.contentType,
          upsert: false,
        });

      if (uploadError) {
        console.error('[photos] Storage upload error:', uploadError.message);
        errors.push(`${file.filename}: error al subir`);
        continue;
      }

      // Obtener URL pública
      const { data: urlData } = db.storage
        .from('property-photos')
        .getPublicUrl(storagePath);

      uploadedUrls.push(urlData.publicUrl);
    }

    if (!uploadedUrls.length) {
      return res.status(500).json({ error: tt('Ningún archivo pudo subirse'), details: errors });
    }

    // Actualizar lista de fotos en DB
    const newPhotos = [...currentPhotos, ...uploadedUrls];
    const { data: updated, error: updateError } = await db
      .from('valuations')
      .update({ photos: newPhotos })
      .eq('id', id)
      .select('id, photos')
      .single();

    if (updateError) {
      return res.status(500).json({ error: tt('Error al guardar referencias de fotos') });
    }

    return res.status(200).json({
      ok: true,
      photos: updated.photos,
      uploaded: uploadedUrls.length,
      errors: errors.length ? errors : undefined,
    });
  }

  // ── DELETE: eliminar una foto ──────────────────────────────────────────────
  if (req.method === 'DELETE') {
    // Para DELETE parseamos el body como JSON (bodyParser desactivado, leemos manualmente)
    const bodyRaw = await new Promise<string>((resolve, reject) => {
      let data = '';
      req.on('data', (chunk: Buffer) => { data += chunk.toString(); });
      req.on('end', () => resolve(data));
      req.on('error', reject);
    });

    let photoUrl: string;
    try {
      ({ photoUrl } = JSON.parse(bodyRaw));
    } catch {
      return res.status(400).json({ error: tt('Body JSON inválido') });
    }

    if (!photoUrl || typeof photoUrl !== 'string') {
      return res.status(400).json({ error: tt('photoUrl es requerido') });
    }

    // Extraer path de Storage desde la URL pública
    // URL tiene forma: https://<project>.supabase.co/storage/v1/object/public/property-photos/<path>
    const storagePathMatch = photoUrl.match(/property-photos\/(.+)$/);
    if (storagePathMatch) {
      const storagePath = storagePathMatch[1];
      await db.storage.from('property-photos').remove([storagePath]);
      // Ignoramos error de Storage si ya no existe
    }

    // Quitar de la lista
    const newPhotos = currentPhotos.filter(url => url !== photoUrl);
    const { data: updated, error: updateError } = await db
      .from('valuations')
      .update({ photos: newPhotos })
      .eq('id', id)
      .select('id, photos')
      .single();

    if (updateError) {
      return res.status(500).json({ error: tt('Error al actualizar referencias de fotos') });
    }

    return res.status(200).json({ ok: true, photos: updated.photos });
  }

  return res.status(405).json({ error: tt('Método no permitido') });
}
