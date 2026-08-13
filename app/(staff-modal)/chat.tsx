import React, { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Pressable,
  StatusBar,
  ActivityIndicator,
  KeyboardAvoidingView,
  Keyboard,
  KeyboardEvent,
  Platform,
  TextInput,
  FlatList,
  Animated,
  Modal,
  Alert,
  Linking,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons, Feather } from '@expo/vector-icons';
import Svg, { Path } from 'react-native-svg';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import * as Haptics from 'expo-haptics';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';
import ReanimatedView, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { format, isSameDay, isToday, isYesterday } from 'date-fns';
import { chatService, ChatMessage } from '@/api/services/chat.service';
import { useSocket } from '@/context/SocketContext';
import { useAuth } from '@/context/AuthContext';
import { CachedImage as Image } from '@/components/ui/CachedImage';
import { useTheme } from '@/context/ThemeContext';
import { getDisplayRole } from '@/lib/formatRole';
import { chatQueryKeys } from '@/api/queryKeys/chat';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const formatCompactName = (fullName?: string | null) => {
  if (!fullName) return 'Unknown';
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return parts[0] || 'Unknown';
  const firstName = parts[0];
  const initials = parts
    .slice(1)
    .slice(0, 2)
    .map((p) => `${p.charAt(0).toUpperCase()}.`)
    .join(' ');
  return `${firstName} ${initials}`.trim();
};

const QUOTE_PREVIEW_LABELS: Record<string, string> = {
  IMAGE: '📷 Photo',
  FILE: '📄 Document',
  AUDIO: '🎤 Voice message',
  VIDEO: '🎥 Video',
};

const getQuotePreviewText = (msg?: { content?: string | null; type?: string | null } | null) => {
  if (!msg) return 'Message';
  if (msg.content && msg.content.trim()) return msg.content;
  return (msg.type && QUOTE_PREVIEW_LABELS[msg.type]) || 'Message';
};

// ---------------------------------------------------------------------------
// Bubble color helpers — Atlas-blue tinted (WhatsApp convention), not solid
// ---------------------------------------------------------------------------

const getOutgoingBubbleColors = (isDark: boolean) =>
  isDark
    ? { bg: '#123C63', text: '#F1F5F9', tickMuted: 'rgba(241,245,249,0.6)', tickRead: '#60A5FA' }
    : { bg: '#DCEEFB', text: '#0F172A', tickMuted: 'rgba(15,23,42,0.45)', tickRead: '#0EA5E9' };

// ---------------------------------------------------------------------------
// BubbleTail — WhatsApp's signature curved corner tail, attached only to the
// last bubble in a consecutive same-sender run.
// ---------------------------------------------------------------------------

const BubbleTail = ({ side, color }: { side: 'left' | 'right'; color: string }) => (
  <Svg
    width={8}
    height={13}
    viewBox="0 0 8 13"
    style={{
      position: 'absolute',
      bottom: 0,
      [side]: -7,
      transform: side === 'right' ? [{ scaleX: -1 }] : undefined,
    }}>
    <Path d="M1.533,3.568L8,12.193V0H2.812C1.042,0,0.474,1.156,1.533,3.568z" fill={color} />
  </Svg>
);

// ---------------------------------------------------------------------------
// TypingIndicator
// ---------------------------------------------------------------------------

const TypingIndicator = ({
  isDark,
  palette,
}: {
  isDark: boolean;
  palette: { card: string; border: string; textMuted: string };
}) => {
  const dot1 = useRef(new Animated.Value(0)).current;
  const dot2 = useRef(new Animated.Value(0)).current;
  const dot3 = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animate = (dot: Animated.Value, delay: number) => {
      Animated.loop(
        Animated.sequence([
          Animated.timing(dot, { toValue: 1, duration: 400, useNativeDriver: true, delay }),
          Animated.timing(dot, { toValue: 0, duration: 400, useNativeDriver: true }),
        ])
      ).start();
    };
    animate(dot1, 0);
    animate(dot2, 200);
    animate(dot3, 400);
  }, []);

  const dotStyle = (anim: Animated.Value) => ({
    transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [0, -4] }) }],
  });

  return (
    <View
      className="mb-4 ml-4 mt-2 w-16 rounded-3xl rounded-bl-sm border px-4 py-3 shadow-sm"
      style={{
        backgroundColor: palette.card,
        borderColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)',
      }}>
      <View className="flex-row items-center justify-center space-x-1">
        {[dot1, dot2, dot3].map((dot, i) => (
          <Animated.View
            key={i}
            style={[
              dotStyle(dot),
              {
                width: 6,
                height: 6,
                borderRadius: 3,
                backgroundColor: palette.textMuted,
                marginHorizontal: i === 1 ? 2 : 0,
              },
            ]}
          />
        ))}
      </View>
    </View>
  );
};

// ---------------------------------------------------------------------------
// MemoizedMessageItem
// ---------------------------------------------------------------------------

