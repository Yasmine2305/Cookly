// Original dish illustrations (ported from the prototype's dishSVG) + the arch / zellige motif.
import { useId, useMemo, type ReactNode } from 'react';
import { Image, StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, Path, Pattern, Rect } from 'react-native-svg';
import { useApp } from '@/lib/app';
import { archBg, type ArchTone } from '@/theme';
import { imageSource } from '@/lib/images';

type Item = [color: string, size: number, count: number, shape: string];
const DISHES: Record<string, { base: string; swirl: string; bowl: string; items: Item[] }> = {
  lablabi: { base: '#E9A23B', swirl: '#C9471E', bowl: '#2E6BB3', items: [['#F3DDA9', 7, 22, 'c'], ['#F7F0DC', 13, 1, 'egg'], ['#C08A4A', 9, 7, 'sq'], ['#5C8A2E', 5, 8, 'leaf']] },
  ojja: { base: '#D8432A', swirl: '#B32A17', bowl: '#2A140A', items: [['#FFF6E6', 16, 3, 'egg'], ['#7A2A18', 6, 8, 'e'], ['#4E9A3B', 6, 6, 'leaf'], ['#F2B32A', 5, 5, 'c']] },
  lentil: { base: '#C9662B', swirl: '#E58A3C', bowl: '#5C8A2E', items: [['#E9A23B', 4, 30, 'c'], ['#F08A24', 7, 6, 'sq'], ['#5C8A2E', 6, 7, 'leaf']] },
  brik: { base: '#F4E7CF', swirl: '#E2C48D', bowl: '#C25A0A', items: [['#E6A846', 46, 1, 'tri'], ['#5C8A2E', 4, 6, 'leaf'], ['#F2D33A', 8, 2, 'lemon']] },
  mechouia: { base: '#B8432A', swirl: '#7D8F2E', bowl: '#2E6BB3', items: [['#F6EEDB', 8, 4, 'egg2'], ['#3E5D2A', 5, 8, 'c'], ['#E9C46A', 6, 5, 'e'], ['#7A9A3C', 5, 7, 'leaf']] },
  pasta: { base: '#F2C46B', swirl: '#D6402A', bowl: '#2A140A', items: [['#E8B24F', 30, 9, 'noodle'], ['#D6402A', 6, 6, 'c'], ['#5C8A2E', 5, 6, 'leaf']] },
  couscous: { base: '#EDC66B', swirl: '#E19A3A', bowl: '#C25A0A', items: [['#F7DC92', 2.5, 90, 'c'], ['#E1752A', 8, 6, 'sq'], ['#F3DDA9', 6, 8, 'c'], ['#5C8A2E', 5, 5, 'leaf'], ['#C9C3B3', 16, 1, 'fish']] },
  makroudh: { base: '#F7E6C6', swirl: '#E9C78E', bowl: '#2E6BB3', items: [['#C98A2E', 14, 7, 'diamond'], ['#7A3A14', 3, 10, 'c']] },
};

function rng(seed: number) {
  let s = seed;
  return () => ((s = (Math.imul(s ^ (s >>> 15), 1 | s) + 0x6d2b79f5) | 0), ((s ^ (s >>> 7)) >>> 0) % 10000 / 10000);
}

