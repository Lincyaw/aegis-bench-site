import { Icon } from '../../ui/icons';

/** The console sidebar's icons, drawn to the site's icon set. */
export type NavIcon = 'overview' | 'tasks' | 'runs' | 'models' | 'analysis' | 'collections' | 'releases' | 'workbench' | 'changelog' | 'members' | 'settings' | 'reports' | 'construction';

export function NavIconOf({ icon }: { icon: NavIcon }) {
  switch (icon) {
    case 'overview':
      return <Icon><rect x="2" y="2" width="5" height="5" rx="1" /><rect x="9" y="2" width="5" height="5" rx="1" /><rect x="2" y="9" width="5" height="5" rx="1" /><rect x="9" y="9" width="5" height="5" rx="1" /></Icon>;
    case 'tasks':
      return <Icon><path d="M6 4h8M6 8h8M6 12h8" /><circle cx="2.75" cy="4" r=".75" fill="currentColor" /><circle cx="2.75" cy="8" r=".75" fill="currentColor" /><circle cx="2.75" cy="12" r=".75" fill="currentColor" /></Icon>;
    case 'construction':
      return <Icon><circle cx="4" cy="3.75" r="1.75" /><circle cx="4" cy="12.25" r="1.75" /><circle cx="12" cy="6.5" r="1.75" /><path d="M4 5.5v5M10.25 6.5H7.5A3.5 3.5 0 0 0 4 10" /></Icon>;
    case 'runs':
      return <Icon><path d="M4.5 2.75v10.5L13 8z" /></Icon>;
    case 'models':
      return <Icon><rect x="4" y="4" width="8" height="8" rx="1.5" /><path d="M6.5 1.75V4M9.5 1.75V4M6.5 12v2.25M9.5 12v2.25M1.75 6.5H4M1.75 9.5H4M12 6.5h2.25M12 9.5h2.25" /></Icon>;
    case 'analysis':
      return <Icon><path d="M1.75 8h2.5l2-4.5 3.5 9 2-4.5h2.5" /></Icon>;
    case 'collections':
      return <Icon><path d="M8 2 14 5 8 8 2 5z" /><path d="m2 8 6 3 6-3M2 11l6 3 6-3" /></Icon>;
    case 'releases':
      return <Icon><path d="M8 10.5V2.5M4.75 5.75 8 2.5l3.25 3.25M2.5 10.5v2a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-2" /></Icon>;
    case 'workbench':
      return <Icon><path d="M2.5 7 8 2.5 13.5 7v6a.5.5 0 0 1-.5.5H3a.5.5 0 0 1-.5-.5z" /><path d="M6.5 13.5V9.5h3v4" /></Icon>;
    case 'changelog':
      return <Icon><circle cx="8" cy="8" r="5.75" /><path d="M8 4.75V8l2.25 1.5" /></Icon>;
    case 'reports':
      return <Icon><path d="M4 1.75h5.5L12.5 4.75v9a.5.5 0 0 1-.5.5H4a.5.5 0 0 1-.5-.5V2.25a.5.5 0 0 1 .5-.5z" /><path d="M9.25 1.75v3.25h3.25M5.75 8h4.5M5.75 10.75h4.5" /></Icon>;
    case 'members':
      return <Icon><circle cx="6" cy="5.5" r="2.5" /><path d="M1.75 13.5c.5-2.4 2.2-3.75 4.25-3.75s3.75 1.35 4.25 3.75" /><path d="M10.5 3.25a2.25 2.25 0 0 1 0 4.5M12 9.9c1.2.5 2 1.7 2.25 3.6" /></Icon>;
    case 'settings':
      return <Icon><path d="M2.5 4.5h6M11.5 4.5h2M2.5 11.5h2M7.5 11.5h6" /><circle cx="10" cy="4.5" r="1.5" /><circle cx="6" cy="11.5" r="1.5" /></Icon>;
  }
}
