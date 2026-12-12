import React from 'react';
import { View, Text, Image, StyleSheet, useColorScheme } from 'react-native';

/**
 * Splash: the Atlas mark alone, centred. Limitify's logo and name sit at the
 * bottom, side by side.
 */
export default function SplashOverlay() {
  const isDark = useColorScheme() === 'dark';

  const limitifyLogo = isDark
    ? require('../../assets/limitify_light.png')
    : require('../../assets/limitify_dark.png');

  return (
    <View style={[styles.root, { backgroundColor: isDark ? '#000000' : '#FFFFFF' }]}>
      <View style={styles.center}>
        <Image
          source={require('../../assets/atlas-icon.png')}
          style={styles.icon}
          resizeMode="contain"
        />
      </View>

      <View style={styles.footer}>
        <Image source={limitifyLogo} style={styles.footerLogo} resizeMode="contain" />
        <Text style={[styles.footerText, { color: isDark ? '#FFFFFF' : '#0F172A' }]}>Limitify</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  icon: { width: 104, height: 104 },
  footer: {
    position: 'absolute',
    bottom: 56,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  footerLogo: { width: 34, height: 34 },
  footerText: { fontFamily: 'Cabinet-Bold', fontWeight: '400', fontSize: 18, letterSpacing: -0.3 },
});
