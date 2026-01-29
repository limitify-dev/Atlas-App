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
import * as Notifications from 'expo-notifications'; // Import Notifications

// Function to register for push notifications and handle permissions
async function registerForPushNotificationsAsync() {
  let token;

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
    return null; // Explicitly return null if permission denied
  }

  // If you need the device token for push notifications to a backend
  // token = (await Notifications.getExpoPushTokenAsync()).data;
  // console.log(token);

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
}) => (
  <TouchableOpacity
    onPress={onPress}
    activeOpacity={onPress ? 0.7 : 1}
    className={`flex-row items-center justify-between bg-white p-5 ${!isLast ? 'border-b border-gray-100' : ''
      }`}
  >
    <View className="flex-row items-center">
      <Ionicons name={icon} size={22} color="#4B5563" />
      <Text className="ml-4 text-base font-medium text-gray-800">
        {label}
      </Text>
    </View>
    {toggle ? (
      <Switch onValueChange={onToggle} value={toggleValue} trackColor={{ false: "#E5E7EB", true: "#3B82F6" }} thumbColor={toggleValue ? "#FFFFFF" : "#FFFFFF"} />
    ) : (
      <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
    )}
  </TouchableOpacity>
);

export default function Settings() {
  const [darkMode, setDarkMode] = useState(false);
  const [notifications, setNotifications] = useState(false); // Initial state set to false, will be updated by useEffect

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
    // TODO: Implement actual dark mode logic
    console.log('Dark mode toggled:', value);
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
    <SafeAreaView className="flex-1 bg-background">
      <StatusBar barStyle="dark-content" />

      {/* Header */}
      <View className="flex-row items-center border-b border-gray-100 bg-white px-6 py-4">
        <TouchableOpacity onPress={() => router.back()} className="rounded-xl bg-gray-100 p-2 mr-4">
          <Ionicons name="arrow-back" size={22} color="black" />
        </TouchableOpacity>
        <Text className="text-lg font-black text-gray-900\">Settings</Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} className="mt-4 px-4">
        {/* General Settings */}
        <View className="mb-6 rounded-xl border border-gray-100 bg-white shadow-sm shadow-gray-100">
          <Text className="px-5 pt-4 text-xs font-bold uppercase tracking-widest text-gray-400">General</Text>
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

        {/* Account Settings (Placeholder - could link to profile sections) */}
        <View className="mb-6 rounded-xl border border-gray-100 bg-white shadow-sm shadow-gray-100">
          <Text className="px-5 pt-4 text-xs font-bold uppercase tracking-widest text-gray-400">Account</Text>
          <SettingsRow
            icon="language-outline"
            label="Language"
            onPress={() => console.log('Change Language')}
            isLast
          />
        </View>

        {/* Legal & About */}
        <View className="mb-6 rounded-xl border border-gray-100 bg-white shadow-sm shadow-gray-100">
          <Text className="px-5 pt-4 text-xs font-bold uppercase tracking-widest text-gray-400">Legal & About</Text>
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