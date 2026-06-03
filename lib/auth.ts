import { NextAuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import { SupabaseAdapter } from '@auth/supabase-adapter';
import { createClient } from '@supabase/supabase-js';
import bcrypt from 'bcryptjs';

// ─── Supabase admin client para NextAuth adapter ─────────────────────────────
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false } }
);

export const authOptions: NextAuthOptions = {
  // Supabase como base de datos de sesiones
  adapter: SupabaseAdapter({
    url: process.env.NEXT_PUBLIC_SUPABASE_URL!,
    secret: process.env.SUPABASE_SERVICE_ROLE_KEY!,
  }),

  providers: [
    CredentialsProvider({
      name: 'Credenciales',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Contraseña', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error('Email y contraseña requeridos');
        }

        const email = credentials.email.trim().toLowerCase();

        // Buscar usuario en Supabase
        const { data: user, error } = await supabaseAdmin
          .from('users')
          .select('id, email, name, password_hash, role, plan')
          .eq('email', email)
          .single();

        if (error || !user) {
          throw new Error('Email o contraseña incorrectos');
        }

        if (!user.password_hash) {
          throw new Error('Este email usa inicio de sesión con Google');
        }

        // Verificar contraseña
        const valid = await bcrypt.compare(credentials.password, user.password_hash);
        if (!valid) {
          throw new Error('Email o contraseña incorrectos');
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          plan: user.plan,
        };
      },
    }),
  ],

  session: {
    strategy: 'jwt',
    maxAge: 30 * 24 * 60 * 60, // 30 días
  },

  callbacks: {
    // Agrega role y plan al JWT
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = (user as any).role ?? 'agent';
        token.plan = (user as any).plan ?? 'trial';
      }
      return token;
    },

    // Expone role y plan en la sesión del cliente
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        (session.user as any).role = token.role;
        (session.user as any).plan = token.plan;
      }
      return session;
    },
  },

  pages: {
    signIn: '/auth/login',
    error: '/auth/login',
  },

  secret: process.env.NEXTAUTH_SECRET,

  debug: process.env.NODE_ENV === 'development',
};
