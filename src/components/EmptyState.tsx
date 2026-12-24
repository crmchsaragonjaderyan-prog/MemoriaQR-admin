import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MemoriaColors, MemoriaRadius } from '@/constants/colors';

interface EmptyStateProps {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  message: string;
  action?: React.ReactNode;
}

export function EmptyState({ icon, title, message, action }: EmptyStateProps) {
  return (
    <View style={styles.container}>
      <View style={styles.iconCircle}>
        <Ionicons name={icon} size={28} color={MemoriaColors.gold} />
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
      {action ? <View style={styles.action}>{action}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: MemoriaColors.white,
    borderRadius: MemoriaRadius.lg,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: MemoriaColors.border,
  },
  iconCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: MemoriaColors.goldSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 16.5,
    fontWeight: '700',
    color: MemoriaColors.forest,
    textAlign: 'center',
  },
  message: {
    marginTop: 6,
    fontSize: 13.5,
    color: MemoriaColors.muted,
    textAlign: 'center',
    lineHeight: 20,
  },
  action: {
    marginTop: 16,
    width: '100%',
  },
});
