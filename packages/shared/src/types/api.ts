/**
 * ページネーション情報
 */
export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

/**
 * APIエラーレスポンス
 */
export interface ApiError {
  error: {
    code: string;
    message: string;
  };
}

/**
 * API成功レスポンス
 */
export interface ApiResponse<T> {
  data: T;
  pagination?: Pagination;
}
