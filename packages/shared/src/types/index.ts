// Book types
export type {
  Book,
  CreateBookRequest,
  UpdateBookRequest,
  BookListResponse,
  BookDetailResponse,
} from './book';

// Copy types
export type { CopyStatus, BookCopy, CreateCopyRequest, UpdateCopyRequest } from './copy';

// Loan types
export type { Loan, BorrowRequest, BorrowResponse, ReturnResponse } from './loan';

// User types
export type { User, AuthResponse } from './user';

// API types
export type { Pagination, ApiError, ApiResponse } from './api';

// Category types
export { DEFAULT_CATEGORIES } from './category';
export type { Category } from './category';
