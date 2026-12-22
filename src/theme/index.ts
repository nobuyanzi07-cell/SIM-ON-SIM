import { StyleSheet } from 'react-native';

export const color = {
  page: '#E9EEF5',
  card: '#FFFFFF',
  sunk: '#F1F4F9',
  line: '#D9E0EB',
  ink: '#171D3A',
  inkSoft: '#56607F',
  sun: '#FFB531',
  action: '#D9481C',
  actionSoft: '#FDE9E1',
  good: '#177A56',
  bad: '#B3263A',
  white: '#FFFFFF',
} as const;

export const statColor = { health: '#D8415B', happiness: '#E08A00', smarts: '#2F63D9', looks: '#8A4BC9' } as const;

export const font = {
  display: 'Sora_700Bold',
  displaySemi: 'Sora_600SemiBold',
  body: 'Manrope_500Medium',
  bodyBold: 'Manrope_700Bold',
} as const;

export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24 } as const;
export const radius = { s: 10, m: 16, l: 24 } as const;

export const type = StyleSheet.create({
  title: { fontFamily: font.display, fontSize: 28, lineHeight: 34, color: color.ink },
  heading: { fontFamily: font.displaySemi, fontSize: 18, lineHeight: 24, color: color.ink },
  item: { fontFamily: font.bodyBold, fontSize: 16, lineHeight: 22, color: color.ink },
  body: { fontFamily: font.body, fontSize: 15, lineHeight: 22, color: color.ink },
  small: { fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.inkSoft },
  figure: { fontFamily: font.displaySemi, fontSize: 22, lineHeight: 28, color: color.ink, fontVariant: ['tabular-nums'] },
});
