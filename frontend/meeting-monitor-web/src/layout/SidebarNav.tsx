import { useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';

const nav = [
  { to: '/dashboard', label: 'Overview' },
  { to: '/meetings', label: 'Meetings' },
  { to: '/meetings?tab=actions', label: 'Action Items' },
  { to: '/meetings?tab=decisions', label: 'Decisions' },
  { to: '/meetings?tab=references', label: 'References' },
  { to: '/profile', label: 'Profile' },
];

type SidebarNavProps = {
  collapsed?: boolean;
};

function isMeetingsRoute(pathname: string) {
  return pathname === '/meetings';
}

function computeActive(to: string, pathname: string, search: string) {
  if (to.startsWith('/meetings')) {
    if (!isMeetingsRoute(pathname)) return false;
    const tab = new URLSearchParams(search).get('tab') ?? 'meetings';
    if (to === '/meetings') return tab === 'meetings';
    if (to.includes('tab=actions')) return tab === 'actions';
    if (to.includes('tab=decisions')) return tab === 'decisions';
    if (to.includes('tab=references')) return tab === 'references';
    return false;
  }
  return pathname.startsWith(to);
}

export function SidebarNav({ collapsed }: SidebarNavProps) {
  const location = useLocation();
  const pathname = location.pathname;
  const search = location.search;

  const activeMap = useMemo(() => {
    const map = new Map<string, boolean>();
    nav.forEach((item) => {
      map.set(item.to, computeActive(item.to, pathname, search));
    });
    return map;
  }, [pathname, search]);

  return (
    <nav className={`sidebar-nav ${collapsed ? 'is-collapsed' : ''}`}>
      <ul className="sidebar-nav-list">
        {nav.map((item) => (
          <li key={item.to}>
            <Link
              to={item.to}
              className={`sidebar-link ${activeMap.get(item.to) ? 'active' : ''}`}
            >
              <span
                className={`sidebar-label ${collapsed ? 'sidebar-label--collapsed' : ''}`}
              >
                {collapsed ? item.label.charAt(0) : item.label}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
