import React from 'react';
import Svg, { G, Path, Rect, Circle } from 'react-native-svg';
import { MemoriaColors } from '@/constants/colors';

interface MemoriaLogoProps {
  size?: number;
  variant?: 'default' | 'light';
}

/**
 * Original MemoriaQR SVG emblem combining:
 * - Memorial arch / lapida silhouette
 * - Cross centered at the crown
 * - QR-code-inspired geometric pattern inside the arch
 * - Decorative olive / laurel leaves framing the base
 */
export function MemoriaLogo({ size = 120, variant = 'default' }: MemoriaLogoProps) {
  const primary = variant === 'light' ? MemoriaColors.cream : MemoriaColors.forest;
  const accent = MemoriaColors.gold;
  const innerBg = variant === 'light' ? MemoriaColors.forestDark : MemoriaColors.white;

  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" accessibilityLabel="MemoriaQR Logo">
      {/* Subtle outer halo ring */}
      <Circle
        cx="60"
        cy="60"
        r="55"
        fill="none"
        stroke={accent}
        strokeWidth="1.5"
        opacity={0.45}
      />

      {/* Decorative olive leaves — left */}
      <G stroke={accent} strokeWidth="2" strokeLinecap="round" fill="none">
        <Path d="M24 90 C16 74, 15 56, 22 40" />
        <Path d="M19 78 C12 75, 10 69, 13 64 C18 66, 20 71, 19 78 Z" fill={accent} strokeWidth="1" />
        <Path d="M17 64 C11 60, 10 53, 14 49 C18 52, 20 58, 17 64 Z" fill={accent} strokeWidth="1" />
        <Path d="M19 50 C14 45, 15 39, 19 36 C22 40, 22 46, 19 50 Z" fill={accent} strokeWidth="1" />
      </G>

      {/* Decorative olive leaves — right */}
      <G stroke={accent} strokeWidth="2" strokeLinecap="round" fill="none">
        <Path d="M96 90 C104 74, 105 56, 98 40" />
        <Path d="M101 78 C108 75, 110 69, 107 64 C102 66, 100 71, 101 78 Z" fill={accent} strokeWidth="1" />
        <Path d="M103 64 C109 60, 110 53, 106 49 C102 52, 100 58, 103 64 Z" fill={accent} strokeWidth="1" />
        <Path d="M101 50 C106 45, 105 39, 101 36 C98 40, 98 46, 101 50 Z" fill={accent} strokeWidth="1" />
      </G>

      {/* Memorial arch / lapida body */}
      <Path
        d="M32 95 L32 50 C32 31, 44 19, 60 19 C76 19, 88 31, 88 50 L88 95 Z"
        fill={primary}
      />
      {/* Inner arch border */}
      <Path
        d="M36 92 L36 50 C36 34, 46 24, 60 24 C74 24, 84 34, 84 50 L84 92 Z"
        fill="none"
        stroke={accent}
        strokeWidth="1.5"
      />

      {/* Base plinth */}
      <Rect x="24" y="95" width="72" height="6" rx="2" fill={primary} />
      <Rect x="30" y="92" width="60" height="3" rx="1" fill={accent} />

      {/* Cross crowning the arch */}
      <G fill={accent}>
        <Rect x="58" y="30" width="4" height="17" rx="1" />
        <Rect x="52.5" y="35" width="15" height="3.8" rx="1" />
      </G>

      {/* QR-code inspired emblem inside the lapida */}
      <G>
        <Rect x="44" y="54" width="32" height="32" rx="4" fill={innerBg} />

        {/* Top-left finder */}
        <Rect x="48" y="58" width="9" height="9" rx="1.2" fill={primary} />
        <Rect x="50" y="60" width="5" height="5" rx="0.6" fill={innerBg} />
        <Rect x="51.2" y="61.2" width="2.6" height="2.6" fill={accent} />

        {/* Top-right finder */}
        <Rect x="63" y="58" width="9" height="9" rx="1.2" fill={primary} />
        <Rect x="65" y="60" width="5" height="5" rx="0.6" fill={innerBg} />
        <Rect x="66.2" y="61.2" width="2.6" height="2.6" fill={accent} />

        {/* Bottom-left finder */}
        <Rect x="48" y="73" width="9" height="9" rx="1.2" fill={primary} />
        <Rect x="50" y="75" width="5" height="5" rx="0.6" fill={innerBg} />
        <Rect x="51.2" y="76.2" width="2.6" height="2.6" fill={accent} />

        {/* Data modules */}
        <Rect x="63" y="73" width="3.5" height="3.5" rx="0.5" fill={primary} />
        <Rect x="68.5" y="73" width="3.5" height="3.5" rx="0.5" fill={accent} />
        <Rect x="63" y="78.5" width="3.5" height="3.5" rx="0.5" fill={accent} />
        <Rect x="68.5" y="78.5" width="3.5" height="3.5" rx="0.5" fill={primary} />
        <Rect x="58.5" y="68.5" width="3" height="3" rx="0.5" fill={primary} />
      </G>
    </Svg>
  );
}
