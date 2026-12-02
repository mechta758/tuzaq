// Граф связей: узлы — дела и реквизиты (маски), рёбра — «реквизит встречается в деле».
// Общий реквизит у нескольких дел — признак одной группы. Анимированная силовая раскладка.
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Rect, Text as SvgText, TSpan } from 'react-native-svg';
import { ReqChip } from '@/components/common';
import { Appear } from '@/components/motion';
import { Page } from '@/components/Shell';
import { Button, Card, Empty, IconButton, SectionTitle, SkeletonCard, Txt, type IconName } from '@/components/ui';
import { api } from '@/lib/api';
import { useLabels } from '@/lib/hooks';
import { font, type NodeShape, radius, REQ_ICON, REQ_SHAPE, reqColor, useBreakpoint, useMotion, useTheme } from '@/lib/theme';
import { type GraphData, type GraphNode, REQ_KEYS, type ReqKey } from '@/lib/types';

interface P { x: number; y: number; vx: number; vy: number }

/** Геометрия узла на экране: радиус значка и прямоугольник подписи под ним (для столкновений). */
interface Geo { r: number; lines: string[]; lw: number; lh: number }
const CASE_R = 22;
const REQ_R = 14;
const LINE_H = 14;
const CHAR_W = 6.6; // средняя ширина символа Inter 11 px (с запасом)

/** Подпись дела — название схемы в 1–2 строки по словам, без обрезки «…». */
function wrapLabel(text: string, max = 22): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if (cur && (cur + ' ' + w).length > max && lines.length < 1) {
      lines.push(cur);
      cur = w;
    } else cur = cur ? cur + ' ' + w : w;
  }
  if (cur) lines.push(cur);
  return lines;
}

function geoOf(n: GraphNode, schemeLabel: string): Geo {
  const isCase = n.kind === 'case';
  const lines = isCase ? wrapLabel(schemeLabel) : [n.label ?? ''];
  const lw = Math.max(...lines.map((l) => l.length)) * CHAR_W + 10;
  return { r: isCase ? CASE_R : REQ_R, lines, lw, lh: lines.length * LINE_H + 4 };
}

/** Прямоугольник «значок + подпись» вокруг узла. */
function box(p: P, g: Geo) {
  const w = Math.max(g.r * 2, g.lw);
  return { l: p.x - w / 2, r: p.x + w / 2, t: p.y - g.r, b: p.y + g.r + 4 + g.lh };
}

function seedPos(id: string, i: number, n: number, rad: number): P {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const a = (i / Math.max(1, n)) * Math.PI * 2 + (h % 100) / 100;
  const r = rad * (0.55 + (h % 40) / 100);
  return { x: Math.cos(a) * r, y: Math.sin(a) * r, vx: 0, vy: 0 };
}

/** Шаг силовой раскладки в экранных координатах (центр области = 0,0): отталкивание, пружины рёбер,
 *  притяжение к центру, затем разведение пересекающихся прямоугольников «узел + подпись» и стенки области. */
function step(nodes: GraphNode[], edges: GraphData['edges'], pos: Map<string, P>, geo: Map<string, Geo>, alpha: number, W: number, H: number) {
  const list = nodes.map((n) => pos.get(n.id) as P);
  const gl = nodes.map((n) => geo.get(n.id) as Geo);
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i];
      const b = list[j];
      let dx = a.x - b.x;
      let dy = a.y - b.y;
      let d2 = dx * dx + dy * dy;
      if (d2 < 1) { dx = Math.random() - 0.5; dy = Math.random() - 0.5; d2 = 1; }
      const f = Math.min(40, (26000 / d2) * alpha);
      const d = Math.sqrt(d2);
      a.vx += (dx / d) * f; a.vy += (dy / d) * f;
      b.vx -= (dx / d) * f; b.vy -= (dy / d) * f;
    }
  }
  for (const e of edges) {
    const a = pos.get(e.source);
    const b = pos.get(e.target);
    if (!a || !b) continue;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.max(1, Math.sqrt(dx * dx + dy * dy));
    const f = (d - 140) * 0.05 * alpha;
    a.vx += (dx / d) * f; a.vy += (dy / d) * f;
    b.vx -= (dx / d) * f; b.vy -= (dy / d) * f;
  }
  for (const p of list) {
    p.vx -= p.x * 0.01 * alpha;
    p.vy -= p.y * 0.01 * alpha;
    p.vx *= 0.6; p.vy *= 0.6;
    p.x += p.vx; p.y += p.vy;
  }
  // столкновения с учётом подписи: раздвигаем по оси с меньшим перекрытием
  const PAD = 10;
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const A = box(list[i], gl[i]);
        const B = box(list[j], gl[j]);
        const ox = Math.min(A.r, B.r) - Math.max(A.l, B.l) + PAD;
        const oy = Math.min(A.b, B.b) - Math.max(A.t, B.t) + PAD;
        if (ox <= 0 || oy <= 0) continue;
        if (ox < oy) {
          const s = list[i].x < list[j].x ? -1 : 1;
          list[i].x += (s * ox) / 2; list[j].x -= (s * ox) / 2;
        } else {
          const s = list[i].y < list[j].y ? -1 : 1;
          list[i].y += (s * oy) / 2; list[j].y -= (s * oy) / 2;
        }
      }
    }
  }
  // стенки: узел и подпись целиком внутри области
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    const g = gl[i];
    const half = Math.max(g.r * 2, g.lw) / 2;
    p.x = Math.max(-W / 2 + half + 8, Math.min(W / 2 - half - 8, p.x));
    p.y = Math.max(-H / 2 + g.r + 8, Math.min(H / 2 - g.r - 8 - g.lh, p.y));
  }
}

