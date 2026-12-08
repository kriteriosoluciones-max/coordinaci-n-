import React, { useEffect, useMemo, useState } from 'react';
import { FileDown, Download, LogOut, Loader2, AlertCircle } from 'lucide-react';
import { Sidebar } from './components/Sidebar';
import { MobileBottomNav, MobileMoreSheet } from './components/MobileNavigation';
import {
  ConnectivityBanner,
  IOSInstallBanner,
  PWAInstallButton,
  SWUpdateBanner,
} from './components/PWABanners';
import { ToastContainer } from './components/Toast';
import { AppStoreProvider, useAppStore } from './hooks/useAppStore';
import { useOnlineStatus, usePWAInstall, useSWUpdate } from './hooks/usePWA';
import { ComunicadosPage } from './pages/ComunicadosPage';
import { ConfiguracionPage } from './pages/ConfiguracionPage';
import { DashboardPage } from './pages/DashboardPage';
import { DocentesPage } from './pages/DocentesPage';
import { LoginPage } from './pages/LoginPage';
import { ReportesPage } from './pages/ReportesPage';
import { SeccionEntregaPage } from './pages/SeccionEntregaPage';
import { UsuariosPage } from './pages/UsuariosPage';
import { NavTabId, RolUsuario } from './types';
import { getTodayISO } from './utils/dateUtils';
import { triggerDownload } from './utils/exportUtils';

const ROL_LABELS: Record<RolUsuario, string> = {
  coordinador: 'Coordinador',
  jefe_area: 'Jefe de Área',
  lector: 'Lector',
};

