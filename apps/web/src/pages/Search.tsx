import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { BookCard } from '../components/BookCard';
import { BookCardSkeleton } from '../components/BookCardSkeleton';
import { Pagination } from '../components/Pagination';
import type { Book, Pagination as PaginationType } from '@its-bm/shared';

/**
 * 検索結果APIレスポンス
 */
interface SearchResponse {
  data: (Book & { totalCopies: number; availableCopies: number })[];
  pagination: PaginationType;
}

const LIMIT = 20;

export function Search() {
  const [searchParams, setSearchParams] = useSearchParams();

  // URLパラメータから状態を取得
  const query = searchParams.get('q') || '';
  const page = parseInt(searchParams.get('page') || '1', 10);

  // 検索クエリの実行
  const {
    data: searchData,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ['search', query, page],
    queryFn: () => {
      const params = new URLSearchParams({
        q: query,
        page: String(page),
        limit: String(LIMIT),
      });
      return api.get<SearchResponse>(`/books/search?${params.toString()}`);
    },
    enabled: !!query, // クエリがある場合のみ実行
  });

  // ページ変更
  const handlePageChange = (newPage: number) => {
    const newParams = new URLSearchParams(searchParams);
    if (newPage === 1) {
      newParams.delete('page');
    } else {
      newParams.set('page', String(newPage));
    }
    setSearchParams(newParams);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="space-y-6">
      {/* ヘッダー */}
      <div>
        <h1 className="text-3xl font-black tracking-tight text-black uppercase">検索結果</h1>
        {query && (
          <p className="mt-1 text-gray-600">
            「<span className="font-medium text-gray-900">{query}</span>」の検索結果
          </p>
        )}
      </div>

      {/* 検索キーワードがない場合 */}
      {!query && (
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
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
            <h3 className="mt-4 text-lg font-medium text-gray-900">検索キーワードを入力してください</h3>
            <p className="mt-2 text-gray-500">
              ヘッダーの検索ボックスからキーワードを入力して検索してください。
            </p>
            <div className="mt-6">
              <Link
                to="/"
                className="text-black underline font-medium"
              >
                蔵書一覧に戻る
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* エラー表示 */}
      {query && isError && (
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
              検索に失敗しました: {error instanceof Error ? error.message : '不明なエラー'}
            </p>
          </div>
        </div>
      )}

      {/* ローディング中 */}
      {query && isLoading && (
        <div className="space-y-4">
          <div className="h-5 bg-gray-200 w-32 animate-pulse" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {Array.from({ length: 8 }).map((_, index) => (
              <BookCardSkeleton key={index} />
            ))}
          </div>
        </div>
      )}

      {/* 検索結果 */}
      {query && !isLoading && !isError && searchData && (
        <>
          {searchData.data.length === 0 ? (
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
                    d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                <h3 className="mt-4 text-lg font-medium text-gray-900">
                  「{query}」に一致する書籍が見つかりませんでした
                </h3>
                <p className="mt-2 text-gray-500">
                  別のキーワードで検索してみてください。
                </p>
                <div className="mt-6 space-y-2">
                  <p className="text-sm text-gray-500">検索のヒント:</p>
                  <ul className="text-sm text-gray-500 list-disc list-inside">
                    <li>キーワードの綴りを確認してください</li>
                    <li>より一般的なキーワードを使ってみてください</li>
                    <li>キーワードの数を減らしてみてください</li>
                  </ul>
                </div>
                <div className="mt-6">
                  <Link
                    to="/"
                    className="text-black underline font-medium"
                  >
                    蔵書一覧に戻る
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* 件数表示 */}
              <p className="text-sm text-gray-600">
                <span className="font-medium text-gray-900">{searchData.pagination.total}件</span>
                の書籍が見つかりました
                {searchData.pagination.totalPages > 1 && (
                  <>
                    {' '}
                    ({(page - 1) * LIMIT + 1}-
                    {Math.min(page * LIMIT, searchData.pagination.total)}件を表示)
                  </>
                )}
              </p>

              {/* カードグリッド */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {searchData.data.map((book) => (
                  <BookCard key={book.id} book={book} highlightKeyword={query} />
                ))}
              </div>

              {/* ページネーション */}
              <div className="pt-4">
                <Pagination
                  page={page}
                  totalPages={searchData.pagination.totalPages}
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

export default Search;
