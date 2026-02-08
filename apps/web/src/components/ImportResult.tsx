import { useState } from 'react';

interface ImportError {
  row: number;
  isbn: string;
  error: string;
}

interface ImportResultProps {
  result: {
    imported: number;
    skipped: number;
    errors: ImportError[];
  };
}

export function ImportResult({ result }: ImportResultProps) {
  const [isErrorsExpanded, setIsErrorsExpanded] = useState(false);

  const { imported, skipped, errors } = result;
  const total = imported + skipped + errors.length;

  return (
    <div className="space-y-4">
      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-4">
        {/* Success */}
        <div className="border-2 border-black bg-white p-4">
          <div className="flex items-center">
            <svg
              className="h-5 w-5 text-black"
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
            <span className="ml-2 text-xs font-medium uppercase tracking-widest text-black">
              成功
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold text-black">{imported}</p>
          <p className="text-xs text-gray-600">件のインポート完了</p>
        </div>

        {/* Skipped */}
        <div className="border-2 border-black bg-white p-4">
          <div className="flex items-center">
            <svg
              className="h-5 w-5 text-gray-500"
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
            <span className="ml-2 text-xs font-medium uppercase tracking-widest text-black">
              スキップ
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold text-black">{skipped}</p>
          <p className="text-xs text-gray-600">件（既存データ等）</p>
        </div>

        {/* Errors */}
        <div className="border-2 border-black bg-white p-4">
          <div className="flex items-center">
            <svg
              className="h-5 w-5 text-gray-500"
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
            <span className="ml-2 text-xs font-medium uppercase tracking-widest text-black">
              エラー
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold text-black">{errors.length}</p>
          <p className="text-xs text-gray-600">件の処理失敗</p>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="relative h-3 w-full overflow-hidden bg-gray-200">
        <div className="flex h-full">
          {imported > 0 && (
            <div
              className="bg-black transition-all duration-500"
              style={{ width: `${(imported / total) * 100}%` }}
            />
          )}
          {skipped > 0 && (
            <div
              className="bg-gray-400 transition-all duration-500"
              style={{ width: `${(skipped / total) * 100}%` }}
            />
          )}
          {errors.length > 0 && (
            <div
              className="bg-gray-600 transition-all duration-500"
              style={{ width: `${(errors.length / total) * 100}%` }}
            />
          )}
        </div>
      </div>

      {/* Error Details Accordion */}
      {errors.length > 0 && (
        <div className="border-2 border-black overflow-hidden">
          <button
            onClick={() => setIsErrorsExpanded(!isErrorsExpanded)}
            className="flex w-full items-center justify-between bg-gray-100 px-4 py-3 text-left hover:bg-gray-200 transition-colors"
          >
            <span className="text-sm font-medium text-black">
              エラー詳細（{errors.length}件）
            </span>
            <svg
              className={`h-5 w-5 text-black transition-transform duration-200 ${
                isErrorsExpanded ? 'rotate-180' : ''
              }`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M19 9l-7 7-7-7"
              />
            </svg>
          </button>

          {isErrorsExpanded && (
            <div className="max-h-64 overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-100 sticky top-0">
                  <tr>
                    <th className="px-4 py-2 text-left font-medium text-black">
                      行番号
                    </th>
                    <th className="px-4 py-2 text-left font-medium text-black">
                      ISBN
                    </th>
                    <th className="px-4 py-2 text-left font-medium text-black">
                      エラー内容
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {errors.map((error, index) => (
                    <tr key={index} className="bg-white hover:bg-gray-50">
                      <td className="px-4 py-2 text-gray-700">{error.row}</td>
                      <td className="px-4 py-2 font-mono text-gray-700">
                        {error.isbn || '-'}
                      </td>
                      <td className="px-4 py-2 text-red-600">{error.error}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default ImportResult;
