import React from 'react';
import { Settings, Plus, Home, LucideChevronUpCircle } from 'lucide-react';
import type { ThemeType } from '../types';
import { MONTH_NAMES } from '../config';
import { getLabelFontFamily } from '../utils/themeUtils';

interface HeaderProps {
  theme: ThemeType;
  isLight: boolean;
  tStyle: any;
  currentView: 'dashboard' | 'years' | 'year' | 'month' | 'food' | 'settings';
  currentYear: number;
  currentMonth: number;
  onBackToDashboard: () => void;
  onBackToYear: () => void;
  onViewActiveYears: () => void;
  onNavigateToSettings: () => void;
  openAddModal: () => void;
  currentMargin?: number;
}

export const Header: React.FC<HeaderProps> = ({
  theme,
  isLight,
  tStyle,
  currentView,
  currentYear,
  currentMonth,
  onBackToDashboard,
  onBackToYear,
  onViewActiveYears,
  onNavigateToSettings,
  openAddModal,
  currentMargin

}) => {

  const marginString = `${(currentMargin || 0) >= 0 ? '+' : '-'}£${Math.abs(currentMargin || 0).toFixed(2)}`;
  const currentMonthName = MONTH_NAMES[currentMonth - 1]?.toUpperCase() || '';

  let displayTitle = 'Dashboard';

  if (currentView === 'years') displayTitle = 'ACTIVE YEARS';
  if (currentView === 'year') displayTitle = `CALENDAR YEAR [${currentYear}]`;
  if (currentView === 'month') displayTitle = `MONTH`;
  if (currentView === 'food') displayTitle = `FOOD BUDGET`;
  if (currentView === 'settings') displayTitle = 'SYSTEM SETTINGS';

  return (
    <div style={{ padding: '24px 16px 16px 16px', flexShrink: 0, ...tStyle.header }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {currentView !== 'dashboard' && (
            <button
              type="button"
              aria-label="Return to dashboard"
              onClick={onBackToDashboard}
              style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', padding: 0, width: '44px', height: '44px', alignItems: 'center', justifyContent: 'center' }}
            >
              <Home size={36} color={tStyle.colors.primary} />
            </button>
          )}
          {currentView === 'month' && (
            <button
              type="button"
              aria-label="View all months"
              onClick={onBackToYear}
              style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', padding: 0, width: '44px', height: '44px', alignItems: 'center', justifyContent: 'center' }}
            >
              <LucideChevronUpCircle size={36} color={tStyle.colors.primary} />
            </button>
          )}
          {currentView === 'year' && (
            <button
              type="button"
              aria-label="View active years"
              onClick={onViewActiveYears}
              style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', padding: 0, width: '44px', height: '44px', alignItems: 'center', justifyContent: 'center' }}
            >
              <LucideChevronUpCircle size={36} color={tStyle.colors.primary} />
            </button>
          )}
          <span
            style={{
              color: tStyle.colors.secondary,
              letterSpacing: '2px',
              fontWeight: 'bold',
              fontSize: '11px',
              fontFamily: getLabelFontFamily(theme)
            }}
          >
            {displayTitle}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          {currentView !== 'settings' && (
            <button
              onClick={onNavigateToSettings}
              style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', padding: 0 }}
            >
              <Settings size={24} color={tStyle.colors.secondary} />
            </button>
          )}

          {(currentView === 'month' || currentView === 'food') && (
            <button
              style={{
                background: isLight
                  ? 'linear-gradient(180deg, rgba(255,255,255,0.8) 0%, rgba(255,255,255,0.2) 100%)'
                  : tStyle.colors.metricBg,
                border: isLight ? '1px solid rgba(255,255,255,0.9)' : '1px solid rgba(128,128,128,0.2)',
                boxShadow: isLight
                  ? 'inset 0 1px 1px rgba(255,255,255,1), 0 2px 4px rgba(0,0,0,0.05)'
                  : 'inset 0 1px 1px rgba(255,255,255,0.2)',
                borderRadius: '50%',
                width: '30px',
                height: '30px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: tStyle.colors.primary,
                cursor: 'pointer'
              }}
              onClick={openAddModal}
            >
              <Plus size={16} strokeWidth={3} />
            </button>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <div>
          <div
            style={{
              fontSize: '9px',
              color: tStyle.colors.secondary,
              letterSpacing: '1px',
              marginBottom: '4px',
              fontWeight: isLight ? 700 : 'normal',
              fontFamily: getLabelFontFamily(theme)
            }}
          >
            Budget Remaing [{currentMonthName}]
          </div>
          <div
            style={{
              fontSize: '22px',
              fontWeight: 'bold',
              ...tStyle.value,
              color: (currentMargin || 0) >= 0 ? tStyle.colors.pos : tStyle.value.neg
            }}
          >
            {marginString}
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div
            style={{
              fontSize: '9px',
              color: tStyle.colors.secondary,
              letterSpacing: '1px',
              marginBottom: '4px',
              fontWeight: isLight ? 700 : 'normal',
              fontFamily: getLabelFontFamily(theme)
            }}
          >
          </div>
        </div>
      </div>
    </div>
  );
};