const formatAttachmentSize = (bytes?: number) => {
  if (!bytes) return '';
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const MemoizedMessageItem = React.memo(
  ({
    item,
    userId,
    previousMessage,
    nextMessage,
    showGroupSenderMeta,
    isDark,
    palette,
    canInteract,
    onImagePress,
    onSwipeReply,
    onLongPressMessage,
  }: {
    item: ChatMessage;
    userId: string | undefined;
    previousMessage: ChatMessage | null;
    nextMessage: ChatMessage | null;
    showGroupSenderMeta: boolean;
    isDark: boolean;
    palette: {
      card: string;
      cardSoft: string;
      text: string;
      textMuted: string;
      border: string;
      primary: string;
    };
    canInteract: boolean;
    onImagePress: (url: string) => void;
    onSwipeReply: (item: ChatMessage) => void;
    onLongPressMessage: (item: ChatMessage) => void;
  }) => {
    const isMe = item.senderId === userId;
    const isOptimistic = item.id.startsWith('temp-');
    const attachment = item.metadata;
    const isImage = item.type === 'IMAGE' && !!attachment?.fileUrl;
    const isFileAttachment = !isImage && !!attachment?.fileUrl;
    // Optimistic attachment messages start out pointing at the local picker
    // URI (file:// / content://, not yet a real https:// upload) — while
    // that's true, render it as a live "sending" preview like WhatsApp.
    const isPendingUpload =
      isOptimistic && !!attachment && !/^https?:\/\//.test(attachment.fileUrl);

    const showDateSeparator =
      !previousMessage || !isSameDay(new Date(previousMessage.createdAt), new Date(item.createdAt));

    const showSenderIdentity =
      showGroupSenderMeta &&
      !isMe &&
      (!previousMessage ||
        previousMessage.senderId !== item.senderId ||
        !isSameDay(new Date(previousMessage.createdAt), new Date(item.createdAt)));

    // Last bubble in a consecutive same-sender run gets the WhatsApp tail
    // and extra breathing room before the next sender's cluster starts.
    const isLastInGroup =
      !nextMessage ||
      nextMessage.senderId !== item.senderId ||
      !isSameDay(new Date(nextMessage.createdAt), new Date(item.createdAt));

    const outgoing = getOutgoingBubbleColors(isDark);
    const [imageLoadFailed, setImageLoadFailed] = useState(false);

    // Swipe-left-to-reply, WhatsApp style — fires the moment the drag
    // crosses the threshold (not on release), with a haptic tick, then the
    // row springs back regardless of how far it was dragged.
    const swipeX = useSharedValue(0);
    const hasTriggeredSwipeReply = useSharedValue(false);
    const triggerSwipeReply = useCallback(() => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      onSwipeReply(item);
    }, [onSwipeReply, item]);
    const panGesture = useMemo(
      () =>
        Gesture.Pan()
          .enabled(canInteract)
          .activeOffsetX(-15)
          .failOffsetY([-10, 10])
          .onUpdate((e) => {
            swipeX.value = Math.max(-72, Math.min(e.translationX, 0));
            if (!hasTriggeredSwipeReply.value && swipeX.value < -50) {
              hasTriggeredSwipeReply.value = true;
              scheduleOnRN(triggerSwipeReply);
            }
          })
          .onEnd(() => {
            swipeX.value = withSpring(0, { damping: 18, stiffness: 220 });
            hasTriggeredSwipeReply.value = false;
          }),
      [canInteract, triggerSwipeReply, swipeX, hasTriggeredSwipeReply]
    );
    const rowAnimatedStyle = useAnimatedStyle(() => ({
      transform: [{ translateX: swipeX.value }],
    }));
    const replyHintStyle = useAnimatedStyle(() => ({
      opacity: Math.min(-swipeX.value / 50, 1),
      transform: [{ scale: 0.6 + Math.min(-swipeX.value / 50, 1) * 0.4 }],
    }));

    const handleLongPress = useCallback(() => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      onLongPressMessage(item);
    }, [onLongPressMessage, item]);

    // A single press handler on the *outer* bubble (rather than a nested
    // TouchableOpacity around the image/file content) so long-press for the
    // action sheet isn't stolen by an inner touchable's responder claim.
    const handleBubblePress = useCallback(() => {
      if (isPendingUpload || !attachment?.fileUrl) return;
      if (isImage) {
        onImagePress(attachment.fileUrl);
      } else if (isFileAttachment) {
        Linking.openURL(attachment.fileUrl);
      }
    }, [isPendingUpload, attachment, isImage, isFileAttachment, onImagePress]);

    const formatMessageTime = (dateStr: string) => {
      try {
        return format(new Date(dateStr), 'HH:mm');
      } catch {
        return '';
      }
    };

    const renderDateSeparator = () => {
      const date = new Date(item.createdAt);
      let dateText = isToday(date)
        ? 'Today'
        : isYesterday(date)
          ? 'Yesterday'
          : format(date, 'dd/MM/yyyy');
      return (
        <View className="my-4 items-center">
          <View className="rounded-full px-3 py-1" style={{ backgroundColor: palette.cardSoft }}>
            <Text className="font-n-medium text-xs" style={{ color: palette.textMuted }}>
              {dateText}
            </Text>
          </View>
        </View>
      );
    };

    const renderFooter = (timeColor: string) => (
      <View className="mt-1 flex-row items-center space-x-1 self-end opacity-80">
        <Text className="font-n-regular text-[9px]" style={{ color: timeColor }}>
          {formatMessageTime(item.createdAt)}
        </Text>
        {isMe && (
          <View className="flex-row items-center">
            {isOptimistic ? (
              <Ionicons name="time-outline" size={10} color={timeColor} />
            ) : item.isRead ? (
              <Ionicons name="checkmark-done" size={13} color={outgoing.tickRead} />
            ) : (
              <Ionicons name="checkmark" size={13} color={timeColor} />
            )}
          </View>
        )}
      </View>
    );

    const renderReplyQuote = (compact?: boolean) =>
      item.replyTo && (
        <View
          style={{
            flexDirection: 'row',
            borderRadius: 8,
            overflow: 'hidden',
            marginBottom: 6,
            marginHorizontal: compact ? 6 : 0,
            marginTop: compact ? 6 : 0,
            backgroundColor: isMe ? 'rgba(255,255,255,0.16)' : palette.cardSoft,
          }}>
          <View style={{ width: 3, backgroundColor: isMe ? '#FFFFFF' : palette.primary }} />
          <View style={{ paddingVertical: 4, paddingHorizontal: 8, flexShrink: 1 }}>
            <Text
              numberOfLines={1}
              className="font-n-semibold text-[12px]"
              style={{ color: isMe ? outgoing.text : palette.primary }}>
              {item.replyTo.sender?.id === userId
                ? 'You'
                : formatCompactName(item.replyTo.sender?.name)}
            </Text>
            <Text
              numberOfLines={1}
              className="text-[12px]"
              style={{ color: isMe ? outgoing.tickMuted : palette.textMuted }}>
              {getQuotePreviewText(item.replyTo)}
            </Text>
          </View>
        </View>
      );

    const renderImageContent = () => {
      if (imageLoadFailed) {
        const mutedColor = isMe ? outgoing.tickMuted : palette.textMuted;
        return (
          <>
            <View
              style={{
                width: 220,
                paddingVertical: 22,
                paddingHorizontal: 16,
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <Ionicons name="image-outline" size={26} color={mutedColor} />
              <Text
                className="font-n-medium text-[12px]"
                style={{
                  marginTop: 6,
                  textAlign: 'center',
                  color: isMe ? outgoing.text : palette.text,
                }}>
                Photo failed to load
              </Text>
              {!isMe && (
                <Text
                  className="font-n-regular text-[11px]"
                  style={{ marginTop: 2, textAlign: 'center', color: mutedColor }}>
                  Ask {formatCompactName(item.sender?.name)} to send it again
                </Text>
              )}
            </View>
            {renderFooter(mutedColor)}
          </>
        );
      }

      return (
        <View>
          <Image
            source={{ uri: attachment!.fileUrl }}
            style={{ width: 220, height: 220, borderRadius: 16 }}
            resizeMode="cover"
            onError={() => setImageLoadFailed(true)}
          />
          {isPendingUpload ? (
            <View
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                borderRadius: 16,
                backgroundColor: 'rgba(0,0,0,0.35)',
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <ActivityIndicator size="small" color="#FFFFFF" />
            </View>
          ) : (
            <View
              style={{
                position: 'absolute',
                right: 6,
                bottom: 6,
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: 'rgba(0,0,0,0.45)',
                borderRadius: 10,
                paddingHorizontal: 6,
                paddingVertical: 2,
              }}>
              <Text style={{ color: '#FFFFFF', fontSize: 9, fontFamily: 'NunitoMedium' }}>
                {formatMessageTime(item.createdAt)}
              </Text>
              {isMe &&
                (isOptimistic ? (
                  <Ionicons
                    name="time-outline"
                    size={10}
                    color="#FFFFFF"
                    style={{ marginLeft: 3 }}
                  />
                ) : item.isRead ? (
                  <Ionicons
                    name="checkmark-done"
                    size={12}
                    color={outgoing.tickRead}
                    style={{ marginLeft: 3 }}
                  />
                ) : (
                  <Ionicons name="checkmark" size={12} color="#FFFFFF" style={{ marginLeft: 3 }} />
                ))}
            </View>
          )}
        </View>
      );
    };

    const renderFileContent = (textColor: string, mutedColor: string, iconBg: string) => (
      <>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View
            style={{
              width: 36,
              height: 36,
              borderRadius: 8,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: iconBg,
              marginRight: 8,
            }}>
            {isPendingUpload ? (
              <ActivityIndicator size="small" color={textColor} />
            ) : (
              <Ionicons name="document-text-outline" size={18} color={textColor} />
            )}
          </View>
          <View style={{ flexShrink: 1, maxWidth: 170 }}>
            <Text
              numberOfLines={1}
              className="font-n-semibold text-[13px]"
              style={{ color: textColor }}>
              {attachment?.fileName || 'Document'}
            </Text>
            <Text className="text-[11px]" style={{ color: mutedColor }}>
              {isPendingUpload ? 'Uploading…' : formatAttachmentSize(attachment?.fileSize)}
            </Text>
          </View>
        </View>
        {renderFooter(mutedColor)}
      </>
    );

    return (
      <View>
        {showDateSeparator && renderDateSeparator()}
        <GestureDetector gesture={panGesture}>
          <View style={{ position: 'relative' }}>
            <ReanimatedView.View
              pointerEvents="none"
              style={[
                { position: 'absolute', top: 0, bottom: 0, right: 16, justifyContent: 'center' },
                replyHintStyle,
              ]}>
              <View
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 14,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: palette.cardSoft,
                }}>
                <Ionicons name="arrow-undo" size={16} color={palette.primary} />
              </View>
            </ReanimatedView.View>

            <ReanimatedView.View style={rowAnimatedStyle}>
              <View
                className={`px-4 ${isMe ? 'items-end' : 'items-start'}`}
                style={{ marginBottom: isLastInGroup ? 10 : 2 }}>
                <View className={`${isMe ? 'items-end' : 'items-start'}`}>
                  {showGroupSenderMeta && !isMe ? (
                    <View className="max-w-[80%] flex-row items-end">
                      {showSenderIdentity ? (
                        <View
                          className="h-8 w-8 overflow-hidden rounded-full"
                          style={{ backgroundColor: isDark ? '#1F2937' : palette.border }}>
                          {item.sender?.avatar ? (
                            <Image
                              source={{ uri: item.sender.avatar }}
                              style={{ width: '100%', height: '100%' }}
                              resizeMode="cover"
                            />
                          ) : (
                            <View className="h-full w-full items-center justify-center">
                              <Ionicons name="person-outline" size={14} color={palette.textMuted} />
                            </View>
                          )}
                        </View>
                      ) : (
                        <View style={{ width: 32 }} />
                      )}
                      <View className="ml-2 shrink">
                        {showSenderIdentity && (
                          <Text
                            className="mb-1 ml-1 font-n-semibold text-[11px]"
                            style={{ color: palette.textMuted }}>
                            {formatCompactName(item.sender?.name)}
                          </Text>
                        )}
                        <Pressable
                          onPress={handleBubblePress}
                          onLongPress={canInteract ? handleLongPress : undefined}
                          delayLongPress={350}
                          style={{
                            alignSelf: 'flex-start',
                            borderRadius: 18,
                            borderBottomLeftRadius: isLastInGroup ? 4 : 18,
                            paddingHorizontal: isImage ? 0 : 14,
                            paddingVertical: isImage ? 0 : 8,
                            backgroundColor: palette.card,
                            shadowOpacity: 0.05,
                            shadowOffset: { height: 2, width: 0 },
                          }}>
                          {renderReplyQuote(isImage)}
                          {isImage ? (
                            renderImageContent()
                          ) : isFileAttachment ? (
                            renderFileContent(palette.text, palette.textMuted, palette.cardSoft)
                          ) : (
                            <>
                              <Text
                                className="py-0.5 font-n-medium text-[15px] leading-5"
                                style={{ color: palette.text, flexShrink: 1 }}>
                                {item.content}
                              </Text>
                              {renderFooter(palette.textMuted)}
                            </>
                          )}
                          {isLastInGroup && <BubbleTail side="left" color={palette.card} />}
                        </Pressable>
                      </View>
                    </View>
                  ) : (
                    <Pressable
                      onPress={handleBubblePress}
                      onLongPress={canInteract ? handleLongPress : undefined}
                      delayLongPress={350}
                      style={{
                        maxWidth: '75%',
                        borderRadius: 18,
                        paddingHorizontal: isImage ? 0 : 14,
                        paddingVertical: isImage ? 0 : 8,
                        backgroundColor: isMe ? outgoing.bg : palette.card,
                        shadowOpacity: isMe ? 0.08 : 0.05,
                        shadowOffset: { height: 1, width: 0 },
                        elevation: 1,
                        ...(isMe
                          ? { borderBottomRightRadius: isLastInGroup ? 4 : 18 }
                          : { borderBottomLeftRadius: isLastInGroup ? 4 : 18 }),
                      }}>
                      {renderReplyQuote(isImage)}
                      {isImage ? (
                        renderImageContent()
                      ) : isFileAttachment ? (
                        <View className="flex-col">
                          {renderFileContent(
                            isMe ? outgoing.text : palette.text,
                            isMe ? outgoing.tickMuted : palette.textMuted,
                            isMe ? 'rgba(255,255,255,0.12)' : palette.cardSoft
                          )}
                        </View>
                      ) : (
                        <View className="flex-col">
                          <Text
                            className="py-0.5 font-n-medium text-[15px] leading-5"
                            style={{ color: isMe ? outgoing.text : palette.text, flexShrink: 1 }}>
                            {item.content}
                          </Text>
                          {renderFooter(isMe ? outgoing.tickMuted : palette.textMuted)}
                        </View>
                      )}
                      {isLastInGroup && (
                        <BubbleTail
                          side={isMe ? 'right' : 'left'}
                          color={isMe ? outgoing.bg : palette.card}
                        />
                      )}
                    </Pressable>
                  )}
                </View>
              </View>
            </ReanimatedView.View>
          </View>
        </GestureDetector>
      </View>
    );
  },
  (prevProps, nextProps) => {
    return !(
      prevProps.item.createdAt !== nextProps.item.createdAt ||
      prevProps.item.isRead !== nextProps.item.isRead ||
      prevProps.item.content !== nextProps.item.content ||
      prevProps.item.id !== nextProps.item.id ||
      prevProps.showGroupSenderMeta !== nextProps.showGroupSenderMeta ||
      prevProps.isDark !== nextProps.isDark ||
      prevProps.palette !== nextProps.palette ||
      prevProps.previousMessage?.senderId !== nextProps.previousMessage?.senderId ||
      prevProps.nextMessage?.senderId !== nextProps.nextMessage?.senderId ||
      prevProps.nextMessage?.id !== nextProps.nextMessage?.id ||
      (prevProps.previousMessage
        ? new Date(prevProps.previousMessage.createdAt).toDateString()
        : null) !==
        (nextProps.previousMessage
          ? new Date(nextProps.previousMessage.createdAt).toDateString()
          : null) ||
      (prevProps.nextMessage ? new Date(prevProps.nextMessage.createdAt).toDateString() : null) !==
        (nextProps.nextMessage ? new Date(nextProps.nextMessage.createdAt).toDateString() : null)
    );
  }
);

