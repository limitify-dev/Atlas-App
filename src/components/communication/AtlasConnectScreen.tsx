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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons, Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { formatDistanceToNow } from 'date-fns';
import { chatService, Conversation } from '@/api/services/chat.service';
import { getDisplayRole } from '@/lib/formatRole';
import { useAuth } from '@/context/AuthContext';
import { useSocket } from '@/context/SocketContext';
import { useTheme } from '@/context/ThemeContext';
import { CachedImage as Image } from '@/components/ui/CachedImage';

type ThreadFilter = 'all' | 'channels' | 'groups' | 'direct';

export function AtlasConnectScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const { socket, isUserOnline } = useSocket();
  const { isDark, palette } = useTheme();

  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [threadFilter, setThreadFilter] = useState<ThreadFilter>('all');

  const { data: conversationsData, isLoading } = useQuery({
    queryKey: ['conversations'],
    queryFn: async () => {
      const res = await chatService.getConversations(1, 100);
      return res.data;
    },
    refetchInterval: 10000,
  });

  const { data: schoolChannelData } = useQuery({
    queryKey: ['conversations', 'school-channel'],
    queryFn: async () => (await chatService.getSchoolChannel()).data,
    staleTime: 60000,
  });

  useEffect(() => {
    if (!socket) return;

    const syncInbox = () => {
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      queryClient.invalidateQueries({ queryKey: ['unreadCount'] });
    };

    socket.on('conversation_updated', syncInbox);
    socket.on('new_message', syncInbox);
    socket.on('messages_read', syncInbox);

    return () => {
      socket.off('conversation_updated', syncInbox);
      socket.off('new_message', syncInbox);
      socket.off('messages_read', syncInbox);
    };
  }, [socket, queryClient]);

  const fallbackSchoolChannelName = `${session?.user?.schoolName || 'School'} Announcements`;
  const schoolLogo = session?.user?.schoolLogo || '';

  const conversations: Conversation[] = useMemo(() => {
    const list: Conversation[] = Array.isArray(conversationsData)
      ? conversationsData
      : conversationsData?.data || [];

    const hasSchoolChannel = schoolChannelData
      ? list.some((c) => c.id === schoolChannelData.id)
      : true;

    const merged = [...list];

    if (schoolChannelData && !hasSchoolChannel) {
      merged.unshift({
        ...schoolChannelData,
        type: 'CHANNEL',
        isReadOnly: true,
      });
    }

    return merged.sort((a, b) => {
      const dateA = new Date(a.lastMessageAt || a.createdAt).getTime();
      const dateB = new Date(b.lastMessageAt || b.createdAt).getTime();
      return dateB - dateA;
    });
  }, [conversationsData, schoolChannelData]);

  const getTitle = useCallback(
    (item: Conversation) => {
      if (item.type === 'DIRECT') return item.participant?.name || 'Direct Message';
      if (item.type === 'CHANNEL') return item.name || fallbackSchoolChannelName;
      return item.name || 'Group';
    },
    [fallbackSchoolChannelName]
  );

  const filteredConversations = useMemo(() => {
    const query = searchQuery.toLowerCase();

    return conversations.filter((item) => {
      const title = getTitle(item).toLowerCase();
      const matchText =
        title.includes(query) || (item.lastMessage?.content || '').toLowerCase().includes(query);

      if (!matchText) return false;

      if (threadFilter === 'channels') return item.type === 'CHANNEL';
      if (threadFilter === 'groups') return item.type === 'GROUP';
      if (threadFilter === 'direct') return item.type === 'DIRECT';
      return true;
    });
  }, [conversations, getTitle, searchQuery, threadFilter]);

  const groupedConversations = useMemo(
    () => ({
      channels: filteredConversations.filter((c) => c.type === 'CHANNEL'),
      groups: filteredConversations.filter((c) => c.type === 'GROUP'),
      direct: filteredConversations.filter((c) => c.type === 'DIRECT'),
    }),
    [filteredConversations]
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['conversations'] }),
      queryClient.invalidateQueries({ queryKey: ['conversations', 'school-channel'] }),
      queryClient.invalidateQueries({ queryKey: ['unreadCount'] }),
    ]);
    setRefreshing(false);
  }, [queryClient]);

  const formatTime = (dateStr: string | null | undefined) => {
    if (!dateStr) return '';
    try {
      return formatDistanceToNow(new Date(dateStr), { addSuffix: true });
    } catch {
      return '';
    }
  };

  const getShortName = (name?: string | null) => {
    if (!name) return 'Someone';
    return name.trim().split(/\s+/)[0] || 'Someone';
  };

  const getGroupPreview = (item: Conversation) => {
    const sender =
      item.lastMessage?.senderId && item.lastMessage.senderId === session?.user?.id
        ? 'You'
        : getShortName(item.lastMessage?.senderName);
    const content = (item.lastMessage?.content || '').trim();
    if (!content) return subtitleForConversation(item);
    const maxLen = 34;
    const trimmed = content.length > maxLen ? `${content.slice(0, maxLen).trimEnd()}...` : content;
    return `${sender}: ${trimmed}`;
  };

  const subtitleForConversation = (item: Conversation) =>
    item.type === 'DIRECT'
      ? getDisplayRole(item.participant)
      : item.type === 'CHANNEL'
        ? 'Announcements only'
        : `${item.memberCount || 0} members`;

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

  const renderConversation = ({ item }: { item: Conversation }) => {
    const title = getTitle(item);
    const subtitle = subtitleForConversation(item);
    const lastMessagePreview =
      item.type === 'GROUP'
        ? getGroupPreview(item)
        : item.lastMessage?.content || 'No messages yet';

    return (
      <TouchableOpacity
        className="mb-3 flex-row items-center rounded-2xl px-3 py-3"
        style={{ borderColor: palette.border, backgroundColor: palette.card }}
        activeOpacity={0.85}
        onPress={() => openConversation(item)}>
        <View className="relative mr-3">
          <View
            className="h-[54px] w-[54px] items-center justify-center rounded-full"
            style={{ backgroundColor: isDark ? '#1F2937' : '#E5E7EB' }}>
            {item.type === 'CHANNEL' ? (
              <MaterialCommunityIcons name="bullhorn" size={22} color="#0f766e" />
            ) : item.type === 'GROUP' && (item.avatar || schoolLogo) ? (
              <Image
                source={{ uri: item.avatar || schoolLogo }}
                style={{ width: '100%', height: '100%', borderRadius: 27 }}
                resizeMode="cover"
              />
            ) : item.type === 'DIRECT' && item.participant?.avatar ? (
              <Image
                source={{ uri: item.participant.avatar }}
                style={{ width: '100%', height: '100%', borderRadius: 27 }}
                resizeMode="cover"
              />
            ) : (
              <Ionicons name="person-outline" size={22} color={palette.textMuted} />
            )}
          </View>

          {item.type === 'DIRECT' && isUserOnline(item.participant?.id) && (
            <View
              className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2"
              style={{ backgroundColor: '#22C55E', borderColor: palette.card }}
            />
          )}
        </View>

        <View className="mr-2 flex-1">
          <View className="mb-0.5 flex-row items-center justify-between">
            <Text
              className="flex-1 pr-2 font-n-bold text-sm"
              style={{ color: palette.text }}
              numberOfLines={1}>
              {title}
            </Text>
            <Text className="text-[11px]" style={{ color: palette.textMuted }}>
              {formatTime(item.lastMessage?.createdAt || item.lastMessageAt)}
            </Text>
          </View>

          <Text
            className="font-n-medium text-[12px]"
            style={{ color: palette.textMuted }}
            numberOfLines={1}>
            {lastMessagePreview}
          </Text>

          <Text className="mt-1 font-n-medium text-[10px]" style={{ color: palette.textMuted }}>
            {subtitle}
          </Text>
        </View>

        {item.unreadCount > 0 && (
          <View className="min-w-[24px] rounded-full bg-main px-2 py-1">
            <Text className="text-center text-[10px] font-bold text-white">
              {item.unreadCount > 99 ? '99+' : item.unreadCount}
            </Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <SafeAreaView
        className="flex-1"
        style={{ backgroundColor: palette.background }}
        edges={['top']}>
        {/* Background decor */}
        <View className="absolute -left-12 top-1/4" style={{ transform: [{ rotate: '-15deg' }] }}>
          <MaterialCommunityIcons
            name="bullhorn-outline"
            size={120}
            color="rgba(0, 94, 196, 0.04)"
          />
        </View>
        <View className="absolute -right-12 top-2/3" style={{ transform: [{ rotate: '15deg' }] }}>
          <Ionicons name="chatbubble-ellipses-outline" size={120} color="rgba(0, 94, 196, 0.04)" />
        </View>

        <View className="px-5 pb-4 pt-2">
          <Text className="font-header text-2xl" style={{ color: palette.text }}>
            Atlas Connect
          </Text>
          <Text className="font-n-regular mt-0.5 text-sm" style={{ color: palette.textMuted }}>
            Channels, groups and direct messages
          </Text>
        </View>

        <View className="px-5 pb-3">
          <View
            className="mb-3 flex-row items-center rounded-2xl px-4 py-3"
            style={{ backgroundColor: palette.card }}>
            <Feather name="search" size={18} color={palette.textMuted} />
            <TextInput
              className="font-n-regular ml-2 flex-1 text-sm"
              style={{ color: palette.text }}
              placeholder="Search chats..."
              placeholderTextColor={palette.textMuted}
              keyboardAppearance={isDark ? 'dark' : 'light'}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={18} color={palette.textMuted} />
              </TouchableOpacity>
            )}
          </View>

          <View className="flex-row rounded-xl p-1" style={{ backgroundColor: palette.card }}>
            {[
              { key: 'all', label: 'All' },
              { key: 'channels', label: 'Channels' },
              { key: 'groups', label: 'Groups' },
              { key: 'direct', label: 'Direct' },
            ].map((item) => (
              <TouchableOpacity
                key={item.key}
                className={`mx-0.5 flex-1 rounded-lg px-1 py-2 ${threadFilter === item.key ? 'bg-main' : 'bg-transparent'}`}
                onPress={() => setThreadFilter(item.key as ThreadFilter)}>
                <Text
                  numberOfLines={1}
                  className={`text-center text-[11px] font-semibold ${threadFilter === item.key ? 'text-white' : ''}`}
                  style={threadFilter === item.key ? undefined : { color: palette.textMuted }}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {isLoading ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator size="large" color={palette.primary} />
          </View>
        ) : (
          <View className="flex-1">
            <ScrollView
              contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 130 }}
              refreshControl={
                <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#005ec4" />
              }>
              <SectionBlock
                title="Channels"
                data={groupedConversations.channels}
                renderConversation={renderConversation}
              />
              <SectionBlock
                title="Groups"
                data={groupedConversations.groups}
                renderConversation={renderConversation}
              />
              <SectionBlock
                title="Direct Messages"
                data={groupedConversations.direct}
                renderConversation={renderConversation}
              />

              {filteredConversations.length === 0 && (
                <View className="items-center pt-16">
                  <Ionicons name="chatbubble-ellipses-outline" size={36} color="#94a3b8" />
                  <Text className="mt-3 font-n-semibold text-gray-700">No conversations found</Text>
                </View>
              )}
            </ScrollView>
          </View>
        )}

        <TouchableOpacity
          className="absolute bottom-32 right-5 h-16 w-16 items-center justify-center rounded-full bg-main shadow-lg"
          style={{
            shadowColor: '#005ec4',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.3,
            shadowRadius: 8,
            elevation: 8,
          }}
          activeOpacity={0.8}
          onPress={() => router.push('/(dm-modal)/contacts' as any)}>
          <Feather name="edit" size={22} color="white" />
        </TouchableOpacity>
      </SafeAreaView>
    </>
  );
}

function SectionBlock({
  title,
  data,
  renderConversation,
}: {
  title: string;
  data: Conversation[];
  renderConversation: ({ item }: { item: Conversation }) => React.JSX.Element;
}) {
  const { palette } = useTheme();
  if (data.length === 0) return null;
  return (
    <View className="mb-4">
      <Text className={`mb-2 font-n-black text-sm`} style={{ color: palette.text }}>
        {title}
      </Text>
      {data.map((item) => (
        <View key={item.id}>{renderConversation({ item })}</View>
      ))}
    </View>
  );
}
