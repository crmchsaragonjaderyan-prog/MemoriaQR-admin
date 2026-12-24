import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { MemoriaColors, MemoriaRadius, MemoriaShadow } from '@/constants/colors';
import { useAuth } from '@/context/AuthContext';
import type { MemorialPrivacy } from '@/types/database';
import {
  createDeceasedRecord,
  getDeceasedById,
  updateDeceasedRecord,
} from '@/services/memorialService';
import { pickMediaAsset, uploadMemorialMedia, uploadProfilePhoto } from '@/services/mediaService';
import { checkDuplicateDeceasedOrGrave } from '@/services/adminService';
import { isValidIsoDate } from '@/utils/dates';
import { FormInput } from '@/components/FormInput';
import { PrimaryButton } from '@/components/PrimaryButton';
import { supabase } from '../../../lib/supabase';

const PRIVACY_OPTIONS: { key: MemorialPrivacy; label: string; desc: string }[] = [
  { key: 'public', label: 'Public', desc: 'Anyone who scans the QR code can view this memorial.' },
  {
    key: 'family_only',
    label: 'Family Only',
    desc: 'Only admins and assigned family members can view this memorial.',
  },
  {
    key: 'pin_protected',
    label: 'PIN Protected',
    desc: 'Visitors must enter a server-verified PIN before viewing content.',
  },
];

