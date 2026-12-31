// Design tokens - clean, professional monochrome UI: white surfaces, hairline borders, soft shadows.
export const colors = {
  ink: '#111113',
  paper: '#F7F7F8',   // app background
  white: '#FFFFFF',
  line: '#E4E4E9',    // hairline borders
  yellow: '#F1F1F4',  // neutral tints (kept under the old names so every screen follows the theme)
  pink: '#EBEBF0',
  blue: '#18181B',    // dark surface - always paired with white text
  green: '#F4F4F6',
  orange: '#EDEDF1',
  purple: '#E3E3E9',
  red: '#B42318',     // error - always paired with white text
  grey: '#EEEEF2',
  muted: '#6B6B76',
};

export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semi: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
};

export const border = 1;       // card/button border thickness
export const thin = 1;         // inner dividers / small chips
export const radius = 12;      // rounded corners
export const shadowOffset = 0;

export const shadows = {
  none: 'none',
  sm: '0 1px 2px rgba(16,24,40,0.06)',
  md: '0 1px 3px rgba(16,24,40,0.06), 0 6px 16px rgba(16,24,40,0.06)',
  lg: '0 2px 6px rgba(16,24,40,0.08), 0 16px 36px rgba(16,24,40,0.12)',
};

// Status -> soft tint + text colour for badges.
export const statusStyle = {
  pending: { bg: '#FFF4D6', fg: '#8A5A00' },
  accepted: { bg: '#DCF5E4', fg: '#11693A' },
  approved: { bg: '#DCF5E4', fg: '#11693A' },
  confirmed: { bg: '#DCF5E4', fg: '#11693A' },
  completed: { bg: '#E3ECFF', fg: '#1D4BAF' },
  rejected: { bg: '#FDE4E2', fg: '#A3261B' },
  cancelled: { bg: '#EEEEF2', fg: '#55555F' },
  new: { bg: '#FFF4D6', fg: '#8A5A00' },
  read: { bg: '#EEEEF2', fg: '#55555F' },
  replied: { bg: '#DCF5E4', fg: '#11693A' },
};
export const statusColor = Object.fromEntries(Object.entries(statusStyle).map(([k, v]) => [k, v.bg]));

// Colour used per service category (icon tiles)
export const categoryColor = {
  food: colors.yellow, decoration: colors.yellow, band: colors.yellow, vehicle: colors.yellow, bridalRoom: colors.yellow,
  photography: colors.yellow, makeup: colors.yellow, cake: colors.yellow, planning: colors.yellow, all: colors.yellow,
};
