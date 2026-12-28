import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  RIOT_PLATFORMS,
  getAccountClusterForPlatform,
  getMatchClusterForPlatform,
  getOpGgProfileUrl,
  getUGgProfileUrl,
  inferPlatformFromTag,
  normalizePlatform,
  type RiotPlatform,
} from '@/lib/riot-regions';
import {
  getPlayerFullData,
  getPlayerRecentMatchesWithMeta,
  getRouteByTag,
  isAllowedRiotUrl,
  resetHostRateLimits,
} from '@/lib/riot-api';
import { resetRiotApiKeyInvalidFlag } from '@/lib/demo-mode';
import {
  MAX_LOBBY_PLAYERS,
  clampMaxPlayers,
  parseAndValidateRiotIdList,
} from '@/lib/lobby-validation';

describe('Riot regional routing & platform mapping', () => {
  it('maps all 14 official LoL platforms and splits SEA account-v1 (asia) vs match-v5 (sea)', () => {
    assert.equal(RIOT_PLATFORMS.length, 14);

    for (const seaPlat of ['oc1', 'sg2', 'tw2', 'vn2'] as const) {
      assert.equal(getAccountClusterForPlatform(seaPlat), 'asia');
      assert.equal(getMatchClusterForPlatform(seaPlat), 'sea');
    }

    for (const asiaPlat of ['kr', 'jp1'] as const) {
      assert.equal(getAccountClusterForPlatform(asiaPlat), 'asia');
      assert.equal(getMatchClusterForPlatform(asiaPlat), 'asia');
    }

    for (const amPlat of ['la2', 'la1', 'na1', 'br1'] as const) {
      assert.equal(getAccountClusterForPlatform(amPlat), 'americas');
      assert.equal(getMatchClusterForPlatform(amPlat), 'americas');
    }

    for (const euPlat of ['euw1', 'eun1', 'tr1', 'ru'] as const) {
      assert.equal(getAccountClusterForPlatform(euPlat), 'europe');
      assert.equal(getMatchClusterForPlatform(euPlat), 'europe');
    }
  });

  it('prevents custom tags like #RVN from misrouting to vn2/sea', () => {
    assert.equal(inferPlatformFromTag('RVN'), 'la2');
    assert.equal(getRouteByTag('RVN').platform, 'la2');
    assert.equal(getRouteByTag('RVN').accountRegion, 'americas');
    assert.equal(getRouteByTag('RVN', 'na1').platform, 'na1');
    assert.equal(getRouteByTag('RVN', 'oc1').accountRegion, 'asia');
    assert.equal(getRouteByTag('RVN', 'oc1').matchRegion, 'sea');
  });

  it('validates outgoing Riot URLs with allowlist and blocks account-v1 on sea host', () => {
    assert.equal(
      isAllowedRiotUrl('https://sea.api.riotgames.com/riot/account/v1/accounts/by-riot-id/Viper/RVN'),
      false,
    );
    assert.equal(
      isAllowedRiotUrl('https://asia.api.riotgames.com/riot/account/v1/accounts/by-riot-id/Viper/RVN'),
      true,
    );
    assert.equal(
      isAllowedRiotUrl('https://sea.api.riotgames.com/lol/match/v5/matches/by-puuid/abc/ids?start=0&count=5'),
      true,
    );
    assert.equal(
      isAllowedRiotUrl('https://invalid.api.riotgames.com/lol/summoner/v4/summoners/by-puuid/abc'),
      false,
    );
  });

  it('routes oc1, sg2, vn2, na1, la2, euw1, and kr to exact Riot hosts per endpoint', async () => {
    const prevDemo = process.env.NEXT_PUBLIC_DEMO_MODE;
    const prevKey = process.env.RIOT_API_KEY;
    delete process.env.NEXT_PUBLIC_DEMO_MODE;
    process.env.RIOT_API_KEY = 'RGAPI-unit-test-routing-key';
    resetRiotApiKeyInvalidFlag();
    resetHostRateLimits();

    const cases: Array<{
      platform: RiotPlatform;
      accountHost: string;
      matchHost: string;
    }> = [
      { platform: 'oc1', accountHost: 'asia.api.riotgames.com', matchHost: 'sea.api.riotgames.com' },
      { platform: 'sg2', accountHost: 'asia.api.riotgames.com', matchHost: 'sea.api.riotgames.com' },
      { platform: 'vn2', accountHost: 'asia.api.riotgames.com', matchHost: 'sea.api.riotgames.com' },
      { platform: 'na1', accountHost: 'americas.api.riotgames.com', matchHost: 'americas.api.riotgames.com' },
      { platform: 'la2', accountHost: 'americas.api.riotgames.com', matchHost: 'americas.api.riotgames.com' },
      { platform: 'euw1', accountHost: 'europe.api.riotgames.com', matchHost: 'europe.api.riotgames.com' },
      { platform: 'kr', accountHost: 'asia.api.riotgames.com', matchHost: 'asia.api.riotgames.com' },
    ];

    const origFetch = globalThis.fetch;

    try {
      for (const tc of cases) {
        const seenUrls: string[] = [];
        globalThis.fetch = (async (url: string | URL | Request) => {
          const u = String(url);
          seenUrls.push(u);
          if (u.includes('/riot/account/v1/')) {
            return new Response(
              JSON.stringify({ puuid: `puuid-${tc.platform}`, gameName: 'TestPlayer', tagLine: 'RVN' }),
              { status: 200 },
            );
          }
          if (u.includes('/lol/summoner/v4/')) {
            return new Response(JSON.stringify({ profileIconId: 29 }), { status: 200 });
          }
          if (u.includes('/lol/league/v4/')) {
            return new Response(
              JSON.stringify([
                { queueType: 'RANKED_SOLO_5x5', tier: 'MASTER', rank: 'I', leaguePoints: 210, wins: 30, losses: 20 },
              ]),
              { status: 200 },
            );
          }
          if (u.includes('/lol/match/v5/matches/by-puuid/')) {
            return new Response(JSON.stringify([]), { status: 200 });
          }
          return new Response('Not found', { status: 404 });
        }) as typeof fetch;

        const player = await getPlayerFullData('TestPlayer', 'RVN', tc.platform);
        assert.equal(player.platform, tc.platform);
        await getPlayerRecentMatchesWithMeta(`puuid-${tc.platform}`, 'RVN', tc.platform);

        assert.ok(
          seenUrls.some((u) => u.startsWith(`https://${tc.accountHost}/riot/account/v1/`)),
          `${tc.platform} account-v1 must hit ${tc.accountHost}`,
        );
        assert.ok(
          seenUrls.every((u) => !u.startsWith('https://sea.api.riotgames.com/riot/account/v1/')),
          'account-v1 must never hit sea.api.riotgames.com',
        );
        assert.ok(
          seenUrls.some((u) => u.startsWith(`https://${tc.platform}.api.riotgames.com/lol/summoner/v4/`)),
          `${tc.platform} summoner-v4 must hit ${tc.platform}.api.riotgames.com`,
        );
        assert.ok(
          seenUrls.some((u) => u.startsWith(`https://${tc.platform}.api.riotgames.com/lol/league/v4/`)),
          `${tc.platform} league-v4 must hit ${tc.platform}.api.riotgames.com`,
        );
        assert.ok(
          seenUrls.some((u) => u.startsWith(`https://${tc.matchHost}/lol/match/v5/`)),
          `${tc.platform} match-v5 must hit ${tc.matchHost}`,
        );
      }
    } finally {
      globalThis.fetch = origFetch;
      if (prevDemo === undefined) delete process.env.NEXT_PUBLIC_DEMO_MODE;
      else process.env.NEXT_PUBLIC_DEMO_MODE = prevDemo;
      if (prevKey === undefined) delete process.env.RIOT_API_KEY;
      else process.env.RIOT_API_KEY = prevKey;
    }
  });

  it('builds dynamic OP.GG and U.GG URLs per player region', () => {
    assert.equal(getOpGgProfileUrl('la2', 'Kiefer', 'LASS'), 'https://www.op.gg/summoners/las/Kiefer-LASS');
    assert.equal(getUGgProfileUrl('la2', 'Kiefer', 'LASS'), 'https://u.gg/lol/profile/la2/Kiefer-LASS/overview');
    assert.equal(getOpGgProfileUrl('na1', 'Viper', 'RVN'), 'https://www.op.gg/summoners/na/Viper-RVN');
    assert.equal(getUGgProfileUrl('na1', 'Viper', 'RVN'), 'https://u.gg/lol/profile/na1/Viper-RVN/overview');
    assert.equal(getOpGgProfileUrl('euw1', 'Kaori', 'EUW33'), 'https://www.op.gg/summoners/euw/Kaori-EUW33');
    assert.equal(getUGgProfileUrl('euw1', 'Kaori', 'EUW33'), 'https://u.gg/lol/profile/euw1/Kaori-EUW33/overview');
    assert.equal(getOpGgProfileUrl('kr', 'Faker', 'KR1'), 'https://www.op.gg/summoners/kr/Faker-KR1');
    assert.equal(getOpGgProfileUrl('oc1', 'Test', 'OCE'), 'https://www.op.gg/summoners/oce/Test-OCE');
    assert.equal(getOpGgProfileUrl('sg2', 'Test', 'SG'), 'https://www.op.gg/summoners/sg/Test-SG');
    assert.equal(getUGgProfileUrl('sg2', 'Test', 'SG'), 'https://u.gg/lol/profile/sg2/Test-SG/overview');
    assert.equal(getOpGgProfileUrl('vn2', 'Test', 'VN'), 'https://www.op.gg/summoners/vn/Test-VN');
    assert.equal(normalizePlatform('SEA'), 'sg2');
  });

  it('parses per-line region overrides and rejects unknown servers', () => {
    const parsed = parseAndValidateRiotIdList(
      'Viper#RVN\nKaori#EUW33 @EUW\nFaker#Hide | KR\nOceGuy#0001 @OCE',
      10,
      'na1',
    );
    assert.equal(parsed.valid, true);
    if (parsed.valid) {
      assert.deepEqual(
        parsed.players.map((p) => [p.raw, p.platform]),
        [
          ['Viper#RVN', 'na1'],
          ['Kaori#EUW33', 'euw1'],
          ['Faker#Hide', 'kr'],
          ['OceGuy#0001', 'oc1'],
        ],
      );
    }

    const badRegion = parseAndValidateRiotIdList('Player#123 @MARS', 10, 'la2');
    assert.equal(badRegion.valid, false);
  });

  it('exposes clean human-friendly server codes and enforces 20-player MVP cap', () => {
    const expectedCodes = [
      'LAS', 'LAN', 'NA', 'BR', 'EUW', 'EUNE', 'TR', 'RU', 'KR', 'JP', 'OCE', 'SEA', 'TW', 'VN',
    ];
    assert.deepEqual(
      RIOT_PLATFORMS.map((p) => p.code),
      expectedCodes,
    );
    assert.equal(MAX_LOBBY_PLAYERS, 20);
    assert.equal(clampMaxPlayers(50), 20);
    assert.equal(clampMaxPlayers(10), 10);
  });
});