const MainShell: React.FC = () => {
  const {
    state,
    authLoading,
    firebaseUser,
    usuario,
    syncStatus,
    lastSyncError,
    isCoordinador,
    isLector,
    toasts,
    dismissToast,
    toggleDarkMode,
    exportBackupJson,
    signOutUser,
    notify,
  } = useAppStore();

  const { isInstallable, showIOSHint, install, dismissIosHint } = usePWAInstall();
  const { needRefresh, applyUpdate, dismissUpdate } = useSWUpdate();
  const { isOnline, recentlySynced } = useOnlineStatus();

  const [activeTab, setActiveTab] = useState<NavTabId>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Enforce route restrictions when role changes
  useEffect(() => {
    if (!usuario) return;
    if (isLector && activeTab !== 'dashboard' && activeTab !== 'reportes') {
      setActiveTab('dashboard');
    } else if (
      !isCoordinador &&
      (activeTab === 'usuarios' || activeTab === 'configuracion')
    ) {
      setActiveTab('dashboard');
    }
  }, [usuario, isLector, isCoordinador, activeTab]);

  const activeSeccion = useMemo(() => {
    if (!activeTab.startsWith('seccion:')) return null;
    const id = activeTab.replace('seccion:', '');
    return state.listas.secciones.find((s) => s.id === id) || null;
  }, [activeTab, state.listas.secciones]);

  const pageMeta = useMemo(() => {
    if (activeTab === 'dashboard') {
      return {
        breadcrumb: 'Coordinación Pedagógica / Panel principal',
        title: 'Control de Entregas – Coordinación Pedagógica',
      };
    }
    if (activeTab === 'docentes') {
      return {
        breadcrumb: 'Coordinación Pedagógica / Nómina',
        title: 'Nómina de Docentes',
      };
    }
    if (activeTab === 'comunicados') {
      return {
        breadcrumb: 'Coordinación Pedagógica / Comunicación oficial',
        title: 'Memorándums y Comunicados Oficiales',
      };
    }
    if (activeTab === 'reportes') {
      return {
        breadcrumb: 'Coordinación Pedagógica / Constancias',
        title: 'Reportes y Constancias de Entrega',
      };
    }
    if (activeTab === 'usuarios') {
      return {
        breadcrumb: 'Coordinación Pedagógica / Seguridad',
        title: 'Usuarios y Roles Institucionales',
      };
    }
    if (activeTab === 'configuracion') {
      return {
        breadcrumb: 'Coordinación Pedagógica / Ajustes',
        title: 'Configuración Institucional',
      };
    }
    if (activeSeccion) {
      return {
        breadcrumb: `Secciones de entrega / ${activeSeccion.nombre}`,
        title: activeSeccion.nombre,
      };
    }
    return {
      breadcrumb: 'Coordinación Pedagógica',
      title: 'Control de Entregas',
    };
  }, [activeTab, activeSeccion]);

  const userInitials = useMemo(() => {
    if (!usuario?.nombre) return 'CP';
    return (
      usuario.nombre
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() || '')
        .join('') || 'CP'
    );
  }, [usuario?.nombre]);

  const handleInstallApp = async () => {
    const ok = await install();
    if (ok) {
      notify('Aplicación instalada correctamente');
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-[100dvh] flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 gap-3">
        <Loader2 className="w-7 h-7 animate-spin text-[var(--brand-primary)] dark:text-blue-400" />
        <p className="text-sm font-medium">Verificando acceso institucional…</p>
      </div>
    );
  }

  if (!firebaseUser || !usuario?.activo) {
    return (
      <div className="min-h-[100dvh] flex flex-col bg-slate-50 dark:bg-slate-950">
        <ConnectivityBanner isOnline={isOnline} recentlySynced={recentlySynced} />
        <SWUpdateBanner
          visible={needRefresh}
          onUpdate={applyUpdate}
          onDismiss={dismissUpdate}
        />
        <IOSInstallBanner visible={showIOSHint} onDismiss={dismissIosHint} />
        <LoginPage isInstallable={isInstallable} onInstall={handleInstallApp} />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </div>
    );
  }

  const handleQuickBackup = async () => {
    try {
      const json = await exportBackupJson();
      const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
      triggerDownload(blob, `respaldo_entregas_${getTodayISO()}.json`);
      notify('Respaldo JSON descargado desde Firestore');
    } catch {
      notify('No se pudo descargar el respaldo desde Firestore.', 'error');
    }
  };

  const renderSyncIndicator = () => {
    if (syncStatus === 'saving') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          <span className="hidden sm:inline">Guardando…</span>
        </span>
      );
    }
    if (syncStatus === 'saved') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
          <span>Guardado ✓</span>
        </span>
      );
    }
    if (syncStatus === 'error') {
      return (
        <span
          title={lastSyncError || 'Error al guardar en Firestore'}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 max-w-[160px] sm:max-w-[220px] truncate"
        >
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">
            {lastSyncError || 'Error de sincronización'}
          </span>
        </span>
      );
    }
    return null;
  };

  return (
    <div className="min-h-[100dvh] flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        institucion={state.institucion}
        secciones={state.listas.secciones}
        rol={usuario.rol}
        mobileOpen={false}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onToggleTheme={toggleDarkMode}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Sticky Region: PWA Banners + Responsive Header */}
        <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
          <ConnectivityBanner isOnline={isOnline} recentlySynced={recentlySynced} />
          <SWUpdateBanner
            visible={needRefresh}
            onUpdate={applyUpdate}
            onDismiss={dismissUpdate}
          />
          <IOSInstallBanner visible={showIOSHint} onDismiss={dismissIosHint} />

          {/* Mobile Compact Header (< 768px) */}
          <div className="md:hidden px-3 h-14 flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              {state.institucion.logoIzquierdo ? (
                <img
                  src={state.institucion.logoIzquierdo}
                  alt="Logo institucional"
                  className="h-8 w-8 object-contain shrink-0 rounded"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div
                  className="h-8 w-8 rounded-lg flex items-center justify-center text-white font-display font-bold text-xs shrink-0"
                  style={{ backgroundColor: 'var(--brand-primary)' }}
                >
                  CP
                </div>
              )}
              <div className="min-w-0">
                <p className="font-display font-bold text-xs text-slate-900 dark:text-slate-100 truncate">
                  {state.institucion.nombre}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {pageMeta.title}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {renderSyncIndicator()}
              <PWAInstallButton
                compact
                isInstallable={isInstallable}
                onInstall={handleInstallApp}
              />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="w-9 h-9 rounded-full flex items-center justify-center text-white font-display font-bold text-xs shadow-sm active:scale-95 transition-transform"
                style={{ backgroundColor: 'var(--brand-primary)' }}
                aria-label="Abrir perfil y más opciones"
                title={`${usuario.nombre} (${ROL_LABELS[usuario.rol]})`}
              >
                {userInitials}
              </button>
            </div>
          </div>

          {/* Desktop Institutional Header (>= 768px) */}
          <div className="hidden md:block">
            <div className="border-b border-slate-100 dark:border-slate-800/80 px-6 lg:px-8 py-2">
              <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 shrink-0 min-w-[64px]">
                  {state.institucion.logoIzquierdo ? (
                    <img
                      src={state.institucion.logoIzquierdo}
                      alt="Logo izquierdo"
                      className="h-11 w-auto max-w-[64px] object-contain"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-11" aria-hidden="true" />
                  )}
                </div>

                <div className="min-w-0 flex-1 text-center">
                  <p className="font-display font-bold text-sm text-slate-900 dark:text-slate-100 truncate">
                    {state.institucion.nombre}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    AMIE: {state.institucion.codigoAmie || '—'} · Año lectivo{' '}
                    {state.institucion.anioLectivo || '—'}
                  </p>
                </div>

                <div className="flex items-center justify-end shrink-0 min-w-[64px]">
                  {state.institucion.logoDerecho ? (
                    <img
                      src={state.institucion.logoDerecho}
                      alt="Logo derecho"
                      className="h-11 w-auto max-w-[64px] object-contain"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-11" aria-hidden="true" />
                  )}
                </div>
              </div>
            </div>

            {/* Desktop Sub-bar */}
            <div className="px-6 lg:px-8 py-2.5">
              <div className="flex items-center justify-between gap-4 max-w-[1440px] mx-auto">
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                    {pageMeta.breadcrumb}
                  </p>
                  <h1 className="text-base font-display font-bold text-slate-900 dark:text-slate-100 truncate">
                    {pageMeta.title}
                  </h1>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  {renderSyncIndicator()}

                  <PWAInstallButton
                    isInstallable={isInstallable}
                    onInstall={handleInstallApp}
                  />

                  {isCoordinador && (
                    <button
                      type="button"
                      onClick={handleQuickBackup}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Respaldo JSON
                    </button>
                  )}

                  {activeTab !== 'reportes' && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('reportes')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] whitespace-nowrap shrink-0 transition-colors"
                    >
                      <FileDown className="w-3.5 h-3.5" />
                      Informes PDF / Excel
                    </button>
                  )}

                  <div className="hidden xl:flex flex-col items-end pl-2 border-l border-slate-200 dark:border-slate-800">
                    <span className="text-xs font-medium text-slate-800 dark:text-slate-200 max-w-[160px] truncate">
                      {usuario.nombre}
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {ROL_LABELS[usuario.rol]}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={signOutUser}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 dark:hover:bg-rose-950/50 dark:hover:text-rose-300 whitespace-nowrap shrink-0 transition-colors"
                    title={`Cerrar sesión (${usuario.nombre} · ${ROL_LABELS[usuario.rol]})`}
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Cerrar sesión</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-3 sm:p-6 lg:p-8 pb-24 md:pb-8 max-w-[1440px] w-full mx-auto">
          {activeTab === 'dashboard' && <DashboardPage onNavigate={setActiveTab} />}
          {activeTab === 'docentes' && !isLector && <DocentesPage />}
          {activeTab === 'comunicados' && !isLector && <ComunicadosPage />}
          {activeTab === 'reportes' && <ReportesPage />}
          {activeTab === 'usuarios' && isCoordinador && <UsuariosPage />}
          {activeTab === 'configuracion' && isCoordinador && <ConfiguracionPage />}
          {activeSeccion && !isLector && (
            <SeccionEntregaPage key={activeSeccion.id} seccion={activeSeccion} />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation & More Bottom Sheet */}
      <MobileBottomNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        secciones={state.listas.secciones}
        rol={usuario.rol}
        moreOpen={mobileMenuOpen}
        onOpenMore={() => setMobileMenuOpen(true)}
        onBlockedTap={() =>
          notify('El rol Lector solo tiene acceso al Panel principal y Reportes.', 'info')
        }
      />

      <MobileMoreSheet
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        usuario={usuario}
        institucion={state.institucion}
        secciones={state.listas.secciones}
        onToggleTheme={toggleDarkMode}
        onSignOut={signOutUser}
        isInstallable={isInstallable}
        onInstall={handleInstallApp}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
};

export default function App() {
  return (
    <AppStoreProvider>
      <MainShell />
    </AppStoreProvider>
  );
}
