import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Alert } from 'react-native';

import { useSession } from '@/features/auth/session-context';
import { leaveBody } from '@/shared/api/write-payloads';
import { apiRequest } from '@/shared/api/client';
import { useDataMode } from '@/shared/api/data-mode';
import {
  buildEmptyLiveProfile,
  hydrateLiveDemoData,
  type HydratedDemoData,
} from '@/shared/api/live-sync';

import { AllActorsProvider } from './all-actors-store';

export type MissionInput = {
  employeeId: string;
  destination: string;
  objet: string;
  dateDebut: string;
  dateFin: string;
  montantAvance?: number;
};

export type ContractInput = {
  employeeId: string;
  type: DemoContract['type'];
  position?: string;
  dateDebut: string;
  dateFin?: string;
  salaireBase: number;
};

export type DemoLeave = {
  id: string;
  reference: string;
  employeeName: string;
  employeeInitials: string;
  employeeTitle: string;
  department: string;
  type: string;
  periodLabel: string;
  days: number;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  reason: string;
  submittedAt: string;
  balanceBefore: number;
  replacement: string;
  isSelfRequest?: boolean;
};

export type DemoEmployee = {
  id: string;
  initials: string;
  fullName: string;
  jobTitle: string;
  department: string;
  matricule: string;
  cnps: string;
  salary: number;
  paymentMethod: string;
  hiredAt: string;
  leaveBalance: number;
  phone: string;
  email: string;
  status: 'ACTIVE' | 'SUSPENDED' | 'TERMINATED';
  contractType: 'CDI' | 'CDD' | 'STAGE' | 'INTERIM';
};

export type DemoContract = {
  id: string;
  employeeId: string;
  employeeName: string;
  employeeInitials: string;
  employeeTitle: string;
  type: 'CDI' | 'CDD' | 'STAGE' | 'INTERIM';
  status: 'ACTIVE' | 'TERMINATED';
  startDate: string;
  endDate?: string;
  daysRemaining?: number;
  salary: number;
  renewals: number;
};

export type DemoExpense = {
  id: string;
  employeeName: string;
  employeeInitials: string;
  employeeTitle: string;
  category: string;
  title: string;
  dateLabel: string;
  amount: number;
  status: 'SUBMITTED' | 'APPROVED' | 'REIMBURSED' | 'REJECTED';
  missionTitle?: string;
  receiptCount: number;
};

export type DemoTimesheet = {
  id: string;
  employeeName: string;
  employeeInitials: string;
  employeeTitle: string;
  site: string;
  periodLabel: string;
  normalHours: number;
  overtimeHours: number;
  dailyBreakdown: string;
  status: 'DRAFT' | 'SUBMITTED' | 'VALIDATED' | 'REJECTED';
  submittedAt: string;
};

export type DemoLoan = {
  id: string;
  employeeName: string;
  employeeInitials: string;
  employeeTitle: string;
  kind: string;
  amount: number;
  installments: number;
  paidInstallments: number;
  monthlyAmount: number;
  salaryRatioPct: number;
  reason: string;
  submittedAt: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
};

export type DemoMission = {
  id: string;
  employeeName: string;
  employeeInitials: string;
  destination: string;
  purpose: string;
  periodLabel: string;
  departure: string;
  transport: string;
  manager: string;
  budget: number;
  status: 'PENDING_ACCEPTANCE' | 'APPROVED' | 'IN_PROGRESS' | 'COMPLETED' | 'DECLINED';
};

export type DemoPayslip = {
  id: string;
  monthLabel: string;
  periodRange: string;
  year: string;
  baseSalary: number;
  bonuses: number;
  gross: number;
  socialContrib: number;
  incomeTax: number;
  loanDeduction: number;
  net: number;
  paidAt: string;
};

export type DemoProfile = {
  firstName: string;
  lastName: string;
  jobTitle: string;
  matricule: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  maritalStatus: string;
  emergencyName: string;
  emergencyPhone: string;
  bankLabel: string;
};

const INITIAL_PROFILE: DemoProfile = {
  firstName: 'Sandrine',
  lastName: 'Ngono',
  jobTitle: 'Chargée de clientèle',
  matricule: 'EMP-0248',
  email: 'sandrine.ngono@exemple.cm',
  phone: '+237 6 90 12 34 56',
  address: 'Bonamoussadi, Douala',
  city: 'Douala',
  maritalStatus: 'Mariée',
  emergencyName: 'Alain Ngono',
  emergencyPhone: '+237 6 77 45 12 90',
  bankLabel: 'Virement bancaire - Compte **** 4821',
};

