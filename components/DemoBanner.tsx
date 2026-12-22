import { getDemoModeInfo } from '@/lib/demo-mode';
import { DemoBannerBar } from '@/components/DemoBannerBar';

/**
 * Global Server Component banner: only renders when Demo / Fallback mode is active.
 */
export default function DemoBanner() {
  const { isDemo, reason } = getDemoModeInfo();
  if (!isDemo) return null;

  return <DemoBannerBar reason={reason} />;
}
