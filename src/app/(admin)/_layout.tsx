import React from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { MemoriaColors } from '@/constants/colors';
import { RoleGuard } from '@/components/RoleGuard';

export default function AdminLayout() {
  return (
    <RoleGuard allowedRoles={['admin']}>
      <Tabs
        screenOptions={{
          headerStyle: { backgroundColor: MemoriaColors.forest },
          headerTintColor: MemoriaColors.white,
          headerTitleStyle: { fontWeight: '700' },
          tabBarActiveTintColor: MemoriaColors.forest,
          tabBarInactiveTintColor: MemoriaColors.muted,
          tabBarStyle: {
            backgroundColor: MemoriaColors.white,
            borderTopColor: MemoriaColors.border,
          },
          tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        }}>
        <Tabs.Screen
          name="dashboard"
          options={{
            title: 'Dashboard',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="grid-outline" size={size} color={String(color)} />
            ),
          }}
        />
        <Tabs.Screen
          name="records"
          options={{
            title: 'Records',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="documents-outline" size={size} color={String(color)} />
            ),
          }}
        />
        <Tabs.Screen
          name="add-record"
          options={{
            title: 'Register',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="add-circle-outline" size={size} color={String(color)} />
            ),
          }}
        />
        <Tabs.Screen
          name="generate-qr"
          options={{
            title: 'QR Codes',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="qr-code-outline" size={size} color={String(color)} />
            ),
          }}
        />
        <Tabs.Screen
          name="family-access"
          options={{
            title: 'Access',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="people-outline" size={size} color={String(color)} />
            ),
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: 'Profile',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="person-circle-outline" size={size} color={String(color)} />
            ),
          }}
        />
        <Tabs.Screen
          name="contributions"
          options={{
            title: 'Contributions',
            href: null,
          }}
        />
        <Tabs.Screen
          name="reports"
          options={{
            title: 'Reports',
            href: null,
          }}
        />
        <Tabs.Screen
          name="registration-requests"
          options={{
            title: 'Registration Requests',
            href: null,
          }}
        />
        <Tabs.Screen
          name="access-requests"
          options={{
            title: 'Access Requests',
            href: null,
          }}
        />
        <Tabs.Screen
          name="notifications"
          options={{
            title: 'Notifications',
            href: null,
          }}
        />
      </Tabs>
    </RoleGuard>
  );
}
