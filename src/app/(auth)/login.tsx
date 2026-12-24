import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { MemoriaLogo } from '@/components/MemoriaLogo';
import { FormInput } from '@/components/FormInput';
import { PrimaryButton } from '@/components/PrimaryButton';
import {
  MEMORIA_TAGLINE,
  MemoriaColors,
  MemoriaRadius,
  MemoriaShadow,
} from '@/constants/colors';
import { fetchProfile, sendPasswordReset, signInWithEmail } from '../../../lib/auth';
import { supabase } from '../../../lib/supabase';

export default function AdminLoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [resetOpen, setResetOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetLoading, setResetLoading] = useState(false);
  const [resetMsg, setResetMsg] = useState<string | null>(null);

  const handleLogin = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Please enter your password (at least 6 characters).');
      return;
    }

    setLoading(true);
    setError(null);
    const res = await signInWithEmail(cleanEmail, password);
    if (res.error) {
      setLoading(false);
      setError(res.error);
      return;
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();
    const profile = user ? await fetchProfile(user.id) : null;

    if (profile?.role !== 'admin') {
      await supabase.auth.signOut();
      setLoading(false);
      setError(
        'Access denied. Only authorized cemetery administrators can sign in to MemoriaQR Admin.'
      );
      return;
    }

    setLoading(false);
    router.replace('/(admin)/dashboard');
  };

  const handleReset = async () => {
    const target = resetEmail.trim().toLowerCase();
    if (!target || !target.includes('@')) {
      setResetMsg('Enter a valid email address.');
      return;
    }
    setResetLoading(true);
    const res = await sendPasswordReset(target);
    setResetLoading(false);
    if (res.error) {
      setResetMsg(res.error);
      return;
    }
    setResetOpen(false);
    setResetEmail('');
    setResetMsg(null);
    Alert.alert(
      'Reset Email Sent',
      'If an administrator account exists for that address, check your inbox for password reset instructions.'
    );
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <MemoriaLogo size={88} />
          <Text style={styles.title}>Administrator Sign In</Text>
          <Text style={styles.subtitle}>{MEMORIA_TAGLINE}</Text>
        </View>

        <View style={[styles.card, MemoriaShadow.card]}>
          <FormInput
            label="Admin Email Address"
            value={email}
            onChangeText={setEmail}
            placeholder="admin@cemetery.org"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
          />

          <FormInput
            label="Password"
            value={password}
            onChangeText={setPassword}
            placeholder="Enter your password"
            secureTextEntry
            autoComplete="password"
          />

          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <PrimaryButton
            label="Sign In as Administrator"
            icon="shield-checkmark-outline"
            loading={loading}
            onPress={handleLogin}
          />

          <TouchableOpacity
            style={styles.forgotBtn}
            onPress={() => {
              setResetEmail(email);
              setResetMsg(null);
              setResetOpen(true);
            }}>
            <Text style={styles.forgotText}>Forgot password?</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.footerNote}>
          Authorized cemetery personnel only. Family accounts cannot access the Admin portal.
        </Text>
      </ScrollView>

      <Modal visible={resetOpen} transparent animationType="fade" onRequestClose={() => setResetOpen(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, MemoriaShadow.card]}>
            <Text style={styles.modalTitle}>Reset Password</Text>
            <Text style={styles.modalSubtitle}>
              Enter your administrator email address to receive a password reset link.
            </Text>
            <FormInput
              label="Email Address"
              value={resetEmail}
              onChangeText={setResetEmail}
              placeholder="admin@cemetery.org"
              keyboardType="email-address"
              autoCapitalize="none"
            />
            {resetMsg ? <Text style={styles.errorText}>{resetMsg}</Text> : null}
            <View style={styles.modalActions}>
              <PrimaryButton
                label="Cancel"
                variant="outline"
                onPress={() => setResetOpen(false)}
                style={{ flex: 1 }}
              />
              <PrimaryButton
                label="Send Link"
                loading={resetLoading}
                onPress={handleReset}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: MemoriaColors.cream,
  },
  scroll: {
    padding: 24,
    paddingTop: 32,
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: MemoriaColors.forest,
    marginTop: 12,
  },
  subtitle: {
    fontSize: 13,
    color: MemoriaColors.goldDark,
    fontStyle: 'italic',
    marginTop: 4,
  },
  card: {
    backgroundColor: MemoriaColors.white,
    borderRadius: MemoriaRadius.lg,
    padding: 20,
    borderWidth: 1,
    borderColor: MemoriaColors.border,
  },
  errorBox: {
    backgroundColor: MemoriaColors.dangerSoft,
    borderRadius: MemoriaRadius.sm,
    padding: 12,
    marginBottom: 14,
  },
  errorText: {
    color: MemoriaColors.danger,
    fontSize: 13,
    fontWeight: '600',
  },
  forgotBtn: {
    alignSelf: 'center',
    marginTop: 14,
    paddingVertical: 6,
  },
  forgotText: {
    color: MemoriaColors.forest,
    fontSize: 13.5,
    fontWeight: '600',
  },
  footerNote: {
    marginTop: 22,
    textAlign: 'center',
    fontSize: 12.5,
    color: MemoriaColors.muted,
    lineHeight: 18,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: MemoriaColors.overlay,
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    backgroundColor: MemoriaColors.white,
    borderRadius: MemoriaRadius.lg,
    padding: 20,
    borderWidth: 1,
    borderColor: MemoriaColors.border,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: MemoriaColors.forest,
    marginBottom: 6,
  },
  modalSubtitle: {
    fontSize: 13,
    color: MemoriaColors.textSecondary,
    marginBottom: 14,
    lineHeight: 19,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
});
