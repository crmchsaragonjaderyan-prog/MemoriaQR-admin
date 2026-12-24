import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { MemoriaColors, MemoriaRadius, MemoriaShadow } from '@/constants/colors';
import { PrimaryButton } from '@/components/PrimaryButton';
import { FormInput } from '@/components/FormInput';
import { extractTokenFromQr } from '@/services/qrService';
import { checkMemorialStatus } from '@/services/memorialService';

export default function ScannerScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [checking, setChecking] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [manualInput, setManualInput] = useState('');

  const handleResolvedPayload = async (rawValue: string) => {
    setScanError(null);
    const token = extractTokenFromQr(rawValue);
    if (!token) {
      setScanError(
        'This QR code is not a valid MemoriaQR code. Please scan the lapida QR code provided by the cemetery.'
      );
      setScanned(false);
      return;
    }

    setChecking(true);
    const status = await checkMemorialStatus(token);
    setChecking(false);

    if (!status.exists) {
      setScanError(
        'No memorial record was found for this QR code. It may be invalid, removed, or restricted.'
      );
      setScanned(false);
      return;
    }

    router.push({ pathname: '/memorial/[token]', params: { token } });
    // Reset scanner after navigation so returning works smoothly
    setTimeout(() => setScanned(false), 1200);
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Text style={styles.heading}>Scan a Lapida QR Code</Text>
        <Text style={styles.subheading}>
          Point your camera at the MemoriaQR plaque to open the digital memorial page.
        </Text>

        <View style={[styles.cameraBox, MemoriaShadow.card]}>
          {!permission ? (
            <ActivityIndicator size="large" color={MemoriaColors.gold} />
          ) : !permission.granted ? (
            <View style={styles.permissionBox}>
              <Ionicons name="camera-outline" size={44} color={MemoriaColors.gold} />
              <Text style={styles.permissionTitle}>Camera Permission Needed</Text>
              <Text style={styles.permissionText}>
                Grant camera access to scan memorial QR codes directly.
              </Text>
              <PrimaryButton
                label="Allow Camera"
                icon="camera"
                variant="gold"
                onPress={requestPermission}
              />
            </View>
          ) : Platform.OS === 'web' ? (
            <View style={styles.permissionBox}>
              <Ionicons name="phone-portrait-outline" size={42} color={MemoriaColors.gold} />
              <Text style={styles.permissionTitle}>Use Mobile Camera or Enter Token</Text>
              <Text style={styles.permissionText}>
                Camera QR scanning is designed for iOS and Android devices. You can also paste a
                memorial QR link or token below.
              </Text>
            </View>
          ) : (
            <View style={styles.cameraWrap}>
              <CameraView
                style={StyleSheet.absoluteFill}
                facing="back"
                barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                onBarcodeScanned={
                  scanned || checking
                    ? undefined
                    : (result) => {
                        setScanned(true);
                        handleResolvedPayload(result.data);
                      }
                }
              />
              <View style={styles.reticleOverlay}>
                <View style={styles.reticle} />
              </View>
            </View>
          )}
        </View>

        {checking ? (
          <View style={styles.statusBanner}>
            <ActivityIndicator color={MemoriaColors.forest} size="small" />
            <Text style={styles.statusText}>Verifying memorial QR code...</Text>
          </View>
        ) : null}

        {scanError ? (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle" size={18} color={MemoriaColors.danger} />
            <Text style={styles.errorText}>{scanError}</Text>
          </View>
        ) : null}

        {scanned && !checking ? (
          <PrimaryButton
            label="Scan Again"
            icon="refresh"
            variant="outline"
            onPress={() => {
              setScanned(false);
              setScanError(null);
            }}
            style={{ marginBottom: 16 }}
          />
        ) : null}

        <View style={[styles.manualCard, MemoriaShadow.subtle]}>
          <Text style={styles.manualTitle}>Enter QR Token Manually</Text>
          <FormInput
            label="Memorial Token or URI"
            placeholder="memoriaqr://memorial/..."
            value={manualInput}
            onChangeText={setManualInput}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <PrimaryButton
            label="Open Memorial"
            icon="open-outline"
            variant="forest"
            loading={checking}
            onPress={() => handleResolvedPayload(manualInput)}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: MemoriaColors.cream,
  },
  scroll: {
    padding: 20,
    paddingBottom: 36,
  },
  heading: {
    fontSize: 22,
    fontWeight: '800',
    color: MemoriaColors.forest,
  },
  subheading: {
    marginTop: 4,
    marginBottom: 16,
    fontSize: 13.5,
    color: MemoriaColors.muted,
    lineHeight: 20,
  },
  cameraBox: {
    height: 310,
    borderRadius: MemoriaRadius.lg,
    overflow: 'hidden',
    backgroundColor: MemoriaColors.forestDark,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 2,
    borderColor: MemoriaColors.gold,
  },
  cameraWrap: {
    width: '100%',
    height: '100%',
  },
  reticleOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  reticle: {
    width: 210,
    height: 210,
    borderWidth: 3,
    borderColor: MemoriaColors.gold,
    borderRadius: 18,
    backgroundColor: 'transparent',
  },
  permissionBox: {
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  permissionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: MemoriaColors.cream,
    textAlign: 'center',
  },
  permissionText: {
    fontSize: 13,
    color: '#D7D2C3',
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 6,
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: MemoriaColors.forestSoft,
    padding: 12,
    borderRadius: MemoriaRadius.md,
    marginBottom: 12,
  },
  statusText: {
    color: MemoriaColors.forest,
    fontWeight: '600',
    fontSize: 13.5,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: MemoriaColors.dangerSoft,
    padding: 12,
    borderRadius: MemoriaRadius.md,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E5B8B8',
  },
  errorText: {
    flex: 1,
    color: MemoriaColors.danger,
    fontSize: 13,
    lineHeight: 18,
  },
  manualCard: {
    backgroundColor: MemoriaColors.white,
    borderRadius: MemoriaRadius.lg,
    padding: 18,
    borderWidth: 1,
    borderColor: MemoriaColors.border,
  },
  manualTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: MemoriaColors.forest,
    marginBottom: 10,
  },
});
