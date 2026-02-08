import { useState, type KeyboardEvent } from 'react';

interface TagInputProps {
  tags: string[];
  onChange: (tags: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
}

/**
 * タグ入力コンポーネント
 * - 入力フィールド + 追加ボタン
 * - 追加されたタグをバッジで表示
 * - 各タグに削除ボタン
 */
export function TagInput({
  tags,
  onChange,
  placeholder = 'タグを入力...',
  disabled = false,
}: TagInputProps) {
  const [inputValue, setInputValue] = useState('');

  const addTag = (tag: string) => {
    const trimmedTag = tag.trim();
    if (trimmedTag && !tags.includes(trimmedTag)) {
      onChange([...tags, trimmedTag]);
    }
    setInputValue('');
  };

  const addMultipleTags = (input: string) => {
    // カンマ区切りで複数のタグを追加
    const newTags = input
      .split(',')
      .map((t) => t.trim())
      .filter((t) => t && !tags.includes(t));

    if (newTags.length > 0) {
      onChange([...tags, ...newTags]);
    }
    setInputValue('');
  };

  const removeTag = (tagToRemove: string) => {
    onChange(tags.filter((tag) => tag !== tagToRemove));
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (inputValue.includes(',')) {
        addMultipleTags(inputValue);
      } else {
        addTag(inputValue);
      }
    }
  };

  const handleAddClick = () => {
    if (inputValue.includes(',')) {
      addMultipleTags(inputValue);
    } else {
      addTag(inputValue);
    }
  };

  return (
    <div className="space-y-2">
      {/* 入力フィールド */}
      <div className="flex gap-2">
        <input
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled}
          className="flex-1 px-3 py-2 border-2 border-black focus:outline-none focus:ring-2 focus:ring-gray-500 focus:border-black disabled:bg-gray-100 disabled:cursor-not-allowed text-sm"
        />
        <button
          type="button"
          onClick={handleAddClick}
          disabled={disabled || !inputValue.trim()}
          className="px-4 py-2 bg-black text-white text-sm font-medium hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 disabled:bg-gray-300 disabled:text-gray-500 disabled:cursor-not-allowed transition-colors"
        >
          追加
        </button>
      </div>

      {/* タグ一覧 */}
      {tags.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {tags.map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-1 px-3 py-1 bg-white border-2 border-black text-black text-sm font-medium"
            >
              {tag}
              <button
                type="button"
                onClick={() => removeTag(tag)}
                disabled={disabled}
                className="p-0.5 hover:bg-gray-200 transition-colors disabled:cursor-not-allowed"
                aria-label={`${tag}を削除`}
              >
                <svg
                  className="w-3.5 h-3.5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </span>
          ))}
        </div>
      )}

      {/* ヒント */}
      <p className="text-xs text-gray-500">
        Enterキーで追加、カンマ区切りで複数追加可能
      </p>
    </div>
  );
}

export default TagInput;
