import { View, Text, StatusBar, ScrollView, TouchableOpacity } from 'react-native';
import { CachedImage as Image } from '@/components/ui/CachedImage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { ProfileInfo, ProfileRow } from '@/components/ui/Profile';
import { useAuth } from '@/context/AuthContext';
import { router } from 'expo-router';

export default function Profile() {
  const { signOut, session } = useAuth();
  const user = session?.user;

  // Format role for display
  const formatRole = (role: string) => {
    const roleMap: Record<string, string> = {
      DM: 'Discipline Master',
      ADMIN: 'Administrator',
      STUDENT: 'Student',
      PARENT: 'Parent',
      SUPER_ADMIN: 'Super Admin',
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
      <StatusBar barStyle="dark-content" />

      <SafeAreaView className="flex-1 bg-background">
        {/* Header */}
        <View className="flex-row items-center justify-between border-b border-gray-100 bg-white px-6 py-4">
          <Text className="font-n-black text-lg text-gray-900">My Profile</Text>
          <View className="flex-row items-center gap-3">
            <TouchableOpacity
              onPress={() => router.push('/settings')}
              className="rounded-xl bg-gray-100 p-2">
              <Ionicons name="settings-outline" size={22} color="black" />
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView showsVerticalScrollIndicator={false}>
          {/* HERO */}
          <View className="items-center border-b border-gray-200 bg-white pb-6 pt-8">
            <View className="rounded-[45px] border-4 border-blue-50 p-1 shadow-xl shadow-blue-200">
              {user?.avatar ? (
                <Image source={{ uri: user.avatar }} className="h-32 w-32 rounded-[40px]" />
              ) : (
                <View className="h-32 w-32 items-center justify-center rounded-[40px] bg-slate-50">
                  <Ionicons name="person" size={64} color="#cbd5e1" />
                </View>
              )}
            </View>

            <Text className="mt-4 font-n-semibold text-2xl text-gray-900">
              {user?.name || 'Unknown User'}
            </Text>
            <Text className="mt-1 font-n-bold text-[10px] uppercase tracking-widest text-gray-400">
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
            <Text className="mb-4 font-n-bold text-lg text-gray-900">Account Information</Text>

            <ProfileRow icon="mail" label="Email" value={user?.email || 'Not set'} />
            <ProfileRow icon="call" label="Phone" value={user?.phone || 'Not set'} />
            <ProfileRow icon="person" label="Username" value={user?.username || 'Not set'} />
            {user?.schoolName && (
              <ProfileRow icon="school" label="School" value={user.schoolName} />
            )}
          </View>

          {/* ACTIONS */}
          <View className="mt-10 px-6">
            <Text className="mb-4 font-n-bold text-lg text-gray-900">Actions</Text>

            <TouchableOpacity
              onPress={() => signOut()}
              className="flex-row items-center rounded-xl bg-red-50 p-5">
              <Ionicons name="log-out-outline" size={22} color="#ef4444" />
              <Text className="ml-4 font-n-bold text-base text-red-600">Log Out</Text>
            </TouchableOpacity>
          </View>

          <View className="mt-12 items-center pb-10">
            <Text className="font-n-bold text-[10px] uppercase tracking-[4px] text-gray-300">
              Atlas v1.0.4
            </Text>
          </View>

          <View className="h-32" />
        </ScrollView>
      </SafeAreaView>
    </>
  );
}