export function Dish({ dish, seed = 7, size }: { dish: string; seed?: number; size: number | string }) {
  const shapes = useMemo(() => {
    const d = DISHES[dish] ?? DISHES.lentil;
    const r = rng(seed * 97 + dish.length * 13);
    const out: ReactNode[] = [];
    const pos = (m = 58) => { const a = r() * Math.PI * 2, rad = Math.sqrt(r()) * m; return [100 + Math.cos(a) * rad, 100 + Math.sin(a) * rad]; };
    let k = 0;
    for (const [c, sz, n, t] of d.items) {
      for (let i = 0; i < n; i++) {
        const [x, y] = pos(t === 'egg' || t === 'tri' || t === 'fish' ? 30 : 58);
        const rot = r() * 360;
        const tr = `rotate(${rot} ${x} ${y})`;
        const key = k++;
        if (t === 'c') out.push(<Circle key={key} cx={x} cy={y} r={sz * (0.8 + r() * 0.4)} fill={c} />);
        else if (t === 'e') out.push(<Ellipse key={key} cx={x} cy={y} rx={sz} ry={sz * 0.6} fill={c} transform={tr} />);
        else if (t === 'sq') out.push(<Rect key={key} x={x - sz / 2} y={y - sz / 2} width={sz} height={sz} rx={2} fill={c} transform={tr} />);
        else if (t === 'leaf') out.push(<Path key={key} d={`M${x} ${y}q${sz} -${sz} ${sz * 2} 0q-${sz} ${sz} -${sz * 2} 0z`} fill={c} transform={tr} />);
        else if (t === 'egg') out.push(<G key={key}><Ellipse cx={x} cy={y} rx={sz * 1.3} ry={sz * 1.1} fill={c} /><Circle cx={x + 2} cy={y - 1} r={sz * 0.55} fill="#F2A21E" /></G>);
        else if (t === 'egg2') out.push(<G key={key}><Circle cx={x} cy={y} r={sz} fill={c} /><Circle cx={x} cy={y} r={sz * 0.5} fill="#F2B32A" /></G>);
        else if (t === 'tri') out.push(<G key={key}><Path d="M60 128 Q100 40 140 128 Z" fill={c} /><Path d="M70 122 Q100 60 130 122" stroke="#C98A2E" strokeWidth={3} fill="none" opacity={0.6} /></G>);
        else if (t === 'lemon') out.push(<Path key={key} d={`M${x} ${y}a${sz} ${sz} 0 0 1 ${sz * 2} 0z`} fill={c} transform={tr} />);
        else if (t === 'noodle') out.push(<Path key={key} d={`M${x - 20} ${y}q10 -14 20 0t20 0`} stroke={c} strokeWidth={5} fill="none" strokeLinecap="round" transform={tr} />);
        else if (t === 'fish') out.push(<G key={key}><Path d="M70 100q30 -24 56 0q-26 24 -56 0zM126 100l14 -10v20z" fill={c} /><Circle cx={82} cy={97} r={3} fill="#2A140A" /></G>);
        else if (t === 'diamond') out.push(<Path key={key} d={`M${x} ${y - sz}l${sz * 0.8} ${sz}l-${sz * 0.8} ${sz}l-${sz * 0.8} -${sz}z`} fill={c} stroke="#A86A1E" strokeWidth={1.5} />);
      }
    }
    return { d, out };
  }, [dish, seed]);
  const { d, out } = shapes;
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      <Circle cx={100} cy={100} r={97} fill={d.bowl} />
      <Circle cx={100} cy={100} r={90} fill="#FFF9EE" />
      <Circle cx={100} cy={100} r={90} fill="none" stroke={d.bowl} strokeWidth={2} strokeDasharray="2 6" opacity={0.5} />
      <Circle cx={100} cy={100} r={74} fill={d.base} />
      <Path d="M60 92c14-22 54-26 76-4c10 10 2 26-14 22c-14-4-12-18-30-14c-14 3-14 18-26 14c-10-3-10-10-6-18z" fill={d.swirl} opacity={0.55} />
      {out}
      <Ellipse cx={78} cy={64} rx={26} ry={10} fill="#fff" opacity={0.18} transform="rotate(-30 78 64)" />
    </Svg>
  );
}

/** Zellige star pattern used behind dishes and on dark screens. */
export function Zellige({ color, opacity = 0.07 }: { color: string; opacity?: number }) {
  const id = 'z' + useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" pointerEvents="none">
      <Defs>
        <Pattern id={id} width={44} height={44} patternUnits="userSpaceOnUse">
          <Path d="M22 5l5 12 12 5-12 5-5 12-5-12-12-5 12-5z" fill="none" stroke={color} strokeOpacity={opacity} strokeWidth={1.2} />
          <Circle cx={22} cy={22} r={2.2} fill={color} fillOpacity={opacity * 0.85} />
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

/** Arch-shaped frame (rounded top) with a tinted zellige background and the dish or the cover photo. */
export function Arch({ dish, tone, coverUri, seed, style, dishScale = 0.92, children, radiusBottom = 24 }: {
  dish: string; tone: ArchTone; coverUri?: string; seed?: number; style?: ViewStyle; dishScale?: number; children?: ReactNode; radiusBottom?: number;
}) {
  const { c } = useApp();
  const w = (style?.width as number) ?? 0;
  return (
    <View
      style={[{ backgroundColor: archBg(c, tone), borderTopLeftRadius: 999, borderTopRightRadius: 999, borderBottomLeftRadius: radiusBottom, borderBottomRightRadius: radiusBottom, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }, style]}
    >
      {coverUri ? (
        <Image source={imageSource(coverUri)} style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]} resizeMode="cover" />
      ) : (
        <>
          <Zellige color={c.ink} />
          <ArchDish dish={dish} seed={seed} scale={dishScale} fixedWidth={w} />
        </>
      )}
      {children}
    </View>
  );
}

function ArchDish({ dish, seed, scale, fixedWidth }: { dish: string; seed?: number; scale: number; fixedWidth: number }) {
  if (fixedWidth) return <View style={{ marginTop: fixedWidth * 0.1 }}><Dish dish={dish} seed={seed} size={fixedWidth * scale} /></View>;
  // no fixed width: a square box at `scale` of the frame width, the plate fills it
  return (
    <View style={{ width: `${scale * 100}%`, aspectRatio: 1, marginTop: '10%' }}>
      <Dish dish={dish} seed={seed} size="100%" />
    </View>
  );
}
