import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { apiRequest } from '@/shared/api/client';
import { translate, useTx, type Tx } from '@/shared/i18n/tx';
import { Calendar } from '@/shared/ui/Calendar';
import { FileField } from '@/shared/ui/FileField';
import { PrimaryButton, SheetModal } from '@/shared/ui/Primitives';
import { Text, TextInput } from '@/shared/ui/Text';
import { colors, radius, spacing, TOUCH_TARGET_MIN } from '@/shared/ui/theme';

const errorText = (error: unknown) => (error instanceof Error ? error.message : 'Erreur inconnue.');

type Row = Record<string, unknown>;

export type Option = { value: string; label: string };

export type Field = {
  key: string;
  label: string;
  type?: 'text' | 'number' | 'date' | 'month' | 'multiline' | 'secret' | 'file' | 'multi';
  options?: readonly Option[];
  /** Options read from the server when the form opens. */
  source?: { path: string; option: (row: Record<string, never>) => Option; rows?: (data: never) => Record<string, never>[] };
  /** Live note computed from the other values, shown under the field. */
  hint?: (values: Record<string, string>) => string | null;
  required?: boolean;
  initial?: string;
};

export type Values = Record<string, string>;

const untranslated: Tx = (source, values) => translate('fr', source, values);

const PATTERNS = { date: /^\d{4}-\d{2}-\d{2}$/, month: /^\d{4}-\d{2}$/ };

/** Returns the first problem, or null when the values can be sent. */
export function validate(fields: readonly Field[], values: Values, tx: Tx = untranslated): string | null {
  for (const field of fields) {
    const value = (values[field.key] ?? '').trim();
    if (!value) {
      if (field.required) return tx('{field} : champ obligatoire.', { field: tx(field.label) });
      continue;
    }
    if (field.type === 'number' && !Number.isFinite(Number(value))) return tx('{field} : nombre attendu.', { field: tx(field.label) });
    if (field.type === 'date' && !PATTERNS.date.test(value)) return tx('{field} : format AAAA-MM-JJ.', { field: tx(field.label) });
    if (field.type === 'month' && !PATTERNS.month.test(value)) return tx('{field} : format AAAA-MM.', { field: tx(field.label) });
  }
  return null;
}

/** Drops empty fields and converts numbers. Secrets are sent exactly as typed. */
export function toBody(fields: readonly Field[], values: Values): Row {
  const body: Row = {};
  for (const field of fields) {
    const value = field.type === 'secret' ? values[field.key] : values[field.key]?.trim();
    if (value) body[field.key] = field.type === 'number' ? Number(value) : field.type === 'multi' ? value.split(',') : value;
  }
  return body;
}

type FormProps = {
  fields: readonly Field[];
  submitLabel?: string;
  onClose: () => void;
  onSubmit: (values: Values) => Promise<unknown>;
};

export function FormSheet({ visible, title, ...form }: FormProps & { visible: boolean; title: string }) {
  return (
    <SheetModal visible={visible} title={title} onClose={form.onClose}>
      {visible ? <Form {...form} /> : null}
    </SheetModal>
  );
}

