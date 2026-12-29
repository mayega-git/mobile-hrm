import React from 'react';

import { Text } from '@/shared/ui/Text';

import { Screen, styles } from './components';

export function MissingResource() {
  return (
    <Screen title="Module">
      <Text style={styles.muted}>Ce module n’existe pas.</Text>
    </Screen>
  );
}
