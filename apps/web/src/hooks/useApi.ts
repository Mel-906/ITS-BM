import { useCallback } from 'react';
import { api } from '../lib/api';

/**
 * API呼び出しユーティリティフック
 * fetch wrapper with auth token
 */
export function useApi() {
  const get = useCallback(<T>(url: string) => {
    return api.get<T>(url);
  }, []);

  const post = useCallback(<T>(url: string, data?: unknown) => {
    return api.post<T>(url, data);
  }, []);

  const put = useCallback(<T>(url: string, data?: unknown) => {
    return api.put<T>(url, data);
  }, []);

  const del = useCallback(<T>(url: string) => {
    return api.delete<T>(url);
  }, []);

  return {
    get,
    post,
    put,
    delete: del,
  };
}

export default useApi;
