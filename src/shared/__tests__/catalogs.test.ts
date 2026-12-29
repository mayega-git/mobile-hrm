import { i18nResources } from '@/shared/i18n';

const keys = (value: unknown, prefix = ''): string[] =>
  value && typeof value === 'object'
    ? Object.entries(value).flatMap(([key, child]) => keys(child, `${prefix}${key}.`))
    : [prefix];

it('keeps the French and English catalogs on the same keys', () => {
  expect(keys(i18nResources.en).sort()).toEqual(keys(i18nResources.fr).sort());
});
