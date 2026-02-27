import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
  Image,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { UserService } from '@/api/services/user.service';
import { useTheme } from '@/context/ThemeContext';

export default function EditProfile() {
  const { palette } = useTheme();
  const { session, refreshUser } = useAuth();
  const user = session?.user;

  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: user?.name || '',
    email: user?.email || '',
    username: user?.username || '',
    phone: user?.phone || '',
  });

  const [uploading, setUploading] = useState(false);

  const pickImage = async () => {
    // No permissions request is necessary for launching the image library
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0].uri) {
      handleAvatarUpload(result.assets[0].uri);
    }
  };

  const handleAvatarUpload = async (uri: string) => {
    if (!user?.id) return;

    setUploading(true);
    try {
      const fileName = uri.split('/').pop() || 'avatar.jpg';
      await UserService.updateAvatar(user.id, uri, fileName);
      await refreshUser();
      Alert.alert('Success', 'Profile photo updated successfully');
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to upload photo');
    } finally {
      setUploading(false);
    }
  };

  const handleUpdate = async () => {
    if (!user?.id) return;
    if (!formData.name || !formData.email || !formData.username) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }

    setLoading(true);
    try {
      await UserService.updateProfile(user.id, formData);

      // Refresh user from server
      await refreshUser();

      Alert.alert('Success', 'Profile updated successfully', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: palette.background }} edges={['top']}>
      {/* Header */}
      <View className="flex-row items-center justify-between px-6 py-4" style={{ borderBottomWidth: 1, borderBottomColor: palette.border, backgroundColor: palette.card }}>
        <TouchableOpacity onPress={() => router.back()} className="rounded-xl p-2" style={{ backgroundColor: palette.cardSoft }}>
          <Ionicons name="close" size={24} color={palette.text} />
        </TouchableOpacity>
        <Text className="font-n-black text-lg" style={{ color: palette.text }}>Edit Profile</Text>
        <TouchableOpacity
          onPress={handleUpdate}
          disabled={loading}
          className="rounded-xl bg-blue-600 px-4 py-2">
          {loading ? (
            <ActivityIndicator color="white" size="small" />
          ) : (
            <Text className="font-n-bold text-white">Save</Text>
          )}
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1">
        <ScrollView className="flex-1 px-6 pt-6" showsVerticalScrollIndicator={false}>
          {/* Avatar Section */}
          <View className="mb-8 items-center">
            <TouchableOpacity onPress={pickImage} disabled={uploading} className="relative">
            <View
              className="h-32 w-32 items-center justify-center overflow-hidden rounded-full border-4"
              style={{ borderColor: palette.chip, backgroundColor: palette.cardSoft }}>
              {user?.avatar ? (
                <Image source={{ uri: user.avatar }} className="h-full w-full" />
              ) : (
                <Ionicons name="person" size={64} color={palette.textMuted} />
              )}
                {uploading && (
                  <View className="absolute inset-0 items-center justify-center bg-black/30">
                    <ActivityIndicator color="white" />
                  </View>
                )}
              </View>
              <View className="absolute bottom-0 right-0 rounded-full bg-blue-600 p-2 shadow-lg">
                <Ionicons name="camera" size={20} color="white" />
              </View>
            </TouchableOpacity>
            <Text className="mt-3 font-n-bold text-[10px] uppercase tracking-widest" style={{ color: palette.textMuted }}>
              Tap to change photo
            </Text>
          </View>

          <View className="mb-6">
            <Text className="mb-2 pl-1 font-n-bold text-sm uppercase tracking-widest" style={{ color: palette.textMuted }}>
              Full Name
            </Text>
            <View className="flex-row items-center rounded-2xl border px-4 py-4" style={{ borderColor: palette.border, backgroundColor: palette.cardSoft }}>
              <Ionicons name="person-outline" size={20} color={palette.textMuted} />
              <TextInput
                className="ml-3 flex-1 font-n-medium"
                style={{ color: palette.text }}
                value={formData.name}
                onChangeText={(text) => setFormData({ ...formData, name: text })}
                placeholder="Full Name"
                placeholderTextColor={palette.textMuted}
              />
            </View>
          </View>

          <View className="mb-6">
            <Text className="mb-2 pl-1 font-n-bold text-sm uppercase tracking-widest" style={{ color: palette.textMuted }}>
              Username
            </Text>
            <View className="flex-row items-center rounded-2xl border px-4 py-4" style={{ borderColor: palette.border, backgroundColor: palette.cardSoft }}>
              <Ionicons name="at-outline" size={20} color={palette.textMuted} />
              <TextInput
                className="ml-3 flex-1 font-n-medium"
                style={{ color: palette.text }}
                value={formData.username}
                onChangeText={(text) => setFormData({ ...formData, username: text })}
                placeholder="Username"
                placeholderTextColor={palette.textMuted}
                autoCapitalize="none"
              />
            </View>
          </View>

          <View className="mb-6">
            <Text className="mb-2 pl-1 font-n-bold text-sm uppercase tracking-widest" style={{ color: palette.textMuted }}>
              Email Address
            </Text>
            <View className="flex-row items-center rounded-2xl border px-4 py-4" style={{ borderColor: palette.border, backgroundColor: palette.cardSoft }}>
              <Ionicons name="mail-outline" size={20} color={palette.textMuted} />
              <TextInput
                className="ml-3 flex-1 font-n-medium"
                style={{ color: palette.text }}
                value={formData.email}
                onChangeText={(text) => setFormData({ ...formData, email: text })}
                placeholder="Email Address"
                placeholderTextColor={palette.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>
          </View>

          <View className="mb-6">
            <Text className="mb-2 pl-1 font-n-bold text-sm uppercase tracking-widest" style={{ color: palette.textMuted }}>
              Phone Number
            </Text>
            <View className="flex-row items-center rounded-2xl border px-4 py-4" style={{ borderColor: palette.border, backgroundColor: palette.cardSoft }}>
              <Ionicons name="call-outline" size={20} color={palette.textMuted} />
              <TextInput
                className="ml-3 flex-1 font-n-medium"
                style={{ color: palette.text }}
                value={formData.phone}
                onChangeText={(text) => setFormData({ ...formData, phone: text })}
                placeholder="Phone Number"
                placeholderTextColor={palette.textMuted}
                keyboardType="phone-pad"
              />
            </View>
          </View>

          <View className="h-20" />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
