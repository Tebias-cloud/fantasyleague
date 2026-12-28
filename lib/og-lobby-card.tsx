import { ImageResponse } from 'next/og';
import {
  formatCompactRank,
  type LobbyScoringMode,
  type LobbyVisibility,
} from '@/lib/lobby-directory';

export const OG_IMAGE_SIZE = { width: 1200, height: 630 };

export interface OgTopPlayer {
  game_name: string;
  tier: string;
  division: string;
  lp: number;
  delta: number;
}

export interface OgLobbyCardData {
  name: string;
  remainingDays: number;
  playerCount: number;
  maxPlayers: number;
  scoringMode: LobbyScoringMode;
  visibility: LobbyVisibility;
  isInvite?: boolean;
  inviteCode?: string | null;
  topPlayers: OgTopPlayer[];
}

const RANK_ACCENTS = ['#D4AF5A', '#CBD5E1', '#CD7F32'];

export function renderLobbyOgImage(data: OgLobbyCardData | null): ImageResponse {
  if (!data) {
    return new ImageResponse(
      (
        <div
          style={{
            width: '100%',
            height: '100%',
            backgroundColor: '#090B10',
            color: '#F1F5F9',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'flex-start',
            padding: '72px',
            borderTop: '6px solid #C89B3C',
            fontFamily: 'sans-serif',
          }}
        >
          <div style={{ display: 'flex', fontSize: 22, fontWeight: 700, letterSpacing: '0.18em', color: '#D4AF5A' }}>
            SOLOQ RACE
          </div>
          <div style={{ display: 'flex', fontSize: 58, fontWeight: 800, marginTop: 18, color: '#FFFFFF' }}>
            League of Legends SoloQ Standings
          </div>
          <div style={{ display: 'flex', fontSize: 24, marginTop: 16, color: '#94A3B8' }}>
            soloqrace.vercel.app
          </div>
        </div>
      ),
      OG_IMAGE_SIZE,
    );
  }

  const modeBadge = data.scoringMode === 'absolute_elo' ? 'HIGHEST RANK' : 'LP GAINED (+LP)';
  const statusText = data.remainingDays > 0 ? `${data.remainingDays}d left` : 'Finished';
  const isPrivate = data.visibility === 'private';

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          backgroundColor: '#090B10',
          color: '#F1F5F9',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '52px 60px',
          borderTop: '6px solid #C89B3C',
          fontFamily: 'sans-serif',
        }}
      >
        {/* Top Row: Brand + Eyebrow + Meta */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div
              style={{
                width: 12,
                height: 12,
                backgroundColor: '#D4AF5A',
                display: 'flex',
              }}
            />
            <div style={{ display: 'flex', fontSize: 22, fontWeight: 800, letterSpacing: '0.14em', color: '#FFFFFF' }}>
              SOLOQ <span style={{ color: '#D4AF5A', marginLeft: 8 }}>RACE</span>
            </div>
            <div style={{ display: 'flex', fontSize: 16, color: '#475569' }}>|</div>
            <div style={{ display: 'flex', fontSize: 16, fontWeight: 700, letterSpacing: '0.12em', color: '#D4AF5A' }}>
              {data.isInvite ? 'ROOM INVITE' : modeBadge}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 18, fontSize: 20, color: '#94A3B8' }}>
            <span style={{ color: '#E2E8F0', fontWeight: 700 }}>
              {data.playerCount} / {data.maxPlayers}
            </span>
            <span style={{ color: '#334155' }}>·</span>
            <span style={{ color: data.remainingDays > 0 ? '#6EE7B7' : '#FDA4AF', fontWeight: 700 }}>
              {statusText}
            </span>
          </div>
        </div>

        {/* Center: Room Name + Top 3 Podium (or Private Gate Card) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 28, width: '100%' }}>
          <div
            style={{
              display: 'flex',
              fontSize: 54,
              fontWeight: 800,
              letterSpacing: '-0.02em',
              lineHeight: 1.05,
              color: '#FFFFFF',
            }}
          >
            {data.name.length > 42 ? `${data.name.slice(0, 40)}...` : data.name}
          </div>

          {isPrivate ? (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                gap: 10,
                backgroundColor: '#10141D',
                border: '1px solid rgba(255,255,255,0.10)',
                borderLeft: '4px solid #C89B3C',
                borderRadius: 4,
                padding: '32px 36px',
              }}
            >
              <div style={{ display: 'flex', fontSize: 22, fontWeight: 700, color: '#D4AF5A', letterSpacing: '0.08em' }}>
                PRIVATE SOLOQ RACE
              </div>
              <div style={{ display: 'flex', fontSize: 24, color: '#CBD5E1' }}>
                {data.isInvite
                  ? 'Open this invite link to join the race or spectate the standings.'
                  : 'Invite code required to view this private leaderboard.'}
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', gap: 18, width: '100%' }}>
              {data.topPlayers.slice(0, 3).map((player, idx) => {
                const positive = player.delta >= 0;
                const accent = RANK_ACCENTS[idx] ?? '#94A3B8';
                return (
                  <div
                    key={`${player.game_name}-${idx}`}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      flex: 1,
                      backgroundColor: '#10141D',
                      border: '1px solid rgba(255,255,255,0.10)',
                      borderTop: `4px solid ${accent}`,
                      borderRadius: 4,
                      padding: '22px 24px',
                      minHeight: 195,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: 22, fontWeight: 800, color: accent }}>
                        #{idx + 1}
                      </span>
                      <span style={{ fontSize: 16, color: '#94A3B8' }}>
                        {formatCompactRank(player.tier, player.division, player.lp, 'en')}
                      </span>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        fontSize: 28,
                        fontWeight: 700,
                        color: '#FFFFFF',
                        marginTop: 14,
                      }}
                    >
                      {player.game_name.length > 16
                        ? `${player.game_name.slice(0, 15)}...`
                        : player.game_name}
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        fontSize: 34,
                        fontWeight: 800,
                        color: positive ? '#6EE7B7' : '#FDA4AF',
                        marginTop: 12,
                      }}
                    >
                      {player.delta > 0 ? `+${player.delta} LP` : `${player.delta} LP`}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            width: '100%',
            borderTop: '1px solid rgba(255,255,255,0.08)',
            paddingTop: 18,
            fontSize: 18,
            color: '#64748B',
          }}
        >
          <span style={{ color: '#94A3B8', fontWeight: 600 }}>soloqrace.vercel.app</span>
          <span>
            {data.isInvite && data.inviteCode
              ? `/join/${data.inviteCode} · ${modeBadge}`
              : `League of Legends · ${modeBadge}`}
          </span>
        </div>
      </div>
    ),
    OG_IMAGE_SIZE,
  );
}
