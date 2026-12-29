import React, { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { apiDownload } from '@/shared/api/client';
import { pickSaveFolder, previewFile, shareFile, type AppFile } from '@/shared/files/files';
import { useTx } from '@/shared/i18n/tx';
import type { FileRef } from '@/shared/resource/types';
import { PrimaryButton } from '@/shared/ui/Primitives';
import { Text } from '@/shared/ui/Text';
import { colors, spacing } from '@/shared/ui/theme';

/** Uploaded files may be PDF or pictures: the first bytes tell which. */
export function sniff(content: Uint8Array): { mimeType: string; extension: string } {
  if (content[0] === 0x89 && content[1] === 0x50) return { mimeType: 'image/png', extension: 'png' };
  if (content[0] === 0xff && content[1] === 0xd8) return { mimeType: 'image/jpeg', extension: 'jpg' };
  if (content[0] === 0x25 && content[1] === 0x50) return { mimeType: 'application/pdf', extension: 'pdf' };
  return { mimeType: 'application/octet-stream', extension: 'bin' };
}

export async function loadFile(ref: FileRef): Promise<AppFile> {
  const created = ref.create ? await ref.create() : null;
  const fileId = created?.fileId ?? ref.fileId;
  const path = ref.path ?? (fileId ? `/api/files/${encodeURIComponent(fileId)}` : null);
  if (!path) throw new Error('Ce document n’a pas de fichier.');
  const content = await apiDownload(path);
  const { mimeType, extension } = sniff(content);
  const name = created?.fileName || (/\.\w{2,4}$/.test(ref.name) ? ref.name : `${ref.name}.${extension}`);
  return { name, mimeType, content };
}

const ACTIONS = [
  ['view', 'Ouvrir'],
  ['save', 'Télécharger'],
  ['share', 'Partager'],
] as const;

/** Open, save and share one file. */
export function FileActions({ file, testID }: { file: FileRef; testID: string }) {
  const tx = useTx();
  const cached = useRef<AppFile | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; failed: boolean } | null>(null);

  const run = async (key: (typeof ACTIONS)[number][0]) => {
    setBusy(true);
    setMessage(null);
    try {
      // Folder first: nothing is fetched when the user gives up.
      const write = key === 'save' ? await pickSaveFolder() : null;
      if (key === 'save' && !write) return;
      const loaded = (cached.current ??= await loadFile(file));
      if (write) {
        await write(loaded);
        setMessage({ text: tx('Fichier enregistré : {name}', { name: loaded.name }), failed: false });
      } else if (key === 'view') await previewFile(loaded);
      else await shareFile(loaded);
    } catch (error) {
      setMessage({ text: tx(error instanceof Error ? error.message : 'Erreur inconnue.'), failed: true });
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.gap} testID={testID}>
      <Text style={styles.label}>{tx(file.label)}</Text>
      <View style={styles.row}>
        {ACTIONS.map(([key, label]) => (
          <View key={key} style={styles.cell}>
            <PrimaryButton testID={`${testID}-${key}`} label={tx(label)} variant="outline" disabled={busy} onPress={() => void run(key)} />
          </View>
        ))}
      </View>
      {busy ? <Text style={styles.muted}>{tx('Préparation du document…')}</Text> : null}
      {message ? (
        <Text accessibilityRole={message.failed ? 'alert' : undefined} style={message.failed ? styles.error : styles.muted}>
          {message.text}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  gap: { gap: spacing.xs },
  row: { flexDirection: 'row', gap: spacing.sm },
  cell: { flex: 1 },
  label: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
  muted: { fontSize: 13, color: colors.textSecondary },
  error: { fontSize: 14, color: colors.dangerText },
});
