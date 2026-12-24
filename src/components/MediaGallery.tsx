import React, { useState } from 'react';
import {
  Alert,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useVideoPlayer, VideoView } from 'expo-video';
import { MemoriaColors, MemoriaRadius, MemoriaShadow } from '@/constants/colors';
import type { MemorialMediaItem } from '@/types/database';
import {
  deleteMemorialMedia,
  pickMediaAsset,
  reviewContribution,
  submitWrittenMemory,
  updateMemoryDetails,
  uploadMemorialMedia,
} from '@/services/mediaService';
import { formatDate, isValidIsoDate } from '@/utils/dates';
import { FormInput } from './FormInput';
import { PrimaryButton } from './PrimaryButton';
import { EmptyState } from './EmptyState';

function VideoPlayerBox({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = false;
  });
  return (
    <VideoView
      player={player}
      style={styles.videoPlayer}
      nativeControls
      fullscreenOptions={{ enable: true }}
      allowsPictureInPicture
      contentFit="contain"
    />
  );
}

interface MediaGalleryProps {
  deceasedId: string;
  items: MemorialMediaItem[];
  canUpload: boolean;
  currentUserId: string | null;
  isAdmin: boolean;
  isOwner?: boolean;
  onRefresh: () => void;
}

export function MediaGallery({
  deceasedId,
  items,
  canUpload,
  currentUserId,
  isAdmin,
  isOwner = false,
  onRefresh,
}: MediaGalleryProps) {
  const canReview = isAdmin || isOwner;

  const [selected, setSelected] = useState<MemorialMediaItem | null>(null);
  const [editCaption, setEditCaption] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editMemoryDate, setEditMemoryDate] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadMode, setUploadMode] = useState<'media' | 'story'>('media');
  const [pickedAsset, setPickedAsset] =
    useState<Awaited<ReturnType<typeof pickMediaAsset>>['asset']>(null);
  const [caption, setCaption] = useState('');
  const [description, setDescription] = useState('');
  const [memoryDate, setMemoryDate] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const canModifyItem = (item: MemorialMediaItem) =>
    canReview || (Boolean(currentUserId) && item.uploaded_by === currentUserId);

  const pendingItems = items.filter((i) => i.status === 'pending');
  const visibleItems = canReview
    ? items.filter((i) => i.status === 'approved')
    : items.filter((i) => i.status === 'approved' || i.uploaded_by === currentUserId);

  const handlePick = async (mode: 'photo' | 'video') => {
    setUploadError(null);
    const result = await pickMediaAsset(mode);
    if (result.error) {
      setUploadError(result.error);
      return;
    }
    if (result.asset) {
      setUploadMode('media');
      setPickedAsset(result.asset);
      setUploadModalOpen(true);
    }
  };

  const handleOpenStoryModal = () => {
    setUploadError(null);
    setPickedAsset(null);
    setUploadMode('story');
    setUploadModalOpen(true);
  };

  const handleUpload = async () => {
    if (!currentUserId) return;
    if (memoryDate.trim() && !isValidIsoDate(memoryDate.trim())) {
      setUploadError('Memory date must be in YYYY-MM-DD format (or leave blank).');
      return;
    }

    const defaultStatus = canReview ? 'approved' : 'pending';
    setUploading(true);
    setUploadError(null);

    const res =
      uploadMode === 'story'
        ? await submitWrittenMemory({
            deceasedId,
            title: caption,
            description,
            memoryDate: memoryDate.trim() || null,
            uploadedBy: currentUserId,
            status: defaultStatus,
          })
        : pickedAsset
          ? await uploadMemorialMedia(deceasedId, pickedAsset, caption, currentUserId, {
              description,
              memoryDate: memoryDate.trim() || null,
              status: defaultStatus,
            })
          : { item: null, error: 'Please select a photo or video.' };

    setUploading(false);
    if (res.error) {
      setUploadError(res.error);
      return;
    }

    setUploadModalOpen(false);
    setPickedAsset(null);
    setCaption('');
    setDescription('');
    setMemoryDate('');
    if (defaultStatus === 'pending') {
      Alert.alert(
        'Contribution Submitted',
        'Your memory has been submitted and is awaiting approval by the memorial owner or administrator.'
      );
    }
    onRefresh();
  };

  const handleReview = async (item: MemorialMediaItem, status: 'approved' | 'rejected') => {
    if (!currentUserId) return;
    const res = await reviewContribution(item.id, status, currentUserId);
    if (res.error) {
      Alert.alert('Error', res.error);
      return;
    }
    onRefresh();
  };

  const handleDelete = (item: MemorialMediaItem) => {
    Alert.alert('Remove Memory', 'Are you sure you want to permanently remove this memory?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          const res = await deleteMemorialMedia(item);
          if (res.error) {
            Alert.alert('Error', res.error);
          } else {
            setSelected(null);
            onRefresh();
          }
        },
      },
    ]);
  };

  const handleSaveEdit = async () => {
    if (!selected) return;
    if (editMemoryDate.trim() && !isValidIsoDate(editMemoryDate.trim())) {
      Alert.alert('Validation', 'Memory date must be in YYYY-MM-DD format.');
      return;
    }
    setSavingEdit(true);
    const res = await updateMemoryDetails(selected.id, {
      caption: editCaption,
      description: editDescription,
      memory_date: editMemoryDate.trim() || null,
    });
    setSavingEdit(false);
    if (res.error) {
      Alert.alert('Error', res.error);
      return;
    }
    setSelected({
      ...selected,
      caption: editCaption.trim() || null,
      description: editDescription.trim() || null,
      memory_date: editMemoryDate.trim() || null,
    });
    onRefresh();
  };

  return (
    <View>
      {canUpload ? (
        <View style={styles.uploadActions}>
          <View style={styles.uploadRow}>
            <PrimaryButton
              label="Add Photo"
              icon="image-outline"
              compact
              onPress={() => handlePick('photo')}
              style={styles.uploadBtn}
            />
            <PrimaryButton
              label="Add Video"
              icon="videocam-outline"
              variant="gold"
              compact
              onPress={() => handlePick('video')}
              style={styles.uploadBtn}
            />
          </View>
          <PrimaryButton
            label="Write a Memory Story"
            icon="document-text-outline"
            variant="outline"
            compact
            onPress={handleOpenStoryModal}
          />
        </View>
      ) : null}

      {uploadError && !uploadModalOpen ? <Text style={styles.inlineError}>{uploadError}</Text> : null}

      {/* Pending Family Contributions (for Admin / Memorial Owner) */}
      {canReview && pendingItems.length > 0 ? (
        <View style={[styles.pendingSection, MemoriaShadow.subtle]}>
          <Text style={styles.pendingHeader}>
            Pending Family Contributions ({pendingItems.length})
          </Text>
          {pendingItems.map((item) => (
            <View key={item.id} style={styles.pendingCard}>
              <View style={styles.pendingRow}>
                {item.media_type === 'photo' && item.signed_url ? (
                  <Image source={{ uri: item.signed_url }} style={styles.pendingThumb} />
                ) : (
                  <View style={[styles.pendingThumb, styles.pendingThumbIcon]}>
                    <Ionicons
                      name={item.media_type === 'video' ? 'videocam' : 'document-text'}
                      size={22}
                      color={MemoriaColors.forest}
                    />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.pendingTitle} numberOfLines={1}>
                    {item.caption || `${item.media_type.toUpperCase()} Memory`}
                  </Text>
                  {item.description ? (
                    <Text style={styles.pendingDesc} numberOfLines={2}>
                      {item.description}
                    </Text>
                  ) : null}
                  {item.memory_date ? (
                    <Text style={styles.pendingDate}>{formatDate(item.memory_date)}</Text>
                  ) : null}
                </View>
              </View>
              <View style={styles.pendingBtns}>
                <PrimaryButton
                  label="Approve"
                  icon="checkmark-circle-outline"
                  compact
                  onPress={() => handleReview(item, 'approved')}
                  style={{ flex: 1 }}
                />
                <PrimaryButton
                  label="Reject"
                  icon="close-circle-outline"
                  variant="danger"
                  compact
                  onPress={() => handleReview(item, 'rejected')}
                  style={{ flex: 1 }}
                />
              </View>
            </View>
          ))}
        </View>
      ) : null}

      {visibleItems.length === 0 ? (
        <EmptyState
          icon="images-outline"
          title="No memories shared yet"
          message={
            canUpload
              ? 'Upload cherished photographs, videos, or written memories to keep this legacy alive.'
              : 'Approved photos, videos, and memories shared by the family will appear here.'
          }
        />
      ) : (
        <View style={styles.grid}>
          {visibleItems.map((item) => (
            <TouchableOpacity
              key={item.id}
              activeOpacity={0.85}
              style={[styles.tile, MemoriaShadow.subtle]}
              onPress={() => {
                setSelected(item);
                setEditCaption(item.caption ?? '');
                setEditDescription(item.description ?? '');
                setEditMemoryDate(item.memory_date ?? '');
              }}>
              {item.media_type === 'photo' && item.signed_url ? (
                <Image source={{ uri: item.signed_url }} style={styles.tileImage} />
              ) : item.media_type === 'story' ? (
                <View style={styles.storyTile}>
                  <Ionicons name="book-outline" size={26} color={MemoriaColors.goldDark} />
                  <Text style={styles.storyTileTitle} numberOfLines={2}>
                    {item.caption || 'Written Memory'}
                  </Text>
                  {item.description ? (
                    <Text style={styles.storyTileBody} numberOfLines={3}>
                      {item.description}
                    </Text>
                  ) : null}
                </View>
              ) : (
                <View style={styles.videoTile}>
                  <Ionicons name="play-circle" size={38} color={MemoriaColors.gold} />
                  <Text style={styles.videoLabel}>
                    {item.media_type === 'video' ? 'Video' : 'Unavailable'}
                  </Text>
                </View>
              )}

              {item.status !== 'approved' ? (
                <View
                  style={[
                    styles.statusTag,
                    item.status === 'rejected' ? styles.statusRejected : styles.statusPending,
                  ]}>
                  <Text style={styles.statusTagText}>
                    {item.status === 'pending' ? 'Pending' : 'Rejected'}
                  </Text>
                </View>
              ) : null}

              {item.caption && item.media_type !== 'story' ? (
                <View style={styles.captionBar}>
                  <Text style={styles.captionText} numberOfLines={1}>
                    {item.caption}
                  </Text>
                </View>
              ) : null}
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* Upload / Written Memory Modal */}
      <Modal visible={uploadModalOpen} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <ScrollView contentContainerStyle={styles.modalScroll} keyboardShouldPersistTaps="handled">
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>
                {uploadMode === 'story' ? 'Share a Written Memory' : 'Upload Memory'}
              </Text>
              {uploadMode === 'media' && pickedAsset?.type === 'video' ? (
                <View style={styles.previewVideo}>
                  <Ionicons name="videocam" size={36} color={MemoriaColors.forest} />
                  <Text style={styles.previewFileName} numberOfLines={1}>
                    {pickedAsset.fileName ?? 'Selected video'}
                  </Text>
                </View>
              ) : uploadMode === 'media' && pickedAsset?.uri ? (
                <Image source={{ uri: pickedAsset.uri }} style={styles.previewImage} />
              ) : null}
              <FormInput
                label={uploadMode === 'story' ? 'Memory Title' : 'Caption (optional)'}
                placeholder="e.g., Family Christmas 2018"
                value={caption}
                onChangeText={setCaption}
                maxLength={240}
                required={uploadMode === 'story'}
              />
              <FormInput
                label="Date of Memory (YYYY-MM-DD, optional)"
                placeholder="2018-12-25"
                value={memoryDate}
                onChangeText={setMemoryDate}
                autoCapitalize="none"
              />
              <FormInput
                label={uploadMode === 'story' ? 'Memory Story' : 'Description (optional)'}
                placeholder="Write the story behind this cherished moment..."
                value={description}
                onChangeText={setDescription}
                multiline
                required={uploadMode === 'story'}
              />
              {uploadError ? <Text style={styles.inlineError}>{uploadError}</Text> : null}
              {uploadMode === 'media' ? (
                <Text style={styles.limitNote}>
                  Allowed formats: JPG, PNG, WebP, HEIC, MP4, MOV, WebM (max 25 MB).
                </Text>
              ) : null}
              <View style={styles.modalActions}>
                <PrimaryButton
                  label="Cancel"
                  variant="outline"
                  compact
                  onPress={() => {
                    setUploadModalOpen(false);
                    setPickedAsset(null);
                    setCaption('');
                    setDescription('');
                    setMemoryDate('');
                    setUploadError(null);
                  }}
                  style={styles.modalBtn}
                />
                <PrimaryButton
                  label={uploadMode === 'story' ? 'Submit Memory' : 'Upload'}
                  icon="cloud-upload-outline"
                  compact
                  loading={uploading}
                  onPress={handleUpload}
                  style={styles.modalBtn}
                />
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* Viewer & Edit Modal */}
      <Modal visible={Boolean(selected)} animationType="fade" transparent>
        <View style={styles.viewerOverlay}>
          <ScrollView contentContainerStyle={styles.modalScroll} keyboardShouldPersistTaps="handled">
            <View style={styles.viewerCard}>
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={() => setSelected(null)}
                accessibilityLabel="Close viewer">
                <Ionicons name="close" size={24} color={MemoriaColors.forest} />
              </TouchableOpacity>

              {selected?.media_type === 'photo' && selected.signed_url ? (
                <Image
                  source={{ uri: selected.signed_url }}
                  style={styles.viewerImage}
                  resizeMode="contain"
                />
              ) : selected?.media_type === 'video' && selected.signed_url ? (
                <VideoPlayerBox uri={selected.signed_url} />
              ) : selected?.media_type === 'story' ? (
                <View style={styles.storyViewerBox}>
                  <Ionicons name="book" size={32} color={MemoriaColors.gold} />
                </View>
              ) : (
                <View style={styles.unavailableBox}>
                  <Ionicons name="alert-circle-outline" size={32} color={MemoriaColors.muted} />
                  <Text style={styles.unavailableText}>Media preview is temporarily unavailable.</Text>
                </View>
              )}

              {selected && canModifyItem(selected) ? (
                <View style={styles.manageArea}>
                  <FormInput
                    label="Caption / Title"
                    value={editCaption}
                    onChangeText={setEditCaption}
                    placeholder="Title or caption"
                  />
                  <FormInput
                    label="Memory Date (YYYY-MM-DD)"
                    value={editMemoryDate}
                    onChangeText={setEditMemoryDate}
                    placeholder="2018-12-25"
                    autoCapitalize="none"
                  />
                  <FormInput
                    label="Description"
                    value={editDescription}
                    onChangeText={setEditDescription}
                    placeholder="Describe this memory"
                    multiline
                  />
                  <View style={styles.modalActions}>
                    <PrimaryButton
                      label="Save Changes"
                      compact
                      loading={savingEdit}
                      onPress={handleSaveEdit}
                      style={styles.modalBtn}
                    />
                    <PrimaryButton
                      label="Delete"
                      variant="danger"
                      icon="trash-outline"
                      compact
                      onPress={() => handleDelete(selected)}
                      style={styles.modalBtn}
                    />
                  </View>
                </View>
              ) : (
                <View style={styles.viewerMeta}>
                  {selected?.caption ? (
                    <Text style={styles.viewerCaption}>{selected.caption}</Text>
                  ) : null}
                  {selected?.memory_date ? (
                    <Text style={styles.viewerDate}>{formatDate(selected.memory_date)}</Text>
                  ) : null}
                  {selected?.description ? (
                    <Text style={styles.viewerDesc}>{selected.description}</Text>
                  ) : null}
                </View>
              )}
            </View>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  uploadActions: {
    gap: 8,
    marginBottom: 14,
  },
  uploadRow: {
    flexDirection: 'row',
    gap: 10,
  },
  uploadBtn: {
    flex: 1,
  },
  inlineError: {
    color: MemoriaColors.danger,
    fontSize: 13,
    marginBottom: 10,
  },
  pendingSection: {
    backgroundColor: MemoriaColors.warningSoft,
    borderRadius: MemoriaRadius.lg,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: MemoriaColors.gold,
    gap: 10,
  },
  pendingHeader: {
    fontSize: 14,
    fontWeight: '700',
    color: MemoriaColors.forest,
  },
  pendingCard: {
    backgroundColor: MemoriaColors.white,
    borderRadius: MemoriaRadius.md,
    padding: 10,
    gap: 8,
  },
  pendingRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  pendingThumb: {
    width: 52,
    height: 52,
    borderRadius: MemoriaRadius.sm,
  },
  pendingThumbIcon: {
    backgroundColor: MemoriaColors.forestSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pendingTitle: { fontSize: 13.5, fontWeight: '700', color: MemoriaColors.forest },
  pendingDesc: { fontSize: 12, color: MemoriaColors.textSecondary, marginTop: 2 },
  pendingDate: { fontSize: 11, color: MemoriaColors.goldDark, marginTop: 2, fontWeight: '600' },
  pendingBtns: { flexDirection: 'row', gap: 8 },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  tile: {
    width: '48.3%',
    aspectRatio: 1,
    borderRadius: MemoriaRadius.md,
    overflow: 'hidden',
    backgroundColor: MemoriaColors.white,
    borderWidth: 1,
    borderColor: MemoriaColors.border,
  },
  tileImage: {
    width: '100%',
    height: '100%',
  },
  storyTile: {
    flex: 1,
    backgroundColor: MemoriaColors.cream,
    padding: 12,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  storyTileTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: MemoriaColors.forest,
    textAlign: 'center',
  },
  storyTileBody: {
    fontSize: 11.5,
    color: MemoriaColors.textSecondary,
    textAlign: 'center',
    lineHeight: 16,
  },
  videoTile: {
    flex: 1,
    backgroundColor: MemoriaColors.forestDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoLabel: {
    marginTop: 6,
    color: MemoriaColors.cream,
    fontSize: 12.5,
    fontWeight: '600',
  },
  statusTag: {
    position: 'absolute',
    top: 6,
    left: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: MemoriaRadius.pill,
  },
  statusPending: { backgroundColor: MemoriaColors.warning },
  statusRejected: { backgroundColor: MemoriaColors.danger },
  statusTagText: { color: MemoriaColors.white, fontSize: 10, fontWeight: '700' },
  captionBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(20, 32, 26, 0.68)',
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  captionText: {
    color: MemoriaColors.white,
    fontSize: 11.5,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: MemoriaColors.overlay,
    justifyContent: 'center',
    padding: 20,
  },
  modalScroll: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  modalCard: {
    backgroundColor: MemoriaColors.cream,
    borderRadius: MemoriaRadius.lg,
    padding: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: MemoriaColors.forest,
    marginBottom: 14,
  },
  previewImage: {
    width: '100%',
    height: 180,
    borderRadius: MemoriaRadius.md,
    marginBottom: 14,
  },
  previewVideo: {
    height: 110,
    backgroundColor: MemoriaColors.forestSoft,
    borderRadius: MemoriaRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    paddingHorizontal: 12,
  },
  previewFileName: {
    marginTop: 6,
    fontSize: 13,
    color: MemoriaColors.forest,
  },
  limitNote: {
    fontSize: 11.5,
    color: MemoriaColors.muted,
    marginBottom: 14,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
  },
  modalBtn: {
    flex: 1,
  },
  viewerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(12, 20, 16, 0.88)',
    justifyContent: 'center',
    padding: 16,
  },
  viewerCard: {
    backgroundColor: MemoriaColors.cream,
    borderRadius: MemoriaRadius.lg,
    padding: 16,
  },
  closeBtn: {
    alignSelf: 'flex-end',
    padding: 4,
    marginBottom: 8,
  },
  viewerImage: {
    width: '100%',
    height: 280,
    borderRadius: MemoriaRadius.md,
    backgroundColor: '#141B17',
  },
  videoPlayer: {
    width: '100%',
    height: 240,
    borderRadius: MemoriaRadius.md,
    backgroundColor: '#000',
  },
  storyViewerBox: {
    height: 90,
    backgroundColor: MemoriaColors.goldSoft,
    borderRadius: MemoriaRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unavailableBox: {
    height: 160,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: MemoriaColors.creamDark,
    borderRadius: MemoriaRadius.md,
  },
  unavailableText: {
    marginTop: 8,
    color: MemoriaColors.muted,
    fontSize: 13,
  },
  manageArea: {
    marginTop: 14,
  },
  viewerMeta: {
    marginTop: 12,
    gap: 6,
  },
  viewerCaption: {
    fontSize: 16,
    fontWeight: '700',
    color: MemoriaColors.forest,
    textAlign: 'center',
  },
  viewerDate: {
    fontSize: 12.5,
    fontWeight: '600',
    color: MemoriaColors.goldDark,
    textAlign: 'center',
  },
  viewerDesc: {
    fontSize: 14,
    color: MemoriaColors.text,
    textAlign: 'center',
    lineHeight: 20,
    marginTop: 4,
  },
});
