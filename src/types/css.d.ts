// Lets components set CSS custom properties (style={{ '--i': 3 }}) without casting.
import 'react';

declare module 'react' {
  interface CSSProperties {
    [key: `--${string}`]: string | number | undefined;
  }
}
