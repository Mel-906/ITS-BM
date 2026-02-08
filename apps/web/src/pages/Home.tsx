import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { BookCard } from '../components/BookCard';
import { BookCardSkeleton } from '../components/BookCardSkeleton';
import { Pagination } from '../components/Pagination';
import type { Book, Pagination as PaginationType } from '@its-bm/shared';

/**
 * 書籍一覧APIレスポンス
 */
interface BooksResponse {
  data: (Book & { totalCopies: number; availableCopies: number })[];
  pagination: PaginationType;
}

/**
 * カテゴリ一覧APIレスポンス
 */
interface CategoriesResponse {
  data: {
    categories: string[];
    defaultCategories: string[];
  };
}

/**
 * ソートオプション
 */
const SORT_OPTIONS = [
  { value: 'createdAt', label: '登録日' },
  { value: 'title', label: 'タイトル' },
  { value: 'author', label: '著者' },
] as const;

type SortField = (typeof SORT_OPTIONS)[number]['value'];
type SortOrder = 'asc' | 'desc';

const LIMIT = 20;

export function Home() {
  const [searchParams, setSearchParams] = useSearchParams();

  // URLパラメータから状態を取得
  const page = parseInt(searchParams.get('page') || '1', 10);
  const category = searchParams.get('category') || '';
  const sort = (searchParams.get('sort') as SortField) || 'createdAt';
  const order = (searchParams.get('order') as SortOrder) || 'desc';

  // カテゴリ一覧の取得
  const { data: categoriesData } = useQuery({
    queryKey: ['categories'],
    queryFn: () => api.get<CategoriesResponse>('/categories'),
    staleTime: 1000 * 60 * 5, // 5分間キャッシュ
  });

  // 書籍一覧の取得
  const {
    data: booksData,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ['books', page, category, sort, order],
    queryFn: () => {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(LIMIT),
        sort,
        order,
      });
      if (category) {
        params.set('category', category);
      }
      return api.get<BooksResponse>(`/books?${params.toString()}`);
    },
  });

  // URLパラメータを更新
  const updateParams = (updates: Record<string, string | undefined>) => {
    const newParams = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([key, value]) => {
      if (value) {
        newParams.set(key, value);
      } else {
        newParams.delete(key);
      }
    });
    setSearchParams(newParams);
  };

  // ページ変更
  const handlePageChange = (newPage: number) => {
    updateParams({ page: newPage === 1 ? undefined : String(newPage) });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // カテゴリ変更
  const handleCategoryChange = (newCategory: string) => {
    updateParams({
      category: newCategory || undefined,
      page: undefined, // カテゴリ変更時はページをリセット
    });
  };

  // ソート変更
  const handleSortChange = (newSort: SortField) => {
    updateParams({
      sort: newSort === 'createdAt' ? undefined : newSort,
      page: undefined, // ソート変更時はページをリセット
    });
  };

  // ソート順変更
  const handleOrderChange = (newOrder: SortOrder) => {
    updateParams({
      order: newOrder === 'desc' ? undefined : newOrder,
      page: undefined, // ソート順変更時はページをリセット
    });
  };

  return (
    <div className="space-y-6">
      {/* ヘッダー */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-3xl font-black tracking-tight text-black uppercase">蔵書一覧</h1>
        <Link
          to="/books/new"
          className="inline-flex items-center justify-center px-4 py-2 border-2 border-black text-sm font-medium text-white bg-black hover:bg-gray-800 transition-colors"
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
              d="M12 4v16m8-8H4"
            />
          </svg>
          新規登録
        </Link>
      </div>

      {/* フィルター・ソート */}
      <div className="bg-white border-2 border-black p-4">
        <div className="flex flex-col sm:flex-row gap-4">
          {/* カテゴリフィルタ */}
          <div className="flex-1">
            <label htmlFor="category" className="block text-xs font-bold tracking-widest uppercase text-gray-400 mb-1">
              カテゴリ
            </label>
            <select
              id="category"
              value={category}
              onChange={(e) => handleCategoryChange(e.target.value)}
              className="w-full px-3 py-2 border-2 border-black text-sm focus:ring-2 focus:ring-black focus:border-black"
            >
              <option value="">すべて</option>
              {categoriesData?.data.categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* ソート */}
          <div className="flex-1">
            <label htmlFor="sort" className="block text-xs font-bold tracking-widest uppercase text-gray-400 mb-1">
              並び順
            </label>
            <div className="flex gap-2">
              <select
                id="sort"
                value={sort}
                onChange={(e) => handleSortChange(e.target.value as SortField)}
                className="flex-1 px-3 py-2 border-2 border-black text-sm focus:ring-2 focus:ring-black focus:border-black"
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => handleOrderChange(order === 'asc' ? 'desc' : 'asc')}
                className="px-3 py-2 border-2 border-black text-sm hover:bg-gray-100 transition-colors"
                title={order === 'asc' ? '昇順' : '降順'}
              >
                {order === 'asc' ? (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4h13M3 8h9m-9 4h6m4 0l4-4m0 0l4 4m-4-4v12" />
                  </svg>
                ) : (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4h13M3 8h9m-9 4h9m5-4v12m0 0l-4-4m4 4l4-4" />
                  </svg>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* エラー表示 */}
      {isError && (
        <div className="bg-white border-2 border-black p-4">
          <div className="flex items-center">
            <svg className="w-5 h-5 text-red-500 mr-2" fill="currentColor" viewBox="0 0 20 20">
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                clipRule="evenodd"
              />
            </svg>
            <p className="text-red-700">
              書籍の取得に失敗しました: {error instanceof Error ? error.message : '不明なエラー'}
            </p>
          </div>
        </div>
      )}

      {/* ローディング中 */}
      {isLoading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {Array.from({ length: 8 }).map((_, index) => (
            <BookCardSkeleton key={index} />
          ))}
        </div>
      )}

      {/* 書籍一覧 */}
      {!isLoading && !isError && booksData && (
        <>
          {booksData.data.length === 0 ? (
            <div className="bg-white border-2 border-dashed border-gray-300 p-12">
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
                    d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
                  />
                </svg>
                <h3 className="mt-4 text-lg font-medium text-gray-900">書籍がありません</h3>
                <p className="mt-2 text-gray-500">
                  {category
                    ? `「${category}」カテゴリに書籍がありません。`
                    : '登録されている書籍がありません。'}
                </p>
                <div className="mt-6 flex justify-center gap-4">
                  <Link
                    to="/books/new"
                    className="text-black underline font-medium"
                  >
                    書籍を登録する
                  </Link>
                  <span className="text-gray-300">|</span>
                  <Link
                    to="/import"
                    className="text-black underline font-medium"
                  >
                    一括インポート
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* 件数表示 */}
              <p className="text-sm text-gray-600">
                {booksData.pagination.total}件中{' '}
                {(page - 1) * LIMIT + 1}-
                {Math.min(page * LIMIT, booksData.pagination.total)}件を表示
              </p>

              {/* カードグリッド */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {booksData.data.map((book) => (
                  <BookCard key={book.id} book={book} />
                ))}
              </div>

              {/* ページネーション */}
              <div className="pt-4">
                <Pagination
                  page={page}
                  totalPages={booksData.pagination.totalPages}
                  onPageChange={handlePageChange}
                />
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}

export default Home;
