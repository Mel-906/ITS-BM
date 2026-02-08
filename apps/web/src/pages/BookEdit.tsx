import { useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { Book, CreateBookRequest, UpdateBookRequest } from '@its-bm/shared';
import { api, ApiError } from '../lib/api';
import { useAuthContext } from '../context/AuthContext';
import { BookForm } from '../components/BookForm';
import { Spinner } from '../components/Spinner';

interface BookDetailApiResponse {
  data: Book;
}

interface UpdateBookResponse {
  data: Book;
  message: string;
}

/**
 * 書籍編集ページ
 * - 既存の書籍情報を読み込んで表示
 * - フォーム編集
 * - 保存後は詳細ページへリダイレクト
 * - 権限チェック（登録者または管理者のみ）
 */
export function BookEdit() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, isAdmin } = useAuthContext();
  const [submitError, setSubmitError] = useState<string | null>(null);

  // 書籍詳細を取得
  const {
    data: response,
    isLoading: isLoadingBook,
    error: loadError,
  } = useQuery({
    queryKey: ['books', id],
    queryFn: async () => {
      const result = await api.get<BookDetailApiResponse>(`/books/${id}`);
      return result;
    },
    enabled: !!id,
  });

  const book = response?.data;

  // 権限チェック
  const canEdit =
    isAdmin || (user && book && user.discordId === book.registeredByDiscordId);

  // 書籍更新用のmutation
  const updateBookMutation = useMutation({
    mutationFn: async (bookData: UpdateBookRequest) => {
      const response = await api.put<UpdateBookResponse>(`/books/${id}`, bookData);
      return response;
    },
    onSuccess: (data) => {
      // キャッシュを更新
      queryClient.invalidateQueries({ queryKey: ['books', id] });
      queryClient.invalidateQueries({ queryKey: ['books'] });
      navigate(`/books/${data.data.id}`);
    },
    onError: (error) => {
      if (error instanceof ApiError) {
        setSubmitError(error.message);
      } else {
        setSubmitError('書籍の更新中にエラーが発生しました');
      }
    },
  });

  // フォーム送信
  const handleSubmit = async (bookData: CreateBookRequest | UpdateBookRequest) => {
    setSubmitError(null);
    await updateBookMutation.mutateAsync(bookData as UpdateBookRequest);
  };

  // ローディング中
  if (isLoadingBook) {
    return (
      <div className="flex items-center justify-center py-12">
        <Spinner size="lg" />
      </div>
    );
  }

  // エラー表示
  if (loadError) {
    const errorMessage =
      loadError instanceof ApiError
        ? loadError.message
        : '書籍情報の取得中にエラーが発生しました';

    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between border-b-2 border-black pb-4">
          <h1 className="text-3xl font-black tracking-tight text-black uppercase">書籍編集</h1>
          <Link
            to={`/books/${id}`}
            className="text-gray-500 hover:text-black transition-colors"
          >
            戻る
          </Link>
        </div>
        <div className="border-2 border-black p-6">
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
            <p className="text-red-700">{errorMessage}</p>
          </div>
        </div>
      </div>
    );
  }

  // 書籍が見つからない
  if (!book) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between border-b-2 border-black pb-4">
          <h1 className="text-3xl font-black tracking-tight text-black uppercase">書籍編集</h1>
          <Link
            to="/"
            className="text-gray-500 hover:text-black transition-colors"
          >
            一覧に戻る
          </Link>
        </div>
        <div className="border-2 border-black p-6">
          <p className="text-yellow-700">指定された書籍が見つかりません</p>
        </div>
      </div>
    );
  }

  // 権限がない場合
  if (!canEdit) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between border-b-2 border-black pb-4">
          <h1 className="text-3xl font-black tracking-tight text-black uppercase">書籍編集</h1>
          <Link
            to={`/books/${id}`}
            className="text-gray-500 hover:text-black transition-colors"
          >
            詳細に戻る
          </Link>
        </div>
        <div className="border-2 border-black p-6">
          <div className="flex items-center gap-2">
            <svg
              className="w-5 h-5 text-yellow-600"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
            <p className="text-yellow-700">
              この書籍を編集する権限がありません。登録者または管理者のみ編集できます。
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* ページヘッダー */}
      <div className="flex items-center justify-between border-b-2 border-black pb-4">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-black uppercase">書籍編集</h1>
          <p className="mt-1 text-sm text-gray-600">
            {book.title} の情報を編集します
          </p>
        </div>
        <Link
          to={`/books/${id}`}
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
        mode="edit"
        initialData={book}
        onSubmit={handleSubmit}
        isLoading={updateBookMutation.isPending}
      />
    </div>
  );
}

export default BookEdit;