const INITIAL_LEAVES: DemoLeave[] = [
  {
    id: 'lv-1',
    reference: 'CON-2026-087',
    employeeName: 'Sandrine Ngono',
    employeeInitials: 'SN',
    employeeTitle: 'Chargée de clientèle',
    department: 'Commercial',
    type: 'Congé annuel',
    periodLabel: '24 - 28 décembre 2026',
    days: 3,
    status: 'PENDING',
    reason: 'Repos en famille pour les fetes.',
    submittedAt: '18 déc. a 10:42',
    balanceBefore: 14,
    replacement: 'Marie Tchoua',
  },
  {
    id: 'lv-2',
    reference: 'CON-2026-064',
    employeeName: 'Sandrine Ngono',
    employeeInitials: 'SN',
    employeeTitle: 'Chargée de clientèle',
    department: 'Commercial',
    type: 'Congé annuel',
    periodLabel: '12 - 16 octobre 2026',
    days: 5,
    status: 'APPROVED',
    reason: 'Deplacement familial Yaounde',
    submittedAt: '02 oct. 2026',
    balanceBefore: 19,
    replacement: 'Marie Tchoua',
  },
  {
    id: 'lv-3',
    reference: 'CON-2026-041',
    employeeName: 'Sandrine Ngono',
    employeeInitials: 'SN',
    employeeTitle: 'Chargée de clientèle',
    department: 'Commercial',
    type: 'Absence exceptionnelle',
    periodLabel: '04 septembre 2026',
    days: 1,
    status: 'REJECTED',
    reason: 'Demarche administrative',
    submittedAt: '03 sept. 2026',
    balanceBefore: 19,
    replacement: 'Marie Tchoua',
  },
  {
    id: 'lv-adm-1',
    reference: 'CON-2026-091',
    employeeName: 'Brenda Fotso',
    employeeInitials: 'BF',
    employeeTitle: 'Responsable commerciale',
    department: 'Commercial',
    type: 'Congé annuel',
    periodLabel: '8 jours ouvrables, a partir de lundi',
    days: 8,
    status: 'PENDING',
    reason: "Fetes de fin d'annee en famille a Bafoussam",
    submittedAt: '18 déc. 2026',
    balanceBefore: 21,
    replacement: 'Patrick Ndongo',
  },
  {
    id: 'lv-adm-2',
    reference: 'CON-2026-092',
    employeeName: 'Ibrahim Njoya',
    employeeInitials: 'IN',
    employeeTitle: 'Chauffeur-livreur',
    department: 'Logistique',
    type: 'Permission exceptionnelle',
    periodLabel: '22 - 23 décembre 2026',
    days: 2,
    status: 'PENDING',
    reason: 'Evenement familial',
    submittedAt: "Aujourd'hui",
    balanceBefore: 12,
    replacement: 'Serge Tchouameni',
  },
  {
    id: 'lv-adm-3',
    reference: 'CON-2026-093',
    employeeName: 'Clarisse Ngobassa',
    employeeInitials: 'CN',
    employeeTitle: 'Administratrice des Ressources Humaines',
    department: 'Ressources Humaines',
    type: 'Congé annuel',
    periodLabel: '04 - 08 janvier 2027',
    days: 4,
    status: 'PENDING',
    reason: 'Congés personnels (exemple cumul H-UC-09)',
    submittedAt: 'Hier',
    balanceBefore: 18,
    replacement: 'Marie-Claire Atangana',
    isSelfRequest: true,
  },
];

