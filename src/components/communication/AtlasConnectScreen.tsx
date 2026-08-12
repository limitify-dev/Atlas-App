import React, { useState, useCallback, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StatusBar,
  ActivityIndicator,
  RefreshControl,
  TextInput,
  ScrollView,
  FlatList,
  StyleSheet,
  Alert,
} from 'react-native';
import ReanimatedSwipeable, {
  type SwipeableMethods,
} from 'react-native-gesture-handler/ReanimatedSwipeable';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons, Feather } from '@expo/vector-icons';
import { format } from 'date-fns';
import { chatService, Conversation } from '@/api/services/chat.service';
import { getDisplayRole } from '@/lib/formatRole';
import { useAuth } from '@/context/AuthContext';
import { useSocket } from '@/context/SocketContext';
import { useTheme } from '@/context/ThemeContext';
import { CachedImage as Image } from '@/components/ui/CachedImage';
import { chatQueryKeys } from '@/api/queryKeys/chat';

// ── Helpers ──
function shortTime(dateStr?: string | null): string {
  if (!dateStr) return '';
  try {
    const d = new Date(dateStr);
    const now = new Date();
    const diffDays = Math.floor((now.getTime() - d.getTime()) / 86_400_000);
    if (diffDays === 0) return format(d, 'h:mm a');
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return format(d, 'EEE');
    return format(d, 'MMM d');
  } catch {
    return '';
  }
}

