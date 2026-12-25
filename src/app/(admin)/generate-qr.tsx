import React, { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import QRCode from 'react-native-qrcode-svg';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import {
  requestPermissionsAsync as requestMediaPermission,
  saveToLibraryAsync,
} from 'expo-media-library';
import { Ionicons } from '@expo/vector-icons';
import { MemoriaColors, MemoriaRadius, MemoriaShadow } from '@/constants/colors';
import type { DeceasedRecord } from '@/types/database';
import { listDeceasedRecords } from '@/services/memorialService';
import { buildMemorialQrUri, regenerateQrToken } from '@/services/qrService';
import { PrivacyBadge } from '@/components/PrivacyBadge';
import { PrimaryButton } from '@/components/PrimaryButton';
import { EmptyState } from '@/components/EmptyState';

interface QrRef {
  toDataURL: (cb: (data: string) => void) => void;
}

export default function GenerateQrScreen() {
  const { recordId: rawRecordId } = useLocalSearchParams<{ recordId?: string }>();
  const paramRecordId = Array.isArray(rawRecordId) ? rawRecordId[0] : rawRecordId;

  const [records, setRecords] = useState<DeceasedRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [regenerating, setRegenerating] = useState(false);
  const [exporting, setExporting] = useState(false);
  const qrRef = useRef<QrRef | null>(null);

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
  const qrPayload = selected ? buildMemorialQrUri(selected.qr_token) : '';

  const exportQrToFile = async (): Promise<string | null> => {
    if (Platform.OS === 'web') {
      Alert.alert(
        'Mobile Export',
        'Saving or sharing QR PNG files is supported on iOS and Android devices.'
      );
      return null;
    }
    if (!qrRef.current || !selected) return null;

    return new Promise((resolve) => {
      qrRef.current?.toDataURL(async (base64: string) => {
        try {
          const safeName = selected.full_name.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
          const dir = (FileSystem as unknown as { cacheDirectory?: string }).cacheDirectory ?? '';
          const fileUri = `${dir}memoriaqr-${safeName}.png`;
          await (
            FileSystem as unknown as {
              writeAsStringAsync: (uri: string, content: string, opts: { encoding: string }) => Promise<void>;
            }
          ).writeAsStringAsync(fileUri, base64, { encoding: 'base64' });
          resolve(fileUri);
        } catch {
          resolve(null);
        }
      });
    });
  };

  const getQrBase64 = (): Promise<string | null> => {
    return new Promise((resolve) => {
      if (!qrRef.current) {
        resolve(null);
        return;
      }
      qrRef.current.toDataURL((base64: string) => {
        resolve(base64 || null);
      });
    });
  };

  const handleSaveToGallery = async () => {
    if (!selected) return;
    if (Platform.OS === 'web') {
      setExporting(true);
      const base64 = await getQrBase64();
      setExporting(false);
      if (!base64) {
        window.alert('Unable to generate QR PNG image.');
        return;
      }
      const safeName = selected.full_name.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
      const link = document.createElement('a');
      link.href = `data:image/png;base64,${base64}`;
      link.download = `memoriaqr-${safeName}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return;
    }

    setExporting(true);
    try {
      const perm = await requestMediaPermission();
      if (!perm.granted) {
        Alert.alert('Permission Needed', 'Allow photo library access to save the QR image.');
        setExporting(false);
        return;
      }
      const fileUri = await exportQrToFile();
      if (!fileUri) {
        Alert.alert('Export Error', 'Unable to generate QR PNG image.');
        setExporting(false);
        return;
      }
      await saveToLibraryAsync(fileUri);
      Alert.alert('Saved', 'The memorial QR code has been saved to your photo gallery.');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not save QR code.');
    } finally {
      setExporting(false);
    }
  };

  const handleShareQr = async () => {
    if (!selected) return;
    if (Platform.OS === 'web') {
      if (typeof navigator !== 'undefined' && navigator.share) {
        try {
          await navigator.share({
            title: `MemoriaQR - ${selected.full_name}`,
            text: qrPayload,
          });
          return;
        } catch {
          // User cancelled or share failed; fall back to clipboard
        }
      }
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(qrPayload);
        window.alert(`QR payload copied to clipboard:\n${qrPayload}`);
      }
      return;
    }

    setExporting(true);
    try {
      const available = await Sharing.isAvailableAsync();
      const fileUri = await exportQrToFile();
      if (!available || !fileUri) {
        Alert.alert('Sharing Unavailable', 'QR sharing requires a supported mobile device.');
        setExporting(false);
        return;
      }
      await Sharing.shareAsync(fileUri, {
        mimeType: 'image/png',
        dialogTitle: `Share MemoriaQR for ${selected?.full_name}`,
      });
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not share QR code.');
    } finally {
      setExporting(false);
    }
  };

  const handleRegenerate = () => {
    if (!selected) return;
    Alert.alert(
      'Regenerate QR Token',
      'This creates a brand-new random token and invalidates any previously printed QR code for this memorial. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Regenerate',
          style: 'destructive',
          onPress: async () => {
            setRegenerating(true);
            const res = await regenerateQrToken(selected.id);
            setRegenerating(false);
            if (res.error) {
              Alert.alert('Error', res.error);
              return;
            }
            Alert.alert('Token Regenerated', 'A new unique QR token has been saved.');
            load();
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={MemoriaColors.forest} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.content}>
      <Text style={styles.title}>QR Code Generator</Text>
      <Text style={styles.subtitle}>
        QR codes contain only a secure random token—never private personal information.
      </Text>

      {records.length === 0 ? (
        <EmptyState
          icon="qr-code-outline"
          title="No memorial records found"
          message="Register a deceased record first to generate its unique QR code."
          action={
            <PrimaryButton
              label="Register Record"
              icon="add-circle-outline"
              onPress={() => router.push('/(admin)/add-record')}
            />
          }
        />
      ) : (
        <>
          <Text style={styles.pickerLabel}>Select Memorial Record</Text>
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
            <View style={[styles.qrCard, MemoriaShadow.card]}>
              <Text style={styles.memorialName}>{selected.full_name}</Text>
              <View style={styles.badgeWrap}>
                <PrivacyBadge privacy={selected.privacy} />
              </View>

              <View style={styles.qrFrame}>
                <QRCode
                  value={qrPayload}
                  size={210}
                  color={MemoriaColors.forest}
                  backgroundColor={MemoriaColors.white}
                  getRef={(ref) => {
                    qrRef.current = ref as unknown as QrRef;
                  }}
                />
              </View>

              <Text style={styles.uriLabel}>Encoded Payload (Token Only)</Text>
              <Text selectable style={styles.uriText}>
                {qrPayload}
              </Text>

              <View style={styles.btnStack}>
                <PrimaryButton
                  label="Open Memorial Page"
                  icon="open-outline"
                  onPress={() =>
                    router.push({
                      pathname: '/memorial/[token]',
                      params: { token: selected.qr_token },
                    })
                  }
                />
                <View style={styles.rowBtns}>
                  <PrimaryButton
                    label="Save PNG"
                    icon="download-outline"
                    variant="gold"
                    compact
                    loading={exporting}
                    onPress={handleSaveToGallery}
                    style={{ flex: 1 }}
                  />
                  <PrimaryButton
                    label="Share QR"
                    icon="share-social-outline"
                    variant="outline"
                    compact
                    loading={exporting}
                    onPress={handleShareQr}
                    style={{ flex: 1 }}
                  />
                </View>
                <PrimaryButton
                  label="Regenerate Unique Token"
                  icon="refresh-outline"
                  variant="ghost"
                  compact
                  loading={regenerating}
                  onPress={handleRegenerate}
                />
              </View>
            </View>
          ) : null}

          <View style={styles.noteBox}>
            <Ionicons name="information-circle-outline" size={18} color={MemoriaColors.forest} />
            <Text style={styles.noteText}>
              Physical lapida engraving and QR printing are outside the scope of MemoriaQR. Export
              the PNG to provide to your chosen engraver or memorial marker provider.
            </Text>
          </View>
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
  subtitle: { fontSize: 13.5, color: MemoriaColors.muted, marginTop: 4, marginBottom: 16 },
  pickerLabel: { fontSize: 13, fontWeight: '700', color: MemoriaColors.forest, marginBottom: 8 },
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
  qrCard: {
    backgroundColor: MemoriaColors.white,
    borderRadius: MemoriaRadius.lg,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: MemoriaColors.border,
  },
  memorialName: { fontSize: 20, fontWeight: '800', color: MemoriaColors.forest, textAlign: 'center' },
  badgeWrap: { marginTop: 6, marginBottom: 16 },
  qrFrame: {
    padding: 18,
    borderRadius: MemoriaRadius.md,
    backgroundColor: MemoriaColors.white,
    borderWidth: 2,
    borderColor: MemoriaColors.gold,
    marginBottom: 14,
  },
  uriLabel: { fontSize: 11.5, fontWeight: '700', color: MemoriaColors.muted, textTransform: 'uppercase' },
  uriText: {
    marginTop: 4,
    fontSize: 12,
    color: MemoriaColors.textSecondary,
    textAlign: 'center',
    marginBottom: 18,
  },
  btnStack: { width: '100%', gap: 10 },
  rowBtns: { flexDirection: 'row', gap: 10 },
  noteBox: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: MemoriaColors.forestSoft,
    borderRadius: MemoriaRadius.md,
    padding: 12,
    marginTop: 16,
  },
  noteText: { flex: 1, fontSize: 12.5, color: MemoriaColors.forest, lineHeight: 18 },
});