const INITIAL_EMPLOYEES: DemoEmployee[] = [
  {
    id: 'emp-1',
    initials: 'JM',
    fullName: 'Jean-Paul Mbarga',
    jobTitle: 'Directeur financier',
    department: 'Finance',
    matricule: 'SOT-1004',
    cnps: '14-3120987-1',
    salary: 1250000,
    paymentMethod: 'Virement bancaire',
    hiredAt: '10 mars 2020',
    leaveBalance: 16,
    phone: '+237 6 77 10 20 30',
    email: 'jp.mbarga@sotracam.cm',
    status: 'ACTIVE',
    contractType: 'CDI',
  },
  {
    id: 'emp-2',
    initials: 'BF',
    fullName: 'Brenda Fotso',
    jobTitle: 'Responsable commerciale',
    department: 'Commercial',
    matricule: 'SOT-1148',
    cnps: '14-4775623-4',
    salary: 780000,
    paymentMethod: 'Orange Money',
    hiredAt: '19 mai 2022',
    leaveBalance: 21,
    phone: '+237 6 74 38 43 32',
    email: 'b.fotso@sotracam.cm',
    status: 'ACTIVE',
    contractType: 'CDI',
  },
  {
    id: 'emp-3',
    initials: 'ST',
    fullName: 'Serge Tchouameni',
    jobTitle: 'Technicien reseau',
    department: 'Technique',
    matricule: 'SOT-1201',
    cnps: '14-5891204-8',
    salary: 310000,
    paymentMethod: 'MTN MoMo',
    hiredAt: '31 déc. 2025',
    leaveBalance: 9,
    phone: '+237 6 91 44 22 10',
    email: 's.tchouameni@sotracam.cm',
    status: 'ACTIVE',
    contractType: 'CDD',
  },
  {
    id: 'emp-4',
    initials: 'EE',
    fullName: 'Emmanuel Ekotto',
    jobTitle: "Chef d'atelier",
    department: 'Production',
    matricule: 'SOT-1089',
    cnps: '14-4001122-3',
    salary: 540000,
    paymentMethod: 'Virement bancaire',
    hiredAt: '12 janv. 2021',
    leaveBalance: 11,
    phone: '+237 6 99 88 77 66',
    email: 'e.ekotto@sotracam.cm',
    status: 'ACTIVE',
    contractType: 'CDI',
  },
  {
    id: 'emp-5',
    initials: 'IN',
    fullName: 'Ibrahim Njoya',
    jobTitle: 'Chauffeur-livreur',
    department: 'Logistique',
    matricule: 'SOT-1235',
    cnps: '14-6004411-9',
    salary: 220000,
    paymentMethod: 'Especes',
    hiredAt: '15 janv. 2026',
    leaveBalance: 12,
    phone: '+237 6 55 12 34 99',
    email: 'i.njoya@sotracam.cm',
    status: 'SUSPENDED',
    contractType: 'CDD',
  },
];

const INITIAL_CONTRACTS: DemoContract[] = [
  {
    id: 'ct-1',
    employeeId: 'emp-6',
    employeeName: 'Olivier Fouda',
    employeeInitials: 'OF',
    employeeTitle: 'Agent de quai',
    type: 'INTERIM',
    status: 'ACTIVE',
    startDate: '01 oct. 2026',
    endDate: '24 déc. 2026',
    daysRemaining: 5,
    salary: 185000,
    renewals: 0,
  },
  {
    id: 'ct-2',
    employeeId: 'emp-3',
    employeeName: 'Serge Tchouameni',
    employeeInitials: 'ST',
    employeeTitle: 'Technicien reseau',
    type: 'CDD',
    status: 'ACTIVE',
    startDate: '31 déc. 2025',
    endDate: '31 déc. 2026',
    daysRemaining: 12,
    salary: 310000,
    renewals: 1,
  },
  {
    id: 'ct-3',
    employeeId: 'emp-5',
    employeeName: 'Ibrahim Njoya',
    employeeInitials: 'IN',
    employeeTitle: 'Chauffeur-livreur',
    type: 'CDD',
    status: 'ACTIVE',
    startDate: '15 janv. 2026',
    endDate: '15 janv. 2027',
    daysRemaining: 27,
    salary: 220000,
    renewals: 0,
  },
  {
    id: 'ct-4',
    employeeId: 'emp-7',
    employeeName: 'Nadege Mballa',
    employeeInitials: 'NM',
    employeeTitle: 'Stagiaire des Ressources Humaines',
    type: 'STAGE',
    status: 'ACTIVE',
    startDate: '28 juil. 2026',
    endDate: '28 janv. 2027',
    daysRemaining: 40,
    salary: 120000,
    renewals: 0,
  },
  {
    id: 'ct-5',
    employeeId: 'emp-2',
    employeeName: 'Brenda Fotso',
    employeeInitials: 'BF',
    employeeTitle: 'Responsable commerciale',
    type: 'CDI',
    status: 'ACTIVE',
    startDate: '19 mai 2022',
    salary: 780000,
    renewals: 0,
  },
];