// ---------------------------------------------------------------------------
// MessageInput — native keyboard-replacing attachment tray
// ---------------------------------------------------------------------------

const ATTACHMENT_ITEMS = [
  {
    key: 'photos',
    label: 'Photos',
    icon: 'images-outline',
    color: { light: '#2563EB', dark: '#60A5FA' },
  },
  {
    key: 'camera',
    label: 'Camera',
    icon: 'camera-outline',
    color: { light: '#334155', dark: '#E5E7EB' },
  },
  {
    key: 'document',
    label: 'Document',
    icon: 'document-text-outline',
    color: { light: '#0EA5E9', dark: '#38BDF8' },
  },
  {
    key: 'poll',
    label: 'Poll',
    icon: 'reorder-three-outline',
    color: { light: '#D97706', dark: '#FBBF24' },
  },
];

const DEFAULT_KEYBOARD_HEIGHT = 336;

interface MessageInputProps {
  palette: {
    border: string;
    card: string;
    text: string;
    textMuted: string;
    background: string;
    cardSoft: string;
    primary: string;
  };
  isDark: boolean;
  isReadOnlyChannel: boolean;
  onSend: (text: string) => void;
  onAttachment: (key: string) => void;
  onTyping: () => void;
}

const MessageInput = ({
  palette,
  isDark,
  isReadOnlyChannel,
  onSend,
  onAttachment,
  onTyping,
}: MessageInputProps) => {
  const insets = useSafeAreaInsets();
  const messageInputRef = useRef<TextInput>(null);
  const [messageText, setMessageText] = useState('');
  const [showAttachmentTray, setShowAttachmentTray] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(DEFAULT_KEYBOARD_HEIGHT);

  // Capture real keyboard height so tray matches exactly
  useEffect(() => {
    const onShow = (e: KeyboardEvent) => {
      setKeyboardHeight(e.endCoordinates.height);
    };
    const sub = Keyboard.addListener('keyboardDidShow', onShow);
    return () => sub.remove();
  }, []);

  const handleAttachmentPress = useCallback(() => {
    if (isReadOnlyChannel) return;
    if (showAttachmentTray) {
      setShowAttachmentTray(false);
      setTimeout(() => messageInputRef.current?.focus(), 50);
    } else {
      Keyboard.dismiss();
      setShowAttachmentTray(true);
    }
  }, [isReadOnlyChannel, showAttachmentTray]);

  const handleSend = useCallback(() => {
    const text = messageText.trim();
    if (!text) return;
    onSend(text);
    setMessageText('');
  }, [messageText, onSend]);

  const handleEmojiPress = useCallback(() => {
    setShowAttachmentTray(false);
    Keyboard.dismiss();
    setTimeout(() => {
      messageInputRef.current?.focus();
    }, 50);
  }, []);

  // Keep composer colors driven by the active app palette.
  const keyboardBg = palette.card;
  const inputPillBg = palette.cardSoft;

  return (
    <View style={{ backgroundColor: keyboardBg }}>
      {/* Input bar */}
      <View
        style={{
          borderTopWidth: 0.5,
          borderTopColor: isDark ? '#38383A' : palette.border,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: -1 },
          shadowOpacity: isDark ? 0.3 : 0.06,
          shadowRadius: 2,
          elevation: 4,
          backgroundColor: keyboardBg,
        }}>
        {isReadOnlyChannel && (
          <Text
            style={{
              textAlign: 'center',
              fontSize: 12,
              color: '#D97706',
              fontWeight: '500',
              marginTop: 6,
              marginBottom: 2,
            }}>
            This channel is read-only for members.
          </Text>
        )}

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'flex-end',
            paddingHorizontal: 8,
            paddingVertical: 6,
            gap: 6,
            backgroundColor: keyboardBg,
          }}>
          {/* Input pill: emoji · text · paperclip · camera (WhatsApp order) */}
          <View
            style={{
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              minHeight: 42,
              borderRadius: 21,
              paddingLeft: 10,
              paddingRight: 6,
              backgroundColor: inputPillBg,
              borderWidth: 0.5,
              borderColor: palette.border,
            }}>
            <TouchableOpacity onPress={handleEmojiPress} activeOpacity={0.7} style={{ padding: 4 }}>
              <Ionicons name="happy-outline" size={22} color={palette.textMuted} />
            </TouchableOpacity>
            <TextInput
              ref={messageInputRef}
              style={{
                flex: 1,
                fontSize: 16,
                lineHeight: 20,
                marginHorizontal: 6,
                paddingTop: Platform.OS === 'ios' ? 4 : 0,
                paddingBottom: Platform.OS === 'ios' ? 4 : 0,
                // Cap growth at ~5 lines, then the field scrolls internally
                maxHeight: 120,
                color: palette.text,
                backgroundColor: 'transparent',
              }}
              placeholder={isReadOnlyChannel ? 'Read-only channel' : 'Message'}
              placeholderTextColor={palette.textMuted}
              keyboardAppearance={isDark ? 'dark' : 'light'}
              multiline
              textAlignVertical="center"
              value={messageText}
              onChangeText={(text) => {
                setMessageText(text);
                if (text.trim()) onTyping();
              }}
              onFocus={() => setShowAttachmentTray(false)}
              editable={!isReadOnlyChannel}
            />
            <TouchableOpacity
              onPress={handleAttachmentPress}
              disabled={isReadOnlyChannel}
              activeOpacity={0.7}
              style={{ padding: 4 }}>
              <Ionicons
                name={showAttachmentTray ? 'keypad-outline' : 'attach-outline'}
                size={22}
                color={palette.textMuted}
              />
            </TouchableOpacity>
            {!isReadOnlyChannel && (
              <TouchableOpacity
                onPress={() => onAttachment('camera')}
                activeOpacity={0.7}
                style={{ padding: 4 }}>
                <Ionicons name="camera-outline" size={22} color={palette.textMuted} />
              </TouchableOpacity>
            )}
          </View>

          {/* Send button — only appears once there's text to send */}
          {!!messageText.trim() && (
            <TouchableOpacity
              onPress={handleSend}
              disabled={isReadOnlyChannel}
              activeOpacity={0.8}
              style={{
                width: 42,
                height: 42,
                borderRadius: 21,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: palette.primary,
              }}>
              <Ionicons name="send" size={18} color="#FFFFFF" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Attachment tray — same bg + same height as keyboard = native feel */}
      {showAttachmentTray && !isReadOnlyChannel && (
        <View
          style={{
            height: insets.bottom + 150,
            backgroundColor: keyboardBg,
            paddingTop: 16,
            paddingHorizontal: 8,
            paddingBottom: insets.bottom > 0 ? insets.bottom : 16,
          }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-around' }}>
            {ATTACHMENT_ITEMS.map((item) => (
              <TouchableOpacity
                key={item.key}
                style={{ width: '25%', alignItems: 'center', marginBottom: 20 }}
                onPress={() => {
                  setShowAttachmentTray(false);
                  onAttachment(item.key);
                }}
                activeOpacity={0.7}>
                <View
                  style={{
                    width: 72,
                    height: 72,
                    borderRadius: 36,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: isDark ? '#2C2C2E' : '#F2F2F7',
                    marginBottom: 8,
                  }}>
                  <Ionicons
                    name={item.icon as any}
                    size={32}
                    color={isDark ? item.color.dark : item.color.light}
                  />
                </View>
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '500',
                    color: isDark ? '#EBEBF5' : palette.text,
                    textAlign: 'center',
                  }}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}

      {/* Safe area fill — same bg extends to screen edge below keyboard bar */}
      {!showAttachmentTray && (
        <View
          style={{
            height: Math.max(insets.bottom - 10, 0),
            backgroundColor: keyboardBg,
          }}
        />
      )}
    </View>
  );
};

// ---------------------------------------------------------------------------
// MessageActionSheet — long-press menu (Reply / Delete)
// ---------------------------------------------------------------------------

interface MessageActionSheetProps {
  message: ChatMessage | null;
  canReply: boolean;
  canDelete: boolean;
  palette: { card: string; text: string; textMuted: string; border: string };
  insetsBottom: number;
  onClose: () => void;
  onReply: (item: ChatMessage) => void;
  onDelete: (item: ChatMessage) => void;
}

const MessageActionSheet = ({
  message,
  canReply,
  canDelete,
  palette,
  insetsBottom,
  onClose,
  onReply,
  onDelete,
}: MessageActionSheetProps) => (
  <Modal visible={!!message} transparent animationType="fade" onRequestClose={onClose}>
    <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' }} onPress={onClose}>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable
          style={{
            backgroundColor: palette.card,
            borderTopLeftRadius: 20,
            borderTopRightRadius: 20,
            paddingTop: 8,
            paddingBottom: insetsBottom + 8,
          }}>
          <View
            style={{
              width: 36,
              height: 4,
              borderRadius: 2,
              backgroundColor: palette.border,
              alignSelf: 'center',
              marginBottom: 8,
            }}
          />
          {canReply && (
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => message && onReply(message)}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                paddingVertical: 14,
                paddingHorizontal: 20,
              }}>
              <Ionicons
                name="arrow-undo-outline"
                size={20}
                color={palette.text}
                style={{ marginRight: 14 }}
              />
              <Text className="font-n-semibold text-[15px]" style={{ color: palette.text }}>
                Reply
              </Text>
            </TouchableOpacity>
          )}
          {canDelete && (
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => message && onDelete(message)}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                paddingVertical: 14,
                paddingHorizontal: 20,
              }}>
              <Ionicons
                name="trash-outline"
                size={20}
                color="#EF4444"
                style={{ marginRight: 14 }}
              />
              <Text className="font-n-semibold text-[15px]" style={{ color: '#EF4444' }}>
                Delete
              </Text>
            </TouchableOpacity>
          )}
          {!canReply && !canDelete && (
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={onClose}
              style={{ paddingVertical: 14, paddingHorizontal: 20 }}>
              <Text className="font-n-medium text-[14px]" style={{ color: palette.textMuted }}>
                No actions available
              </Text>
            </TouchableOpacity>
          )}
        </Pressable>
      </View>
    </Pressable>
  </Modal>
);

