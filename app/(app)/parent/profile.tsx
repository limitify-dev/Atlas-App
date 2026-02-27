import React from 'react';
import { View, Text, StatusBar, ScrollView, TouchableOpacity } from 'react-native';
import { CachedImage as Image } from '@/components/ui/CachedImage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { ProfileInfo, ProfileRow } from '@/components/ui/Profile';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { router } from 'expo-router';

export default function Profile() {
  const { signOut, session } = useAuth();
  const { palette, isDark } = useTheme();
  const user = session?.user;

  // Format role for display
  const formatRole = (role: string) => {
    const roleMap: Record<string, string> = {
      DM: 'Discipline Master',
      ADMIN: 'Administrator',
      STUDENT: 'Student',
      PARENT: 'Parent',
      DOS: 'Director of Studies',
    };
    return roleMap[role] || role;
  };

  // Get year from createdAt
  const getJoinedYear = (date: Date | string | undefined) => {
    if (!date) return 'N/A';
    const d = new Date(date);
    return d.getFullYear().toString();
  };

  return (
    <>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      <SafeAreaView className="flex-1" style={{ backgroundColor: palette.background }}>
        {/* Header */}
        <View
          className="flex-row items-center justify-between px-6 py-4"
          style={{ backgroundColor: palette.card }}>
          <Text className="font-n-black text-lg" style={{ color: palette.text }}>
            My Profile
          </Text>
          <View className="flex-row items-center gap-3">
            <TouchableOpacity
              onPress={() => router.push('/settings')}
              className="rounded-xl p-2"
              style={{ backgroundColor: palette.chip }}>
              <Ionicons name="settings-outline" size={22} color={palette.text} />
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView showsVerticalScrollIndicator={false}>
          {/* HERO */}
          <View
            className="items-center pb-6 pt-8"
            style={{
              borderBottomWidth: 0.3,
              borderBottomColor: palette.border,
              backgroundColor: palette.card,
            }}>
            <View className="rounded-[45px] border-4 p-1" style={{ borderColor: palette.chip }}>
              {user?.avatar ? (
                <Image source={{ uri: user.avatar }} className="h-32 w-32 rounded-[40px]" />
              ) : (
                <View
                  className="h-32 w-32 items-center justify-center rounded-[40px]"
                  style={{ backgroundColor: palette.chip }}>
                  <Ionicons name="person" size={64} color={palette.textMuted} />
                </View>
              )}
            </View>

            <Text className="mt-4 font-n-semibold text-2xl" style={{ color: palette.text }}>
              {user?.name || 'Unknown User'}
            </Text>
            <Text
              className="mt-1 font-n-bold text-[10px] uppercase tracking-widest"
              style={{ color: palette.textMuted }}>
              {formatRole(user?.role || '')}
              {user?.schoolName ? ` • ${user.schoolName}` : ''}
            </Text>
          </View>

          {/* INFO STRIP */}
          <View className="-mt-4 flex-row justify-between px-6">
            <ProfileInfo label="Role" value={user?.role || 'N/A'} icon="shield-checkmark" />
            <ProfileInfo label="Status" value={user?.status || 'N/A'} icon="pulse" />
            <ProfileInfo label="Joined" value={getJoinedYear(user?.createdAt)} icon="calendar" />
          </View>

          {/* ACCOUNT SECTION */}
          <View className="mt-10 px-6">
            <Text className="mb-4 font-n-bold text-lg" style={{ color: palette.text }}>
              Account Information
            </Text>

            <ProfileRow icon="mail" label="Email" value={user?.email || 'Not set'} />
            <ProfileRow icon="call" label="Phone" value={user?.phone || 'Not set'} />
            <ProfileRow icon="person" label="Username" value={user?.username || 'Not set'} />
            {user?.schoolName && (
              <ProfileRow icon="school" label="School" value={user.schoolName} />
            )}
          </View>

          {/* ACTIONS */}
          <View className="mt-10 px-6">
            <Text className="mb-4 font-n-bold text-lg" style={{ color: palette.text }}>
              Actions
            </Text>

            <TouchableOpacity
              onPress={() => signOut()}
              className="flex-row items-center rounded-xl bg-red-500/20 p-5">
              <Ionicons name="log-out-outline" size={22} color="#ef4444" />
              <Text className="ml-4 font-n-bold text-base text-red-600">Log Out</Text>
            </TouchableOpacity>
          </View>

          <View className="h-20" />
        </ScrollView>
      </SafeAreaView>
    </>
  );
}
