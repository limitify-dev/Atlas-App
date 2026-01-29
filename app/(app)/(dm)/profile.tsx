import { View, Text, Image, StatusBar, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { ProfileInfo, ProfileRow } from '@/components/ui/Profile';
import { useAuth } from '@/context/AuthContext';
import { router } from 'expo-router'; // Import router

export default function Profile() {
  const { signOut } = useAuth();
  return (
    <>
      <StatusBar barStyle="dark-content" />

      <SafeAreaView className="flex-1 bg-background">
        {/* Header */}
        <View className="flex-row items-center justify-between border-b border-gray-100 bg-white px-6 py-4">
          <Text className="text-lg font-black text-gray-900">My Profile</Text>
          <TouchableOpacity onPress={() => router.push('/settings')} className="rounded-xl bg-gray-100 p-2">
            <Ionicons name="settings-outline" size={22} color="black" />
          </TouchableOpacity>
        </View>

        <ScrollView showsVerticalScrollIndicator={false}>
          {/* HERO */}
          <View className="items-center border-b border-gray-200 bg-white pb-6 pt-8">
            <View className="rounded-[45px] border-4 border-blue-50 p-1 shadow-xl shadow-blue-200">
              <Image
                source={{ uri: 'https://i.pravatar.cc/600' }}
                className="h-32 w-32 rounded-[40px]"
              />
            </View>

            <Text className="mt-4 text-2xl font-semibold text-gray-900">
              John Doe
            </Text>
            <Text className="mt-1 text-[10px] font-bold uppercase tracking-widest text-gray-400">
              Administrator • Kigali, RW
            </Text>
          </View>

          {/* INFO STRIP */}
          <View className="-mt-4 flex-row justify-between px-6">
            <ProfileInfo label="Role" value="Admin" icon="shield-checkmark" />
            <ProfileInfo label="Status" value="Active" icon="pulse" />
            <ProfileInfo label="Joined" value="2024" icon="calendar" />
          </View>

          {/* ACCOUNT SECTION */}
          <View className="mt-10 px-6">
            <Text className="mb-4 text-lg font-bold text-gray-900">
              Account Information
            </Text>

            <ProfileRow icon="mail" label="Email" value="john@school.edu" />
            <ProfileRow icon="call" label="Phone" value="+250 788 000 000" />
            <ProfileRow icon="location" label="Location" value="Kigali, Rwanda" />
          </View>

          {/* ACTIONS */}
          <View className="mt-10 px-6">
            <Text className="mb-4 text-lg font-bold text-gray-900">
              Actions
            </Text>

            <TouchableOpacity className="mb-4 flex-row items-center rounded-xl bg-white p-5 shadow-lg shadow-gray-200">
              <Ionicons name="create-outline" size={22} color="#3b82f6" />
              <Text className="ml-4 text-base font-bold text-gray-900">
                Edit Profile
              </Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={() => signOut()} className="flex-row items-center rounded-xl bg-red-50 p-5">
              <Ionicons name="log-out-outline" size={22} color="#ef4444" />
              <Text className="ml-4 text-base font-bold text-red-600">
                Log Out
              </Text>
            </TouchableOpacity>
          </View>

          <View className="h-32" />
        </ScrollView>
      </SafeAreaView>
    </>
  );
}
