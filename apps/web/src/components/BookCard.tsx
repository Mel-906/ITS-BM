import { Link } from 'react-router-dom';

/**
 * 書籍カードのProps
 */
export interface BookCardProps {
  book: {
    id: string;
    title: string;
    author: string | null;
    coverFilename: string | null;
    category: string | null;
    totalCopies: number;
    availableCopies: number;
  };
  /** 検索キーワード（ハイライト用） */
  highlightKeyword?: string;
}

/**
 * テキスト内のキーワードをハイライト表示
 */
function highlightText(text: string, keyword?: string): React.ReactNode {
  if (!keyword || !keyword.trim()) {
    return text;
  }

  const regex = new RegExp(`(${keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
  const parts = text.split(regex);

  return parts.map((part, index) =>
    regex.test(part) ? (
      <mark key={index} className="bg-gray-300 text-black px-0.5">
        {part}
      </mark>
    ) : (
      part
    )
  );
}

/**
 * 書籍カードコンポーネント
 */
export function BookCard({ book, highlightKeyword }: BookCardProps) {
  const isAvailable = book.availableCopies > 0;
  const coverUrl = book.coverFilename
    ? `/api/uploads/${book.coverFilename}`
    : null;

  return (
    <Link
      to={`/books/${book.id}`}
      className="group bg-white border-2 border-black overflow-hidden hover:bg-gray-50 transition-colors duration-200"
    >
      {/* 表紙画像 */}
      <div className="aspect-[3/4] bg-gray-100 relative overflow-hidden">
        {coverUrl ? (
          <img
            src={coverUrl}
            alt={`${book.title}の表紙`}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gray-100">
            <svg
              className="w-16 h-16 text-gray-400"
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
      </div>

      {/* コンテンツ */}
      <div className="p-4 space-y-2">
        {/* タイトル */}
        <h3 className="font-semibold text-gray-900 line-clamp-2 group-hover:text-gray-600 transition-colors">
          {highlightText(book.title, highlightKeyword)}
        </h3>

        {/* 著者 */}
        {book.author && (
          <p className="text-sm text-gray-600 line-clamp-1">
            {highlightText(book.author, highlightKeyword)}
          </p>
        )}

        {/* バッジ */}
        <div className="flex items-center gap-2 flex-wrap pt-1">
          {/* カテゴリバッジ */}
          {book.category && (
            <span className="inline-flex items-center px-2 py-0.5 text-xs font-medium border border-black text-black">
              {book.category}
            </span>
          )}

          {/* 在庫状況バッジ */}
          <span
            className={`inline-flex items-center px-2 py-0.5 text-xs font-medium ${
              isAvailable
                ? 'border border-black text-black'
                : 'bg-black text-white'
            }`}
          >
            {isAvailable ? (
              <>
                <svg className="w-3 h-3 mr-1" fill="currentColor" viewBox="0 0 20 20">
                  <path
                    fillRule="evenodd"
                    d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                    clipRule="evenodd"
                  />
                </svg>
                {book.availableCopies}/{book.totalCopies}冊
              </>
            ) : (
              <>
                <svg className="w-3 h-3 mr-1" fill="currentColor" viewBox="0 0 20 20">
                  <path
                    fillRule="evenodd"
                    d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                    clipRule="evenodd"
                  />
                </svg>
                貸出中
              </>
            )}
          </span>
        </div>
      </div>
    </Link>
  );
}

export default BookCard;
