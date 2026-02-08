/**
 * 書籍カードのスケルトンローディングコンポーネント
 */
export function BookCardSkeleton() {
  return (
    <div className="bg-white border-2 border-gray-200 overflow-hidden animate-pulse">
      {/* 表紙画像のプレースホルダー */}
      <div className="aspect-[3/4] bg-gray-200" />

      {/* コンテンツ */}
      <div className="p-4 space-y-3">
        {/* タイトル */}
        <div className="h-5 bg-gray-200 w-3/4" />

        {/* 著者 */}
        <div className="h-4 bg-gray-200 w-1/2" />

        {/* バッジ */}
        <div className="flex items-center gap-2">
          <div className="h-5 bg-gray-200 w-16" />
          <div className="h-5 bg-gray-200 w-12" />
        </div>
      </div>
    </div>
  );
}

export default BookCardSkeleton;
