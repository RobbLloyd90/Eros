import React from 'react';
import type { ModalState } from '../../types';

interface RecurringOutgoingSectionProps {
  modal: ModalState;
  setModal: React.Dispatch<React.SetStateAction<ModalState>>;
  isLight: boolean;
  tStyle: { colors: { metricBg: string; primary: string } };
  labelStyle: React.CSSProperties;
}

/** "Repeat monthly" toggle for outgoing entries; checked entries carry into each following month. */
export const RecurringOutgoingSection: React.FC<RecurringOutgoingSectionProps> = ({
  modal,
  setModal,
  isLight,
  tStyle,
  labelStyle
}) => (
  <div style={{ backgroundColor: tStyle.colors.metricBg, padding: '12px', borderRadius: '8px', border: isLight ? `1px solid rgba(0,0,0,0.1)` : `1px solid rgba(255,255,255,0.1)` }}>
    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', minHeight: '44px', ...labelStyle }}>
      <input
        type="checkbox"
        checked={!!modal.isRecurring}
        onChange={(e) => setModal({ ...modal, isRecurring: e.target.checked })}
      />
      <span style={{ fontSize: '12px', color: tStyle.colors.primary }}>REPEAT EVERY MONTH</span>
    </label>
  </div>
);
