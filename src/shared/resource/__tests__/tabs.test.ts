/// <reference types="node" />
import fs from 'fs';
import path from 'path';

import type { RoleSlug } from '@/shared/lib/roles';

import { MENUS } from '../menu';
import { HIDDEN_TABS, ROLE_TABS } from '../tabs';

const APP = path.join(__dirname, '../../../app');
const ROLES: RoleSlug[] = ['employee', 'manager', 'doctor', 'hr-admin', 'hr-director'];

describe.each(ROLES)('bottom bar of %s', (slug) => {
  const tabs = ROLE_TABS[slug] ?? [];
  const web = MENUS[slug]!.flatMap((s) => s.items);

  it('has at most five entries, the last one for the rest', () => {
    expect(tabs.length).toBeGreaterThan(2);
    expect(tabs.length).toBeLessThanOrEqual(5);
    expect(tabs[tabs.length - 1]!.href).toBeUndefined();
  });

  it('takes the other entries, labels and order from the web sidebar', () => {
    const picked = tabs.slice(0, -1);
    const positions = picked.map((tab) => web.findIndex((i) => i.href === tab.href && i.label === tab.label));
    expect(positions).not.toContain(-1);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });

  it('shows no screen of its folder that is not declared', () => {
    const files = fs.readdirSync(path.join(APP, `(${slug})`)).filter((f) => f !== '_layout.tsx');
    expect(files.map((f) => f.replace('.tsx', '')).sort()).toEqual(
      [...tabs.map((t) => t.name), ...(HIDDEN_TABS[slug] ?? [])].sort(),
    );
  });
});
