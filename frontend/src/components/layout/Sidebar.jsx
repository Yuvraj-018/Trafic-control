import { NavLink } from "react-router-dom";
import { 
  LayoutDashboard, 
  Navigation, 
  BarChart3, 
  Building2, 
  FileText, 
  CloudUpload,
  HelpCircle,
  TriangleAlert,
  Grid
} from "lucide-react";
import { useContext } from "react";
import { CityContext } from "./PageShell";

export default function Sidebar() {
  const { city } = useContext(CityContext);

  const navItems = [
    { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { name: 'Route AI', path: '/route-ai', icon: Navigation },
    { name: 'Reports', path: '/reports', icon: FileText },
  ];

  return (
    <div className="fixed left-0 top-0 h-full w-[var(--sidebar-w)] bg-[var(--bg-sidebar)] border-r border-[var(--bg-border)] flex flex-col z-50">
      {/* Logo Area */}
      <div className="h-[var(--topbar-h)] px-6 flex flex-col justify-center border-b border-[var(--bg-border)]">
        <div className="flex items-center gap-2">
          <Grid size={18} className="text-blue-500" />
          <span className="font-bold text-white text-sm">City Control</span>
        </div>
        <span className="text-[10px] text-[var(--text-muted)] font-mono tracking-widest mt-0.5 uppercase">{city.name} CENTRAL</span>
      </div>

      {/* Nav Items */}
      <div className="flex-1 py-4 flex flex-col gap-1 px-3">
        {navItems.map((item) => (
          <NavLink
            key={item.name}
            to={item.path}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors ${
                isActive 
                  ? 'bg-blue-500/10 text-blue-400 font-medium' 
                  : 'text-[var(--text-secondary)] hover:text-white hover:bg-[var(--bg-card-hover)]'
              }`
            }
          >
            <item.icon size={18} />
            {item.name}
          </NavLink>
        ))}
      </div>

      {/* Bottom Actions */}
      <div className="p-4 border-t border-[var(--bg-border)] flex flex-col gap-4">
        <div className="flex items-center gap-3 text-sm text-[var(--text-secondary)] hover:text-white cursor-pointer px-2">
          <CloudUpload size={18} />
          <span className="flex-1">System Status</span>
          <div className="flex items-center gap-1.5">
            <div className="w-1.5 h-1.5 rounded-full bg-green-500"></div>
            <span className="text-[10px] text-green-500">Online</span>
          </div>
        </div>
        
        <div className="flex items-center gap-3 text-sm text-[var(--text-secondary)] hover:text-white cursor-pointer px-2">
          <HelpCircle size={18} />
          <span>Help</span>
        </div>

        <div className="flex items-center gap-3 px-2 py-2 mt-2 bg-[var(--bg-card)] rounded-md">
          <div className="w-6 h-6 rounded-full bg-blue-900 flex items-center justify-center text-xs font-bold text-blue-200">A</div>
          <div className="flex flex-col">
            <span className="text-xs text-white font-medium">ADMIN-01</span>
            <span className="text-[10px] text-green-500 font-mono">ONLINE</span>
          </div>
        </div>

        <button className="w-full mt-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold py-2.5 rounded flex items-center justify-center gap-2 transition-colors">
          <TriangleAlert size={16} />
          DEPLOY EMERGENCY ALERT
        </button>
      </div>
    </div>
  );
}
