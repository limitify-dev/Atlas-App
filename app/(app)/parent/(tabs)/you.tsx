import React from 'react';
import { Alert, ScrollView, StatusBar, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { format } from 'date-fns';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { Avatar, T, shadow, space, tick } from '@/components/fluent';
import { GlassIconButton } from '@/components/fluent/GlassIconButton';

type Ion = React.ComponentProps<typeof Ionicons>['name'];

export default function Profile() {
  const insets = useSafeAreaInsets();
  const { palette, isDark } = useTheme();
  const { session, signOut } = useAuth();
  const user = session?.user;

  useFocusEffect(
    React.useCallback(() => {
      StatusBar.setBarStyle(isDark ? 'light-content' : 'dark-content', true);
      return () => StatusBar.setBarStyle('default', true);
    }, [isDark]),
  );

  const confirmSignOut = () =>
    Alert.alert('Sign out', 'You will need to sign in again to see your children’s updates.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => signOut() },
    ]);

  const contact = [
    { icon: 'mail' as Ion, label: 'Email', value: user?.email },
    { icon: 'call' as Ion, label: 'Phone', value: user?.phone, empty: 'Add phone number' },
    { icon: 'at' as Ion, label: 'Username', value: user?.username },
  ].filter((r) => r.value || r.empty) as { icon: Ion; label: string; value?: string | null; empty?: string }[];

  const card = [{ borderRadius: 16, backgroundColor: palette.card, borderWidth: 1, borderColor: palette.cardBorder, overflow: 'hidden' as const }, shadow(1, isDark)];
  const hairline = (ml: number) => ({ height: 1, backgroundColor: palette.cardBorder, marginLeft: ml });
  const label = (t: string) => <T variant="captionStrong" tone="muted" style={{ marginTop: space.xl, marginBottom: space.sm, marginLeft: 4 }}>{t}</T>;
  const tile = (icon: Ion, color: string, bg: string) => (
    <View style={{ width: 32, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: bg }}>
      <Ionicons name={icon} size={17} color={color} />
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <LinearGradient colors={isDark ? ['rgba(37,99,235,0.30)', 'rgba(37,99,235,0)'] : ['rgba(37,99,235,0.16)', 'rgba(249,115,22,0.05)', 'rgba(249,115,22,0)']} start={{ x: 0.2, y: 0 }} end={{ x: 0.2, y: 1 }} style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 420 }} pointerEvents="none" />
      <ScrollView showsVerticalScrollIndicator={false} contentInsetAdjustmentBehavior="never" contentContainerStyle={{ paddingTop: insets.top + space.xl, paddingHorizontal: space.xl, paddingBottom: insets.bottom + 120 }}>
        {/* Identity */}
        <View style={{ alignItems: 'center' }}>
          <View style={[{ borderRadius: 60, padding: 4, backgroundColor: palette.card }, shadow(2, isDark)]}>
            <Avatar name={user?.name ?? 'Parent'} uri={user?.avatar} size={104} />
          </View>
          <T style={{ fontSize: 26, lineHeight: 32, fontWeight: '700', letterSpacing: -0.4, marginTop: space.lg, textAlign: 'center' }} numberOfLines={2}>{user?.name ?? 'Parent'}</T>
          <T variant="body" tone="muted" style={{ marginTop: 2, textAlign: 'center' }} numberOfLines={1}>
            Parent{user?.schoolName ? ` · ${user.schoolName}` : ''}
          </T>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: space.lg }}>
            <TouchableOpacity activeOpacity={0.8} onPress={() => { tick(); router.push('/(staff-modal)/edit_profile'); }} style={{ height: 40, paddingHorizontal: 20, borderRadius: 20, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: palette.text }}>
              <Ionicons name="create-outline" size={16} color={palette.background} />
              <T variant="bodyStrong" style={{ color: palette.background }}>Edit profile</T>
            </TouchableOpacity>
            <GlassIconButton symbol="gearshape" size="regular" color={palette.text} onPress={() => { tick(); router.push('/settings' as any); }} />
          </View>
        </View>

        {/* Contact */}
        {contact.length ? (
          <>
            {label('Contact')}
            <View style={card}>
              {contact.map((r, i) => (
                <View key={r.label}>
                  {i > 0 ? <View style={hairline(56)} /> : null}
                  <TouchableOpacity activeOpacity={r.value ? 1 : 0.7} disabled={!!r.value} onPress={() => { tick(); router.push('/(staff-modal)/edit_profile'); }} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: 12 }}>
                    {tile(r.icon, palette.primary, palette.primarySoft)}
                    <View style={{ flex: 1 }}>
                      <T variant="caption" tone="muted">{r.label}</T>
                      <T variant="body" numberOfLines={1} style={r.value ? undefined : { color: palette.primary }}>{r.value || r.empty}</T>
                    </View>
                    {r.value ? null : <Ionicons name="chevron-forward" size={16} color={palette.textMuted} />}
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          </>
        ) : null}

        {/* Account */}
        {label('Account')}
        <View style={card}>
          <View style={hairline(60)} />
          <TouchableOpacity activeOpacity={0.7} onPress={confirmSignOut} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: 13 }}>
            {tile('log-out', palette.danger, palette.danger + '1A')}
            <T variant="body" style={{ color: palette.danger }}>Sign out</T>
          </TouchableOpacity>
        </View>

        <T variant="caption" tone="muted" style={{ textAlign: 'center', marginTop: space.xl }}>
          {user?.createdAt ? `Member since ${format(new Date(user.createdAt), 'MMMM yyyy')}` : ''}
        </T>
      </ScrollView>
    </View>
  );
}
