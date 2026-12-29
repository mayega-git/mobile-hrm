import { translateShown } from '@/shared/i18n/tx';

describe('English display', () => {
  it('leaves French untouched', () => {
    expect(translateShown('fr', 'Aucune demande.')).toBe('Aucune demande.');
  });

  it('translates phrases, filled sentences and joined parts', () => {
    expect(translateShown('en', 'Aucune demande.')).toBe('No request.');
    expect(translateShown('en', 'Profil complété à 50 %')).toBe('Profile 50% complete');
    expect(translateShown('en', 'Périodique · Annuel')).toBe('Periodic · Annual');
  });

  it('keeps data it does not know', () => {
    expect(translateShown('en', 'Ngono Sandrine')).toBe('Ngono Sandrine');
  });
});
