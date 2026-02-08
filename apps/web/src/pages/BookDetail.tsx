import { useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type {
  Book,
  BookCopy,
  BorrowResponse,
  ReturnResponse,
} from '@its-bm/shared';
import { api } from '../lib/api';
import { useAuth } from '../hooks/useAuth';
import { Spinner } from '../components/Spinner';
import { ConfirmDialog } from '../components/ConfirmDialog';

// 貸出情報の型
interface LoanInfo {
  id: string;
  discordUserId: string;
  discordUsername: string | null;
  borrowedAt: string | null;
  dueDate: string | null;
}

// 蔵書の現在の貸出情報を含む型
interface CopyWithLoan extends BookCopy {
  currentLoan: LoanInfo | null;
}

// APIレスポンスの型
interface BookDetailApiResponse {
  data: Book & {
    copies: CopyWithLoan[];
  };
}

export function BookDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, isAdmin } = useAuth();

  // ダイアログの状態
  const [borrowDialog, setBorrowDialog] = useState<{
    isOpen: boolean;
    copyId: string | null;
  }>({ isOpen: false, copyId: null });
  const [returnDialog, setReturnDialog] = useState<{
    isOpen: boolean;
    copyId: string | null;
  }>({ isOpen: false, copyId: null });
  const [deleteDialog, setDeleteDialog] = useState(false);

  // 書籍詳細の取得
  const {
    data: response,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['book', id],
    queryFn: () => api.get<BookDetailApiResponse>(`/books/${id}`),
    enabled: !!id,
  });

  // 借りるミューテーション
  const borrowMutation = useMutation({
    mutationFn: (copyId: string) =>
      api.post<BorrowResponse>(`/copies/${copyId}/borrow`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['book', id] });
      setBorrowDialog({ isOpen: false, copyId: null });
    },
  });

  // 返すミューテーション
  const returnMutation = useMutation({
    mutationFn: (copyId: string) =>
      api.post<ReturnResponse>(`/copies/${copyId}/return`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['book', id] });
      setReturnDialog({ isOpen: false, copyId: null });
    },
  });

  // 削除ミューテーション
  const deleteMutation = useMutation({
    mutationFn: () => api.delete(`/books/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['books'] });
      navigate('/');
    },
  });

  // ローディング状態
  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Spinner size="lg" />
      </div>
    );
  }

  // エラー状態
  if (error || !response) {
    return (
      <div className="bg-white border-2 border-black p-12">
        <div className="text-center">
          <svg
            className="mx-auto h-16 w-16 text-gray-400"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
            />
          </svg>
          <h3 className="mt-4 text-lg font-medium text-gray-900">
            書籍が見つかりません
          </h3>
          <p className="mt-2 text-gray-500">
            指定された書籍は存在しないか、削除された可能性があります。
          </p>
          <Link
            to="/"
            className="mt-4 inline-block text-black underline font-medium"
          >
            一覧に戻る
          </Link>
        </div>
      </div>
    );
  }

  const book = response.data;
  const copies = response.data.copies;

  // 編集・削除権限の確認
  const canEdit =
    isAdmin || (user && user.discordId === book.registeredByDiscordId);

  // 貸出可能な蔵書があるか
  const hasAvailableCopy = copies.some((copy) => copy.status === 'available');

  // 自分が借りている蔵書があるか
  const myBorrowedCopy = copies.find(
    (copy) =>
      copy.status === 'borrowed' &&
      copy.currentLoan &&
      copy.currentLoan.discordUserId === user?.discordId
  );

  // 日付のフォーマット
  const formatDate = (dateString: string | null) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString('ja-JP', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  // 日時のフォーマット
  const formatDateTime = (dateString: string | null) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString('ja-JP', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  // ステータスの表示
  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'available':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 border-2 border-black text-xs font-medium text-black">
            貸出可能
          </span>
        );
      case 'borrowed':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 bg-black text-white text-xs font-medium">
            貸出中
          </span>
        );
      case 'lost':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 bg-gray-200 text-gray-600 text-xs font-medium">
            紛失
          </span>
        );
      default:
        return null;
    }
  };

  // 表紙画像のURL
  const coverUrl = book.coverFilename
    ? `/api/uploads/${book.coverFilename}`
    : null;

  return (
    <div className="space-y-6">
      {/* パンくずリストとアクションボタン */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <nav className="flex items-center text-sm text-gray-500">
          <Link to="/" className="hover:text-black">
            一覧
          </Link>
          <svg
            className="mx-2 h-4 w-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 5l7 7-7 7"
            />
          </svg>
          <span className="text-gray-900 font-medium truncate max-w-xs">
            {book.title}
          </span>
        </nav>

        <div className="flex items-center gap-2">
          {hasAvailableCopy && user && (
            <button
              onClick={() => {
                const availableCopy = copies.find(
                  (copy) => copy.status === 'available'
                );
                if (availableCopy) {
                  setBorrowDialog({ isOpen: true, copyId: availableCopy.id });
                }
              }}
              className="inline-flex items-center px-4 py-2 border-2 border-black text-sm font-medium text-white bg-black hover:bg-gray-800 transition-colors"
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
                  d="M12 6v6m0 0v6m0-6h6m-6 0H6"
                />
              </svg>
              借りる
            </button>
          )}

          {myBorrowedCopy && (
            <button
              onClick={() =>
                setReturnDialog({ isOpen: true, copyId: myBorrowedCopy.id })
              }
              className="inline-flex items-center px-4 py-2 border-2 border-black text-sm font-medium text-black hover:bg-gray-100 transition-colors"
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
                  d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6"
                />
              </svg>
              返す
            </button>
          )}

          {canEdit && (
            <>
              <Link
                to={`/books/${id}/edit`}
                className="inline-flex items-center px-4 py-2 border-2 border-black text-sm font-medium text-black bg-white hover:bg-gray-100 transition-colors"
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
                    d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                  />
                </svg>
                編集
              </Link>
              <button
                onClick={() => setDeleteDialog(true)}
                className="inline-flex items-center px-4 py-2 border-2 border-black text-sm font-medium text-black bg-white hover:bg-gray-100 transition-colors"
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
                    d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                  />
                </svg>
                削除
              </button>
            </>
          )}
        </div>
      </div>

      {/* 書籍情報 */}
      <div className="bg-white border-2 border-black overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 p-6">
          {/* 表紙画像 */}
          <div className="md:col-span-1">
            <div className="aspect-[3/4] bg-gray-100 overflow-hidden">
              {coverUrl ? (
                <img
                  src={coverUrl}
                  alt={book.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <svg
                    className="w-20 h-20 text-gray-300"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1}
                      d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
                    />
                  </svg>
                </div>
              )}
            </div>
          </div>

          {/* 詳細情報 */}
          <div className="md:col-span-2 space-y-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{book.title}</h1>
              {book.author && (
                <p className="mt-1 text-lg text-gray-600">{book.author}</p>
              )}
            </div>

            {/* メタ情報 */}
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
              {book.publisher && (
                <div>
                  <dt className="text-sm font-medium text-gray-500">出版社</dt>
                  <dd className="mt-1 text-sm text-gray-900">
                    {book.publisher}
                  </dd>
                </div>
              )}
              {book.publishedDate && (
                <div>
                  <dt className="text-sm font-medium text-gray-500">出版日</dt>
                  <dd className="mt-1 text-sm text-gray-900">
                    {formatDate(book.publishedDate)}
                  </dd>
                </div>
              )}
              {book.isbn && (
                <div>
                  <dt className="text-sm font-medium text-gray-500">ISBN</dt>
                  <dd className="mt-1 text-sm text-gray-900 font-mono">
                    {book.isbn}
                  </dd>
                </div>
              )}
              {book.pageCount && (
                <div>
                  <dt className="text-sm font-medium text-gray-500">
                    ページ数
                  </dt>
                  <dd className="mt-1 text-sm text-gray-900">
                    {book.pageCount}ページ
                  </dd>
                </div>
              )}
              <div>
                <dt className="text-sm font-medium text-gray-500">言語</dt>
                <dd className="mt-1 text-sm text-gray-900">
                  {book.language === 'ja'
                    ? '日本語'
                    : book.language === 'en'
                      ? '英語'
                      : book.language}
                </dd>
              </div>
              {book.category && (
                <div>
                  <dt className="text-sm font-medium text-gray-500">
                    カテゴリ
                  </dt>
                  <dd className="mt-1 text-sm text-gray-900">{book.category}</dd>
                </div>
              )}
            </dl>

            {/* タグ */}
            {book.tags && book.tags.length > 0 && (
              <div>
                <dt className="text-sm font-medium text-gray-500 mb-2">タグ</dt>
                <div className="flex flex-wrap gap-2">
                  {book.tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center px-2.5 py-0.5 border border-black text-xs font-medium text-black"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* 説明文 */}
            {book.description && (
              <div>
                <dt className="text-sm font-medium text-gray-500 mb-2">説明</dt>
                <dd className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
                  {book.description}
                </dd>
              </div>
            )}

            {/* 登録情報 */}
            <div className="pt-4 border-t border-gray-200">
              <p className="text-xs text-gray-500">
                登録者: {book.registeredByUsername || '不明'} / 登録日:{' '}
                {formatDate(book.createdAt)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 蔵書一覧 */}
      <div>
        <h2 className="text-lg font-semibold text-gray-900 mb-4">
          蔵書一覧 ({copies.length}冊)
        </h2>

        {copies.length === 0 ? (
          <div className="bg-white border-2 border-dashed border-gray-300 p-8 text-center">
            <p className="text-gray-500">この書籍の蔵書はまだ登録されていません。</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {copies.map((copy) => (
              <div
                key={copy.id}
                className="bg-white border-2 border-black p-4"
              >
                <div className="flex items-start justify-between mb-3">
                  <span className="text-sm font-medium text-gray-900">
                    No.{copy.copyNumber}
                  </span>
                  {getStatusBadge(copy.status)}
                </div>

                <dl className="space-y-2 text-sm">
                  {copy.location && (
                    <div className="flex justify-between">
                      <dt className="text-gray-500">場所</dt>
                      <dd className="text-gray-900">{copy.location}</dd>
                    </div>
                  )}
                  {copy.condition && (
                    <div className="flex justify-between">
                      <dt className="text-gray-500">状態</dt>
                      <dd className="text-gray-900">{copy.condition}</dd>
                    </div>
                  )}
                  {copy.ownerDiscordUsername && (
                    <div className="flex justify-between">
                      <dt className="text-gray-500">所有者</dt>
                      <dd className="text-gray-900">
                        {copy.ownerDiscordUsername}
                      </dd>
                    </div>
                  )}
                  {copy.isDonated && (
                    <div className="flex justify-between">
                      <dt className="text-gray-500">寄贈</dt>
                      <dd className="text-gray-900">はい</dd>
                    </div>
                  )}
                </dl>

                {/* 貸出中の場合の詳細 */}
                {copy.status === 'borrowed' && copy.currentLoan && (
                  <div className="mt-3 pt-3 border-t border-gray-100">
                    <p className="text-xs text-gray-500">
                      借りている人:{' '}
                      <span className="font-medium text-gray-700">
                        {copy.currentLoan.discordUsername || '不明'}
                      </span>
                    </p>
                    <p className="text-xs text-gray-500 mt-1">
                      貸出日:{' '}
                      <span className="font-medium text-gray-700">
                        {formatDateTime(copy.currentLoan.borrowedAt)}
                      </span>
                    </p>
                    {copy.currentLoan.dueDate && (
                      <p className="text-xs text-gray-500 mt-1">
                        返却予定日:{' '}
                        <span className="font-medium text-gray-700">
                          {formatDate(copy.currentLoan.dueDate)}
                        </span>
                      </p>
                    )}
                  </div>
                )}

                {/* 蔵書ごとのアクションボタン */}
                <div className="mt-4 pt-3 border-t border-gray-100">
                  {copy.status === 'available' && user && (
                    <button
                      onClick={() =>
                        setBorrowDialog({ isOpen: true, copyId: copy.id })
                      }
                      disabled={borrowMutation.isPending}
                      className="w-full inline-flex items-center justify-center px-3 py-1.5 text-xs font-medium text-white bg-black hover:bg-gray-800 disabled:opacity-50 transition-colors"
                    >
                      この蔵書を借りる
                    </button>
                  )}
                  {copy.status === 'borrowed' &&
                    copy.currentLoan?.discordUserId === user?.discordId && (
                      <button
                        onClick={() =>
                          setReturnDialog({ isOpen: true, copyId: copy.id })
                        }
                        disabled={returnMutation.isPending}
                        className="w-full inline-flex items-center justify-center px-3 py-1.5 text-xs font-medium border-2 border-black text-black hover:bg-gray-100 disabled:opacity-50 transition-colors"
                      >
                        この蔵書を返す
                      </button>
                    )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 借りる確認ダイアログ */}
      <ConfirmDialog
        isOpen={borrowDialog.isOpen}
        title="書籍を借りる"
        message="この書籍を借りますか？"
        confirmText="借りる"
        cancelText="キャンセル"
        onConfirm={() => {
          if (borrowDialog.copyId) {
            borrowMutation.mutate(borrowDialog.copyId);
          }
        }}
        onCancel={() => setBorrowDialog({ isOpen: false, copyId: null })}
        variant="default"
      />

      {/* 返す確認ダイアログ */}
      <ConfirmDialog
        isOpen={returnDialog.isOpen}
        title="書籍を返す"
        message="この書籍を返却しますか？"
        confirmText="返す"
        cancelText="キャンセル"
        onConfirm={() => {
          if (returnDialog.copyId) {
            returnMutation.mutate(returnDialog.copyId);
          }
        }}
        onCancel={() => setReturnDialog({ isOpen: false, copyId: null })}
        variant="default"
      />

      {/* 削除確認ダイアログ */}
      <ConfirmDialog
        isOpen={deleteDialog}
        title="書籍を削除"
        message="この書籍を削除しますか？この操作は取り消せません。関連する蔵書情報も全て削除されます。"
        confirmText="削除する"
        cancelText="キャンセル"
        onConfirm={() => deleteMutation.mutate()}
        onCancel={() => setDeleteDialog(false)}
        variant="danger"
      />

      {/* エラーメッセージ */}
      {(borrowMutation.error || returnMutation.error || deleteMutation.error) && (
        <div className="fixed bottom-4 right-4 bg-white border-2 border-black p-4 max-w-sm">
          <div className="flex items-start">
            <svg
              className="w-5 h-5 text-red-500 mt-0.5"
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
            <div className="ml-3">
              <p className="text-sm font-medium text-red-700">
                エラーが発生しました
              </p>
              <p className="mt-1 text-sm text-red-700">
                {(borrowMutation.error as Error)?.message ||
                  (returnMutation.error as Error)?.message ||
                  (deleteMutation.error as Error)?.message ||
                  '操作に失敗しました。'}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default BookDetail;
