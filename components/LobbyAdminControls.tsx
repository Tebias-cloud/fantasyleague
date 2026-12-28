"use client";

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Settings, Trash2, Edit2, Loader2, X, RefreshCw, Link2 } from 'lucide-react';
import {
  updateLobby,
  deleteLobby,
  regenerateInviteCode,
} from '@/app/actions/lobby-actions';
import type { LobbyScoringMode, LobbyVisibility } from '@/lib/lobby-directory';
import type { Locale } from '@/lib/i18n';

interface LobbyAdminControlsProps {
  lobbyId: string;
  initialName: string;
  initialEndDate: string;
  initialVisibility?: LobbyVisibility;
  initialScoringMode?: LobbyScoringMode;
  initialInvitesOpen?: boolean;
  initialInviteCode?: string | null;
  isOwner?: boolean;
  locale?: Locale;
}

export default function LobbyAdminControls({
  lobbyId,
  initialName,
  initialEndDate,
  initialVisibility = 'public',
  initialScoringMode = 'lp_delta',
  initialInvitesOpen = true,
  initialInviteCode = null,
  isOwner = false,
  locale = 'es',
}: LobbyAdminControlsProps) {
  const router = useRouter();
  const isEn = locale === 'en';

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRegenerating, setIsRegenerating] = useState(false);

  const [updateError, setUpdateError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [name, setName] = useState(initialName);
  const [endDate, setEndDate] = useState(initialEndDate.split('T')[0]);
  const [visibility, setVisibility] = useState<LobbyVisibility>(initialVisibility);
  const [scoringMode, setScoringMode] = useState<LobbyScoringMode>(initialScoringMode);
  const [invitesOpen, setInvitesOpen] = useState(initialInvitesOpen);
  const [inviteCode, setInviteCode] = useState<string | null>(initialInviteCode);

  const openEditModal = () => {
    setUpdateError(null);
    setName(initialName);
    setEndDate(initialEndDate.split('T')[0]);
    setVisibility(initialVisibility);
    setScoringMode(initialScoringMode);
    setInvitesOpen(initialInvitesOpen);
    setInviteCode(initialInviteCode);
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
      const result = await updateLobby(lobbyId, {
        name,
        end_date: new Date(endDate).toISOString(),
        visibility,
        scoringMode,
        invites_open: invitesOpen,
      });
      if (result.error) {
        setUpdateError(result.error);
      } else {
        setIsEditModalOpen(false);
        router.refresh();
      }
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Error updating room.';
      setUpdateError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegenerateCode = async () => {
    setUpdateError(null);
    setIsRegenerating(true);
    try {
      const res = await regenerateInviteCode(lobbyId);
      if (res.error) {
        setUpdateError(res.error);
      } else if (res.inviteCode) {
        setInviteCode(res.inviteCode);
        router.refresh();
      }
    } finally {
      setIsRegenerating(false);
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
      const msg = error instanceof Error ? error.message : 'Error deleting room.';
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
          {isEn ? 'Edit' : 'Editar'}
        </button>
        <button
          type="button"
          onClick={openDeleteModal}
          className="inline-flex items-center gap-1.5 px-3 py-2 bg-rose-500/[0.08] hover:bg-rose-500/15 text-rose-300 text-xs font-medium rounded-sm transition-colors border border-rose-500/20 hover:border-rose-500/35 cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
          {isEn ? 'Delete' : 'Borrar'}
        </button>
      </div>

      {/* Edit Modal */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="bg-[#10141D] border border-white/[0.10] rounded-sm w-full max-w-md shadow-[0_24px_64px_-24px_rgba(0,0,0,0.9)] overflow-hidden">
            <div className="flex justify-between items-center p-5 border-b border-white/[0.06]">
              <h3 className="font-display font-bold uppercase tracking-[0.06em] text-lg text-white flex items-center gap-2">
                <Settings className="w-4 h-4 text-[#D4AF5A]" />
                {isEn ? 'Edit room' : 'Editar sala'}
              </h3>
              <button
                type="button"
                onClick={() => setIsEditModalOpen(false)}
                className="text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdate} className="p-5 space-y-4">
              {updateError && (
                <div className="p-3 bg-rose-500/[0.08] border border-rose-500/20 rounded-sm text-rose-200 text-xs font-medium">
                  {updateError}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  {isEn ? 'Room name' : 'Nombre de la sala'}
                </label>
                <input
                  required
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-[#0A0D13] border border-white/[0.09] rounded-sm py-2.5 px-3 text-sm text-white focus:outline-none focus:border-[#C89B3C]/65"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  {isEn ? 'End date' : 'Fecha de fin'}
                </label>
                <input
                  required
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full bg-[#0A0D13] border border-white/[0.09] rounded-sm py-2.5 px-3 text-sm text-white focus:outline-none focus:border-[#C89B3C]/65 [&::-webkit-calendar-picker-indicator]:invert"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1.5">
                    {isEn ? '#1 Rule' : 'Criterio #1'}
                  </label>
                  <select
                    value={scoringMode}
                    onChange={(e) => setScoringMode(e.target.value as LobbyScoringMode)}
                    className="w-full bg-[#0A0D13] border border-white/[0.09] rounded-sm py-2 px-2.5 text-xs font-semibold text-white outline-none"
                  >
                    <option value="lp_delta" className="bg-[#10141D]">
                      {isEn ? 'Most LP Gained' : 'Subida de LP'}
                    </option>
                    <option value="absolute_elo" className="bg-[#10141D]">
                      {isEn ? 'Highest Rank' : 'Mayor Rango'}
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1.5">
                    {isEn ? 'Visibility' : 'Visibilidad'}
                  </label>
                  <select
                    value={visibility}
                    onChange={(e) => setVisibility(e.target.value as LobbyVisibility)}
                    className="w-full bg-[#0A0D13] border border-white/[0.09] rounded-sm py-2 px-2.5 text-xs font-semibold text-white outline-none"
                  >
                    <option value="public" className="bg-[#10141D]">
                      {isEn ? 'Public' : 'Pública'}
                    </option>
                    <option value="unlisted" className="bg-[#10141D]">
                      {isEn ? 'Unlisted' : 'Solo enlace'}
                    </option>
                    <option value="private" className="bg-[#10141D]">
                      {isEn ? 'Private' : 'Privada'}
                    </option>
                  </select>
                </div>
              </div>

              {/* Invite Controls */}
              <div className="p-3 bg-[#0A0D13] border border-white/[0.07] rounded-sm space-y-2.5">
                <label className="flex items-center justify-between gap-2 text-xs text-slate-200 cursor-pointer">
                  <span>{isEn ? 'Allow friends to join via link' : 'Permitir ingresos por enlace'}</span>
                  <input
                    type="checkbox"
                    checked={invitesOpen}
                    onChange={(e) => setInvitesOpen(e.target.checked)}
                    className="accent-[#C89B3C] w-4 h-4 cursor-pointer"
                  />
                </label>

                {inviteCode && (
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06] text-xs">
                    <span className="inline-flex items-center gap-1.5 text-slate-400 font-mono">
                      <Link2 className="w-3.5 h-3.5 text-[#D4AF5A]" />
                      /join/{inviteCode}
                    </span>
                    <button
                      type="button"
                      disabled={isRegenerating}
                      onClick={handleRegenerateCode}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#D4AF5A] hover:text-[#E5C67A] cursor-pointer"
                    >
                      <RefreshCw className={`w-3 h-3 ${isRegenerating ? 'animate-spin' : ''}`} />
                      {isEn ? 'Regenerate' : 'Regenerar'}
                    </button>
                  </div>
                )}
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  disabled={isSubmitting}
                  className="flex-1 px-4 py-2.5 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.09] text-slate-200 font-medium text-xs rounded-sm transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {isEn ? 'Cancel' : 'Cancelar'}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 px-4 py-2.5 bg-[#C89B3C] hover:bg-[#D6AA4B] text-[#090B10] font-display font-bold uppercase tracking-[0.06em] text-sm rounded-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : isEn ? 'Save' : 'Guardar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {isDeleteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="bg-[#10141D] border border-rose-500/25 rounded-sm w-full max-w-md p-6 text-center space-y-4">
            <h3 className="font-display font-bold uppercase tracking-[0.04em] text-xl text-white">
              {isEn ? `Delete ${initialName}?` : `¿Eliminar ${initialName}?`}
            </h3>
            <p className="text-slate-400 text-sm leading-relaxed">
              {isEn
                ? 'This action cannot be undone. The room and all its progress history will be deleted.'
                : 'Esta acción es irreversible. Se eliminará la sala y todo el historial de progreso de los jugadores en ella.'}
            </p>

            {deleteError && (
              <div className="p-3 bg-rose-500/[0.08] border border-rose-500/20 rounded-sm text-rose-200 text-xs font-medium text-left">
                {deleteError}
              </div>
            )}

            <div className="flex gap-3 pt-1">
              <button
                type="button"
                onClick={() => setIsDeleteModalOpen(false)}
                disabled={isSubmitting}
                className="flex-1 px-4 py-2.5 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.09] text-slate-200 font-medium text-xs rounded-sm transition-colors cursor-pointer"
              >
                {isEn ? 'Cancel' : 'Cancelar'}
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={isSubmitting}
                className="flex-1 px-4 py-2.5 bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/35 text-rose-200 font-semibold text-xs rounded-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : isEn ? 'Yes, delete' : 'Sí, eliminar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