// ---------------------------------------------------------------------------
// ChatScreen
// ---------------------------------------------------------------------------

export default function ChatScreen() {
  const { palette, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { session } = useAuth();
  const params = useLocalSearchParams<{
    conversationId: string;
    participantName: string;
    participantAvatar: string;
    displayRole: string;
    conversationType?: 'DIRECT' | 'GROUP' | 'CHANNEL';
    isReadOnly?: '0' | '1';
    myRole?: string;
  }>();

  const conversationId = String(params.conversationId || '');
  const userId = session?.user?.id;
  const conversationKey = useMemo(
    () => chatQueryKeys.conversation(userId, conversationId),
    [conversationId, userId]
  );
  const messagesKey = useMemo(
    () => chatQueryKeys.messages(userId, conversationId),
    [conversationId, userId]
  );
  const conversationsKey = useMemo(() => chatQueryKeys.conversations(userId), [userId]);
  const unreadCountKey = useMemo(() => chatQueryKeys.unreadCount(userId), [userId]);

  const { data: conversationRes } = useQuery({
    queryKey: conversationKey,
    queryFn: async () => await chatService.getConversationById(conversationId),
    enabled: !!conversationId && !!userId,
  });

  const resolvedConversation = conversationRes?.data || null;

  const effectiveConversationType =
    resolvedConversation?.type || params.conversationType || 'DIRECT';
  const effectiveMyRole =
    resolvedConversation?.members?.find((m: any) => m.id === userId)?.role || params.myRole || '';
  const isReadOnlyChannel =
    effectiveConversationType === 'CHANNEL' &&
    (resolvedConversation?.isReadOnly ?? params.isReadOnly === '1') &&
    effectiveMyRole !== 'ADMIN';
  const isGroupConversation = effectiveConversationType === 'GROUP';

  const headerName = useMemo(() => {
    if (resolvedConversation) {
      if (resolvedConversation.type === 'DIRECT') {
        return resolvedConversation.participant?.name || 'Chat';
      }
      return resolvedConversation.name || 'Chat';
    }
    return params.participantName || 'Chat';
  }, [resolvedConversation, params.participantName]);

  const headerRole = useMemo(() => {
    if (resolvedConversation) {
      if (resolvedConversation.type === 'DIRECT') {
        return getDisplayRole(resolvedConversation.participant);
      }
      if (resolvedConversation.type === 'CHANNEL') return 'Announcement Channel';
      return 'Group';
    }
    return params.displayRole || '';
  }, [resolvedConversation, params.displayRole]);

  const headerAvatar = useMemo(() => {
    if (resolvedConversation) {
      if (resolvedConversation.type === 'DIRECT') {
        return resolvedConversation.participant?.avatar || '';
      }
      if (resolvedConversation.type === 'GROUP') {
        return resolvedConversation.avatar || session?.user?.schoolLogo || '';
      }
      return resolvedConversation.avatar || '';
    }
    return String(params.participantAvatar || '');
  }, [resolvedConversation, params.participantAvatar, session?.user?.schoolLogo]);

  const handleBackToAtlasConnect = useCallback(() => {
    const role = String(session?.user?.role || '').toUpperCase();
    const userType = String(session?.user?.userType || '').toUpperCase();
    const isParent = role === 'PARENT' || userType === 'PARENT';
    const isAdmin = role === 'ADMIN';
    const target = (
      isParent
        ? '/(app)/parent/communication'
        : isAdmin
          ? '/(app)/(admin)/communication'
          : '/(app)/(staff-academics)/communication'
    ) as any;
    const nav = router as any;

    // Prefer dismissing back to an existing Atlas Connect screen to avoid duplicates.
    if (typeof nav.dismissTo === 'function') {
      nav.dismissTo(target);
      return;
    }

    router.replace(target);
  }, [router, session?.user?.role, session?.user?.userType]);

  const { socket, joinConversation, leaveConversation, markRead, isUserOnline } = useSocket();
  const queryClient = useQueryClient();
  const flatListRef = useRef<FlatList>(null);

  const isOnline = useMemo(() => {
    if (resolvedConversation?.type === 'DIRECT' && resolvedConversation.participant) {
      return isUserOnline(resolvedConversation.participant.id);
    }
    return false;
  }, [resolvedConversation, isUserOnline]);

  const [isTyping, setIsTyping] = useState(false);
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const [showScrollToBottom, setShowScrollToBottom] = useState(false);
  const [localMessages, setLocalMessages] = useState<ChatMessage[]>([]);
  const [viewerImageUrl, setViewerImageUrl] = useState<string | null>(null);
  const [replyingTo, setReplyingTo] = useState<ChatMessage | null>(null);
  const [actionSheetMessage, setActionSheetMessage] = useState<ChatMessage | null>(null);
  const lastReadAtRef = useRef<Date | null>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingEmitAtRef = useRef(0);

  const syncConversationRead = useCallback(async () => {
    if (!conversationId) return;

    // Keep socket signal for real-time read receipts.
    markRead(conversationId);

    // Also persist via REST so unread badge clears even if socket timing is missed.
    try {
      await chatService.markAsRead(conversationId);
    } catch {
      // Silent fallback: socket may still sync read state.
    } finally {
      queryClient.invalidateQueries({ queryKey: unreadCountKey });
      queryClient.invalidateQueries({ queryKey: conversationsKey });
    }
  }, [conversationId, markRead, queryClient, conversationsKey, unreadCountKey]);

  // ---------------------------------------------------------------------------
  // Fetch messages
  // ---------------------------------------------------------------------------

  const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } = useInfiniteQuery({
    queryKey: messagesKey,
    queryFn: async ({ pageParam }) => {
      const res = await chatService.getMessages(conversationId, pageParam);
      return res.data;
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage: any) =>
      lastPage?.meta?.hasMore ? lastPage.meta.nextCursor : undefined,
    enabled: !!conversationId && !!userId,
  });

  const serverMessages: ChatMessage[] =
    data?.pages.flatMap((page: any) => page?.data || page || []) || [];

  const allMessages = useMemo(
    () => [...serverMessages, ...localMessages],
    [serverMessages, localMessages]
  );

  const reversedMessages = useMemo(() => [...allMessages].reverse(), [allMessages]);

  // ---------------------------------------------------------------------------
  // Socket effects
  // ---------------------------------------------------------------------------

  useEffect(() => {
    if (conversationId) {
      joinConversation(conversationId);
      void syncConversationRead();
    }
    return () => {
      if (conversationId) leaveConversation(conversationId);
    };
  }, [conversationId, joinConversation, leaveConversation, syncConversationRead]);

  useEffect(() => {
    if (!socket) return;

    const handleNewMessage = (message: ChatMessage) => {
      if (message.conversationId !== conversationId) return;

      if (message.senderId === userId) {
        setLocalMessages((prev) => {
          const idx = prev.findIndex((m) => {
            if (!m.id.startsWith('temp-')) return false;
            if (message.type !== 'TEXT') {
              return m.metadata?.fileUrl && m.metadata.fileUrl === message.metadata?.fileUrl;
            }
            return m.content === message.content;
          });
          if (idx === -1) return prev;
          const next = [...prev];
          next.splice(idx, 1);
          return next;
        });
      } else {
        // Stop typing indicator as soon as the sender actually sends the message.
        setIsTyping(false);
        if (typingTimeoutRef.current) {
          clearTimeout(typingTimeoutRef.current);
          typingTimeoutRef.current = null;
        }
      }

      const messageToAdd =
        lastReadAtRef.current && new Date(message.createdAt) <= lastReadAtRef.current
          ? { ...message, isRead: true }
          : message;

      queryClient.setQueryData(messagesKey, (old: any) => {
        if (!old) return old;
        const pages = old.pages || [];
        if (!pages.length) return old;
        const lastIdx = pages.length - 1;
        const lastPage = pages[lastIdx];
        let newLastPage;
        if (Array.isArray(lastPage)) {
          if (lastPage.some((m: ChatMessage) => m.id === messageToAdd.id)) return old;
          newLastPage = [...lastPage, messageToAdd];
        } else {
          const pageData = lastPage.data || [];
          if (pageData.some((m: ChatMessage) => m.id === messageToAdd.id)) return old;
          newLastPage = { ...lastPage, data: [...pageData, messageToAdd] };
        }
        const newPages = [...pages];
        newPages[lastIdx] = newLastPage;
        return { ...old, pages: newPages };
      });

      queryClient.invalidateQueries({ queryKey: messagesKey });
      void syncConversationRead();
    };

    const handleTyping = (data: { conversationId: string; userId: string }) => {
      if (data.conversationId === conversationId && data.userId !== userId) {
        setIsTyping(true);
        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = setTimeout(() => setIsTyping(false), 3000);
      }
    };

    const handleMessagesRead = (data: {
      conversationId: string;
      userId: string;
      readAt: string;
    }) => {
      if (data.conversationId !== conversationId || data.userId === userId) return;
      lastReadAtRef.current = new Date(data.readAt);
      queryClient.setQueryData(messagesKey, (old: any) => {
        if (!old) return old;
        const newPages = (old.pages || []).map((page: any) => {
          const mapper = (msg: ChatMessage) =>
            msg.senderId === userId && new Date(msg.createdAt) <= new Date(data.readAt)
              ? { ...msg, isRead: true }
              : msg;
          return Array.isArray(page)
            ? page.map(mapper)
            : { ...page, data: (page.data || []).map(mapper) };
        });
        return { ...old, pages: newPages };
      });
      queryClient.invalidateQueries({ queryKey: messagesKey });
    };

    const handleMessageDeleted = (data: { conversationId: string; messageId: string }) => {
      if (data.conversationId !== conversationId) return;
      queryClient.setQueryData(messagesKey, (old: any) => {
        if (!old) return old;
        const newPages = (old.pages || []).map((page: any) => {
          const filterFn = (msg: ChatMessage) => msg.id !== data.messageId;
          return Array.isArray(page)
            ? page.filter(filterFn)
            : { ...page, data: (page.data || []).filter(filterFn) };
        });
        return { ...old, pages: newPages };
      });
      setLocalMessages((prev) => prev.filter((m) => m.id !== data.messageId));
      queryClient.invalidateQueries({ queryKey: conversationsKey });
    };

    const handleConversationDeleted = (data: { conversationId: string }) => {
      if (data.conversationId !== conversationId) return;
      queryClient.removeQueries({ queryKey: messagesKey });
      queryClient.removeQueries({ queryKey: conversationKey });
      queryClient.invalidateQueries({ queryKey: conversationsKey });
      queryClient.invalidateQueries({ queryKey: unreadCountKey });
      Alert.alert(
        'Chat cleared',
        'This conversation history was deleted from your account only.',
        [{ text: 'OK', onPress: () => router.back() }],
        { cancelable: false }
      );
    };

    socket.on('new_message', handleNewMessage);
    socket.on('user_typing', handleTyping);
    socket.on('messages_read', handleMessagesRead);
    socket.on('message_deleted', handleMessageDeleted);
    socket.on('conversation_deleted', handleConversationDeleted);

    return () => {
      socket.off('new_message', handleNewMessage);
      socket.off('user_typing', handleTyping);
      socket.off('messages_read', handleMessagesRead);
      socket.off('message_deleted', handleMessageDeleted);
      socket.off('conversation_deleted', handleConversationDeleted);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    };
  }, [
    socket,
    conversationId,
    userId,
    queryClient,
    router,
    syncConversationRead,
    conversationKey,
    conversationsKey,
    messagesKey,
    unreadCountKey,
  ]);

  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardDidShow', () => setIsKeyboardVisible(true));
    const hideSub = Keyboard.addListener('keyboardDidHide', () => setIsKeyboardVisible(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  // ---------------------------------------------------------------------------
  // Handlers passed down to MessageInput
  // ---------------------------------------------------------------------------

  const handleSend = useCallback(
    async (text: string) => {
      if (!conversationId || isReadOnlyChannel) return;

      const replyToId = replyingTo?.id;
      const replyToSnippet = replyingTo
        ? {
            id: replyingTo.id,
            content: replyingTo.content,
            type: replyingTo.type,
            sender: { id: replyingTo.senderId, name: replyingTo.sender?.name || '' },
          }
        : null;

      const tempId = `temp-${Date.now()}`;
      const optimisticMsg: ChatMessage = {
        _id: tempId,
        id: tempId,
        conversationId,
        senderId: userId || '',
        content: text,
        type: 'TEXT',
        metadata: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        sender: { id: userId || '', name: 'You', avatar: null },
        replyToId,
        replyTo: replyToSnippet,
      };

      setLocalMessages((prev) => [...prev, optimisticMsg]);
      setReplyingTo(null);

      if (socket?.connected) {
        socket.emit('send_message', { conversationId, content: text, type: 'TEXT', replyToId });
      } else {
        try {
          await chatService.sendMessage(conversationId, text, 'TEXT', undefined, replyToId);
          setLocalMessages((prev) => prev.filter((m) => m.id !== tempId));
          queryClient.invalidateQueries({ queryKey: messagesKey });
        } catch (error) {
          console.error('Failed to send message:', error);
        }
      }

      queryClient.invalidateQueries({ queryKey: conversationsKey });
    },
    [
      conversationId,
      socket,
      userId,
      isReadOnlyChannel,
      replyingTo,
      queryClient,
      conversationsKey,
      messagesKey,
    ]
  );

  const handleReplyToMessage = useCallback(
    (item: ChatMessage) => {
      if (isReadOnlyChannel) return;
      setActionSheetMessage(null);
      setReplyingTo(item);
    },
    [isReadOnlyChannel]
  );

  const handleDeleteMessage = useCallback(
    (item: ChatMessage) => {
      setActionSheetMessage(null);
      Alert.alert('Delete message?', 'This message will be deleted for everyone.', [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            if (socket?.connected) {
              socket.emit('delete_message', { conversationId, messageId: item.id });
            } else {
              try {
                await chatService.deleteMessage(conversationId, item.id);
                queryClient.setQueryData(messagesKey, (old: any) => {
                  if (!old) return old;
                  const newPages = (old.pages || []).map((page: any) => {
                    const filterFn = (m: ChatMessage) => m.id !== item.id;
                    return Array.isArray(page)
                      ? page.filter(filterFn)
                      : { ...page, data: (page.data || []).filter(filterFn) };
                  });
                  return { ...old, pages: newPages };
                });
                queryClient.invalidateQueries({ queryKey: conversationsKey });
              } catch (error: any) {
                Alert.alert('Delete failed', error?.message || 'Please try again.');
              }
            }
          },
        },
      ]);
    },
    [socket, conversationId, queryClient, conversationsKey, messagesKey]
  );

  const handleLongPressMessage = useCallback((item: ChatMessage) => {
    setActionSheetMessage(item);
  }, []);

  const handleTypingIndicator = useCallback(() => {
    if (!socket?.connected) return;
    const now = Date.now();
    if (now - lastTypingEmitAtRef.current < 1200) return;
    lastTypingEmitAtRef.current = now;
    socket.emit('typing', { conversationId });
  }, [socket, conversationId]);

  const uploadAndSendAttachment = useCallback(
    async (
      uri: string,
      fileName: string,
      mimeType: string,
      guessedType: 'IMAGE' | 'FILE',
      fileSize?: number
    ) => {
      if (!conversationId || isReadOnlyChannel) return;

      const replyToId = replyingTo?.id;
      const replyToSnippet = replyingTo
        ? {
            id: replyingTo.id,
            content: replyingTo.content,
            type: replyingTo.type,
            sender: { id: replyingTo.senderId, name: replyingTo.sender?.name || '' },
          }
        : null;
      setReplyingTo(null);

      // Show the picked file immediately (local URI) so the bubble reads as
      // "sending" like WhatsApp, instead of a blank spinner row.
      const tempId = `temp-${Date.now()}`;
      const optimisticMsg: ChatMessage = {
        _id: tempId,
        id: tempId,
        conversationId,
        senderId: userId || '',
        content: '',
        type: guessedType,
        metadata: { fileUrl: uri, fileName, fileSize: fileSize || 0, mimeType, type: guessedType },
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        sender: { id: userId || '', name: 'You', avatar: null },
        replyToId,
        replyTo: replyToSnippet,
      };
      setLocalMessages((prev) => [...prev, optimisticMsg]);

      try {
        const res = await chatService.uploadAttachment(conversationId, uri, fileName, mimeType);
        const attachment = res.data;
        if (!attachment) throw new Error('Upload failed');

        // Swap the local preview for the uploaded (https://) attachment so
        // handleNewMessage's fileUrl-based dedup lines up with the server echo.
        setLocalMessages((prev) =>
          prev.map((m) =>
            m.id === tempId ? { ...m, type: attachment.type, metadata: attachment } : m
          )
        );

        if (socket?.connected) {
          socket.emit('send_message', {
            conversationId,
            content: '',
            type: attachment.type,
            attachment,
            replyToId,
          });
        } else {
          await chatService.sendMessage(conversationId, '', attachment.type, attachment, replyToId);
          setLocalMessages((prev) => prev.filter((m) => m.id !== tempId));
          queryClient.invalidateQueries({ queryKey: messagesKey });
        }
        queryClient.invalidateQueries({ queryKey: conversationsKey });
      } catch (error: any) {
        setLocalMessages((prev) => prev.filter((m) => m.id !== tempId));
        Alert.alert(
          'Upload failed',
          error?.message || 'Could not send the attachment. Please try again.'
        );
      }
    },
    [
      conversationId,
      socket,
      userId,
      isReadOnlyChannel,
      queryClient,
      replyingTo,
      conversationsKey,
      messagesKey,
    ]
  );

  const handleAttachment = useCallback(
    async (key: string) => {
      if (isReadOnlyChannel) return;
      try {
        if (key === 'photos' || key === 'camera') {
          const permission =
            key === 'camera'
              ? await ImagePicker.requestCameraPermissionsAsync()
              : await ImagePicker.requestMediaLibraryPermissionsAsync();
          if (!permission.granted) {
            Alert.alert(
              'Permission needed',
              `Allow access to your ${key === 'camera' ? 'camera' : 'photos'} to attach an image.`
            );
            return;
          }
          const result =
            key === 'camera'
              ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 })
              : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
          if (result.canceled || !result.assets?.[0]?.uri) return;
          const asset = result.assets[0];
          const fileName = asset.fileName || asset.uri.split('/').pop() || 'photo.jpg';
          await uploadAndSendAttachment(
            asset.uri,
            fileName,
            asset.mimeType || 'image/jpeg',
            'IMAGE',
            asset.fileSize
          );
        } else if (key === 'document') {
          const result = await DocumentPicker.getDocumentAsync({
            type: '*/*',
            copyToCacheDirectory: true,
          });
          if (result.canceled || !result.assets?.[0]?.uri) return;
          const asset = result.assets[0];
          await uploadAndSendAttachment(
            asset.uri,
            asset.name,
            asset.mimeType || 'application/octet-stream',
            'FILE',
            asset.size
          );
        } else if (key === 'poll') {
          Alert.alert('Coming soon', 'Polls are not available yet.');
        }
      } catch (error: any) {
        Alert.alert('Attachment failed', error?.message || 'Something went wrong.');
      }
    },
    [isReadOnlyChannel, uploadAndSendAttachment]
  );

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  const renderMessage = useCallback(
    ({ item, index }: { item: ChatMessage; index: number }) => {
      const previousMessage =
        index < reversedMessages.length - 1 ? reversedMessages[index + 1] : null;
      // reversedMessages is newest-first and the list is `inverted`, so the
      // chronologically-next message is at index - 1.
      const nextMessage = index > 0 ? reversedMessages[index - 1] : null;
      return (
        <MemoizedMessageItem
          item={item}
          userId={userId}
          previousMessage={previousMessage}
          nextMessage={nextMessage}
          showGroupSenderMeta={isGroupConversation}
          isDark={isDark}
          palette={palette}
          canInteract={!isReadOnlyChannel}
          onImagePress={setViewerImageUrl}
          onSwipeReply={handleReplyToMessage}
          onLongPressMessage={handleLongPressMessage}
        />
      );
    },
    [
      reversedMessages,
      userId,
      isGroupConversation,
      isDark,
      palette,
      isReadOnlyChannel,
      handleReplyToMessage,
      handleLongPressMessage,
    ]
  );

  return (
    <>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <SafeAreaView className="flex-1" style={{ backgroundColor: palette.background }} edges={[]}>
        {/* Status bar fill */}
        <View
          style={{
            height: insets.top,
            backgroundColor: isDark ? 'rgba(15,23,42,0.96)' : 'rgba(255,255,255,0.96)',
            zIndex: 20,
          }}
        />

        {/* Background pattern */}
        <View
          className="absolute h-full w-full overflow-hidden opacity-[0.06]"
          style={{ backgroundColor: palette.background }}
          pointerEvents="none">
          {Array.from({ length: 120 }).map((_, i) => {
            const icons = [
              'book-outline',
              'school-outline',
              'pencil-outline',
              'calculator-outline',
              'flask-outline',
              'library-outline',
              'trophy-outline',
              'globe-outline',
              'desktop-outline',
              'briefcase-outline',
              'easel-outline',
            ];
            return (
              <Ionicons
                key={i}
                name={icons[i % icons.length] as any}
                size={20 + (i % 3) * 6}
                color={palette.primary}
                style={{
                  position: 'absolute',
                  top: `${(i * 17) % 100}%` as any,
                  left: `${(i * 23) % 100}%` as any,
                  transform: [{ rotate: i % 3 === 0 ? '0deg' : `${(i * 45) % 360}deg` }],
                  opacity: 0.9,
                }}
              />
            );
          })}
        </View>

        {/* Header */}
        <View
          className="z-10 flex-row items-center justify-between px-5"
          style={{
            borderBottomWidth: 1,
            borderBottomColor: palette.border,
            backgroundColor: isDark ? 'rgba(15,23,42,0.9)' : 'rgba(255,255,255,0.9)',
            paddingVertical: isKeyboardVisible ? 8 : 12,
          }}>
          <View className="flex-1 flex-row items-center">
            <TouchableOpacity
              onPress={handleBackToAtlasConnect}
              className="-ml-2 mr-3 rounded-full"
              style={{ padding: isKeyboardVisible ? 6 : 8 }}>
              <Ionicons name="arrow-back" size={24} color={palette.text} />
            </TouchableOpacity>

            <View
              className="mr-3 items-center justify-center rounded-full border"
              style={{
                width: isKeyboardVisible ? 36 : 40,
                height: isKeyboardVisible ? 36 : 40,
                borderColor: palette.border,
                backgroundColor: palette.cardSoft,
                overflow: 'hidden',
              }}>
              {headerAvatar ? (
                <Image
                  source={{ uri: headerAvatar }}
                  style={{ width: '100%', height: '100%', borderRadius: 20 }}
                  resizeMode="cover"
                />
              ) : (
                <Ionicons name="person" size={20} color={palette.textMuted} />
              )}
              {isOnline && (
                <View
                  style={{
                    position: 'absolute',
                    bottom: 0,
                    right: 0,
                    width: 12,
                    height: 12,
                    borderRadius: 6,
                    backgroundColor: '#10B981',
                    borderWidth: 2,
                    borderColor: palette.cardSoft,
                  }}
                />
              )}
            </View>

            <View className="flex-1 justify-center">
              <Text
                className="font-n-bold text-base"
                style={{ color: palette.text }}
                numberOfLines={1}>
                {headerName}
              </Text>
              <Text
                className="font-n-medium text-xs capitalize"
                style={{
                  color: isTyping ? palette.primary : isOnline ? '#10B981' : palette.textMuted,
                }}>
                {isTyping ? 'typing…' : isOnline ? 'Online' : headerRole}
              </Text>
            </View>
          </View>

          <TouchableOpacity>
            <Feather name="more-vertical" size={20} color={palette.textMuted} />
          </TouchableOpacity>
        </View>

        {/* Messages + Input */}
        <KeyboardAvoidingView
          className="flex-1"
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={0}>
          {isLoading ? (
            <View className="flex-1 items-center justify-center">
              <ActivityIndicator size="large" />
            </View>
          ) : (
            <View className="flex-1">
              <FlatList
                ref={flatListRef}
                data={reversedMessages}
                keyExtractor={(item) => item._id || item.id}
                renderItem={renderMessage}
                contentContainerStyle={{
                  flexGrow: 1,
                  justifyContent: 'flex-end',
                  paddingVertical: 16,
                }}
                onEndReached={() => {
                  if (hasNextPage && !isFetchingNextPage) fetchNextPage();
                }}
                onEndReachedThreshold={0.5}
                onScroll={(e) => {
                  // Inverted list: offset 0 is the newest message (bottom).
                  setShowScrollToBottom(e.nativeEvent.contentOffset.y > 400);
                }}
                scrollEventThrottle={100}
                inverted
                removeClippedSubviews
                windowSize={5}
                maxToRenderPerBatch={5}
                initialNumToRender={15}
                updateCellsBatchingPeriod={50}
                ListFooterComponent={
                  isFetchingNextPage ? (
                    <ActivityIndicator size="small" style={{ marginVertical: 8 }} />
                  ) : null
                }
              />

              {showScrollToBottom && (
                <TouchableOpacity
                  onPress={() => flatListRef.current?.scrollToOffset({ offset: 0, animated: true })}
                  activeOpacity={0.8}
                  style={{
                    position: 'absolute',
                    right: 16,
                    bottom: 16,
                    width: 36,
                    height: 36,
                    borderRadius: 18,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: palette.card,
                    shadowColor: '#000',
                    shadowOpacity: isDark ? 0.4 : 0.15,
                    shadowOffset: { width: 0, height: 2 },
                    shadowRadius: 4,
                    elevation: 3,
                  }}>
                  <Ionicons name="chevron-down" size={20} color={palette.primary} />
                </TouchableOpacity>
              )}
            </View>
          )}

          {isTyping && <TypingIndicator palette={palette} isDark={isDark} />}

          {replyingTo && !isReadOnlyChannel && (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                paddingHorizontal: 12,
                paddingVertical: 8,
                backgroundColor: palette.card,
                borderTopWidth: 0.5,
                borderTopColor: palette.border,
              }}>
              <View
                style={{
                  width: 3,
                  height: 34,
                  borderRadius: 2,
                  backgroundColor: palette.primary,
                  marginRight: 10,
                }}
              />
              <View style={{ flex: 1 }}>
                <Text
                  numberOfLines={1}
                  className="font-n-bold text-[12px]"
                  style={{ color: palette.primary }}>
                  {replyingTo.senderId === userId
                    ? 'You'
                    : formatCompactName(replyingTo.sender?.name)}
                </Text>
                <Text
                  numberOfLines={1}
                  className="font-n-medium text-[12px]"
                  style={{ color: palette.textMuted }}>
                  {getQuotePreviewText(replyingTo)}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setReplyingTo(null)}
                hitSlop={8}
                style={{ padding: 4 }}>
                <Ionicons name="close" size={18} color={palette.textMuted} />
              </TouchableOpacity>
            </View>
          )}

          <MessageInput
            palette={palette}
            isDark={isDark}
            isReadOnlyChannel={isReadOnlyChannel}
            onSend={handleSend}
            onAttachment={handleAttachment}
            onTyping={handleTypingIndicator}
          />
        </KeyboardAvoidingView>
      </SafeAreaView>

      <MessageActionSheet
        message={actionSheetMessage}
        canReply={!isReadOnlyChannel}
        canDelete={
          !!actionSheetMessage &&
          (actionSheetMessage.senderId === userId ||
            (isGroupConversation && effectiveMyRole === 'ADMIN'))
        }
        palette={palette}
        insetsBottom={insets.bottom}
        onClose={() => setActionSheetMessage(null)}
        onReply={handleReplyToMessage}
        onDelete={handleDeleteMessage}
      />

      <Modal
        visible={!!viewerImageUrl}
        transparent
        animationType="fade"
        onRequestClose={() => setViewerImageUrl(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.92)' }}>
          <TouchableOpacity
            onPress={() => setViewerImageUrl(null)}
            style={{
              position: 'absolute',
              top: insets.top + 12,
              right: 20,
              zIndex: 10,
              width: 36,
              height: 36,
              borderRadius: 18,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: 'rgba(255,255,255,0.15)',
            }}>
            <Ionicons name="close" size={22} color="#FFFFFF" />
          </TouchableOpacity>
          <TouchableOpacity
            activeOpacity={1}
            onPress={() => setViewerImageUrl(null)}
            style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            {viewerImageUrl && (
              <Image
                source={{ uri: viewerImageUrl }}
                style={{ width: '100%', height: '80%' }}
                resizeMode="contain"
              />
            )}
          </TouchableOpacity>
        </View>
      </Modal>
    </>
  );
}
