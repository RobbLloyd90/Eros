import React from 'react';
import { X } from 'lucide-react';
import type { ThemeType, FoodModalState } from '../types';
import { ModalBackdrop } from './ModalBackdrop';
import { getInputStyle, getLabelStyle, getPrimaryButtonStyle } from '../utils/formStyles';
import { getLabelFontFamily } from '../utils/themeUtils';
import { useCustomCategories } from '../hooks/useCustomCategories';
import { CustomCategoryPicker } from './CustomCategoryPicker';

interface FoodModalProps {
  modal: FoodModalState;
  setModal: React.Dispatch<React.SetStateAction<FoodModalState>>;
  theme: ThemeType;
  tStyle: any;
  isLight: boolean;
  handleSave: () => void;
}

export const FoodModal: React.FC<FoodModalProps> = ({ modal, setModal, theme, tStyle, isLight, handleSave }) => {
  const { presets, categories, addCategory, removeCategory } = useCustomCategories('food');
  const inputStyle = getInputStyle(tStyle, theme, isLight);
  const labelStyle = getLabelStyle(tStyle, theme);

  return (
    <ModalBackdrop isOpen={modal.isOpen} isLight={isLight} tStyle={tStyle}>
      <div
        style={{
          padding: '20px',
          borderBottom: isLight ? `1px solid rgba(0,0,0,0.05)` : `1px solid rgba(255,255,255,0.1)`,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}
      >
        <span
          style={{
            fontSize: '12px',
            fontWeight: 'bold',
            letterSpacing: '1.5px',
            color: tStyle.colors.secondary,
            fontFamily: getLabelFontFamily(theme)
          }}
        >
          {modal.mode === 'add' ? 'LOG ITEM' : 'EDIT ITEM'}
        </span>
        <button
          type="button"
          style={{ background: 'none', border: 'none', cursor: 'pointer' }}
          onClick={() => setModal((prev) => ({ ...prev, isOpen: false }))}
        >
          <X size={20} color={tStyle.colors.secondary} />
        </button>
      </div>

      <div
        style={{
          padding: '20px',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
          overflowY: 'auto',
          maxHeight: '70vh'
        }}
      >
        <CustomCategoryPicker
          id="food-category"
          label="CATEGORY"
          value={modal.category}
          presets={presets}
          customCategories={categories}
          onSelect={(category) => setModal((prev) => ({ ...prev, category }))}
          onAddCategory={addCategory}
          onRemoveCategory={removeCategory}
          inputStyle={inputStyle}
          labelStyle={labelStyle as React.CSSProperties}
          tStyle={tStyle}
        />

        <div>
          <label htmlFor="food-store" style={labelStyle as any}>STORE NAME</label>
          <input
            id="food-store"
            style={inputStyle}
            placeholder="Coffee Shop"
            value={modal.store}
            onChange={(e) => setModal({ ...modal, store: e.target.value })}
          />
        </div>
        <div>
          <label htmlFor="food-item" style={labelStyle as any}>ITEM DESCRIPTION</label>
          <input
            id="food-item"
            style={inputStyle}
            placeholder="Coffee Beans"
            value={modal.item}
            onChange={(e) => setModal({ ...modal, item: e.target.value })}
          />
        </div>

        <div style={{ display: 'flex', gap: '12px' }}>
          <div style={{ flex: 1 }}>
            <label htmlFor="food-method" style={labelStyle as any}>PAYMENT METHOD</label>
            <select
              id="food-method"
              style={inputStyle}
              value={modal.method}
              onChange={(e) => setModal({ ...modal, method: e.target.value as any })}
            >
              <option value="Debit/Cash">Debit / Cash</option>
              <option value="Credit">Credit</option>
            </select>
          </div>
          <div style={{ flex: 1 }}>
            <label htmlFor="food-price" style={labelStyle as any}>PRICE (£)</label>
            <input
              id="food-price"
              style={inputStyle}
              type="number"
              placeholder="14.50"
              value={modal.price}
              onChange={(e) => setModal({ ...modal, price: e.target.value })}
            />
          </div>
        </div>

        <div>
          <label htmlFor="food-date" style={labelStyle as any}>TRANSACTION DATE</label>
          <input
            id="food-date"
            style={inputStyle}
            type="date"
            value={modal.date}
            onChange={(e) => setModal({ ...modal, date: e.target.value })}
          />
        </div>

        <button type="button" style={getPrimaryButtonStyle(tStyle, theme, isLight)} onClick={handleSave}>
          SAVE ENTRY
        </button>
      </div>
    </ModalBackdrop>
  );
};

