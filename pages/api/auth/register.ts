import type { NextApiRequest, NextApiResponse } from 'next';
import { getReqT } from '@/lib/api-locale';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { createClient } from '@supabase/supabase-js';

const RegisterSchema = z.object({
  name: z.string().min(2, 'Nombre muy corto').max(100),
  email: z.string().email('Email inválido'),
  password: z.string().min(8, 'Mínimo 8 caracteres'),
});

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const tt = getReqT(req);
  if (req.method !== 'POST') {
    return res.status(405).json({ error: tt('Método no permitido') });
  }

  // Validar input
  const result = RegisterSchema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({
      error: result.error.issues[0]?.message ?? 'Datos inválidos',
    });
  }

  const { name, email, password } = result.data;
  const normalizedEmail = email.trim().toLowerCase();

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseServiceKey) {
    return res.status(500).json({ error: tt('Configuración de servidor incompleta') });
  }

  const db = createClient(supabaseUrl, supabaseServiceKey, {
    auth: { persistSession: false },
  });

  // Verificar que el email no esté registrado
  const { data: existing } = await db
    .from('users')
    .select('id')
    .eq('email', normalizedEmail)
    .single();

  if (existing) {
    return res.status(409).json({ error: tt('Este email ya está registrado') });
  }

  // Hash de contraseña (12 rounds es el balance seguridad/velocidad)
  const password_hash = await bcrypt.hash(password, 12);

  // Crear usuario
  const { data: user, error } = await db
    .from('users')
    .insert({
      name: name.trim(),
      email: normalizedEmail,
      password_hash,
      role: 'agent',
      plan: 'trial',
      // Signup directo por credenciales: sin flujo de verificación por email,
      // marcamos verificado al registrarse para no bloquear el trial.
      email_verified: new Date().toISOString(),
    })
    .select('id, email, name, role, plan')
    .single();

  if (error) {
    console.error('[register] db error:', error.message, error);
    return res.status(500).json({ error: tt('No se pudo crear la cuenta. Intenta de nuevo.') });
  }

  return res.status(201).json({
    ok: true,
    user: { id: user.id, email: user.email, name: user.name },
  });
}
