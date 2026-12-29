import * as DocumentPicker from 'expo-document-picker';
import React, { useState } from 'react';
import { Platform, View } from 'react-native';

import { useTx } from '@/shared/i18n/tx';
import { apiRequest } from '@/shared/api/client';
import { PrimaryButton } from '@/shared/ui/Primitives';
import { Text } from '@/shared/ui/Text';
import { colors } from '@/shared/ui/theme';

/** Picks a file, stores it through /api/files/upload and reports the file identifier. */
export function FileField({ value, label, onUploaded }: { value: string; label: string; onUploaded: (id: string) => void }) {
  const tx = useTx();
  const [status, setStatus] = useState<string>('');
  const pick = async () => {
    const picked = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
    const asset = picked.assets?.[0];
    if (picked.canceled || !asset) return;
    setStatus('Envoi…');
    try {
      const form = new FormData();
      if (Platform.OS === 'web' && asset.file) form.append('file', asset.file);
      else form.append('file', { uri: asset.uri, name: asset.name, type: asset.mimeType ?? 'application/octet-stream' } as never);
      const stored = await apiRequest<{ id: string }>('/api/files/upload', { method: 'POST', body: form });
      onUploaded(stored.id);
      setStatus(asset.name);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Envoi impossible.');
    }
  };
  return (
    <View>
      <PrimaryButton label={value ? tx('Remplacer le fichier') : tx('Choisir : {name}', { name: tx(label) })} variant="outline" onPress={() => void pick()} />
      {status ? <Text style={{ color: colors.textSecondary }}>{tx(status)}</Text> : null}
    </View>
  );
}
