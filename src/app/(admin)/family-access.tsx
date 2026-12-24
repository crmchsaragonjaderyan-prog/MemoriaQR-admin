import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { MemoriaColors, MemoriaRadius } from '@/constants/colors';
import type { DeceasedRecord } from '@/types/database';
import { listDeceasedRecords } from '@/services/memorialService';
import { FamilyAccessPanel } from '@/components/FamilyAccessPanel';
import { EmptyState } from '@/components/EmptyState';
import { PrimaryButton } from '@/components/PrimaryButton';

export default function AdminFamilyAccessScreen() {
  const { recordId: rawRecordId } = useLocalSearchParams<{ recordId?: string }>();
  const paramRecordId = Array.isArray(rawRecordId) ? rawRecordId[0] : rawRecordId;

  const [records, setRecords] = useState<DeceasedRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const res = await listDeceasedRecords();
    setRecords(res.data);
    if (paramRecordId && res.data.some((r) => r.id === paramRecordId)) {
      setSelectedId(paramRecordId);
    } else if (!selectedId && res.data[0]?.id) {
      setSelectedId(res.data[0].id);
    }
    setLoading(false);
  }, [paramRecordId, selectedId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const selected = records.find((r) => r.id === selectedId) ?? null;

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={MemoriaColors.forest} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>Family Access Management</Text>
      <Text style={styles.subtitle}>
        Assign or revoke family members who can view restricted memorials, upload memories, and add
        life stories.
      </Text>

      {records.length === 0 ? (
        <EmptyState
          icon="people-outline"
          title="No memorial records yet"
          message="Register a deceased record before assigning family access."
          action={
            <PrimaryButton
              label="Register Record"
              onPress={() => router.push('/(admin)/add-record')}
            />
          }
        />
      ) : (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pickerRow}>
            {records.map((r) => (
              <TouchableOpacity
                key={r.id}
                onPress={() => setSelectedId(r.id)}
                style={[styles.chip, selectedId === r.id && styles.chipActive]}>
                <Text style={[styles.chipText, selectedId === r.id && styles.chipTextActive]}>
                  {r.full_name}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {selected ? (
            <FamilyAccessPanel
              key={selected.id}
              deceasedId={selected.id}
              memorialName={selected.full_name}
            />
          ) : null}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: MemoriaColors.cream },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: MemoriaColors.cream },
  content: { padding: 16, paddingBottom: 40 },
  title: { fontSize: 22, fontWeight: '800', color: MemoriaColors.forest },
  subtitle: { fontSize: 13.5, color: MemoriaColors.muted, marginTop: 4, marginBottom: 14, lineHeight: 19 },
  pickerRow: { marginBottom: 16 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: MemoriaRadius.pill,
    backgroundColor: MemoriaColors.white,
    borderWidth: 1,
    borderColor: MemoriaColors.border,
    marginRight: 8,
  },
  chipActive: { backgroundColor: MemoriaColors.forest, borderColor: MemoriaColors.forest },
  chipText: { fontSize: 13, fontWeight: '600', color: MemoriaColors.forest },
  chipTextActive: { color: MemoriaColors.white },
});
