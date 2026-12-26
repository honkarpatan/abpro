import { CustomSelect } from '../../reusable/CustomSelect.js';

/**
 * Shared reusable custom dropdown wrapper delegating to CustomSelect
 * (single source of truth, zero native <select>).
 * @param {Array<{ value: string, label: string, badge?: string, disabled?: boolean }>} options
 * @param {string} selectedValue
 * @param {(value: string, option?: object|null) => void} onChange
 * @returns {HTMLElement}
 */
export function createCustomSelect(options, selectedValue, onChange) {
  const select = new CustomSelect({
    options,
    value: selectedValue,
    onChange,
  });
  return select.el;
}