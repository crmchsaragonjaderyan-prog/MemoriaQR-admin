import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { MemoriaColors, MemoriaRadius, MemoriaShadow } from '@/constants/colors';
import type { DeceasedRecord, MemorialPrivacy } from '@/types/database';
import { deleteDeceasedRecord, listDeceasedRecords } from '@/services/memorialService';
import { MemorialCard } from '@/components/MemorialCard';
import { EmptyState } from '@/components/EmptyState';
import { PrimaryButton } from '@/components/PrimaryButton';

const FILTERS: { key: MemorialPrivacy | 'all'; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'public', label: 'Public' },
  { key: 'family_only', label: 'Family' },
  { key: 'pin_protected', label: 'PIN' },
];

export default function AdminRecordsScreen() {
  const [records, setRecords] = useState<DeceasedRecord[]>([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<MemorialPrivacy | 'all'>('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const res = await listDeceasedRecords({ search, privacy: filter });
    if (res.error) Alert.alert('Error', res.error);
    setRecords(res.data);
    setLoading(false);
  }, [filter, search]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const performDelete = async (record: DeceasedRecord) => {
    const res = await deleteDeceasedRecord(record.id);
    if (res.error) {
      if (Platform.OS === 'web') {
        window.alert(`Error: ${res.error}`);
      } else {
        Alert.alert('Error', res.error);
      }
      return;
    }
    load();
  };

  const handleDelete = (record: DeceasedRecord) => {
    const message = `Permanently remove ${record.full_name}'s record along with its gallery, timeline, tributes, and candles?`;
    if (Platform.OS === 'web') {
      if (window.confirm(`Delete Memorial Record\n\n${message}`)) {
        performDelete(record);
      }
      return;
    }

    Alert.alert('Delete Memorial Record', message, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => performDelete(record),
      },
    ]);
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
      <View style={[styles.searchBox, MemoriaShadow.subtle]}>
        <Ionicons name="search-outline" size={18} color={MemoriaColors.muted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search deceased by full name..."
          placeholderTextColor={MemoriaColors.muted}
          value={search}
          onChangeText={setSearch}
          onSubmitEditing={load}
          returnKeyType="search"
        />
        {search ? (
          <TouchableOpacity onPress={() => setSearch('')}>
            <Ionicons name="close-circle" size={18} color={MemoriaColors.muted} />
          </TouchableOpacity>
        ) : null}
      </View>

      <View style={styles.filterRow}>
        {FILTERS.map((f) => (
          <TouchableOpacity
            key={f.key}
            onPress={() => setFilter(f.key)}
            style={[styles.filterPill, filter === f.key && styles.filterPillActive]}>
            <Text style={[styles.filterText, filter === f.key && styles.filterTextActive]}>
              {f.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <ActivityIndicator color={MemoriaColors.forest} style={{ marginTop: 28 }} />
      ) : records.length === 0 ? (
        <EmptyState
          icon="documents-outline"
          title="No matching records"
          message="Try a different search filter or register a new deceased memorial."
          action={
            <PrimaryButton
              label="Register Deceased"
              icon="add-circle-outline"
              onPress={() => router.push('/(admin)/add-record')}
            />
          }
        />
      ) : (
        records.map((r) => (
          <View key={r.id}>
            <MemorialCard
              record={r}
              onPress={() =>
                router.push({ pathname: '/memorial/[token]', params: { token: r.qr_token } })
              }
            />
            <View style={styles.actionBar}>
              <TouchableOpacity
                style={styles.actionBtn}
                onPress={() =>
                  router.push({ pathname: '/(admin)/generate-qr', params: { recordId: r.id } })
                }>
                <Ionicons name="qr-code-outline" size={15} color={MemoriaColors.forest} />
                <Text style={styles.actionText}>QR</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.actionBtn}
                onPress={() =>
                  router.push({ pathname: '/(admin)/add-record', params: { editId: r.id } })
                }>
                <Ionicons name="create-outline" size={15} color={MemoriaColors.forest} />
                <Text style={styles.actionText}>Edit</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.actionBtn}
                onPress={() =>
                  router.push({ pathname: '/(admin)/family-access', params: { recordId: r.id } })
                }>
                <Ionicons name="people-outline" size={15} color={MemoriaColors.forest} />
                <Text style={styles.actionText}>Access</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.actionBtnDanger} onPress={() => handleDelete(r)}>
                <Ionicons name="trash-outline" size={15} color={MemoriaColors.danger} />
                <Text style={styles.actionTextDanger}>Delete</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: MemoriaColors.cream },
  content: { padding: 16, paddingBottom: 36 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: MemoriaColors.white,
    borderRadius: MemoriaRadius.md,
    paddingHorizontal: 14,
    height: 46,
    borderWidth: 1,
    borderColor: MemoriaColors.border,
    gap: 8,
    marginBottom: 12,
  },
  searchInput: { flex: 1, fontSize: 14.5, color: MemoriaColors.text },
  filterRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: MemoriaRadius.pill,
    backgroundColor: MemoriaColors.white,
    borderWidth: 1,
    borderColor: MemoriaColors.border,
  },
  filterPillActive: {
    backgroundColor: MemoriaColors.forest,
    borderColor: MemoriaColors.forest,
  },
  filterText: { fontSize: 12.5, fontWeight: '600', color: MemoriaColors.forest },
  filterTextActive: { color: MemoriaColors.white },
  actionBar: {
    flexDirection: 'row',
    gap: 8,
    marginTop: -6,
    marginBottom: 14,
    paddingHorizontal: 4,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: MemoriaColors.forestSoft,
    paddingVertical: 8,
    borderRadius: MemoriaRadius.sm,
  },
  actionText: { fontSize: 12, fontWeight: '700', color: MemoriaColors.forest },
  actionBtnDanger: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: MemoriaColors.dangerSoft,
    paddingVertical: 8,
    borderRadius: MemoriaRadius.sm,
  },
  actionTextDanger: { fontSize: 12, fontWeight: '700', color: MemoriaColors.danger },
});
