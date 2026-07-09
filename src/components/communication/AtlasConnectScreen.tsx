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
  StyleSheet,
} from 'react-native';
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

export function AtlasConnectScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const { socket, isUserOnline } = useSocket();
  const { isDark, palette } = useTheme();
  const insets = useSafeAreaInsets();

  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const { data: conversationsData, isLoading } = useQuery({
    queryKey: ['conversations'],
    queryFn: async () => (await chatService.getConversations(1, 100)).data,
    refetchInterval: 10_000,
  });

  useEffect(() => {
    if (!socket) return;
    const sync = () => {
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      queryClient.invalidateQueries({ queryKey: ['unreadCount'] });
    };
    socket.on('conversation_updated', sync);
    socket.on('new_message', sync);
    socket.on('messages_read', sync);
    return () => {
      socket.off('conversation_updated', sync);
      socket.off('new_message', sync);
      socket.off('messages_read', sync);
    };
  }, [socket, queryClient]);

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

  const getPreview = (item: Conversation): string => {
    const content = (item.lastMessage?.content || '').trim();
    if (!content) {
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

  // Total unread messages across the inbox (drives the header badge)
  const totalUnread = useMemo(
    () => conversations.reduce((sum, c) => sum + (c.unreadCount || 0), 0),
    [conversations]
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await queryClient.invalidateQueries({ queryKey: ['conversations'] });
    setRefreshing(false);
  }, [queryClient]);

  const openConversation = (item: Conversation) => {
    const title = getTitle(item);
    const myRole = item.members?.find((m) => m.id === session?.user?.id)?.role || '';
    router.push({
      pathname: '/(dm-modal)/chat',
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
    router.push('/(dm-modal)/contacts' as any);
  }, [router]);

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
        <TouchableOpacity style={[styles.composeBtn]} onPress={openContacts} activeOpacity={0.75}>
          <Feather name="edit" size={18} color={palette.text} />
        </TouchableOpacity>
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
          <ActivityIndicator size="large" color="#005EC4" />
        </View>
      ) : (
        <ScrollView
          style={{ flex: 1 }}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#005EC4" />
          }>
          {/* ── Stories row (Channels + Groups) ── */}
          {stories.length > 0 && (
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
          )}

          {/* ── Groups ── */}
          {groups.length > 0 && (
            <View style={{ marginTop: stories.length > 0 ? 0 : 8 }}>
              <View style={[styles.dmSectionHeader, { borderTopColor: stories.length > 0 ? palette.border : 'transparent' }]}>
                <Text style={[styles.dmSectionLabel, { color: palette.textMuted }]}>Groups</Text>
              </View>
              {groups.map((item, i) => {
                const title = getTitle(item);
                const preview = getPreview(item);
                const time = shortTime(item.lastMessage?.createdAt || item.lastMessageAt);
                const hasUnread = item.unreadCount > 0;
                const isLast = i === groups.length - 1;
                const accentColor = getAvatarColor(i);
                return (
                  <TouchableOpacity
                    key={item.id}
                    style={[
                      styles.dmRow,
                      !isLast && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.border },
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
                        <Text
                          style={[styles.dmName, { color: palette.text, fontFamily: hasUnread ? 'NunitoBlack' : 'NunitoBold' }]}
                          numberOfLines={1}>
                          {title}
                        </Text>
                        <Text style={[styles.dmTime, { color: hasUnread ? '#005EC4' : palette.textMuted }]}>
                          {time}
                        </Text>
                      </View>
                      <Text
                        style={[styles.dmPreview, { color: hasUnread ? palette.text : palette.textMuted, fontFamily: hasUnread ? 'NunitoSemiBold' : 'Nunito' }]}
                        numberOfLines={1}>
                        {preview}
                      </Text>
                    </View>
                    {hasUnread && (
                      <View style={styles.unreadBadge}>
                        <Text style={styles.unreadText}>{item.unreadCount > 99 ? '99+' : item.unreadCount}</Text>
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {/* ── Direct Messages ── */}
          {directs.length > 0 && (
            <View style={{ marginTop: (stories.length > 0 || groups.length > 0) ? 0 : 8 }}>
              {(stories.length > 0 || groups.length > 0) && (
                <View style={[styles.dmSectionHeader, { borderTopColor: palette.border }]}>
                  <Text style={[styles.dmSectionLabel, { color: palette.textMuted }]}>
                    Direct Messages
                  </Text>
                </View>
              )}
              {directs.map((item, i) => {
                const title = getTitle(item);
                const preview = getPreview(item);
                const time = shortTime(item.lastMessage?.createdAt || item.lastMessageAt);
                const online = isUserOnline(item.participant?.id);
                const hasUnread = item.unreadCount > 0;
                const isLast = i === directs.length - 1;
                const accentColor = getAvatarColor(i);

                return (
                  <TouchableOpacity
                    key={item.id}
                    style={[
                      styles.dmRow,
                      !isLast && {
                        borderBottomWidth: StyleSheet.hairlineWidth,
                        borderBottomColor: palette.border,
                      },
                    ]}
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
                        <Text
                          style={[
                            styles.dmName,
                            {
                              color: palette.text,
                              fontFamily: hasUnread ? 'NunitoBlack' : 'NunitoBold',
                            },
                          ]}
                          numberOfLines={1}>
                          {title}
                        </Text>
                        <Text
                          style={[
                            styles.dmTime,
                            { color: hasUnread ? '#005EC4' : palette.textMuted },
                          ]}>
                          {time}
                        </Text>
                      </View>
                      <Text
                        style={[
                          styles.dmPreview,
                          {
                            color: hasUnread ? palette.text : palette.textMuted,
                            fontFamily: hasUnread ? 'NunitoSemiBold' : 'Nunito',
                          },
                        ]}
                        numberOfLines={1}>
                        {preview}
                      </Text>
                    </View>

                    {/* Unread badge */}
                    {hasUnread && (
                      <View style={styles.unreadBadge}>
                        <Text style={styles.unreadText}>
                          {item.unreadCount > 99 ? '99+' : item.unreadCount}
                        </Text>
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {/* ── Empty ── */}
          {filtered.length === 0 && (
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
                  style={styles.emptyCta}
                  onPress={openContacts}
                  activeOpacity={0.85}>
                  <Ionicons name="create-outline" size={16} color="white" />
                  <Text style={styles.emptyCtaText}>Start a conversation</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </ScrollView>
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
