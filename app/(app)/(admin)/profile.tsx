import React from 'react';
import { View, Text, StatusBar, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CachedImage as Image } from '@/components/ui/CachedImage';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { router } from 'expo-router';
import { format } from 'date-fns';

function formatRole(role: string | undefined) {
  const roleMap: Record<string, string> = {
    ADMIN: 'Administrator',
    SUPER_ADMIN: 'Super Admin',
    DM: 'Discipline',
    STUDENT: 'Student',
    PARENT: 'Parent',
  };
  return roleMap[role || ''] || role || 'User';
}

function joinedYear(date?: Date | string) {
  if (!date) return 'N/A';
  try {
    return format(new Date(date), 'yyyy');
  } catch {
    return 'N/A';
  }
}

export default function Profile() {
  const { signOut, session } = useAuth();
  const { palette, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const user = session?.user;
  const roleLabel = formatRole(user?.role);

  const infoRows = [
    { icon: 'mail-outline', label: 'Email', value: user?.email },
    { icon: 'call-outline', label: 'Phone', value: user?.phone },
    { icon: 'person-outline', label: 'Username', value: user?.username },
    { icon: 'school-outline', label: 'School', value: user?.schoolName },
    { icon: 'calendar-outline', label: 'Member since', value: joinedYear(user?.createdAt) },
  ].filter((r) => r.value);

  return (
    <View style={[styles.root, { backgroundColor: palette.background }]}>
      <StatusBar
        translucent
        backgroundColor="transparent"
        barStyle={isDark ? 'light-content' : 'dark-content'}
      />

      {/* ── Header ── */}
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <Text style={[styles.headerTitle, { color: palette.text }]}>My Profile</Text>
        <TouchableOpacity
          style={[styles.settingsBtn, { backgroundColor: palette.cardSoft }]}
          onPress={() => router.push('/settings')}
          activeOpacity={0.75}>
          <Ionicons name="settings-outline" size={20} color={palette.text} />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}>
        {/* ── Avatar + name ── */}
        <View style={styles.heroBlock}>
          <View style={styles.avatarWrap}>
            {user?.avatar ? (
              <Image source={{ uri: user.avatar }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatarFallback, { backgroundColor: palette.chip }]}>
                <Ionicons name="person" size={44} color={palette.textMuted} />
              </View>
            )}
          </View>

          <Text style={[styles.name, { color: palette.text }]}>{user?.name || 'Unknown User'}</Text>
          <Text style={[styles.subtitle, { color: palette.textMuted }]}>
            {roleLabel}
            {user?.schoolName ? ` · ${user.schoolName}` : ''}
          </Text>
        </View>

        {/* ── Stats strip ── */}
        <View
          style={[
            styles.statsStrip,
            { borderTopColor: palette.border, borderBottomColor: palette.border },
          ]}>
          <View style={styles.statItem}>
            <Text style={[styles.statValue, { color: palette.text }]}>{roleLabel}</Text>
            <Text style={[styles.statLabel, { color: palette.textMuted }]}>Role</Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: palette.border }]} />
          <View style={styles.statItem}>
            <Text style={[styles.statValue, { color: palette.text }]}>{user?.status || 'N/A'}</Text>
            <Text style={[styles.statLabel, { color: palette.textMuted }]}>Status</Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: palette.border }]} />
          <View style={styles.statItem}>
            <Text style={[styles.statValue, { color: palette.text }]}>
              {joinedYear(user?.createdAt)}
            </Text>
            <Text style={[styles.statLabel, { color: palette.textMuted }]}>Joined</Text>
          </View>
        </View>

        {/* ── Account info ── */}
        <View style={styles.sectionBlock}>
          <Text style={[styles.sectionTitle, { color: palette.textMuted }]}>
            Account Information
          </Text>
          <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
            {infoRows.map((row, i) => (
              <View
                key={row.label}
                style={[
                  styles.infoRow,
                  i < infoRows.length - 1 && {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: palette.border,
                  },
                ]}>
                <View style={[styles.infoIconBox, { backgroundColor: palette.primary + '10' }]}>
                  <Ionicons name={row.icon as any} size={16} color={palette.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.infoLabel, { color: palette.textMuted }]}>{row.label}</Text>
                  <Text style={[styles.infoValue, { color: palette.text }]} numberOfLines={1}>
                    {row.value}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* ── Actions ── */}
        <View style={styles.sectionBlock}>
          <Text style={[styles.sectionTitle, { color: palette.textMuted }]}>Actions</Text>

          <TouchableOpacity
            style={[styles.signOutBtn, { backgroundColor: isDark ? '#EF444414' : '#FEF2F2' }]}
            onPress={() => signOut()}
            activeOpacity={0.75}>
            <Ionicons name="log-out-outline" size={20} color="#EF4444" />
            <Text style={styles.signOutText}>Log Out</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.footer}>
          <Text style={[styles.footerText, { color: palette.textMuted }]}>Atlas v1.0.4</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  headerTitle: { fontFamily: 'Cabinet-Bold', fontSize: 22, letterSpacing: -0.3 },
  settingsBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },

  heroBlock: { alignItems: 'center', paddingTop: 20, paddingBottom: 24, paddingHorizontal: 20 },
  avatarWrap: { marginBottom: 14 },
  avatar: { width: 104, height: 104, borderRadius: 32 },
  avatarFallback: {
    width: 104,
    height: 104,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { fontFamily: 'Cabinet-Bold', fontSize: 22, letterSpacing: -0.3, marginBottom: 4 },
  subtitle: { fontFamily: 'Nunito', fontSize: 12.5, textTransform: 'uppercase', letterSpacing: 0.5 },

  statsStrip: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 16,
  },
  statItem: { flex: 1, alignItems: 'center', gap: 4 },
  statValue: { fontFamily: 'NunitoBold', fontSize: 14 },
  statLabel: { fontFamily: 'Nunito', fontSize: 11 },
  statDivider: { width: StyleSheet.hairlineWidth, height: 32 },

  sectionBlock: { paddingHorizontal: 20, marginTop: 24 },
  sectionTitle: {
    fontFamily: 'NunitoBold',
    fontSize: 11,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginBottom: 12,
  },

  card: { borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 14,
  },
  infoIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  infoLabel: { fontFamily: 'Nunito', fontSize: 11, marginBottom: 2 },
  infoValue: { fontFamily: 'NunitoSemiBold', fontSize: 14 },

  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderRadius: 16,
    paddingVertical: 15,
  },
  signOutText: { fontFamily: 'NunitoBold', fontSize: 15, color: '#EF4444' },

  footer: { marginTop: 32, alignItems: 'center', paddingBottom: 20 },
  footerText: { fontFamily: 'NunitoBold', fontSize: 10, textTransform: 'uppercase', letterSpacing: 3 },
});
