import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MemoriaColors, MemoriaRadius, MemoriaShadow } from '@/constants/colors';

interface PrimaryButtonProps {
  label: string;
  onPress: () => void;
  variant?: 'forest' | 'gold' | 'outline' | 'danger' | 'ghost';
  loading?: boolean;
  disabled?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  style?: ViewStyle;
  compact?: boolean;
}

export function PrimaryButton({
  label,
  onPress,
  variant = 'forest',
  loading = false,
  disabled = false,
  icon,
  style,
  compact = false,
}: PrimaryButtonProps) {
  const isDisabled = disabled || loading;

  const bg =
    variant === 'forest'
      ? MemoriaColors.forest
      : variant === 'gold'
        ? MemoriaColors.gold
        : variant === 'danger'
          ? MemoriaColors.danger
          : variant === 'outline'
            ? MemoriaColors.white
            : 'transparent';

  const textColor =
    variant === 'outline'
      ? MemoriaColors.forest
      : variant === 'ghost'
        ? MemoriaColors.forest
        : MemoriaColors.white;

  const borderStyle =
    variant === 'outline'
      ? { borderWidth: 1.5, borderColor: MemoriaColors.forest }
      : undefined;

  return (
    <TouchableOpacity
      activeOpacity={0.82}
      disabled={isDisabled}
      onPress={onPress}
      style={[
        styles.base,
        compact && styles.compact,
        variant !== 'ghost' && MemoriaShadow.subtle,
        { backgroundColor: bg, opacity: isDisabled ? 0.6 : 1 },
        borderStyle,
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={textColor} size="small" />
      ) : (
        <>
          {icon ? (
            <Ionicons name={icon} size={compact ? 16 : 18} color={textColor} style={styles.icon} />
          ) : null}
          <Text style={[styles.label, compact && styles.labelCompact, { color: textColor }]}>
            {label}
          </Text>
        </>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: MemoriaRadius.md,
    minHeight: 50,
  },
  compact: {
    paddingVertical: 9,
    paddingHorizontal: 14,
    minHeight: 38,
    borderRadius: MemoriaRadius.sm,
  },
  icon: {
    marginRight: 8,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  labelCompact: {
    fontSize: 13.5,
  },
});
