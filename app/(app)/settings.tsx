import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StatusBar,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert, // Import Alert
  Platform, // Import Platform
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { pushService } from '@/api/services/push.service';
import { useTheme } from '@/context/ThemeContext';

// Function to register for push notifications and handle permissions
async function registerForPushNotificationsAsync() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#FF231F7C',
    });
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    Alert.alert('Permission Denied', 'You need to enable notifications in your device settings.');
    return null;
  }

  // Get the Expo push token and register it with the backend
  try {
    const token = (await Notifications.getExpoPushTokenAsync()).data;
    await pushService.registerToken(token, 'EXPO');
  } catch (err) {
    console.warn('Failed to register push token:', err);
  }

  return finalStatus;
}

// Reusable Setting Row Component
interface SettingsRowProps {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress?: () => void;
  toggle?: boolean;
  onToggle?: (value: boolean) => void;
  toggleValue?: boolean;
  isLast?: boolean;
}

const SettingsRow: React.FC<SettingsRowProps> = ({
  icon,
  label,
  onPress,
  toggle,
  onToggle,
  toggleValue,
  isLast,
}) => {
  const { palette } = useTheme();

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={onPress ? 0.7 : 1}
      className="flex-row items-center justify-between p-5"
      style={!isLast ? { borderBottomWidth: 1, borderBottomColor: palette.border } : undefined}>
      <View className="flex-row items-center">
        <View
          className="h-10 w-10 items-center justify-center rounded-xl"
          style={{ backgroundColor: palette.chip }}>
          <Ionicons name={icon} size={20} color={palette.primary} />
        </View>
        <Text className="ml-4 font-n-medium text-base" style={{ color: palette.text }}>
          {label}
        </Text>
      </View>
      {toggle ? (
        <Switch
          onValueChange={onToggle}
          value={toggleValue}
          trackColor={{ false: '#475569', true: palette.primary }}
          thumbColor="#FFFFFF"
        />
      ) : (
        <Ionicons name="chevron-forward" size={20} color={palette.textMuted} />
      )}
    </TouchableOpacity>
  );
};

export default function Settings() {
  const { mode, isDark, setMode, palette } = useTheme();
  const [darkMode, setDarkMode] = useState(isDark);
  const [useSystemTheme, setUseSystemTheme] = useState(mode === 'system');
  const [notifications, setNotifications] = useState(false); // Initial state set to false, will be updated by useEffect

  useEffect(() => {
    setDarkMode(isDark);
    setUseSystemTheme(mode === 'system');
  }, [isDark, mode]);

  useEffect(() => {
    const checkNotificationStatus = async () => {
      const { status } = await Notifications.getPermissionsAsync();
      if (status === 'granted') {
        setNotifications(true);
      } else {
        setNotifications(false);
      }
    };
    checkNotificationStatus();
  }, []); // Run once on mount

  const handleToggleDarkMode = (value: boolean) => {
    setDarkMode(value);
    setMode(value ? 'dark' : 'light');
  };

  const handleToggleSystemTheme = (value: boolean) => {
    setUseSystemTheme(value);
    if (value) {
      setMode('system');
      return;
    }
    setMode(isDark ? 'dark' : 'light');
  };

  const handleToggleNotifications = async (value: boolean) => {
    if (value) {
      const status = await registerForPushNotificationsAsync();
      if (status === 'granted') {
        setNotifications(true);
      } else {
        setNotifications(false); // Keep it off if permission not granted
      }
    } else {
      setNotifications(false);
      // TODO: Implement logic to disable notifications if needed, though usually permissions are managed by OS
    }
  };

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: palette.background }}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      {/* Header */}
      <View className="flex-row items-center px-6 py-4" style={{ backgroundColor: palette.card }}>
        <TouchableOpacity
          onPress={() => router.back()}
          className="mr-4 rounded-xl p-2"
          style={{ backgroundColor: palette.cardSoft }}>
          <Ionicons name="arrow-back" size={22} color={palette.text} />
        </TouchableOpacity>
        <Text className="font-n-black text-lg" style={{ color: palette.text }}>
          Settings
        </Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} className="mt-4 px-4">
        {/* General Settings */}
        <View
          className="mb-6 rounded-xl"
          style={{ borderColor: palette.border, backgroundColor: palette.card }}>
          <Text
            className="px-5 pt-4 font-n-bold text-xs uppercase tracking-widest"
            style={{ color: palette.textMuted }}>
            General
          </Text>
          <SettingsRow
            icon="phone-portrait-outline"
            label="Use System Theme"
            toggle
            onToggle={handleToggleSystemTheme}
            toggleValue={useSystemTheme}
          />
          <SettingsRow
            icon="moon-outline"
            label="Dark Mode"
            toggle
            onToggle={handleToggleDarkMode}
            toggleValue={darkMode}
          />
          <SettingsRow
            icon="notifications-outline"
            label="Notifications"
            toggle
            onToggle={handleToggleNotifications}
            toggleValue={notifications}
            isLast
          />
        </View>

        {/* Account Settings */}
        <View
          className="mb-6 rounded-xl"
          style={{ borderColor: palette.border, backgroundColor: palette.card }}>
          <Text
            className="px-5 pt-4 font-n-bold text-xs uppercase tracking-widest"
            style={{ color: palette.textMuted }}>
            Account
          </Text>
          <SettingsRow
            icon="person-outline"
            label="Edit Profile"
            onPress={() => router.push('/(dm-modal)/edit_profile')}
          />
          <SettingsRow
            icon="language-outline"
            label="Language"
            onPress={() => console.log('Change Language')}
            isLast
          />
        </View>

        {/* Legal & About */}
        <View
          className="mb-6 rounded-xl"
          style={{ borderColor: palette.border, backgroundColor: palette.card }}>
          <Text
            className="px-5 pt-4 font-n-bold text-xs uppercase tracking-widest"
            style={{ color: palette.textMuted }}>
            Legal & About
          </Text>
          <SettingsRow
            icon="document-text-outline"
            label="Privacy Policy"
            onPress={() => console.log('View Privacy Policy')}
          />
          <SettingsRow
            icon="information-circle-outline"
            label="App Version"
            onPress={() => console.log('Show App Version')}
            isLast
          />
        </View>

        <View className="h-20" />
      </ScrollView>
    </SafeAreaView>
  );
}
