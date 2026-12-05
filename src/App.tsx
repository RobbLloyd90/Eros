import { useState, useEffect } from 'react';
import type { ThemeType, ModalState, FoodModalState, ChartModalState, ChartConfig, Entry, SavingsEntry, DebtEntry, Goal, FoodEntry, PrivacySettings, DeleteGoalModalState } from './types';
import { getThemeStyles } from './theme';
import { getChartSourceLabel } from './utils/chartDataEngine';
import { AuthProvider, useAuth } from './context/AuthContext';
import { useLedgerData } from './hooks/useLedgerData';
import { AppStateProvider, type AppView } from './context/AppStateContext';

import { GlobalStyles } from './components/GlobalStyles';
import { LiquidBackground } from './components/LiquidBackground';
import { Header } from './components/Header';
import { ViewRouter } from './components/ViewRouter';
import { AppModals } from './components/AppModals';
import { LockScreen } from './components/LockScreen';

const MainApp = () => {
  const { currentUser, updateTheme, updateCharts } = useAuth();
  const { ledger, currentYear, setCurrentYear, currentMonth, setCurrentMonth, goToCurrentMonth, activeMonthKey, activeGoals, activeFood, activeData, handleModalSave, handleFoodSave, handleRemoveEntry, handleRemoveFood, handleRemoveGoal, handleRemoveGoalEverywhere } = useLedgerData(currentUser);

  const [theme, setTheme] = useState<ThemeType>(currentUser?.theme || 'aero_g3');
  const [view, setView] = useState<AppView>('dashboard');
  const [charts, setCharts] = useState<ChartConfig[]>([]);

  // Modal States
  const [modal, setModal] = useState<ModalState>({ isOpen: false, mode: 'add', isGoal: false, bladeId: 'outflows', id: null, name: '', expected: '', actual: '', tag: 'fixed', targetAmount: '', targetDate: '', linkedSavings: [], interestRate: '', contribution: '', currentBalance: '', interestEarned: '', minimumPayment: '', actualPayment: '', interestAccrued: '', category: '' });
  const [foodModal, setFoodModal] = useState<FoodModalState>({ isOpen: false, mode: 'add', id: null, category: '', store: '', item: '', method: 'Debit/Cash', price: '', date: new Date().toISOString().split('T')[0] });
  const [chartModal, setChartModal] = useState<ChartModalState>({ isOpen: false, mode: 'add', id: null, title: '', type: 'pie', source: 'outflows', targetIds: [] });
  const [deleteChartModal, setDeleteChartModal] = useState<{ isOpen: boolean; chartId: string; chartTitle: string }>({ isOpen: false, chartId: '', chartTitle: '' });
  const [deleteGoalModal, setDeleteGoalModal] = useState<DeleteGoalModalState>({ isOpen: false, goalId: '', goalName: '' });
  const [privacySettings, setPrivacySettings] = useState<PrivacySettings>({ savings: 'blurred', credit: 'blurred' });

  useEffect(() => {
    if (currentUser) {
      setTheme(currentUser.theme);
      setCharts(currentUser.charts || [{ id: 'c1', title: 'Food Spend By Category', type: 'pie', source: 'food' }]);
    }
  }, [currentUser]);

  const handleThemeChange = (newTheme: ThemeType) => { setTheme(newTheme); updateTheme(newTheme); };

  const handleOpenAddModal = () => {
    if (view === 'food') { setFoodModal(prev => (
      {
        ...prev,
        isOpen: true,
        mode: 'add',
        id: null,
        category: '',
        store: '',
        item: '',
        method: 'Debit/Cash',
        price: '',
        date: new Date().toISOString().split('T')[0]
      }));
    } 
    else { setModal(prev => (
      {
        ...prev,
        isOpen: true,
        mode: 'add',
        id: null,
        name: '',
        expected: '',
        actual: '',
        targetAmount: '',
        targetDate: '',
        linkedSavings: [],
        interestRate: '',
        contribution: '',
        currentBalance: '',
        interestEarned: '',
        minimumPayment: '',
        actualPayment: '',
        interestAccrued: '',
        category: '',
        isRecurringContribution: false,
        isFixedInterestRate: false,
        paymentDate: '',
        previousPaymentDate: '',
        isRecurring: false,
        recurringFreq: undefined,
        fortnightStartWeek: undefined
      }));
    }
  };

  const openEditEntry = (bladeId: ModalState['bladeId'], entry: Entry | SavingsEntry | DebtEntry) => {
    const e = entry as Entry & SavingsEntry & DebtEntry;
    return setModal(prev => (
    {
      ...prev,
      isOpen: true,
      mode: 'edit',
      isGoal: false,
      bladeId,
      id: e.id,
      name: e.name,
      expected: e.expected?.toString() || '',
      actual: e.actual?.toString() || '',
      tag: e.tag || 'fixed',
      interestRate: e.interestRate?.toString() || '',
      contribution: e.contribution?.toString() || '',
      currentBalance: e.currentBalance?.toString() || '',
      interestEarned: e.interestEarned?.toString() || '',
      minimumPayment: e.minimumPayment?.toString() || '',
      actualPayment: e.actualPayment?.toString() || '',
      interestAccrued: e.interestAccrued?.toString() || '',
      category: e.category || '',
      isRecurringContribution: e.isRecurringContribution || false,
      isFixedInterestRate: e.isFixedInterestRate || false,
      paymentDate: e.paymentDate || '',
      previousPaymentDate: e.paymentDate || '',
      isRecurring: !!e.isRecurring,
      recurringFreq: e.recurringProfile?.frequency,
      fortnightStartWeek: e.recurringProfile?.fortnightStartWeek
    }));
  };

  const openEditGoal = (goal: Goal) => setModal(prev => (
    {
      ...prev,
      isOpen: true,
      mode: 'edit',
      isGoal: true,
      bladeId: 'goals',
      id: goal.id,
      name: goal.name,
      targetAmount: goal.targetAmount.toString(),
      targetDate: goal.targetDate,
      linkedSavings: goal.linkedSavings
    }));

  const openDeleteGoal = (goal: Goal) => setDeleteGoalModal({ isOpen: true, goalId: goal.id, goalName: goal.name });
  const handleRemoveGoalFromHere = () => handleRemoveGoal(deleteGoalModal.goalId);
  const handleRemoveGoalEverywhereConfirm = () => handleRemoveGoalEverywhere(deleteGoalModal.goalId);

  // Editing an existing entry closes the modal after saving; adding one clears the fields so
  // the user can keep logging more entries without reopening the modal each time.
  const handleEntryModalSave = () => {
    handleModalSave(modal);
    if (modal.mode === 'edit') {
      setModal(prev => ({ ...prev, isOpen: false }));
    } else {
      setModal(prev => ({
        ...prev,
        id: null,
        name: '',
        expected: '',
        actual: '',
        targetAmount: '',
        targetDate: '',
        linkedSavings: [],
        interestRate: '',
        contribution: '',
        currentBalance: '',
        interestEarned: '',
        minimumPayment: '',
        actualPayment: '',
        interestAccrued: '',
        category: '',
        isRecurringContribution: false,
        isFixedInterestRate: false,
        paymentDate: '',
        previousPaymentDate: '',
        isRecurring: false,
        recurringFreq: undefined,
        fortnightStartWeek: undefined
      }));
    }
  };

  const openEditFood = (food: FoodEntry) => setFoodModal(
    {
      isOpen: true,
      mode: 'edit',
      id: food.id,
      category: food.category,
      store: food.store,
      item: food.item,
      method: food.method,
      price: food.price.toString(),
      date: food.date
    });

  // Same pattern as the entry modal: editing closes the popup, logging a new item clears the fields.
  const handleFoodModalSave = () => {
    handleFoodSave(foodModal);
    if (foodModal.mode === 'edit') {
      setFoodModal(prev => ({ ...prev, isOpen: false }));
    } else {
      setFoodModal(prev => ({
        ...prev,
        id: null,
        category: '',
        store: '',
        item: '',
        price: '',
        date: new Date().toISOString().split('T')[0]
      }));
    }
  };

  const handleChartSave = () => {
    const chartData: ChartConfig = { 
      id: chartModal.mode === 'add' ? Date.now().toString() : chartModal.id!, 
      title: getChartSourceLabel(chartModal.source), 
      type: chartModal.type, 
      source: chartModal.source,
      targetIds: chartModal.targetIds 
    };
    
    const newChartsArray = chartModal.mode === 'add' ? [...charts, chartData] : charts.map(c => c.id === chartModal.id ? chartData : c);
    setCharts(newChartsArray); 
    updateCharts(newChartsArray); 
    setChartModal(prev => ({ ...prev, isOpen: false }));
  };

  const handleConfirmChartDelete = () => {
    const newChartsArray = charts.filter(c => c.id !== deleteChartModal.chartId);
    setCharts(newChartsArray); updateCharts(newChartsArray); setDeleteChartModal({ isOpen: false, chartId: '', chartTitle: '' });
  };

  const tStyle = getThemeStyles(theme);
  const isLight = theme === 'aero_g3';

    const inflowTotal = (activeData.inflows || []).reduce((sum, e) => sum + (e.actual || 0), 0);
    const outflowTotal = (activeData.outflows || []).reduce((sum, e) => sum + (e.actual || 0), 0);
    const savingsContribution = (activeData.savings || []).reduce((sum, s) => sum + (s.contribution || 0), 0);
    const debtRepayments = (activeData.debt || []).reduce((sum, d) => sum + (d.actualPayment || 0), 0);
    const currentMargin = inflowTotal - outflowTotal - savingsContribution - debtRepayments;



  return (
    <>
      <GlobalStyles />
      <div style={
        {
          position: 'relative',
          height: '100vh',
          width: '100vw',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          ...tStyle.screen
        }}>
        <LiquidBackground theme={theme} />
        <div style={
          {
            position: 'relative',
            zIndex: 10,
            display: 'flex',
            flexDirection: 'column',
            height: '100%' }}>
          
          <Header
          theme={theme}
          isLight={isLight}
          tStyle={tStyle}
          currentView={view as any}
          currentYear={currentYear}
          currentMonth={currentMonth}
          onBackToDashboard={() => { goToCurrentMonth(); setView('dashboard'); }}
          onBackToYear={() => setView('year')}
          onNavigateToSettings={() => setView('settings')}
          openAddModal={handleOpenAddModal}
          currentMargin={currentMargin} />

          <AppStateProvider
          value={{
            view,
            setView,
            theme,
            tStyle,
            isLight,
            handleThemeChange,
            ledger,
            currentYear,
            currentMonth,
            setCurrentYear,
            setCurrentMonth,
            charts,
            activeMonthKey,
            activeData,
            activeGoals,
            activeFood,
            setChartModal,
            setDeleteChartModal,
            openEditFood,
            handleRemoveFood,
            openEditEntry,
            handleRemoveEntry,
            openEditGoal,
            openDeleteGoal,
            privacySettings,
            setPrivacySettings
          }}>
            <ViewRouter />
          </AppStateProvider>
        </div>

        <AppModals
        modal={modal}
        setModal={setModal}
        foodModal={foodModal}
        setFoodModal={setFoodModal}
        chartModal={chartModal}
        setChartModal={setChartModal}
        deleteChartModal={deleteChartModal}
        setDeleteChartModal={setDeleteChartModal}
        deleteGoalModal={deleteGoalModal}
        setDeleteGoalModal={setDeleteGoalModal}
        theme={theme}
        tStyle={tStyle}
        isLight={isLight}
        activeData={activeData}
        activeGoals={activeGoals}
        handleModalSave={handleEntryModalSave}
        handleFoodSave={handleFoodModalSave}
        handleChartSave={handleChartSave}
        handleConfirmChartDelete={handleConfirmChartDelete}
        handleRemoveGoalFromHere={handleRemoveGoalFromHere}
        handleRemoveGoalEverywhere={handleRemoveGoalEverywhereConfirm} />
      </div>
    </>
  );
};

export default function App() { return ( <AuthProvider><AuthWrapper /></AuthProvider> ); }
const AuthWrapper = () => { const { isAuthenticated } = useAuth(); return isAuthenticated ? <MainApp /> : <LockScreen />; };