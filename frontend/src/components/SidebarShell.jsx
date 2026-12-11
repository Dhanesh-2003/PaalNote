import { Bell, LogOut, Menu, X } from "lucide-react";
import { useState } from "react";

export default function SidebarShell({
  brandSubtitle = "AGRI-COOP OS V2.4",
  operatorName,
  operatorSub,
  navItems,
  activeTab,
  onTabChange,
  headerBreadcrumbs,
  headerBadge,
  notifications = [],
  footerCard,
  onLogout,
  children,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white border-r border-gray-200 p-4">
      <div>
        <div className="flex items-center gap-2.5 px-2 pb-4 border-b border-gray-100">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#145d35] text-white font-bold">
            P
          </div>
          <div>
            <div className="text-sm font-bold text-[#111c16] leading-tight">PaalNote</div>
            <div className="text-[10px] font-semibold tracking-wider text-[#145d35] uppercase">
              {brandSubtitle}
            </div>
          </div>
        </div>

        {operatorName && (
          <div className="mt-4 rounded-xl border border-gray-200 bg-[#f6f8f7] p-3">
            <div className="text-sm font-semibold text-[#111c16] truncate">{operatorName}</div>
            <div className="text-xs text-gray-500 truncate">{operatorSub}</div>
          </div>
        )}

        <nav className="mt-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onTabChange(item.id);
                  setMobileOpen(false);
                }}
                className={`w-full flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? "bg-[#145d35] text-white shadow-sm"
                    : "text-gray-700 hover:bg-gray-100"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && item.badge !== null && item.badge !== 0 && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      active ? "bg-white/20 text-white" : "bg-orange-100 text-orange-700"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 pt-4 border-t border-gray-100">
        {footerCard}
        <button
          onClick={onLogout}
          className="w-full flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-100"
        >
          <LogOut className="h-3.5 w-3.5" />
          Switch Role / Logout
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#f6f8f7]">
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">{sidebarContent}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 h-full">{sidebarContent}</div>
          <div className="flex-1 bg-black/40" onClick={() => setMobileOpen(false)}>
            <button className="m-4 rounded-lg bg-white p-2 text-gray-700">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-gray-200 bg-white/95 backdrop-blur px-4 lg:px-8 py-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-lg border border-gray-200 p-2 text-gray-700"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="text-xs sm:text-sm font-medium text-gray-600">{headerBreadcrumbs}</div>
          </div>

          <div className="flex items-center gap-3 relative">
            {headerBadge}
            <button
              type="button"
              onClick={() => setNotifOpen((o) => !o)}
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100"
              title="Notifications"
            >
              <Bell className="h-4 w-4" />
              {notifications.length > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-orange-600 px-1 text-[10px] font-bold text-white">
                  {notifications.length}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-11 w-80 rounded-2xl border border-gray-200 bg-white shadow-xl p-3 z-50">
                <div className="flex items-center justify-between border-b border-gray-100 pb-2 mb-2">
                  <span className="text-xs font-bold text-[#111c16]">Notifications ({notifications.length})</span>
                  <button
                    type="button"
                    onClick={() => setNotifOpen(false)}
                    className="text-[11px] text-gray-400 hover:text-gray-700"
                  >
                    Close
                  </button>
                </div>
                {notifications.length === 0 ? (
                  <p className="py-4 text-center text-xs text-gray-500">No new notifications.</p>
                ) : (
                  <div className="max-h-64 overflow-y-auto space-y-2">
                    {notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          if (n.onClick) n.onClick();
                        }}
                        className="w-full text-left rounded-xl border border-gray-100 bg-gray-50 hover:bg-emerald-50 p-2.5 text-xs transition"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#111c16]">{n.title}</span>
                          {n.badge && (
                            <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-semibold text-orange-700">
                              {n.badge}
                            </span>
                          )}
                        </div>
                        {n.subtitle && <div className="mt-0.5 text-[11px] text-gray-600">{n.subtitle}</div>}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
