import {
  AndroidImportance,
  cancelScheduledNotificationAsync,
  getPermissionsAsync,
  requestPermissionsAsync,
  SchedulableTriggerInputTypes,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
} from 'expo-notifications';
import { Platform } from 'react-native';
import { supabase } from '../../lib/supabase';
import type { AnniversaryReminder, ReminderType } from '@/types/database';
import { getNextAnnualOccurrence } from '@/utils/dates';

// Configure foreground presentation safely on native platforms
if (Platform.OS !== 'web') {
  setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

async function scheduleLocalNotification(params: {
  title: string;
  body: string;
  reminderDate: string;
}): Promise<string | null> {
  if (Platform.OS === 'web') return null;
  try {
    const permissions = await getPermissionsAsync();
    let status = permissions.status;
    if (status !== 'granted') {
      const requested = await requestPermissionsAsync();
      status = requested.status;
    }
    if (status !== 'granted') return null;

    if (Platform.OS === 'android') {
      await setNotificationChannelAsync('anniversaries', {
        name: 'Anniversary Reminders',
        importance: AndroidImportance.DEFAULT,
      });
    }

    const triggerDate = getNextAnnualOccurrence(params.reminderDate);
    const id = await scheduleNotificationAsync({
      content: {
        title: params.title,
        body: params.body,
        sound: true,
      },
      trigger: {
        type: SchedulableTriggerInputTypes.DATE,
        date: triggerDate,
        channelId: Platform.OS === 'android' ? 'anniversaries' : undefined,
      },
    });
    return id;
  } catch {
    return null;
  }
}

async function cancelLocalNotification(notificationId: string | null | undefined) {
  if (!notificationId || Platform.OS === 'web') return;
  try {
    await cancelScheduledNotificationAsync(notificationId);
  } catch {
    // Ignore already-cancelled/expired notification IDs
  }
}

export async function listReminders(userId: string): Promise<{
  data: AnniversaryReminder[];
  error: string | null;
}> {
  const { data, error } = await supabase
    .from('anniversary_reminders')
    .select(
      'id, deceased_id, user_id, reminder_date, reminder_type, title, notes, notification_id, enabled, created_at, deceased(id, full_name, qr_token)'
    )
    .eq('user_id', userId)
    .order('reminder_date', { ascending: true });

  if (error) return { data: [], error: error.message };

  const normalized = (data ?? []).map((row: Record<string, unknown>) => {
    const d = row.deceased;
    return {
      ...(row as unknown as AnniversaryReminder),
      deceased: Array.isArray(d)
        ? d[0] ?? null
        : (d as AnniversaryReminder['deceased']),
    };
  });

  return { data: normalized, error: null };
}

export async function createReminder(params: {
  deceasedId: string;
  deceasedName: string;
  userId: string;
  reminderDate: string;
  reminderType: ReminderType;
  title?: string;
  notes?: string;
  enabled?: boolean;
}): Promise<{ reminder: AnniversaryReminder | null; scheduled: boolean; error: string | null }> {
  const enabled = params.enabled ?? true;
  const label =
    params.title?.trim() ||
    (params.reminderType === 'birthday'
      ? `${params.deceasedName}'s Birthday`
      : params.reminderType === 'death_anniversary'
        ? `${params.deceasedName}'s Memorial Anniversary`
        : `Remembering ${params.deceasedName}`);

  let notificationId: string | null = null;
  if (enabled) {
    notificationId = await scheduleLocalNotification({
      title: 'MemoriaQR Anniversary Reminder',
      body: label,
      reminderDate: params.reminderDate,
    });
  }

  const { data, error } = await supabase
    .from('anniversary_reminders')
    .insert({
      deceased_id: params.deceasedId,
      user_id: params.userId,
      reminder_date: params.reminderDate,
      reminder_type: params.reminderType,
      title: label,
      notes: params.notes?.trim() || null,
      notification_id: notificationId,
      enabled,
    })
    .select(
      'id, deceased_id, user_id, reminder_date, reminder_type, title, notes, notification_id, enabled, created_at'
    )
    .single();

  if (error || !data) {
    await cancelLocalNotification(notificationId);
    return { reminder: null, scheduled: false, error: error?.message ?? 'Could not save reminder.' };
  }

  return {
    reminder: data as AnniversaryReminder,
    scheduled: Boolean(notificationId),
    error: null,
  };
}

export async function toggleReminder(
  reminder: AnniversaryReminder,
  enabled: boolean
): Promise<{ error: string | null; scheduled: boolean }> {
  let notificationId: string | null = reminder.notification_id;
  if (!enabled) {
    await cancelLocalNotification(notificationId);
    notificationId = null;
  } else {
    const label = reminder.title || `Remembering ${reminder.deceased?.full_name ?? 'your loved one'}`;
    notificationId = await scheduleLocalNotification({
      title: 'MemoriaQR Anniversary Reminder',
      body: label,
      reminderDate: reminder.reminder_date,
    });
  }

  const { error } = await supabase
    .from('anniversary_reminders')
    .update({ enabled, notification_id: notificationId })
    .eq('id', reminder.id);

  return { error: error?.message ?? null, scheduled: Boolean(notificationId) };
}

export async function deleteReminder(reminder: AnniversaryReminder): Promise<{ error: string | null }> {
  await cancelLocalNotification(reminder.notification_id);
  const { error } = await supabase.from('anniversary_reminders').delete().eq('id', reminder.id);
  return { error: error?.message ?? null };
}
