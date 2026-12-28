import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDiscordSummaryText,
  getGlobalTopClimbers,
  sortPlayersByScoringMode,
} from '@/lib/lobby-directory';
import {
  appendPrivateLobbyAccess,
  evaluateJoinRateLimit,
  generateInviteCode,
  hasPrivateLobbyAccess,
  resetJoinRateLimitStore,
} from '@/lib/invite-access';
import { DICTIONARY, resolveLocale } from '@/lib/i18n';
import {
  DEMO_STREAMERS_LOBBY_ID,
  getDemoLobbyDirectory,
  getDemoLobbyPlayers,
} from '@/lib/demo-data';

describe('Race scoring consistency, Discord share, invites & i18n', () => {
  it('ranks #1 consistently by lp_delta vs absolute_elo', () => {
    const sample = [
      { name: 'HighEloSlow', current_absolute_lp: 3500, delta: 120, winrate: 55 },
      { name: 'ClimberKing', current_absolute_lp: 2900, delta: 547, winrate: 68 },
      { name: 'MidPack', current_absolute_lp: 3100, delta: 310, winrate: 60 },
    ];

    const byDelta = sortPlayersByScoringMode(sample, 'lp_delta');
    assert.equal(byDelta[0]?.name, 'ClimberKing');
    assert.equal(byDelta[1]?.name, 'MidPack');
    assert.equal(byDelta[2]?.name, 'HighEloSlow');

    const byElo = sortPlayersByScoringMode(sample, 'absolute_elo');
    assert.equal(byElo[0]?.name, 'HighEloSlow');
    assert.equal(byElo[1]?.name, 'MidPack');
    assert.equal(byElo[2]?.name, 'ClimberKing');
  });

  it('matches #1 leader between Home directory and lobby leaderboard for Reto Streamers Cono Sur', () => {
    const directory = getDemoLobbyDirectory();
    const streamers = directory.find((l) => l.id === DEMO_STREAMERS_LOBBY_ID);
    assert.ok(streamers && streamers.leader);
    assert.equal(streamers.scoring_mode, 'lp_delta');

    const lobbyPlayers = sortPlayersByScoringMode(
      getDemoLobbyPlayers(DEMO_STREAMERS_LOBBY_ID),
      streamers.scoring_mode,
    );
    assert.equal(streamers.leader.game_name, lobbyPlayers[0]?.game_name);
    assert.equal(streamers.leader.delta, lobbyPlayers[0]?.delta);

    // Ensure all demo leaders use modern Data Dragon artwork (no starter 0-29 helmets)
    for (const room of directory) {
      assert.ok((room.leader?.profile_icon_id ?? 0) >= 100, `${room.id} leader must use modern icon`);
    }

    const climbers = getGlobalTopClimbers(directory, 3);
    assert.equal(climbers.length, 3);
    assert.ok(climbers[0].delta >= climbers[1].delta);
    assert.ok(climbers[1].delta >= climbers[2].delta);
  });

  it('formats Discord summary cleanly for both ES and EN', () => {
    const players = getDemoLobbyPlayers(DEMO_STREAMERS_LOBBY_ID);
    const esText = buildDiscordSummaryText({
      lobbyName: 'Reto Streamers Cono Sur',
      scoringMode: 'lp_delta',
      remainingDays: 9,
      players,
      lobbyUrl: 'https://soloqrace.vercel.app/lobbies/demo-streamers-cup',
      lang: 'es',
    });
    assert.ok(esText.includes('Reto Streamers Cono Sur'));
    assert.ok(esText.includes('9d restantes'));
    assert.ok(esText.includes('1. **'));

    const enText = buildDiscordSummaryText({
      lobbyName: 'Reto Streamers Cono Sur',
      scoringMode: 'lp_delta',
      remainingDays: 9,
      players,
      lobbyUrl: 'https://soloqrace.vercel.app/lobbies/demo-streamers-cup',
      lang: 'en',
    });
    assert.ok(enText.includes('9d left'));
    assert.ok(enText.includes('LP Gained'));
  });

  it('generates unambiguous 8-char invite codes, enforces join rate limits, and manages private spectator cookies', () => {
    const code = generateInviteCode();
    assert.equal(code.length, 8);
    assert.match(code, /^[23456789abcdefghjkmnpqrstuvwxyz]{8}$/);

    // Private spectator cookie
    const c1 = appendPrivateLobbyAccess(undefined, 'lobby-a');
    assert.equal(hasPrivateLobbyAccess(c1, 'lobby-a'), true);
    assert.equal(hasPrivateLobbyAccess(c1, 'lobby-b'), false);
    const c2 = appendPrivateLobbyAccess(c1, 'lobby-b');
    assert.equal(hasPrivateLobbyAccess(c2, 'lobby-a'), true);
    assert.equal(hasPrivateLobbyAccess(c2, 'lobby-b'), true);

    // Rate limit (max 6 attempts per 10m window)
    resetJoinRateLimitStore();
    const t0 = 1_800_000_000_000;
    for (let i = 0; i < 6; i++) {
      assert.equal(evaluateJoinRateLimit('ip-test', t0 + i * 1000).allowed, true);
    }
    const blocked = evaluateJoinRateLimit('ip-test', t0 + 7000);
    assert.equal(blocked.allowed, false);
    assert.ok(blocked.retryAfterSeconds > 0);
    // Allowed again after 10 minutes
    assert.equal(evaluateJoinRateLimit('ip-test', t0 + 11 * 60 * 1000).allowed, true);
  });

  it('resolves locale from cookie > Accept-Language > es default and keeps ES/EN keys aligned', () => {
    assert.equal(resolveLocale('en', 'es-CL,es;q=0.9'), 'en');
    assert.equal(resolveLocale('es', 'en-US,en;q=0.9'), 'es');
    assert.equal(resolveLocale(undefined, 'en-US,en;q=0.9,es;q=0.5'), 'en');
    assert.equal(resolveLocale(undefined, 'es-CL,es;q=0.9,en;q=0.8'), 'es');
    assert.equal(resolveLocale(undefined, undefined), 'es');

    assert.deepEqual(Object.keys(DICTIONARY.es), Object.keys(DICTIONARY.en));
  });
});
