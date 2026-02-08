import { useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { FileDropzone } from '../components/FileDropzone';
import { ImportResult } from '../components/ImportResult';
import { Spinner } from '../components/Spinner';

interface ImportResultData {
  imported: number;
  skipped: number;
  errors: Array<{ row: number; isbn: string; error: string }>;
}

// Sample CSV content
const SAMPLE_CSV_CONTENT = `isbn,title,author,publisher,published_date,quantity,location,notes
9784297138905,プロを目指す人のためのTypeScript入門,鈴木僚太,技術評論社,2023-04-15,3,A-1-01,TypeScript入門書
9784873119038,Webを支える技術,山本陽平,オライリージャパン,2010-04-08,2,B-2-05,REST/HTTP解説
9784798142470,達人に学ぶDB設計 徹底指南書,ミック,翔泳社,2012-03-16,1,C-3-10,`;

async function importBooks(file: File): Promise<ImportResultData> {
  const formData = new FormData();
  formData.append('file', file);

  const token = localStorage.getItem('auth_token');
  const headers: HeadersInit = {};
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch('/api/books/import', {
    method: 'POST',
    headers,
    credentials: 'include',
    body: formData,
  });

  if (!response.ok) {
    let errorMessage = 'インポートに失敗しました';
    try {
      const errorData = await response.json();
      if (errorData.error?.message) {
        errorMessage = errorData.error.message;
      }
    } catch {
      errorMessage = response.statusText;
    }
    throw new Error(errorMessage);
  }

  return response.json();
}

export function Import() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewData, setPreviewData] = useState<string[][] | null>(null);

  const mutation = useMutation({
    mutationFn: importBooks,
  });

  const handleFileSelect = useCallback((file: File) => {
    setSelectedFile(file);
    mutation.reset();

    // Parse CSV for preview
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      if (text) {
        const lines = text.split('\n').filter((line) => line.trim());
        const parsed = lines.slice(0, 6).map((line) => {
          // Simple CSV parsing (handles basic cases)
          const result: string[] = [];
          let current = '';
          let inQuotes = false;

          for (const char of line) {
            if (char === '"') {
              inQuotes = !inQuotes;
            } else if (char === ',' && !inQuotes) {
              result.push(current.trim());
              current = '';
            } else {
              current += char;
            }
          }
          result.push(current.trim());
          return result;
        });
        setPreviewData(parsed);
      }
    };
    reader.readAsText(file);
  }, [mutation]);

  const handleImport = useCallback(() => {
    if (selectedFile) {
      mutation.mutate(selectedFile);
    }
  }, [selectedFile, mutation]);

  const handleReset = useCallback(() => {
    setSelectedFile(null);
    setPreviewData(null);
    mutation.reset();
  }, [mutation]);

  const downloadSampleCsv = useCallback(() => {
    const blob = new Blob([SAMPLE_CSV_CONTENT], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'sample_books.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, []);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between border-b-2 border-black pb-4">
        <h1 className="text-3xl font-black tracking-tight text-black uppercase">一括インポート</h1>
        <Link
          to="/"
          className="text-gray-500 hover:text-black transition-colors"
        >
          キャンセル
        </Link>
      </div>

      {/* CSV Format Description */}
      <div className="bg-white border-2 border-black p-6">
        <h2 className="text-lg font-medium text-gray-900 mb-4">
          CSVフォーマット
        </h2>
        <div className="space-y-4">
          <p className="text-sm text-gray-600">
            以下の形式のCSVファイルをアップロードしてください。1行目はヘッダー行として扱われます。
          </p>

          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-gray-100">
                <tr>
                  <th className="px-3 py-2 text-left font-medium text-gray-700">
                    カラム名
                  </th>
                  <th className="px-3 py-2 text-left font-medium text-gray-700">
                    必須
                  </th>
                  <th className="px-3 py-2 text-left font-medium text-gray-700">
                    説明
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                <tr>
                  <td className="px-3 py-2 font-mono text-gray-900">isbn</td>
                  <td className="px-3 py-2">
                    <span className="inline-flex items-center border-2 border-black bg-black px-2 py-0.5 text-xs font-medium text-white">
                      必須
                    </span>
                  </td>
                  <td className="px-3 py-2 text-gray-600">
                    ISBN（10桁または13桁）
                  </td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-mono text-gray-900">title</td>
                  <td className="px-3 py-2">
                    <span className="inline-flex items-center border-2 border-black bg-black px-2 py-0.5 text-xs font-medium text-white">
                      必須
                    </span>
                  </td>
                  <td className="px-3 py-2 text-gray-600">書籍タイトル</td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-mono text-gray-900">author</td>
                  <td className="px-3 py-2">
                    <span className="inline-flex items-center border border-gray-400 px-2 py-0.5 text-xs font-medium text-gray-500">
                      任意
                    </span>
                  </td>
                  <td className="px-3 py-2 text-gray-600">著者名</td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-mono text-gray-900">
                    publisher
                  </td>
                  <td className="px-3 py-2">
                    <span className="inline-flex items-center border border-gray-400 px-2 py-0.5 text-xs font-medium text-gray-500">
                      任意
                    </span>
                  </td>
                  <td className="px-3 py-2 text-gray-600">出版社</td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-mono text-gray-900">
                    published_date
                  </td>
                  <td className="px-3 py-2">
                    <span className="inline-flex items-center border border-gray-400 px-2 py-0.5 text-xs font-medium text-gray-500">
                      任意
                    </span>
                  </td>
                  <td className="px-3 py-2 text-gray-600">
                    出版日（YYYY-MM-DD形式）
                  </td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-mono text-gray-900">
                    quantity
                  </td>
                  <td className="px-3 py-2">
                    <span className="inline-flex items-center border border-gray-400 px-2 py-0.5 text-xs font-medium text-gray-500">
                      任意
                    </span>
                  </td>
                  <td className="px-3 py-2 text-gray-600">
                    冊数（デフォルト: 1）
                  </td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-mono text-gray-900">
                    location
                  </td>
                  <td className="px-3 py-2">
                    <span className="inline-flex items-center border border-gray-400 px-2 py-0.5 text-xs font-medium text-gray-500">
                      任意
                    </span>
                  </td>
                  <td className="px-3 py-2 text-gray-600">保管場所</td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-mono text-gray-900">notes</td>
                  <td className="px-3 py-2">
                    <span className="inline-flex items-center border border-gray-400 px-2 py-0.5 text-xs font-medium text-gray-500">
                      任意
                    </span>
                  </td>
                  <td className="px-3 py-2 text-gray-600">備考</td>
                </tr>
              </tbody>
            </table>
          </div>

          <button
            onClick={downloadSampleCsv}
            className="inline-flex items-center text-sm text-black underline font-medium"
          >
            <svg
              className="h-4 w-4 mr-1"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
              />
            </svg>
            サンプルCSVをダウンロード
          </button>
        </div>
      </div>

      {/* File Upload */}
      <div className="bg-white border-2 border-black p-6">
        <h2 className="text-lg font-medium text-gray-900 mb-4">
          ファイルアップロード
        </h2>

        {!selectedFile ? (
          <FileDropzone onFileSelect={handleFileSelect} accept=".csv" maxSize={10 * 1024 * 1024} />
        ) : (
          <div className="space-y-4">
            {/* Selected File Info */}
            <div className="flex items-center justify-between bg-gray-50 p-4 border border-gray-200">
              <div className="flex items-center">
                <svg
                  className="h-8 w-8 text-gray-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.5}
                    d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                  />
                </svg>
                <div className="ml-3">
                  <p className="text-sm font-medium text-gray-900">
                    {selectedFile.name}
                  </p>
                  <p className="text-xs text-gray-500">
                    {(selectedFile.size / 1024).toFixed(1)} KB
                  </p>
                </div>
              </div>
              <button
                onClick={handleReset}
                className="text-sm text-gray-500 hover:text-black"
                disabled={mutation.isPending}
              >
                削除
              </button>
            </div>

            {/* Preview Table */}
            {previewData && previewData.length > 1 && (
              <div className="space-y-2">
                <p className="text-sm font-medium text-gray-700">
                  プレビュー（最初の5件）
                </p>
                <div className="overflow-x-auto border border-gray-200">
                  <table className="min-w-full text-xs">
                    <thead className="bg-gray-100">
                      <tr>
                        {previewData[0].map((header, index) => (
                          <th
                            key={index}
                            className="px-3 py-2 text-left font-medium text-gray-700 whitespace-nowrap"
                          >
                            {header}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 bg-white">
                      {previewData.slice(1).map((row, rowIndex) => (
                        <tr key={rowIndex}>
                          {row.map((cell, cellIndex) => (
                            <td
                              key={cellIndex}
                              className="px-3 py-2 text-gray-600 whitespace-nowrap max-w-[200px] truncate"
                              title={cell}
                            >
                              {cell || '-'}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Import Actions */}
      {selectedFile && !mutation.isSuccess && (
        <div className="bg-white border-2 border-black p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-medium text-gray-900">
                インポート実行
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                ファイルの内容を確認してからインポートを実行してください。
              </p>
            </div>
            <button
              onClick={handleImport}
              disabled={mutation.isPending}
              className="inline-flex items-center bg-black px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {mutation.isPending ? (
                <>
                  <Spinner size="sm" className="mr-2" />
                  インポート中...
                </>
              ) : (
                <>
                  <svg
                    className="h-4 w-4 mr-2"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
                    />
                  </svg>
                  インポート実行
                </>
              )}
            </button>
          </div>

          {/* Progress */}
          {mutation.isPending && (
            <div className="mt-4">
              <div className="relative h-2 w-full overflow-hidden bg-gray-200">
                <div className="absolute h-full w-full animate-pulse bg-black" />
              </div>
              <p className="mt-2 text-sm text-gray-500 text-center">
                CSVファイルを処理しています...
              </p>
            </div>
          )}

          {/* Error */}
          {mutation.isError && (
            <div className="mt-4 border-2 border-black p-4">
              <div className="flex">
                <svg
                  className="h-5 w-5 text-red-400"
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
                  <h3 className="text-sm font-medium text-red-800">
                    インポートエラー
                  </h3>
                  <p className="mt-1 text-sm text-red-700">
                    {mutation.error instanceof Error
                      ? mutation.error.message
                      : 'インポートに失敗しました'}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Import Result */}
      {mutation.isSuccess && mutation.data && (
        <div className="bg-white border-2 border-black p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-medium text-gray-900">
              インポート結果
            </h2>
            <button
              onClick={handleReset}
              className="text-sm text-black underline font-medium"
            >
              新しいファイルをインポート
            </button>
          </div>
          <ImportResult result={mutation.data} />
        </div>
      )}

      {/* Help Link */}
      <div className="text-center">
        <Link
          to="/books/new"
          className="text-sm text-gray-500 hover:text-black"
        >
          個別に登録する場合はこちら
        </Link>
      </div>
    </div>
  );
}

export default Import;
