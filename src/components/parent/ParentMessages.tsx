import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActionSheetIOS, Platform, RefreshControl, ScrollView, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useFocusEffect, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { chatService, Conversation } from '@/api/services/chat.service';
import { chatQueryKeys } from '@/api/queryKeys/chat';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { shadow, space, T, tick } from '@/components/fluent';
import { GlassIconButton } from '@/components/fluent/GlassIconButton';
import { ChatAvatar, TypingDots, shortTime } from '@/components/parent/chatBits';
import { DemoConv, lastOf, markUnread, startLive, toggleMute, togglePin, useDemoChat } from '@/lib/demoChat';

type Filter = 'all' | 'unread' | 'groups';
type Row = {
  key: string;
  conv: Pick<DemoConv, 'kind' | 'name' | 'accent' | 'online'>;
  title: string;
  role: string;
  preview: string;
  sender?: string;
  at: number;
  unread: number;
  typing?: string | null;
  tick?: 'sent' | 'delivered' | 'read';
  pinned?: boolean;
  muted?: boolean;
  demoId?: string;
  real?: Conversation;
};

export function ParentMessages() {
  const { palette, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { session } = useAuth();
  const demo = useDemoChat();
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const userId = session?.user?.id;

  const { data: realData, refetch } = useQuery({
    queryKey: chatQueryKeys.conversations(userId),
    queryFn: async () => (await chatService.getConversations(1, 100)).data,
    enabled: !!userId,
    staleTime: 15_000,
  });

  // The conversation list "goes live" while this tab is on screen.
  useFocusEffect(useCallback(() => startLive(), []));

  // New incoming message → a light tap, like iOS Messages.
  const unreadTotal = demo.convs.reduce((n, c) => n + (c.muted ? 0 : c.unread), 0);
  const prevUnread = useRef(unreadTotal);
  useEffect(() => {
    if (unreadTotal > prevUnread.current) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    prevUnread.current = unreadTotal;
  }, [unreadTotal]);

  const rows = useMemo<Row[]>(() => {
    const out: Row[] = demo.convs.map((c) => {
      const last = lastOf(c.id);
      const typer = demo.typing[c.id];
      return {
        key: c.id,
        conv: c,
        title: c.name,
        role: c.role,
        preview: last ? (last.file ? `📎 ${last.file.name}` : last.text) : 'No messages yet',
        sender: last ? (last.from === 'me' ? 'You' : c.kind === 'group' ? last.from.replace(/^(Ms|Mr|Mrs|Dr|Coach|Driver)\.?\s+/i, '').split(' ')[0] : undefined) : undefined,
        at: last?.at ?? 0,
        unread: c.unread,
        typing: typer,
        tick: last?.from === 'me' ? last.status : undefined,
        pinned: c.pinned,
        muted: c.muted,
        demoId: c.id,
      };
    });
    const list: Conversation[] = Array.isArray(realData) ? (realData as any) : (realData as any)?.data || [];
    for (const r of list) {
      const direct = r.type === 'DIRECT';
      const name = direct ? r.participant?.name || 'Direct message' : r.name || (r.type === 'CHANNEL' ? 'School Announcements' : 'Group');
      out.push({
        key: `real-${r.id}`,
        conv: { kind: direct ? 'direct' : r.type === 'CHANNEL' ? 'channel' : 'group', name, accent: '#2563EB', online: false },
        title: name,
        role: direct ? r.participant?.displayRole || r.participant?.role || '' : '',
        preview: r.lastMessage?.content || 'No messages yet',
        at: new Date(r.lastMessageAt || r.createdAt).getTime(),
        unread: r.unreadCount || 0,
        muted: r.isMuted,
        real: r,
      });
    }
    return out;
  }, [demo.convs, demo.typing, realData, demo.msgs]);

  const q = search.trim().toLowerCase();
  const visible = rows
    .filter((r) => (filter === 'unread' ? r.unread > 0 : filter === 'groups' ? r.conv.kind !== 'direct' : true))
    .filter((r) => !q || `${r.title} ${r.preview} ${r.role}`.toLowerCase().includes(q))
    .sort((a, b) => b.at - a.at);
  const pinned = q || filter !== 'all' ? [] : visible.filter((r) => r.pinned);
  const recent = visible.filter((r) => !pinned.includes(r));


  const open = (r: Row) => {
    tick();
    if (r.demoId) router.push({ pathname: '/(app)/parent/thread', params: { id: r.demoId } } as any);
    else if (r.real) {
      router.push({
        pathname: '/(staff-modal)/chat',
        params: { conversationId: r.real.id, participantName: r.title, participantAvatar: r.real.participant?.avatar || r.real.avatar || '', displayRole: r.role, conversationType: r.real.type, isReadOnly: r.real.isReadOnly ? '1' : '0', myRole: '' },
      } as any);
    }
  };

  const menu = (r: Row) => {
    if (!r.demoId) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const opts = [r.pinned ? 'Unpin' : 'Pin', r.muted ? 'Unmute' : 'Mute', 'Mark as unread', 'Cancel'];
    const run = (i: number) => { if (i === 0) togglePin(r.demoId!); else if (i === 1) toggleMute(r.demoId!); else if (i === 2) markUnread(r.demoId!); };
    if (Platform.OS === 'ios') ActionSheetIOS.showActionSheetWithOptions({ title: r.title, options: opts, cancelButtonIndex: 3 }, run);
  };

  const hairline = { height: 1, backgroundColor: palette.cardBorder };
  const card = {};
  const label = (t: string) => <T variant="captionStrong" tone="muted" style={{ marginTop: space.xl, marginBottom: space.sm, marginLeft: 4 }}>{t}</T>;

  const renderRow = (r: Row, last: boolean) => {
    const typing = !!r.typing;
    return (
      <View key={r.key}>
        <TouchableOpacity activeOpacity={0.6} onPress={() => open(r)} onLongPress={() => menu(r)} delayLongPress={350} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 4, paddingVertical: 12 }}>
          <ChatAvatar conv={r.conv} size={52} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <T variant="bodyStrong" numberOfLines={1} style={{ flex: 1, fontWeight: r.unread ? '700' : '600' }}>{r.title}</T>
              {r.muted ? <Ionicons name="notifications-off" size={12} color={palette.textMuted} /> : null}
              <T variant="caption" style={{ color: r.unread && !r.muted ? palette.primary : palette.textSecondary, fontWeight: r.unread ? '600' : '400' }}>{r.at ? shortTime(r.at) : ''}</T>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2, minHeight: 38 }}>
              <View style={{ flex: 1 }}>
                {typing ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 38 }}>
                    <T variant="body" numberOfLines={1} style={{ color: palette.primary, flexShrink: 1 }}>{r.conv.kind === 'direct' ? 'typing' : `${String(r.typing).split(' ').slice(-1)[0]} is typing`}</T>
                    <TypingDots color={palette.primary} size={5} />
                  </View>
                ) : (
                  <T variant="body" numberOfLines={2} style={{ color: palette.textSecondary, fontSize: 14, lineHeight: 19 }}>
                    {r.sender ? <T variant="body" style={{ color: palette.text, fontSize: 14, lineHeight: 19, fontWeight: '500' }}>{r.sender}: </T> : null}
                    {r.preview}
                  </T>
                )}
              </View>
              {r.tick && !typing ? <Ionicons name={r.tick === 'sent' ? 'checkmark' : 'checkmark-done'} size={16} color={r.tick === 'read' ? palette.primary : palette.textMuted} /> : null}
              {r.unread > 0 ? (
                <View style={{ minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: r.muted ? palette.textMuted : palette.primary }}>
                  <T style={{ color: '#fff', fontSize: 12, lineHeight: 15, fontWeight: '700' }}>{r.unread}</T>
                </View>
              ) : null}
            </View>
          </View>
        </TouchableOpacity>
        {!last ? <View style={[hairline, { marginLeft: 68 }]} /> : null}
      </View>
    );
  };

  const tabs: { k: Filter; label: string; n?: number }[] = [
    { k: 'all', label: 'All' },
    { k: 'unread', label: 'Unread', n: rows.filter((r) => r.unread > 0).length },
    { k: 'groups', label: 'Groups' },
  ];

  const onRefresh = async () => { setRefreshing(true); try { await refetch(); } finally { setRefreshing(false); } };

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <LinearGradient colors={isDark ? ['rgba(37,99,235,0.30)', 'rgba(37,99,235,0)'] : ['rgba(37,99,235,0.16)', 'rgba(249,115,22,0.05)', 'rgba(249,115,22,0)']} start={{ x: 0.2, y: 0 }} end={{ x: 0.2, y: 1 }} style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 420 }} pointerEvents="none" />
      <View style={{ paddingTop: insets.top + 6, paddingHorizontal: space.xl, paddingBottom: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', zIndex: 10 }}>
        <T style={{ fontSize: 30, lineHeight: 36, fontWeight: '700', letterSpacing: -0.4 }}>Connect</T>
        <GlassIconButton symbol="square.and.pencil" size="large" color={isDark ? '#FFFFFF' : '#0F172A'} onPress={() => { tick(); router.push('/(app)/parent/new-message' as any); }} />
      </View>
      <ScrollView
        keyboardDismissMode="on-drag"
        contentInsetAdjustmentBehavior="never"
        automaticallyAdjustContentInsets={false}
        contentContainerStyle={{ paddingTop: 0, paddingBottom: insets.bottom + 120 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={palette.primary} />}>
        <View style={{ paddingHorizontal: space.xl }}>
          {/* Search */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 40, borderRadius: 12, paddingHorizontal: 12, marginTop: space.sm, backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(60,60,67,0.09)' }}>
            <Ionicons name="search" size={16} color={palette.textSecondary} />
            <TextInput value={search} onChangeText={setSearch} placeholder="Search people, groups and messages" placeholderTextColor={palette.textSecondary} keyboardAppearance={isDark ? 'dark' : 'light'} returnKeyType="search" style={{ flex: 1, fontSize: 16, color: palette.text, paddingVertical: 0 }} />
            {search ? <TouchableOpacity onPress={() => setSearch('')} hitSlop={10}><Ionicons name="close-circle" size={16} color={palette.textSecondary} /></TouchableOpacity> : null}
          </View>

          {/* Segmented filter */}
          <View style={{ flexDirection: 'row', padding: 3, borderRadius: 11, marginTop: space.xl, backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(60,60,67,0.09)' }}>
            {tabs.map((t) => {
              const on = filter === t.k;
              return (
                <TouchableOpacity key={t.k} activeOpacity={0.8} onPress={() => { tick(); setFilter(t.k); }} style={[{ flex: 1, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center' }, on && [{ backgroundColor: isDark ? 'rgba(255,255,255,0.16)' : '#FFFFFF' }, shadow(1, isDark)]]}>
                  <T variant="captionStrong" style={{ color: on ? palette.text : palette.textSecondary }}>
                    {t.label}
                    {t.n ? <T variant="captionStrong" style={{ color: palette.primary }}>{` (${t.n})`}</T> : null}
                  </T>
                </TouchableOpacity>
              );
            })}
          </View>

          {visible.length === 0 ? (
            <View style={{ alignItems: 'center', paddingTop: 56, gap: 8 }}>
              <Ionicons name="chatbubbles-outline" size={30} color={palette.textSecondary} />
              <T variant="bodyStrong">{q ? 'No matches' : filter === 'unread' ? 'Nothing unread' : 'No conversations'}</T>
              <T variant="caption" tone="muted" style={{ textAlign: 'center' }}>{q ? 'Try a different name or word.' : 'Messages from teachers and the school show up here.'}</T>
            </View>
          ) : (
            <>
              {pinned.length ? (
                <>
                  {label('Pinned')}
                  <View style={card}>{pinned.map((r, i) => renderRow(r, i === pinned.length - 1))}</View>
                </>
              ) : null}
              {recent.length ? (
                <>
                  {label(pinned.length ? 'Recent' : filter === 'all' && !q ? 'Conversations' : 'Results')}
                  <View style={card}>{recent.map((r, i) => renderRow(r, i === recent.length - 1))}</View>
                </>
              ) : null}
              <T variant="caption" tone="muted" style={{ textAlign: 'center', marginTop: space.xl }}>Press and hold a conversation to pin or mute it.</T>
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
