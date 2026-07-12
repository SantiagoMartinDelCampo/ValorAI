import { ReactNode } from 'react';
import LanguageToggle from '@/components/ui/LanguageToggle';

interface AuthLayoutProps {
  children: ReactNode;
}

export default function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className="min-h-screen relative flex items-center justify-center px-4 py-12 overflow-hidden bg-soft">

      <div className="absolute top-4 right-4 z-20">
        <LanguageToggle />
      </div>

      {/* ── Animated blobs ───────────────────────────────────────── */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">

        {/* Blob 1 — top right, verde suave */}
        <div className="auth-blob auth-blob-1" />

        {/* Blob 2 — bottom left, verde muy suave */}
        <div className="auth-blob auth-blob-2" />

        {/* Blob 3 — center, casi invisible */}
        <div className="auth-blob auth-blob-3" />

        {/* Grid sutil */}
        <svg
          className="absolute inset-0 w-full h-full opacity-[0.025]"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <pattern id="auth-grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#0A0F0D" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#auth-grid)" />
        </svg>
      </div>

      {/* ── Contenido ─────────────────────────────────────────────── */}
      <div className="relative z-10 w-full">
        {children}
      </div>

      {/* ── Estilos de animación ──────────────────────────────────── */}
      <style>{`
        .auth-blob {
          position: absolute;
          border-radius: 50%;
          filter: blur(80px);
          will-change: transform, opacity;
        }

        .auth-blob-1 {
          width: 600px;
          height: 600px;
          top: -200px;
          right: -150px;
          background: radial-gradient(circle, rgba(16,185,129,0.12) 0%, transparent 70%);
          animation: blob-drift-1 18s ease-in-out infinite;
        }

        .auth-blob-2 {
          width: 500px;
          height: 500px;
          bottom: -180px;
          left: -120px;
          background: radial-gradient(circle, rgba(16,185,129,0.08) 0%, transparent 70%);
          animation: blob-drift-2 22s ease-in-out infinite;
        }

        .auth-blob-3 {
          width: 400px;
          height: 400px;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          background: radial-gradient(circle, rgba(4,120,87,0.04) 0%, transparent 70%);
          animation: blob-drift-3 26s ease-in-out infinite;
        }

        @keyframes blob-drift-1 {
          0%   { transform: translate(0, 0) scale(1); }
          33%  { transform: translate(-30px, 20px) scale(1.05); }
          66%  { transform: translate(20px, -15px) scale(0.97); }
          100% { transform: translate(0, 0) scale(1); }
        }

        @keyframes blob-drift-2 {
          0%   { transform: translate(0, 0) scale(1); }
          33%  { transform: translate(25px, -20px) scale(1.04); }
          66%  { transform: translate(-15px, 25px) scale(0.98); }
          100% { transform: translate(0, 0) scale(1); }
        }

        @keyframes blob-drift-3 {
          0%   { transform: translate(-50%, -50%) scale(1); opacity: 1; }
          50%  { transform: translate(-50%, -50%) scale(1.15); opacity: 0.6; }
          100% { transform: translate(-50%, -50%) scale(1); opacity: 1; }
        }
      `}</style>
    </div>
  );
}
