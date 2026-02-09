import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { authApi } from '../lib/api';

export function Login() {
  const { isAuthenticated, isLoading, refetch } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const from = (location.state as { from?: { pathname: string } })?.from
    ?.pathname || '/';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      navigate(from, { replace: true });
    }
  }, [isAuthenticated, isLoading, navigate, from]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      await authApi.post('/auth/login', { email, password });
      refetch();
    } catch (err: any) {
      setError(err?.message || 'ログインに失敗しました');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDevLogin = () => {
    window.location.href = '/auth/dev/login';
  };

  // 開発環境かどうか
  const isDev = import.meta.env.DEV;

  return (
    <div className="min-h-screen flex items-center justify-center bg-white">
      <div className="max-w-md w-full mx-4">
        <div className="bg-white border-2 border-black p-8">
          {/* ロゴ */}
          <div className="text-center mb-8">
            <h1 className="text-4xl font-black text-black">ITS-BM</h1>
            <p className="text-gray-600 mt-2">Book Management System</p>
          </div>

          {/* 説明 */}
          <div className="text-center mb-8">
            <p className="text-gray-700">
              蔵書管理システムにログインして、
              <br />
              本の検索・貸出を始めましょう。
            </p>
          </div>

          {/* ログインフォーム */}
          <form onSubmit={handleLogin} className="space-y-4">
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 text-sm">
                {error}
              </div>
            )}

            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
                メールアドレス
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full px-3 py-2 border-2 border-black focus:outline-none focus:ring-2 focus:ring-black"
                placeholder="your@email.com"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">
                パスワード
              </label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full px-3 py-2 border-2 border-black focus:outline-none focus:ring-2 focus:ring-black"
                placeholder="••••••••"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full px-6 py-3 bg-black hover:bg-gray-800 text-white font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-black disabled:opacity-50"
            >
              {submitting ? 'ログイン中...' : 'ログイン'}
            </button>
          </form>

          {/* 注記 */}
          <p className="mt-6 text-center text-sm text-gray-500">
            アカウントは Discord Bot から登録できます
          </p>

          {/* 開発用ログイン */}
          {isDev && (
            <div className="mt-6 pt-6 border-t-2 border-black">
              <p className="text-center text-xs text-gray-400 uppercase tracking-wide mb-3">
                開発環境専用
              </p>
              <button
                onClick={handleDevLogin}
                className="w-full flex items-center justify-center gap-2 px-6 py-2 bg-black hover:bg-gray-800 text-white text-sm font-medium transition-colors"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
                </svg>
                開発者としてログイン
              </button>
            </div>
          )}
        </div>

        {/* フッター */}
        <p className="mt-8 text-center text-xs text-gray-400 uppercase tracking-wide">
          ITS Book Management System
        </p>
      </div>
    </div>
  );
}

export default Login;
