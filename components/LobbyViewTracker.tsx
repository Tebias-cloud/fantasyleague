'use client';

import { useEffect } from 'react';

interface LobbyViewTrackerProps {
  lobbyId: string;
}

/**
 * Fires a single client-side POST after mount so Next.js <Link> prefetches
 * and F5 reloads (deduped via HttpOnly cookie) never inflate lobby views.
 */
export default function LobbyViewTracker({ lobbyId }: LobbyViewTrackerProps) {
  useEffect(() => {
    if (!lobbyId) return;
    const controller = new AbortController();

    fetch(`/api/lobbies/${encodeURIComponent(lobbyId)}/view`, {
      method: 'POST',
      credentials: 'same-origin',
      signal: controller.signal,
    }).catch(() => {
      // Non-blocking telemetry
    });

    return () => {
      controller.abort();
    };
  }, [lobbyId]);

  return null;
}
