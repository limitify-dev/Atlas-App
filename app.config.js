module.exports = ({ config }) => {
  const isDevBuild = process.env.APP_VARIANT === 'development';

  return {
    ...config,
    name: isDevBuild ? 'Atlas (Dev)' : 'Atlas',
    slug: 'Atlas',
    scheme: isDevBuild ? 'com.limitify.app.dev' : 'com.limitify.app',
    version: '1.0.0',
    web: {
      favicon: './assets/favicon.png',
    },
    experiments: {
      tsconfigPaths: true,
    },
    plugins: [
      [
        'expo-splash-screen',
        {
          image: './assets/atlas-icon.png',
          imageWidth: 120,
          resizeMode: 'contain',
          backgroundColor: '#ffffff',
        },
      ],
      'expo-secure-store',
      'expo-router',
      'expo-notifications',
      '@react-native-community/datetimepicker',
    ],
    orientation: 'portrait',
    icon: './assets/atlas-icon.png',
    userInterfaceStyle: 'automatic',
    splash: {
      image: './assets/atlas-icon.png',
      resizeMode: 'contain',
      backgroundColor: '#ffffff',
    },
    assetBundlePatterns: ['**/*'],
    ios: {
      supportsTablet: true,
      infoPlist: {
        ITSAppUsesNonExemptEncryption: false,
      },
      splash: {
        image: './assets/atlas-icon.png',
        resizeMode: 'contain',
        backgroundColor: '#ffffff',
        dark: {
          image: './assets/atlas-icon.png',
          resizeMode: 'contain',
          backgroundColor: '#000000',
        },
      },
      bundleIdentifier: isDevBuild ? 'com.limitify.Atlas.dev' : 'com.limitify.Atlas',
    },
    android: {
      adaptiveIcon: {
        // Padded foreground: the glyph fills ~50% of the canvas so Android's
        // adaptive mask doesn't blow it up to the edges. Using the raw
        // atlas-icon here (near full-bleed) makes the launcher icon look huge.
        foregroundImage: './assets/atlas-adaptive-foreground.png',
        backgroundColor: '#ffffff',
      },
      splash: {
        image: './assets/atlas-icon.png',
        resizeMode: 'contain',
        backgroundColor: '#ffffff',
        dark: {
          image: './assets/atlas-icon.png',
          resizeMode: 'contain',
          backgroundColor: '#000000',
        },
      },
      package: isDevBuild ? 'com.limitify.Atlas.dev' : 'com.limitify.Atlas',
    },
    extra: {
      eas: {
        projectId: config.extra?.eas?.projectId,
      },
    },
    updates: {
      url: 'https://u.expo.dev/e49ebde0-b890-494f-91f1-87713f761fc2',
    },
    runtimeVersion: {
      policy: 'appVersion',
    },
  };
};