const INITIAL_EXPENSES: DemoExpense[] = [
  {
    id: 'ex-1',
    employeeName: 'Sandrine Ngono',
    employeeInitials: 'SN',
    employeeTitle: 'Chargée de clientèle',
    category: 'Transport',
    title: 'Taxi gare - site client',
    dateLabel: '18 déc. 2026',
    amount: 12500,
    status: 'SUBMITTED',
    missionTitle: 'Mission Yaounde',
    receiptCount: 1,
  },
  {
    id: 'ex-2',
    employeeName: 'Sandrine Ngono',
    employeeInitials: 'SN',
    employeeTitle: 'Chargée de clientèle',
    category: 'Hebergement',
    title: 'Nuit hotel Bastos',
    dateLabel: '17 déc. 2026',
    amount: 20000,
    status: 'APPROVED',
    missionTitle: 'Mission Yaounde',
    receiptCount: 1,
  },
  {
    id: 'ex-3',
    employeeName: 'Sandrine Ngono',
    employeeInitials: 'SN',
    employeeTitle: 'Chargée de clientèle',
    category: 'Repas',
    title: 'Dejeuner rendez-vous client',
    dateLabel: '04 déc. 2026',
    amount: 15000,
    status: 'REIMBURSED',
    receiptCount: 1,
  },
  {
    id: 'ex-adm-1',
    employeeName: 'Patrick Ndongo',
    employeeInitials: 'PN',
    employeeTitle: 'Commercial terrain',
    category: 'Mission',
    title: 'Tournee Bafoussam',
    dateLabel: '17 déc. 2026',
    amount: 87500,
    status: 'SUBMITTED',
    receiptCount: 4,
  },
];

const INITIAL_TIMESHEETS: DemoTimesheet[] = [
  {
    id: 'ts-emp-1',
    employeeName: 'Sandrine Ngono',
    employeeInitials: 'SN',
    employeeTitle: 'Chargée de clientèle',
    site: 'Agence Douala Bonanjo',
    periodLabel: '14 - 20 décembre 2026',
    normalHours: 40,
    overtimeHours: 0,
    dailyBreakdown: '8 . 8 . 8 . 8 . 8',
    status: 'DRAFT',
    submittedAt: 'Non soumise',
  },
  {
    id: 'ts-adm-1',
    employeeName: 'Emmanuel Ekotto',
    employeeInitials: 'EE',
    employeeTitle: "Chef d'atelier, Production",
    site: 'Usine de Bonaberi',
    periodLabel: 'Semaine 50',
    normalHours: 40,
    overtimeHours: 6,
    dailyBreakdown: '9 . 9 . 10 . 9 . 9',
    status: 'SUBMITTED',
    submittedAt: '17 déc. 2026',
  },
];

const INITIAL_LOANS: DemoLoan[] = [
  {
    id: 'ln-emp-1',
    employeeName: 'Sandrine Ngono',
    employeeInitials: 'SN',
    employeeTitle: 'Chargée de clientèle',
    kind: 'Avance personnelle',
    amount: 100000,
    installments: 10,
    paidInstallments: 2,
    monthlyAmount: 10000,
    salaryRatioPct: 20,
    reason: 'Frais de scolarite',
    submittedAt: '10 sept. 2026',
    status: 'APPROVED',
  },
  {
    id: 'ln-adm-1',
    employeeName: 'Fadimatou Hamadou',
    employeeInitials: 'FH',
    employeeTitle: 'Gestionnaire de stock, Logistique',
    kind: 'Avance sur salaire',
    amount: 80000,
    installments: 1,
    paidInstallments: 0,
    monthlyAmount: 80000,
    salaryRatioPct: 35,
    reason: 'Frais de scolarite du 2e trimestre',
    submittedAt: '18 déc. 2026',
    status: 'PENDING',
  },
];

const INITIAL_MISSIONS: DemoMission[] = [
  {
    id: 'ms-1',
    employeeName: 'Sandrine Ngono',
    employeeInitials: 'SN',
    destination: 'Yaounde',
    purpose: 'Visite client',
    periodLabel: '21 - 23 décembre 2026',
    departure: '21 déc. a 07:00',
    transport: 'Train',
    manager: 'Paul Essomba',
    budget: 150000,
    status: 'PENDING_ACCEPTANCE',
  },
  {
    id: 'ms-2',
    employeeName: 'Serge Tchouameni',
    employeeInitials: 'ST',
    destination: 'Garoua',
    purpose: 'Installation reseau agence Nord',
    periodLabel: '17 - 23 déc. 2026',
    departure: '17 déc. a 06:30',
    transport: 'Avion',
    manager: 'Clarisse Ngobassa',
    budget: 480000,
    status: 'IN_PROGRESS',
  },
];

