/**
 * Extiende los tipos de NextAuth para incluir campos personalizados
 * que agregamos en los callbacks jwt/session de lib/auth.ts
 */
import { DefaultSession, DefaultUser } from 'next-auth';
import { JWT } from 'next-auth/jwt';

declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      role: 'agent' | 'admin';
      plan: 'trial' | 'starter' | 'pro' | 'agencia';
    } & DefaultSession['user'];
  }

  interface User extends DefaultUser {
    role?: string;
    plan?: string;
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id?: string;
    role?: string;
    plan?: string;
  }
}
