import React from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Badge, Icon, Label, NativeTabs, VectorIcon } from 'expo-router/unstable-native-tabs';
import { useQuery } from '@tanstack/react-query';
import { chatService } from '@/api/services/chat.service';
import { chatQueryKeys } from '@/api/queryKeys/chat';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { totalDemoUnread, useDemoChat } from '@/lib/demoChat';

/**
 * Parent portal navigation — the system (native) tab bar, like Unison: iOS
 * draws it (Liquid Glass on iOS 26+), so there is no custom tab drawing here.
 * Five places a parent goes: Home, Academics, Fees, Messages, You (profile).
 * Everything else (events, moments, feedback, notifications…) opens from Home
 * and is hidden from the bar.
 */
export default function ParentLayout() {
  const { palette, isDark } = useTheme();
  const { session } = useAuth();

  const { data } = useQuery({
    queryKey: chatQueryKeys.unreadCount(session?.user?.id),
    queryFn: async () => (await chatService.getUnreadCount()).data,
    refetchInterval: 30000,
    enabled: !!session?.user?.id,
  });
  useDemoChat();
  const unread = (data?.unreadCount || 0) + totalDemoUnread();

  return (
    <NativeTabs tintColor={palette.primary} iconColor={{ default: isDark ? '#FFFFFF' : '#0F172A', selected: palette.primary }}>
      <NativeTabs.Trigger name="index">
        <Icon src={{ default: <VectorIcon family={Ionicons} name="home-outline" />, selected: <VectorIcon family={Ionicons} name="home" /> }} />
        <Label>Home</Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="academics">
        <Icon src={{ default: <VectorIcon family={Ionicons} name="school-outline" />, selected: <VectorIcon family={Ionicons} name="school" /> }} />
        <Label>Academics</Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="financials">
        <Icon src={{ default: <VectorIcon family={Ionicons} name="card-outline" />, selected: <VectorIcon family={Ionicons} name="card" /> }} />
        <Label>Fees</Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="communication">
        <Icon src={{ default: <VectorIcon family={Ionicons} name="chatbubbles-outline" />, selected: <VectorIcon family={Ionicons} name="chatbubbles" /> }} />
        <Label>Connect</Label>
        {unread > 0 ? <Badge>{String(unread)}</Badge> : null}
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="you">
        <Icon src={{ default: <VectorIcon family={Ionicons} name="person-circle-outline" />, selected: <VectorIcon family={Ionicons} name="person-circle" /> }} />
        <Label>You</Label>
      </NativeTabs.Trigger>

    </NativeTabs>
  );
}
