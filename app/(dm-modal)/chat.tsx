import React, { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StatusBar,
  ActivityIndicator,
  KeyboardAvoidingView,
  Keyboard,
  KeyboardEvent,
  Platform,
  TextInput,
  FlatList,
  Animated,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons, Feather } from '@expo/vector-icons';
import { format, isSameDay, isToday, isYesterday } from 'date-fns';
import { chatService, ChatMessage } from '@/api/services/chat.service';
import { useSocket } from '@/context/SocketContext';
import { useAuth } from '@/context/AuthContext';
import { CachedImage as Image } from '@/components/ui/CachedImage';
import { useTheme } from '@/context/ThemeContext';
import { getDisplayRole } from '@/lib/formatRole';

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

// ---------------------------------------------------------------------------
// TypingIndicator
// ---------------------------------------------------------------------------

const TypingIndicator = ({
  palette,
}: {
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
      className="mb-4 ml-4 mt-2 w-16 rounded-2xl rounded-bl-sm px-4 py-3 shadow-sm"
      style={{ backgroundColor: palette.card }}>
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

const MemoizedMessageItem = React.memo(
  ({
    item,
    userId,
    previousMessage,
    showGroupSenderMeta,
    isDark,
    palette,
  }: {
    item: ChatMessage;
    userId: string | undefined;
    previousMessage: ChatMessage | null;
    showGroupSenderMeta: boolean;
    isDark: boolean;
    palette: { card: string; cardSoft: string; text: string; textMuted: string; border: string };
  }) => {
    const isMe = item.senderId === userId;
    const isOptimistic = item.id.startsWith('temp-');

    const showDateSeparator =
      !previousMessage || !isSameDay(new Date(previousMessage.createdAt), new Date(item.createdAt));

    const showSenderIdentity =
      showGroupSenderMeta &&
      !isMe &&
      (!previousMessage ||
        previousMessage.senderId !== item.senderId ||
        !isSameDay(new Date(previousMessage.createdAt), new Date(item.createdAt)));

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

    return (
      <View>
        {showDateSeparator && renderDateSeparator()}
        <View className={`mb-2 px-4 ${isMe ? 'items-end' : 'items-start'}`}>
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
                  <View
                    className="self-start rounded-2xl rounded-bl-sm px-4 py-2.5 shadow-gray-50"
                    style={{
                      backgroundColor: palette.card,
                      shadowOpacity: 0.05,
                      shadowOffset: { height: 2, width: 0 },
                    }}>
                    <Text
                      className="py-0.5 font-n-medium text-[15px] leading-5"
                      style={{ color: palette.text, flexShrink: 1 }}>
                      {item.content}
                    </Text>
                    <View className="mt-1 flex-row items-center self-end opacity-80">
                      <Text
                        className="font-n-regular text-[9px]"
                        style={{ color: palette.textMuted }}>
                        {formatMessageTime(item.createdAt)}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>
            ) : (
              <View
                className={`max-w-[75%] rounded-2xl px-4 py-2.5 shadow-sm ${
                  isMe
                    ? 'rounded-br-sm bg-blue-600 shadow-blue-100'
                    : 'rounded-bl-sm shadow-gray-50'
                }`}
                style={
                  isMe
                    ? { shadowOpacity: 0.2, shadowOffset: { height: 2, width: 0 } }
                    : {
                        shadowOpacity: 0.05,
                        shadowOffset: { height: 2, width: 0 },
                        backgroundColor: palette.card,
                      }
                }>
                <View className="flex-col">
                  <Text
                    className={`py-0.5 font-n-medium text-[15px] leading-5 ${isMe ? 'text-white' : ''}`}
                    style={{ color: isMe ? '#FFFFFF' : palette.text, flexShrink: 1 }}>
                    {item.content}
                  </Text>
                  <View className="mt-1 flex-row items-center space-x-1 self-end opacity-80">
                    <Text
                      className="font-n-regular text-[9px]"
                      style={{ color: isMe ? '#BFDBFE' : palette.textMuted }}>
                      {formatMessageTime(item.createdAt)}
                    </Text>
                    {isMe && (
                      <View className="flex-row items-center">
                        {isOptimistic ? (
                          <Ionicons name="time-outline" size={10} color="rgba(255,255,255,0.7)" />
                        ) : item.isRead ? (
                          <Ionicons name="checkmark-done" size={13} color="#60A5FA" />
                        ) : (
                          <Ionicons name="checkmark" size={13} color="rgba(255,255,255,0.9)" />
                        )}
                      </View>
                    )}
                  </View>
                </View>
              </View>
            )}
          </View>
        </View>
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
      (prevProps.previousMessage
        ? new Date(prevProps.previousMessage.createdAt).toDateString()
        : null) !==
        (nextProps.previousMessage
          ? new Date(nextProps.previousMessage.createdAt).toDateString()
          : null)
    );
  }
);

