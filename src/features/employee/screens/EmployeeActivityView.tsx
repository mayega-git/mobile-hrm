import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { useDemoData } from '@/shared/mock/hrm-demo-data';
import { DemoOnly } from '@/shared/ui/DemoOnly';
import { Badge } from '@/shared/ui/Badge';
import {
  BrandHeader,
  HeroDarkCard,
  InfoRow,
  PillTabs,
  PrimaryButton,
  ProgressBar,
  ScreenFrame,
  WhiteCard,
} from '@/shared/ui/Primitives';
import { colors, radius, spacing, TOUCH_TARGET_MIN } from '@/shared/ui/theme';
import { Icon } from '@/shared/ui/Icon';
import { Text, TextInput } from '@/shared/ui/Text';

export type ActivityTab =
  | 'hours'
  | 'missions'
  | 'trainings'
  | 'medical'
  | 'onboarding'
  | 'reviews'
  | 'skills';

const SKILL_ITEMS = [
  { name: 'Relation client', level: 4 },
  { name: 'Communication', level: 4 },
  { name: 'Travail en équipe', level: 5 },
  { name: 'Excel', level: 3 },
  { name: 'Gestion du temps', level: 4 },
  { name: 'Analyse de données', level: 3 },
];

export function EmployeeActivityView({ initialTab = 'hours' }: { initialTab?: ActivityTab }) {
  const { timesheets, missions, submitEmployeeTimesheet, updateMissionStatus } = useDemoData();
  const [tabState, setTabState] = useState<{ base: ActivityTab; value: ActivityTab }>({
    base: initialTab,
    value: initialTab,
  });
  const tab = tabState.base === initialTab ? tabState.value : initialTab;
  const setTab = (next: ActivityTab) => setTabState({ base: initialTab, value: next });
  const [trainingFilter, setTrainingFilter] = useState<'catalog' | 'mine'>('catalog');
  const [searchTraining, setSearchTraining] = useState('');
  const [enrolledIds, setEnrolledIds] = useState<string[]>([]);
  const [ackReview, setAckReview] = useState(false);

  const mySheet = timesheets.find((t) => t.id === 'ts-emp-1') ?? timesheets[0];

  return (
    <ScreenFrame testID="employee-activity-screen">
      <BrandHeader title="Activité & parcours" />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <PillTabs
          value={tab}
          onChange={setTab}
          options={[
            { id: 'hours', label: 'Mes heures' },
            { id: 'missions', label: 'Missions' },
            { id: 'trainings', label: 'Formations' },
            { id: 'medical', label: 'Médical' },
            { id: 'onboarding', label: 'Integration' },
            { id: 'reviews', label: 'Évaluations' },
            { id: 'skills', label: 'Compétences' },
          ]}
        />

        {tab === 'hours' && mySheet ? (
          <>
            <HeroDarkCard>
              <View style={styles.rowBetween}>
                <View>
                  <Text style={styles.heroSub}>Total de la semaine</Text>
                  <Text style={styles.heroMain}>{mySheet.normalHours} h</Text>
                  <Text style={styles.heroSub}>Objectif : 40 h ({mySheet.periodLabel})</Text>
                </View>
                <Badge
                  label={mySheet.status === 'DRAFT' ? 'En brouillon' : 'Soumise'}
                  tone={mySheet.status === 'DRAFT' ? 'warning' : 'info'}
                />
              </View>
            </HeroDarkCard>

            <DemoOnly fallback="Le détail jour par jour n’est pas encore disponible sur mobile.">
              <WhiteCard>
                {['Lun 14 déc.', 'Mar 15 déc.', 'Mer 16 déc.', 'Jeu 17 déc.', 'Ven 18 déc.'].map(
                  (day) => (
                    <InfoRow key={day} label={day} value="08:00 - 17:00   8 h" />
                  ),
                )}
                <View style={styles.lunchBanner}>
                  <Icon name="restaurant-outline" size={16} color={colors.primary} />
                  <Text style={styles.lunchText}>Pause déjeuner : 1 h par jour</Text>
                </View>
              </WhiteCard>
            </DemoOnly>

            {mySheet.status === 'DRAFT' ? (
              <PrimaryButton
                label="Soumettre ma feuille"
                icon="send-outline"
                onPress={() => submitEmployeeTimesheet(mySheet.id)}
              />
            ) : (
              <WhiteCard>
                <InfoRow icon="checkmark-circle" label="Statut" value="Feuille soumise pour validation" highlight />
              </WhiteCard>
            )}
          </>
        ) : null}

        {tab === 'missions' ? (
          <>
            {missions.map((m) => (
              <WhiteCard key={m.id}>
                <View style={styles.rowBetween}>
                  <Text style={styles.cardTitle}>{m.destination}</Text>
                  <Badge
                    label={
                      m.status === 'PENDING_ACCEPTANCE'
                        ? 'A confirmer'
                        : m.status === 'APPROVED'
                          ? 'Confirmee'
                          : m.status === 'DECLINED'
                            ? 'Refusée'
                            : 'En cours'
                    }
                    tone={
                      m.status === 'PENDING_ACCEPTANCE'
                        ? 'warning'
                        : m.status === 'DECLINED'
                          ? 'danger'
                          : 'success'
                    }
                  />
                </View>
                <Text style={styles.cardSub}>
                  {m.purpose} . {m.periodLabel}
                </Text>
                <InfoRow icon="location-outline" label="Destination" value={m.destination} />
                <InfoRow icon="time-outline" label="Départ" value={m.departure} />
                <InfoRow icon="train-outline" label="Transport" value={m.transport} />
                <InfoRow icon="person-outline" label="Responsable" value={m.manager} />
                {m.status === 'PENDING_ACCEPTANCE' ? (
                  <View style={styles.btnPair}>
                    <View style={styles.flexOne}>
                      <PrimaryButton
                        label="Accepter"
                        onPress={() => updateMissionStatus(m.id, 'APPROVED')}
                      />
                    </View>
                    <View style={styles.flexOne}>
                      <PrimaryButton
                        label="Refuser"
                        variant="outline"
                        onPress={() => updateMissionStatus(m.id, 'DECLINED')}
                      />
                    </View>
                  </View>
                ) : null}
              </WhiteCard>
            ))}
          </>
        ) : null}

        {tab === 'medical' ? (
          <>
            <WhiteCard style={styles.confidentialCard}>
              <View style={styles.rowInline}>
                <Icon name="lock-closed-outline" size={18} color={colors.primary} />
                <Text style={styles.confidentialText}>
                  Vos donnees de sante sont confidentielles (consultation en lecture seule).
                </Text>
              </View>
            </WhiteCard>

            <DemoOnly fallback="Pas encore disponible sur mobile.">
              <HeroDarkCard>
                <Text style={styles.heroSub}>Prochaine visite</Text>
                <Text style={styles.heroMain}>28 décembre a 08:30</Text>
                <Text style={styles.heroSub}>Medecine du travail . Douala</Text>
              </HeroDarkCard>
            </DemoOnly>

            <DemoOnly>
              <WhiteCard>
                <Text style={styles.cardTitle}>Historique médical</Text>
                <InfoRow icon="medkit-outline" label="Visite annuelle (15 janv. 2026)" value="Apte" highlight />
                <InfoRow icon="clipboard-outline" label="Visite de reprise (03 juin 2025)" value="Apte" highlight />
              </WhiteCard>
            </DemoOnly>

            <DemoOnly>
              <WhiteCard>
                <Text style={styles.cardTitle}>Mes documents</Text>
                <InfoRow icon="document-text-outline" label="Certificat d'aptitude" value="2026" />
                <InfoRow icon="mail-outline" label="Convocation" value="Décembre" />
              </WhiteCard>
            </DemoOnly>
          </>
        ) : null}

        {tab === 'onboarding' ? (
          <>
            <DemoOnly fallback="Pas encore disponible sur mobile.">
              <HeroDarkCard>
                <View style={styles.rowBetween}>
                  <Text style={styles.heroMain}>60%</Text>
                  <Badge label="Lecture seule" tone="orange" />
                </View>
                <Text style={styles.heroSub}>3 tâches sur 5 terminées</Text>
                <ProgressBar ratio={0.6} />
              </HeroDarkCard>

              <WhiteCard>
                {[
                  { label: 'Completer mon profil', done: true, meta: 'Terminée' },
                  { label: 'Lire le reglement interieur', done: true, meta: 'Terminée' },
                  { label: 'Transmettre mes pieces', done: true, meta: 'Terminée' },
                  { label: 'Decouvrir les outils internes', done: false, meta: 'A faire avant 21 déc.' },
                  { label: 'Rencontre avec mon responsable', done: false, meta: 'Prevue le 23 déc.' },
                ].map((task) => (
                  <View key={task.label} style={styles.taskRow}>
                    <Icon
                      name={task.done ? 'checkmark-circle' : 'ellipse-outline'}
                      size={20}
                      color={task.done ? colors.successText : colors.textTertiary}
                    />
                    <View style={styles.flexOne}>
                      <Text style={styles.cardTitle}>{task.label}</Text>
                      <Text style={styles.cardSub}>{task.meta}</Text>
                    </View>
                  </View>
                ))}
              </WhiteCard>
            </DemoOnly>
          </>
        ) : null}

        {tab === 'trainings' ? (
          <DemoOnly fallback="Données réelles : ouvrez « Tous les modules ».">
            <>
              <View style={styles.searchWrap}>
                <Icon name="search-outline" size={18} color={colors.textTertiary} />
                <TextInput
                  value={searchTraining}
                  onChangeText={setSearchTraining}
                  placeholder="Rechercher une formation"
                  placeholderTextColor={colors.textTertiary}
                  style={styles.searchInput}
                />
              </View>
              <PillTabs
                variant="segmented"
                value={trainingFilter}
                onChange={setTrainingFilter}
                options={[
                  { id: 'catalog', label: 'Catalogue' },
                  { id: 'mine', label: 'Mes inscriptions' },
                ]}
              />
              {[
                { id: 'tr-1', title: 'Excel avancé', date: '22 décembre . 09:00-12:00', place: 'Douala . Presentiel', tag: 'Bureautique' },
                { id: 'tr-2', title: 'Communication client', date: '08 janvier . 14:00', place: 'En ligne', tag: 'Relation client' },
              ]
                .filter((item) => item.title.toLowerCase().includes(searchTraining.toLowerCase()))
                .filter((item) => (trainingFilter === 'mine' ? enrolledIds.includes(item.id) : true))
                .map((tr) => {
                  const requested = enrolledIds.includes(tr.id);
                  return (
                    <WhiteCard key={tr.id}>
                      <Text style={styles.cardTitle}>{tr.title}</Text>
                      <Text style={styles.cardSub}>{tr.date}</Text>
                      <Text style={styles.cardSub}>{tr.place}</Text>
                      <Badge label={tr.tag} tone="violet" />
                      <PrimaryButton
                        label={requested ? 'Demande envoyée' : 'Demander une inscription'}
                        variant={requested ? 'secondary' : 'primary'}
                        onPress={() => {
                          if (!requested) setEnrolledIds((prev) => [...prev, tr.id]);
                        }}
                      />
                    </WhiteCard>
                  );
                })}
            </>
          </DemoOnly>
        ) : null}

        {tab === 'reviews' ? (
          <>
            <DemoOnly fallback="Pas encore disponible sur mobile.">
              <HeroDarkCard>
                <View style={styles.rowBetween}>
                  <View>
                    <Text style={styles.heroSub}>Bilan annuel 2026 - Note globale</Text>
                    <Text style={styles.heroMain}>4,2 / 5</Text>
                  </View>
                  <Badge label="Finalise" tone="success" />
                </View>
              </HeroDarkCard>

              <WhiteCard>
                <Text style={styles.cardTitle}>Points forts</Text>
                <Text style={styles.cardSub}>- Relation client</Text>
                <Text style={styles.cardSub}>- Travail en équipe</Text>
              </WhiteCard>

              <WhiteCard>
                <Text style={styles.cardTitle}>Objectifs</Text>
                <InfoRow label="Satisfaction client (92% / 90%)" value="Atteint" highlight />
                <InfoRow label="Delais de traitement (24 h)" value="Atteint" highlight />
                <InfoRow label="Formation Excel" value="En cours" />
              </WhiteCard>

              <PrimaryButton
                label={ackReview ? 'Reception confirmee' : 'Accuser reception du bilan'}
                variant={ackReview ? 'secondary' : 'primary'}
                onPress={() => setAckReview(true)}
              />
            </DemoOnly>
          </>
        ) : null}

        {tab === 'skills' ? (
          <DemoOnly fallback="Données réelles : ouvrez « Tous les modules ».">
            <WhiteCard>
              {SKILL_ITEMS.map((skill) => (
                <View key={skill.name} style={styles.skillRow}>
                  <Text style={styles.skillName}>{skill.name}</Text>
                  <View style={styles.barsWrap}>
                    {[1, 2, 3, 4, 5].map((step) => (
                      <View
                        key={step}
                        style={[
                          styles.skillBar,
                          { backgroundColor: step <= skill.level ? colors.primary : colors.border },
                        ]}
                      />
                    ))}
                  </View>
                  <Text style={styles.skillScore}>{skill.level}/5</Text>
                </View>
              ))}
            </WhiteCard>
          </DemoOnly>
        ) : null}
      </ScrollView>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  rowInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  heroSub: {
    fontSize: 13,
    color: colors.heroMuted,
  },
  heroMain: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.heroText,
  },
  lunchBanner: {
    marginTop: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surfacePeach,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  lunchText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  cardSub: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  btnPair: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  flexOne: {
    flex: 1,
  },
  confidentialCard: {
    backgroundColor: colors.surfacePeach,
  },
  confidentialText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xs,
  },
  searchWrap: {
    minHeight: TOUCH_TARGET_MIN,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: colors.textPrimary,
  },
  skillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 6,
  },
  skillName: {
    width: 130,
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  barsWrap: {
    flex: 1,
    flexDirection: 'row',
    gap: 4,
  },
  skillBar: {
    flex: 1,
    height: 8,
    borderRadius: radius.full,
  },
  skillScore: {
    width: 28,
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
    textAlign: 'right',
  },
});
