import { toRecords, toRow } from '@/features/modules/rows';

describe('module rows', () => {
  it('builds a readable row from a KSM record', () => {
    expect(toRow({ id: '1', actorDisplayName: 'Ada', matricule: 'EMP-1', status: 'ACTIVE' })).toEqual({
      title: 'Ada',
      detail: 'EMP-1 · ACTIVE',
    });
  });

  it('accepts both plain lists and paged payloads', () => {
    expect(toRecords([{ id: 1 }])).toHaveLength(1);
    expect(toRecords({ content: [{ id: 1 }, { id: 2 }] })).toHaveLength(2);
    expect(toRecords(null)).toEqual([]);
  });
});
