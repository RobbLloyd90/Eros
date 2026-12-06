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

/** Category picker for incoming, outgoing, and savings entries, with saved custom categories per blade. */
export const CategoryPicker: React.FC<CategoryPickerProps> = ({ modal, setModal, inputStyle, labelStyle, tStyle }) => {
  const scope = modal.bladeId === 'inflows' || modal.bladeId === 'savings' ? modal.bladeId : 'outflows';
  const { presets, categories, aliases, addCategory, removeCategory } = useCustomCategories(scope);

  return (
    <CustomCategoryPicker
      id="entry-category"
      label="CATEGORY"
      value={modal.category}
      presets={presets}
      customCategories={categories}
      aliases={aliases}
      onSelect={(category) => setModal((prev) => ({ ...prev, category }))}
      onAddCategory={addCategory}
      onRemoveCategory={removeCategory}
      inputStyle={inputStyle}
      labelStyle={labelStyle}
      tStyle={tStyle}
    />
  );
};
