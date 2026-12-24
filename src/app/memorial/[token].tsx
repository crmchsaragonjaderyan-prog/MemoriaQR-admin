import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { MemoriaColors, MemoriaRadius, MemoriaShadow } from '@/constants/colors';
import { useAuth } from '@/context/AuthContext';
import type { FullMemorialBundle } from '@/types/database';
import {
  addLifeEvent,
  checkMemorialStatus,
  deleteLifeEvent,
  loadAuthorizedMemorialByToken,
  refreshPinMemorial,
  updateLifeEvent,
  updateMemorialStory,
  verifyMemorialPin,
} from '@/services/memorialService';
import { addTribute, deleteTribute, lightCandle } from '@/services/tributeService';
import { isValidQrToken } from '@/services/qrService';
import { formatDate, formatDateRange, formatRelativeDateTime, isValidIsoDate } from '@/utils/dates';
import { PrivacyBadge } from '@/components/PrivacyBadge';
import { PrimaryButton } from '@/components/PrimaryButton';
import { FormInput } from '@/components/FormInput';
import { MediaGallery } from '@/components/MediaGallery';
import { FamilyAccessPanel } from '@/components/FamilyAccessPanel';
import { EmptyState } from '@/components/EmptyState';

type MemorialTab = 'story' | 'gallery' | 'tributes' | 'candles' | 'access';

