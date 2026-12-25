import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { MemoriaColors, MemoriaRadius, MemoriaShadow } from '@/constants/colors';
import { useAuth } from '@/context/AuthContext';
import type { Cemetery, DeceasedRecord } from '@/types/database';
import { getCemetery, listDeceasedRecords } from '@/services/memorialService';
import {
  computeUpcomingAnniversaries,
  getExtendedDashboardStats,
  type ExtendedDashboardStats,
  type UpcomingAnniversary,
} from '@/services/adminService';
import { MemorialCard } from '@/components/MemorialCard';
import { EmptyState } from '@/components/EmptyState';
import { PrimaryButton } from '@/components/PrimaryButton';

export default function AdminDashboardScreen() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [stats, setStats] = useState<ExtendedDashboardStats>({
    totalDeceased: 0,
    totalGraves: 0,
    totalQrCodes: 0,
    totalMemorialPages: 0,
    totalFamilyAccounts: 0,
    totalContributions: 0,
    publicCount: 0,
    restrictedCount: 0,
  });
  const [recent, setRecent] = useState<DeceasedRecord[]>([]);
  const [anniversaries, setAnniversaries] = useState<UpcomingAnniversary[]>([]);
  const [cemetery, setCemetery] = useState<Cemetery | null>(null);

  const load = useCallback(async () => {
    const [recordsRes, c] = await Promise.all([listDeceasedRecords(), getCemetery()]);
    const records = recordsRes.data;
    const ext = await getExtendedDashboardStats(records);
    setStats(ext);
    setRecent(records.slice(0, 5));
    setAnniversaries(computeUpcomingAnniversaries(records, 30));
    setCemetery(c.data);
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await load();
            setRefreshing(false);
          }}
        />
      }>
      <View style={[styles.welcomeBanner, MemoriaShadow.card]}>
        <Text style={styles.greeting}>Welcome, {profile?.full_name || 'Administrator'}</Text>
        <Text style={styles.cemeteryName}>
          {cemetery?.name ?? 'MemoriaQR Memorial Park'}
        </Text>
        {cemetery?.address ? <Text style={styles.cemeteryAddr}>{cemetery.address}</Text> : null}
      </View>

      {loading ? (
        <ActivityIndicator color={MemoriaColors.forest} style={{ marginVertical: 20 }} />
      ) : (
        <>
          <View style={styles.statsGrid}>
            <View style={[styles.statCard, MemoriaShadow.subtle]}>
              <Ionicons name="documents" size={22} color={MemoriaColors.forest} />
              <Text style={styles.statValue}>{stats.totalDeceased}</Text>
              <Text style={styles.statLabel}>Total Deceased</Text>
            </View>
            <View style={[styles.statCard, MemoriaShadow.subtle]}>
              <Ionicons name="location" size={22} color={MemoriaColors.forestLight} />
              <Text style={styles.statValue}>{stats.totalGraves}</Text>
              <Text style={styles.statLabel}>Registered Graves</Text>
            </View>
            <View style={[styles.statCard, MemoriaShadow.subtle]}>
              <Ionicons name="qr-code" size={22} color={MemoriaColors.gold} />
              <Text style={styles.statValue}>{stats.totalQrCodes}</Text>
              <Text style={styles.statLabel}>QR Codes</Text>
            </View>
            <View style={[styles.statCard, MemoriaShadow.subtle]}>
              <Ionicons name="book" size={22} color={MemoriaColors.success} />
              <Text style={styles.statValue}>{stats.totalMemorialPages}</Text>
              <Text style={styles.statLabel}>Memorial Pages</Text>
            </View>
            <View style={[styles.statCard, MemoriaShadow.subtle]}>
              <Ionicons name="people" size={22} color={MemoriaColors.forest} />
              <Text style={styles.statValue}>{stats.totalFamilyAccounts}</Text>
              <Text style={styles.statLabel}>Family Accounts</Text>
            </View>
            <View style={[styles.statCard, MemoriaShadow.subtle]}>
              <Ionicons name="images" size={22} color={MemoriaColors.goldDark} />
              <Text style={styles.statValue}>{stats.totalContributions}</Text>
              <Text style={styles.statLabel}>Contributions</Text>
            </View>
          </View>

          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <View style={styles.quickGrid}>
            {[
              { label: 'Register Record', icon: 'person-add-outline', route: '/(admin)/add-record' },
              { label: 'Reg. Requests', icon: 'document-text-outline', route: '/(admin)/registration-requests' },
              { label: 'Access Requests', icon: 'key-outline', route: '/(admin)/access-requests' },
              { label: 'Generate QR', icon: 'qr-code-outline', route: '/(admin)/generate-qr' },
              { label: 'Family Access', icon: 'people-outline', route: '/(admin)/family-access' },
              { label: 'Contributions', icon: 'images-outline', route: '/(admin)/contributions' },
              { label: 'Notifications', icon: 'notifications-outline', route: '/(admin)/notifications' },
              { label: 'Reports & CSV', icon: 'stats-chart-outline', route: '/(admin)/reports' },
            ].map((item) => (
              <TouchableOpacity
                key={item.label}
                activeOpacity={0.82}
                style={[styles.quickCard, MemoriaShadow.subtle]}
                onPress={() => router.push(item.route as never)}>
                <View style={styles.quickIcon}>
                  <Ionicons
                    name={item.icon as keyof typeof Ionicons.glyphMap}
                    size={22}
                    color={MemoriaColors.forest}
                  />
                </View>
                <Text style={styles.quickLabel}>{item.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {anniversaries.length > 0 ? (
            <>
              <Text style={styles.sectionTitle}>Upcoming Anniversaries (Next 30 Days)</Text>
              <View style={[styles.welcomeBanner, MemoriaShadow.subtle, { backgroundColor: MemoriaColors.white, borderWidth: 1, borderColor: MemoriaColors.border }]}>
                {anniversaries.map((item) => (
                  <View
                    key={item.id}
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      paddingVertical: 6,
                      borderBottomWidth: 1,
                      borderBottomColor: MemoriaColors.border,
                    }}>
                    <View>
                      <Text style={{ fontWeight: '700', color: MemoriaColors.text, fontSize: 13.5 }}>
                        {item.fullName}
                      </Text>
                      <Text style={{ color: MemoriaColors.muted, fontSize: 12 }}>
                        {item.type} · {item.dateLabel}
                      </Text>
                    </View>
                    <Text style={{ fontWeight: '700', color: MemoriaColors.goldDark, fontSize: 12 }}>
                      {item.daysUntil === 0 ? 'Today' : `In ${item.daysUntil}d`}
                    </Text>
                  </View>
                ))}
              </View>
            </>
          ) : null}

          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Recent Memorial Records</Text>
            <TouchableOpacity onPress={() => router.push('/(admin)/records')}>
              <Text style={styles.viewAll}>View all</Text>
            </TouchableOpacity>
          </View>

          {recent.length === 0 ? (
            <EmptyState
              icon="documents-outline"
              title="No deceased records yet"
              message="Register your first deceased record to automatically generate a unique QR memorial."
              action={
                <PrimaryButton
                  label="Register Deceased Record"
                  icon="add-circle-outline"
                  onPress={() => router.push('/(admin)/add-record')}
                />
              }
            />
          ) : (
            recent.map((record) => (
              <MemorialCard
                key={record.id}
                record={record}
                onPress={() =>
                  router.push({
                    pathname: '/memorial/[token]',
                    params: { token: record.qr_token },
                  })
                }
              />
            ))
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: MemoriaColors.cream },
  content: { padding: 16, paddingBottom: 36 },
  welcomeBanner: {
    backgroundColor: MemoriaColors.forest,
    borderRadius: MemoriaRadius.lg,
    padding: 20,
    marginBottom: 16,
  },
  greeting: { fontSize: 13.5, color: MemoriaColors.goldSoft, fontWeight: '600' },
  cemeteryName: { fontSize: 21, fontWeight: '800', color: MemoriaColors.white, marginTop: 4 },
  cemeteryAddr: { fontSize: 12.5, color: '#D3DDD7', marginTop: 4 },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 20,
  },
  statCard: {
    width: '48.4%',
    backgroundColor: MemoriaColors.white,
    borderRadius: MemoriaRadius.md,
    padding: 16,
    borderWidth: 1,
    borderColor: MemoriaColors.border,
  },
  statValue: { fontSize: 28, fontWeight: '800', color: MemoriaColors.forest, marginTop: 8 },
  statLabel: { fontSize: 12.5, color: MemoriaColors.muted, fontWeight: '600', marginTop: 2 },
  sectionTitle: { fontSize: 16.5, fontWeight: '700', color: MemoriaColors.forest, marginBottom: 10 },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 6,
  },
  viewAll: { fontSize: 13, fontWeight: '700', color: MemoriaColors.goldDark },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 16,
  },
  quickCard: {
    width: '48.4%',
    backgroundColor: MemoriaColors.white,
    borderRadius: MemoriaRadius.md,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: MemoriaColors.border,
  },
  quickIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: MemoriaColors.forestSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickLabel: { flex: 1, fontSize: 13, fontWeight: '700', color: MemoriaColors.forest },
});
