import { ICON_PATHS, type IconName } from './icon-paths';

interface IconProps {
  name: IconName;
  /** Give a label only when the icon carries meaning on its own. */
  label?: string;
  size?: number;
}

export function Icon({ name, label, size = 20 }: IconProps) {
  return (
    <svg
      width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}
      strokeLinecap="round" strokeLinejoin="round"
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
      // Static path markup from icon-paths.ts, never user data.
      dangerouslySetInnerHTML={{ __html: ICON_PATHS[name] }}
    />
  );
}
