import React, { useRef } from 'react';
import { Tabs } from 'expo-router';
import { View, TouchableOpacity, StyleSheet, Platform, Dimensions, Animated } from 'react-native';
import { Ionicons, Feather } from '@expo/vector-icons';
import Svg, { Path } from 'react-native-svg';
import * as Haptics from 'expo-haptics';

const { width } = Dimensions.get('window');

export default function DMLayout() {
  const middleScale = useRef(new Animated.Value(1)).current;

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
        const isMiddleActive = currentRoute === 'manage';

        // Animate middle button
        Animated.spring(middleScale, {
          toValue: isMiddleActive ? 0.92 : 1,
          friction: 5,
          useNativeDriver: true,
        }).start();

        return (
          <View style={styles.tabBarWrapper}>
            <View style={StyleSheet.absoluteFill}>
              <Svg width={width} height={95} viewBox={`0 0 ${width} 95`}>
                <Path d={tabPath} fill="white" stroke="#f0f0f0" strokeWidth="1" />
              </Svg>
            </View>

            <View style={styles.tabBarContent}>
              <View style={styles.tabGroup}>
                <TabItem
                  icon="home"
                  active={currentRoute === 'index'}
                  onPress={() => {
                    triggerHaptic('light');
                    navigation.navigate('index');
                  }}
                />
                <TabItem
                  icon="users"
                  active={currentRoute === 'students'}
                  onPress={() => {
                    triggerHaptic('light');
                    navigation.navigate('students');
                  }}
                />
              </View>

              <View style={styles.middleSpace}>
                <TouchableOpacity
                  activeOpacity={1}
                  onPress={() => {
                    triggerHaptic('medium');
                    navigation.navigate('manage');
                  }}>
                  <Animated.View
                    style={[
                      styles.circle,
                      { transform: [{ scale: middleScale }] },
                      isMiddleActive ? styles.circleActive : styles.circleInactive,
                    ]}>
                    <Ionicons
                      name={isMiddleActive ? 'clipboard' : 'clipboard-outline'}
                      size={36}
                      color="white"
                    />
                  </Animated.View>
                </TouchableOpacity>
              </View>

              <View style={styles.tabGroup}>
                <TabItem
                  icon="message-circle"
                  active={currentRoute === 'communication'}
                  onPress={() => {
                    triggerHaptic('light');
                    navigation.navigate('communication');
                  }}
                />
                <TabItem
                  icon="user"
                  active={currentRoute === 'profile'}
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
      screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="students" />
      <Tabs.Screen name="manage" />
      <Tabs.Screen name="communication" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}

function TabItem({ icon, active, onPress }: { icon: any; active: boolean; onPress: () => void }) {
  const scale = useRef(new Animated.Value(1)).current;
  const handlePress = () => {
    Animated.sequence([
      Animated.timing(scale, { toValue: 1.2, duration: 100, useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, friction: 4, useNativeDriver: true }),
    ]).start();
    onPress();
  };
  return (
    <TouchableOpacity style={styles.tabItem} onPress={handlePress} activeOpacity={0.6}>
      <Animated.View style={{ transform: [{ scale }] }}>
        <Feather name={icon} size={24} color={active ? '#005ec4' : '#BDBDBD'} />
      </Animated.View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  tabBarWrapper: {
    position: 'absolute',
    bottom: 0,
    width,
    height: 80,
    backgroundColor: 'transparent',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -3 },
        shadowOpacity: 0.06,
        shadowRadius: 10,
      },
      android: { elevation: 20 },
    }),
  },
  tabBarContent: { flex: 1, flexDirection: 'row', height: 95 },
  tabGroup: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'flex-start',
    paddingTop: 18,
  },
  tabItem: { padding: 10 },
  middleSpace: { width: 80, alignItems: 'center' },
  circle: {
    width: 66,
    height: 66,
    borderRadius: 33,
    alignItems: 'center',
    justifyContent: 'center',
    top: -25,
  },
  circleInactive: {
    backgroundColor: '#005ec4',
    shadowColor: '#007AFF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 5,
  },
  circleActive: {
    backgroundColor: '#005ec4',
    shadowColor: '#007AFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 15,
    elevation: 2,
    borderWidth: 2,
    borderColor: '#ffffff',
  },
});
