// Графики на react-native-svg и View: одна величина — один оттенок; подписи текстовыми цветами;
// у каждого графика есть «Таблица». Отрисовка анимируется (кроме режима «меньше анимации»).
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Line, Path, Text as SvgText } from 'react-native-svg';
import { barFraction, barWidth, sparklineWorthIt } from '@/lib/bars';
import { fmtNum } from '@/lib/format';
import { font, radius, useScale, useTheme } from '@/lib/theme';
import { useOnceProgress, useProgress } from './motion';
import { Card, SectionTitle, Segmented, Txt, type IconName } from './ui';

export interface Datum {
  key: string;
  label: string;
  value: number;
  onPress?: () => void;
}

export function DataTable({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  const t = useTheme();
  return (
    <View accessibilityRole="table" style={{ borderWidth: 1, borderColor: t.border, borderRadius: radius.md, overflow: 'hidden' }}>
      <View accessibilityRole="row" style={{ flexDirection: 'row', backgroundColor: t.surfaceSunk }}>
        {head.map((h, i) => (
          <View key={i} style={{ flex: i === 0 ? 2 : 1, padding: 10 }}>
            <Txt v="small" w="semibold" style={{ textAlign: i === 0 ? 'left' : 'right' }}>{h}</Txt>
          </View>
        ))}
      </View>
      {rows.map((r, j) => (
        <View key={j} accessibilityRole="row" style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: t.border }}>
          {r.map((c, i) => (
            <View key={i} style={{ flex: i === 0 ? 2 : 1, padding: 10 }}>
              <Txt v="small" mono={i > 0} style={{ textAlign: i === 0 ? 'left' : 'right' }}>{typeof c === 'number' ? fmtNum(c) : c}</Txt>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

/** Карточка графика с переключателем «График / Таблица». */
export function ChartCard({
  title, icon, sub, table, children, right,
}: { title: string; icon?: IconName; sub?: string; table: { head: string[]; rows: (string | number)[][] }; children: React.ReactNode; right?: React.ReactNode }) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<'chart' | 'table'>('chart');
  return (
    <Card style={{ flex: 1 }}>
      <SectionTitle
        title={title}
        icon={icon}
        sub={sub}
        right={
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            {right}
            <Segmented small value={mode} onChange={setMode} options={[{ value: 'chart', label: t('chart'), icon: 'bar-chart-outline' }, { value: 'table', label: t('table'), icon: 'list-outline' }]} />
          </View>
        }
      />
      {mode === 'chart' ? children : <DataTable head={table.head} rows={table.rows} />}
    </Card>
  );
}

/** Горизонтальные полосы (категории с длинными подписями — схемы, типы реквизитов).
 *  Итоговая длина строго value / max * 100% (см. lib/bars.ts). Анимация — один раз при первом появлении
 *  графика; при обновлении данных (опрос API раз в 3 с) полоски просто меняют длину, без перезапуска. */
export function HBars({ data, color }: { data: Datum[]; color?: string }) {
  const t = useTheme();
  const p = useOnceProgress(900);
  const [hover, setHover] = useState<string | null>(null);
  const max = Math.max(0, ...data.map((d) => d.value));
  return (
    <View style={{ gap: 10 }}>
      {data.map((d) => {
        const on = hover === d.key;
        return (
          <Pressable
            key={d.key}
            onPress={d.onPress}
            disabled={!d.onPress}
            onHoverIn={() => setHover(d.key)}
            onHoverOut={() => setHover(null)}
            accessibilityLabel={`${d.label}: ${d.value}`}
            style={{ gap: 4, opacity: hover && !on ? 0.7 : 1 }}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <Txt v="small" style={{ flexShrink: 1 }}>{d.label}</Txt>
              <Txt v="small" w="semibold" mono>{fmtNum(d.value)}</Txt>
            </View>
            <View style={{ height: 10, borderRadius: 4, backgroundColor: t.surfaceSunk, overflow: 'hidden' }}>
              <View
                dataSet={{ bar: '1', value: String(d.value), max: String(max) }}
                style={{
                  width: barWidth(d.value, max), height: '100%', borderRadius: 4, backgroundColor: color ?? t.series,
                  transformOrigin: 'left', transform: [{ scaleX: p }],
                }}
              />
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Столбцы по дням (SVG): базовая линия, скруглённый верх 4px, подсказка при наведении. */
export function DayColumns({ data, height = 180, animKey, compact }: { data: Datum[]; height?: number; animKey?: unknown; compact?: boolean }) {
  const t = useTheme();
  const scale = useScale();
  const [w, setW] = useState(0);
  const [hover, setHover] = useState<number | null>(null);
  const p = useProgress(900, animKey);
  const onLayout = (e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width);
  const max = Math.max(1, ...data.map((d) => d.value));
  const top = 22;
  const bottom = compact ? 6 : 26;
  const plotH = height - top - bottom;
  const n = data.length || 1;
  const slot = w / n;
  const bw = Math.max(4, Math.min(36, slot * (n > 14 ? 0.7 : 0.55)));
  const showEvery = n > 14 ? Math.ceil(n / 8) : 1;
  const maxIdx = data.reduce((bi, d, i, arr) => (d.value > arr[bi].value ? i : bi), 0);
  const fs = 11 * scale;
  return (
    <View onLayout={onLayout} style={{ height }}>
      {w > 0 && (
        <Svg width={w} height={height}>
          {[0.5, 1].map((g) => (
            <Line key={g} x1={0} x2={w} y1={top + plotH * (1 - g)} y2={top + plotH * (1 - g)} stroke={t.grid} strokeWidth={1} strokeDasharray="3 4" />
          ))}
          {data.map((d, i) => {
            const h = (d.value / max) * plotH * p;
            const x = i * slot + (slot - bw) / 2;
            const y = top + plotH - h;
            const r = Math.min(4, bw / 2, h);
            const path = h <= 0 ? '' : `M${x},${top + plotH} L${x},${y + r} Q${x},${y} ${x + r},${y} L${x + bw - r},${y} Q${x + bw},${y} ${x + bw},${y + r} L${x + bw},${top + plotH} Z`;
            const on = hover === i;
            return (
              <React.Fragment key={d.key}>
                {path ? <Path d={path} fill={t.series} opacity={hover == null || on ? 1 : 0.55} /> : null}
                {(on || (hover == null && i === maxIdx && d.value > 0) || (!compact && n <= 7 && d.value > 0)) && (
                  <SvgText x={x + bw / 2} y={y - 6} fontSize={fs} fontFamily={font.semibold} fill={t.text} textAnchor="middle">
                    {fmtNum(d.value)}
                  </SvgText>
                )}
                {!compact && i % showEvery === 0 && (
                  <SvgText x={x + bw / 2} y={height - 8} fontSize={fs} fontFamily={font.regular} fill={t.textMuted} textAnchor="middle">
                    {d.label}
                  </SvgText>
                )}
              </React.Fragment>
            );
          })}
          <Line x1={0} x2={w} y1={top + plotH} y2={top + plotH} stroke={t.borderStrong} strokeWidth={1} />
        </Svg>
      )}
      {/* зоны наведения шире самих столбцов */}
      {w > 0 &&
        data.map((d, i) => (
          <Pressable
            key={d.key}
            accessibilityLabel={`${d.label}: ${d.value}`}
            onHoverIn={() => setHover(i)}
            onHoverOut={() => setHover(null)}
            onPressIn={() => setHover(i)}
            onPressOut={() => setHover(null)}
            style={{ position: 'absolute', left: i * slot, top: 0, width: slot, height }}
          />
        ))}
      {hover != null && data[hover] && (
        <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: Math.min(Math.max(0, hover * slot + slot / 2 - 60), Math.max(0, w - 120)), width: 120, alignItems: 'center' }}>
          <View style={{ backgroundColor: t.text, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 }}>
            <Txt v="tiny" color={t.surface} w="semibold">{`${data[hover].label}: ${data[hover].value}`}</Txt>
          </View>
        </View>
      )}
    </View>
  );
}

/** Воронка: этапы — упорядоченная шкала одного оттенка. Длина строго value / max; число и доля от
 *  первого этапа — в подписи справа (внутри узкой полосы число не помещалось бы). */
export function Funnel({ data }: { data: Datum[] }) {
  const t = useTheme();
  const p = useOnceProgress(1000);
  const max = Math.max(0, ...data.map((d) => d.value));
  const first = data[0]?.value ?? 0;
  return (
    <View style={{ gap: 8 }}>
      {data.map((d, i) => {
        const c = t.funnel[Math.min(i, t.funnel.length - 1)];
        const share = first > 0 ? Math.round(barFraction(d.value, first) * 1000) / 10 : 0;
        return (
          <View key={d.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }} accessibilityLabel={`${d.label}: ${d.value}`}>
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 36, borderRadius: 6, backgroundColor: t.surfaceSunk }}>
              <View
                dataSet={{ bar: '1', value: String(d.value), max: String(max) }}
                style={{ width: barWidth(d.value, max), height: 36, borderRadius: 6, backgroundColor: c, transform: [{ scaleX: p }] }}
              />
            </View>
            <View style={{ width: 150 }}>
              <Txt v="small" w="medium">{d.label}</Txt>
              <Txt v="small" w="bold" mono>
                {fmtNum(d.value)}
                <Txt v="tiny" muted mono>{`  ·  ${i === 0 ? 100 : String(share).replace('.', ',')}%`}</Txt>
              </Txt>
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** Мини-график (sparkline) для KPI. Рисуется, только если точек ≥ 3 и они не все одинаковые. */
export function Sparkline({ values, width = 96, height = 30, color }: { values: number[]; width?: number; height?: number; color?: string }) {
  const t = useTheme();
  const p = useOnceProgress(1000);
  if (!sparklineWorthIt(values)) return null;
  const max = Math.max(1, ...values);
  const pts = values.map((v, i) => [(i / (values.length - 1)) * (width - 4) + 2, height - 3 - (v / max) * (height - 8) * p]);
  const d = pts.map((q, i) => `${i ? 'L' : 'M'}${q[0].toFixed(1)},${q[1].toFixed(1)}`).join(' ');
  const area = `${d} L${pts[pts.length - 1][0]},${height} L${pts[0][0]},${height} Z`;
  const c = color ?? t.series;
  return (
    <Svg width={width} height={height}>
      <Path d={area} fill={c} opacity={0.12} />
      <Path d={d} stroke={c} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
    </Svg>
  );
}
