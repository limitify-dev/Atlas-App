import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Image,
  StatusBar,
  ActivityIndicator,
  Alert,
  ScrollView,
  Modal,
  Pressable,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CachedImage } from '@/components/ui/CachedImage';
import { useAuth } from '@/context/AuthContext';
import { useSystemTheme } from '@/context/ThemeContext';
import { useEffect, useRef, useState, useMemo } from 'react';
import { API_CONFIG } from '@/api/config';

const resolveWebBaseUrl = () => {
  const explicit = process.env.EXPO_PUBLIC_WEB_URL;
  if (explicit) {
    return explicit.replace(/\/$/, '');
  }

  // Default dev convention in this project: API on :4000 and Web on :3000.
  if (API_CONFIG.API_URL.includes(':4000')) {
    return API_CONFIG.API_URL.replace(':4000', ':3000').replace(/\/$/, '');
  }

  // Fallback for production if not configured.
  return 'https://atlasapp.com';
};

export default function Login() {
  const {
    signIn,
    loginWithRememberedAccount,
    rememberedAccounts,
    isRememberedAccountsLoading,
    forgetRememberedAccount,
    clearRememberedAccounts,
  } = useAuth();
  const { palette, isDark } = useSystemTheme();
  const [step, setStep] = useState<'email' | 'loading' | 'auth-method' | 'password'>('email');
  const [viewMode, setViewMode] = useState<'chooser' | 'form'>('form');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [showManageAccountsModal, setShowManageAccountsModal] = useState(false);
  const resolvedInitialModeRef = useRef(false);

  const validRememberedAccounts = useMemo(
    () => rememberedAccounts.filter((account) => account.hasSavedLoginDetails),
    [rememberedAccounts]
  );

  useEffect(() => {
    if (isRememberedAccountsLoading) return;

    if (!resolvedInitialModeRef.current) {
      setViewMode(validRememberedAccounts.length > 0 ? 'chooser' : 'form');
      resolvedInitialModeRef.current = true;
      return;
    }

    if (validRememberedAccounts.length === 0 && viewMode === 'chooser') {
      setViewMode('form');
      setStep('email');
    }
  }, [isRememberedAccountsLoading, validRememberedAccounts.length, viewMode]);

  const handleEmailSubmit = () => {
    if (!email) return;
    setStep('loading');
    setTimeout(() => {
      setStep('auth-method');
    }, 800);
  };

  const handleUsePassword = () => {
    setStep('password');
  };

  const promptSaveLoginDetails = () =>
    new Promise<boolean>((resolve) => {
      Alert.alert(
        'Save login details?',
        'Save this account on this phone so next time you can log in instantly without password.',
        [
          { text: 'Not now', style: 'cancel', onPress: () => resolve(false) },
          { text: 'Save', onPress: () => resolve(true) },
        ]
      );
    });

  const handleLogin = async () => {
    if (!email || !password) return;

    setLoading(true);
    try {
      const existingAccount = rememberedAccounts.find(
        (account) => account.email.toLowerCase() === email.trim().toLowerCase()
      );
      let shouldSaveLoginDetails = Boolean(existingAccount?.hasSavedLoginDetails);
      if (!shouldSaveLoginDetails) {
        shouldSaveLoginDetails = await promptSaveLoginDetails();
      }

      await signIn(email.trim(), password, { saveLoginDetails: shouldSaveLoginDetails });
    } catch (error: any) {
      if (error?.code === 'DEFAULT_PASSWORD_CHANGE_REQUIRED') {
        Alert.alert(
          'Password reset required',
          'This account is still using the default password. Request a password reset to continue.',
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Request reset',
              onPress: async () => {
                const baseUrl = resolveWebBaseUrl();
                const query = email
                  ? `?email=${encodeURIComponent(email)}&from=default-password`
                  : '?from=default-password';
                const url = `${baseUrl}/reset-password${query}`;

                try {
                  const canOpen = await Linking.canOpenURL(url);
                  if (!canOpen) {
                    Alert.alert('Cannot open link', 'Unable to open the password reset page.');
                    return;
                  }
                  await Linking.openURL(url);
                } catch {
                  Alert.alert('Cannot open link', 'Unable to open the password reset page.');
                }
              },
            },
          ]
        );
        return;
      }
      Alert.alert('Login Failed', error.message || 'Please check your credentials and try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => {
    if (step === 'auth-method' || step === 'password') {
      setStep('email');
      setPassword('');
    }
  };

  const handleSelectRememberedAccount = async (account: (typeof rememberedAccounts)[number]) => {
    setPassword('');

    if (account.hasSavedLoginDetails) {
      setLoading(true);
      try {
        await loginWithRememberedAccount(account.id);
        // Leave `loading` true on success — this screen is about to unmount
        // as the app navigates away, so there's no reason to flip back to
        // the (now-reordered) account list for a frame first.
        return;
      } catch (error: any) {
        setLoading(false);
        Alert.alert(
          'Saved login unavailable',
          error?.message || 'Please sign in with your password for this account.'
        );
      }
    }

    setEmail(account.email);
    setViewMode('form');
    setStep('password');
  };

  const handleUseAnotherAccount = () => {
    setShowManageAccountsModal(false);
    setViewMode('form');
    setStep('email');
    setEmail('');
    setPassword('');
  };

  const handleBackToSavedAccounts = () => {
    setShowManageAccountsModal(false);
    setViewMode('chooser');
    setStep('email');
    setPassword('');
  };

  const handleDeleteRememberedAccount = async (accountId: string) => {
    await forgetRememberedAccount(accountId);
  };

  const inputStyle = (field: string) => ({
    borderColor: focusedField === field ? palette.primary : palette.border,
    backgroundColor: focusedField === field ? palette.card : palette.cardSoft,
    color: palette.text,
  });

  return (
    <>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
        style={{ backgroundColor: palette.background }}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}>
        <View className="flex-1 items-center justify-center px-6">
          {isRememberedAccountsLoading && (
            <View className="items-center">
              <ActivityIndicator size="large" color={palette.primary} />
            </View>
          )}

          {!isRememberedAccountsLoading &&
            viewMode === 'chooser' &&
            validRememberedAccounts.length > 0 && (
              <>
                {!loading && (
                  <TouchableOpacity
                    onPress={() => setShowManageAccountsModal(true)}
                    className="absolute right-6 z-20 rounded-full p-2"
                    style={{
                      top: Platform.OS === 'ios' ? 56 : 24,
                      backgroundColor: palette.card,
                    }}>
                    <Ionicons name="ellipsis-vertical" size={18} color={palette.textMuted} />
                  </TouchableOpacity>
                )}

                <View className="w-full max-w-sm">
                  <View className="mb-10 items-center">
                    <View className="mb-6 h-28 w-28 items-center justify-center rounded-3xl">
                      <Image
                        source={require('../../assets/atlas-icon.png')}
                        className="h-24 w-24"
                        resizeMode="contain"
                      />
                    </View>
                  </View>

                  {loading ? (
                    // A saved-account sign-in is in flight — freeze the list here
                    // instead of letting it keep rendering. Signing in moves the
                    // just-tapped account to the front of `rememberedAccounts`
                    // (see AuthContext.rememberSignedInAccount), and this screen
                    // is still mounted during that async gap, so the list would
                    // otherwise visibly reshuffle right as the tap lands.
                    <View className="items-center py-16">
                      <ActivityIndicator size="large" color={palette.primary} />
                    </View>
                  ) : (
                    <>
                      <ScrollView
                        className="mb-6"
                        contentContainerStyle={{ gap: 12 }}
                        showsVerticalScrollIndicator={false}>
                        {validRememberedAccounts.map((account) => (
                          <TouchableOpacity
                            key={account.id}
                            activeOpacity={0.9}
                            onPress={() => handleSelectRememberedAccount(account)}
                            className="flex-row items-center rounded-2xl border px-4 py-3.5"
                            style={{ borderColor: palette.border, backgroundColor: palette.card }}>
                            <View
                              className="mr-3 h-14 w-14 items-center justify-center overflow-hidden rounded-full"
                              style={{ backgroundColor: palette.cardSoft }}>
                              {account.avatar ? (
                                <CachedImage
                                  source={{ uri: account.avatar }}
                                  className="h-full w-full"
                                  resizeMode="cover"
                                />
                              ) : (
                                <Ionicons name="person-outline" size={22} color={palette.textMuted} />
                              )}
                            </View>

                            <View className="flex-1">
                              <Text className="font-n-semibold text-lg" style={{ color: palette.text }}>
                                {account.name}
                              </Text>
                              <Text
                                className="font-n-regular text-sm"
                                style={{ color: palette.textMuted }}>
                                {account.email}
                              </Text>
                            </View>

                            <Ionicons name="chevron-forward" size={20} color={palette.textMuted} />
                          </TouchableOpacity>
                        ))}
                      </ScrollView>

                      <TouchableOpacity
                        onPress={handleUseAnotherAccount}
                        className="w-full items-center rounded-2xl border p-4"
                        style={{ borderColor: palette.border, backgroundColor: palette.card }}>
                        <Text className="font-n-semibold text-lg" style={{ color: palette.text }}>
                          Use another account
                        </Text>
                      </TouchableOpacity>
                    </>
                  )}
                </View>

                <View className="absolute bottom-12 items-center">
                  <View className="flex-row items-center gap-1">
                    <Text className="text-base" style={{ color: palette.textMuted }}>
                      Powered by
                    </Text>
                    <Text className="font-n-semibold text-base" style={{ color: palette.text }}>
                      LIMITIFY
                    </Text>
                  </View>
                </View>
              </>
            )}

          {!isRememberedAccountsLoading && viewMode === 'form' && (
            <>
              {validRememberedAccounts.length > 0 && (
                <TouchableOpacity
                  onPress={handleBackToSavedAccounts}
                  className="absolute left-6 z-20 rounded-full p-2"
                  style={{
                    top: Platform.OS === 'ios' ? 56 : 24,
                    backgroundColor: palette.card,
                  }}>
                  <Ionicons name="arrow-back" size={20} color={palette.textMuted} />
                </TouchableOpacity>
              )}

              <View className="mb-10 items-center">
                <View className="mb-6 h-28 w-28 items-center justify-center rounded-3xl">
                  <Image
                    source={require('../../assets/atlas-icon.png')}
                    className="h-24 w-24"
                    resizeMode="contain"
                  />
                </View>
                <Text
                  className="mb-2 font-n-semibold text-3xl tracking-tight"
                  style={{ color: palette.text }}>
                  {step === 'email' || step === 'loading' ? '' : 'Welcome back'}
                </Text>
                {(step === 'auth-method' || step === 'password') && (
                  <Text className="text-base" style={{ color: palette.textMuted }}>
                    {email}
                  </Text>
                )}
              </View>

              <View className="w-full max-w-sm">
                {step === 'email' && (
                  <>
                    <TextInput
                      className="text-md mb-4 w-full rounded-xl border p-4"
                      style={inputStyle('email')}
                      placeholder="Email or username"
                      placeholderTextColor={palette.textMuted}
                      keyboardAppearance={isDark ? 'dark' : 'light'}
                      value={email}
                      onChangeText={setEmail}
                      onFocus={() => setFocusedField('email')}
                      onBlur={() => setFocusedField(null)}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoFocus
                      onSubmitEditing={handleEmailSubmit}
                      returnKeyType="next"
                    />

                    <TouchableOpacity
                      onPress={handleEmailSubmit}
                      disabled={!email.trim() || loading}
                      className="w-full items-center rounded-xl p-4"
                      style={{
                        backgroundColor: email.trim() ? palette.primary : palette.cardSoft,
                      }}>
                      <Text
                        className="font-n-semibold text-lg"
                        style={{ color: email.trim() ? '#FFFFFF' : palette.textMuted }}>
                        Continue
                      </Text>
                    </TouchableOpacity>
                  </>
                )}

                {step === 'loading' && (
                  <View className="items-center py-12">
                    <ActivityIndicator size="large" color={palette.primary} />
                  </View>
                )}

                {step === 'auth-method' && (
                  <View
                    className="overflow-hidden rounded-xl border"
                    style={{ borderColor: palette.border }}>
                    <TouchableOpacity
                      onPress={handleUsePassword}
                      className="w-full items-center p-5"
                      style={{ backgroundColor: palette.card }}>
                      <Text className="font-n-medium text-lg" style={{ color: palette.text }}>
                        Use Password
                      </Text>
                    </TouchableOpacity>
                    <View className="h-px" style={{ backgroundColor: palette.border }} />
                    <TouchableOpacity
                      className="w-full items-center p-5 opacity-60"
                      style={{ backgroundColor: palette.card }}>
                      <Text className="font-n-medium text-lg" style={{ color: palette.text }}>
                        Use Passkey
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}

                {step === 'password' && (
                  <>
                    <TextInput
                      className="mb-4 w-full rounded-xl border p-4 text-base"
                      style={inputStyle('password')}
                      placeholder="Password"
                      placeholderTextColor={palette.textMuted}
                      keyboardAppearance={isDark ? 'dark' : 'light'}
                      value={password}
                      onChangeText={setPassword}
                      onFocus={() => setFocusedField('password')}
                      onBlur={() => setFocusedField(null)}
                      secureTextEntry
                      autoCapitalize="none"
                      autoFocus
                      returnKeyType="go"
                      onSubmitEditing={handleLogin}
                    />

                    <TouchableOpacity
                      onPress={handleLogin}
                      disabled={!password.trim() || loading}
                      className="mb-4 w-full items-center rounded-xl p-4"
                      style={{
                        backgroundColor:
                          password.trim() && !loading ? palette.primary : palette.cardSoft,
                      }}>
                      {loading ? (
                        <ActivityIndicator color="white" />
                      ) : (
                        <Text
                          className="font-n-semibold text-lg"
                          style={{ color: password.trim() ? '#FFFFFF' : palette.textMuted }}>
                          Sign In
                        </Text>
                      )}
                    </TouchableOpacity>

                    <TouchableOpacity className="items-center py-2">
                      <Text className="font-n-medium text-base" style={{ color: palette.primary }}>
                        Forgot password?
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity onPress={handleBack} className="mt-4 items-center py-2">
                      <Text className="font-n-medium text-base" style={{ color: palette.primary }}>
                        Use a different account
                      </Text>
                    </TouchableOpacity>
                  </>
                )}
              </View>

              {step === 'auth-method' && (
                <TouchableOpacity onPress={handleBack} className="mt-8 items-center">
                  <Text style={{ color: palette.textMuted }}>← Back to email</Text>
                </TouchableOpacity>
              )}

              {__DEV__ && step === 'email' && (
                <View style={{ position: 'absolute', bottom: 110, left: 24, right: 24 }}>
                  <Text style={{ color: palette.textMuted, textAlign: 'center', marginBottom: 10, fontSize: 12 }}>
                    DEMO ACCOUNTS · DEV BUILD ONLY
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'center' }}>
                    {(['parent', 'admin', 'teacher', 'staff'] as const).map((role) => (
                      <TouchableOpacity
                        key={role}
                        disabled={loading}
                        onPress={async () => {
                          setLoading(true);
                          try {
                            await signIn(`demo.${role}`, 'Demo@1234', { saveLoginDetails: false });
                          } catch (e: any) {
                            Alert.alert('Demo sign-in failed', e?.message ?? 'Is the API reachable?');
                          } finally {
                            setLoading(false);
                          }
                        }}
                        style={{
                          paddingVertical: 10,
                          paddingHorizontal: 14,
                          borderRadius: 999,
                          borderWidth: 1,
                          borderColor: palette.border,
                          backgroundColor: palette.card,
                        }}>
                        <Text style={{ color: palette.text, fontWeight: '600', textTransform: 'capitalize' }}>
                          {role}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              )}

              {step === 'email' && (
                <View className="absolute bottom-12 items-center">
                  <View className="flex-row items-center gap-1">
                    <Text className="text-base" style={{ color: palette.textMuted }}>
                      Powered by
                    </Text>
                    <Text className="font-n-semibold text-base" style={{ color: palette.text }}>
                      LIMITIFY
                    </Text>
                  </View>
                </View>
              )}
            </>
          )}
        </View>
      </KeyboardAvoidingView>

      <Modal
        visible={showManageAccountsModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowManageAccountsModal(false)}>
        <View className="flex-1 justify-end" style={{ backgroundColor: palette.scrim }}>
          <Pressable
            onPress={() => setShowManageAccountsModal(false)}
            style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
          />
          <View
            className="rounded-t-3xl px-5 pb-8 pt-5"
            style={{
              minHeight: '36%',
              maxHeight: '48%',
              backgroundColor: palette.background,
            }}>
            <View className="mb-4 flex-row items-center justify-between">
              <Text className="font-n-bold text-lg" style={{ color: palette.text }}>
                Manage Accounts
              </Text>
              <TouchableOpacity
                onPress={() => setShowManageAccountsModal(false)}
                className="rounded-full p-2"
                style={{ backgroundColor: palette.card }}>
                <Ionicons name="close" size={18} color={palette.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 10, paddingBottom: 8 }}>
              {validRememberedAccounts.map((account) => (
                <View
                  key={`manage-${account.id}`}
                  className="flex-row items-center rounded-2xl border px-3 py-3"
                  style={{ borderColor: palette.border, backgroundColor: palette.card }}>
                  <View
                    className="mr-3 h-12 w-12 items-center justify-center overflow-hidden rounded-full"
                    style={{ backgroundColor: palette.cardSoft }}>
                    {account.avatar ? (
                      <CachedImage
                        source={{ uri: account.avatar }}
                        className="h-full w-full"
                        resizeMode="cover"
                      />
                    ) : (
                      <Ionicons name="person-outline" size={18} color={palette.textMuted} />
                    )}
                  </View>
                  <View className="flex-1">
                    <Text className="font-n-semibold text-base" style={{ color: palette.text }}>
                      {account.name}
                    </Text>
                    <Text className="font-n-regular text-xs" style={{ color: palette.textMuted }}>
                      {account.email}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => handleDeleteRememberedAccount(account.id)}
                    className="rounded-full p-2"
                    style={{ backgroundColor: palette.dangerSoft }}>
                    <Ionicons name="trash-outline" size={17} color={palette.danger} />
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>

            {validRememberedAccounts.length > 1 && (
              <TouchableOpacity
                onPress={() => {
                  Alert.alert(
                    'Delete all saved accounts?',
                    'This will remove all accounts from this device.',
                    [
                      { text: 'Cancel', style: 'cancel' },
                      {
                        text: 'Delete All',
                        style: 'destructive',
                        onPress: async () => {
                          await clearRememberedAccounts();
                          setShowManageAccountsModal(false);
                        },
                      },
                    ]
                  );
                }}
                className="mt-5 items-center rounded-xl py-4"
                style={{ backgroundColor: palette.dangerSoft }}>
                <Text className="text-md font-n-semibold" style={{ color: palette.danger }}>
                  Delete all accounts
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </Modal>
    </>
  );
}
