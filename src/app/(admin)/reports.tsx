import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { MemoriaColors, MemoriaRadius, MemoriaShadow } from '@/constants/colors';
import { listDeceasedRecords } from '@/services/memorialService';
import {
  listAllContributions,
  listFamilyAccounts,
  type EnrichedMediaContribution,
  type EnrichedTribute,
} from '@/services/adminService';
import { PrimaryButton } from '@/components/PrimaryButton';
import type { DeceasedRecord, Profile } from '@/types/database';

function csvEscape(value: string | null | undefined): string {
  const str = (value ?? '').replace(/"/g, '""');
  return `"${str}"`;
}

function maskEmail(email: string | null): string {
  if (!email || !email.includes('@')) return 'Protected';
  const [local, domain] = email.split('@');
  const visible = local.slice(0, 2);
  return `${visible}***@${domain}`;
}

export default function AdminReportsScreen() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [records, setRecords] = useState<DeceasedRecord[]>([]);
  const [families, setFamilies] = useState<Profile[]>([]);
  const [media, setMedia] = useState<EnrichedMediaContribution[]>([]);
  const [tributes, setTributes] = useState<EnrichedTribute[]>([]);

  const load = useCallback(async () => {
    const [recRes, famRes, contribRes] = await Promise.all([
      listDeceasedRecords(),
      listFamilyAccounts(),
      listAllContributions(),
    ]);
    setRecords(recRes.data);
    setFamilies(famRes.data);
    setMedia(contribRes.media);
    setTributes(contribRes.tributes);
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const exportCsv = async (filename: string, csvContent: string) => {
    if (Platform.OS === 'web') {
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      return;
    }

    try {
      await Share.share({
        title: filename,
        message: csvContent,
      });
    } catch (err) {
      Alert.alert('Export Error', err instanceof Error ? err.message : 'Could not export CSV.');
    }
  };

  const handleExportDeceased = () => {
    const header = 'Full Name,Birth Date,Death Date,Grave / Lot,Privacy,QR Token,Created At\n';
    const rows = records
      .map((r) =>
        [
          csvEscape(r.full_name),
          csvEscape(r.birth_date),
          csvEscape(r.death_date),
          csvEscape(r.plot_location),
          csvEscape(r.privacy),
          csvEscape(r.qr_token),
          csvEscape(r.created_at),
        ].join(',')
      )
      .join('\n');
    exportCsv('memoriaqr-deceased-records.csv', header + rows);
  };

  const handleExportFamilies = () => {
    const header = 'Full Name,Masked Email,Role,Registered At\n';
    const rows = families
      .map((f) =>
        [
          csvEscape(f.full_name),
          csvEscape(maskEmail(f.email)),
          csvEscape(f.role),
          csvEscape(f.created_at),
        ].join(',')
      )
      .join('\n');
    exportCsv('memoriaqr-family-accounts.csv', header + rows);
  };

  const handleExportContributions = () => {
    const header = 'Memorial,Type,Status,Caption / Message,Created At\n';
    const mediaRows = media.map((m) =>
      [
        csvEscape(m.deceased_name),
        csvEscape(m.media_type),
        csvEscape(m.status),
        csvEscape(m.caption || m.description),
        csvEscape(m.created_at),
      ].join(',')
    );
    const tributeRows = tributes.map((t) =>
      [
        csvEscape(t.deceased_name),
        csvEscape('tribute'),
        csvEscape('approved'),
        csvEscape(`${t.author_name}: ${t.message}`),
        csvEscape(t.created_at),
      ].join(',')
    );
    exportCsv('memoriaqr-contributions.csv', header + [...mediaRows, ...tributeRows].join('\n'));
  };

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
      <Text style={styles.title}>Reports & Exports</Text>
      <Text style={styles.subtitle}>
        Export official cemetery records and activity summaries as CSV. Sensitive family emails are
        automatically masked.
      </Text>

      {loading ? (
        <ActivityIndicator color={MemoriaColors.forest} style={{ marginVertical: 24 }} />
      ) : (
        <>
          <View style={[styles.card, MemoriaShadow.subtle]}>
            <Text style={styles.cardTitle}>Deceased & QR Code Records</Text>
            <Text style={styles.cardDesc}>
              {records.length} registered deceased records and {records.filter((r) => r.qr_token).length}{' '}
              unique QR tokens.
            </Text>
            <PrimaryButton
              label="Export Deceased & QR CSV"
              icon="download-outline"
              onPress={handleExportDeceased}
            />
          </View>

          <View style={[styles.card, MemoriaShadow.subtle]}>
            <Text style={styles.cardTitle}>Family Accounts Report</Text>
            <Text style={styles.cardDesc}>
              {families.length} registered family accounts (emails masked for privacy).
            </Text>
            <PrimaryButton
              label="Export Family Accounts CSV"
              icon="people-outline"
              variant="gold"
              onPress={handleExportFamilies}
            />
          </View>

          <View style={[styles.card, MemoriaShadow.subtle]}>
            <Text style={styles.cardTitle}>Memorial Contributions Report</Text>
            <Text style={styles.cardDesc}>
              {media.length} photos/videos/stories and {tributes.length} tributes.
            </Text>
            <PrimaryButton
              label="Export Contributions CSV"
              icon="images-outline"
              variant="outline"
              onPress={handleExportContributions}
            />
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: MemoriaColors.cream },
  content: { padding: 16, paddingBottom: 36 },
  title: { fontSize: 22, fontWeight: '800', color: MemoriaColors.forest },
  subtitle: { fontSize: 13.5, color: MemoriaColors.muted, marginTop: 4, marginBottom: 16, lineHeight: 19 },
  card: {
    backgroundColor: MemoriaColors.white,
    borderRadius: MemoriaRadius.md,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: MemoriaColors.border,
    gap: 10,
  },
  cardTitle: { fontSize: 16, fontWeight: '700', color: MemoriaColors.forest },
  cardDesc: { fontSize: 13, color: MemoriaColors.textSecondary, lineHeight: 18 },
});
