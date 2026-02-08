import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../hooks/useAuth';
import { api } from '../lib/api';
import { Spinner } from '../components/Spinner';
import { LoanListItem } from '../components/LoanListItem';
import type { Book, BookCopy } from '@its-bm/shared';

/**
 * 貸出情報（API形式）
 */
interface LoanApiItem {
  id: string;
  copy_id: string;
  borrower: {
    discord_id: string;
    username: string | null;
  };
  borrowed_at: string | null;
  due_date: string | null;
  returned_at: string | null;
  notes: string | null;
  book: {
    id: string;
    title: string;
    author: string | null;
    isbn: string | null;
    copy_number: number;
  };
}

/**
 * 蔵書情報（書籍情報付き）
 */
interface CopyWithBook extends BookCopy {
  book: {
    id: string;
    title: string;
  };
}

/**
 * セクションカードコンポーネント
 */
function SectionCard({
  title,
  children,
  viewAllLink,
  viewAllLabel = 'すべて見る',
  isEmpty = false,
  emptyMessage = 'データがありません',
  isLoading = false,
}: {
  title: string;
  children: React.ReactNode;
  viewAllLink?: string;
  viewAllLabel?: string;
  isEmpty?: boolean;
  emptyMessage?: string;
  isLoading?: boolean;
}) {
  return (
    <div className="bg-white border-2 border-black">
      <div className="px-5 py-3 border-b-2 border-black flex items-center justify-between">
        <h2 className="text-lg font-semibold text-black uppercase tracking-wide">{title}</h2>
        {viewAllLink && !isEmpty && (
          <Link
            to={viewAllLink}
            className="text-sm text-black underline font-medium"
          >
            {viewAllLabel}
          </Link>
        )}
      </div>
      <div className="p-4">
        {isLoading ? (
          <div className="py-8">
            <Spinner size="md" />
          </div>
        ) : isEmpty ? (
          <p className="text-center text-gray-500 py-6">{emptyMessage}</p>
        ) : (
          children
        )}
      </div>
    </div>
  );
}

