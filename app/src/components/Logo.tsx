// Собственный знак «Тұзақ»: буква Т внутри стилизованной сети-ловушки. Не госсимвол.
import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export function LogoMark({ size = 36, bg = '#FFFFFF', fg = '#0B2F63', net = '#2F8FEA' }: { size?: number; bg?: string; fg?: string; net?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" accessibilityLabel="Тұзақ">
      <Rect x="1" y="1" width="46" height="46" rx="12" fill={bg} />
      {/* сеть */}
      <Path d="M8 30 Q24 44 40 30" stroke={net} strokeWidth="2" fill="none" strokeLinecap="round" />
      <Path d="M11 24 Q24 36 37 24" stroke={net} strokeWidth="1.6" fill="none" strokeLinecap="round" opacity={0.7} />
      <Path d="M16 33 L20 39 M24 35 L24 41 M32 33 L28 39" stroke={net} strokeWidth="1.6" strokeLinecap="round" opacity={0.7} />
      {/* буква Т */}
      <Path d="M13 10 H35 M24 10 V30" stroke={fg} strokeWidth="5" strokeLinecap="round" fill="none" />
      <Circle cx="24" cy="30" r="3.2" fill={net} />
    </Svg>
  );
}
