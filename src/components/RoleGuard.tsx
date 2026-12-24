import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Redirect } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { MemoriaColors } from '@/constants/colors';
import type { UserRole } from '@/types/database';

/**
 * Navigation convenience guard only. Real authorization is enforced by Supabase RLS.
 */
export function RoleGuard({
  allowedRoles,
  children,
}: {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}) {
  const { user, role, loading } = useAuth();

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={MemoriaColors.forest} />
      </View>
    );
  }

  if (!user) {
    return <Redirect href="/(auth)/login" />;
  }

  if (role && !allowedRoles.includes(role)) {
    return <Redirect href={role === 'admin' ? '/(admin)/dashboard' : '/(auth)/login'} />;
  }

  return <>{children}</>;
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: MemoriaColors.cream,
  },
});
