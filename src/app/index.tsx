import React, { useEffect } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { MemoriaLogo } from '@/components/MemoriaLogo';
import { PrimaryButton } from '@/components/PrimaryButton';
import {
  MEMORIA_APP_NAME,
  MEMORIA_TAGLINE,
  MemoriaColors,
  MemoriaRadius,
  MemoriaShadow,
} from '@/constants/colors';
import { useAuth } from '@/context/AuthContext';

export default function AdminWelcomeScreen() {
  const { user, role, loading, signOut } = useAuth();

  useEffect(() => {
    if (!loading && user && role) {
      if (role === 'admin') {
        router.replace('/(admin)/dashboard');
      } else {
        signOut();
      }
    }
  }, [loading, role, signOut, user]);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <View style={styles.logoFrame}>
            <MemoriaLogo size={140} />
          </View>
          <Text style={styles.brand}>{MEMORIA_APP_NAME} Admin</Text>
          <Text style={styles.tagline}>{MEMORIA_TAGLINE}</Text>
          <View style={styles.divider} />
          <Text style={styles.description}>
            Cemetery Administrator Portal for managing official deceased records, grave
            assignments, unique QR codes, and family memorial access.
          </Text>
        </View>

        <View style={[styles.actionsCard, MemoriaShadow.card]}>
          <PrimaryButton
            label="Administrator Sign In"
            icon="log-in-outline"
            variant="forest"
            onPress={() => router.push('/(auth)/login')}
          />
        </View>

        <View style={styles.workflow}>
          <Text style={styles.workflowTitle}>Administrator Capabilities</Text>
          <View style={styles.stepRow}>
            {[
              { icon: 'documents', label: 'Deceased Records' },
              { icon: 'qr-code', label: 'Generate QR' },
              { icon: 'people', label: 'Family Access' },
              { icon: 'shield-checkmark', label: 'Verified Admin' },
            ].map((step) => (
              <View key={step.label} style={styles.stepItem}>
                <View style={styles.stepIcon}>
                  <Ionicons
                    name={step.icon as keyof typeof Ionicons.glyphMap}
                    size={18}
                    color={MemoriaColors.forest}
                  />
                </View>
                <Text style={styles.stepLabel}>{step.label}</Text>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: MemoriaColors.cream,
  },
  scroll: {
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 36,
    justifyContent: 'center',
  },
  hero: {
    alignItems: 'center',
    marginBottom: 28,
  },
  logoFrame: {
    padding: 12,
    borderRadius: 90,
    backgroundColor: MemoriaColors.white,
    borderWidth: 1,
    borderColor: MemoriaColors.border,
    marginBottom: 18,
    ...MemoriaShadow.card,
  },
  brand: {
    fontSize: 32,
    fontWeight: '800',
    color: MemoriaColors.forest,
    letterSpacing: 0.5,
  },
  tagline: {
    marginTop: 8,
    fontSize: 15,
    fontWeight: '600',
    color: MemoriaColors.goldDark,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  divider: {
    width: 64,
    height: 2,
    backgroundColor: MemoriaColors.gold,
    borderRadius: 2,
    marginVertical: 16,
  },
  description: {
    fontSize: 14,
    color: MemoriaColors.muted,
    textAlign: 'center',
    lineHeight: 21,
    paddingHorizontal: 8,
  },
  actionsCard: {
    backgroundColor: MemoriaColors.white,
    borderRadius: MemoriaRadius.lg,
    padding: 20,
    gap: 12,
    borderWidth: 1,
    borderColor: MemoriaColors.border,
  },
  workflow: {
    marginTop: 28,
    alignItems: 'center',
  },
  workflowTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: MemoriaColors.muted,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginBottom: 14,
  },
  stepRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    gap: 8,
  },
  stepItem: {
    flex: 1,
    alignItems: 'center',
  },
  stepIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: MemoriaColors.forestSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  stepLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: MemoriaColors.textSecondary,
    textAlign: 'center',
  },
});
