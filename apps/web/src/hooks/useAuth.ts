import { useAuthContext } from '../context/AuthContext';

/**
 * 認証フック
 * 現在のユーザー情報とログイン状態を取得
 */
export function useAuth() {
  const { user, isLoading, isAuthenticated, isAdmin, logout, refetch } =
    useAuthContext();

  return {
    user,
    isLoading,
    isAuthenticated,
    isAdmin,
    logout,
    refetch,
  };
}

export default useAuth;
