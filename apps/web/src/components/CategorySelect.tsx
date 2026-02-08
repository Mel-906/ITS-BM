import { useState, useEffect } from 'react';
import { DEFAULT_CATEGORIES } from '@its-bm/shared';

interface CategorySelectProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  error?: string;
}

const CUSTOM_OPTION = '__custom__';

/**
 * カテゴリ選択コンポーネント
 * - デフォルトカテゴリのドロップダウン
 * - 「その他（カスタム入力）」選択時はテキスト入力表示
 */
export function CategorySelect({
  value,
  onChange,
  disabled = false,
  error,
}: CategorySelectProps) {
  // 現在の値がデフォルトカテゴリかどうかを判定
  const isDefaultCategory = DEFAULT_CATEGORIES.includes(value as typeof DEFAULT_CATEGORIES[number]);
  const [isCustom, setIsCustom] = useState(!isDefaultCategory && value !== '');
  const [customValue, setCustomValue] = useState(isCustom ? value : '');

  // 値が外部から変更された場合の同期
  useEffect(() => {
    const isDefault = DEFAULT_CATEGORIES.includes(value as typeof DEFAULT_CATEGORIES[number]);
    if (!isDefault && value !== '') {
      setIsCustom(true);
      setCustomValue(value);
    } else {
      setIsCustom(false);
      setCustomValue('');
    }
  }, [value]);

  const handleSelectChange = (selectedValue: string) => {
    if (selectedValue === CUSTOM_OPTION) {
      setIsCustom(true);
      setCustomValue('');
      onChange('');
    } else {
      setIsCustom(false);
      setCustomValue('');
      onChange(selectedValue);
    }
  };

  const handleCustomInputChange = (inputValue: string) => {
    setCustomValue(inputValue);
    onChange(inputValue);
  };

  return (
    <div className="space-y-2">
      <select
        value={isCustom ? CUSTOM_OPTION : value}
        onChange={(e) => handleSelectChange(e.target.value)}
        disabled={disabled}
        className={`w-full px-3 py-2 border-2 border-black focus:outline-none focus:ring-2 focus:ring-gray-500 focus:border-black disabled:bg-gray-100 disabled:cursor-not-allowed text-sm ${
          error ? 'border-red-500' : 'border-black'
        }`}
      >
        <option value="">カテゴリを選択...</option>
        {DEFAULT_CATEGORIES.map((category) => (
          <option key={category} value={category}>
            {category}
          </option>
        ))}
        <option value={CUSTOM_OPTION}>その他（カスタム入力）</option>
      </select>

      {isCustom && (
        <input
          type="text"
          value={customValue}
          onChange={(e) => handleCustomInputChange(e.target.value)}
          placeholder="カテゴリ名を入力..."
          disabled={disabled}
          className={`w-full px-3 py-2 border-2 border-black focus:outline-none focus:ring-2 focus:ring-gray-500 focus:border-black disabled:bg-gray-100 disabled:cursor-not-allowed text-sm ${
            error ? 'border-red-500' : 'border-black'
          }`}
        />
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}

export default CategorySelect;
