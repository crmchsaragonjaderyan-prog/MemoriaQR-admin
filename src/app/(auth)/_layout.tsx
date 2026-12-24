import React from 'react';
import { Stack } from 'expo-router';
import { MemoriaColors } from '@/constants/colors';

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: MemoriaColors.forest },
        headerTintColor: MemoriaColors.white,
        headerTitleStyle: { fontWeight: '700' },
        contentStyle: { backgroundColor: MemoriaColors.cream },
      }}>
      <Stack.Screen name="login" options={{ title: 'Administrator Sign In' }} />
    </Stack>
  );
}
