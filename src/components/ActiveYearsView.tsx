import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { useAppState } from '../context/AppStateContext';
import { getLabelFontFamily, getMonoFontFamily } from '../utils/themeUtils';

const MONTH_KEY_PATTERN = /^(\d{4})-(0[1-9]|1[0-2])$/;

export const ActiveYearsView: React.FC = () => {
  const { ledger, theme, tStyle, isLight, setCurrentYear, setView } = useAppState();
  const activeYears = useMemo(
    () =>
      Array.from(
        new Set(
          Object.keys(ledger).flatMap((monthKey) => {
            const match = MONTH_KEY_PATTERN.exec(monthKey);
            return match ? [Number(match[1])] : [];
          })
        )
      ).sort((a, b) => a - b),
    [ledger]
  );

  const onSelectYear = (year: number) => {
    setCurrentYear(year);
    setView('year');
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 1.05 }}
      style={{
        padding: '0 16px 24px',
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: '12px',
        height: '100%',
        alignContent: activeYears.length > 0 ? 'center' : 'start',
        overflowY: 'auto',
        touchAction: 'pan-y'
      }}
    >
      {activeYears.length > 0 ? (
        activeYears.map((year) => (
          <motion.button
            type="button"
            key={year}
            whileTap={{ scale: 0.94 }}
            onClick={() => onSelectYear(year)}
            style={{
              minHeight: '88px',
              cursor: 'pointer',
              ...tStyle.row,
              background: isLight ? 'rgba(255,255,255,0.65)' : tStyle.colors.metricBg,
              color: tStyle.colors.primary,
              fontSize: '22px',
              fontWeight: 'bold',
              fontFamily: getMonoFontFamily(theme, isLight)
            }}
          >
            {year}
          </motion.button>
        ))
      ) : (
        <div
          style={{
            gridColumn: '1 / -1',
            marginTop: '24px',
            padding: '24px 16px',
            textAlign: 'center',
            ...tStyle.row,
            color: tStyle.colors.secondary,
            fontSize: '11px',
            letterSpacing: '1px',
            fontFamily: getLabelFontFamily(theme)
          }}
        >
          NO ACTIVE YEARS YET
        </div>
      )}
    </motion.div>
  );
};
