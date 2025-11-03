import { FC } from 'react';
import { LineChart, Line, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { TrendingUp, DollarSign, Activity, Users } from 'lucide-react';
import { formatCompactNumber } from '../utils/formatting';

// Mock data
const volumeData = Array.from({ length: 30 }, (_, i) => ({
  date: `Day ${i + 1}`,
  volume: Math.random() * 1000000 + 500000,
}));

const tvlData = Array.from({ length: 30 }, (_, i) => ({
  date: `Day ${i + 1}`,
  tvl: Math.random() * 5000000 + 3000000,
}));

export const AnalyticsPage: FC = () => {
  return (
    <div className="max-w-7xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">Analytics Dashboard</h1>
        <p className="text-gray-400">Track protocol metrics and performance</p>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <div className="p-2 bg-blue-500/20 rounded-lg">
              <DollarSign className="w-5 h-5 text-blue-400" />
            </div>
            <span className="text-sm text-green-400">+12.5%</span>
          </div>
          <p className="text-sm text-gray-400 mb-1">Total Value Locked</p>
          <p className="text-2xl font-bold">${formatCompactNumber(4330000)}</p>
        </div>

        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <div className="p-2 bg-purple-500/20 rounded-lg">
              <TrendingUp className="w-5 h-5 text-purple-400" />
            </div>
            <span className="text-sm text-green-400">+8.3%</span>
          </div>
          <p className="text-sm text-gray-400 mb-1">24h Volume</p>
          <p className="text-2xl font-bold">${formatCompactNumber(2670000)}</p>
        </div>

        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <div className="p-2 bg-green-500/20 rounded-lg">
              <Activity className="w-5 h-5 text-green-400" />
            </div>
            <span className="text-sm text-green-400">+5.2%</span>
          </div>
          <p className="text-sm text-gray-400 mb-1">24h Transactions</p>
          <p className="text-2xl font-bold">1,234</p>
        </div>

        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <div className="p-2 bg-yellow-500/20 rounded-lg">
              <Users className="w-5 h-5 text-yellow-400" />
            </div>
            <span className="text-sm text-green-400">+18.7%</span>
          </div>
          <p className="text-sm text-gray-400 mb-1">Active Users</p>
          <p className="text-2xl font-bold">567</p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Volume Chart */}
        <div className="card">
          <h3 className="text-lg font-bold mb-4">Trading Volume (30 Days)</h3>
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={volumeData}>
              <defs>
                <linearGradient id="volumeGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis dataKey="date" stroke="#9ca3af" />
              <YAxis stroke="#9ca3af" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#1f2937',
                  border: '1px solid #374151',
                  borderRadius: '0.5rem',
                }}
              />
              <Area
                type="monotone"
                dataKey="volume"
                stroke="#3b82f6"
                fill="url(#volumeGradient)"
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* TVL Chart */}
        <div className="card">
          <h3 className="text-lg font-bold mb-4">Total Value Locked (30 Days)</h3>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={tvlData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis dataKey="date" stroke="#9ca3af" />
              <YAxis stroke="#9ca3af" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#1f2937',
                  border: '1px solid #374151',
                  borderRadius: '0.5rem',
                }}
              />
              <Line
                type="monotone"
                dataKey="tvl"
                stroke="#8b5cf6"
                strokeWidth={2}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Top Pools */}
      <div className="card mt-6">
        <h3 className="text-lg font-bold mb-4">Top Performing Pools</h3>
        <div className="space-y-3">
          {[
            { pair: 'SOL/USDC', apy: 45.2, tvl: 1250000 },
            { pair: 'SOL/USDT', apy: 38.5, tvl: 980000 },
            { pair: 'USDC/USDT', apy: 28.9, tvl: 2100000 },
          ].map((pool, i) => (
            <div
              key={i}
              className="flex items-center justify-between p-4 bg-gray-800/30 rounded-xl hover:bg-gray-800/50 transition-colors"
            >
              <div className="flex items-center space-x-3">
                <span className="text-gray-400 font-medium">#{i + 1}</span>
                <span className="font-semibold">{pool.pair}</span>
              </div>
              <div className="flex items-center space-x-6">
                <div className="text-right">
                  <p className="text-xs text-gray-400">TVL</p>
                  <p className="font-semibold">${formatCompactNumber(pool.tvl)}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-gray-400">APY</p>
                  <p className="font-semibold text-green-400">{pool.apy}%</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