export default function DigitalMemorialScreen() {
  const { token: rawToken } = useLocalSearchParams<{ token: string }>();
  const token = Array.isArray(rawToken) ? rawToken[0] : rawToken ?? '';
  const { user, profile, role } = useAuth();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [bundle, setBundle] = useState<FullMemorialBundle | null>(null);
  const [gate, setGate] = useState<'none' | 'not_found' | 'pin' | 'family_auth' | 'invalid'>('none');
  const [cemeteryHint, setCemeteryHint] = useState<string>('MemoriaQR Memorial Park');
  const [activeTab, setActiveTab] = useState<MemorialTab>('story');

  // PIN gate state
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [verifyingPin, setVerifyingPin] = useState(false);

  // Tribute form state
  const [tributeAuthorDraft, setTributeAuthorDraft] = useState<string | null>(null);
  const tributeAuthor = tributeAuthorDraft ?? profile?.full_name ?? '';
  const [tributeMessage, setTributeMessage] = useState('');
  const [postingTribute, setPostingTribute] = useState(false);

  // Candle state
  const [candleVisitorDraft, setCandleVisitorDraft] = useState<string | null>(null);
  const candleVisitor = candleVisitorDraft ?? profile?.full_name ?? '';
  const [lightingCandle, setLightingCandle] = useState(false);

  // Life event modal state (add or edit)
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [eventTitle, setEventTitle] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [eventDesc, setEventDesc] = useState('');
  const [savingEvent, setSavingEvent] = useState(false);

  // Biography & Family Info edit modal
  const [storyModalOpen, setStoryModalOpen] = useState(false);
  const [bioDraft, setBioDraft] = useState('');
  const [familyInfoDraft, setFamilyInfoDraft] = useState('');
  const [savingStory, setSavingStory] = useState(false);

  const canManage = Boolean(user) && !bundle?.pin_access_token && (role === 'admin' || role === 'family');
  // Strict check: a visitor using a PIN token cannot upload media/life events/manage family access.
  const canEditContent = Boolean(user && bundle && !bundle.pin_access_token);

  const loadMemorial = useCallback(async () => {
    if (!isValidQrToken(token)) {
      setGate('invalid');
      setLoading(false);
      return;
    }

    // First attempt direct authorized load (succeeds for public memorials, admins, and assigned family)
    const direct = await loadAuthorizedMemorialByToken(token);
    if (direct.bundle) {
      setBundle(direct.bundle);
      setGate('none');
      setLoading(false);
      return;
    }

    // Otherwise check status without leaking personal data
    const status = await checkMemorialStatus(token);
    if (!status.exists) {
      setGate('not_found');
    } else if (status.cemetery_name) {
      setCemeteryHint(status.cemetery_name);
    }

    if (status.exists && status.requires_pin) {
      setGate('pin');
    } else if (status.exists && status.requires_auth) {
      setGate('family_auth');
    } else if (status.exists) {
      setGate('family_auth');
    }
    setLoading(false);
  }, [token]);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!isValidQrToken(token)) {
        if (active) {
          setGate('invalid');
          setLoading(false);
        }
        return;
      }
      const direct = await loadAuthorizedMemorialByToken(token);
      if (!active) return;
      if (direct.bundle) {
        setBundle(direct.bundle);
        setGate('none');
        setLoading(false);
        return;
      }
      const status = await checkMemorialStatus(token);
      if (!active) return;
      if (!status.exists) {
        setGate('not_found');
      } else {
        if (status.cemetery_name) setCemeteryHint(status.cemetery_name);
        setGate(status.requires_pin ? 'pin' : 'family_auth');
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [token]);

  const handleRefresh = async () => {
    setRefreshing(true);
    if (bundle?.pin_access_token) {
      const res = await refreshPinMemorial(token, bundle.pin_access_token);
      if (res.bundle) setBundle(res.bundle);
      else {
        setBundle(null);
        setGate('pin');
        setPinError(res.error ?? 'PIN session expired. Please unlock again.');
      }
    } else {
      await loadMemorial();
    }
    setRefreshing(false);
  };

  const handleUnlockPin = async () => {
    if (!/^\d{4,8}$/.test(pinInput.trim())) {
      setPinError('Please enter a 4 to 8 digit PIN.');
      return;
    }
    setVerifyingPin(true);
    setPinError(null);
    const res = await verifyMemorialPin(token, pinInput);
    setVerifyingPin(false);
    if (res.error || !res.bundle) {
      setPinError(res.error ?? 'Incorrect PIN.');
      return;
    }
    setPinInput('');
    setBundle(res.bundle);
    setGate('none');
  };

  const handleAddTribute = async () => {
    if (!bundle) return;
    setPostingTribute(true);
    const res = await addTribute({
      deceasedId: bundle.memorial.id,
      authorName: tributeAuthor,
      message: tributeMessage,
      userId: bundle.pin_access_token ? null : user?.id ?? null,
      qrToken: token,
      pinAccessToken: bundle.pin_access_token,
    });
    setPostingTribute(false);
    if (res.error) {
      Alert.alert('Could Not Post Tribute', res.error);
      return;
    }
    setTributeMessage('');
    await handleRefresh();
  };

  const handleDeleteTribute = (tributeId: string) => {
    Alert.alert('Delete Tribute', 'Remove this tribute message?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const res = await deleteTribute(tributeId);
          if (res.error) Alert.alert('Error', res.error);
          else handleRefresh();
        },
      },
    ]);
  };

  const handleLightCandle = async () => {
    if (!bundle) return;
    setLightingCandle(true);
    const res = await lightCandle({
      deceasedId: bundle.memorial.id,
      visitorName: candleVisitor,
      userId: bundle.pin_access_token ? null : user?.id ?? null,
      qrToken: token,
      pinAccessToken: bundle.pin_access_token,
    });
    setLightingCandle(false);
    if (res.error) {
      Alert.alert('Could Not Light Candle', res.error);
      return;
    }
    Alert.alert('Candle Lit', 'Your virtual candle is now shining in remembrance.');
    await handleRefresh();
  };

  const handleSaveLifeEvent = async () => {
    if (!bundle) return;
    if (!eventTitle.trim()) {
      Alert.alert('Validation', 'Please enter a milestone title.');
      return;
    }
    if (eventDate.trim() && !isValidIsoDate(eventDate.trim())) {
      Alert.alert('Validation', 'Please enter date as YYYY-MM-DD (or leave blank).');
      return;
    }
    setSavingEvent(true);
    const res = editingEventId
      ? await updateLifeEvent(editingEventId, {
          title: eventTitle,
          description: eventDesc,
          event_date: eventDate.trim() || null,
        })
      : await addLifeEvent({
          deceased_id: bundle.memorial.id,
          title: eventTitle,
          description: eventDesc,
          event_date: eventDate.trim() || null,
        });
    setSavingEvent(false);
    if (res.error) {
      Alert.alert('Error', res.error);
      return;
    }
    setEditingEventId(null);
    setEventTitle('');
    setEventDate('');
    setEventDesc('');
    setEventModalOpen(false);
    await handleRefresh();
  };

  const handleSaveStory = async () => {
    if (!bundle) return;
    setSavingStory(true);
    const res = await updateMemorialStory(bundle.memorial.id, bioDraft, familyInfoDraft);
    setSavingStory(false);
    if (res.error) {
      Alert.alert('Error', res.error);
      return;
    }
    setStoryModalOpen(false);
    await handleRefresh();
  };

  const handleDeleteLifeEvent = (eventId: string) => {
    Alert.alert('Remove Milestone', 'Delete this life story event?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const res = await deleteLifeEvent(eventId);
          if (res.error) Alert.alert('Error', res.error);
          else handleRefresh();
        },
      },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={MemoriaColors.forest} />
        <Text style={styles.loadingText}>Opening memorial...</Text>
      </View>
    );
  }

  if (gate === 'invalid' || gate === 'not_found') {
    return (
      <View style={styles.gateContainer}>
        <EmptyState
          icon="qr-code-outline"
          title={gate === 'invalid' ? 'Invalid QR Code' : 'Memorial Not Found'}
          message={
            gate === 'invalid'
              ? 'The scanned code does not contain a valid MemoriaQR token.'
              : 'No memorial record matches this QR code. Please double-check the plaque or contact the cemetery office.'
          }
          action={
            <PrimaryButton
              label="Scan Another Code"
              icon="camera-outline"
              onPress={() => router.replace('/scanner')}
            />
          }
        />
      </View>
    );
  }

  if (gate === 'pin') {
    return (
      <ScrollView contentContainerStyle={styles.gateContainer} keyboardShouldPersistTaps="handled">
        <View style={[styles.gateCard, MemoriaShadow.card]}>
          <View style={styles.gateIcon}>
            <Ionicons name="lock-closed" size={32} color={MemoriaColors.gold} />
          </View>
          <Text style={styles.gateTitle}>PIN-Protected Memorial</Text>
          <Text style={styles.gateSubtitle}>{cemeteryHint}</Text>
          <Text style={styles.gateDesc}>
            This memorial is protected by a private family PIN. Enter the PIN to view photographs,
            stories, and tributes.
          </Text>
          <FormInput
            label="Memorial PIN"
            placeholder="4–8 digit PIN"
            value={pinInput}
            onChangeText={setPinInput}
            keyboardType="number-pad"
            isPassword
            maxLength={8}
            required
          />
          {pinError ? <Text style={styles.errorText}>{pinError}</Text> : null}
          <PrimaryButton
            label="Unlock Memorial"
            icon="lock-open-outline"
            loading={verifyingPin}
            onPress={handleUnlockPin}
          />
          {!user ? (
            <PrimaryButton
              label="Authorized Family Sign In"
              variant="ghost"
              onPress={() => router.push('/(auth)/login')}
              style={{ marginTop: 8 }}
            />
          ) : null}
        </View>
      </ScrollView>
    );
  }

  if (gate === 'family_auth' || !bundle) {
    return (
      <View style={styles.gateContainer}>
        <EmptyState
          icon="people-outline"
          title="Family-Only Memorial"
          message="This memorial is restricted to authorized family members. Sign in with an authorized account to view its contents."
          action={
            <View style={{ gap: 10 }}>
              <PrimaryButton
                label={user ? 'Back to My Memorials' : 'Sign In as Family Member'}
                icon="log-in-outline"
                onPress={() => router.replace(user ? '/(admin)/records' : '/(auth)/login')}
              />
              <PrimaryButton
                label="Scan Another QR Code"
                variant="outline"
                onPress={() => router.replace('/scanner')}
              />
            </View>
          }
        />
      </View>
    );
  }

  const { memorial, cemetery, media, life_events, tributes, candles, candle_count } = bundle;

  const tabs: { key: MemorialTab; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
    { key: 'story', label: 'Story', icon: 'book-outline' },
    { key: 'gallery', label: 'Memories', icon: 'images-outline' },
    { key: 'tributes', label: `Tributes (${tributes.length})`, icon: 'chatbubbles-outline' },
    { key: 'candles', label: `Candles (${candle_count})`, icon: 'flame-outline' },
  ];
  if (canEditContent && canManage) {
    tabs.push({ key: 'access', label: 'Access', icon: 'people-outline' });
  }

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={MemoriaColors.forest} />
      }>
      {/* Memorial Hero */}
      <View style={[styles.heroCard, MemoriaShadow.card]}>
        <View style={styles.heroArchTop} />
        {memorial.profile_photo_signed_url ? (
          <Image source={{ uri: memorial.profile_photo_signed_url }} style={styles.heroPhoto} />
        ) : (
          <View style={[styles.heroPhoto, styles.heroPhotoPlaceholder]}>
            <Ionicons name="person" size={44} color={MemoriaColors.gold} />
          </View>
        )}

        <Text style={styles.inMemory}>In Loving Memory</Text>
        <Text style={styles.fullName}>{memorial.full_name}</Text>
        <Text style={styles.dates}>{formatDateRange(memorial.birth_date, memorial.death_date)}</Text>

        <View style={styles.heroBadges}>
          <PrivacyBadge privacy={memorial.privacy} />
          <View style={styles.candlePill}>
            <Ionicons name="flame" size={13} color={MemoriaColors.goldDark} />
            <Text style={styles.candlePillText}>{candle_count} candles</Text>
          </View>
        </View>

        {cemetery ? (
          <Text style={styles.cemeteryText}>
            <Ionicons name="location-outline" size={13} color={MemoriaColors.muted} />{' '}
            {cemetery.name}
            {memorial.plot_location ? ` • ${memorial.plot_location}` : ''}
          </Text>
        ) : null}
      </View>

      {/* Section Tabs */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabRow}>
        {tabs.map((t) => {
          const active = activeTab === t.key;
          return (
            <TouchableOpacity
              key={t.key}
              onPress={() => setActiveTab(t.key)}
              style={[styles.tabPill, active && styles.tabPillActive]}>
              <Ionicons
                name={t.icon}
                size={15}
                color={active ? MemoriaColors.white : MemoriaColors.forest}
              />
              <Text style={[styles.tabText, active && styles.tabTextActive]}>{t.label}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* STORY TAB */}
      {activeTab === 'story' ? (
        <View style={styles.sectionGap}>
          <View style={[styles.card, MemoriaShadow.subtle]}>
            <View style={styles.rowHeader}>
              <Text style={styles.sectionTitle}>Biography</Text>
              {canEditContent ? (
                <TouchableOpacity
                  onPress={() => {
                    setBioDraft(memorial.biography ?? '');
                    setFamilyInfoDraft(memorial.family_information ?? '');
                    setStoryModalOpen(true);
                  }}>
                  <Ionicons name="create-outline" size={18} color={MemoriaColors.forest} />
                </TouchableOpacity>
              ) : null}
            </View>
            <Text style={styles.bodyText}>
              {memorial.biography || 'No biography has been added yet.'}
            </Text>
          </View>

          {memorial.family_information ? (
            <View style={[styles.card, MemoriaShadow.subtle]}>
              <Text style={styles.sectionTitle}>Family Information</Text>
              <Text style={styles.bodyText}>{memorial.family_information}</Text>
            </View>
          ) : null}

          <View style={styles.rowHeader}>
            <Text style={styles.sectionTitle}>Life Story Timeline</Text>
            {canEditContent ? (
              <PrimaryButton
                label="Add Milestone"
                icon="add"
                compact
                onPress={() => {
                  setEditingEventId(null);
                  setEventTitle('');
                  setEventDate('');
                  setEventDesc('');
                  setEventModalOpen(true);
                }}
              />
            ) : null}
          </View>

          {life_events.length === 0 ? (
            <EmptyState
              icon="time-outline"
              title="No milestones recorded yet"
              message="Family members can add cherished dates, achievements, and memories to build the timeline."
            />
          ) : (
            <View style={styles.timeline}>
              {life_events.map((ev) => (
                <View key={ev.id} style={styles.timelineItem}>
                  <View style={styles.timelineDot} />
                  <View style={[styles.timelineCard, MemoriaShadow.subtle]}>
                    <View style={styles.timelineHeader}>
                      <Text style={styles.timelineDate}>
                        {ev.event_date ? formatDate(ev.event_date) : 'Undated milestone'}
                      </Text>
                      {canEditContent ? (
                        <View style={{ flexDirection: 'row', gap: 10 }}>
                          <TouchableOpacity
                            onPress={() => {
                              setEditingEventId(ev.id);
                              setEventTitle(ev.title);
                              setEventDate(ev.event_date ?? '');
                              setEventDesc(ev.description ?? '');
                              setEventModalOpen(true);
                            }}>
                            <Ionicons name="create-outline" size={16} color={MemoriaColors.forest} />
                          </TouchableOpacity>
                          <TouchableOpacity onPress={() => handleDeleteLifeEvent(ev.id)}>
                            <Ionicons name="trash-outline" size={16} color={MemoriaColors.danger} />
                          </TouchableOpacity>
                        </View>
                      ) : null}
                    </View>
                    <Text style={styles.timelineTitle}>{ev.title}</Text>
                    {ev.description ? (
                      <Text style={styles.timelineDesc}>{ev.description}</Text>
                    ) : null}
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
      ) : null}

      {/* MEMORIES TAB */}
      {activeTab === 'gallery' ? (
        <MediaGallery
          deceasedId={memorial.id}
          items={media}
          canUpload={canEditContent}
          currentUserId={user?.id ?? null}
          isAdmin={role === 'admin'}
          isOwner={Boolean(user?.id && memorial.created_by === user.id)}
          onRefresh={handleRefresh}
        />
      ) : null}

      {/* TRIBUTES TAB */}
      {activeTab === 'tributes' ? (
        <View style={styles.sectionGap}>
          <View style={[styles.card, MemoriaShadow.subtle]}>
            <Text style={styles.sectionTitle}>Leave a Tribute</Text>
            <FormInput
              label="Your Name"
              placeholder="Enter your name"
              value={tributeAuthor}
              onChangeText={setTributeAuthorDraft}
              maxLength={120}
              required
            />
            <FormInput
              label="Message"
              placeholder="Share a memory, prayer, or comforting message..."
              value={tributeMessage}
              onChangeText={setTributeMessage}
              multiline
              maxLength={2000}
              required
            />
            <PrimaryButton
              label="Post Tribute"
              icon="send-outline"
              loading={postingTribute}
              onPress={handleAddTribute}
            />
          </View>

          {tributes.length === 0 ? (
            <EmptyState
              icon="chatbubbles-outline"
              title="No tributes yet"
              message="Be the first to leave a heartfelt message of remembrance."
            />
          ) : (
            tributes.map((t) => (
              <View key={t.id} style={[styles.card, MemoriaShadow.subtle]}>
                <View style={styles.tributeHeader}>
                  <Text style={styles.tributeAuthor}>{t.author_name}</Text>
                  <View style={styles.tributeMetaRight}>
                    <Text style={styles.tributeDate}>{formatRelativeDateTime(t.created_at)}</Text>
                    {role === 'admin' || (user?.id && t.user_id === user.id) ? (
                      <TouchableOpacity onPress={() => handleDeleteTribute(t.id)}>
                        <Ionicons name="trash-outline" size={16} color={MemoriaColors.danger} />
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </View>
                <Text style={styles.bodyText}>{t.message}</Text>
              </View>
            ))
          )}
        </View>
      ) : null}

      {/* CANDLES TAB */}
      {activeTab === 'candles' ? (
        <View style={styles.sectionGap}>
          <View style={[styles.candleHero, MemoriaShadow.card]}>
            <View style={styles.flameCircle}>
              <Ionicons name="flame" size={42} color={MemoriaColors.gold} />
            </View>
            <Text style={styles.candleCount}>{candle_count}</Text>
            <Text style={styles.candleCountLabel}>
              Virtual Candle{candle_count === 1 ? '' : 's'} Lit
            </Text>
            <View style={{ width: '100%', marginTop: 14 }}>
              <FormInput
                label="Your Name (optional)"
                placeholder="Anonymous Visitor"
                value={candleVisitor}
                onChangeText={setCandleVisitorDraft}
                maxLength={120}
              />
              <PrimaryButton
                label="Light a Virtual Candle"
                icon="flame-outline"
                variant="gold"
                loading={lightingCandle}
                onPress={handleLightCandle}
              />
            </View>
          </View>

          {candles.length > 0 ? (
            <View style={[styles.card, MemoriaShadow.subtle]}>
              <Text style={styles.sectionTitle}>Recent Candles</Text>
              {candles.slice(0, 20).map((c) => (
                <View key={c.id} style={styles.candleRow}>
                  <Ionicons name="flame" size={16} color={MemoriaColors.gold} />
                  <Text style={styles.candleRowName}>{c.visitor_name || 'Anonymous Visitor'}</Text>
                  <Text style={styles.tributeDate}>{formatRelativeDateTime(c.created_at)}</Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}

      {/* FAMILY ACCESS TAB */}
      {activeTab === 'access' && canEditContent ? (
        <FamilyAccessPanel deceasedId={memorial.id} memorialName={memorial.full_name} />
      ) : null}

      {/* Add / Edit Life Event Modal */}
      <Modal visible={eventModalOpen} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {editingEventId ? 'Edit Life Story Milestone' : 'Add Life Story Milestone'}
            </Text>
            <FormInput
              label="Milestone Title"
              placeholder="e.g., Graduated College, Married Maria"
              value={eventTitle}
              onChangeText={setEventTitle}
              maxLength={160}
              required
            />
            <FormInput
              label="Date (YYYY-MM-DD, optional)"
              placeholder="1985-06-15"
              value={eventDate}
              onChangeText={setEventDate}
              autoCapitalize="none"
            />
            <FormInput
              label="Description (optional)"
              placeholder="Share details about this moment..."
              value={eventDesc}
              onChangeText={setEventDesc}
              multiline
            />
            <View style={styles.modalActions}>
              <PrimaryButton
                label="Cancel"
                variant="outline"
                compact
                onPress={() => setEventModalOpen(false)}
                style={{ flex: 1 }}
              />
              <PrimaryButton
                label="Save"
                compact
                loading={savingEvent}
                onPress={handleSaveLifeEvent}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Edit Biography & Family Info Modal */}
      <Modal visible={storyModalOpen} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Edit Biography & Family Info</Text>
            <FormInput
              label="Biography"
              placeholder="Write a respectful summary of their life and legacy..."
              value={bioDraft}
              onChangeText={setBioDraft}
              multiline
            />
            <FormInput
              label="Family Information"
              placeholder="Beloved spouse, children, grandchildren..."
              value={familyInfoDraft}
              onChangeText={setFamilyInfoDraft}
              multiline
            />
            <View style={styles.modalActions}>
              <PrimaryButton
                label="Cancel"
                variant="outline"
                compact
                onPress={() => setStoryModalOpen(false)}
                style={{ flex: 1 }}
              />
              <PrimaryButton
                label="Save"
                compact
                loading={savingStory}
                onPress={handleSaveStory}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: MemoriaColors.cream },
  content: { padding: 16, paddingBottom: 40 },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: MemoriaColors.cream,
  },
  loadingText: { marginTop: 12, color: MemoriaColors.muted, fontSize: 14 },
  gateContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
    backgroundColor: MemoriaColors.cream,
  },
  gateCard: {
    backgroundColor: MemoriaColors.white,
    borderRadius: MemoriaRadius.lg,
    padding: 24,
    borderWidth: 1,
    borderColor: MemoriaColors.border,
  },
  gateIcon: {
    alignSelf: 'center',
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: MemoriaColors.goldSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  gateTitle: { fontSize: 20, fontWeight: '800', color: MemoriaColors.forest, textAlign: 'center' },
  gateSubtitle: { fontSize: 13, color: MemoriaColors.goldDark, fontWeight: '600', textAlign: 'center', marginTop: 4 },
  gateDesc: { fontSize: 13.5, color: MemoriaColors.muted, textAlign: 'center', marginVertical: 14, lineHeight: 20 },
  errorText: { color: MemoriaColors.danger, fontSize: 13, marginBottom: 10 },
  heroCard: {
    backgroundColor: MemoriaColors.white,
    borderRadius: MemoriaRadius.lg,
    overflow: 'hidden',
    alignItems: 'center',
    paddingBottom: 20,
    paddingHorizontal: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: MemoriaColors.border,
  },
  heroArchTop: {
    height: 54,
    backgroundColor: MemoriaColors.forest,
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  heroPhoto: {
    width: 108,
    height: 108,
    borderRadius: 54,
    marginTop: 14,
    borderWidth: 3.5,
    borderColor: MemoriaColors.gold,
    backgroundColor: MemoriaColors.cream,
  },
  heroPhotoPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  inMemory: {
    marginTop: 12,
    fontSize: 12,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    fontWeight: '700',
    color: MemoriaColors.goldDark,
  },
  fullName: {
    marginTop: 4,
    fontSize: 24,
    fontWeight: '800',
    color: MemoriaColors.forest,
    textAlign: 'center',
  },
  dates: {
    marginTop: 4,
    fontSize: 14,
    color: MemoriaColors.muted,
    textAlign: 'center',
  },
  heroBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
  },
  candlePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: MemoriaColors.goldSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: MemoriaRadius.pill,
  },
  candlePillText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: MemoriaColors.goldDark,
  },
  cemeteryText: {
    marginTop: 10,
    fontSize: 12.5,
    color: MemoriaColors.muted,
    textAlign: 'center',
  },
  tabRow: {
    gap: 8,
    paddingBottom: 14,
  },
  tabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: MemoriaRadius.pill,
    backgroundColor: MemoriaColors.white,
    borderWidth: 1,
    borderColor: MemoriaColors.border,
  },
  tabPillActive: {
    backgroundColor: MemoriaColors.forest,
    borderColor: MemoriaColors.forest,
  },
  tabText: { fontSize: 13, fontWeight: '600', color: MemoriaColors.forest },
  tabTextActive: { color: MemoriaColors.white },
  sectionGap: { gap: 12 },
  card: {
    backgroundColor: MemoriaColors.white,
    borderRadius: MemoriaRadius.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: MemoriaColors.border,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: MemoriaColors.forest, marginBottom: 8 },
  bodyText: { fontSize: 14.5, color: MemoriaColors.text, lineHeight: 22 },
  rowHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  timeline: { paddingLeft: 10, gap: 12 },
  timelineItem: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  timelineDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: MemoriaColors.gold,
    marginTop: 14,
    borderWidth: 2,
    borderColor: MemoriaColors.cream,
  },
  timelineCard: {
    flex: 1,
    backgroundColor: MemoriaColors.white,
    borderRadius: MemoriaRadius.md,
    padding: 14,
    borderWidth: 1,
    borderColor: MemoriaColors.border,
  },
  timelineHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  timelineDate: { fontSize: 12, fontWeight: '700', color: MemoriaColors.goldDark },
  timelineTitle: { fontSize: 15, fontWeight: '700', color: MemoriaColors.forest },
  timelineDesc: { marginTop: 4, fontSize: 13.5, color: MemoriaColors.textSecondary, lineHeight: 19 },
  tributeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  tributeAuthor: { fontSize: 14.5, fontWeight: '700', color: MemoriaColors.forest },
  tributeMetaRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  tributeDate: { fontSize: 12, color: MemoriaColors.muted },
  candleHero: {
    backgroundColor: MemoriaColors.white,
    borderRadius: MemoriaRadius.lg,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: MemoriaColors.border,
  },
  flameCircle: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: MemoriaColors.goldSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  candleCount: { fontSize: 36, fontWeight: '800', color: MemoriaColors.forest },
  candleCountLabel: { fontSize: 13.5, color: MemoriaColors.muted, fontWeight: '600' },
  candleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: MemoriaColors.creamDark,
    gap: 8,
  },
  candleRowName: { flex: 1, fontSize: 14, color: MemoriaColors.text, fontWeight: '600' },
  modalOverlay: {
    flex: 1,
    backgroundColor: MemoriaColors.overlay,
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: MemoriaColors.cream,
    borderRadius: MemoriaRadius.lg,
    padding: 20,
  },
  modalTitle: { fontSize: 18, fontWeight: '700', color: MemoriaColors.forest, marginBottom: 12 },
  modalActions: { flexDirection: 'row', gap: 10 },
});
