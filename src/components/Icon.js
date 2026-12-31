import React from 'react';
import Svg, { Path, Circle, Rect } from 'react-native-svg';

// One small SVG icon set (stroke icons) used across the app, incl. the category icons from the web app.
const P = {
  home: <><Path d="M4 11.5 12 4l8 7.5" /><Path d="M6 10v9a1 1 0 0 0 1 1h3v-5h4v5h3a1 1 0 0 0 1-1v-9" /></>,
  search: <><Circle cx="10.5" cy="10.5" r="6.5" /><Path d="M20 20l-4.5-4.5" /></>,
  bookings: <><Path d="M6 3.5h9l4.5 4.5V20a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1Z" /><Path d="M9 12h6M9 15.5h6" /></>,
  requests: <><Path d="M9 11l2 2 4-4" /><Rect x="3.5" y="4.5" width="17" height="15" rx="2" /></>,
  user: <><Circle cx="12" cy="8.5" r="3.5" /><Path d="M4.5 20c1.4-3.5 4.4-5.5 7.5-5.5s6.1 2 7.5 5.5" /></>,
  chat: <><Path d="M4.5 5.5h15a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H10l-4.5 3.5V16.5h-1a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1Z" /><Path d="M8 10h8M8 13h5" /></>,
  shield: <Path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3Z" />,
  logout: <><Path d="M9 21H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h4" /><Path d="M16 17l5-5-5-5M21 12H9" /></>,
  bell: <><Path d="M6 9a6 6 0 1 1 12 0c0 5 2 6.5 2 6.5H4S6 14 6 9Z" /><Path d="M10 19a2 2 0 0 0 4 0" /></>,
  back: <Path d="M15 5l-7 7 7 7" />,
  next: <Path d="M9 5l7 7-7 7" />,
  close: <Path d="M6 6l12 12M18 6 6 18" />,
  check: <Path d="M5 13l4 4L19 7" />,
  plus: <Path d="M12 5v14M5 12h14" />,
  pin: <><Path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21Z" /><Circle cx="12" cy="9.5" r="2.5" /></>,
  calendar: <><Rect x="3.5" y="5" width="17" height="15" rx="2" /><Path d="M3.5 9.5h17M8 3v3M16 3v3" /></>,
  arrow: <Path d="M5 12h14M13 6l6 6-6 6" />,
  menu: <Path d="M4 7h16M4 12h16M4 17h16" />,
  food: <Path d="M6 3v7a3 3 0 0 0 6 0V3M9 10v11M17 3c-1.7 1-2.5 2.6-2.5 5 0 2.6 1.1 4 2.5 4s2.5-1.4 2.5-4c0-2.4-.8-4-2.5-5Zm0 9v9" />,
  decoration: <Path d="M12 2v4M4.9 6.9l2.8 2.8M2 15h4M18 15h4M16.3 9.7l2.8-2.8M8 15a4 4 0 1 1 8 0c0 2.5-2 4.5-4 7-2-2.5-4-4.5-4-7Z" />,
  band: <><Path d="M9 18V5l11-2v13" /><Circle cx="6" cy="18" r="3" /><Circle cx="17" cy="16" r="3" /></>,
  vehicle: <><Path d="M3 13l1.5-4.5A2 2 0 0 1 6.4 7h11.2a2 2 0 0 1 1.9 1.5L21 13v5a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1v-1H6v1a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-5Z" /><Circle cx="7.5" cy="13.5" r="1" /><Circle cx="16.5" cy="13.5" r="1" /></>,
  bridalRoom: <><Path d="M4 21V9l8-6 8 6v12" /><Path d="M9 21v-6h6v6" /></>,
  photography: <><Path d="M4 8h3l1.5-2h7L17 8h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z" /><Circle cx="12" cy="13.5" r="3.5" /></>,
  makeup: <><Path d="M9 3h6v4a3 3 0 0 1-3 3 3 3 0 0 1-3-3V3Z" /><Path d="M12 10v4M8 21l4-7 4 7" /></>,
  cake: <><Path d="M4 21v-7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v7H4Z" /><Path d="M4 17h16M9 12V8M15 12V8M9 5.5a1.5 1.5 0 1 0 0-3M15 5.5a1.5 1.5 0 1 0 0-3" /></>,
  planning: <><Rect x="3.5" y="4.5" width="17" height="16" rx="2" /><Path d="M8 3v3M16 3v3M3.5 10h17M8 14l2 2 4-4" /></>,
  all: <><Rect x="4" y="4" width="6.5" height="6.5" rx="1.5" /><Rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" /><Rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" /><Rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" /></>,
};

export default function Icon({ name, size = 22, color = '#0A0A0A', stroke = 2 }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round">
      {P[name] || P.all}
    </Svg>
  );
}

export function Star({ size = 16, filled = true, color = '#0A0A0A' }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} stroke={color} strokeWidth={1.8}>
      <Path d="M12 2.5l2.9 6.1 6.6.7-4.9 4.5 1.3 6.6L12 17l-5.9 3.4 1.3-6.6-4.9-4.5 6.6-.7L12 2.5Z" strokeLinejoin="round" />
    </Svg>
  );
}
