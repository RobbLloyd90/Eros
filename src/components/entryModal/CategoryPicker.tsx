import React from 'react';
import type { ModalState } from '../../types';
import { useCustomCategories } from '../../hooks/useCustomCategories';
import { CustomCategoryPicker } from '../CustomCategoryPicker';

interface CategoryPickerProps {
  modal: ModalState;
  setModal: React.Dispatch<React.SetStateAction<ModalState>>;
  inputStyle: React.CSSProperties;
  labelStyle: React.CSSProperties;
  tStyle: React.ComponentProps<typeof CustomCategoryPicker>['tStyle'];
}

/** Category picker for incoming/outgoing entries, with saved custom categories per blade. */
export const CategoryPicker: React.FC<CategoryPickerProps> = ({ modal, setModal, inputStyle, labelStyle, tStyle }) => {
  const { presets, categories, addCategory, removeCategory } = useCustomCategories(modal.bladeId === 'inflows' ? 'inflows' : 'outflows');

  return (
    <CustomCategoryPicker
      id="entry-category"
      label="CATEGORY"
      value={modal.category}
      presets={presets}
      customCategories={categories}
      onSelect={(category) => setModal((prev) => ({ ...prev, category }))}
      onAddCategory={addCategory}
      onRemoveCategory={removeCategory}
      inputStyle={inputStyle}
      labelStyle={labelStyle}
      tStyle={tStyle}
    />
  );
};
