import React, { useState } from 'react';
import { ChevronDown, Plus, X } from 'lucide-react';
import { findCategory } from '../utils/categories';

interface CustomCategoryPickerProps {
  id: string;
  label: string;
  value: string;
  presets: string[];
  customCategories: string[];
  /** Lowercase abbreviation -> preset, e.g. 'lisa' -> 'Lifetime ISA'. */
  aliases?: Record<string, string>;
  onSelect: (category: string) => void;
  onAddCategory: (category: string) => void;
  onRemoveCategory: (category: string) => void;
  inputStyle: React.CSSProperties;
  labelStyle: React.CSSProperties;
  tStyle: { colors: { primary: string; secondary: string; metricBg: string; pos: string; neg: string } };
}

const rowStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', minHeight: '44px' };
const bareButton: React.CSSProperties = { background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', font: 'inherit' };

/**
 * Category dropdown with user-created categories. Presets are fixed; custom categories can be
 * added (saved for future use) or removed with an X. Removing only hides it from this list, so
 * existing entries keep their category.
 */
export const CustomCategoryPicker: React.FC<CustomCategoryPickerProps> = ({
  id,
  label,
  value,
  presets,
  customCategories,
  aliases,
  onSelect,
  onAddCategory,
  onRemoveCategory,
  inputStyle,
  labelStyle,
  tStyle
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [draft, setDraft] = useState('');
  const listId = `${id}-list`;

  const choose = (category: string) => {
    onSelect(category);
    setIsOpen(false);
  };

  const startAdding = () => {
    setIsOpen(false);
    setIsAdding(true);
    setDraft('');
  };

  const cancelAdding = () => {
    setIsAdding(false);
    setDraft('');
  };

  const confirmAdd = () => {
    const name = draft.trim();
    if (!name) return;
    const existing = findCategory(name, [...presets, ...customCategories], aliases);
    if (!existing) onAddCategory(name);
    onSelect(existing ?? name);
    cancelAdding();
  };

  const optionStyle = (category: string): React.CSSProperties => ({
    ...bareButton,
    flex: 1,
    textAlign: 'left',
    padding: '0 12px',
    minHeight: '44px',
    fontWeight: category === value ? 700 : 400,
    color: category === value ? tStyle.colors.pos : tStyle.colors.primary
  });

  return (
    <div onKeyDown={(e) => e.key === 'Escape' && (setIsOpen(false), cancelAdding())}>
      <label htmlFor={id} style={labelStyle}>{label}</label>
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listId}
        onClick={() => setIsOpen((open) => !open)}
        style={{ ...inputStyle, ...rowStyle, justifyContent: 'space-between', cursor: 'pointer', textAlign: 'left' }}
      >
        <span style={{ color: value ? tStyle.colors.primary : tStyle.colors.secondary }}>{value || 'Select a category...'}</span>
        <ChevronDown size={16} color={tStyle.colors.secondary} />
      </button>

      {isOpen && (
        <ul
          id={listId}
          role="listbox"
          aria-label={label}
          style={{ listStyle: 'none', margin: '8px 0 0', padding: '4px 0', borderRadius: '8px', backgroundColor: tStyle.colors.metricBg, maxHeight: '240px', overflowY: 'auto', touchAction: 'pan-y' }}
        >
          {presets.map((category) => (
            <li key={category} role="option" aria-selected={category === value} style={rowStyle}>
              <button type="button" style={optionStyle(category)} onClick={() => choose(category)}>{category}</button>
            </li>
          ))}
          {customCategories.map((category) => (
            <li key={category} role="option" aria-selected={category === value} style={rowStyle}>
              <button type="button" style={optionStyle(category)} onClick={() => choose(category)}>{category}</button>
              <button
                type="button"
                aria-label={`Remove ${category} category`}
                onClick={() => onRemoveCategory(category)}
                style={{ ...bareButton, ...rowStyle, justifyContent: 'center', minWidth: '44px' }}
              >
                <X size={16} color={tStyle.colors.neg} />
              </button>
            </li>
          ))}
          <li style={rowStyle}>
            <button type="button" style={{ ...optionStyle(''), display: 'flex', alignItems: 'center', gap: '6px', color: tStyle.colors.pos }} onClick={startAdding}>
              <Plus size={14} /> Add New Category...
            </button>
          </li>
        </ul>
      )}

      {isAdding && (
        <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
          <input
            aria-label="New category name"
            style={{ ...inputStyle, flex: 1, minHeight: '44px' }}
            placeholder="New category name"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), confirmAdd())}
            autoFocus
          />
          <button
            type="button"
            onClick={confirmAdd}
            disabled={!draft.trim()}
            style={{ ...bareButton, minHeight: '44px', padding: '0 14px', borderRadius: '8px', fontWeight: 700, backgroundColor: tStyle.colors.pos, color: '#fff', opacity: draft.trim() ? 1 : 0.5 }}
          >
            ADD
          </button>
          <button
            type="button"
            aria-label="Cancel new category"
            onClick={cancelAdding}
            style={{ ...bareButton, ...rowStyle, justifyContent: 'center', minWidth: '44px' }}
          >
            <X size={18} color={tStyle.colors.secondary} />
          </button>
        </div>
      )}
    </div>
  );
};
