import React, { useState } from 'react';
import { Lock, Mail, ArrowLeft, AlertCircle, CheckCircle2, Sun, Moon } from 'lucide-react';
import { PWAInstallButton } from '../components/PWABanners';
import { useAppStore } from '../hooks/useAppStore';

interface LoginPageProps {
  isInstallable?: boolean;
  onInstall?: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  isInstallable = false,
  onInstall,
}) => {
  const { state, authError, clearAuthError, signIn, sendResetPassword, toggleDarkMode } =
    useAppStore();
  const { institucion } = state;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetMode, setResetMode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [resetSuccess, setResetSuccess] = useState<string | null>(null);

  const displayError = localError || authError;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setResetSuccess(null);
    clearAuthError();

    if (!email.trim()) {
      setLocalError('Ingrese su correo electrónico institucional.');
      return;
    }

    setSubmitting(true);
    try {
      if (resetMode) {
        await sendResetPassword(email);
        setResetSuccess(
          'Se ha enviado un enlace de recuperación a su correo electrónico.'
        );
      } else {
        await signIn(email, password);
      }
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Error al iniciar sesión.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex-1 min-h-[100dvh] flex flex-col bg-slate-50 dark:bg-slate-950">
      {/* Top Institutional Header */}
      <header className="w-full bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-3 sm:px-8 py-2.5 sm:py-3">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center shrink-0 sm:min-w-[64px]">
            {institucion.logoIzquierdo ? (
              <img
                src={institucion.logoIzquierdo}
                alt="Logo izquierdo"
                className="h-9 sm:h-12 w-auto max-w-[64px] object-contain"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div
                className="h-9 w-9 rounded-lg flex items-center justify-center text-white font-display font-bold text-xs sm:hidden"
                style={{ backgroundColor: 'var(--brand-primary)' }}
              >
                CP
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1 text-left sm:text-center">
            <p className="font-display font-bold text-xs sm:text-base text-slate-900 dark:text-slate-100 truncate">
              {institucion.nombre}
            </p>
            <p className="hidden sm:block text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
              AMIE: {institucion.codigoAmie || '—'} · Año lectivo {institucion.anioLectivo || '—'}
            </p>
          </div>

          <div className="flex items-center justify-end gap-2 shrink-0 sm:min-w-[64px]">
            {institucion.logoDerecho && (
              <img
                src={institucion.logoDerecho}
                alt="Logo derecho"
                className="hidden sm:block h-12 w-auto max-w-[72px] object-contain"
                referrerPolicy="no-referrer"
              />
            )}
            <PWAInstallButton
              compact
              isInstallable={isInstallable}
              onInstall={() => onInstall?.()}
            />
            <button
              type="button"
              onClick={toggleDarkMode}
              className="p-2 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Cambiar tema claro/oscuro"
            >
              {institucion.modoOscuro ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1 flex flex-col justify-center items-center px-4 py-8 sm:py-10">
        <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm p-6 sm:p-8 space-y-6">
          {/* App Title */}
          <div className="text-center space-y-1.5">
            <h1 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">
              Control de Entregas – Coordinación Pedagógica
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ingrese sus credenciales institucionales para continuar
            </p>
          </div>

          {/* Alerts */}
          {displayError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{displayError}</span>
            </div>
          )}

          {resetSuccess && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{resetSuccess}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Correo electrónico
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="coordinacion@institucion.edu.ec"
                  className="w-full pl-9 pr-3 py-2.5 min-h-[44px] text-base sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            {!resetMode && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Contraseña
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-9 pr-3 py-2.5 min-h-[44px] text-base sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 min-h-[44px] text-sm font-medium rounded-lg text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] disabled:opacity-50 transition-colors"
            >
              {submitting
                ? 'Procesando…'
                : resetMode
                ? 'Enviar enlace de recuperación'
                : 'Iniciar sesión'}
            </button>
          </form>

          {isInstallable && (
            <div className="pt-1 flex justify-center">
              <button
                type="button"
                onClick={() => onInstall?.()}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-[var(--brand-primary)] dark:text-sky-300 bg-[var(--brand-primary-soft)] hover:opacity-90 transition-opacity"
              >
                Instalar aplicación en este dispositivo
              </button>
            </div>
          )}

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
            {resetMode ? (
              <button
                type="button"
                onClick={() => {
                  setResetMode(false);
                  setLocalError(null);
                  setResetSuccess(null);
                }}
                className="inline-flex items-center gap-1.5 min-h-[44px] font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Volver al inicio de sesión
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setResetMode(true);
                  setLocalError(null);
                  setResetSuccess(null);
                }}
                className="min-h-[44px] font-medium text-[var(--brand-primary)] dark:text-blue-400 hover:underline"
              >
                ¿Olvidaste tu contraseña?
              </button>
            )}
            <span className="text-slate-400 dark:text-slate-500">Acceso institucional</span>
          </div>
        </div>
      </div>
    </div>
  );
};
