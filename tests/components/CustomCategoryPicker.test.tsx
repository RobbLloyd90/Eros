import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { CustomCategoryPicker } from '../../src/components/CustomCategoryPicker';

const tStyle = { colors: { primary: '#fff', secondary: '#aaa', metricBg: '#111', pos: '#0f0', neg: '#f00' } };

const setInput = (input: HTMLInputElement, value: string) => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
};

describe('CustomCategoryPicker', () => {
  let root: Root;
  let container: HTMLDivElement;
  let props: {
    value: string;
    customCategories: string[];
    onSelect: jest.Mock;
    onAddCategory: jest.Mock;
    onRemoveCategory: jest.Mock;
  };

  const render = (overrides: Partial<typeof props> = {}) => {
    props = { value: '', customCategories: ['Brunch'], onSelect: jest.fn(), onAddCategory: jest.fn(), onRemoveCategory: jest.fn(), ...overrides };
    act(() => root.render(
      <CustomCategoryPicker id="food-category" label="CATEGORY" presets={['Food', 'Coffee']} inputStyle={{}} labelStyle={{}} tStyle={tStyle} {...props} />
    ));
  };
  const trigger = () => container.querySelector('#food-category') as HTMLButtonElement;
  const button = (text: string) => Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.trim() === text) as HTMLButtonElement;
  const open = () => act(() => trigger().click());
  const startAdding = () => {
    open();
    act(() => button('Add New Category...').click());
  };
  const newCategoryInput = () => container.querySelector('input[aria-label="New category name"]') as HTMLInputElement;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it('shows a placeholder until a category is chosen and toggles the list', () => {
    render();
    expect(trigger().textContent).toContain('Select a category...');
    expect(container.querySelector('[role="listbox"]')).toBeNull();
    open();
    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    const options = Array.from(container.querySelectorAll('[role="option"]')).map((o) => o.textContent);
    expect(options).toEqual(['Food', 'Coffee', 'Brunch']);
    open();
    expect(container.querySelector('[role="listbox"]')).toBeNull();
  });

  it('selects presets and custom categories, marking the current choice', () => {
    render({ value: 'Brunch' });
    expect(trigger().textContent).toContain('Brunch');
    open();
    const selected = container.querySelector('[aria-selected="true"]');
    expect(selected?.textContent).toBe('Brunch');
    act(() => button('Coffee').click());
    expect(props.onSelect).toHaveBeenCalledWith('Coffee');
    expect(container.querySelector('[role="listbox"]')).toBeNull();
    open();
    act(() => (container.querySelector('[role="option"]:nth-child(3) button') as HTMLButtonElement).click());
    expect(props.onSelect).toHaveBeenLastCalledWith('Brunch');
  });

  it('only offers removal for custom categories', () => {
    render();
    open();
    expect(container.querySelector('[aria-label="Remove Brunch category"]')).not.toBeNull();
    expect(container.querySelector('[aria-label="Remove Food category"]')).toBeNull();
    act(() => (container.querySelector('[aria-label="Remove Brunch category"]') as HTMLButtonElement).click());
    expect(props.onRemoveCategory).toHaveBeenCalledWith('Brunch');
    expect(props.onSelect).not.toHaveBeenCalled();
  });

  it('adds a trimmed new category, saves it, and selects it', () => {
    render();
    startAdding();
    expect(container.querySelector('[role="listbox"]')).toBeNull();
    expect(button('ADD').disabled).toBe(true);
    act(() => setInput(newCategoryInput(), '  Takeaway  '));
    act(() => button('ADD').click());
    expect(props.onAddCategory).toHaveBeenCalledWith('Takeaway');
    expect(props.onSelect).toHaveBeenCalledWith('Takeaway');
    expect(newCategoryInput()).toBeNull();
  });

  it('submits with Enter and reuses an existing category case-insensitively', () => {
    render();
    startAdding();
    act(() => setInput(newCategoryInput(), 'coffee'));
    act(() => newCategoryInput().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })));
    expect(props.onAddCategory).not.toHaveBeenCalled();
    expect(props.onSelect).toHaveBeenCalledWith('Coffee');
  });

  it('selects the preset when an abbreviation is typed instead of adding a duplicate', () => {
    props = { value: '', customCategories: [], onSelect: jest.fn(), onAddCategory: jest.fn(), onRemoveCategory: jest.fn() };
    act(() => root.render(
      <CustomCategoryPicker id="food-category" label="CATEGORY" presets={['Lifetime ISA']} aliases={{ lisa: 'Lifetime ISA' }}
        inputStyle={{}} labelStyle={{}} tStyle={tStyle} {...props} />
    ));
    startAdding();
    act(() => setInput(newCategoryInput(), 'LISA'));
    act(() => button('ADD').click());
    expect(props.onAddCategory).not.toHaveBeenCalled();
    expect(props.onSelect).toHaveBeenCalledWith('Lifetime ISA');
  });

  it('ignores blank names and can be cancelled with the button or Escape', () => {
    render();
    startAdding();
    act(() => setInput(newCategoryInput(), '   '));
    act(() => newCategoryInput().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })));
    expect(props.onAddCategory).not.toHaveBeenCalled();
    expect(props.onSelect).not.toHaveBeenCalled();

    act(() => (container.querySelector('[aria-label="Cancel new category"]') as HTMLButtonElement).click());
    expect(newCategoryInput()).toBeNull();

    startAdding();
    act(() => newCategoryInput().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
    expect(newCategoryInput()).toBeNull();
  });

  it('keeps showing a selected category even after it is removed from the list', () => {
    render({ value: 'Brunch', customCategories: [] });
    expect(trigger().textContent).toContain('Brunch');
    open();
    expect(Array.from(container.querySelectorAll('[role="option"]')).map((o) => o.textContent)).toEqual(['Food', 'Coffee']);
  });
});
