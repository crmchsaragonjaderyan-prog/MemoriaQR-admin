import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { MemoriaColors, MemoriaRadius, MemoriaShadow } from '@/constants/colors';
import { useAuth } from '@/context/AuthContext';
import { listAdminNotifications, markNotificationRead } from '@/services/requestsService';
import { EmptyState } from '@/components/EmptyState';
import type { AdminNotification } from '@/types/database';

export default function AdminNotificationsScreen() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [items, setItems] = useState<AdminNotification[]>([]);

  const load = useCallback(async () => {
    if (!user?.id) return;
    const res = await listAdminNotifications(user.id);
    setItems(res.data);
    setLoading(false);
  }, [user?.id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const handleTap = async (item: AdminNotification) => {
    if (!item.is_read) {
      await markNotificationRead(item.id);
      load();
    }
  };

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await load();
            setRefreshing(false);
          }}
        />
      }>
      <Text style={styles.title}>Admin Notifications</Text>
      <Text style={styles.subtitle}>
        Alerts for new registration requests, access requests, corrections, and contributions.
      </Text>

      {loading ? (
        <ActivityIndicator color={MemoriaColors.forest} style={{ marginVertical: 24 }} />
      ) : items.length === 0 ? (
        <EmptyState
          icon="notifications-outline"
          title="No notifications yet"
          message="You're all caught up."
        />
      ) : (
        items.map((item) => (
          <TouchableOpacity
            key={item.id}
            activeOpacity={0.85}
            style={[
              styles.card,
              MemoriaShadow.subtle,
              !item.is_read && styles.unreadCard,
            ]}
            onPress={() => handleTap(item)}>
            <View style={styles.row}>
              <Ionicons
                name={item.is_read ? 'notifications-outline' : 'notifications'}
                size={20}
                color={item.is_read ? MemoriaColors.muted : MemoriaColors.forest}
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.itemTitle}>{item.title}</Text>
                <Text style={styles.itemBody}>{item.body}</Text>
                <Text style={styles.itemDate}>
                  {new Date(item.created_at).toLocaleString()}
                </Text>
              </View>
            </View>
          </TouchableOpacity>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: MemoriaColors.cream },
  content: { padding: 16, paddingBottom: 36 },
  title: { fontSize: 22, fontWeight: '800', color: MemoriaColors.forest },
  subtitle: { fontSize: 13.5, color: MemoriaColors.muted, marginTop: 4, marginBottom: 14 },
  card: {
    backgroundColor: MemoriaColors.white,
    borderRadius: MemoriaRadius.md,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: MemoriaColors.border,
  },
  unreadCard: {
    borderColor: MemoriaColors.forest,
    backgroundColor: MemoriaColors.forestSoft,
  },
  row: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  itemTitle: { fontSize: 14.5, fontWeight: '700', color: MemoriaColors.forest },
  itemBody: { fontSize: 13, color: MemoriaColors.textSecondary, marginTop: 2, lineHeight: 18 },
  itemDate: { fontSize: 11, color: MemoriaColors.muted, marginTop: 6 },
});