// ---------------------------------------------------------------------------
// MessageInput — native keyboard-replacing attachment tray
// ---------------------------------------------------------------------------

const ATTACHMENT_ITEMS = [
  { key: 'photos', label: 'Photos', icon: 'images-outline', color: '#3B82F6' },
  { key: 'camera', label: 'Camera', icon: 'camera-outline', color: '#E5E7EB' },
  { key: 'document', label: 'Document', icon: 'document-text-outline', color: '#38BDF8' },
  { key: 'poll', label: 'Poll', icon: 'reorder-three-outline', color: '#FBBF24' },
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
            alignItems: 'center',
            paddingHorizontal: 8,
            paddingVertical: 8,
            gap: 8,
            backgroundColor: keyboardBg,
          }}>
          {/* + / keyboard toggle */}
          <TouchableOpacity
            onPress={handleAttachmentPress}
            disabled={isReadOnlyChannel}
            activeOpacity={0.7}
            style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons
              name={showAttachmentTray ? 'keypad-outline' : 'add-outline'}
              size={28}
              color={palette.textMuted}
            />
          </TouchableOpacity>

          {/* Input pill */}
          <View
            style={{
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              height: 36,
              borderRadius: 18,
              paddingHorizontal: 14,
              backgroundColor: inputPillBg,
              borderWidth: 0.5,
              borderColor: palette.border,
            }}>
            <TextInput
              ref={messageInputRef}
              style={{
                flex: 1,
                fontSize: 16,
                lineHeight: 20,
                color: palette.text,
                backgroundColor: 'transparent',
              }}
              placeholder={isReadOnlyChannel ? 'Read-only channel' : 'Message'}
              placeholderTextColor={palette.textMuted}
              keyboardAppearance={isDark ? 'dark' : 'light'}
              textAlignVertical="center"
              value={messageText}
              onChangeText={(text) => {
                setMessageText(text);
                if (text.trim()) onTyping();
              }}
              onFocus={() => setShowAttachmentTray(false)}
              onSubmitEditing={handleSend}
              returnKeyType="send"
              enablesReturnKeyAutomatically
              blurOnSubmit={false}
              editable={!isReadOnlyChannel}
            />
            <TouchableOpacity onPress={handleEmojiPress} activeOpacity={0.7}>
              <Ionicons name="happy-outline" size={20} color={palette.textMuted} />
            </TouchableOpacity>
          </View>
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
                  <Ionicons name={item.icon as any} size={32} color={item.color} />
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

  const { data: conversationRes } = useQuery({
    queryKey: ['conversation', conversationId],
    queryFn: async () => await chatService.getConversationById(conversationId),
    enabled: !!conversationId,
  });

  const resolvedConversation = conversationRes?.data || null;

  const effectiveConversationType =
    resolvedConversation?.type || params.conversationType || 'DIRECT';
  const effectiveMyRole =
    resolvedConversation?.members?.find((m: any) => m.id === userId)?.role || params.myRole || '';
  const isReadOnlyChannel =
    effectiveConversationType === 'CHANNEL' &&
      ((resolvedConversation?.isReadOnly ?? params.isReadOnly === '1')) &&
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
    const target = (isParent
      ? '/(app)/parent/communication'
      : '/(app)/(dm)/communication') as any;
    const nav = router as any;

    // Prefer dismissing back to an existing Atlas Connect screen to avoid duplicates.
    if (typeof nav.dismissTo === 'function') {
      nav.dismissTo(target);
      return;
    }

    router.replace(target);
  }, [router, session?.user?.role, session?.user?.userType]);

  const { socket, joinConversation, leaveConversation, markRead } = useSocket();
  const queryClient = useQueryClient();
  const flatListRef = useRef<FlatList>(null);

  const [isTyping, setIsTyping] = useState(false);
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const [localMessages, setLocalMessages] = useState<ChatMessage[]>([]);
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
      queryClient.invalidateQueries({ queryKey: ['unreadCount'] });
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
    }
  }, [conversationId, markRead, queryClient]);

  // ---------------------------------------------------------------------------
  // Fetch messages
  // ---------------------------------------------------------------------------

  const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } = useInfiniteQuery({
    queryKey: ['messages', conversationId],
    queryFn: async ({ pageParam }) => {
      const res = await chatService.getMessages(conversationId, pageParam);
      return res.data;
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage: any) =>
      lastPage?.meta?.hasMore ? lastPage.meta.nextCursor : undefined,
    enabled: !!conversationId,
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
          const idx = prev.findIndex(
            (m) => m.id.startsWith('temp-') && m.content === message.content
          );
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

      queryClient.setQueryData(['messages', conversationId], (old: any) => {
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

      queryClient.invalidateQueries({ queryKey: ['messages', conversationId] });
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
      queryClient.setQueryData(['messages', conversationId], (old: any) => {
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
      queryClient.invalidateQueries({ queryKey: ['messages', conversationId] });
    };

    socket.on('new_message', handleNewMessage);
    socket.on('user_typing', handleTyping);
    socket.on('messages_read', handleMessagesRead);

    return () => {
      socket.off('new_message', handleNewMessage);
      socket.off('user_typing', handleTyping);
      socket.off('messages_read', handleMessagesRead);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    };
  }, [socket, conversationId, userId, queryClient, syncConversationRead]);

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
      };

      setLocalMessages((prev) => [...prev, optimisticMsg]);

      if (socket?.connected) {
        socket.emit('send_message', { conversationId, content: text, type: 'TEXT' });
      } else {
        try {
          await chatService.sendMessage(conversationId, text);
          setLocalMessages((prev) => prev.filter((m) => m.id !== tempId));
          queryClient.invalidateQueries({ queryKey: ['messages', conversationId] });
        } catch (error) {
          console.error('Failed to send message:', error);
        }
      }

      queryClient.invalidateQueries({ queryKey: ['conversations'] });
    },
    [conversationId, socket, userId, isReadOnlyChannel]
  );

  const handleTypingIndicator = useCallback(() => {
    if (!socket?.connected) return;
    const now = Date.now();
    if (now - lastTypingEmitAtRef.current < 1200) return;
    lastTypingEmitAtRef.current = now;
    socket.emit('typing', { conversationId });
  }, [socket, conversationId]);

  const handleAttachment = useCallback((key: string) => {
    // TODO: open photo picker, camera, etc. based on key
    console.log('attachment:', key);
  }, []);

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  const renderMessage = useCallback(
    ({ item, index }: { item: ChatMessage; index: number }) => {
      const previousMessage =
        index < reversedMessages.length - 1 ? reversedMessages[index + 1] : null;
      return (
        <MemoizedMessageItem
          item={item}
          userId={userId}
          previousMessage={previousMessage}
          showGroupSenderMeta={isGroupConversation}
          isDark={isDark}
          palette={palette}
        />
      );
    },
    [reversedMessages, userId, isGroupConversation, isDark, palette]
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
                color="#3B82F6"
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
                style={{ color: palette.textMuted }}>
                {headerRole}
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
          )}

          {isTyping && <TypingIndicator palette={palette} />}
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
    </>
  );
}
