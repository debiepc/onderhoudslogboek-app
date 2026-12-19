import { TextStyle } from 'react-native';

export const theme = {
  colors: {
    // Merkkleuren (afgeleid van DEBIEPC / Maintainly)
    primary: '#0B5D1E',
    primaryLight: '#15803D',
    primarySoft: '#E8F5E9',

    // Neutrale tinten
    background: '#F6F8F6',
    surface: '#FFFFFF',
    surfaceMuted: '#EEF2EE',
    border: '#DCE3DD',
    text: '#121714',
    textMuted: '#5B665F',
    textInverse: '#FFFFFF',

    // Semantische statuskleuren
    statusOk: '#15803D',
    statusOkBg: '#DCFCE7',
    statusWarning: '#B45309',
    statusWarningBg: '#FEF3C7',
    statusDanger: '#B91C1C',
    statusDangerBg: '#FEE2E2',
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    xxl: 32,
  },
  radius: {
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    pill: 999,
  },
  typography: {
    title: {
      fontSize: 22,
      fontWeight: '700',
      letterSpacing: -0.3,
    } satisfies TextStyle,
    subtitle: {
      fontSize: 17,
      fontWeight: '600',
    } satisfies TextStyle,
    body: {
      fontSize: 15,
      fontWeight: '400',
      lineHeight: 21,
    } satisfies TextStyle,
    bodyBold: {
      fontSize: 15,
      fontWeight: '600',
    } satisfies TextStyle,
    caption: {
      fontSize: 13,
      fontWeight: '400',
    } satisfies TextStyle,
    badge: {
      fontSize: 12,
      fontWeight: '700',
      letterSpacing: 0.2,
    } satisfies TextStyle,
  },
} as const;

export type Theme = typeof theme;