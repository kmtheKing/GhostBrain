import {
  MessageSquare,
  Library,
  History,
  Cpu,
  Smartphone,
  ShieldCheck,
  Settings,
  PanelLeftClose,
  PanelLeftOpen
} from 'lucide-react';
import { Tooltip, IconButton } from '../../../../../web/src/ui';

export type Destination =
  | 'assistant'
  | 'knowledge'
  | 'activity'
  | 'models'
  | 'devices'
  | 'privacy'
  | 'settings';

const NAV_GROUPS = [
  {
    heading: 'WORKSPACE',
    items: [
      { id: 'assistant', label: 'Assistant', Icon: MessageSquare },
      { id: 'knowledge', label: 'Knowledge & Documents', Icon: Library },
      { id: 'activity', label: 'Activities', Icon: History }
    ]
  },
  {
    heading: 'SYSTEM',
    items: [
      { id: 'models', label: 'AI Models', Icon: Cpu },
      { id: 'devices', label: 'Paired Devices', Icon: Smartphone },
      { id: 'privacy', label: 'Privacy', Icon: ShieldCheck },
      { id: 'settings', label: 'Settings', Icon: Settings }
    ]
  }
] as const;

export function NavigationSidebar({
  collapsed,
  onToggle,
  active,
  onNavigate
}: {
  collapsed: boolean;
  onToggle: () => void;
  active: Destination;
  onNavigate: (id: Destination) => void;
}) {
  return (
    <aside className="gb-sidebar" data-collapsed={collapsed} aria-label="Application sidebar">
      <div className="gb-sidebar-heading">
        {!collapsed && <span className="gb-sidebar-brand-label">Navigation</span>}
        <Tooltip text={collapsed ? 'Expand sidebar (Ctrl+B)' : 'Collapse sidebar (Ctrl+B)'}>
          <IconButton
            label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            variant="ghost"
            onClick={onToggle}
            aria-expanded={!collapsed}
            aria-controls="primary-navigation"
          >
            {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
          </IconButton>
        </Tooltip>
      </div>

      <nav
        id="primary-navigation"
        aria-label="Primary navigation"
        className="gb-sidebar-nav"
        onKeyDown={(e) => {
          const buttons = Array.from(
            e.currentTarget.querySelectorAll<HTMLButtonElement>('button[data-destination]')
          );
          const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
          let next: number | undefined;
          if (e.key === 'ArrowDown') next = (index + 1) % buttons.length;
          if (e.key === 'ArrowUp') next = (index - 1 + buttons.length) % buttons.length;
          if (e.key === 'Home') next = 0;
          if (e.key === 'End') next = buttons.length - 1;
          if (next !== undefined) {
            e.preventDefault();
            buttons[next]?.focus();
          }
        }}
      >
        {NAV_GROUPS.map((group, groupIdx) => (
          <div
            key={group.heading}
            className={`gb-nav-group ${groupIdx > 0 ? 'has-divider' : ''}`}
            role="group"
            aria-label={group.heading}
            data-nav-group={group.heading.toLowerCase()}
          >
            {!collapsed && (
              <div className="gb-nav-group-header" aria-hidden="true">
                {group.heading}
              </div>
            )}
            <div className="gb-nav-group-items">
              {group.items.map(({ id, label, Icon }) => {
                const button = (
                  <button
                    type="button"
                    data-destination={id}
                    className="gb-nav-item"
                    aria-label={label}
                    aria-current={active === id ? 'page' : undefined}
                    onClick={() => onNavigate(id)}
                  >
                    <Icon size={18} aria-hidden="true" />
                    {!collapsed && <span>{label}</span>}
                  </button>
                );
                return collapsed ? (
                  <Tooltip key={id} text={label}>
                    {button}
                  </Tooltip>
                ) : (
                  <span key={id}>{button}</span>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="gb-sidebar-bottom">
        {collapsed ? (
          <span aria-label="Local workspace">G</span>
        ) : (
          <>
            <strong>Private · Local-first</strong>
            <span>Your files stay on this computer.</span>
          </>
        )}
      </div>
    </aside>
  );
}
