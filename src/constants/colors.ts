export const MemoriaColors = {
  forest: '#244B3A',
  forestDark: '#1A382B',
  forestLight: '#33644E',
  forestSoft: '#E6EFEA',
  cream: '#F7F4EA',
  creamDark: '#ECE6D6',
  gold: '#B89552',
  goldDark: '#9A793B',
  goldSoft: '#F3EBD8',
  white: '#FFFFFF',
  muted: '#77705F',
  text: '#1F2421',
  textSecondary: '#5B564A',
  border: '#E1DAC8',
  danger: '#A63A3A',
  dangerSoft: '#F8E7E7',
  success: '#2E6B4E',
  successSoft: '#E4F1EA',
  warning: '#9A6F21',
  warningSoft: '#F7EFE0',
  overlay: 'rgba(20, 32, 26, 0.55)',
} as const;

export const MemoriaSpacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const MemoriaRadius = {
  sm: 8,
  md: 14,
  lg: 20,
  pill: 999,
} as const;

export const MemoriaShadow = {
  card: {
    shadowColor: '#1A2B22',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  subtle: {
    shadowColor: '#1A2B22',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
} as const;

export const MEMORIA_TAGLINE = 'Scan the code. Keep the memories alive.';
export const MEMORIA_APP_NAME = 'MemoriaQR';
