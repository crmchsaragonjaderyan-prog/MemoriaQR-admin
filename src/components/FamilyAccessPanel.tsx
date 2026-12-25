import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MemoriaColors, MemoriaRadius, MemoriaShadow } from '@/constants/colors';
import type { FamilyAccessMember } from '@/types/database';
import {
  grantFamilyAccessByEmail,
  listFamilyAccess,
  revokeFamilyAccess,
} from '@/services/memorialService';
import { FormInput } from './FormInput';
import { PrimaryButton } from './PrimaryButton';

interface FamilyAccessPanelProps {
  deceasedId: string;
  memorialName: string;
}

export function FamilyAccessPanel({ deceasedId, memorialName }: FamilyAccessPanelProps) {
  const [members, setMembers] = useState<FamilyAccessMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [revokeTarget, setRevokeTarget] = useState<FamilyAccessMember | null>(null);
  const [revoking, setRevoking] = useState(false);
  const [email, setEmail] = useState('');
  const [relationship, setRelationship] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await listFamilyAccess(deceasedId);
    if (res.error) setError(res.error);
    else {
      setError(null);
      setMembers(res.data);
    }
    setLoading(false);
  }, [deceasedId]);

  useEffect(() => {
    let active = true;
    (async () => {
      const res = await listFamilyAccess(deceasedId);
      if (!active) return;
      if (res.error) setError(res.error);
      else {
        setError(null);
        setMembers(res.data);
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [deceasedId]);

  const handleGrant = async () => {
    const trimmed = email.trim().toLowerCase();
    if (!trimmed || !trimmed.includes('@')) {
      setError('Please enter a valid registered email address.');
      return;
    }
    setSubmitting(true);
    setError(null);
    const res = await grantFamilyAccessByEmail(deceasedId, trimmed, relationship);
    setSubmitting(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    setEmail('');
    setRelationship('');
    Alert.alert('Access Granted', `${trimmed} now has authorized access to ${memorialName}.`);
    load();
  };

  const performRevoke = async () => {
    if (!revokeTarget) return;
    setRevoking(true);
    const res = await revokeFamilyAccess(revokeTarget.id);
    setRevoking(false);
    setRevokeTarget(null);
    if (res.error) Alert.alert('Error', res.error);
    else load();
  };

  const handleRevoke = (member: FamilyAccessMember) => {
    setRevokeTarget(member);
  };

  return (
    <View style={styles.container}>
      <View style={[styles.formCard, MemoriaShadow.subtle]}>
        <Text style={styles.sectionTitle}>Grant Family Access</Text>
        <Text style={styles.helper}>
          Enter the email address of an already-registered MemoriaQR family account.
        </Text>
        <FormInput
          label="Family Member Email"
          placeholder="relative@example.com"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          required
        />
        <FormInput
          label="Relationship (optional)"
          placeholder="e.g., Daughter, Son, Spouse, Sibling"
          value={relationship}
          onChangeText={setRelationship}
        />
        {error ? <Text style={styles.errorText}>{error}</Text> : null}
        <PrimaryButton
          label="Grant Access"
          icon="person-add-outline"
          loading={submitting}
          onPress={handleGrant}
        />
      </View>

      <Text style={styles.listHeader}>Authorized Family Members ({members.length})</Text>
      {loading ? (
        <ActivityIndicator color={MemoriaColors.forest} style={{ marginVertical: 16 }} />
      ) : members.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>No family members have been assigned yet.</Text>
        </View>
      ) : (
        members.map((m) => (
          <View key={m.id} style={[styles.memberCard, MemoriaShadow.subtle]}>
            <View style={styles.avatar}>
              <Ionicons name="person" size={18} color={MemoriaColors.forest} />
            </View>
            <View style={styles.memberBody}>
              <Text style={styles.memberName}>{m.full_name || 'Family Member'}</Text>
              <Text style={styles.memberEmail}>{m.email ?? 'Registered user'}</Text>
              {m.relationship ? (
                <Text style={styles.memberRel}>{m.relationship}</Text>
              ) : null}
            </View>
            <TouchableOpacity
              onPress={() => handleRevoke(m)}
              style={styles.revokeBtn}
              accessibilityLabel="Revoke access">
              <Ionicons name="trash-outline" size={18} color={MemoriaColors.danger} />
            </TouchableOpacity>
          </View>
        ))
      )}

      <Modal
        visible={Boolean(revokeTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!revoking) setRevokeTarget(null);
        }}>
        <View
          style={{
            flex: 1,
            backgroundColor: MemoriaColors.overlay,
            justifyContent: 'center',
            padding: 24,
          }}>
          <View
            style={[
              {
                backgroundColor: MemoriaColors.white,
                borderRadius: MemoriaRadius.lg,
                padding: 20,
                borderWidth: 1,
                borderColor: MemoriaColors.border,
              },
              MemoriaShadow.card,
            ]}>
            <Text style={{ fontSize: 18, fontWeight: '800', color: MemoriaColors.danger, marginBottom: 8 }}>
              Revoke Access
            </Text>
            <Text style={{ fontSize: 13.5, color: MemoriaColors.textSecondary, lineHeight: 20, marginBottom: 18 }}>
              Remove {revokeTarget?.full_name || revokeTarget?.email}&apos;s access to {memorialName}?
            </Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity
                disabled={revoking}
                onPress={() => setRevokeTarget(null)}
                style={{
                  flex: 1,
                  paddingVertical: 12,
                  borderRadius: MemoriaRadius.md,
                  borderWidth: 1,
                  borderColor: MemoriaColors.border,
                  alignItems: 'center',
                }}>
                <Text style={{ fontWeight: '700', color: MemoriaColors.text }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={revoking}
                onPress={performRevoke}
                style={{
                  flex: 1,
                  paddingVertical: 12,
                  borderRadius: MemoriaRadius.md,
                  backgroundColor: MemoriaColors.danger,
                  alignItems: 'center',
                }}>
                <Text style={{ fontWeight: '700', color: MemoriaColors.white }}>
                  {revoking ? 'Revoking...' : 'Revoke'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  formCard: {
    backgroundColor: MemoriaColors.white,
    borderRadius: MemoriaRadius.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: MemoriaColors.border,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: MemoriaColors.forest,
  },
  helper: {
    marginTop: 4,
    marginBottom: 12,
    fontSize: 12.5,
    color: MemoriaColors.muted,
    lineHeight: 18,
  },
  errorText: {
    color: MemoriaColors.danger,
    fontSize: 13,
    marginBottom: 10,
  },
  listHeader: {
    fontSize: 14,
    fontWeight: '700',
    color: MemoriaColors.forest,
    marginTop: 4,
  },
  emptyBox: {
    backgroundColor: MemoriaColors.white,
    borderRadius: MemoriaRadius.md,
    padding: 18,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: MemoriaColors.border,
  },
  emptyText: {
    color: MemoriaColors.muted,
    fontSize: 13.5,
  },
  memberCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: MemoriaColors.white,
    borderRadius: MemoriaRadius.md,
    padding: 12,
    borderWidth: 1,
    borderColor: MemoriaColors.border,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: MemoriaColors.forestSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  memberBody: {
    flex: 1,
  },
  memberName: {
    fontSize: 14.5,
    fontWeight: '700',
    color: MemoriaColors.forest,
  },
  memberEmail: {
    fontSize: 12.5,
    color: MemoriaColors.muted,
  },
  memberRel: {
    fontSize: 12,
    color: MemoriaColors.goldDark,
    fontWeight: '600',
    marginTop: 2,
  },
  revokeBtn: {
    padding: 8,
    backgroundColor: MemoriaColors.dangerSoft,
    borderRadius: MemoriaRadius.sm,
  },
});
