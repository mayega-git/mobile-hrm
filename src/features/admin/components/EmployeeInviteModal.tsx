import * as Linking from 'expo-linking';
import React, { useState } from 'react';
import {
  StyleSheet,
  View,
} from 'react-native';

import { publicEnv } from '@/shared/lib/env';
import { getRoleDisplayLabel } from '@/shared/lib/roles';
import { useAllActorsData } from '@/shared/mock/all-actors-store';
import {
  ALLOWED_INVITE_BUSINESS_ROLES,
  type InviteRequestedRole,
} from '@/shared/mock/invitations-mock';
import { Badge } from '@/shared/ui/Badge';
import { InfoRow, PillTabs, PrimaryButton, SheetModal, WhiteCard } from '@/shared/ui/Primitives';
import { colors, radius, spacing, TOUCH_TARGET_MIN } from '@/shared/ui/theme';
import { Text, TextInput } from '@/shared/ui/Text';

/**
 * Formulaire d'invitation d'employe en 4 etapes logiques (aligne sur `employee-create-form.tsx`).
 * Ne cree plus de compte directement : soumet une demande `PENDING_ADMIN_VALIDATION`.
 */
export function EmployeeInviteModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { initiateEmployeeInvitation } = useAllActorsData();

  const [firstName, setFirstName] = useState('Marc');
  const [lastName, setLastName] = useState('Kouam');
  const [email, setEmail] = useState('marc.kouam@yowauth.cm');
  const [phoneNumber, setPhoneNumber] = useState('+237 6 99 33 11 22');
  const [numCnps, setNumCnps] = useState('CNPS-CM-994510');
  const [hireDate, setHireDate] = useState('2027-01-15');
  const [departmentCode, setDepartmentCode] = useState('Commercial');
  const [jobTitle, setJobTitle] = useState('Conseiller commercial');
  const [categorie, setCategorie] = useState('7');
  const [echelon, setEchelon] = useState('B');
  const [requestedRoleCode, setRequestedRoleCode] = useState<InviteRequestedRole>('EMPLOYEE_ONLY');
  const [paymentChannel, setPaymentChannel] = useState<'BANK_TRANSFER' | 'MOBILE_MONEY' | 'CASH'>(
    'MOBILE_MONEY',
  );
  const [iban, setIban] = useState('');
  const [mobileOperator, setMobileOperator] = useState<'MTN' | 'ORANGE'>('ORANGE');
  const [mobileNumber, setMobileNumber] = useState('+237 6 99 33 11 22');

  const [feedback, setFeedback] = useState<{
    ok: boolean;
    errorCode?: string;
    message: string;
    email?: string;
  } | null>(null);

  const submit = () => {
    const res = initiateEmployeeInvitation({
      firstName,
      lastName,
      email,
      phoneNumber,
      numCnps,
      hireDate,
      departmentCode,
      jobTitle,
      categorie: Number(categorie) || 7,
      echelon,
      requestedRoleCode: requestedRoleCode === 'EMPLOYEE_ONLY' ? null : requestedRoleCode,
      paymentChannel,
      iban: paymentChannel === 'BANK_TRANSFER' ? iban : undefined,
      mobileOperator: paymentChannel === 'MOBILE_MONEY' ? mobileOperator : undefined,
      mobileNumber: paymentChannel === 'MOBILE_MONEY' ? mobileNumber : undefined,
    });
    setFeedback(res);
  };

  return (
    <SheetModal visible={visible} title="Inviter un employé" onClose={onClose}>
      <View style={styles.stack}>
        {feedback && !feedback.ok ? (
          <WhiteCard style={styles.errorBanner}>
            <Badge label={feedback.errorCode ?? 'Erreur'} tone="danger" />
            <Text style={styles.errorText}>{feedback.message}</Text>
            {feedback.errorCode === 'EMPLOYEE_ACCOUNT_REQUIRED' ? (
              <PrimaryButton
                label="Ouvrir yowauth pour créer un compte"
                icon="open-outline"
                variant="secondary"
                onPress={() => void Linking.openURL(publicEnv.EXPO_PUBLIC_CREATE_ACCOUNT_URL)}
              />
            ) : null}
          </WhiteCard>
        ) : null}

        {feedback && feedback.ok ? (
          <WhiteCard style={styles.successCard}>
            <Badge label="En attente admin (PENDING_ADMIN_VALIDATION)" tone="warning" />
            <Text style={styles.successTitle}>Demande d invitation soumise</Text>
            <Text style={styles.bannerText}>{feedback.message}</Text>
            <InfoRow label="Collaborateur" value={`${firstName} ${lastName}`} />
            <InfoRow label="Email yowauth" value={email} />
            <InfoRow label="CNPS" value={numCnps} />
            <InfoRow label="Rôle demande" value={getRoleDisplayLabel(requestedRoleCode)} />
            <PrimaryButton
              label="Fermer"
              onPress={() => {
                setFeedback(null);
                onClose();
              }}
            />
          </WhiteCard>
        ) : (
          <>
            <View style={styles.pair}>
              <View style={styles.flexOne}>
                <Text style={styles.label}>Prenom</Text>
                <TextInput value={firstName} onChangeText={setFirstName} style={styles.input} />
              </View>
              <View style={styles.flexOne}>
                <Text style={styles.label}>Nom</Text>
                <TextInput value={lastName} onChangeText={setLastName} style={styles.input} />
              </View>
            </View>

            <Text style={styles.label}>Email du compte yowauth</Text>
            <TextInput
              testID="invite-email-input"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              style={styles.input}
            />

            <Text style={styles.label}>Téléphone</Text>
            <TextInput
              value={phoneNumber}
              onChangeText={setPhoneNumber}
              keyboardType="phone-pad"
              style={styles.input}
            />

            <View style={styles.pair}>
              <View style={styles.flexOne}>
                <Text style={styles.label}>N CNPS *</Text>
                <TextInput
                  testID="invite-cnps-input"
                  value={numCnps}
                  onChangeText={setNumCnps}
                  style={styles.input}
                />
              </View>
              <View style={styles.flexOne}>
                <Text style={styles.label}>Date embauche</Text>
                <TextInput value={hireDate} onChangeText={setHireDate} style={styles.input} />
              </View>
            </View>

            <View style={styles.pair}>
              <View style={styles.flexOne}>
                <Text style={styles.label}>Poste</Text>
                <TextInput value={jobTitle} onChangeText={setJobTitle} style={styles.input} />
              </View>
              <View style={styles.flexOne}>
                <Text style={styles.label}>Cat. / Echelon CCNI</Text>
                <TextInput
                  value={`${categorie}/${echelon}`}
                  onChangeText={(txt) => {
                    const [c, e] = txt.split('/');
                    setCategorie(c ?? '7');
                    if (e) setEchelon(e);
                  }}
                  style={styles.input}
                />
              </View>
            </View>

            <Text style={styles.label}>Département</Text>
            <PillTabs
              variant="dark"
              value={departmentCode}
              onChange={setDepartmentCode}
              options={['Commercial', 'Finance', 'Technique', 'Logistique', 'Ressources Humaines'].map((d) => ({
                id: d,
                label: d,
              }))}
            />

            <Text style={styles.label}>Fonction HRM demandee (max 1)</Text>
            <PillTabs
              variant="dark"
              value={requestedRoleCode}
              onChange={setRequestedRoleCode}
              options={ALLOWED_INVITE_BUSINESS_ROLES.map((code) => ({
                id: code,
                label: getRoleDisplayLabel(code),
              }))}
            />

            <Text style={styles.label}>Canal de paiement</Text>
            <PillTabs
              variant="segmented"
              value={paymentChannel}
              onChange={setPaymentChannel}
              options={[
                { id: 'MOBILE_MONEY', label: 'Mobile Money' },
                { id: 'BANK_TRANSFER', label: 'Virement' },
                { id: 'CASH', label: 'Especes' },
              ]}
            />

            {paymentChannel === 'BANK_TRANSFER' ? (
              <TextInput
                value={iban}
                onChangeText={setIban}
                placeholder="IBAN / RIB"
                style={styles.input}
              />
            ) : paymentChannel === 'MOBILE_MONEY' ? (
              <View style={styles.stackSmall}>
                <PillTabs
                  value={mobileOperator}
                  onChange={setMobileOperator}
                  options={[
                    { id: 'ORANGE', label: 'Orange Money' },
                    { id: 'MTN', label: 'MTN MoMo' },
                  ]}
                />
                <TextInput
                  value={mobileNumber}
                  onChangeText={setMobileNumber}
                  placeholder="+237 6..."
                  style={styles.input}
                />
              </View>
            ) : null}

            <PrimaryButton
              testID="submit-invite-request-btn"
              label="Soumettre la demande d invitation"
              icon="send-outline"
              onPress={submit}
            />
          </>
        )}
      </View>
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  stack: {
    gap: spacing.sm,
  },
  stackSmall: {
    gap: spacing.xs,
  },
  infoBanner: {
    backgroundColor: colors.surfacePeach,
    borderColor: colors.primary,
  },
  rowIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  bannerTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  bannerText: {
    fontSize: 12.5,
    lineHeight: 18,
    color: colors.textSecondary,
  },
  errorBanner: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.dangerText,
  },
  errorText: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.dangerText,
  },
  successCard: {
    borderColor: colors.warningText,
  },
  successTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  pair: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  flexOne: {
    flex: 1,
    gap: 4,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  input: {
    minHeight: TOUCH_TARGET_MIN,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    fontSize: 14,
    color: colors.textPrimary,
  },
});
