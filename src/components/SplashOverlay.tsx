import React from 'react';
import { View, Text, Image, StyleSheet, useColorScheme } from 'react-native';

export default function SplashOverlay() {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';

  const background = isDark ? '#000000' : '#ffffff';
  const textColor = isDark ? '#E5E7EB' : '#0F172A';
  const mutedColor = isDark ? '#64748B' : '#94A3B8';

  const limitifyLogo = isDark
    ? require('../../assets/limitify_light.png')
    : require('../../assets/limitify_dark.png');

  return (
    <View style={[styles.root, { backgroundColor: background }]}>
      {/* Exactly centered vertically */}
      <View style={styles.center}>
        <Image
          source={require('../../assets/atlas-icon.png')}
          style={styles.icon}
          resizeMode="contain"
        />

        <Text style={[styles.wordmark, { color: textColor }]}>
          Atlas
        </Text>
      </View>

      {/* Always stays at the bottom */}
      <View style={styles.footer}>
        <Text style={[styles.footerFrom, { color: mutedColor }]}>
          from
        </Text>

        <View style={styles.footerBrand}>
          <Image
            source={limitifyLogo}
            style={styles.footerLogo}
            resizeMode="contain"
          />

          <Text style={[styles.footerBrandText, { color: textColor }]}>
            Limitify
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
  },

  center: {
    position: 'absolute',
    top: '50%',
    transform: [{ translateY: -62 }],
    alignItems: 'center',
    gap: 14,
  },

  icon: {
    width: 96,
    height: 96,
  },

  wordmark: {
    fontSize: 28,
    fontFamily: 'Cabinet-ExtraBold',
    letterSpacing: -0.5,
  },

  footer: {
    position: 'absolute',
    bottom: 56,
    alignItems: 'center',
    gap: 8,
  },

  footerFrom: {
    fontSize: 13,
    fontFamily: 'NunitoMedium',
  },

  footerBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },

  footerLogo: {
    width: 35,
    height: 35,
  },

  footerBrandText: {
    fontSize: 18,
    fontFamily: 'NunitoMedium',
    letterSpacing: -0.7,
  },
});