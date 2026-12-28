"use client";

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Settings, Trash2, Calendar, Edit2, Loader2, X } from 'lucide-react';
import { updateLobby, deleteLobby } from '@/app/actions/lobby-actions';

interface LobbyAdminControlsProps {
  lobbyId: string;
  initialName: string;
  initialEndDate: string;
  isOwner?: boolean;
}

export default function LobbyAdminControls({
  lobbyId,
  initialName,
  initialEndDate,
  isOwner = false,
}: LobbyAdminControlsProps) {
  const router = useRouter();

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [updateError, setUpdateError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [name, setName] = useState(initialName);
  const [endDate, setEndDate] = useState(initialEndDate.split('T')[0]);

  const openEditModal = () => {
    setUpdateError(null);
    setName(initialName);
    setEndDate(initialEndDate.split('T')[0]);
    setIsEditModalOpen(true);
  };

  const openDeleteModal = () => {
    setDeleteError(null);
    setIsDeleteModalOpen(true);
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setUpdateError(null);
    setIsSubmitting(true);

    try {
      const result = await updateLobby(lobbyId, { name, end_date: new Date(endDate).toISOString() });
      if (result.error) {
        setUpdateError(result.error);
      } else {
        setIsEditModalOpen(false);
        router.refresh();
      }
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Hubo un error al actualizar la sala.';
      console.error('Error updating lobby:', msg);
      setUpdateError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    setDeleteError(null);
    setIsSubmitting(true);

    try {
      const result = await deleteLobby(lobbyId);
      if (result.error) {
        setDeleteError(result.error);
        setIsSubmitting(false);
      } else {
        router.push('/');
      }
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Hubo un error al eliminar la sala.';
      console.error('Error deleting lobby:', msg);
      setDeleteError(msg);
      setIsSubmitting(false);
    }
  };

  if (!isOwner) return null;

  return (
    <>
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={openEditModal}
          className="inline-flex items-center gap-1.5 px-3 py-2 bg-white/[0.04] hover:bg-white/[0.08] text-slate-200 hover:text-white text-xs font-medium rounded-sm transition-colors border border-white/[0.09] hover:border-white/[0.18] cursor-pointer"
        >
          <Edit2 className="w-3.5 h-3.5 text-[#D4AF5A]" />
          Editar
        </button>
        <button
          type="button"
          onClick={openDeleteModal}
          className="inline-flex items-center gap-1.5 px-3 py-2 bg-rose-500/[0.08] hover:bg-rose-500/15 text-rose-300 text-xs font-medium rounded-sm transition-colors border border-rose-500/20 hover:border-rose-500/35 cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Borrar
        </button>
      </div>

      {/* Edit Modal */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-[#10141D] border border-white/[0.10] rounded-sm w-full max-w-md shadow-[0_24px_64px_-24px_rgba(0,0,0,0.9)] overflow-hidden">
            <div className="flex justify-between items-center p-5 border-b border-white/[0.06]">
              <h3 className="font-display font-bold uppercase tracking-[0.06em] text-lg text-white flex items-center gap-2">
                <Settings className="w-4 h-4 text-[#D4AF5A]" />
                Editar sala
              </h3>
              <button
                type="button"
                onClick={() => setIsEditModalOpen(false)}
                className="text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdate} className="p-5 space-y-5">
              {updateError && (
                <div className="p-3 bg-rose-500/[0.08] border border-rose-500/20 rounded-xl text-rose-200 text-xs font-medium">
                  {updateError}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium uppercase tracking-wider text-slate-400 mb-2">
                  Nombre de la sala
                </label>
                <input
                  required
                  type="text"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  className="w-full bg-[#0A0D13] border border-white/[0.08] rounded-xl py-3 px-4 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#C89B3C]/60 focus:ring-1 focus:ring-[#C89B3C]/40 transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-medium uppercase tracking-wider text-slate-400 mb-2">
                  Fecha de fin
                </label>
                <div className="relative">
                  <Calendar className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                  <input
                    required
                    type="date"
                    value={endDate}
                    onChange={e => setEndDate(e.target.value)}
                    className="w-full bg-[#0A0D13] border border-white/[0.08] rounded-xl py-3 pl-10 pr-3 text-sm text-white focus:outline-none focus:border-[#C89B3C]/60 focus:ring-1 focus:ring-[#C89B3C]/40 transition-colors [&::-webkit-calendar-picker-indicator]:invert"
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  disabled={isSubmitting}
                  className="flex-1 px-4 py-3 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.09] text-slate-200 font-medium text-sm rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 px-4 py-3 bg-[#C89B3C] hover:bg-[#D6AA4B] text-[#090B10] font-semibold text-sm rounded-xl transition-colors flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Guardar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {isDeleteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-[#10141D] border border-rose-500/25 rounded-2xl w-full max-w-md shadow-[0_24px_64px_-24px_rgba(0,0,0,0.9)] overflow-hidden p-6 text-center">
            <div className="w-14 h-14 bg-rose-500/[0.08] rounded-2xl flex items-center justify-center mx-auto mb-4 border border-rose-500/20">
              <Trash2 className="w-7 h-7 text-rose-300" />
            </div>
            <h3 className="text-lg font-semibold text-white mb-2">¿Eliminar {initialName}?</h3>
            <p className="text-slate-400 text-sm mb-6 leading-relaxed">
              Esta acción es irreversible. Se eliminará la sala <strong className="text-slate-200">{initialName}</strong> y todo el historial de progreso de los jugadores en ella.
            </p>

            {deleteError && (
              <div className="mb-6 p-3 bg-rose-500/[0.08] border border-rose-500/20 rounded-xl text-rose-200 text-xs font-medium text-left">
                {deleteError}
              </div>
            )}

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setIsDeleteModalOpen(false)}
                disabled={isSubmitting}
                className="flex-1 px-4 py-3 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.09] text-slate-200 font-medium text-sm rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={isSubmitting}
                className="flex-1 px-4 py-3 bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/35 text-rose-200 font-semibold text-sm rounded-xl transition-colors flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Sí, eliminar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
