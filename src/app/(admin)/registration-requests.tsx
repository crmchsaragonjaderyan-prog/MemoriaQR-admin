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
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { MemoriaColors, MemoriaRadius, MemoriaShadow } from '@/constants/colors';
import { useAuth } from '@/context/AuthContext';
import {
  approveRegistrationRequest,
  listRegistrationRequestMedia,
  listRegistrationRequests,
  updateRegistrationRequestStatus,
} from '@/services/requestsService';
import { EmptyState } from '@/components/EmptyState';
import { FormInput } from '@/components/FormInput';
import { PrimaryButton } from '@/components/PrimaryButton';
import type {
  DeceasedRegistrationRequest,
  RegistrationRequestMedia,
  RegistrationRequestStatus,
} from '@/types/database';

const FILTERS: { key: RegistrationRequestStatus | 'all'; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'under_review', label: 'Under Review' },
  { key: 'needs_correction', label: 'Needs Correction' },
  { key: 'approved', label: 'Approved' },
  { key: 'rejected', label: 'Rejected' },
];

export default function RegistrationRequestsScreen() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<RegistrationRequestStatus | 'all'>('all');
  const [requests, setRequests] = useState<DeceasedRegistrationRequest[]>([]);

  const [selected, setSelected] = useState<DeceasedRegistrationRequest | null>(null);
  const [media, setMedia] = useState<RegistrationRequestMedia[]>([]);
  const [loadingMedia, setLoadingMedia] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    const res = await listRegistrationRequests(filter);
    setRequests(res.data);
    setLoading(false);
  }, [filter]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const openReview = async (req: DeceasedRegistrationRequest) => {
    setSelected(req);
    setFeedback(req.admin_feedback ?? '');
    setLoadingMedia(true);
    const mRes = await listRegistrationRequestMedia(req.id);
    setMedia(mRes.data);
    setLoadingMedia(false);
  };

  const notify = (title: string, msg: string) => {
    if (Platform.OS === 'web') window.alert(`${title}\n\n${msg}`);
    else Alert.alert(title, msg);
  };

  const handleApprove = async () => {
    if (!selected || !user?.id) return;
    setSubmitting(true);
    const res = await approveRegistrationRequest({
      request: selected,
      media,
      reviewerId: user.id,
    });
    setSubmitting(false);
    if (res.error || !res.deceasedId) {
      notify('Approval Failed', res.error ?? 'Could not approve registration.');
      return;
    }
    const approvedId = res.deceasedId;
    setSelected(null);
    load();
    if (Platform.OS === 'web') {
      if (window.confirm('Registration Approved! Open QR Code generator for this memorial?')) {
        router.push({ pathname: '/(admin)/generate-qr', params: { recordId: approvedId } });
      }
    } else {
      Alert.alert('Registration Approved', 'Official memorial and unique QR code created.', [
        {
          text: 'View QR Code',
          onPress: () =>
            router.push({ pathname: '/(admin)/generate-qr', params: { recordId: approvedId } }),
        },
        { text: 'OK' },
      ]);
    }
  };

  const handleStatusUpdate = async (status: 'under_review' | 'needs_correction' | 'rejected') => {
    if (!selected || !user?.id) return;
    if ((status === 'needs_correction' || status === 'rejected') && !feedback.trim()) {
      notify('Feedback Required', 'Please enter feedback or a reason before submitting.');
      return;
    }
    setSubmitting(true);
    const res = await updateRegistrationRequestStatus({
      requestId: selected.id,
      status,
      reviewerId: user.id,
      feedback,
    });
    setSubmitting(false);
    if (res.error) {
      notify('Error', res.error);
      return;
    }
    setSelected(null);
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
      <Text style={styles.title}>Registration Requests</Text>
      <Text style={styles.subtitle}>
        Review remote family submissions, request corrections, or approve to create official
        memorials.
      </Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}>
        {FILTERS.map((f) => (
          <TouchableOpacity
            key={f.key}
            style={[styles.filterPill, filter === f.key && styles.filterPillActive]}
            onPress={() => setFilter(f.key)}>
            <Text style={[styles.filterText, filter === f.key && styles.filterTextActive]}>
              {f.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {loading ? (
        <ActivityIndicator color={MemoriaColors.forest} style={{ marginVertical: 24 }} />
      ) : requests.length === 0 ? (
        <EmptyState
          icon="document-text-outline"
          title="No registration requests"
          message="Remote family registration requests will appear here for review."
        />
      ) : (
        requests.map((req) => (
          <TouchableOpacity
            key={req.id}
            activeOpacity={0.85}
            style={[styles.card, MemoriaShadow.subtle]}
            onPress={() => openReview(req)}>
            <View style={styles.cardHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{req.full_name}</Text>
                <Text style={styles.meta}>
                  Submitted by {req.submitter_name} ({req.relationship})
                </Text>
                <Text style={styles.meta}>
                  {req.cemetery_name} · Plot: {req.plot_location || 'Unassigned'}
                </Text>
              </View>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{req.status.replace('_', ' ')}</Text>
              </View>
            </View>
            <Text style={styles.dateText}>
              Submitted {new Date(req.created_at).toLocaleDateString()}
            </Text>
          </TouchableOpacity>
        ))
      )}

      <Modal
        visible={Boolean(selected)}
        transparent
        animationType="slide"
        onRequestClose={() => {
          if (!submitting) setSelected(null);
        }}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, MemoriaShadow.card]}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.modalTitle}>{selected?.full_name}</Text>
              <Text style={styles.modalSub}>
                Status: {selected?.status.replace('_', ' ').toUpperCase()}
              </Text>

              {selected?.profile_photo_signed_url ? (
                <Image
                  source={{ uri: selected.profile_photo_signed_url }}
                  style={styles.profilePhoto}
                  contentFit="cover"
                />
              ) : null}

              <Text style={styles.detailRow}>
                Dates: {selected?.birth_date || '—'} to {selected?.death_date || '—'}
              </Text>
              <Text style={styles.detailRow}>Cemetery: {selected?.cemetery_name}</Text>
              <Text style={styles.detailRow}>
                Grave / Plot: {selected?.plot_location || 'Not specified'}
              </Text>
              <Text style={styles.detailRow}>
                Submitted By: {selected?.submitter_name} ({selected?.submitter_email || 'No email'})
              </Text>
              <Text style={styles.detailRow}>Relationship: {selected?.relationship}</Text>
              <Text style={styles.detailRow}>Contact: {selected?.contact_info}</Text>
              {selected?.biography ? (
                <Text style={styles.bioBox}>{selected.biography}</Text>
              ) : null}

              {loadingMedia ? (
                <ActivityIndicator color={MemoriaColors.forest} style={{ marginVertical: 10 }} />
              ) : media.length > 0 ? (
                <View style={{ marginVertical: 10 }}>
                  <Text style={styles.sectionLabel}>
                    Submitted Media & Documents ({media.length})
                  </Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                    {media.map((m) =>
                      m.signed_url && m.media_type === 'photo' ? (
                        <Image
                          key={m.id}
                          source={{ uri: m.signed_url }}
                          style={styles.mediaThumb}
                          contentFit="cover"
                        />
                      ) : (
                        <View key={m.id} style={styles.mediaDoc}>
                          <Text style={styles.mediaDocText}>{m.media_type.toUpperCase()}</Text>
                        </View>
                      )
                    )}
                  </ScrollView>
                </View>
              ) : null}

              {selected?.status !== 'approved' ? (
                <>
                  <FormInput
                    label="Admin Feedback / Correction Notes / Rejection Reason"
                    placeholder="Enter feedback for the family member..."
                    value={feedback}
                    onChangeText={setFeedback}
                    multiline
                  />
                  <View style={{ gap: 8, marginTop: 6 }}>
                    <PrimaryButton
                      label="Approve & Create Memorial"
                      icon="checkmark-circle-outline"
                      loading={submitting}
                      onPress={handleApprove}
                    />
                    <PrimaryButton
                      label="Mark Under Review"
                      icon="time-outline"
                      variant="outline"
                      loading={submitting}
                      onPress={() => handleStatusUpdate('under_review')}
                    />
                    <PrimaryButton
                      label="Request Corrections"
                      icon="create-outline"
                      variant="gold"
                      loading={submitting}
                      onPress={() => handleStatusUpdate('needs_correction')}
                    />
                    <PrimaryButton
                      label="Reject Request"
                      icon="close-circle-outline"
                      variant="danger"
                      loading={submitting}
                      onPress={() => handleStatusUpdate('rejected')}
                    />
                  </View>
                </>
              ) : null}

              <PrimaryButton
                label="Close"
                variant="ghost"
                onPress={() => setSelected(null)}
                style={{ marginTop: 10 }}
              />
            </ScrollView>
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
  filterRow: { gap: 8, paddingBottom: 14 },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: MemoriaRadius.pill,
    backgroundColor: MemoriaColors.white,
    borderWidth: 1,
    borderColor: MemoriaColors.border,
  },
  filterPillActive: { backgroundColor: MemoriaColors.forest, borderColor: MemoriaColors.forest },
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
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  name: { fontSize: 16, fontWeight: '700', color: MemoriaColors.forest },
  meta: { fontSize: 12.5, color: MemoriaColors.textSecondary, marginTop: 2 },
  dateText: { fontSize: 11.5, color: MemoriaColors.muted, marginTop: 8 },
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
    padding: 18,
  },
  modalCard: {
    maxHeight: '90%',
    backgroundColor: MemoriaColors.white,
    borderRadius: MemoriaRadius.lg,
    padding: 18,
    borderWidth: 1,
    borderColor: MemoriaColors.border,
  },
  modalTitle: { fontSize: 20, fontWeight: '800', color: MemoriaColors.forest },
  modalSub: { fontSize: 12, fontWeight: '700', color: MemoriaColors.goldDark, marginBottom: 12 },
  profilePhoto: { width: 88, height: 88, borderRadius: 44, marginBottom: 12 },
  detailRow: { fontSize: 13.5, color: MemoriaColors.text, marginBottom: 4 },
  bioBox: {
    backgroundColor: MemoriaColors.cream,
    padding: 10,
    borderRadius: MemoriaRadius.sm,
    fontSize: 13,
    color: MemoriaColors.textSecondary,
    marginVertical: 8,
  },
  sectionLabel: { fontSize: 13, fontWeight: '700', color: MemoriaColors.forest, marginBottom: 6 },
  mediaThumb: { width: 84, height: 84, borderRadius: MemoriaRadius.sm },
  mediaDoc: {
    width: 84,
    height: 84,
    borderRadius: MemoriaRadius.sm,
    backgroundColor: MemoriaColors.forestSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mediaDocText: { fontSize: 11, fontWeight: '700', color: MemoriaColors.forest },
});
