// Движение: появление блоков, count-up, прогресс для графиков, эффект печати. Всё уважает «меньше анимации».
import React, { useEffect, useRef, useState } from 'react';
import type { TextProps } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInUp, LinearTransition } from 'react-native-reanimated';
import { fmtNum } from '@/lib/format';
import { useMotion } from '@/lib/theme';
import { Txt } from './ui';

export function useEnter(delay = 0, dir: 'down' | 'up' | 'fade' = 'down') {
  const motion = useMotion();
  if (!motion) return undefined;
  const base = dir === 'fade' ? FadeIn : dir === 'up' ? FadeInUp : FadeInDown;
  return base.delay(delay).duration(380);
}

export function Appear({ delay = 0, dir = 'down', style, children }: { delay?: number; dir?: 'down' | 'up' | 'fade'; style?: object; children: React.ReactNode }) {
  const entering = useEnter(delay, dir);
  const motion = useMotion();
  return (
    <Animated.View entering={entering} layout={motion ? LinearTransition.duration(220) : undefined} style={style}>
      {children}
    </Animated.View>
  );
}

const ease = (x: number) => 1 - Math.pow(1 - x, 3);

/** Прогресс 0→1 при монтировании и при смене key (для отрисовки графиков). */
export function useProgress(duration = 800, key: unknown = 0) {
  const motion = useMotion();
  const [p, setP] = useState(motion ? 0 : 1);
  useEffect(() => {
    if (!motion) {
      setP(1);
      return;
    }
    let raf = 0;
    const start = Date.now();
    setP(0);
    const tick = () => {
      const x = Math.min(1, (Date.now() - start) / duration);
      setP(ease(x));
      if (x < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [motion, duration, key]);
  return p;
}

/** Прогресс 0→1 только при первом появлении компонента: обновления данных его не перезапускают. */
export function useOnceProgress(duration = 800) {
  return useProgress(duration, 'once');
}

/** Анимированный счётчик KPI: считает от прошлого значения к новому. */
export function CountUp({ value, ...rest }: { value: number } & Omit<TextProps, 'children'> & Parameters<typeof Txt>[0]) {
  const motion = useMotion();
  const [shown, setShown] = useState(motion ? 0 : value);
  const from = useRef(motion ? 0 : value);
  useEffect(() => {
    if (!motion) {
      setShown(value);
      from.current = value;
      return;
    }
    const a = from.current;
    const start = Date.now();
    let raf = 0;
    const tick = () => {
      const x = Math.min(1, (Date.now() - start) / 900);
      setShown(a + (value - a) * ease(x));
      if (x < 1) raf = requestAnimationFrame(tick);
      else from.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, motion]);
  return (
    <Txt mono {...rest} accessibilityLabel={String(value)}>
      {fmtNum(shown)}
    </Txt>
  );
}

/** Эффект печати для новых сообщений чата. */
export function useTypewriter(text: string, enabled: boolean, cps = 55) {
  const motion = useMotion();
  const on = enabled && motion;
  const [n, setN] = useState(on ? 0 : text.length);
  useEffect(() => {
    if (!on) {
      setN(text.length);
      return;
    }
    let raf = 0;
    const start = Date.now();
    const tick = () => {
      const k = Math.min(text.length, Math.floor(((Date.now() - start) / 1000) * cps) + 1);
      setN(k);
      if (k < text.length) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [text, on, cps]);
  return { count: n, done: n >= text.length };
}
