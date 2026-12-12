import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, KeyboardAvoidingView, Platform, ScrollView, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { format, isToday, isYesterday } from 'date-fns';
import * as Haptics from 'expo-haptics';
import { useTheme } from '@/context/ThemeContext';
import { shadow, space, T, tick } from '@/components/fluent';
import { GlassIconButton } from '@/components/fluent/GlassIconButton';
import { ChatAvatar, TypingDots } from '@/components/parent/chatBits';
import { DemoMsg, send, setOpen, useDemoChat } from '@/lib/demoChat';

const NAME_COLORS = ['#2563EB', '#0D9488', '#F97316', '#8B5CF6', '#EC4899', '#0EA5E9'];
const colorFor = (n: string) => NAME_COLORS[[...n].reduce((a, c) => a + c.charCodeAt(0), 0) % NAME_COLORS.length];
const dayLabel = (ts: number) => { const d = new Date(ts); return isToday(d) ? 'Today' : isYesterday(d) ? 'Yesterday' : format(d, 'EEEE, d MMMM'); };
const sameDay = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString();

function Bubble({ msg, mine, first, last, group, showName }: { msg: DemoMsg; mine: boolean; first: boolean; last: boolean; group: boolean; showName: boolean }) {
  const { palette, isDark } = useTheme();
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.spring(pop, { toValue: 1, useNativeDriver: true, friction: 8, tension: 90 }).start(); }, [pop]);
  const r = 18, s = 5;
  const bg = mine ? palette.primary : isDark ? 'rgba(255,255,255,0.10)' : '#FFFFFF';
  const fg = mine ? '#FFFFFF' : palette.text;
  return (
    <Animated.View style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '80%', marginTop: first ? 8 : 2, opacity: pop, transform: [{ translateY: pop.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }, { scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }] }}>
      <View style={[{ backgroundColor: bg, paddingHorizontal: 13, paddingVertical: 8, borderTopLeftRadius: mine || first ? r : s, borderTopRightRadius: !mine || first ? r : s, borderBottomLeftRadius: mine ? r : last ? s : s, borderBottomRightRadius: mine ? (last ? s : s) : r, borderWidth: mine ? 0 : 1, borderColor: palette.cardBorder }, !mine && shadow(1, isDark)]}>
        {group && !mine && showName ? <T style={{ fontSize: 12, lineHeight: 16, fontWeight: '700', color: colorFor(msg.from), marginBottom: 2 }}>{msg.from}</T> : null}
        {msg.file ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4, minWidth: 190 }}>
            <View style={{ width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: mine ? 'rgba(255,255,255,0.2)' : '#EF444418' }}>
              <Ionicons name="document-text" size={20} color={mine ? '#fff' : '#EF4444'} />
            </View>
            <View style={{ flex: 1 }}>
              <T style={{ color: fg, fontSize: 14, lineHeight: 18, fontWeight: '600' }} numberOfLines={1}>{msg.file.name}</T>
              <T style={{ color: mine ? 'rgba(255,255,255,0.75)' : palette.textSecondary, fontSize: 12, lineHeight: 16 }}>{msg.file.size} · PDF</T>
            </View>
          </View>
        ) : null}
        <T style={{ color: fg, fontSize: 16, lineHeight: 22 }}>{msg.text}</T>
        <View style={{ flexDirection: 'row', alignSelf: 'flex-end', alignItems: 'center', gap: 3, marginTop: 1 }}>
          <T style={{ fontSize: 11, lineHeight: 14, color: mine ? 'rgba(255,255,255,0.75)' : palette.textMuted }}>{format(msg.at, 'h:mm a')}</T>
          {mine && msg.status ? <Ionicons name={msg.status === 'sent' ? 'checkmark' : 'checkmark-done'} size={14} color={msg.status === 'read' ? '#BFDBFE' : 'rgba(255,255,255,0.7)'} /> : null}
        </View>
      </View>
    </Animated.View>
  );
}

