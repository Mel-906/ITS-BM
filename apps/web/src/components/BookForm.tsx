import { useState, type FormEvent } from 'react';
import type { Book, CreateBookRequest, UpdateBookRequest } from '@its-bm/shared';
import { TagInput } from './TagInput';
import { CategorySelect } from './CategorySelect';
import { Spinner } from './Spinner';
import { validateIsbn, normalizeIsbn } from '../lib/isbn';

export interface BookFormData {
  isbn: string;
  title: string;
  author: string;
  publisher: string;
  publishedDate: string;
  category: string;
  tags: string[];
  description: string;
  // 蔵書情報
  location: string;
  condition: string;
  isDonated: boolean;
}

interface BookFormProps {
  initialData?: Partial<Book>;
  onSubmit: (data: CreateBookRequest | UpdateBookRequest, copyData?: { location: string; condition: string; isDonated: boolean }) => Promise<void>;
  isLoading?: boolean;
  mode: 'create' | 'edit';
  onIsbnLookup?: (isbn: string) => Promise<Partial<Book> | null>;
  isLookingUp?: boolean;
}

interface FormErrors {
  title?: string;
  isbn?: string;
  [key: string]: string | undefined;
}

const CONDITION_OPTIONS = [
  { value: 'good', label: '良好' },
  { value: 'fair', label: 'やや傷あり' },
  { value: 'poor', label: '傷あり' },
];

/**
 * 書籍登録・編集用の共通フォームコンポーネント
 */
