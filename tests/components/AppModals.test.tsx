import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { AppModals } from '../../src/components/AppModals';
import { EntryModal } from '../../src/components/EntryModal';
import { FoodModal } from '../../src/components/FoodModal';
import { AddChartModal } from '../../src/components/AddChartModal';
import { DeleteChartModal } from '../../src/components/DeleteChartModal';
import { DeleteGoalModal } from '../../src/components/DeleteGoalModal';

jest.mock('../../src/components/EntryModal', () => ({ EntryModal: jest.fn(() => <div>entry modal</div>) }));
jest.mock('../../src/components/FoodModal', () => ({ FoodModal: jest.fn(() => <div>food modal</div>) }));
jest.mock('../../src/components/AddChartModal', () => ({ AddChartModal: jest.fn(() => <div>chart modal</div>) }));
jest.mock('../../src/components/DeleteChartModal', () => ({ DeleteChartModal: jest.fn(() => <div>delete chart modal</div>) }));
jest.mock('../../src/components/DeleteGoalModal', () => ({ DeleteGoalModal: jest.fn(() => <div>delete goal modal</div>) }));

describe('AppModals', () => {
  it('renders every modal and passes the correct state, setters, data, and callbacks', () => {
    const values: any = {
      modal: { id: 'entry' }, setModal: jest.fn(), foodModal: { id: 'food' }, setFoodModal: jest.fn(),
      chartModal: { id: 'chart' }, setChartModal: jest.fn(), deleteChartModal: { id: 'delete-chart' },
      setDeleteChartModal: jest.fn(), deleteGoalModal: { id: 'delete-goal' }, setDeleteGoalModal: jest.fn(),
      theme: 'cybercore', tStyle: {}, isLight: false, activeData: { savings: [{ id: 's1' }] },
      handleModalSave: jest.fn(), handleFoodSave: jest.fn(), handleChartSave: jest.fn(),
      handleConfirmChartDelete: jest.fn(), handleRemoveGoalFromHere: jest.fn(),
      handleRemoveGoalEverywhere: jest.fn(), activeGoals: [{ id: 'g1' }]
    };
    const container = document.createElement('div');
    act(() => createRoot(container).render(<AppModals {...values} />));
    expect(container.textContent).toContain('entry modalfood modalchart modaldelete chart modaldelete goal modal');
    expect(EntryModal).toHaveBeenCalledWith(expect.objectContaining({ modal: values.modal, setModal: values.setModal, savingsData: values.activeData.savings, handleModalSave: values.handleModalSave }), undefined);
    expect(FoodModal).toHaveBeenCalledWith(expect.objectContaining({ modal: values.foodModal, setModal: values.setFoodModal, handleSave: values.handleFoodSave }), undefined);
    expect(AddChartModal).toHaveBeenCalledWith(expect.objectContaining({ modal: values.chartModal, goals: values.activeGoals, handleSave: values.handleChartSave }), undefined);
    expect(DeleteChartModal).toHaveBeenCalledWith(expect.objectContaining({ modal: values.deleteChartModal, handleConfirm: values.handleConfirmChartDelete }), undefined);
    expect(DeleteGoalModal).toHaveBeenCalledWith(expect.objectContaining({ modal: values.deleteGoalModal, onRemoveEverywhere: values.handleRemoveGoalEverywhere }), undefined);
  });

  it('falls back to an empty savings list', () => {
    act(() => createRoot(document.createElement('div')).render(<AppModals {...({
      modal: {}, foodModal: {}, chartModal: {}, deleteChartModal: {}, deleteGoalModal: {},
      activeData: {}, activeGoals: []
    } as any)} />));
    expect(EntryModal).toHaveBeenLastCalledWith(expect.objectContaining({ savingsData: [] }), undefined);
  });
});