export function MyPage() {
  const { user, isAdmin } = useAuth();
  const queryClient = useQueryClient();

  // 現在借りている本を取得
  const {
    data: activeLoans,
    isLoading: isLoadingActiveLoans,
  } = useQuery({
    queryKey: ['loans', 'active', user?.discordId],
    queryFn: async () => {
      if (!user?.discordId) return [];
      const response = await api.get<{ items: LoanApiItem[] }>(
        `/users/${user.discordId}/loans?status=active`
      );
      return response.items || [];
    },
    enabled: !!user?.discordId,
  });

  // 貸出履歴を取得
  const {
    data: loanHistory,
    isLoading: isLoadingHistory,
  } = useQuery({
    queryKey: ['loans', 'history', user?.discordId],
    queryFn: async () => {
      if (!user?.discordId) return [];
      const response = await api.get<{ items: LoanApiItem[] }>(
        `/users/${user.discordId}/loans?status=returned&limit=10`
      );
      return response.items || [];
    },
    enabled: !!user?.discordId,
  });

  // 自分が登録した本を取得
  const {
    data: registeredBooks,
    isLoading: isLoadingRegistered,
  } = useQuery({
    queryKey: ['books', 'registered', user?.discordId],
    queryFn: async () => {
      if (!user?.discordId) return [];
      const response = await api.get<{ data: Book[] }>(
        `/books?registeredBy=${user.discordId}&limit=5`
      );
      return response.data || [];
    },
    enabled: !!user?.discordId,
  });

  // 自分が所有している蔵書を取得
  const {
    data: ownedCopies,
    isLoading: isLoadingOwned,
  } = useQuery({
    queryKey: ['copies', 'owned', user?.discordId],
    queryFn: async () => {
      if (!user?.discordId) return [];
      const response = await api.get<{ items: CopyWithBook[] }>(
        `/users/${user.discordId}/copies`
      );
      return response.items || [];
    },
    enabled: !!user?.discordId,
  });

  // 返却処理
  const returnMutation = useMutation({
    mutationFn: async (copyId: string) => {
      return api.post(`/copies/${copyId}/return`);
    },
    onSuccess: () => {
      // 貸出情報を再取得
      queryClient.invalidateQueries({ queryKey: ['loans'] });
    },
  });

  // 貸出データを LoanListItem 用の形式に変換
  const formatLoanForListItem = (loan: LoanApiItem) => ({
    id: loan.id,
    bookTitle: loan.book?.title || '不明な書籍',
    borrowedAt: loan.borrowed_at || new Date().toISOString(),
    dueDate: loan.due_date || undefined,
    returnedAt: loan.returned_at || undefined,
  });

  return (
    <div className="space-y-6">
      {/* ページタイトル */}
      <div className="border-b-2 border-black pb-4">
        <h1 className="text-3xl font-black tracking-tight text-black uppercase">マイページ</h1>
      </div>

      {/* ユーザー情報カード */}
      <div className="bg-white border-2 border-black p-6">
        <div className="flex items-center gap-4">
          {user?.avatar ? (
            <img
              src={`https://cdn.discordapp.com/avatars/${user.discordId}/${user.avatar}.png?size=128`}
              alt={user.username}
              className="w-16 h-16"
            />
          ) : (
            <div className="w-16 h-16 bg-gray-200 flex items-center justify-center">
              <span className="text-black font-bold text-2xl">
                {user?.username?.charAt(0).toUpperCase() || 'U'}
              </span>
            </div>
          )}
          <div>
            <h2 className="text-xl font-semibold text-gray-900">
              {user?.username}
            </h2>
            <div className="flex items-center gap-2 mt-1">
              {isAdmin && (
                <span className="inline-flex items-center px-2.5 py-0.5 border-2 border-black text-xs font-medium bg-white text-black">
                  Admin
                </span>
              )}
              {user?.roles?.map((role) => (
                <span
                  key={role}
                  className="inline-flex items-center px-2.5 py-0.5 border border-gray-400 text-xs font-medium text-gray-700"
                >
                  {role}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* セクション1: 現在借りている本 */}
      <SectionCard
        title="現在借りている本"
        isEmpty={!activeLoans || activeLoans.length === 0}
        emptyMessage="現在借りている本はありません"
        isLoading={isLoadingActiveLoans}
      >
        <div className="divide-y divide-gray-100">
          {activeLoans?.map((loan) => (
            <LoanListItem
              key={loan.id}
              loan={formatLoanForListItem(loan)}
              showReturnButton
              onReturn={() => loan.copy_id && returnMutation.mutate(loan.copy_id)}
              isReturning={returnMutation.isPending && returnMutation.variables === loan.copy_id}
            />
          ))}
        </div>
      </SectionCard>

      {/* セクション2: 自分が登録した本 */}
      <SectionCard
        title="自分が登録した本"
        viewAllLink={`/books?registeredBy=${user?.discordId}`}
        isEmpty={!registeredBooks || registeredBooks.length === 0}
        emptyMessage="登録した本はありません"
        isLoading={isLoadingRegistered}
      >
        <ul className="space-y-2">
          {registeredBooks?.map((book) => (
            <li key={book.id}>
              <Link
                to={`/books/${book.id}`}
                className="block py-2 px-3 hover:bg-gray-50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  {book.coverFilename ? (
                    <img
                      src={`/api/covers/${book.coverFilename}`}
                      alt={book.title}
                      className="w-10 h-14 object-cover"
                    />
                  ) : (
                    <div className="w-10 h-14 bg-gray-100 flex items-center justify-center">
                      <svg
                        className="w-5 h-5 text-gray-400"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={1.5}
                          d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
                        />
                      </svg>
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">
                      {book.title}
                    </p>
                    {book.author && (
                      <p className="text-xs text-gray-500 truncate">{book.author}</p>
                    )}
                  </div>
                  <svg
                    className="w-4 h-4 text-gray-400 flex-shrink-0"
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
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </SectionCard>

      {/* セクション3: 自分が所有している本 */}
      <SectionCard
        title="自分が所有している本"
        isEmpty={!ownedCopies || ownedCopies.length === 0}
        emptyMessage="所有している本はありません"
        isLoading={isLoadingOwned}
      >
        <ul className="space-y-2">
          {ownedCopies?.map((copy) => (
            <li
              key={copy.id}
              className="flex items-center justify-between py-2 px-3 hover:bg-gray-50 transition-colors"
            >
              <div className="flex-1 min-w-0">
                <Link
                  to={`/books/${copy.bookId}`}
                  className="text-sm font-medium text-gray-900 hover:text-black truncate block"
                >
                  {copy.book?.title || '不明な書籍'}
                </Link>
                <p className="text-xs text-gray-500">
                  コピー #{copy.copyNumber}
                  {copy.location && ` / ${copy.location}`}
                </p>
              </div>
              <span
                className={`ml-2 inline-flex items-center px-2 py-0.5 text-xs font-medium ${
                  copy.status === 'available'
                    ? 'border border-black text-black'
                    : copy.status === 'borrowed'
                    ? 'bg-black text-white'
                    : 'bg-gray-200 text-gray-600'
                }`}
              >
                {copy.status === 'available'
                  ? '貸出可能'
                  : copy.status === 'borrowed'
                  ? '貸出中'
                  : '紛失'}
              </span>
            </li>
          ))}
        </ul>
      </SectionCard>

      {/* セクション4: 貸出履歴 */}
      <SectionCard
        title="貸出履歴"
        viewAllLink={`/loans/history`}
        isEmpty={!loanHistory || loanHistory.length === 0}
        emptyMessage="貸出履歴はありません"
        isLoading={isLoadingHistory}
      >
        <div className="divide-y divide-gray-100">
          {loanHistory?.map((loan) => (
            <LoanListItem
              key={loan.id}
              loan={formatLoanForListItem(loan)}
            />
          ))}
        </div>
      </SectionCard>
    </div>
  );
}

export default MyPage;