export const DEMO_PAYSLIPS: DemoPayslip[] = [
  {
    id: 'pay-2026-11',
    monthLabel: 'Novembre 2026',
    periodRange: '01 - 30 novembre 2026',
    year: '2026',
    baseSalary: 500000,
    bonuses: 50000,
    gross: 550000,
    socialContrib: 25000,
    incomeTax: 30000,
    loanDeduction: 10000,
    net: 485000,
    paidAt: 'Paye le 30 novembre 2026',
  },
  {
    id: 'pay-2026-10',
    monthLabel: 'Octobre 2026',
    periodRange: '01 - 31 octobre 2026',
    year: '2026',
    baseSalary: 500000,
    bonuses: 50000,
    gross: 550000,
    socialContrib: 25000,
    incomeTax: 30000,
    loanDeduction: 10000,
    net: 485000,
    paidAt: 'Paye le 31 octobre 2026',
  },
  {
    id: 'pay-2026-09',
    monthLabel: 'Septembre 2026',
    periodRange: '01 - 30 septembre 2026',
    year: '2026',
    baseSalary: 500000,
    bonuses: 35000,
    gross: 535000,
    socialContrib: 24500,
    incomeTax: 28000,
    loanDeduction: 10000,
    net: 472500,
    paidAt: 'Paye le 30 septembre 2026',
  },
];

type DemoContextValue = {
  profile: DemoProfile;
  leaves: DemoLeave[];
  employees: DemoEmployee[];
  contracts: DemoContract[];
  expenses: DemoExpense[];
  timesheets: DemoTimesheet[];
  loans: DemoLoan[];
  missions: DemoMission[];
  payslips: DemoPayslip[];
  leaveBalanceDays: number;
  isLiveLoading: boolean;
  refreshLive: () => Promise<void>;
  updateProfile: (patch: Partial<DemoProfile>) => void;
  submitEmployeeLeave: (input: { startDate?: string;  type: string; periodLabel: string; days: number; reason: string }) => void;
  updateLeaveStatus: (id: string, status: DemoLeave['status'], reason?: string) => void;
  submitExpense: (input: { category: string; title: string; amount: number; missionTitle?: string }) => void;
  updateExpenseStatus: (id: string, status: DemoExpense['status'], reason?: string) => void;
  submitEmployeeTimesheet: (id: string) => void;
  updateTimesheetStatus: (id: string, status: DemoTimesheet['status'], reason?: string) => void;
  submitLoan: (input: { kind: string; amount: number; installments: number; reason: string }) => void;
  updateLoanStatus: (id: string, status: DemoLoan['status'], reason?: string) => void;
  updateMissionStatus: (id: string, status: DemoMission['status']) => void;
  createMission: (input: MissionInput) => Promise<void>;
  updateEmployee: (id: string, patch: Partial<DemoEmployee>) => void;
  renewContract: (id: string, newEndDate: string) => void;
  terminateContract: (id: string) => void;
  createContract: (input: ContractInput) => Promise<void>;
};

const DemoDataContext = createContext<DemoContextValue | null>(null);

const EMPTY_LIVE_STATE: HydratedDemoData = {
  profile: buildEmptyLiveProfile(null),
  leaves: [],
  employees: [],
  contracts: [],
  expenses: [],
  timesheets: [],
  loans: [],
  missions: [],
  payslips: [],
  leaveBalanceDays: 0,
};