/** The form alone, for screens that show it as a page. */
export function Form({ fields, submitLabel = 'Enregistrer', onClose, onSubmit }: FormProps) {
  const tx = useTx();
  const [values, setValues] = useState<Values>(() =>
    Object.fromEntries(fields.map((f) => [f.key, f.initial ?? ''])),
  );
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (key: string, value: string) => setValues((prev) => ({ ...prev, [key]: value }));
  const [loaded, setLoaded] = useState<Record<string, readonly Option[]>>({});
  useEffect(() => {
    let alive = true;
    for (const { key, source } of fields) {
      if (!source) continue;
      apiRequest<never>(source.path).then(
        (data) => alive && setLoaded((prev) => ({ ...prev, [key]: (source.rows ? source.rows(data) : (data as Record<string, never>[])).map(source.option) })),
        () => undefined,
      );
    }
    return () => {
      alive = false;
    };
    // The fields of an open form do not change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = async () => {
    const problem = validate(fields, values, tx);
    if (problem) return setError(problem);
    setError(null);
    setBusy(true);
    try {
      await onSubmit(values);
      onClose();
    } catch (failure) {
      setError(tx(errorText(failure)));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.gap}>
      {fields.map((field) => (
        <View key={field.key} style={styles.field}>
          <Text style={styles.label}>
            {tx(field.label)}
            {field.required ? ' *' : ''}
          </Text>
          {field.type === 'file' ? (
            <FileField value={values[field.key] ?? ''} label={field.label} onUploaded={(id) => set(field.key, id)} />
          ) : field.type === 'multi' ? (
            <View style={styles.options}>
              {(field.options ?? []).map((option) => {
                const picked = (values[field.key] ?? '').split(',').filter(Boolean);
                const selected = picked.includes(option.value);
                return (
                  <Pressable
                    key={option.value}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: selected }}
                    testID={`option-${field.key}-${option.value}`}
                    onPress={() =>
                      set(field.key, (selected ? picked.filter((v) => v !== option.value) : [...picked, option.value]).join(','))
                    }
                    style={[styles.option, selected && styles.optionSelected]}>
                    <Text style={[styles.optionText, selected && styles.optionTextSelected]}>{tx(option.label)}</Text>
                  </Pressable>
                );
              })}
            </View>
          ) : field.options || field.source ? (
            <View style={styles.options}>
              {(field.options ?? loaded[field.key] ?? []).map((option) => {
                const selected = values[field.key] === option.value;
                return (
                  <Pressable
                    key={option.value}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    testID={`option-${field.key}-${option.value}`}
                    onPress={() => set(field.key, option.value)}
                    style={[styles.option, selected && styles.optionSelected]}>
                    <Text style={[styles.optionText, selected && styles.optionTextSelected]}>{tx(option.label)}</Text>
                  </Pressable>
                );
              })}
              {(field.options ?? loaded[field.key] ?? []).length === 0 ? <Text style={styles.none}>{tx('Aucun choix disponible.')}</Text> : null}
            </View>
          ) : (
            <TextInput
              testID={`field-${field.key}`}
              accessibilityLabel={tx(field.label)}
              value={values[field.key]}
              onChangeText={(value: string) => set(field.key, value)}
              keyboardType={field.type === 'number' ? 'numeric' : 'default'}
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry={field.type === 'secret'}
              multiline={field.type === 'multiline'}
              placeholder={field.type === 'date' ? tx('AAAA-MM-JJ') : field.type === 'month' ? tx('AAAA-MM') : undefined}
              style={[styles.input, field.type === 'multiline' && styles.multiline]}
            />
          )}
          {field.hint?.(values) ? <Text style={styles.none}>{tx(field.hint(values)!)}</Text> : null}
          {field.type === 'date' ? <Calendar value={values[field.key] ?? ''} onSelect={(date) => set(field.key, date)} /> : null}
        </View>
      ))}
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
      <PrimaryButton
        testID="form-submit"
        label={tx(busy ? 'Envoi…' : submitLabel)}
        disabled={busy}
        onPress={() => void submit()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  gap: { gap: spacing.md },
  none: { fontSize: 13, color: colors.textSecondary },
  error: { fontSize: 14, color: colors.dangerText },
  field: { gap: spacing.xs },
  label: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
  input: {
    minHeight: TOUCH_TARGET_MIN,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    color: colors.textPrimary,
  },
  multiline: { minHeight: 120, textAlignVertical: 'top', paddingTop: spacing.sm },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  option: {
    minHeight: TOUCH_TARGET_MIN,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
  },
  optionSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  optionText: { fontSize: 14, color: colors.textPrimary },
  optionTextSelected: { color: '#FFFFFF', fontWeight: '600' },
});
