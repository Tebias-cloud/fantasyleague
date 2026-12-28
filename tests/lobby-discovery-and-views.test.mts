import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEMO_LAS_LOBBY_ID,
  DEMO_ROAD_TO_MASTER_ID,
  DEMO_SHOWCASE_LOBBY_ID,
  DEMO_STREAMERS_LOBBY_ID,
  getDemoLobbyDirectory,
} from '@/lib/demo-data';
import {
  filterAndSortLobbies,
  formatCompactViews,
  getTierDotColor,
} from '@/lib/lobby-directory';
import { getChampionSplashUrl } from '@/lib/ddragon';
import {
  MAX_TRACKED_LOBBIES,
  VIEW_DEDUP_WINDOW_MS,
  evaluateLobbyViewDedup,
  parseViewedCookie,
  resetDemoLobbyViewIncrements,
} from '@/lib/lobby-views';

describe('Lobby discovery search, sorting & views deduplication', () => {
  it('populates 4 clean public showcase lobbies without Demo/Exhibición labels', () => {
    resetDemoLobbyViewIncrements();
    const lobbies = getDemoLobbyDirectory();
    assert.equal(lobbies.length, 4);

    for (const lobby of lobbies) {
      assert.ok(lobby.views_count > 0, `${lobby.id} should have realistic views_count`);
      assert.ok(lobby.player_count >= 5, `${lobby.id} should have players`);
      assert.ok(lobby.leader !== null, `${lobby.id} should expose a leader`);
      assert.equal(typeof lobby.leader?.profile_icon_id, 'number');
      assert.equal(lobby.top_players.length, 3, `${lobby.id} should expose top 3 avatars`);
      assert.equal(/demo|exhibici/i.test(lobby.name), false, `Name should not contain demo label: ${lobby.name}`);
    }

    assert.equal(getTierDotColor('CHALLENGER'), '#F4D06F');
    assert.equal(
      getChampionSplashUrl('Ahri', 0),
      'https://ddragon.leagueoflegends.com/cdn/img/champion/splash/Ahri_0.jpg',
    );
  });

  it('sorts lobbies by Más visitadas (default), Más recientes, and Más jugadores', () => {
    resetDemoLobbyViewIncrements();
    const lobbies = getDemoLobbyDirectory();

    const byViews = filterAndSortLobbies(lobbies, '', 'views');
    assert.deepEqual(
      byViews.map((l) => l.id),
      [
        DEMO_STREAMERS_LOBBY_ID,
        DEMO_SHOWCASE_LOBBY_ID,
        DEMO_LAS_LOBBY_ID,
        DEMO_ROAD_TO_MASTER_ID,
      ],
    );

    const byPlayers = filterAndSortLobbies(lobbies, '', 'players');
    assert.equal(byPlayers[0]?.id, DEMO_ROAD_TO_MASTER_ID);
    assert.equal(byPlayers[0]?.player_count, 10);

    const byRecent = filterAndSortLobbies(lobbies, '', 'recent');
    assert.equal(byRecent[0]?.id, DEMO_STREAMERS_LOBBY_ID);
  });

  it('filters lobbies live by room name or participant Riot ID', () => {
    const lobbies = getDemoLobbyDirectory();

    const byName = filterAndSortLobbies(lobbies, 'tryhards', 'views');
    assert.deepEqual(byName.map((l) => l.id), [DEMO_LAS_LOBBY_ID]);

    const byParticipant = filterAndSortLobbies(lobbies, 'kaorimid', 'views');
    assert.deepEqual(byParticipant.map((l) => l.id), [DEMO_ROAD_TO_MASTER_ID]);

    const byFullRiotId = filterAndSortLobbies(lobbies, 'kestrelmid#las', 'views');
    assert.deepEqual(byFullRiotId.map((l) => l.id), [DEMO_SHOWCASE_LOBBY_ID]);

    const noMatch = filterAndSortLobbies(lobbies, 'jugador-inexistente-xyz', 'views');
    assert.equal(noMatch.length, 0);
  });

  it('formats compact view counts cleanly', () => {
    assert.equal(formatCompactViews(640), '640');
    assert.equal(formatCompactViews(1000), '1k');
    assert.equal(formatCompactViews(1420), '1.4k');
    assert.equal(formatCompactViews(2180), '2.2k');
  });

  it('deduplicates views within 30 minutes via sr_viewed cookie and expires after window', () => {
    const t0 = 1_800_000_000_000;

    // First visit counts
    const first = evaluateLobbyViewDedup(undefined, DEMO_SHOWCASE_LOBBY_ID, t0);
    assert.equal(first.shouldCount, true);
    assert.ok(first.nextCookieValue.includes(DEMO_SHOWCASE_LOBBY_ID));

    // Reload 5 minutes later does NOT count (anti-F5)
    const reload = evaluateLobbyViewDedup(first.nextCookieValue, DEMO_SHOWCASE_LOBBY_ID, t0 + 5 * 60_000);
    assert.equal(reload.shouldCount, false);

    // Different lobby DOES count while retaining the first entry
    const other = evaluateLobbyViewDedup(reload.nextCookieValue, DEMO_LAS_LOBBY_ID, t0 + 6 * 60_000);
    assert.equal(other.shouldCount, true);
    const parsed = parseViewedCookie(other.nextCookieValue, t0 + 6 * 60_000);
    assert.equal(parsed.size, 2);

    // After 31 minutes, revisiting counts again and prunes expired entries
    const afterWindow = evaluateLobbyViewDedup(
      other.nextCookieValue,
      DEMO_SHOWCASE_LOBBY_ID,
      t0 + VIEW_DEDUP_WINDOW_MS + 60_000,
    );
    assert.equal(afterWindow.shouldCount, true);

    // Cookie stays bounded to MAX_TRACKED_LOBBIES
    let cookie = '';
    for (let i = 0; i < MAX_TRACKED_LOBBIES + 10; i++) {
      const res = evaluateLobbyViewDedup(cookie, `lobby-${i}`, t0 + i * 1_000);
      cookie = res.nextCookieValue;
    }
    assert.equal(parseViewedCookie(cookie, t0 + 50_000).size, MAX_TRACKED_LOBBIES);
  });
});