const ACCENT_COLORS = ['#005EC4', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899', '#EF4444'];

function SwipeToDeleteConversation({
  children,
  backgroundColor,
  enabled,
  deleting,
  onDelete,
}: {
  children: React.ReactNode;
  backgroundColor: string;
  enabled: boolean;
  deleting: boolean;
  onDelete: () => void;
}) {
  if (!enabled) return <>{children}</>;

  return (
    <ReanimatedSwipeable
      enabled={!deleting}
      friction={1.8}
      rightThreshold={42}
      overshootRight={false}
      containerStyle={{ backgroundColor: '#DC2626' }}
      childrenContainerStyle={{ backgroundColor }}
      renderRightActions={(_, __, controls: SwipeableMethods) => (
        <TouchableOpacity
          activeOpacity={0.82}
          style={styles.deleteAction}
          disabled={deleting}
          onPress={() => {
            controls.close();
            onDelete();
          }}>
          {deleting ? (
            <ActivityIndicator size="small" color="white" />
          ) : (
            <>
              <Ionicons name="trash-outline" size={21} color="white" />
              <Text style={styles.deleteActionText}>Delete</Text>
            </>
          )}
        </TouchableOpacity>
      )}>
      {children}
    </ReanimatedSwipeable>
  );
}

export function AtlasConnectScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const { socket, isUserOnline, isConnected } = useSocket();
  const { isDark, palette } = useTheme();
  const insets = useSafeAreaInsets();

  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [typingConversationIds, setTypingConversationIds] = useState<Set<string>>(new Set());
  const [deletingConversationId, setDeletingConversationId] = useState<string | null>(null);
  const userId = session?.user?.id;
  const conversationsKey = useMemo(() => chatQueryKeys.conversations(userId), [userId]);
  const unreadCountKey = useMemo(() => chatQueryKeys.unreadCount(userId), [userId]);

  const { data: conversationsData, isLoading } = useQuery({
    queryKey: conversationsKey,
    queryFn: async () => (await chatService.getConversations(1, 100)).data,
    // Real-time updates come from the socket events below — this interval
    // is only a fallback resync for when the socket is disconnected, so it
    // doesn't need to fire while the socket is doing its job.
    refetchInterval: isConnected ? false : 15_000,
    enabled: !!userId,
  });

  useEffect(() => {
    if (!socket) return;
    const sync = () => {
      queryClient.invalidateQueries({ queryKey: conversationsKey });
      queryClient.invalidateQueries({ queryKey: unreadCountKey });
    };
    socket.on('conversation_updated', sync);
    socket.on('new_message', sync);
    socket.on('messages_read', sync);
    const handleConversationDeleted = (data: { conversationId: string }) => {
      queryClient.removeQueries({ queryKey: chatQueryKeys.messages(userId, data.conversationId) });
      queryClient.removeQueries({
        queryKey: chatQueryKeys.conversation(userId, data.conversationId),
      });
      sync();
    };
    socket.on('conversation_deleted', handleConversationDeleted);
    return () => {
      socket.off('conversation_updated', sync);
      socket.off('new_message', sync);
      socket.off('messages_read', sync);
      socket.off('conversation_deleted', handleConversationDeleted);
    };
  }, [socket, queryClient, conversationsKey, unreadCountKey, userId]);

  // Mirrors chat.tsx's typing indicator so the inbox preview can show
  // "typing…" for whichever conversation is currently active, WhatsApp-style.
  useEffect(() => {
    if (!socket) return;
    const timers = new Map<string, ReturnType<typeof setTimeout>>();

    const handleTyping = (data: { conversationId: string; userId: string }) => {
      if (!data?.conversationId || data.userId === session?.user?.id) return;
      setTypingConversationIds((prev) => new Set(prev).add(data.conversationId));

      const existing = timers.get(data.conversationId);
      if (existing) clearTimeout(existing);
      timers.set(
        data.conversationId,
        setTimeout(() => {
          setTypingConversationIds((prev) => {
            const next = new Set(prev);
            next.delete(data.conversationId);
            return next;
          });
          timers.delete(data.conversationId);
        }, 3000)
      );
    };

    socket.on('user_typing', handleTyping);
    return () => {
      socket.off('user_typing', handleTyping);
      timers.forEach((t) => clearTimeout(t));
    };
  }, [socket, session?.user?.id]);

  const fallbackChannelName = `${session?.user?.schoolName || 'School'} Announcements`;
  const schoolLogo = session?.user?.schoolLogo || '';

  const conversations: Conversation[] = useMemo(() => {
    const list: Conversation[] = Array.isArray(conversationsData)
      ? conversationsData
      : conversationsData?.data || [];

    return [...list].sort(
      (a, b) =>
        new Date(b.lastMessageAt || b.createdAt).getTime() -
        new Date(a.lastMessageAt || a.createdAt).getTime()
    );
  }, [conversationsData]);

  const getTitle = useCallback(
    (item: Conversation) => {
      if (item.type === 'DIRECT') return item.participant?.name || 'Direct Message';
      if (item.type === 'CHANNEL') return item.name || fallbackChannelName;
      return item.name || 'Group';
    },
    [fallbackChannelName]
  );

  const ATTACHMENT_PREVIEW_LABELS: Record<string, string> = {
    IMAGE: 'Photo',
    FILE: 'Document',
    AUDIO: 'Voice message',
    VIDEO: 'Video',
  };

  const getPreview = (item: Conversation): string => {
    const content = (item.lastMessage?.content || '').trim();
    const lastType = item.lastMessage?.type;
    if (!content) {
      if (lastType && ATTACHMENT_PREVIEW_LABELS[lastType]) {
        const isMe = item.lastMessage?.senderId === session?.user?.id;
        const prefix = isMe
          ? 'You: '
          : item.type !== 'DIRECT'
            ? `${(item.lastMessage?.senderName || '').split(' ')[0]}: `
            : '';
        return prefix + ATTACHMENT_PREVIEW_LABELS[lastType];
      }
      if (item.type === 'DIRECT') return getDisplayRole(item.participant) || 'Tap to chat';
      if (item.type === 'CHANNEL') return 'Announcements only';
      return `${item.memberCount || 0} members`;
    }
    const isMe = item.lastMessage?.senderId === session?.user?.id;
    const prefix = isMe
      ? 'You: '
      : item.type !== 'DIRECT'
        ? `${(item.lastMessage?.senderName || '').split(' ')[0]}: `
        : '';
    const trimmed = content.length > 38 ? content.slice(0, 38).trimEnd() + '…' : content;
    return prefix + trimmed;
  };

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return conversations.filter(
      (c) =>
        getTitle(c).toLowerCase().includes(q) ||
        (c.lastMessage?.content || '').toLowerCase().includes(q)
    );
  }, [conversations, getTitle, search]);

  const channels = filtered.filter((c) => c.type === 'CHANNEL');
  const groups = filtered.filter((c) => c.type === 'GROUP');
  const directs = filtered.filter((c) => c.type === 'DIRECT');
  const stories = channels; // groups now get their own rows

  // Flattened row model so the whole inbox renders in ONE virtualized FlatList
  // (section headers become rows). Groups/DMs can number in the hundreds for
  // staff, and a ScrollView + .map rendered them all at once.
  type InboxRow =
    | { kind: 'groupHeader'; id: string }
    | { kind: 'group'; id: string; conversation: Conversation; index: number; isLast: boolean }
    | { kind: 'directHeader'; id: string }
    | { kind: 'direct'; id: string; conversation: Conversation; index: number };

  const listData: InboxRow[] = useMemo(() => {
    const rows: InboxRow[] = [];
    if (groups.length > 0) {
      rows.push({ kind: 'groupHeader', id: 'group-header' });
      groups.forEach((c, i) =>
        rows.push({
          kind: 'group',
          id: c.id,
          conversation: c,
          index: i,
          isLast: i === groups.length - 1,
        }),
      );
    }
    if (directs.length > 0) {
      if (stories.length > 0 || groups.length > 0) {
        rows.push({ kind: 'directHeader', id: 'direct-header' });
      }
      directs.forEach((c, i) =>
        rows.push({ kind: 'direct', id: c.id, conversation: c, index: i }),
      );
    }
    return rows;
  }, [groups, directs, stories.length]);

  // Total unread messages across the inbox (drives the header badge)
  const totalUnread = useMemo(
    () => conversations.reduce((sum, c) => sum + (c.unreadCount || 0), 0),
    [conversations]
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await queryClient.invalidateQueries({ queryKey: conversationsKey });
    setRefreshing(false);
  }, [queryClient, conversationsKey]);

  const openConversation = (item: Conversation) => {
    const title = getTitle(item);
    const myRole = item.members?.find((m) => m.id === session?.user?.id)?.role || '';
    router.push({
      pathname: '/(staff-modal)/chat',
      params: {
        conversationId: item.id,
        participantName: title,
        participantAvatar:
          item.type === 'DIRECT'
            ? item.participant?.avatar || ''
            : item.avatar || (item.type === 'GROUP' ? schoolLogo : ''),
        displayRole:
          item.type === 'DIRECT'
            ? getDisplayRole(item.participant)
            : item.type === 'CHANNEL'
              ? 'Announcement Channel'
              : 'Group',
        conversationType: item.type,
        isReadOnly: item.isReadOnly ? '1' : '0',
        myRole,
      },
    } as any);
  };

  const getAvatarColor = (idx: number) => ACCENT_COLORS[idx % ACCENT_COLORS.length];
  const openContacts = useCallback(() => {
    router.push('/(staff-modal)/contacts' as any);
  }, [router]);
  const openNewGroup = useCallback(() => {
    router.push('/(staff-modal)/contacts?mode=group' as any);
  }, [router]);
  const canCreateGroup = ['ADMIN', 'SUPER_ADMIN'].includes(session?.user?.role || '');

  const removeConversationFromCache = useCallback(
    (conversationId: string) => {
      queryClient.setQueryData(conversationsKey, (current: any) => {
        if (Array.isArray(current)) {
          return current.filter((conversation) => conversation.id !== conversationId);
        }
        if (Array.isArray(current?.data)) {
          return {
            ...current,
            data: current.data.filter(
              (conversation: Conversation) => conversation.id !== conversationId
            ),
            meta: current.meta
              ? { ...current.meta, total: Math.max(0, (current.meta.total || 1) - 1) }
              : current.meta,
          };
        }
        return current;
      });
      queryClient.removeQueries({ queryKey: chatQueryKeys.messages(userId, conversationId) });
      queryClient.removeQueries({ queryKey: chatQueryKeys.conversation(userId, conversationId) });
      queryClient.invalidateQueries({ queryKey: unreadCountKey });
    },
    [queryClient, conversationsKey, unreadCountKey, userId]
  );

  const confirmDeleteConversation = useCallback(
    (item: Conversation) => {
      const title = getTitle(item);
      Alert.alert(
        `Delete “${title}”?`,
        'This clears the entire chat only for you. The other participants will keep their copy. Your messages and attachments from this session will no longer be available to you, so save or back up anything important before continuing.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete for me',
            style: 'destructive',
            onPress: async () => {
              setDeletingConversationId(item.id);
              try {
                await chatService.deleteConversation(item.id);
                removeConversationFromCache(item.id);
              } catch (error: any) {
                Alert.alert(
                  'Could not delete chat',
                  error?.message || 'The conversation was not deleted. Please try again.'
                );
              } finally {
                setDeletingConversationId(null);
              }
            },
          },
        ]
      );
    },
    [getTitle, removeConversationFromCache]
  );

  return (
    <View style={[styles.root, { backgroundColor: palette.background }]}>
      <StatusBar
        translucent
        backgroundColor="transparent"
        barStyle={isDark ? 'light-content' : 'dark-content'}
      />

      {/* ── Header ── */}
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text style={[styles.headerTitle, { color: palette.text }]}>Messages</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          {canCreateGroup && (
            <TouchableOpacity
              style={[styles.composeBtn]}
              onPress={openNewGroup}
              activeOpacity={0.75}>
              <Ionicons name="people-outline" size={19} color={palette.text} />
            </TouchableOpacity>
          )}
          <TouchableOpacity style={[styles.composeBtn]} onPress={openContacts} activeOpacity={0.75}>
            <Feather name="edit" size={18} color={palette.text} />
          </TouchableOpacity>
        </View>
      </View>

      {/* ── Search ── */}
      <View style={[styles.searchRow, { backgroundColor: isDark ? '#ffffff0e' : '#0000000a' }]}>
        <Ionicons name="search-outline" size={16} color={palette.textMuted} />
        <TextInput
          style={[styles.searchInput, { color: palette.text }]}
          placeholder="Search"
          placeholderTextColor={palette.textMuted}
          value={search}
          onChangeText={setSearch}
          keyboardAppearance={isDark ? 'dark' : 'light'}
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch('')} hitSlop={8}>
            <Ionicons name="close-circle" size={16} color={palette.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {isLoading ? (
        <View style={styles.loader}>
          <ActivityIndicator size="large" color={palette.primary} />
        </View>
      ) : (
        <FlatList
          style={{ flex: 1 }}
          data={listData}
          keyExtractor={(row) => `${row.kind}:${row.id}`}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: insets.bottom + 100, flexGrow: 1 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={palette.primary}
            />
          }
          removeClippedSubviews
          windowSize={11}
          maxToRenderPerBatch={10}
          initialNumToRender={12}
          ListHeaderComponent={
            stories.length > 0 ? (
              /* ── Stories row (Channels + Groups) ── */
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ flexGrow: 0 }}
                contentContainerStyle={styles.storiesRow}>
                {stories.map((item, idx) => {
                  const title = getTitle(item);
                  const accentColor = getAvatarColor(idx);
                  const hasUnread = item.unreadCount > 0;
                  return (
                    <TouchableOpacity
                      key={item.id}
                      style={styles.storyItem}
                      onPress={() => openConversation(item)}
                      activeOpacity={0.8}>
                      <View
                        style={[
                          styles.storyRing,
                          { borderColor: hasUnread ? accentColor : 'transparent' },
                        ]}>
                        <View style={[styles.storyAvatar, { backgroundColor: accentColor + '18' }]}>
                          {item.avatar || (item.type === 'GROUP' && schoolLogo) ? (
                            <Image
                              source={{ uri: item.avatar || schoolLogo }}
                              style={{ width: '100%', height: '100%', borderRadius: 26 }}
                            />
                          ) : item.type === 'CHANNEL' ? (
                            <Ionicons name="megaphone-outline" size={22} color={accentColor} />
                          ) : (
                            <Ionicons name="people-outline" size={22} color={accentColor} />
                          )}
                        </View>
                      </View>
                      {hasUnread && (
                        <View style={[styles.storyBadge, { backgroundColor: accentColor }]}>
                          <Text style={styles.storyBadgeText}>
                            {item.unreadCount > 9 ? '9+' : item.unreadCount}
                          </Text>
                        </View>
                      )}
                      <Text style={[styles.storyName, { color: palette.text }]} numberOfLines={1}>
                        {title}
                      </Text>
                      <Text style={[styles.storyType, { color: palette.textMuted }]}>
                        {item.type === 'CHANNEL' ? 'Channel' : 'Group'}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            ) : null
          }
          ListEmptyComponent={
            filtered.length === 0 ? (
              <View style={styles.emptyBlock}>
                <Ionicons name="chatbubble-ellipses-outline" size={44} color={palette.textMuted} />
                <Text style={[styles.emptyText, { color: palette.textMuted }]}>
                  {search ? 'No results found' : 'No conversations yet'}
                </Text>
                {!search && (
                  <Text style={[styles.emptySubText, { color: palette.textMuted }]}>
                    Start a direct message to reach teachers, staff, or parents.
                  </Text>
                )}
                {!search && (
                  <TouchableOpacity
                    style={[styles.emptyCta, { backgroundColor: palette.primary }]}
                    onPress={openContacts}
                    activeOpacity={0.85}>
                    <Ionicons name="create-outline" size={16} color="white" />
                    <Text style={styles.emptyCtaText}>Start a conversation</Text>
                  </TouchableOpacity>
                )}
              </View>
            ) : null
          }
          renderItem={({ item: row }) => {
            if (row.kind === 'groupHeader') {
              return (
                <View
                  style={[
                    styles.dmSectionHeader,
                    { borderTopColor: stories.length > 0 ? palette.border : 'transparent' },
                  ]}>
                  <Text style={[styles.dmSectionLabel, { color: palette.textMuted }]}>Groups</Text>
                </View>
              );
            }
            if (row.kind === 'directHeader') {
              return (
                <View style={[styles.dmSectionHeader, { borderTopColor: palette.border }]}>
                  <Text style={[styles.dmSectionLabel, { color: palette.textMuted }]}>
                    Direct Messages
                  </Text>
                </View>
              );
            }
            if (row.kind === 'group') {
              const item = row.conversation;
              const i = row.index;
              const isLast = row.isLast;
              const title = getTitle(item);
              const isTyping = typingConversationIds.has(item.id);
              const preview = isTyping ? 'typing…' : getPreview(item);
              const time = shortTime(item.lastMessage?.createdAt || item.lastMessageAt);
              const hasUnread = item.unreadCount > 0;
              const accentColor = getAvatarColor(i);
              return (
                <SwipeToDeleteConversation
                  backgroundColor={palette.background}
                  enabled={item.canDelete !== false}
                  deleting={deletingConversationId === item.id}
                  onDelete={() => confirmDeleteConversation(item)}>
                  <TouchableOpacity
                    style={[
                      styles.dmRow,
                      !isLast && {
                        borderBottomWidth: StyleSheet.hairlineWidth,
                        borderBottomColor: palette.border,
                      },
                    ]}
                    onPress={() => openConversation(item)}
                    activeOpacity={0.6}>
                    <View style={styles.dmAvatarWrap}>
                      <View style={[styles.dmAvatar, { backgroundColor: accentColor + '18' }]}>
                        {item.avatar || schoolLogo ? (
                          <Image
                            source={{ uri: item.avatar || schoolLogo }}
                            style={{ width: '100%', height: '100%', borderRadius: 25 }}
                          />
                        ) : (
                          <Ionicons name="people-outline" size={22} color={accentColor} />
                        )}
                      </View>
                    </View>
                    <View style={styles.dmText}>
                      <View style={styles.dmTopRow}>
                        <View
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            flex: 1,
                            marginRight: 8,
                          }}>
                          <Text
                            style={[
                              styles.dmName,
                              {
                                color: palette.text,
                                fontFamily: hasUnread ? 'NunitoBlack' : 'NunitoBold',
                                marginRight: 0,
                              },
                            ]}
                            numberOfLines={1}>
                            {title}
                          </Text>
                          {item.isMuted && (
                            <Ionicons
                              name="notifications-off-outline"
                              size={12}
                              color={palette.textMuted}
                              style={{ marginLeft: 5 }}
                            />
                          )}
                        </View>
                        <Text
                          style={[
                            styles.dmTime,
                            { color: hasUnread ? palette.primary : palette.textMuted },
                          ]}>
                          {time}
                        </Text>
                      </View>
                      <Text
                        style={[
                          styles.dmPreview,
                          {
                            color: isTyping
                              ? palette.primary
                              : hasUnread
                                ? palette.text
                                : palette.textMuted,
                            fontFamily: isTyping || hasUnread ? 'NunitoSemiBold' : 'Nunito',
                          },
                        ]}
                        numberOfLines={1}>
                        {preview}
                      </Text>
                    </View>
                    {hasUnread && (
                      <View style={[styles.unreadBadge, { backgroundColor: palette.primary }]}>
                        <Text style={styles.unreadText}>
                          {item.unreadCount > 99 ? '99+' : item.unreadCount}
                        </Text>
                      </View>
                    )}
                  </TouchableOpacity>
                </SwipeToDeleteConversation>
              );
            }

            // Direct message row
            const item = row.conversation;
            const i = row.index;
            const title = getTitle(item);
            const isTyping = typingConversationIds.has(item.id);
            const preview = isTyping ? 'typing…' : getPreview(item);
            const time = shortTime(item.lastMessage?.createdAt || item.lastMessageAt);
            const online = isUserOnline(item.participant?.id);
            const hasUnread = item.unreadCount > 0;
            const accentColor = getAvatarColor(i);
            return (
              <SwipeToDeleteConversation
                backgroundColor={palette.background}
                enabled={item.canDelete !== false}
                deleting={deletingConversationId === item.id}
                onDelete={() => confirmDeleteConversation(item)}>
                <TouchableOpacity
                  style={[styles.dmRow]}
                  onPress={() => openConversation(item)}
                  activeOpacity={0.6}>
                  {/* Avatar */}
                  <View style={styles.dmAvatarWrap}>
                    <View style={[styles.dmAvatar, { backgroundColor: accentColor + '18' }]}>
                      {item.participant?.avatar ? (
                        <Image
                          source={{ uri: item.participant.avatar }}
                          style={{ width: '100%', height: '100%', borderRadius: 24 }}
                        />
                      ) : (
                        <Text style={[styles.dmAvatarInitial, { color: accentColor }]}>
                          {(title[0] || '?').toUpperCase()}
                        </Text>
                      )}
                    </View>
                    {online && (
                      <View style={[styles.onlineDot, { borderColor: palette.background }]} />
                    )}
                  </View>

                  {/* Text */}
                  <View style={styles.dmText}>
                    <View style={styles.dmTopRow}>
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          flex: 1,
                          marginRight: 8,
                        }}>
                        <Text
                          style={[
                            styles.dmName,
                            {
                              color: palette.text,
                              fontFamily: hasUnread ? 'NunitoBlack' : 'NunitoBold',
                              marginRight: 0,
                            },
                          ]}
                          numberOfLines={1}>
                          {title}
                        </Text>
                        {item.isMuted && (
                          <Ionicons
                            name="notifications-off-outline"
                            size={12}
                            color={palette.textMuted}
                            style={{ marginLeft: 5 }}
                          />
                        )}
                      </View>
                      <Text
                        style={[
                          styles.dmTime,
                          { color: hasUnread ? palette.primary : palette.textMuted },
                        ]}>
                        {time}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.dmPreview,
                        {
                          color: isTyping
                            ? palette.primary
                            : hasUnread
                              ? palette.text
                              : palette.textMuted,
                          fontFamily: isTyping || hasUnread ? 'NunitoSemiBold' : 'Nunito',
                        },
                      ]}
                      numberOfLines={1}>
                      {preview}
                    </Text>
                  </View>

                  {/* Unread badge */}
                  {hasUnread && (
                    <View style={[styles.unreadBadge, { backgroundColor: palette.primary }]}>
                      <Text style={styles.unreadText}>
                        {item.unreadCount > 99 ? '99+' : item.unreadCount}
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>
              </SwipeToDeleteConversation>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  headerTitle: { fontFamily: 'Cabinet-Bold', fontSize: 24, letterSpacing: -0.5 },
  composeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Search
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginBottom: 16,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
  },
  searchInput: { flex: 1, fontFamily: 'Nunito', fontSize: 15 },

  // Stories
  storiesRow: { paddingHorizontal: 20, paddingVertical: 8, gap: 20, flexDirection: 'row' },
  storyItem: { alignItems: 'center', width: 64, position: 'relative' },
  storyRing: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 2.5,
    padding: 3,
    marginBottom: 5,
  },
  storyAvatar: {
    width: '100%',
    height: '100%',
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  storyBadge: {
    position: 'absolute',
    top: 0,
    right: 2,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  storyBadgeText: { fontFamily: 'NunitoBlack', fontSize: 9, color: 'white' },
  storyName: { fontFamily: 'NunitoSemiBold', fontSize: 11, textAlign: 'center' },
  storyType: { fontFamily: 'Nunito', fontSize: 10, textAlign: 'center', marginTop: 1 },

  // DM section divider
  dmSectionHeader: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  dmSectionLabel: {
    fontFamily: 'NunitoBold',
    fontSize: 11,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },

  // DM rows
  dmRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    gap: 14,
  },
  dmAvatarWrap: { position: 'relative', flexShrink: 0 },
  dmAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  dmAvatarInitial: { fontFamily: 'Cabinet-Bold', fontSize: 20 },
  onlineDot: {
    position: 'absolute',
    bottom: 1,
    right: 1,
    width: 13,
    height: 13,
    borderRadius: 7,
    backgroundColor: '#22C55E',
    borderWidth: 2,
  },
  dmText: { flex: 1 },
  dmTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 3,
  },
  dmName: { fontSize: 15, flex: 1, marginRight: 8 },
  dmTime: { fontFamily: 'Nunito', fontSize: 12 },
  dmPreview: { fontSize: 13 },
  unreadBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#005EC4',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  unreadText: { fontFamily: 'NunitoBlack', fontSize: 10, color: 'white' },
  deleteAction: {
    width: 88,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: '#DC2626',
  },
  deleteActionText: { color: 'white', fontFamily: 'NunitoBold', fontSize: 12 },

  // Misc
  loader: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyBlock: { alignItems: 'center', paddingTop: 80, paddingHorizontal: 24, gap: 12 },
  emptyText: { fontFamily: 'NunitoSemiBold', fontSize: 15, textAlign: 'center' },
  emptySubText: { fontFamily: 'Nunito', fontSize: 13, textAlign: 'center', lineHeight: 20 },
  emptyCta: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 999,
    backgroundColor: '#005EC4',
  },
  emptyCtaText: { fontFamily: 'NunitoBold', fontSize: 14, color: 'white' },
});
