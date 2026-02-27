import React, { useRef } from 'react';
import { Tabs } from 'expo-router';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Dimensions,
  Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { useQuery } from '@tanstack/react-query';
import { chatService } from '@/api/services/chat.service';
import { useTheme } from '@/context/ThemeContext';

const { width } = Dimensions.get('window');

export default function ParentLayout() {
  const middleScale = useRef(new Animated.Value(1)).current;
  const { palette } = useTheme();

  const { data: unreadData } = useQuery({
    queryKey: ['unreadCount'],
    queryFn: async () => {
      const res = await chatService.getUnreadCount();
      return res.data;
    },
    refetchInterval: 30000,
  });

  const unreadCount = unreadData?.unreadCount || 0;

  const triggerHaptic = (type: 'light' | 'medium') => {
    if (Platform.OS !== 'web') {
      if (type === 'light') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
  };

  const tabPath = `M0,0 L${width / 2 - 55},0 C${width / 2 - 30},0 ${width / 2 - 45},45 ${width / 2},45 C${width / 2 + 45},45 ${width / 2 + 30},0 ${width / 2 + 55},0 L${width},0 L${width},95 L0,95 Z`;

  return (
    <Tabs
      tabBar={({ state, navigation }) => {
        const currentRoute = state.routes[state.index].name;
        const hideTabBarRoutes = new Set(['notifications', 'announcement-detail']);
        if (hideTabBarRoutes.has(currentRoute)) {
          return null;
        }
        const isMiddleActive = currentRoute === 'academics';

        // Animate middle button
        Animated.spring(middleScale, {
          toValue: isMiddleActive ? 0.92 : 1,
          friction: 5,
          useNativeDriver: true,
        }).start();

        return (
          <View style={styles.tabBarWrapper}>
            {/* SVG Background with Notch */}
            <View style={StyleSheet.absoluteFill}>
              <Svg width={width} height={95} viewBox={`0 0 ${width} 95`}>
                <Path d={tabPath} fill={palette.card} />
              </Svg>
            </View>

            <View style={styles.tabBarContent}>
              {/* Left Group */}
              <View style={styles.tabGroup}>
                <TabItem
                  icon="home-outline"
                  activeIcon="home"
                  label="Home"
                  active={currentRoute === 'index'}
                  activeColor={palette.primary}
                  inactiveColor={palette.textMuted}
                  onPress={() => {
                    triggerHaptic('light');
                    navigation.navigate('index');
                  }}
                />
                <TabItem
                  icon="wallet-outline"
                  activeIcon="wallet"
                  label="Financials"
                  active={currentRoute === 'financials'}
                  activeColor={palette.primary}
                  inactiveColor={palette.textMuted}
                  onPress={() => {
                    triggerHaptic('light');
                    navigation.navigate('financials');
                  }}
                />
              </View>

              <View style={styles.middleSpace}>
                <TouchableOpacity
                  activeOpacity={1}
                  onPress={() => {
                    triggerHaptic('medium');
                    navigation.navigate('academics');
                  }}>
                  <Animated.View
                    style={[
                      styles.circle,
                      { transform: [{ scale: middleScale }] },
                      isMiddleActive ? styles.circleActive : styles.circleInactive,
                    ]}>
                    <Ionicons
                      name={isMiddleActive ? 'school' : 'school-outline'}
                      size={32}
                      color="white"
                    />
                  </Animated.View>
                </TouchableOpacity>
              </View>

              <View style={styles.tabGroup}>
                <TabItem
                  icon="chatbubble-ellipses-outline"
                  activeIcon="chatbubble-ellipses"
                  label="Messages"
                  active={currentRoute === 'communication'}
                  badge={unreadCount > 0 ? unreadCount : undefined}
                  activeColor={palette.primary}
                  inactiveColor={palette.textMuted}
                  onPress={() => {
                    triggerHaptic('light');
                    navigation.navigate('communication');
                  }}
                />
                <TabItem
                  icon="person-outline"
                  activeIcon="person"
                  label="Profile"
                  active={currentRoute === 'profile'}
                  activeColor={palette.primary}
                  inactiveColor={palette.textMuted}
                  onPress={() => {
                    triggerHaptic('light');
                    navigation.navigate('profile');
                  }}
                />
              </View>
            </View>
          </View>
        );
      }}
      screenOptions={{ headerShown: false, tabBarShowLabel: false }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="academics" />
      <Tabs.Screen name="communication" />
      <Tabs.Screen name="financials" />
      <Tabs.Screen name="profile" />
      <Tabs.Screen name="notifications" options={{ href: null }} />
      <Tabs.Screen name="announcement-detail" options={{ href: null }} />
    </Tabs>
  );
}

function TabItem({
  icon,
  activeIcon,
  label,
  active,
  onPress,
  badge,
  activeColor,
  inactiveColor,
}: {
  icon: any;
  activeIcon: any;
  label: string;
  active: boolean;
  onPress: () => void;
  badge?: number;
  activeColor: string;
  inactiveColor: string;
}) {
  const scale = useRef(new Animated.Value(1)).current;

  const handlePress = () => {
    Animated.sequence([
      Animated.timing(scale, { toValue: 1.15, duration: 100, useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, friction: 4, useNativeDriver: true }),
    ]).start();
    onPress();
  };

  const color = active ? activeColor : inactiveColor;
  return (
    <TouchableOpacity style={styles.tabItem} onPress={handlePress} activeOpacity={0.6}>
      <Animated.View style={[{ alignItems: 'center' }, { transform: [{ scale }] }]}>
        <Ionicons name={active ? activeIcon : icon} size={24} color={color} />
        <Text style={[styles.tabLabel, { color }]}>{label}</Text>
        {badge != null && badge > 0 && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{badge > 99 ? '99+' : badge}</Text>
          </View>
        )}
      </Animated.View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  tabBarWrapper: {
    position: 'absolute',
    bottom: -5,
    width,
    height: Platform.OS === 'ios' ? 100 : 85,
    backgroundColor: 'transparent',
  },
  tabBarContent: {
    flex: 1,
    flexDirection: 'row',
    height: 95,
  },
  tabGroup: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 70,
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: '600',
    marginTop: 4,
  },
  middleSpace: {
    width: 50,
    marginBottom: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    top: -28,
  },
  circleInactive: {
    backgroundColor: '#005ec4',
    shadowColor: '#005ec4',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  circleActive: {
    backgroundColor: '#005ec4',
    shadowColor: '#005ec4',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.6,
    shadowRadius: 20,
    elevation: 4,
  },
  middleBadge: {
    position: 'absolute',
    top: 0,
    right: 0,
    backgroundColor: '#EF4444',
    borderRadius: 12,
    minWidth: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
    borderWidth: 2,
    borderColor: '#005ec4',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -8,
    backgroundColor: '#dc2626',
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: {
    color: 'white',
    fontSize: 9,
    fontWeight: '900',
  },
});
