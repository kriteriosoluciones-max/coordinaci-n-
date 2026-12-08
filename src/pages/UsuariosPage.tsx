import React, { useState } from 'react';
import {
  UserPlus,
  Pencil,
  Trash2,
  UserCheck,
  UserX,
  Info,
  X,
  Plus,
} from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { useAppStore } from '../hooks/useAppStore';
import { RolUsuario, UsuarioPerfil } from '../types';

const ROL_LABELS: Record<RolUsuario, string> = {
  coordinador: 'Coordinador',
  jefe_area: 'Jefe de Área',
  lector: 'Lector',
};

export const UsuariosPage: React.FC = () => {
  const {
    state,
    usuario: currentUser,
    usuariosLista,
    saveUsuario,
    updateUsuario,
    deleteUsuario,
    notify,
  } = useAppStore();

  const { docentes } = state;

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUid, setEditingUid] = useState<string | null>(null);
  const [uidInput, setUidInput] = useState('');
  const [nombreInput, setNombreInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [rolInput, setRolInput] = useState<RolUsuario>('jefe_area');
  const [docenteIdInput, setDocenteIdInput] = useState('');
  const [activoInput, setActivoInput] = useState(true);

  const [userToDelete, setUserToDelete] = useState<UsuarioPerfil | null>(null);

  const openCreateModal = () => {
    setEditingUid(null);
    setUidInput('');
    setNombreInput('');
    setEmailInput('');
    setRolInput('jefe_area');
    setDocenteIdInput('');
    setActivoInput(true);
    setModalOpen(true);
  };

  const openEditModal = (u: UsuarioPerfil) => {
    setEditingUid(u.uid);
    setUidInput(u.uid);
    setNombreInput(u.nombre);
    setEmailInput(u.email);
    setRolInput(u.rol);
    setDocenteIdInput(u.docenteId || '');
    setActivoInput(u.activo);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uidInput.trim() || !nombreInput.trim() || !emailInput.trim()) return;

    await saveUsuario({
      uid: uidInput.trim(),
      nombre: nombreInput.trim(),
      email: emailInput.trim(),
      rol: rolInput,
      docenteId: docenteIdInput || undefined,
      activo: activoInput,
    });
    notify(editingUid ? 'Usuario actualizado' : 'Usuario registrado en Firestore');
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Info Banner */}
      <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3 max-w-3xl">
          <Info className="w-5 h-5 text-[var(--brand-primary)] dark:text-blue-400 shrink-0 mt-0.5" />
          <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1 leading-relaxed">
            <p className="font-semibold text-slate-900 dark:text-slate-100">
              Gestión de acceso y roles institucionales
            </p>
            <p>
              Las cuentas (correo y contraseña) se crean en{' '}
              <strong>Firebase Console &gt; Authentication &gt; Users</strong>. Luego copie el{' '}
              <strong>UID</strong> generado y regístrelo aquí para habilitar el acceso y asignar su rol (
              <em>Coordinador</em>, <em>Jefe de Área</em> o <em>Lector</em>).
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="hidden md:inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] whitespace-nowrap shrink-0"
        >
          <UserPlus className="w-3.5 h-3.5" />
          Registrar usuario (UID)
        </button>
      </div>

      {/* Mobile User Cards (< 768px) */}
      <div className="md:hidden space-y-2.5">
        {usuariosLista.length === 0 ? (
          <div className="p-8 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center text-sm text-slate-500 dark:text-slate-400">
            No hay usuarios registrados en la colección.
          </div>
        ) : (
          usuariosLista.map((u) => {
            const docVinc = docentes.find((d) => d.id === u.docenteId);
            const isSelf = currentUser?.uid === u.uid;

            return (
              <div
                key={u.uid}
                className={`p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5 ${
                  !u.activo ? 'opacity-65' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {u.nombre}{' '}
                      {isSelf && (
                        <span className="text-xs font-normal text-slate-400">(Tú)</span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                      {u.email}
                    </p>
                    <p className="text-[11px] font-mono-tabular text-slate-400 truncate">
                      UID: {u.uid}
                    </p>
                  </div>
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded-md shrink-0 ${
                      u.activo
                        ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400'
                        : 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {u.activo ? 'Activo' : 'Inactivo'}
                  </span>
                </div>

                {docVinc && (
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    <span className="text-slate-400">Docente:</span>{' '}
                    {docVinc.titulo ? `${docVinc.titulo} ` : ''}
                    {docVinc.apellidosNombres}
                  </p>
                )}

                <div>
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Rol
                  </label>
                  <select
                    disabled={isSelf}
                    value={u.rol}
                    onChange={async (e) => {
                      await updateUsuario(u.uid, {
                        rol: e.target.value as RolUsuario,
                      });
                      notify('Rol actualizado');
                    }}
                    className="w-full min-h-[44px] px-3 py-2 text-base rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 disabled:opacity-60"
                  >
                    <option value="coordinador">Coordinador</option>
                    <option value="jefe_area">Jefe de Área</option>
                    <option value="lector">Lector</option>
                  </select>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => openEditModal(u)}
                    className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Editar
                  </button>
                  {!isSelf && (
                    <>
                      <button
                        type="button"
                        onClick={async () => {
                          await updateUsuario(u.uid, { activo: !u.activo });
                          notify(
                            u.activo ? 'Usuario desactivado' : 'Usuario activado',
                            'info'
                          );
                        }}
                        className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        {u.activo ? (
                          <>
                            <UserX className="w-3.5 h-3.5" />
                            Desactivar
                          </>
                        ) : (
                          <>
                            <UserCheck className="w-3.5 h-3.5" />
                            Activar
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setUserToDelete(u)}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                        aria-label="Eliminar acceso"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Users Table (>= 768px) */}
      <div className="hidden md:block rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <th className="px-4 py-3 min-w-[200px]">Nombre y UID</th>
                <th className="px-4 py-3 min-w-[180px]">Correo</th>
                <th className="px-4 py-3 w-40">Rol</th>
                <th className="px-4 py-3 min-w-[220px]">Docente vinculado</th>
                <th className="px-4 py-3 w-24">Estado</th>
                <th className="px-4 py-3 text-right w-28">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {usuariosLista.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-sm text-slate-500 dark:text-slate-400"
                  >
                    No hay usuarios registrados en la colección.
                  </td>
                </tr>
              ) : (
                usuariosLista.map((u) => {
                  const docVinc = docentes.find((d) => d.id === u.docenteId);
                  const isSelf = currentUser?.uid === u.uid;

                  return (
                    <tr
                      key={u.uid}
                      className={`hover:bg-slate-50/70 dark:hover:bg-slate-800/40 ${
                        !u.activo ? 'opacity-60' : ''
                      }`}
                    >
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {u.nombre}{' '}
                          {isSelf && (
                            <span className="text-[11px] text-slate-400">(Tú)</span>
                          )}
                        </div>
                        <div className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400 truncate max-w-[220px]">
                          UID: {u.uid}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                        {u.email}
                      </td>
                      <td className="px-4 py-3">
                        <select
                          disabled={isSelf}
                          value={u.rol}
                          onChange={async (e) => {
                            await updateUsuario(u.uid, {
                              rol: e.target.value as RolUsuario,
                            });
                            notify('Rol actualizado');
                          }}
                          className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 disabled:opacity-60"
                        >
                          <option value="coordinador">Coordinador</option>
                          <option value="jefe_area">Jefe de Área</option>
                          <option value="lector">Lector</option>
                        </select>
                      </td>
                      <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                        {docVinc
                          ? `${docVinc.titulo ? docVinc.titulo + ' ' : ''}${docVinc.apellidosNombres}`
                          : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`font-medium ${
                            u.activo
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {u.activo ? 'Activo' : 'Inactivo'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(u)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                            title="Editar usuario"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          {!isSelf && (
                            <>
                              <button
                                type="button"
                                onClick={async () => {
                                  await updateUsuario(u.uid, { activo: !u.activo });
                                  notify(
                                    u.activo ? 'Usuario desactivado' : 'Usuario activado',
                                    'info'
                                  );
                                }}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                                title={u.activo ? 'Desactivar' : 'Activar'}
                              >
                                {u.activo ? (
                                  <UserX className="w-3.5 h-3.5" />
                                ) : (
                                  <UserCheck className="w-3.5 h-3.5" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => setUserToDelete(u)}
                                className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                                title="Eliminar acceso"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <button
        type="button"
        onClick={openCreateModal}
        className="md:hidden fixed right-4 bottom-20 z-30 w-14 h-14 rounded-full text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] shadow-lg flex items-center justify-center active:scale-95 transition-transform"
        aria-label="Registrar usuario"
      >
        <Plus className="w-6 h-6" />
      </button>

      {/* Modal Registrar / Editar Usuario */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[1px] p-0 md:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg h-[100dvh] md:h-auto md:max-h-[92vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-none md:rounded-xl shadow-xl flex flex-col overflow-hidden">
            <div className="shrink-0 flex items-center justify-between px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {editingUid ? 'Editar usuario' : 'Registrar usuario por UID'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5 md:w-4 md:h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="flex-1 overflow-y-auto overscroll-contain-y flex flex-col">
              <div className="flex-1 p-4 sm:p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  UID de Firebase Authentication *
                </label>
                <input
                  type="text"
                  required
                  disabled={Boolean(editingUid)}
                  value={uidInput}
                  onChange={(e) => setUidInput(e.target.value)}
                  placeholder="Pegar UID copiado de Firebase Console > Authentication"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono-tabular disabled:opacity-60"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Nombre completo *
                  </label>
                  <input
                    type="text"
                    required
                    value={nombreInput}
                    onChange={(e) => setNombreInput(e.target.value)}
                    placeholder="Ej. MSc. Elvira Achig"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Correo electrónico *
                  </label>
                  <input
                    type="email"
                    required
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="usuario@educacion.gob.ec"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Rol *
                  </label>
                  <select
                    value={rolInput}
                    onChange={(e) => setRolInput(e.target.value as RolUsuario)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  >
                    {(Object.keys(ROL_LABELS) as RolUsuario[]).map((r) => (
                      <option key={r} value={r}>
                        {ROL_LABELS[r]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Vincular a docente (Jefe de Área)
                  </label>
                  <select
                    value={docenteIdInput}
                    onChange={(e) => setDocenteIdInput(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  >
                    <option value="">Sin vincular</option>
                    {docentes.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.numero}. {d.apellidosNombres}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={activoInput}
                  onChange={(e) => setActivoInput(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300"
                />
                <span>Usuario activo (puede iniciar sesión)</span>
              </label>

              </div>

              <div className="sticky bottom-0 z-10 px-4 sm:px-6 py-3.5 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 sm:gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="w-full sm:w-auto px-4 py-2 min-h-[44px] md:min-h-0 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="w-full sm:w-auto px-4 py-2 min-h-[44px] md:min-h-0 text-sm font-medium rounded-lg text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)]"
                >
                  Guardar usuario
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(userToDelete)}
        title="Revocar acceso de usuario"
        message={`¿Está seguro de eliminar el perfil de ${userToDelete?.nombre}? No podrá iniciar sesión en la aplicación.`}
        confirmLabel="Eliminar acceso"
        onConfirm={async () => {
          if (userToDelete) {
            await deleteUsuario(userToDelete.uid);
            notify('Acceso de usuario eliminado', 'info');
            setUserToDelete(null);
          }
        }}
        onCancel={() => setUserToDelete(null)}
      />
    </div>
  );
};
