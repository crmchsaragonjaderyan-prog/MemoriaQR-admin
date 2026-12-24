import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { MemoriaColors, MemoriaRadius, MemoriaShadow } from '@/constants/colors';
import { useAuth } from '@/context/AuthContext';
import { updateProfileName } from '../../../lib/auth';
import { getCemetery, updateCemetery } from '@/services/memorialService';
import { FormInput } from '@/components/FormInput';
import { PrimaryButton } from '@/components/PrimaryButton';

export default function AdminProfileScreen() {
  const { user, profile, refreshProfile, signOut } = useAuth();
  const [fullNameDraft, setFullNameDraft] = useState<string | null>(null);
  const fullName = fullNameDraft ?? profile?.full_name ?? '';
  const [savingProfile, setSavingProfile] = useState(false);

  const [cemeteryName, setCemeteryName] = useState('');
  const [cemeteryAddress, setCemeteryAddress] = useState('');
  const [cemeteryDesc, setCemeteryDesc] = useState('');
  const [cemeteryContact, setCemeteryContact] = useState('');
  const [savingCemetery, setSavingCemetery] = useState(false);

  useEffect(() => {
    (async () => {
      const res = await getCemetery();
      if (res.data) {
        setCemeteryName(res.data.name);
        setCemeteryAddress(res.data.address ?? '');
        setCemeteryDesc(res.data.description ?? '');
        setCemeteryContact(res.data.contact_info ?? '');
      }
    })();
  }, []);

  const handleSaveProfile = async () => {
    if (!user?.id) return;
    setSavingProfile(true);
    const res = await updateProfileName(user.id, fullName);
    setSavingProfile(false);
    if (res.error) Alert.alert('Error', res.error);
    else {
      await refreshProfile();
      Alert.alert('Saved', 'Your profile name has been updated.');
    }
  };

  const handleSaveCemetery = async () => {
    if (!cemeteryName.trim()) {
      Alert.alert('Validation', 'Cemetery name is required.');
      return;
    }
    setSavingCemetery(true);
    const res = await updateCemetery({
      name: cemeteryName,
      address: cemeteryAddress || null,
      description: cemeteryDesc || null,
      contact_info: cemeteryContact || null,
    });
    setSavingCemetery(false);
    if (res.error) Alert.alert('Error', res.error);
    else Alert.alert('Saved', 'Cemetery information updated.');
  };

  const handleSignOut = async () => {
    await signOut();
    router.replace('/');
  };

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={[styles.badgeCard, MemoriaShadow.card]}>
        <View style={styles.avatar}>
          <Ionicons name="shield-checkmark" size={30} color={MemoriaColors.gold} />
        </View>
        <Text style={styles.name}>{profile?.full_name || 'Administrator'}</Text>
        <Text style={styles.email}>{profile?.email ?? user?.email}</Text>
        <View style={styles.rolePill}>
          <Text style={styles.roleText}>Cemetery Staff / Admin</Text>
        </View>
      </View>

      <View style={[styles.card, MemoriaShadow.subtle]}>
        <Text style={styles.sectionTitle}>My Profile</Text>
        <FormInput
          label="Full Name"
          value={fullName}
          onChangeText={setFullNameDraft}
          required
        />
        <PrimaryButton
          label="Update Name"
          loading={savingProfile}
          onPress={handleSaveProfile}
        />
      </View>

      <View style={[styles.card, MemoriaShadow.subtle]}>
        <Text style={styles.sectionTitle}>Registered Cemetery Information</Text>
        <Text style={styles.helper}>
          MemoriaQR is scoped to one registered cemetery (enforced by database constraint).
        </Text>
        <FormInput
          label="Cemetery Name"
          value={cemeteryName}
          onChangeText={setCemeteryName}
          required
        />
        <FormInput
          label="Address"
          value={cemeteryAddress}
          onChangeText={setCemeteryAddress}
          placeholder="Street, City, Province"
        />
        <FormInput
          label="Contact Info (optional)"
          value={cemeteryContact}
          onChangeText={setCemeteryContact}
          placeholder="Office phone or email"
        />
        <FormInput
          label="Description (optional)"
          value={cemeteryDesc}
          onChangeText={setCemeteryDesc}
          multiline
        />
        <PrimaryButton
          label="Save Cemetery Details"
          variant="gold"
          loading={savingCemetery}
          onPress={handleSaveCemetery}
        />
      </View>

      <PrimaryButton
        label="Sign Out"
        icon="log-out-outline"
        variant="danger"
        onPress={handleSignOut}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: MemoriaColors.cream },
  content: { padding: 16, paddingBottom: 40, gap: 14 },
  badgeCard: {
    backgroundColor: MemoriaColors.forest,
    borderRadius: MemoriaRadius.lg,
    padding: 20,
    alignItems: 'center',
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: MemoriaColors.forestDark,
    borderWidth: 2,
    borderColor: MemoriaColors.gold,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  name: { fontSize: 20, fontWeight: '800', color: MemoriaColors.white },
  email: { fontSize: 13, color: '#D3DDD7', marginTop: 2 },
  rolePill: {
    marginTop: 10,
    backgroundColor: MemoriaColors.gold,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: MemoriaRadius.pill,
  },
  roleText: { fontSize: 11.5, fontWeight: '700', color: MemoriaColors.white },
  card: {
    backgroundColor: MemoriaColors.white,
    borderRadius: MemoriaRadius.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: MemoriaColors.border,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: MemoriaColors.forest, marginBottom: 6 },
  helper: { fontSize: 12.5, color: MemoriaColors.muted, marginBottom: 12, lineHeight: 18 },
});
