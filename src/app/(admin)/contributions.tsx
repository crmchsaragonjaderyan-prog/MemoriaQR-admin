import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { MemoriaColors, MemoriaRadius, MemoriaShadow } from '@/constants/colors';
import { useAuth } from '@/context/AuthContext';
import {
  deleteTributeById,
  listAllContributions,
  updateMediaStatus,
  type EnrichedMediaContribution,
  type EnrichedTribute,
} from '@/services/adminService';
import { deleteMemorialMedia } from '@/services/mediaService';
import { EmptyState } from '@/components/EmptyState';
import type { ContributionStatus } from '@/types/database';

type FilterTab = 'all' | 'photo' | 'video' | 'story' | 'tribute';

export default function AdminContributionsScreen() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<FilterTab>('all');
  const [media, setMedia] = useState<EnrichedMediaContribution[]>([]);
  const [tributes, setTributes] = useState<EnrichedTribute[]>([]);

  const load = useCallback(async () => {
    const res = await listAllContributions();
    setMedia(res.media);
    setTributes(res.tributes);
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const handleStatusChange = async (id: string, status: ContributionStatus) => {
    if (!user?.id) return;
    const res = await updateMediaStatus(id, status, user.id);
    if (res.error) {
      Alert.alert('Error', res.error);
      return;
    }
    load();
  };

  const handleRemoveMedia = (item: EnrichedMediaContribution) => {
    const msg = `Permanently remove this ${item.media_type} from ${item.deceased_name}?`;
    const exec = async () => {
      const res = await deleteMemorialMedia(item);
      if (res.error) Alert.alert('Error', res.error);
      else load();
    };
    if (Platform.OS === 'web') {
      if (window.confirm(msg)) exec();
    } else {
      Alert.alert('Remove Contribution', msg, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Remove', style: 'destructive', onPress: exec },
      ]);
    }
  };

  const handleRemoveTribute = (t: EnrichedTribute) => {
    const msg = `Permanently remove tribute by ${t.author_name}?`;
    const exec = async () => {
      const res = await deleteTributeById(t.id);
      if (res.error) Alert.alert('Error', res.error);
      else load();
    };
    if (Platform.OS === 'web') {
      if (window.confirm(msg)) exec();
    } else {
      Alert.alert('Remove Tribute', msg, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Remove', style: 'destructive', onPress: exec },
      ]);
    }
  };

  const filteredMedia = media.filter((m) => {
    if (filter === 'tribute') return false;
    if (filter === 'all') return true;
    return m.media_type === filter;
  });

  const showTributes = filter === 'all' || filter === 'tribute';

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
      <Text style={styles.title}>Family Contributions</Text>
      <Text style={styles.subtitle}>
        Monitor photos, videos, life stories, and tributes submitted by families.
      </Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}>
        {(
          [
            { key: 'all', label: 'All' },
            { key: 'photo', label: 'Photos' },
            { key: 'video', label: 'Videos' },
            { key: 'story', label: 'Stories' },
            { key: 'tribute', label: 'Tributes' },
          ] as { key: FilterTab; label: string }[]
        ).map((tab) => (
          <TouchableOpacity
            key={tab.key}
            style={[styles.filterPill, filter === tab.key && styles.filterPillActive]}
            onPress={() => setFilter(tab.key)}>
            <Text style={[styles.filterText, filter === tab.key && styles.filterTextActive]}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {loading ? (
        <ActivityIndicator color={MemoriaColors.forest} style={{ marginVertical: 24 }} />
      ) : filteredMedia.length === 0 && (!showTributes || tributes.length === 0) ? (
        <EmptyState
          icon="images-outline"
          title="No contributions found"
          message="Family photos, videos, stories, and tributes will appear here."
        />
      ) : (
        <>
          {filteredMedia.map((item) => (
            <View key={item.id} style={[styles.card, MemoriaShadow.subtle]}>
              <View style={styles.cardHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.memorialName}>{item.deceased_name}</Text>
                  <Text style={styles.metaText}>
                    {item.media_type.toUpperCase()} · {new Date(item.created_at).toLocaleDateString()}
                  </Text>
                </View>
                <View
                  style={[
                    styles.statusBadge,
                    item.status === 'approved'
                      ? styles.statusApproved
                      : item.status === 'rejected'
                        ? styles.statusRejected
                        : styles.statusPending,
                  ]}>
                  <Text style={styles.statusText}>{item.status}</Text>
                </View>
              </View>

              {item.signed_url && item.media_type === 'photo' ? (
                <Image source={{ uri: item.signed_url }} style={styles.previewImg} contentFit="cover" />
              ) : null}

              {item.caption ? <Text style={styles.caption}>{item.caption}</Text> : null}
              {item.description ? <Text style={styles.description}>{item.description}</Text> : null}

              <View style={styles.actionsRow}>
                {item.status !== 'approved' ? (
                  <TouchableOpacity
                    style={styles.actionBtn}
                    onPress={() => handleStatusChange(item.id, 'approved')}>
                    <Ionicons name="checkmark-circle-outline" size={16} color={MemoriaColors.success} />
                    <Text style={[styles.actionLabel, { color: MemoriaColors.success }]}>Approve</Text>
                  </TouchableOpacity>
                ) : null}
                {item.status !== 'rejected' ? (
                  <TouchableOpacity
                    style={styles.actionBtn}
                    onPress={() => handleStatusChange(item.id, 'rejected')}>
                    <Ionicons name="eye-off-outline" size={16} color={MemoriaColors.warning} />
                    <Text style={[styles.actionLabel, { color: MemoriaColors.warning }]}>Hide</Text>
                  </TouchableOpacity>
                ) : null}
                <TouchableOpacity style={styles.actionBtn} onPress={() => handleRemoveMedia(item)}>
                  <Ionicons name="trash-outline" size={16} color={MemoriaColors.danger} />
                  <Text style={[styles.actionLabel, { color: MemoriaColors.danger }]}>Remove</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}

          {showTributes
            ? tributes.map((t) => (
                <View key={t.id} style={[styles.card, MemoriaShadow.subtle]}>
                  <View style={styles.cardHeader}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.memorialName}>{t.deceased_name}</Text>
                      <Text style={styles.metaText}>
                        TRIBUTE by {t.author_name} · {new Date(t.created_at).toLocaleDateString()}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.description}>{t.message}</Text>
                  <View style={styles.actionsRow}>
                    <TouchableOpacity style={styles.actionBtn} onPress={() => handleRemoveTribute(t)}>
                      <Ionicons name="trash-outline" size={16} color={MemoriaColors.danger} />
                      <Text style={[styles.actionLabel, { color: MemoriaColors.danger }]}>Remove</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))
            : null}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: MemoriaColors.cream },
  content: { padding: 16, paddingBottom: 36 },
  title: { fontSize: 22, fontWeight: '800', color: MemoriaColors.forest },
  subtitle: { fontSize: 13.5, color: MemoriaColors.muted, marginTop: 4, marginBottom: 14 },
  filterRow: { gap: 8, paddingBottom: 14 },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: MemoriaRadius.pill,
    backgroundColor: MemoriaColors.white,
    borderWidth: 1,
    borderColor: MemoriaColors.border,
  },
  filterPillActive: {
    backgroundColor: MemoriaColors.forest,
    borderColor: MemoriaColors.forest,
  },
  filterText: { fontSize: 12.5, fontWeight: '700', color: MemoriaColors.textSecondary },
  filterTextActive: { color: MemoriaColors.white },
  card: {
    backgroundColor: MemoriaColors.white,
    borderRadius: MemoriaRadius.md,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: MemoriaColors.border,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  memorialName: { fontSize: 15, fontWeight: '700', color: MemoriaColors.forest },
  metaText: { fontSize: 12, color: MemoriaColors.muted, marginTop: 2 },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: MemoriaRadius.pill,
  },
  statusApproved: { backgroundColor: MemoriaColors.successSoft },
  statusPending: { backgroundColor: MemoriaColors.warningSoft },
  statusRejected: { backgroundColor: MemoriaColors.dangerSoft },
  statusText: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', color: MemoriaColors.text },
  previewImg: {
    width: '100%',
    height: 170,
    borderRadius: MemoriaRadius.sm,
    marginBottom: 8,
  },
  caption: { fontSize: 14, fontWeight: '700', color: MemoriaColors.text, marginBottom: 4 },
  description: { fontSize: 13.5, color: MemoriaColors.textSecondary, lineHeight: 19 },
  actionsRow: {
    flexDirection: 'row',
    gap: 14,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: MemoriaColors.border,
  },
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  actionLabel: { fontSize: 13, fontWeight: '700' },
});
