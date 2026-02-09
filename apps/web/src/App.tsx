import { Routes, Route } from 'react-router-dom';

// Components
import { Layout } from './components/Layout';
import { ProtectedRoute } from './components/ProtectedRoute';

// Pages
import { Login } from './pages/Login';
import { NotFound } from './pages/NotFound';
import { Home } from './pages/Home';
import { Search } from './pages/Search';
import { BookDetail } from './pages/BookDetail';
import { BookNew } from './pages/BookNew';
import { BookEdit } from './pages/BookEdit';
import { MyPage } from './pages/MyPage';
import { Import } from './pages/Import';
import { Stats } from './pages/Stats';
import { SetupPassword } from './pages/SetupPassword';

function App() {
  return (
    <Routes>
      {/* 公開ルート */}
      <Route path="/login" element={<Login />} />
      <Route path="/setup-password" element={<SetupPassword />} />

      {/* 認証必須ルート */}
      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          <Route path="/search" element={<Search />} />
          <Route path="/books/new" element={<BookNew />} />
          <Route path="/books/:id/edit" element={<BookEdit />} />
          <Route path="/books/:id" element={<BookDetail />} />
          <Route path="/me" element={<MyPage />} />
          <Route path="/import" element={<Import />} />
          <Route path="/stats" element={<Stats />} />
        </Route>
      </Route>

      {/* 404 */}
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

export default App;
