import { useMemo } from 'react';

export interface LoanListItemProps {
  loan: {
    id: string;
    bookTitle: string;
    borrowedAt: string;
    dueDate?: string;
    returnedAt?: string;
  };
  showReturnButton?: boolean;
  onReturn?: () => void;
  isReturning?: boolean;
}

/**
 * 日付をフォーマットする（YYYY/MM/DD形式）
 */
function formatDate(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleDateString('ja-JP', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
}

/**
 * 返却期限の状態を判定
 */
function getDueDateStatus(dueDate: string): 'overdue' | 'warning' | 'normal' {
  const now = new Date();
  const due = new Date(dueDate);
  const diffDays = Math.ceil((due.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return 'overdue';
  } else if (diffDays <= 3) {
    return 'warning';
  }
  return 'normal';
}

/**
 * 貸出リストアイテムコンポーネント
 */
export function LoanListItem({
  loan,
  showReturnButton = false,
  onReturn,
  isReturning = false,
}: LoanListItemProps) {
  const dueDateStatus = useMemo(() => {
    if (!loan.dueDate || loan.returnedAt) return 'normal';
    return getDueDateStatus(loan.dueDate);
  }, [loan.dueDate, loan.returnedAt]);

  const dueDateStyles = {
    overdue: 'text-black font-bold border-2 border-black bg-gray-100',
    warning: 'text-gray-700 border border-gray-400 bg-gray-50',
    normal: 'text-gray-600',
  };

  const dueDateLabels = {
    overdue: '期限超過',
    warning: '期限間近',
    normal: '',
  };

  return (
    <div className="flex items-center justify-between py-3 border-b border-gray-100 last:border-b-0">
      <div className="flex-1 min-w-0">
        {/* 書籍タイトル */}
        <h4 className="text-sm font-medium text-gray-900 truncate">
          {loan.bookTitle}
        </h4>

        {/* 貸出情報 */}
        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500">
          <span>借りた日: {formatDate(loan.borrowedAt)}</span>

          {loan.returnedAt ? (
            <span>返却日: {formatDate(loan.returnedAt)}</span>
          ) : loan.dueDate ? (
            <span
              className={`inline-flex items-center gap-1 ${
                dueDateStatus !== 'normal'
                  ? `px-2 py-0.5 ${dueDateStyles[dueDateStatus]}`
                  : dueDateStyles.normal
              }`}
            >
              返却期限: {formatDate(loan.dueDate)}
              {dueDateLabels[dueDateStatus] && (
                <span className="font-medium">({dueDateLabels[dueDateStatus]})</span>
              )}
            </span>
          ) : null}
        </div>
      </div>

      {/* 返却ボタン */}
      {showReturnButton && !loan.returnedAt && (
        <button
          onClick={onReturn}
          disabled={isReturning}
          className="ml-4 inline-flex items-center px-3 py-1.5 text-xs font-medium border-2 border-black text-black hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {isReturning ? (
            <>
              <svg
                className="animate-spin -ml-0.5 mr-1.5 h-3 w-3"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>
              処理中...
            </>
          ) : (
            '返却する'
          )}
        </button>
      )}
    </div>
  );
}

export default LoanListItem;