export function DemoDataProvider({ children }: { children: React.ReactNode }) {
  const { useMockData, apiBaseUrl } = useDataMode();
  const { session } = useSession();

  const [profile, setProfile] = useState<DemoProfile>(INITIAL_PROFILE);
  const [leaves, setLeaves] = useState<DemoLeave[]>(INITIAL_LEAVES);
  const [employees, setEmployees] = useState<DemoEmployee[]>(INITIAL_EMPLOYEES);
  const [contracts, setContracts] = useState<DemoContract[]>(INITIAL_CONTRACTS);
  const [expenses, setExpenses] = useState<DemoExpense[]>(INITIAL_EXPENSES);
  const [timesheets, setTimesheets] = useState<DemoTimesheet[]>(INITIAL_TIMESHEETS);
  const [loans, setLoans] = useState<DemoLoan[]>(INITIAL_LOANS);
  const [missions, setMissions] = useState<DemoMission[]>(INITIAL_MISSIONS);

  const [liveState, setLiveState] = useState<HydratedDemoData>(EMPTY_LIVE_STATE);
  const [isLiveLoading, setIsLiveLoading] = useState(false);

  const refreshLive = useCallback(async () => {
    if (useMockData || !session) return;
    const next = await hydrateLiveDemoData(session, apiBaseUrl);
    setLiveState(next);
  }, [apiBaseUrl, session, useMockData]);

  useEffect(() => {
    if (useMockData || !session) return;
    let cancelled = false;
    void hydrateLiveDemoData(session, apiBaseUrl).then((next) => {
      if (!cancelled) {
        setLiveState(next);
        setIsLiveLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [apiBaseUrl, session, useMockData]);

  const value = useMemo<DemoContextValue>(() => {
    if (!useMockData) {
      const fail = (error: unknown) =>
        Alert.alert('Action impossible', error instanceof Error ? error.message : 'Erreur inconnue.');
      const unavailable = (what: string) =>
        Alert.alert('Indisponible', `${what} n’est pas encore disponible sur mobile.`);
      const post = <T,>(path: string, body: unknown) =>
        apiRequest<T>(path, { method: 'POST', baseUrl: apiBaseUrl, body });
      const send = (write: () => Promise<void>) => {
        void write()
          .then(() => refreshLive())
          .catch(fail);
      };
      const myEmployeeId = () => {
        if (!liveState.employeeId) throw new Error('Aucun dossier employé n’est lié à ce compte.');
        return liveState.employeeId;
      };
      const contractOwner = (contractId: string) => {
        const owner = liveState.contracts.find((c) => c.id === contractId)?.employeeId;
        if (!owner) throw new Error('Contrat introuvable.');
        return owner;
      };

      return {
        profile: session ? liveState.profile : buildEmptyLiveProfile(null),
        leaves: liveState.leaves,
        employees: liveState.employees,
        contracts: liveState.contracts,
        expenses: liveState.expenses,
        timesheets: liveState.timesheets,
        loans: liveState.loans,
        missions: liveState.missions,
        payslips: liveState.payslips,
        leaveBalanceDays: liveState.leaveBalanceDays,
        isLiveLoading,
        refreshLive,
        updateProfile: (patch) => {
          setLiveState((prev) => ({ ...prev, profile: { ...prev.profile, ...patch } }));
        },
        submitEmployeeLeave: (input) =>
          send(async () => {
            await post('/api/hrm/leaves', leaveBody(myEmployeeId(), input));
          }),
        updateLeaveStatus: (id, status, reason) => {
          const action = status === 'APPROVED' ? 'approve' : status === 'REJECTED' ? 'reject' : 'cancel';
          void apiRequest(`/api/hrm/leaves/${id}/${action}`, {
            method: 'POST',
            baseUrl: apiBaseUrl,
            // KSM répond 500 à certains rejets sans motif.
            body: action === 'reject' ? { commentaire: reason?.trim() || 'Rejeté depuis l’application mobile' } : {},
          })
            .then(() => refreshLive())
            .catch(fail);
        },
        submitExpense: (input) =>
          send(async () => {
            const report = await post<{ id: string }>('/api/hrm/expenses', {
              employeeId: myEmployeeId(),
              periode: new Date().toISOString().slice(0, 7),
              motif: input.title,
            });
            await post(`/api/hrm/expenses/${report.id}/lines`, {
              description: input.title,
              montant: input.amount,
              categorie: input.category,
            });
            await post(`/api/hrm/expenses/${report.id}/submit`, {});
          }),
        updateExpenseStatus: (id, status) => {
          const action = status === 'APPROVED' ? 'approve' : status === 'REIMBURSED' ? 'reimburse' : 'reject';
          void apiRequest(`/api/hrm/expenses/${id}/${action}`, {
            method: 'POST',
            baseUrl: apiBaseUrl,
            body: {},
          })
            .then(() => refreshLive())
            .catch(fail);
        },
        submitEmployeeTimesheet: (id) => {
          void apiRequest(`/api/hrm/timesheets/${id}/submit`, {
            method: 'POST',
            baseUrl: apiBaseUrl,
            body: {},
          })
            .then(() => refreshLive())
            .catch(fail);
        },
        updateTimesheetStatus: (id, status, reason) => {
          const action = status === 'VALIDATED' ? 'validate' : 'reject';
          void apiRequest(`/api/hrm/timesheets/${id}/${action}`, {
            method: 'POST',
            baseUrl: apiBaseUrl,
            // KSM répond 500 à certains rejets sans motif.
            body: action === 'reject' ? { comment: reason?.trim() || 'Rejeté depuis l’application mobile' } : {},
          })
            .then(() => refreshLive())
            .catch(fail);
        },
        submitLoan: (input) =>
          send(async () => {
            await post('/api/hrm/loans', {
              employeeId: myEmployeeId(),
              montant: input.amount,
              nbEcheances: input.installments,
              motif: input.reason,
            });
          }),
        updateLoanStatus: (id, status, reason) => {
          const action = status === 'APPROVED' ? 'approve' : 'reject';
          void apiRequest(`/api/hrm/loans/${id}/${action}`, {
            method: 'POST',
            baseUrl: apiBaseUrl,
            // KSM répond 500 à certains rejets sans motif.
            body: action === 'reject' ? { motif: reason?.trim() || 'Rejeté depuis l’application mobile' } : {},
          })
            .then(() => refreshLive())
            .catch(fail);
        },
        updateMissionStatus: (id, status) =>
          send(async () => {
            const draft = liveState.missions.find((m) => m.id === id)?.status === ('DRAFT' as string);
            const action =
              status === 'DECLINED'
                ? draft ? 'cancel' : 'decline'
                : status === 'COMPLETED'
                  ? draft ? 'issue' : 'complete'
                  : 'accept';
            await post(`/api/hrm/mission-orders/${id}/${action}`, {});
          }),
        // Errors propagate: the form shows them and stays open.
        createMission: async (input) => {
          await post('/api/hrm/mission-orders', input);
          await refreshLive();
        },
        updateEmployee: (id, patch) => {
          const onlyStatus = Object.keys(patch).join() === 'status';
          if (onlyStatus && patch.status === 'SUSPENDED') {
            send(async () => {
              await post(`/api/hrm/employees/${id}/suspend`, {
                reason: 'Suspension demandée depuis l’application mobile',
              });
            });
          } else if (onlyStatus && patch.status === 'ACTIVE') {
            send(async () => {
              await post(`/api/hrm/employees/${id}/reactivate`, {});
            });
          } else {
            unavailable('La modification d’un dossier');
          }
        },
        renewContract: (id, newEndDate) =>
          send(async () => {
            await post(`/api/hrm/employees/${contractOwner(id)}/contracts/${id}/renew`, {
              newDateFin: newEndDate,
            });
          }),
        terminateContract: (id) =>
          send(async () => {
            await post(`/api/hrm/employees/${contractOwner(id)}/contracts/${id}/terminate`, {
              motif: 'Résiliation demandée depuis l’application mobile',
            });
          }),
        createContract: async ({ employeeId, ...contract }) => {
          await post(`/api/hrm/employees/${employeeId}/contracts`, contract);
          await refreshLive();
        },
      };
    }

    return {
      profile,
      leaves,
      employees,
      contracts,
      expenses,
      timesheets,
      loans,
      missions,
      payslips: DEMO_PAYSLIPS,
      leaveBalanceDays: 14,
      isLiveLoading: false,
      refreshLive,
      updateProfile: (patch) => setProfile((prev) => ({ ...prev, ...patch })),
      submitEmployeeLeave: (input) =>
        setLeaves((prev) => [
          {
            id: `lv-${Date.now()}`,
            reference: `CON-2026-${Math.floor(100 + Math.random() * 899)}`,
            employeeName: `${profile.firstName} ${profile.lastName}`,
            employeeInitials: `${profile.firstName[0] ?? 'S'}${profile.lastName[0] ?? 'N'}`,
            employeeTitle: profile.jobTitle,
            department: 'Commercial',
            type: input.type,
            periodLabel: input.periodLabel,
            days: input.days,
            status: 'PENDING',
            reason: input.reason || 'Demande en ligne',
            submittedAt: "A l'instant",
            balanceBefore: 14,
            replacement: 'Marie Tchoua',
          },
          ...prev,
        ]),
      updateLeaveStatus: (id, status) =>
        setLeaves((prev) => prev.map((item) => (item.id === id ? { ...item, status } : item))),
      submitExpense: (input) =>
        setExpenses((prev) => [
          {
            id: `ex-${Date.now()}`,
            employeeName: `${profile.firstName} ${profile.lastName}`,
            employeeInitials: 'SN',
            employeeTitle: profile.jobTitle,
            category: input.category,
            title: input.title,
            dateLabel: "Aujourd'hui",
            amount: input.amount,
            status: 'SUBMITTED',
            missionTitle: input.missionTitle,
            receiptCount: 1,
          },
          ...prev,
        ]),
      updateExpenseStatus: (id, status) =>
        setExpenses((prev) => prev.map((item) => (item.id === id ? { ...item, status } : item))),
      submitEmployeeTimesheet: (id) =>
        setTimesheets((prev) =>
          prev.map((item) =>
            item.id === id ? { ...item, status: 'SUBMITTED', submittedAt: "A l'instant" } : item,
          ),
        ),
      updateTimesheetStatus: (id, status) =>
        setTimesheets((prev) => prev.map((item) => (item.id === id ? { ...item, status } : item))),
      submitLoan: (input) =>
        setLoans((prev) => [
          {
            id: `ln-${Date.now()}`,
            employeeName: `${profile.firstName} ${profile.lastName}`,
            employeeInitials: 'SN',
            employeeTitle: profile.jobTitle,
            kind: input.kind,
            amount: input.amount,
            installments: input.installments,
            paidInstallments: 0,
            monthlyAmount: Math.round(input.amount / Math.max(1, input.installments)),
            salaryRatioPct: Math.round((input.amount / 500000) * 100),
            reason: input.reason,
            submittedAt: "A l'instant",
            status: 'PENDING',
          },
          ...prev,
        ]),
      updateLoanStatus: (id, status) =>
        setLoans((prev) => prev.map((item) => (item.id === id ? { ...item, status } : item))),
      updateMissionStatus: (id, status) =>
        setMissions((prev) => prev.map((item) => (item.id === id ? { ...item, status } : item))),
      createMission: async (form) => {
        const input = { employeeName: employees.find((e) => e.id === form.employeeId)?.fullName ?? 'Employé', destination: form.destination, purpose: form.objet, budget: form.montantAvance ?? 0 };
        setMissions((prev) => [
          {
            id: `ms-${Date.now()}`,
            employeeName: input.employeeName,
            employeeInitials: input.employeeName
              .split(' ')
              .map((p) => p[0] ?? '')
              .slice(0, 2)
              .join('')
              .toUpperCase(),
            destination: input.destination,
            purpose: input.purpose,
            periodLabel: '28 - 30 déc. 2026',
            departure: '28 déc. a 07:00',
            transport: 'Train',
            manager: 'Clarisse Ngobassa',
            budget: input.budget,
            status: 'APPROVED',
          },
          ...prev,
        ]);
      },
      updateEmployee: (id, patch) =>
        setEmployees((prev) => prev.map((emp) => (emp.id === id ? { ...emp, ...patch } : emp))),
      renewContract: (id, newEndDate) =>
        setContracts((prev) =>
          prev.map((c) =>
            c.id === id ? { ...c, endDate: newEndDate, renewals: c.renewals + 1, daysRemaining: 180 } : c,
          ),
        ),
      terminateContract: (id) =>
        setContracts((prev) => prev.map((c) => (c.id === id ? { ...c, status: 'TERMINATED' } : c))),
      createContract: async (form) => {
        const input = { employeeName: employees.find((e) => e.id === form.employeeId)?.fullName ?? 'Employé', type: form.type, salary: form.salaireBase, endDate: form.dateFin };
        setContracts((prev) => [
          {
            id: `ct-${Date.now()}`,
            employeeId: 'emp-new',
            employeeName: input.employeeName,
            employeeInitials: input.employeeName
              .split(' ')
              .map((p) => p[0] ?? '')
              .slice(0, 2)
              .join('')
              .toUpperCase(),
            employeeTitle: 'Collaborateur',
            type: input.type,
            status: 'ACTIVE',
            startDate: "Aujourd'hui",
            endDate: input.endDate,
            daysRemaining: input.endDate ? 180 : undefined,
            salary: input.salary,
            renewals: 0,
          },
          ...prev,
        ]);
      },
    };
  }, [apiBaseUrl, contracts, employees, expenses, isLiveLoading, leaves, liveState, loans, missions, profile, refreshLive, session, timesheets, useMockData]);

  return (
    <DemoDataContext.Provider value={value}>
      <AllActorsProvider>{children}</AllActorsProvider>
    </DemoDataContext.Provider>
  );
}

export function useDemoData(): DemoContextValue {
  const ctx = useContext(DemoDataContext);
  if (!ctx) throw new Error('useDemoData must be used inside DemoDataProvider');
  return ctx;
}
