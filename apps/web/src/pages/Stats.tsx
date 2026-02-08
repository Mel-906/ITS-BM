import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../hooks/useAuth';
import { api } from '../lib/api';
import { Spinner } from '../components/Spinner';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';

interface LoansByCategory {
  category: string;
  loanCount: number;
}

interface BookLoanCount {
  bookId: string;
  title: string;
  author: string | null;
  category: string | null;
  loanCount: number;
}

interface UserLoanStats {
  loansByCategory: LoansByCategory[];
  bookLoanCounts: BookLoanCount[];
  totalLoans: number;
  activeLoans: number;
}

interface UserLoansByCategory {
  discordUserId: string;
  discordUsername: string | null;
  category: string;
  loanCount: number;
}

interface AllLoanStats {
  userLoansByCategory: UserLoansByCategory[];
  bookLoanCounts: BookLoanCount[];
}

const customTooltipStyle = {
  backgroundColor: '#000',
  border: '1px solid #333',
  color: '#fff',
  fontSize: '13px',
  padding: '8px 12px',
};

export function Stats() {
  const { isAdmin } = useAuth();

  const {
    data: myStats,
    isLoading: isLoadingMy,
    isError: isErrorMy,
  } = useQuery({
    queryKey: ['stats', 'loans', 'me'],
    queryFn: async () => {
      const res = await api.get<{ data: UserLoanStats }>('/stats/loans/me');
      return res.data;
    },
  });

  const {
    data: allStats,
    isLoading: isLoadingAll,
    isError: isErrorAll,
  } = useQuery({
    queryKey: ['stats', 'loans', 'all'],
    queryFn: async () => {
      const res = await api.get<{ data: AllLoanStats }>('/stats/loans');
      return res.data;
    },
    enabled: isAdmin,
  });

  return (
    <div className="space-y-10">
      {/* Header */}
      <div className="border-b-2 border-black pb-4">
        <h1 className="text-3xl font-black tracking-tight text-black uppercase">
          Loan Statistics
        </h1>
        <p className="text-sm text-gray-500 mt-1 tracking-wide">貸出統計</p>
      </div>

      {/* My Stats */}
      <section className="space-y-6">
        <h2 className="text-xs font-bold tracking-widest uppercase text-gray-400 border-b border-gray-200 pb-2">
          Your Stats
        </h2>

        {isLoadingMy ? (
          <div className="py-16"><Spinner size="lg" /></div>
        ) : isErrorMy ? (
          <p className="text-black font-medium">統計データの取得に失敗しました。</p>
        ) : myStats ? (
          <div className="space-y-8">
            {/* Metric Cards */}
            <div className="grid grid-cols-2 gap-4">
              <div className="border-2 border-black p-5">
                <p className="text-[10px] font-bold tracking-widest uppercase text-gray-400">
                  Total Loans
                </p>
                <p className="text-5xl font-black text-black mt-1 tabular-nums">
                  {myStats.totalLoans}
                </p>
              </div>
              <div className="border-2 border-black p-5">
                <p className="text-[10px] font-bold tracking-widest uppercase text-gray-400">
                  Active
                </p>
                <p className="text-5xl font-black text-black mt-1 tabular-nums">
                  {myStats.activeLoans}
                </p>
              </div>
            </div>

            {/* Category Chart */}
            {myStats.loansByCategory.length > 0 && (
              <div className="border-2 border-black p-5">
                <h3 className="text-xs font-bold tracking-widest uppercase text-gray-400 mb-6">
                  By Category
                </h3>
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart
                    data={myStats.loansByCategory}
                    margin={{ top: 0, right: 0, left: -10, bottom: 0 }}
                  >
                    <CartesianGrid stroke="#e5e5e5" strokeDasharray="none" vertical={false} />
                    <XAxis
                      dataKey="category"
                      tick={{ fontSize: 11, fill: '#666' }}
                      axisLine={{ stroke: '#000' }}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: '#999' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={customTooltipStyle}
                      cursor={{ fill: '#f5f5f5' }}
                    />
                    <Bar dataKey="loanCount" name="貸出回数" radius={0}>
                      {myStats.loansByCategory.map((_, i) => (
                        <Cell key={i} fill={i % 2 === 0 ? '#000' : '#555'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}

            {/* Book Table */}
            {myStats.bookLoanCounts.length > 0 && (
              <div className="border-2 border-black">
                <div className="px-5 py-3 border-b-2 border-black">
                  <h3 className="text-xs font-bold tracking-widest uppercase text-gray-400">
                    Book History
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full">
                    <thead>
                      <tr className="border-b border-gray-200">
                        <th className="px-5 py-3 text-left text-[10px] font-bold tracking-widest uppercase text-gray-400">
                          Title
                        </th>
                        <th className="px-5 py-3 text-left text-[10px] font-bold tracking-widest uppercase text-gray-400">
                          Author
                        </th>
                        <th className="px-5 py-3 text-left text-[10px] font-bold tracking-widest uppercase text-gray-400">
                          Category
                        </th>
                        <th className="px-5 py-3 text-right text-[10px] font-bold tracking-widest uppercase text-gray-400">
                          Count
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {myStats.bookLoanCounts.map((book, i) => (
                        <tr
                          key={book.bookId}
                          className={`border-b border-gray-100 hover:bg-gray-50 transition-colors ${
                            i % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'
                          }`}
                        >
                          <td className="px-5 py-3 text-sm font-medium text-black">
                            {book.title}
                          </td>
                          <td className="px-5 py-3 text-sm text-gray-500">
                            {book.author || '-'}
                          </td>
                          <td className="px-5 py-3">
                            <span className="text-xs font-medium text-gray-500 border border-gray-300 px-2 py-0.5">
                              {book.category || '未分類'}
                            </span>
                          </td>
                          <td className="px-5 py-3 text-right">
                            <span className="text-sm font-black text-black tabular-nums">
                              {book.loanCount}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {myStats.totalLoans === 0 && (
              <div className="border-2 border-dashed border-gray-300 p-12 text-center">
                <p className="text-gray-400 text-sm tracking-wide">No loan history yet.</p>
              </div>
            )}
          </div>
        ) : null}
      </section>

      {/* Admin Stats */}
      {isAdmin && (
        <section className="space-y-6">
          <h2 className="text-xs font-bold tracking-widest uppercase text-gray-400 border-b border-gray-200 pb-2">
            All Users
          </h2>

          {isLoadingAll ? (
            <div className="py-16"><Spinner size="lg" /></div>
          ) : isErrorAll ? (
            <p className="text-black font-medium">全体統計データの取得に失敗しました。</p>
          ) : allStats ? (
            <div className="space-y-8">
              {/* Popular Books Ranking */}
              {allStats.bookLoanCounts.length > 0 && (
                <div className="border-2 border-black p-5">
                  <h3 className="text-xs font-bold tracking-widest uppercase text-gray-400 mb-6">
                    Popular Books — Top {Math.min(10, allStats.bookLoanCounts.length)}
                  </h3>
                  <ResponsiveContainer
                    width="100%"
                    height={Math.max(200, Math.min(10, allStats.bookLoanCounts.length) * 44)}
                  >
                    <BarChart
                      data={allStats.bookLoanCounts.slice(0, 10)}
                      layout="vertical"
                      margin={{ top: 0, right: 0, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid stroke="#e5e5e5" strokeDasharray="none" horizontal={false} />
                      <XAxis
                        type="number"
                        allowDecimals={false}
                        tick={{ fontSize: 11, fill: '#999' }}
                        axisLine={{ stroke: '#000' }}
                        tickLine={false}
                      />
                      <YAxis
                        type="category"
                        dataKey="title"
                        width={200}
                        tick={{ fontSize: 11, fill: '#333' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        contentStyle={customTooltipStyle}
                        cursor={{ fill: '#f5f5f5' }}
                      />
                      <Bar dataKey="loanCount" name="貸出回数" radius={0}>
                        {allStats.bookLoanCounts.slice(0, 10).map((_, i) => (
                          <Cell key={i} fill={i === 0 ? '#000' : i < 3 ? '#333' : '#888'} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}

              {/* User-Category Table */}
              {allStats.userLoansByCategory.length > 0 && (
                <div className="border-2 border-black">
                  <div className="px-5 py-3 border-b-2 border-black">
                    <h3 className="text-xs font-bold tracking-widest uppercase text-gray-400">
                      User / Category Breakdown
                    </h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="min-w-full">
                      <thead>
                        <tr className="border-b border-gray-200">
                          <th className="px-5 py-3 text-left text-[10px] font-bold tracking-widest uppercase text-gray-400">
                            User
                          </th>
                          <th className="px-5 py-3 text-left text-[10px] font-bold tracking-widest uppercase text-gray-400">
                            Category
                          </th>
                          <th className="px-5 py-3 text-right text-[10px] font-bold tracking-widest uppercase text-gray-400">
                            Count
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {allStats.userLoansByCategory.map((row, i) => (
                          <tr
                            key={`${row.discordUserId}-${row.category}-${i}`}
                            className={`border-b border-gray-100 hover:bg-gray-50 transition-colors ${
                              i % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'
                            }`}
                          >
                            <td className="px-5 py-3 text-sm font-medium text-black">
                              {row.discordUsername || row.discordUserId}
                            </td>
                            <td className="px-5 py-3">
                              <span className="text-xs font-medium text-gray-500 border border-gray-300 px-2 py-0.5">
                                {row.category}
                              </span>
                            </td>
                            <td className="px-5 py-3 text-right">
                              <span className="text-sm font-black text-black tabular-nums">
                                {row.loanCount}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </section>
      )}
    </div>
  );
}

export default Stats;
