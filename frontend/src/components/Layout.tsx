import { NavLink, Outlet } from 'react-router-dom';
import {
  BarChart3, TrendingUp, Bell, Activity, GitBranch
} from 'lucide-react';

const navItems = [
  { to: '/', label: '市场总览', icon: BarChart3 },
  { to: '/stock', label: '个股分析', icon: TrendingUp },
  { to: '/signals', label: '信号中心', icon: Bell },
  { to: '/backtest', label: '回测报告', icon: GitBranch },
];

export default function Layout() {
  return (
    <div className="flex h-screen bg-dark-900">
      {/* Sidebar */}
      <nav className="w-56 bg-dark-800 border-r border-dark-600 flex flex-col shrink-0">
        <div className="p-5 border-b border-dark-600">
          <div className="flex items-center gap-2">
            <Activity className="w-6 h-6 text-blue-400" />
            <h1 className="text-sm font-bold tracking-wide">
              AI 量化情绪
            </h1>
          </div>
          <p className="text-[11px] text-gray-500 mt-1">分析系统 v1.0</p>
        </div>
        <div className="flex-1 py-3">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-5 py-2.5 mx-2 rounded-md text-sm transition-colors ${
                  isActive
                    ? 'bg-blue-600/20 text-blue-400 font-medium'
                    : 'text-gray-400 hover:text-gray-200 hover:bg-dark-700'
                }`
              }
            >
              <Icon className="w-4 h-4" />
              {label}
            </NavLink>
          ))}
        </div>
        <div className="p-4 border-t border-dark-600 text-[11px] text-gray-600">
          Powered by OpenAI
        </div>
      </nav>

      {/* Main content */}
      <main className="flex-1 overflow-auto">
        <Outlet />
      </main>
    </div>
  );
}