/** Цвет иконки на заливке узла: белый или тёмный — что контрастнее. */
function inkOn(hex: string): string {
  const c = hex.replace('#', '');
  const ch = [0, 2, 4]
    .map((i) => parseInt(c.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  const L = 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
  return 1.05 / (L + 0.05) >= (L + 0.05) / 0.05 ? '#FFFFFF' : '#0B1220';
}

/** Значок узла нужной формы: круг, квадрат или ромб. */
function Shape({ shape, x, y, r, fill, stroke, strokeWidth = 2, dash }: { shape: NodeShape; x: number; y: number; r: number; fill: string; stroke: string; strokeWidth?: number; dash?: string }) {
  if (shape === 'square') {
    const s = r * 1.7;
    return <Rect x={x - s / 2} y={y - s / 2} width={s} height={s} rx={3} fill={fill} stroke={stroke} strokeWidth={strokeWidth} strokeDasharray={dash} />;
  }
  if (shape === 'diamond') {
    const d = r * 1.3;
    return <Polygon points={`${x},${y - d} ${x + d},${y} ${x},${y + d} ${x - d},${y}`} fill={fill} stroke={stroke} strokeWidth={strokeWidth} strokeDasharray={dash} strokeLinejoin="round" />;
  }
  return <Circle cx={x} cy={y} r={r} fill={fill} stroke={stroke} strokeWidth={strokeWidth} strokeDasharray={dash} />;
}

export default function GraphScreen() {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const bp = useBreakpoint();
  const { height: winH } = useWindowDimensions();
  const motion = useMotion();
  const { scheme } = useLabels();
  const { data, isLoading } = useQuery({ queryKey: ['graph'], queryFn: api.graph, refetchInterval: 15000 });
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [zoom, setZoom] = useState(1);
  const [hover, setHover] = useState<string | null>(null);
  const [, force] = useState(0);
  const pos = useRef(new Map<string, P>());
  const sig = data ? data.nodes.map((n) => n.id).join(',') + '|' + data.edges.length : '';
  const [run, setRun] = useState(0);

  // геометрия узлов (подписи на текущем языке)
  const geo = useMemo(() => {
    const m = new Map<string, Geo>();
    for (const n of data?.nodes ?? []) m.set(n.id, geoOf(n, scheme(n.scheme ?? '')));
    return m;
  }, [data, scheme]);
  const W = Math.round(size.w);
  const H = Math.round(size.h);

  // раскладка: при новых данных, смене размера/языка и по кнопке «Перестроить»
  useEffect(() => {
    if (!data || W < 50 || H < 50) return;
    const m = pos.current;
    if (run > 0) m.clear();
    const rad = Math.min(W, H) * 0.38;
    data.nodes.forEach((n, i) => { if (!m.has(n.id)) m.set(n.id, seedPos(n.id, i, data.nodes.length, rad)); });
    for (const k of [...m.keys()]) if (!data.nodes.some((n) => n.id === k)) m.delete(k);
    if (!motion) {
      for (let i = 0; i < 300; i++) step(data.nodes, data.edges, m, geo, Math.max(0.05, 1 - i / 280), W, H);
      force((x) => x + 1);
      return;
    }
    let frame = 0;
    let raf = 0;
    const tick = () => {
      for (let k = 0; k < 2; k++) step(data.nodes, data.edges, m, geo, Math.max(0.05, 1 - frame / 140), W, H);
      force((x) => x + 1);
      if (++frame < 160) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [sig, run, motion, W, H, geo]); // eslint-disable-line react-hooks/exhaustive-deps

  const degree = useMemo(() => {
    const d = new Map<string, Set<string>>();
    for (const e of data?.edges ?? []) d.set(e.target, new Set([...(d.get(e.target) ?? []), e.source]));
    return d;
  }, [data]);

  const neighbors = useCallback(
    (id: string) => {
      const s = new Set<string>([id]);
      for (const e of data?.edges ?? []) {
        if (e.source === id) s.add(e.target);
        if (e.target === id) s.add(e.source);
      }
      return s;
    },
    [data],
  );

  const onLayout = (e: LayoutChangeEvent) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });
  const shared = useMemo(
    () => (data?.nodes ?? []).filter((n) => n.kind !== 'case' && (degree.get(n.id)?.size ?? 0) > 1),
    [data, degree],
  );

  if (isLoading || !data) return <Page><SkeletonCard lines={10} /></Page>;

  // раскладка уже в экранных координатах; кнопки +/− раздвигают или сближают узлы от центра
  const P = (id: string) => {
    const p = pos.current.get(id) ?? { x: 0, y: 0 };
    return { x: size.w / 2 + p.x * zoom, y: size.h / 2 + p.y * zoom };
  };
  const hi = hover ? neighbors(hover) : null;
  const legend: { key: ReqKey | 'case'; label: string; icon: IconName }[] = [
    { key: 'case', label: tr('graph.case'), icon: 'document-text-outline' },
    ...REQ_KEYS.map((k) => ({ key: k, label: tr(`reqOne.${k}`), icon: REQ_ICON[k] as IconName })),
  ];

  return (
    <Page max={1400}>
      <Appear>
        <Txt v="h1" accessibilityRole="header">{tr('graph.title')}</Txt>
        <Txt muted>{tr('graph.subtitle')}</Txt>
      </Appear>
      <Card pad={0} style={{ overflow: 'hidden' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderBottomWidth: 1, borderBottomColor: t.border, flexWrap: 'wrap' }}>
          <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap', flex: 1 }}>
            {legend.map((l) => {
              const c = reqColor(t, l.key);
              return (
                <View key={l.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <Svg width={18} height={18}>
                    <Shape shape={REQ_SHAPE[l.key]} x={9} y={9} r={l.key === 'case' ? 8 : 6} fill={c} stroke={c} strokeWidth={0} />
                  </Svg>
                  <Ionicons name={l.icon} size={13} color={t.textMuted} />
                  <Txt v="tiny" muted>{l.label}</Txt>
                </View>
              );
            })}
          </View>
          <IconButton icon="remove" label={tr('graph.zoomOut')} onPress={() => setZoom((z) => Math.max(0.5, z - 0.15))} />
          <IconButton icon="add" label={tr('graph.zoomIn')} onPress={() => setZoom((z) => Math.min(2.2, z + 0.15))} />
          <Button size="sm" icon="refresh" label={tr('graph.relayout')} onPress={() => setRun((r) => r + 1)} />
        </View>
        {data.nodes.length === 0 ? (
          <Empty icon="git-network-outline" title={tr('graph.empty')} />
        ) : (
          <View onLayout={onLayout} style={{ height: bp === 'phone' ? 420 : Math.max(380, Math.min(620, winH - 330)), backgroundColor: t.surfaceAlt }}>
            {size.w > 0 && (
              <Svg width={size.w} height={size.h}>
                {data.edges.map((e, i) => {
                  const a = P(e.source);
                  const b = P(e.target);
                  const on = hi ? hi.has(e.source) && hi.has(e.target) : false;
                  return <Line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={on ? t.accent : t.borderStrong} strokeWidth={on ? 2.5 : 1.5} opacity={hi && !on ? 0.25 : 1} />;
                })}
                {data.nodes.map((n) => {
                  const p = P(n.id);
                  const g = geo.get(n.id);
                  if (!g) return null;
                  const dim = hi && !hi.has(n.id);
                  const isCase = n.kind === 'case';
                  const multi = !isCase && (degree.get(n.id)?.size ?? 0) > 1;
                  const shape = REQ_SHAPE[n.kind];
                  const c = reqColor(t, n.kind);
                  const ly = p.y + g.r + 4; // верх подписи — под узлом
                  return (
                    <G key={n.id} opacity={dim ? 0.3 : 1}>
                      {multi && <Shape shape={shape} x={p.x} y={p.y} r={g.r + 6} fill="none" stroke={c} dash="3 3" />}
                      <Shape shape={shape} x={p.x} y={p.y} r={g.r} fill={c} stroke={t.surface} />
                      {isCase ? (
                        <SvgText x={p.x} y={p.y + 4} fontSize={12} fontFamily={font.bold} fill={inkOn(c)} textAnchor="middle">{`№${n.ticket_id}`}</SvgText>
                      ) : null}
                      {/* подложка цвета фона, чтобы подпись не сливалась с рёбрами и соседями */}
                      <Rect x={p.x - g.lw / 2} y={ly} width={g.lw} height={g.lh} rx={4} fill={t.surfaceAlt} opacity={0.92} />
                      <SvgText x={p.x} y={ly + 12} fontSize={11} fontFamily={isCase ? font.semibold : font.medium} fill={isCase ? t.text : t.textMuted} textAnchor="middle">
                        {g.lines.map((l, i) => (
                          <TSpan key={i} x={p.x} dy={i === 0 ? 0 : LINE_H}>{l}</TSpan>
                        ))}
                      </SvgText>
                    </G>
                  );
                })}
              </Svg>
            )}
            {/* кликабельные зоны поверх узлов (открыть дело, подсветить связи) + иконка типа реквизита */}
            {size.w > 0 &&
              data.nodes.map((n) => {
                const p = P(n.id);
                const g = geo.get(n.id);
                const r = (g?.r ?? REQ_R) + 6;
                const isCase = n.kind === 'case';
                const dim = hi && !hi.has(n.id);
                return (
                  <Pressable
                    key={n.id}
                    accessibilityRole={isCase ? 'link' : 'button'}
                    accessibilityLabel={isCase ? `${tr('caseN', { id: n.ticket_id })} · ${scheme(n.scheme ?? '')}` : `${tr(`reqOne.${n.kind}`)}: ${n.label}`}
                    onHoverIn={() => setHover(n.id)}
                    onHoverOut={() => setHover(null)}
                    onPress={() => (isCase ? router.push(`/cases/${n.ticket_id}`) : setHover(hover === n.id ? null : n.id))}
                    style={{ position: 'absolute', left: p.x - r, top: p.y - r, width: r * 2, height: r * 2, borderRadius: r, alignItems: 'center', justifyContent: 'center', opacity: dim ? 0.3 : 1 }}
                  >
                    {!isCase && <Ionicons name={REQ_ICON[n.kind as ReqKey] as IconName} size={14} color={inkOn(reqColor(t, n.kind))} />}
                  </Pressable>
                );
              })}
          </View>
        )}
        <View style={{ padding: 10, paddingHorizontal: 14, borderTopWidth: 1, borderTopColor: t.border }}>
          <Txt v="tiny" faint>{tr('graph.hint')}</Txt>
        </View>
      </Card>
      {/* то же текстом: общие реквизиты */}
      <Card>
        <SectionTitle title={tr('report.related')} icon="link-outline" sub={tr('report.relatedHint')} />
        {shared.length === 0 ? (
          <Txt v="small" muted>{tr('report.noRelated')}</Txt>
        ) : (
          <View style={{ gap: 10 }}>
            {shared.map((n) => {
              const cases = [...(degree.get(n.id) ?? [])].map((c) => Number(c.slice(1))).sort((a, b) => a - b);
              return (
                <View key={n.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap', padding: 8, borderRadius: radius.md, backgroundColor: t.surfaceAlt }}>
                  <ReqChip kind={n.kind as ReqKey} value={n.label ?? ''} />
                  <Txt v="small" muted>{tr('graph.shared', { n: cases.length })}:</Txt>
                  {cases.map((id) => <Button key={id} size="sm" kind="ghost" icon="document-text-outline" label={tr('caseN', { id })} onPress={() => router.push(`/cases/${id}`)} />)}
                </View>
              );
            })}
          </View>
        )}
      </Card>
    </Page>
  );
}