export default function Thread() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { palette, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const demo = useDemoChat();
  const [text, setText] = useState('');
  const scroll = useRef<ScrollView>(null);

  const conv = demo.convs.find((c) => c.id === id);
  const msgs = demo.msgs[id ?? ''] ?? [];
  const typer = demo.typing[id ?? ''];

  useEffect(() => { if (id) setOpen(id); return () => setOpen(null); }, [id]);
  // Messages that arrive while this chat is open are read straight away.
  useEffect(() => { if (conv && conv.unread) setOpen(id!); }, [msgs.length, conv, id]);
  useEffect(() => { const t = setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 40); return () => clearTimeout(t); }, [msgs.length, !!typer]);

  const items = useMemo(() => msgs.map((m, i) => {
    const prev = msgs[i - 1], next = msgs[i + 1];
    const newDay = !prev || !sameDay(prev.at, m.at);
    const first = newDay || prev!.from !== m.from;
    const last = !next || next.from !== m.from || !sameDay(next.at, m.at);
    return { m, newDay, first, last };
  }), [msgs]);

  if (!conv) return null;
  const group = conv.kind !== 'direct';
  const status = typer ? (group ? `${typer.replace(/^(Ms|Mr|Mrs|Dr|Coach|Driver)\.?\s+/i, '').split(' ')[0]} is typing…` : 'typing…') : conv.kind === 'direct' ? (conv.online ? 'Online' : conv.role) : conv.role;
  const canSend = text.trim().length > 0;
  const go = () => { if (!canSend) return; Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); send(conv.id, text); setText(''); };

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <LinearGradient colors={isDark ? ['rgba(37,99,235,0.30)', 'rgba(37,99,235,0)'] : ['rgba(37,99,235,0.16)', 'rgba(249,115,22,0.05)', 'rgba(249,115,22,0)']} start={{ x: 0.2, y: 0 }} end={{ x: 0.2, y: 1 }} style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 360 }} pointerEvents="none" />

      {/* Header */}
      <View style={{ paddingTop: insets.top + 6, paddingBottom: 10, paddingHorizontal: space.lg, flexDirection: 'row', alignItems: 'center', gap: 12, zIndex: 10 }}>
        <GlassIconButton symbol="chevron.left" size="regular" color={palette.text} onPress={() => { tick(); router.canGoBack() ? router.back() : router.replace('/(app)/parent/(tabs)/communication' as any); }} />
        <ChatAvatar conv={conv} size={40} />
        <View style={{ flex: 1 }}>
          <T style={{ fontSize: 17, lineHeight: 22, fontWeight: '700', letterSpacing: -0.2 }} numberOfLines={1}>{conv.name}</T>
          <T variant="caption" numberOfLines={1} style={{ color: typer || conv.online ? palette.primary : palette.textSecondary }}>{status}</T>
        </View>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView ref={scroll} keyboardDismissMode="interactive" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.lg }}>
          {conv.kind === 'channel' || group ? (
            <View style={{ alignSelf: 'center', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, backgroundColor: palette.cardTertiary, marginBottom: 6 }}>
              <T variant="caption" tone="muted" style={{ textAlign: 'center' }}>{conv.kind === 'channel' ? 'Official school channel. Only the school can post.' : 'Posted by the school. Reply to a teacher directly in Connect.'}</T>
            </View>
          ) : null}
          {items.map(({ m, newDay, first, last }) => (
            <View key={m.id}>
              {newDay ? <T variant="captionStrong" tone="muted" style={{ textAlign: 'center', marginTop: space.lg, marginBottom: 4 }}>{dayLabel(m.at)}</T> : null}
              <Bubble msg={m} mine={m.from === 'me'} first={first} last={last} group={group} showName={first} />
            </View>
          ))}
          {typer ? (
            <View style={{ alignSelf: 'flex-start', marginTop: 8, paddingHorizontal: 14, paddingVertical: 11, borderRadius: 18, backgroundColor: isDark ? 'rgba(255,255,255,0.10)' : '#fff', borderWidth: 1, borderColor: palette.cardBorder }}>
              <TypingDots color={palette.textSecondary} />
            </View>
          ) : null}
        </ScrollView>

        {/* Composer */}
        {conv.readOnly ? (
          <View style={{ paddingVertical: 14, paddingBottom: insets.bottom + 14, alignItems: 'center', borderTopWidth: 1, borderTopColor: palette.cardBorder, backgroundColor: palette.background }}>
            <T variant="caption" tone="muted">{conv.kind === 'channel' ? 'Only the school can post in this channel.' : 'Only school staff can post in this group.'}</T>
          </View>
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10, paddingHorizontal: space.lg, paddingTop: 8, paddingBottom: insets.bottom + 8, backgroundColor: palette.background, borderTopWidth: 1, borderTopColor: palette.cardBorder }}>
            <TouchableOpacity activeOpacity={0.6} onPress={tick} accessibilityLabel="Attach" style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.cardTertiary }}>
              <Ionicons name="add" size={22} color={palette.text} />
            </TouchableOpacity>
            <View style={{ flex: 1, minHeight: 38, maxHeight: 120, borderRadius: 19, justifyContent: 'center', paddingHorizontal: 14, backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(60,60,67,0.09)' }}>
              <TextInput value={text} onChangeText={setText} placeholder="Message" placeholderTextColor={palette.textSecondary} multiline keyboardAppearance={isDark ? 'dark' : 'light'} style={{ fontSize: 16, lineHeight: 21, color: palette.text, paddingTop: 8, paddingBottom: 8 }} />
            </View>
            <TouchableOpacity activeOpacity={0.7} disabled={!canSend} onPress={go} accessibilityLabel="Send" style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: canSend ? palette.primary : palette.cardTertiary }}>
              <Ionicons name="arrow-up" size={20} color={canSend ? '#fff' : palette.textMuted} />
            </TouchableOpacity>
          </View>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}
