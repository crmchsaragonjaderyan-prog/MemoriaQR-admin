import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MemoriaColors, MemoriaRadius } from '@/constants/colors';
import type { MemorialPrivacy } from '@/types/database';

interface PrivacyBadgeProps {
  privacy: MemorialPrivacy;
}

const CONFIG: Record<
  MemorialPrivacy,
  { label: string; bg: string; fg: string; icon: keyof typeof Ionicons.glyphMap }
> = {
  public: {
    label: 'Public',
    bg: MemoriaColors.successSoft,
    fg: MemoriaColors.success,
    icon: 'globe-outline',
  },
  family_only: {
    label: 'Family Only',
    bg: MemoriaColors.forestSoft,
    fg: MemoriaColors.forest,
    icon: 'people-outline',
  },
  pin_protected: {
    label: 'PIN Protected',
    bg: MemoriaColors.warningSoft,
    fg: MemoriaColors.warning,
    icon: 'lock-closed-outline',
  },
};

export function PrivacyBadge({ privacy }: PrivacyBadgeProps) {
  const c = CONFIG[privacy];
  return (
    <View style={[styles.badge, { backgroundColor: c.bg }]}>
      <Ionicons name={c.icon} size={12} color={c.fg} style={styles.icon} />
      <Text style={[styles.text, { color: c.fg }]}>{c.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: MemoriaRadius.pill,
  },
  icon: {
    marginRight: 4,
  },
  text: {
    fontSize: 11.5,
    fontWeight: '600',
  },
});
