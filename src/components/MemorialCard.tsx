import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MemoriaColors, MemoriaRadius, MemoriaShadow } from '@/constants/colors';
import type { DeceasedRecord } from '@/types/database';
import { formatDateRange } from '@/utils/dates';
import { PrivacyBadge } from './PrivacyBadge';

interface MemorialCardProps {
  record: DeceasedRecord;
  onPress: () => void;
  rightElement?: React.ReactNode;
}

export function MemorialCard({ record, onPress, rightElement }: MemorialCardProps) {
  return (
    <TouchableOpacity activeOpacity={0.85} onPress={onPress} style={[styles.card, MemoriaShadow.card]}>
      {record.profile_photo_signed_url ? (
        <Image source={{ uri: record.profile_photo_signed_url }} style={styles.avatar} />
      ) : (
        <View style={[styles.avatar, styles.avatarPlaceholder]}>
          <Ionicons name="person-outline" size={24} color={MemoriaColors.gold} />
        </View>
      )}

      <View style={styles.body}>
        <Text style={styles.name} numberOfLines={1}>
          {record.full_name}
        </Text>
        <Text style={styles.dates} numberOfLines={1}>
          {formatDateRange(record.birth_date, record.death_date)}
        </Text>
        <View style={styles.metaRow}>
          <PrivacyBadge privacy={record.privacy} />
          {record.plot_location ? (
            <Text style={styles.plot} numberOfLines={1}>
              {record.plot_location}
            </Text>
          ) : null}
        </View>
      </View>

      {rightElement ?? <Ionicons name="chevron-forward" size={20} color={MemoriaColors.muted} />}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: MemoriaColors.white,
    borderRadius: MemoriaRadius.lg,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: MemoriaColors.border,
  },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: 29,
    marginRight: 14,
    borderWidth: 2,
    borderColor: MemoriaColors.goldSoft,
  },
  avatarPlaceholder: {
    backgroundColor: MemoriaColors.cream,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
    marginRight: 8,
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
    color: MemoriaColors.forest,
  },
  dates: {
    fontSize: 12.5,
    color: MemoriaColors.muted,
    marginTop: 2,
    marginBottom: 6,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  plot: {
    fontSize: 11.5,
    color: MemoriaColors.textSecondary,
    flexShrink: 1,
  },
});
