import { useRouter, type Href } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { useSession } from '@/features/auth';
import { logoutFromBff } from '@/shared/api/auth-api';
import { useDataMode } from '@/shared/api/data-mode';
import { useActorHeaderActions } from '@/shared/hooks/use-actor-header-actions';
import { useDemoData } from '@/shared/mock/hrm-demo-data';
import { Badge } from '@/shared/ui/Badge';
import { DataModeSwitchCard } from '@/shared/ui/DataModeSwitchCard';
import {
  BrandHeader,
  InfoRow,
  InitialAvatar,
  PrimaryButton,
  ScreenFrame,
  SheetModal,
  WhiteCard,
} from '@/shared/ui/Primitives';
import { colors, radius, spacing, TOUCH_TARGET_MIN } from '@/shared/ui/theme';
import { Text, TextInput } from '@/shared/ui/Text';

export function EmployeeProfileView() {
  const { i18n } = useTranslation('mobile');
  const router = useRouter();
  const { useMockData, apiBaseUrl } = useDataMode();
  const headerActions = useActorHeaderActions('employee');
  const { setSession } = useSession();
  const { profile, updateProfile } = useDemoData();

  const [editVisible, setEditVisible] = useState(false);
  const [phone, setPhone] = useState(profile.phone);
  const [address, setAddress] = useState(profile.address);
  const [maritalStatus, setMaritalStatus] = useState(profile.maritalStatus);
  const [emergencyName, setEmergencyName] = useState(profile.emergencyName);
  const [emergencyPhone, setEmergencyPhone] = useState(profile.emergencyPhone);

  const currentLang = i18n.language.startsWith('en') ? 'en' : 'fr';

  const saveEdit = () => {
    updateProfile({ phone, address, maritalStatus, emergencyName, emergencyPhone });
    setEditVisible(false);
  };

  return (
    <ScreenFrame testID="employee-profile-screen">
      <BrandHeader title="Mon profil" {...headerActions} />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <WhiteCard>
          <View style={styles.topRow}>
            <InitialAvatar
              initials={`${profile.firstName[0] ?? 'S'}${profile.lastName[0] ?? 'N'}`}
              tone="orange"
            />
            <View style={styles.flexOne}>
              <Text style={styles.fullName}>
                {profile.firstName} {profile.lastName}
              </Text>
              <Text style={styles.subText}>{profile.jobTitle}</Text>
              <Text style={styles.subText}>Matricule {profile.matricule}</Text>
            </View>
            <Badge label="Actif" tone="success" />
          </View>
        </WhiteCard>

        <WhiteCard>
          <Text style={styles.cardHeading}>Informations personnelles</Text>
          <InfoRow icon="mail-outline" label="E-mail" value={profile.email} />
          <InfoRow icon="call-outline" label="Téléphone" value={profile.phone} />
          <InfoRow icon="location-outline" label="Ville / Adresse" value={profile.address} />
          <InfoRow icon="home-outline" label="Situation familiale" value={profile.maritalStatus} />
        </WhiteCard>

        <WhiteCard>
          <Text style={styles.cardHeading}>{"Contact d'urgence"}</Text>
          <InfoRow icon="person-outline" label="Nom" value={profile.emergencyName} />
          <InfoRow icon="call-outline" label="Téléphone" value={profile.emergencyPhone} />
        </WhiteCard>

        <WhiteCard>
          <Text style={styles.cardHeading}>Mode de paiement</Text>
          <InfoRow icon="business-outline" label="Paiement" value={profile.bankLabel} />
        </WhiteCard>

        <PrimaryButton
          label="Modifier mes informations"
          icon="create-outline"
          onPress={() => setEditVisible(true)}
        />

        <DataModeSwitchCard showUrlInput />

        <PrimaryButton
          label={`Langue : ${currentLang.toUpperCase()} (basculer)`}
          icon="language-outline"
          variant="outline"
          onPress={() => void i18n.changeLanguage(currentLang === 'fr' ? 'en' : 'fr')}
        />

        <PrimaryButton label="À propos et aide" variant="secondary" onPress={() => router.push('/help' as Href)} />
        <PrimaryButton
          label="Se déconnecter"
          icon="log-out-outline"
          variant="dangerSoft"
          onPress={() => {
            if (!useMockData) void logoutFromBff(apiBaseUrl);
            setSession(null);
            router.replace('/(auth)/login');
          }}
        />
      </ScrollView>

      <SheetModal
        visible={editVisible}
        title="Modifier mon profil"
        onClose={() => setEditVisible(false)}>
        <View style={styles.modalGap}>
          <Text style={styles.fieldLabel}>Téléphone</Text>
          <TextInput value={phone} onChangeText={setPhone} style={styles.input} />
          <Text style={styles.fieldLabel}>Adresse</Text>
          <TextInput value={address} onChangeText={setAddress} style={styles.input} />
          <Text style={styles.fieldLabel}>Situation familiale</Text>
          <TextInput value={maritalStatus} onChangeText={setMaritalStatus} style={styles.input} />
          <Text style={styles.fieldLabel}>{"Contact d'urgence"}</Text>
          <TextInput value={emergencyName} onChangeText={setEmergencyName} style={styles.input} />
          <Text style={styles.fieldLabel}>{"Téléphone d'urgence"}</Text>
          <TextInput value={emergencyPhone} onChangeText={setEmergencyPhone} style={styles.input} />
          <PrimaryButton label="Enregistrer" onPress={saveEdit} />
        </View>
      </SheetModal>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  flexOne: {
    flex: 1,
    gap: 2,
  },
  fullName: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  subText: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  cardHeading: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  modalGap: {
    gap: spacing.md,
  },
  fieldLabel: {
    fontSize: 13,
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
