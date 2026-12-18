import { iconPaths } from '../lib/icons';

export default function Icon({ name, solid = false }: { name: keyof typeof iconPaths; solid?: boolean }) {
  return <svg className="ui-icon" width="1em" height="1em" viewBox="0 0 24 24"
    fill={solid ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d={iconPaths[name]}/>
  </svg>;
}