export function BookForm({
  initialData,
  onSubmit,
  isLoading = false,
  mode,
  onIsbnLookup,
  isLookingUp = false,
}: BookFormProps) {
  const [formData, setFormData] = useState<BookFormData>({
    isbn: initialData?.isbn || '',
    title: initialData?.title || '',
    author: initialData?.author || '',
    publisher: initialData?.publisher || '',
    publishedDate: initialData?.publishedDate || '',
    category: initialData?.category || '',
    tags: initialData?.tags || [],
    description: initialData?.description || '',
    location: '',
    condition: 'good',
    isDonated: false,
  });

  const [errors, setErrors] = useState<FormErrors>({});
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupSuccess, setLookupSuccess] = useState(false);

  const updateField = <K extends keyof BookFormData>(
    field: K,
    value: BookFormData[K]
  ) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    // フィールド変更時にそのフィールドのエラーをクリア
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleIsbnLookup = async () => {
    if (!formData.isbn.trim() || !onIsbnLookup) return;

    const isbnError = validateIsbn(formData.isbn.trim());
    if (isbnError) {
      setErrors((prev) => ({ ...prev, isbn: isbnError }));
      return;
    }

    setLookupError(null);
    setLookupSuccess(false);

    try {
      const bookData = await onIsbnLookup(formData.isbn.trim());
      if (bookData) {
        setFormData((prev) => ({
          ...prev,
          title: bookData.title || prev.title,
          author: bookData.author || prev.author,
          publisher: bookData.publisher || prev.publisher,
          publishedDate: bookData.publishedDate || prev.publishedDate,
          description: bookData.description || prev.description,
          category: bookData.category || prev.category,
          tags: bookData.tags || prev.tags,
        }));
        setLookupSuccess(true);
      } else {
        setLookupError('ISBNに該当する書籍情報が見つかりませんでした');
      }
    } catch (error) {
      setLookupError(
        error instanceof Error ? error.message : 'ISBN検索中にエラーが発生しました'
      );
    }
  };

  const validate = (): boolean => {
    const newErrors: FormErrors = {};

    if (!formData.title.trim()) {
      newErrors.title = 'タイトルは必須です';
    }

    if (formData.isbn.trim()) {
      const isbnError = validateIsbn(formData.isbn.trim());
      if (isbnError) {
        newErrors.isbn = isbnError;
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (!validate()) return;

    const bookData: CreateBookRequest | UpdateBookRequest = {
      isbn: formData.isbn.trim() ? normalizeIsbn(formData.isbn) : null,
      title: formData.title,
      author: formData.author || null,
      publisher: formData.publisher || null,
      publishedDate: formData.publishedDate || null,
      category: formData.category || null,
      tags: formData.tags,
      description: formData.description || null,
    };

    const copyData = mode === 'create'
      ? {
          location: formData.location,
          condition: formData.condition,
          isDonated: formData.isDonated,
        }
      : undefined;

    await onSubmit(bookData, copyData);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      {/* ISBN セクション */}
      {mode === 'create' && (
        <div className="bg-white border-2 border-black p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            ISBN検索
          </h2>
          <p className="text-sm text-gray-600 mb-4">
            ISBNを入力して検索すると、書籍情報を自動で取得できます
          </p>

          <div className="flex gap-3">
            <input
              type="text"
              value={formData.isbn}
              onChange={(e) => updateField('isbn', e.target.value)}
              placeholder="978-4-XXXXXXXX-X"
              disabled={isLoading || isLookingUp}
              className={`flex-1 px-4 py-2 border-2 border-black focus:outline-none focus:ring-2 focus:ring-gray-500 focus:border-black disabled:bg-gray-100 ${
                errors.isbn ? 'border-red-500' : 'border-black'
              }`}
            />
            <button
              type="button"
              onClick={handleIsbnLookup}
              disabled={isLoading || isLookingUp || !formData.isbn.trim()}
              className="px-6 py-2 bg-black text-white font-medium hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 disabled:bg-gray-300 disabled:text-gray-500 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
            >
              {isLookingUp ? (
                <>
                  <Spinner size="sm" />
                  検索中...
                </>
              ) : (
                <>
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                    />
                  </svg>
                  検索
                </>
              )}
            </button>
          </div>

          {errors.isbn && (
            <p className="mt-2 text-sm text-red-600">{errors.isbn}</p>
          )}

          {lookupError && (
            <div className="mt-3 p-3 bg-gray-100 border-2 border-black">
              <p className="text-sm text-red-600">{lookupError}</p>
            </div>
          )}

          {lookupSuccess && (
            <div className="mt-3 p-3 bg-gray-100 border-2 border-black">
              <p className="text-sm text-gray-900">
                書籍情報を取得しました。内容を確認して登録してください。
              </p>
            </div>
          )}
        </div>
      )}

      {/* 書籍情報セクション */}
      <div className="bg-white border-2 border-black p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">
          書籍情報
        </h2>

        <div className="space-y-5">
          {/* タイトル */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              タイトル <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={formData.title}
              onChange={(e) => updateField('title', e.target.value)}
              placeholder="書籍のタイトル"
              disabled={isLoading}
              className={`w-full px-4 py-2 border-2 border-black focus:outline-none focus:ring-2 focus:ring-gray-500 focus:border-black disabled:bg-gray-100 ${
                errors.title ? 'border-red-500' : 'border-black'
              }`}
            />
            {errors.title && (
              <p className="mt-1 text-sm text-red-600">{errors.title}</p>
            )}
          </div>

          {/* 著者 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              著者
            </label>
            <input
              type="text"
              value={formData.author}
              onChange={(e) => updateField('author', e.target.value)}
              placeholder="著者名"
              disabled={isLoading}
              className="w-full px-4 py-2 border-2 border-black focus:outline-none focus:ring-2 focus:ring-gray-500 focus:border-black disabled:bg-gray-100"
            />
          </div>

          {/* 出版社 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              出版社
            </label>
            <input
              type="text"
              value={formData.publisher}
              onChange={(e) => updateField('publisher', e.target.value)}
              placeholder="出版社名"
              disabled={isLoading}
              className="w-full px-4 py-2 border-2 border-black focus:outline-none focus:ring-2 focus:ring-gray-500 focus:border-black disabled:bg-gray-100"
            />
          </div>

          {/* 出版日 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              出版日
            </label>
            <input
              type="date"
              value={formData.publishedDate}
              onChange={(e) => updateField('publishedDate', e.target.value)}
              disabled={isLoading}
              className="w-full px-4 py-2 border-2 border-black focus:outline-none focus:ring-2 focus:ring-gray-500 focus:border-black disabled:bg-gray-100"
            />
          </div>

          {/* ISBN（編集モード用） */}
          {mode === 'edit' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                ISBN
              </label>
              <input
                type="text"
                value={formData.isbn}
                onChange={(e) => updateField('isbn', e.target.value)}
                placeholder="978-4-XXXXXXXX-X"
                disabled={isLoading}
                className={`w-full px-4 py-2 border-2 border-black focus:outline-none focus:ring-2 focus:ring-gray-500 focus:border-black disabled:bg-gray-100 ${
                  errors.isbn ? 'border-red-500' : 'border-black'
                }`}
              />
              {errors.isbn && (
                <p className="mt-1 text-sm text-red-600">{errors.isbn}</p>
              )}
            </div>
          )}

          {/* カテゴリ */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              カテゴリ
            </label>
            <CategorySelect
              value={formData.category}
              onChange={(value) => updateField('category', value)}
              disabled={isLoading}
            />
          </div>

          {/* タグ */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              タグ
            </label>
            <TagInput
              tags={formData.tags}
              onChange={(tags) => updateField('tags', tags)}
              disabled={isLoading}
            />
          </div>

          {/* 説明 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              説明
            </label>
            <textarea
              value={formData.description}
              onChange={(e) => updateField('description', e.target.value)}
              placeholder="書籍の説明やメモ"
              rows={4}
              disabled={isLoading}
              className="w-full px-4 py-2 border-2 border-black focus:outline-none focus:ring-2 focus:ring-gray-500 focus:border-black disabled:bg-gray-100 resize-none"
            />
          </div>
        </div>
      </div>

      {/* 蔵書情報セクション（新規登録時のみ） */}
      {mode === 'create' && (
        <div className="bg-white border-2 border-black p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            蔵書情報
          </h2>
          <p className="text-sm text-gray-600 mb-4">
            この本の保管状況を入力してください
          </p>

          <div className="space-y-5">
            {/* 棚の位置 */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                棚の位置
              </label>
              <input
                type="text"
                value={formData.location}
                onChange={(e) => updateField('location', e.target.value)}
                placeholder="例: A-1-2（棚A、1段目、2番目）"
                disabled={isLoading}
                className="w-full px-4 py-2 border-2 border-black focus:outline-none focus:ring-2 focus:ring-gray-500 focus:border-black disabled:bg-gray-100"
              />
            </div>

            {/* 状態 */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                状態
              </label>
              <select
                value={formData.condition}
                onChange={(e) => updateField('condition', e.target.value)}
                disabled={isLoading}
                className="w-full px-4 py-2 border-2 border-black focus:outline-none focus:ring-2 focus:ring-gray-500 focus:border-black disabled:bg-gray-100"
              >
                {CONDITION_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            {/* 寄贈チェックボックス */}
            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                id="isDonated"
                checked={formData.isDonated}
                onChange={(e) => updateField('isDonated', e.target.checked)}
                disabled={isLoading}
                className="h-4 w-4 text-black focus:ring-gray-500 border-gray-300"
              />
              <label
                htmlFor="isDonated"
                className="text-sm font-medium text-gray-700"
              >
                サークルに寄贈する
              </label>
            </div>
            <p className="text-xs text-gray-500 -mt-3 ml-7">
              チェックすると、この本はサークルの共有財産として登録されます
            </p>
          </div>
        </div>
      )}

      {/* 送信ボタン */}
      <div className="flex justify-end gap-4">
        <button
          type="submit"
          disabled={isLoading}
          className="px-6 py-2.5 bg-black text-white font-medium hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 disabled:bg-gray-300 disabled:text-gray-500 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
        >
          {isLoading ? (
            <>
              <Spinner size="sm" />
              {mode === 'create' ? '登録中...' : '更新中...'}
            </>
          ) : (
            <>
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M5 13l4 4L19 7"
                />
              </svg>
              {mode === 'create' ? '登録する' : '更新する'}
            </>
          )}
        </button>
      </div>
    </form>
  );
}

export default BookForm;
