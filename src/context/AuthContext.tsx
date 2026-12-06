import React, { createContext, useContext, useState } from 'react';
import { db } from '../storage/database';
import { enrollBiometrics as enrollWithDevice, verifyBiometrics } from '../utils/biometrics';
import { getBiometricCredential } from '../utils/biometricCredential';
import { useLoadUsersEffect } from '../useEffects/useAuthEffects';
import type { UserProfile, ThemeType, ChartConfig, ExportedUserData, CategoryScope } from '../types';

export type BiometricOutcome = { success: true } | { success: false; message: string };

interface AuthContextType {
  users: Record<string, UserProfile>;
  usersLoaded: boolean;
  currentUser: UserProfile | null;
  isAuthenticated: boolean;
  loginWithPin: (userId: string, pin: string) => boolean;
  loginWithBiometrics: (userId: string) => Promise<BiometricOutcome>;
  logout: () => void;
  registerUser: (name: string, pin: string, theme: ThemeType) => UserProfile;
  deleteAccount: (userId: string) => void; // New explicit layout method
  enrollBiometrics: () => Promise<BiometricOutcome>;
  removeBiometrics: () => void;
  updateTheme: (theme: ThemeType) => void;
  updateCharts: (charts: ChartConfig[]) => void;
  updateCustomCategories: (scope: CategoryScope, categories: string[]) => void;
  exportUserData: (userId: string) => ExportedUserData;
  importUserData: (payload: unknown) => UserProfile;
}

const AuthContext = createContext<AuthContextType | null>(null);
const hashPin = (pin: string) => btoa(`os_finance_${pin}`);

const DEV_USER: UserProfile = {
  id: 'usr_dev',
  name: 'Developer',
  pinHash: hashPin('1234'),
  theme: 'aero_g3',
  charts: [{ id: 'c1', title: 'Food Spend By Category', type: 'pie', source: 'food' }],
  createdAt: new Date().toISOString()
};

const existingData = db.getLedger(DEV_USER.id);
if (import.meta.env.DEV && (!existingData || Object.keys(existingData).length === 0)) {
  db.saveLedger(DEV_USER.id, {
    '2026-05': {
      data: {
        inflows: [
          { id: 'in-1', name: 'Salary', expected: 2000, actual: 2000, category: 'Salary', isRecurring: true, recurringProfile:  { frequency: 'monthly_last_day'} },
        ],
        outflows: [
          { id: 'out-1', name: 'Rent', expected: 500, actual: 500, tag: 'fixed', category: 'Housing' },
          { id: 'out-2', name: 'Bills', expected: 150, actual: 150, tag: 'fixed', category: 'Utilities' },
          { id: 'out-3', name: 'Gifts', expected: 20, actual: 20, tag: 'fluid', category: 'Other' }
        ],
        savings: [
          { id: 'sav-1', name: 'Pension', currentBalance: 10000, contribution: 512.50, interestRate: 4, interestEarned: 33.33 }
        ],
        debt: [
          { id: 'dbt-1', name: 'Bank Loan', currentBalance: 5000, minimumPayment: 150, actualPayment: 300, interestRate: 6, interestAccrued: 25 }
        ]
      },
      goals: [],
      food: []
    }
  });
  console.log('[DEV MODE] Successfully injected test ledger data.');
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [users, setUsers] = useState<Record<string, UserProfile>>({});
  const [usersLoaded, setUsersLoaded] = useState(false);
  // Dev-only auto-login convenience; production/Android builds always start at the real lock screen.
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(import.meta.env.DEV ? DEV_USER : null);
  const [isAuthenticated, setIsAuthenticated] = useState(import.meta.env.DEV);

  useLoadUsersEffect(setUsers, setUsersLoaded);

  const loginWithPin = (userId: string, pin: string) => {
    const user = users[userId];
    if (user && user.pinHash === hashPin(pin)) {
      setCurrentUser(user);
      setIsAuthenticated(true);
      return true;
    }
    return false;
  };

  const loginWithBiometrics = async (userId: string): Promise<BiometricOutcome> => {
    const user = users[userId];
    const credential = getBiometricCredential(user);
    if (!user || !credential) return { success: false, message: 'Biometrics is not set up for this profile.' };
    const result = await verifyBiometrics(credential);
    if (!result.success) return result;
    setCurrentUser(user);
    setIsAuthenticated(true);
    return { success: true };
  };

  const logout = () => {
    setCurrentUser(null);
    setIsAuthenticated(false);
  };

  const registerUser = (name: string, pin: string, theme: ThemeType) => {
    const newUser: UserProfile = {
      id: `usr_${Date.now()}`,
      name,
      pinHash: hashPin(pin),
      theme,
      createdAt: new Date().toISOString()
    };
    db.saveUser(newUser);
    setUsers(db.getUsers());
    return newUser;
  };

  const deleteAccount = (userId: string) => {
    db.deleteUser(userId);
    setUsers(db.getUsers());
    logout();
  };

  const saveProfile = (updatedUser: UserProfile) => {
    db.saveUser(updatedUser);
    setUsers(db.getUsers());
    setCurrentUser(updatedUser);
  };

  const enrollBiometrics = async (): Promise<BiometricOutcome> => {
    if (!currentUser) return { success: false, message: 'Sign in first to set up biometrics.' };
    const result = await enrollWithDevice(currentUser);
    if (!result.success) return result;
    const { fidoCredential: _legacy, ...profile } = currentUser as UserProfile & { fidoCredential?: unknown };
    saveProfile({ ...profile, biometricCredential: result.credential });
    return { success: true };
  };

  const removeBiometrics = () => {
    if (!currentUser) return;
    const { fidoCredential: _legacy, ...profile } = currentUser as UserProfile & { fidoCredential?: unknown };
    saveProfile({ ...profile, biometricCredential: null });
  };

  const updateTheme = (newTheme: ThemeType) => {
    if (!currentUser) return;
    const updatedUser = { ...currentUser, theme: newTheme };
    db.saveUser(updatedUser);
    setUsers(db.getUsers());
    setCurrentUser(updatedUser);
  };

  const updateCharts = (newCharts: ChartConfig[]) => {
    if (!currentUser) return;
    const updatedUser = { ...currentUser, charts: newCharts };
    db.saveUser(updatedUser);
    setUsers(db.getUsers());
    setCurrentUser(updatedUser);
  };

  const updateCustomCategories = (scope: CategoryScope, categories: string[]) => {
    if (!currentUser) return;
    const updatedUser = { ...currentUser, customCategories: { ...currentUser.customCategories, [scope]: categories } };
    db.saveUser(updatedUser);
    setUsers(db.getUsers());
    setCurrentUser(updatedUser);
  };

  const exportUserData = (userId: string) => db.exportUser(userId);

  const importUserData = (payload: unknown) => {
    const profile = db.importUser(payload);
    setUsers(db.getUsers());
    return profile;
  };

  return (
    <AuthContext.Provider
      value={{
        users,
        usersLoaded,
        currentUser,
        isAuthenticated,
        loginWithPin,
        loginWithBiometrics,
        logout,
        registerUser,
        deleteAccount,
        enrollBiometrics,
        removeBiometrics,
        updateTheme,
        updateCharts,
        updateCustomCategories,
        exportUserData,
        importUserData
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
