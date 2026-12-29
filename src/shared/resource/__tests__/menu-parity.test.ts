/// <reference types="node" />
import fs from 'fs';
import path from 'path';

import { findResource, routeFor } from '@/features/registry';
import type { RoleSlug } from '@/shared/lib/roles';

import { MENUS } from '../menu';

const WEB = path.join(__dirname, '../../../../../hrm-frontend/src/shared/lib/sidebar.ts');

/** `href label permission` of every entry of a web sidebar, in order. */
function webEntries(constant: string): string[] {
  const source = fs.readFileSync(WEB, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const block = source.match(new RegExp(`const ${constant}: NavSection\\[\\] = \\[([\\s\\S]*?)\\n\\];`))![1]!;
  return [...block.matchAll(/\{[^{}]*?href: "([^"]+)"[^{}]*?\}/g)].map(([entry, href]) => {
    const label = entry.match(/labelKey: "nav\.([^"]+)"/)![1];
    const permission = entry.match(/\bpermission: "([^"]+)"/)?.[1] ?? '';
    return `${href} ${label} ${permission}`;
  });
}

describe('mobile menu matches the web sidebar', () => {
  it.each([
    ['hr-admin', 'HR_ADMIN_SECTIONS'],
    ['hr-director', 'HR_DIRECTOR_SECTIONS'],
    ['manager', 'MANAGER_SECTIONS'],
    ['doctor', 'DOCTOR_SECTIONS'],
    ['employee', 'EMPLOYEE_SECTIONS'],
  ] as const)('%s', (slug, constant) => {
    const mobile = MENUS[slug]!.flatMap((s) => s.items).map((i) => `${i.href} ${i.label} ${i.permission ?? ''}`);
    expect(mobile).toEqual(webEntries(constant));
  });
});

describe('every menu entry opens an existing screen', () => {
  const APP = path.join(__dirname, '../../../app');
  const exists = (route: string) => {
    const base = path.join(APP, route);
    return [`${base}.tsx`, path.join(base, 'index.tsx')].some((file) => fs.existsSync(file));
  };

  it.each(Object.keys(MENUS) as RoleSlug[])('%s', (slug) => {
    const broken = MENUS[slug]!
      .flatMap((s) => s.items)
      .filter(({ href }) => {
        const route = routeFor(slug, href);
        return route.startsWith('/r/') ? !findResource(route.slice(3)) : !exists(route.split('?')[0]!);
      })
      .map((i) => `${i.href} -> ${routeFor(slug, i.href)}`);
    expect(broken).toEqual([]);
  });
});
