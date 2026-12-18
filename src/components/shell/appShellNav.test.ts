import { describe, expect, it } from 'vitest';
import { MOBILE_BOTTOM_TABS, NAV_ITEMS, SECTION_BREADCRUMB, SECTION_SHORT_TITLE } from '@/src/components/shell/appShellNav';

describe('appShellNav', () => {
  it('define metadados consistentes para todas as seções navegáveis', () => {
    expect(NAV_ITEMS.length).toBeGreaterThanOrEqual(7);
    expect(MOBILE_BOTTOM_TABS.length).toBe(4);
    for (const item of NAV_ITEMS) {
      expect(SECTION_BREADCRUMB[item.id].length).toBeGreaterThan(0);
      expect(SECTION_SHORT_TITLE[item.id].length).toBeGreaterThan(0);
    }
  });
});