export default function AddEditRecordScreen() {
  const { editId: rawEditId } = useLocalSearchParams<{ editId?: string }>();
  const editId = Array.isArray(rawEditId) ? rawEditId[0] : rawEditId;
  const { user } = useAuth();

  const [loading, setLoading] = useState(Boolean(editId));
  const [saving, setSaving] = useState(false);

  const [fullName, setFullName] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [deathDate, setDeathDate] = useState('');
  const [plotLocation, setPlotLocation] = useState('');
  const [familyInfo, setFamilyInfo] = useState('');
  const [biography, setBiography] = useState('');
  const [privacy, setPrivacy] = useState<MemorialPrivacy>('public');
  const [previousPrivacy, setPreviousPrivacy] = useState<MemorialPrivacy>('public');
  const [pin, setPin] = useState('');
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [pickedPhoto, setPickedPhoto] =
    useState<Awaited<ReturnType<typeof pickMediaAsset>>['asset']>(null);
  const [existingPhotoPath, setExistingPhotoPath] = useState<string | null>(null);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!editId) {
        if (!active) return;
        setFullName('');
        setBirthDate('');
        setDeathDate('');
        setPlotLocation('');
        setFamilyInfo('');
        setBiography('');
        setPrivacy('public');
        setPreviousPrivacy('public');
        setPin('');
        setPhotoPreview(null);
        setPickedPhoto(null);
        setExistingPhotoPath(null);
        setLoading(false);
        return;
      }
      setLoading(true);
      const res = await getDeceasedById(editId);
      if (!active) return;
      if (res.data) {
        setFullName(res.data.full_name);
        setBirthDate(res.data.birth_date ?? '');
        setDeathDate(res.data.death_date ?? '');
        setPlotLocation(res.data.plot_location ?? '');
        setFamilyInfo(res.data.family_information ?? '');
        setBiography(res.data.biography ?? '');
        setPrivacy(res.data.privacy);
        setPreviousPrivacy(res.data.privacy);
        setExistingPhotoPath(res.data.profile_photo);
        setPhotoPreview(res.data.profile_photo_signed_url ?? null);
      } else {
        Alert.alert('Not Found', res.error ?? 'Could not load record.');
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [editId]);

  const handleChoosePhoto = async () => {
    const res = await pickMediaAsset('photo');
    if (res.error) {
      Alert.alert('Photo Error', res.error);
      return;
    }
    if (res.asset) {
      setPickedPhoto(res.asset);
      setPhotoPreview(res.asset.uri);
    }
  };

  const handleUploadGalleryMedia = async () => {
    if (!editId || !user?.id) return;
    const res = await pickMediaAsset('both');
    if (res.error) {
      Alert.alert('Media Error', res.error);
      return;
    }
    if (!res.asset) return;

    setUploadingMedia(true);
    const uploaded = await uploadMemorialMedia(editId, res.asset, '', user.id, {
      status: 'approved',
    });
    setUploadingMedia(false);

    if (uploaded.error) {
      Alert.alert('Upload Failed', uploaded.error);
      return;
    }
    Alert.alert('Uploaded', 'Photo or video has been added to the memorial gallery.');
  };

  const handleSave = async () => {
    setError(null);
    if (!fullName.trim()) {
      setError('Full name is required.');
      return;
    }
    if (birthDate.trim() && !isValidIsoDate(birthDate.trim())) {
      setError('Birth date must be in YYYY-MM-DD format.');
      return;
    }
    if (deathDate.trim() && !isValidIsoDate(deathDate.trim())) {
      setError('Date of death must be in YYYY-MM-DD format.');
      return;
    }
    if (birthDate.trim() && deathDate.trim() && deathDate.trim() < birthDate.trim()) {
      setError('Date of death cannot be earlier than birth date.');
      return;
    }
    if (
      privacy === 'pin_protected' &&
      (!editId || previousPrivacy !== 'pin_protected' || pin.trim().length > 0) &&
      !/^\d{4,8}$/.test(pin.trim())
    ) {
      setError('PIN must be 4 to 8 digits.');
      return;
    }
    if (!user?.id) {
      setError('Please sign in again.');
      return;
    }

    setSaving(true);
    const dupCheck = await checkDuplicateDeceasedOrGrave({
      fullName,
      deathDate: deathDate.trim() || null,
      plotLocation: plotLocation.trim() || null,
      excludeId: editId,
    });
    if (dupCheck.duplicateMessage) {
      setSaving(false);
      setError(dupCheck.duplicateMessage);
      return;
    }

    const payload = {
      full_name: fullName,
      birth_date: birthDate.trim() || null,
      death_date: deathDate.trim() || null,
      plot_location: plotLocation.trim() || null,
      family_information: familyInfo.trim() || null,
      biography: biography.trim() || null,
      privacy,
      pin: pin.trim() || undefined,
      profile_photo: editId ? existingPhotoPath : null,
    };

    const result = editId
      ? await updateDeceasedRecord(editId, payload, previousPrivacy)
      : await createDeceasedRecord(payload, user.id);

    if (result.error || !result.record) {
      setSaving(false);
      setError(result.error ?? 'Could not save deceased record.');
      return;
    }

    // Upload profile photo after record exists so path is <deceased_id>/profile-...
    if (pickedPhoto) {
      const uploaded = await uploadProfilePhoto(result.record.id, pickedPhoto);
      if (uploaded.error) {
        Alert.alert('Photo Upload Warning', `Record saved, but photo failed: ${uploaded.error}`);
      } else if (uploaded.path) {
        await supabase
          .from('deceased')
          .update({ profile_photo: uploaded.path })
          .eq('id', result.record.id);
      }
    }

    setSaving(false);

    const savedId = result.record.id;
    const summaryMsg = result.pinWarning
      ? result.pinWarning
      : editId
        ? 'Memorial record updated successfully.'
        : 'Deceased record registered with a unique QR token.';

    Alert.alert(editId ? 'Record Updated' : 'Record Registered', summaryMsg, [
      {
        text: 'Generate QR',
        onPress: () =>
          router.replace({ pathname: '/(admin)/generate-qr', params: { recordId: savedId } }),
      },
      { text: 'View Records', onPress: () => router.replace('/(admin)/records') },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={MemoriaColors.forest} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>
          {editId ? 'Edit Memorial Record' : 'Register Deceased Record'}
        </Text>
        <Text style={styles.subtitle}>
          Every record automatically receives a cryptographically unique QR token.
        </Text>

        <TouchableOpacity style={styles.photoPicker} onPress={handleChoosePhoto}>
          {photoPreview ? (
            <Image source={{ uri: photoPreview }} style={styles.photoImg} />
          ) : (
            <View style={styles.photoPlaceholder}>
              <Ionicons name="camera-outline" size={28} color={MemoriaColors.gold} />
              <Text style={styles.photoText}>Select Profile Photo</Text>
            </View>
          )}
        </TouchableOpacity>

        <View style={[styles.card, MemoriaShadow.card]}>
          <FormInput
            label="Full Name"
            placeholder="e.g., Maria Santos Reyes"
            value={fullName}
            onChangeText={setFullName}
            required
          />
          <FormInput
            label="Birth Date (YYYY-MM-DD)"
            placeholder="1948-03-21"
            value={birthDate}
            onChangeText={setBirthDate}
            autoCapitalize="none"
          />
          <FormInput
            label="Date of Death (YYYY-MM-DD)"
            placeholder="2024-11-02"
            value={deathDate}
            onChangeText={setDeathDate}
            autoCapitalize="none"
          />
          <FormInput
            label="Plot / Niche Location (optional)"
            placeholder="e.g., Block B, Lot 14"
            value={plotLocation}
            onChangeText={setPlotLocation}
          />
          <FormInput
            label="Family Information"
            placeholder="Beloved spouse, children, grandchildren..."
            value={familyInfo}
            onChangeText={setFamilyInfo}
            multiline
          />
          <FormInput
            label="Biography"
            placeholder="Write a respectful summary of their life and legacy..."
            value={biography}
            onChangeText={setBiography}
            multiline
          />

          <Text style={styles.privacyHeader}>Memorial Privacy</Text>
          {PRIVACY_OPTIONS.map((opt) => {
            const active = privacy === opt.key;
            return (
              <TouchableOpacity
                key={opt.key}
                activeOpacity={0.85}
                onPress={() => setPrivacy(opt.key)}
                style={[styles.privacyOption, active && styles.privacyOptionActive]}>
                <Ionicons
                  name={active ? 'radio-button-on' : 'radio-button-off'}
                  size={20}
                  color={active ? MemoriaColors.forest : MemoriaColors.muted}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.privacyLabel}>{opt.label}</Text>
                  <Text style={styles.privacyDesc}>{opt.desc}</Text>
                </View>
              </TouchableOpacity>
            );
          })}

          {privacy === 'pin_protected' ? (
            <View style={{ marginTop: 10 }}>
              <FormInput
                label={
                  editId && previousPrivacy === 'pin_protected'
                    ? 'New Memorial PIN (leave blank to keep current)'
                    : 'Memorial PIN (4–8 digits)'
                }
                placeholder="e.g., 1948"
                value={pin}
                onChangeText={setPin}
                keyboardType="number-pad"
                maxLength={8}
                isPassword
                helper="PIN is hashed securely on the server via PBKDF2-SHA256 before storage."
                required={!editId || previousPrivacy !== 'pin_protected'}
              />
            </View>
          ) : null}

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <PrimaryButton
            label={editId ? 'Save Changes' : 'Register & Generate QR'}
            icon={editId ? 'save-outline' : 'qr-code-outline'}
            loading={saving}
            onPress={handleSave}
          />

          {editId ? (
            <PrimaryButton
              label="Upload Memorial Photo / Video"
              icon="images-outline"
              variant="gold"
              loading={uploadingMedia}
              onPress={handleUploadGalleryMedia}
              style={{ marginTop: 10 }}
            />
          ) : null}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: MemoriaColors.cream },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: MemoriaColors.cream },
  content: { padding: 16, paddingBottom: 44 },
  title: { fontSize: 22, fontWeight: '800', color: MemoriaColors.forest },
  subtitle: { fontSize: 13.5, color: MemoriaColors.muted, marginTop: 4, marginBottom: 16 },
  photoPicker: { alignSelf: 'center', marginBottom: 16 },
  photoImg: {
    width: 112,
    height: 112,
    borderRadius: 56,
    borderWidth: 3,
    borderColor: MemoriaColors.gold,
  },
  photoPlaceholder: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: MemoriaColors.white,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: MemoriaColors.gold,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
  },
  photoText: { fontSize: 11, fontWeight: '600', color: MemoriaColors.forest, textAlign: 'center', marginTop: 4 },
  card: {
    backgroundColor: MemoriaColors.white,
    borderRadius: MemoriaRadius.lg,
    padding: 18,
    borderWidth: 1,
    borderColor: MemoriaColors.border,
  },
  privacyHeader: {
    fontSize: 14,
    fontWeight: '700',
    color: MemoriaColors.forest,
    marginBottom: 8,
    marginTop: 4,
  },
  privacyOption: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: MemoriaRadius.md,
    borderWidth: 1,
    borderColor: MemoriaColors.border,
    marginBottom: 8,
    backgroundColor: MemoriaColors.cream,
  },
  privacyOptionActive: {
    borderColor: MemoriaColors.forest,
    backgroundColor: MemoriaColors.forestSoft,
  },
  privacyLabel: { fontSize: 14, fontWeight: '700', color: MemoriaColors.forest },
  privacyDesc: { fontSize: 12, color: MemoriaColors.textSecondary, marginTop: 2, lineHeight: 17 },
  errorText: { color: MemoriaColors.danger, fontSize: 13, marginVertical: 10 },
});
