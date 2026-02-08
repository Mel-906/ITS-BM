import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import type { Book, CreateBookRequest, UpdateBookRequest } from '@its-bm/shared';
import { api, ApiError } from '../lib/api';
import { BookForm } from '../components/BookForm';

interface CreateBookResponse {
  data: Book;
  message: string;
  isExisting: boolean;
}

interface IsbnLookupResponse {
  data: Partial<Book>;
}

/**
 * 書籍登録ページ
 * - ISBN入力 → 自動情報取得
 * - 手動入力フォーム
 * - 蔵書情報の入力（場所、状態、寄贈フラグ）
 * - 登録後は詳細ページへリダイレクト
 */
export function BookNew() {
  const navigate = useNavigate();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isLookingUp, setIsLookingUp] = useState(false);

  // 書籍登録用のmutation
  const createBookMutation = useMutation({
    mutationFn: async ({
      bookData,
      copyData,
    }: {
      bookData: CreateBookRequest;
      copyData?: { location: string; condition: string; isDonated: boolean };
    }) => {
      // 書籍を作成
      const response = await api.post<CreateBookResponse>('/books', bookData);

      // 蔵書情報がある場合はコピーも作成
      if (copyData) {
        await api.post(`/copies/books/${response.data.id}`, {
          location: copyData.location || null,
          condition: copyData.condition || null,
          isDonated: copyData.isDonated,
        });
      }

      return response;
    },
    onSuccess: (data) => {
      navigate(`/books/${data.data.id}`);
    },
    onError: (error) => {
      if (error instanceof ApiError) {
        setSubmitError(error.message);
      } else {
        setSubmitError('書籍の登録中にエラーが発生しました');
      }
    },
  });

  // ISBN検索
  const handleIsbnLookup = async (isbn: string): Promise<Partial<Book> | null> => {
    setIsLookingUp(true);
    try {
      const response = await api.get<IsbnLookupResponse>(`/isbn/${isbn}/lookup`);
      return response.data;
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        return null;
      }
      throw error;
    } finally {
      setIsLookingUp(false);
    }
  };

  // フォーム送信
  const handleSubmit = async (
    bookData: CreateBookRequest | UpdateBookRequest,
    copyData?: { location: string; condition: string; isDonated: boolean }
  ) => {
    setSubmitError(null);
    await createBookMutation.mutateAsync({ bookData: bookData as CreateBookRequest, copyData });
  };

  return (
    <div className="space-y-6">
      {/* ページヘッダー */}
      <div className="flex items-center justify-between border-b-2 border-black pb-4">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-black uppercase">書籍登録</h1>
          <p className="mt-1 text-sm text-gray-600">
            新しい書籍をライブラリに追加します
          </p>
        </div>
        <Link
          to="/"
          className="inline-flex items-center px-4 py-2 text-sm font-medium text-gray-500 hover:text-black transition-colors"
        >
          <svg
            className="w-4 h-4 mr-1.5"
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
          キャンセル
        </Link>
      </div>

      {/* エラー表示 */}
      {submitError && (
        <div className="border-2 border-black p-4">
          <div className="flex items-center gap-2">
            <svg
              className="w-5 h-5 text-red-500"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <p className="text-sm text-red-700">{submitError}</p>
          </div>
        </div>
      )}

      {/* フォーム */}
      <BookForm
        mode="create"
        onSubmit={handleSubmit}
        onIsbnLookup={handleIsbnLookup}
        isLoading={createBookMutation.isPending}
        isLookingUp={isLookingUp}
      />

      {/* 一括インポートへのリンク */}
      <div className="text-center py-4">
        <p className="text-sm text-gray-600">
          複数の書籍を一度に登録したい場合は
          <Link
            to="/import"
            className="ml-1 text-black underline font-medium"
          >
            一括インポート
          </Link>
          をご利用ください
        </p>
      </div>
    </div>
  );
}

export default BookNew;
