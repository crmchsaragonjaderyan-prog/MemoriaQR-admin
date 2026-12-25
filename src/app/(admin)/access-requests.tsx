import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { MemoriaColors, MemoriaRadius, MemoriaShadow } from '@/constants/colors';
import { useAuth } from '@/context/AuthContext';
import { listMemorialAccessRequests, reviewAccessRequest } from '@/services/requestsService';
import { EmptyState } from '@/components/EmptyState';
import { FormInput } from '@/components/FormInput';
import { PrimaryButton } from '@/components/PrimaryButton';
import type { MemorialAccessRequest } from '@/types/database';

export default function AccessRequestsScreen() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [requests, setRequests] = useState<MemorialAccessRequest[]>([]);
  const [selected, setSelected] = useState<MemorialAccessRequest | null>(null);
  const [feedback, setFeedback] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    const res = await listMemorialAccessRequests();
    setRequests(res.data);
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const handleDecision = async (decision: 'approved' | 'rejected') => {
    if (!selected || !user?.id) return;
    setSubmitting(true);
    const res = await reviewAccessRequest({
      request: selected,
      decision,
      reviewerId: user.id,
      feedback,
    });
    setSubmitting(false);
    if (res.error) {
      if (Platform.OS === 'web') window.alert(res.error);
      else Alert.alert('Error', res.error);
      return;
    }
    setSelected(null);
    setFeedback('');
    load();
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
      <Text style={styles.title}>Memorial Access Requests</Text>
      <Text style={styles.subtitle}>
        Review requests from family members who scanned a restricted memorial QR code.
      </Text>

      {loading ? (
        <ActivityIndicator color={MemoriaColors.forest} style={{ marginVertical: 24 }} />
      ) : requests.length === 0 ? (
        <EmptyState
          icon="key-outline"
          title="No access requests"
          message="Family access requests will appear here when submitted from the Main App."
        />
      ) : (
        requests.map((req) => (
          <TouchableOpacity
            key={req.id}
            activeOpacity={0.85}
            style={[styles.card, MemoriaShadow.subtle]}
            onPress={() => {
              setSelected(req);
              setFeedback(req.admin_feedback ?? '');
            }}>
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{req.requester_name}</Text>
                <Text style={styles.meta}>{req.requester_email || 'No email'}</Text>
                <Text style={styles.meta}>
                  Memorial: {req.deceased_name} · Claimed: {req.relationship}
                </Text>
              </View>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{req.status}</Text>
              </View>
            </View>
            {req.message ? <Text style={styles.msg}>{req.message}</Text> : null}
            <Text style={styles.date}>{new Date(req.created_at).toLocaleDateString()}</Text>
          </TouchableOpacity>
        ))
      )}

      <Modal
        visible={Boolean(selected)}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!submitting) setSelected(null);
        }}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, MemoriaShadow.card]}>
            <Text style={styles.modalTitle}>Review Access Request</Text>
            <Text style={styles.meta}>
              {selected?.requester_name} ({selected?.requester_email || 'No email'})
            </Text>
            <Text style={styles.meta}>
              Memorial: {selected?.deceased_name} · Relationship: {selected?.relationship}
            </Text>
            {selected?.message ? <Text style={styles.msg}>{selected.message}</Text> : null}

            {selected?.status === 'pending' ? (
              <>
                <FormInput
                  label="Feedback (optional)"
                  placeholder="Add a note for the family member..."
                  value={feedback}
                  onChangeText={setFeedback}
                  multiline
                />
                <View style={{ gap: 8 }}>
                  <PrimaryButton
                    label="Approve Access"
                    icon="checkmark-circle-outline"
                    loading={submitting}
                    onPress={() => handleDecision('approved')}
                  />
                  <PrimaryButton
                    label="Reject Access"
                    icon="close-circle-outline"
                    variant="danger"
                    loading={submitting}
                    onPress={() => handleDecision('rejected')}
                  />
                </View>
              </>
            ) : null}

            <PrimaryButton
              label="Close"
              variant="ghost"
              onPress={() => setSelected(null)}
              style={{ marginTop: 8 }}
            />
          </View>
        </View>
      </Modal>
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
    marginBottom: 12,
    borderWidth: 1,
    borderColor: MemoriaColors.border,
  },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  name: { fontSize: 15.5, fontWeight: '700', color: MemoriaColors.forest },
  meta: { fontSize: 12.5, color: MemoriaColors.textSecondary, marginTop: 2 },
  msg: {
    marginTop: 8,
    padding: 8,
    backgroundColor: MemoriaColors.cream,
    borderRadius: MemoriaRadius.sm,
    fontSize: 13,
    color: MemoriaColors.text,
  },
  date: { fontSize: 11.5, color: MemoriaColors.muted, marginTop: 8 },
  badge: {
    backgroundColor: MemoriaColors.goldSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: MemoriaRadius.pill,
  },
  badgeText: { fontSize: 11, fontWeight: '700', color: MemoriaColors.goldDark, textTransform: 'uppercase' },
  modalOverlay: {
    flex: 1,
    backgroundColor: MemoriaColors.overlay,
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: MemoriaColors.white,
    borderRadius: MemoriaRadius.lg,
    padding: 18,
    borderWidth: 1,
    borderColor: MemoriaColors.border,
    gap: 8,
  },
  modalTitle: { fontSize: 19, fontWeight: '800', color: MemoriaColors.forest },
});
