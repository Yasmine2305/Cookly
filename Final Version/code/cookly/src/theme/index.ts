// Cookly design tokens — same palette and type as the Objective 3 prototype.
export type Palette = {
  bg: string; card: string; ink: string; ink2: string; line: string; sand: string;
  saffron: string; saffronD: string; saffL: string; harissa: string; harissaL: string;
  olive: string; oliveL: string; sky: string; skyL: string; gold: string;
  night: string; night2: string; onNight: string; shadow: string; scrim: string;
};

export const light: Palette = {
  bg: '#FFF7EC', card: '#FFFFFF', ink: '#2A140A', ink2: '#7A5E4A', line: '#EEDFCA', sand: '#F7E9D4',
  saffron: '#EE7A1E', saffronD: '#C25A0A', saffL: '#FDE8D2', harissa: '#D63A1F', harissaL: '#FBE0D9',
  olive: '#5C8A2E', oliveL: '#E6F0D8', sky: '#2E6BB3', skyL: '#DEE9F7', gold: '#F2B32A',
  night: '#24120A', night2: '#3A2216', onNight: '#FFEEDB', shadow: '#5A2D0A', scrim: 'rgba(36,18,10,0.45)',
};

export const dark: Palette = {
  ...light,
  bg: '#1A0F09', card: '#28180F', ink: '#FBEBD8', ink2: '#C7A88F', line: '#3E2A1E', sand: '#33221A',
  saffL: '#47270F', harissaL: '#4A1D14', oliveL: '#26331A', skyL: '#1B2C44', shadow: '#000000', scrim: 'rgba(0,0,0,0.6)',
};

export const F = {
  display: 'Fraunces_700Bold',
  displayItalic: 'Fraunces_700Bold_Italic',
  displayMedium: 'Fraunces_500Medium',
  displayMediumItalic: 'Fraunces_500Medium_Italic',
  body: 'PlusJakartaSans_500Medium',
  regular: 'PlusJakartaSans_400Regular',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
};

/** Tint used behind dish illustrations ("arch" motif). */
export type ArchTone = 'saff' | 'olive' | 'sky' | 'harissa' | 'sand';
export const archBg = (c: Palette, tone: ArchTone) =>
  ({ saff: c.saffL, olive: c.oliveL, sky: c.skyL, harissa: c.harissaL, sand: c.sand })[tone];

export const shadow = (c: Palette, strong = false) => ({
  shadowColor: c.shadow,
  shadowOpacity: strong ? 0.14 : 0.08,
  shadowRadius: strong ? 18 : 10,
  shadowOffset: { width: 0, height: strong ? 10 : 4 },
  elevation: strong ? 6 : 2,
});
