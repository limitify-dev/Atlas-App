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
} from 'react-native';
import { useAuth } from '@/context/AuthContext';
import { useState } from 'react';

export default function Login() {
  const { signIn } = useAuth();
  const [step, setStep] = useState<'email' | 'loading' | 'auth-method' | 'password'>('email');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);

  const handleEmailSubmit = () => {
    if (!email) return;
    setStep('loading');
    // Simulate checking account
    setTimeout(() => {
      setStep('auth-method');
    }, 800);
  };

  const handleUsePassword = () => {
    setStep('password');
  };

  const handleLogin = async () => {
    if (!email || !password) return;

    setLoading(true);
    try {
      await signIn(email, password);
      // Navigation will be handled automatically by the auth context
    } catch (error: any) {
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

  return (
    <>
      <StatusBar barStyle="dark-content" />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1 bg-white"
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}>
        <View className="flex-1 items-center justify-center px-6">
          {/* Logo / Header */}
          <View className="mb-20 items-center">
            <View className="mb-6 h-28 w-28 items-center justify-center rounded-3xl">
              <Image
                source={require('../../assets/atlas-icon.png')}
                className="h-24 w-24"
                resizeMode="contain"
              />
            </View>
            <Text className="mb-2 text-3xl font-semibold tracking-tight text-gray-900">
              {step === 'email' || step === 'loading' ? 'Atlas' : 'Welcome back'}
            </Text>
            {(step === 'auth-method' || step === 'password') && (
              <Text className="text-base text-gray-600">{email}</Text>
            )}
          </View>

          {/* Form */}
          <View className="w-full max-w-sm">
            {step === 'email' && (
              <>
                <TextInput
                  className={`text-md mb-4 w-full rounded-xl border p-4 text-gray-900 ${
                    focusedField === 'email'
                      ? 'border-primary bg-white'
                      : 'border-gray-200 bg-gray-50'
                  }`}
                  placeholder="Email or username"
                  placeholderTextColor="#9CA3AF"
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
                  className={`w-full items-center rounded-xl p-4 ${
                    email.trim() ? 'bg-primary' : 'bg-gray-200'
                  }`}>
                  <Text
                    className={`text-lg font-semibold ${
                      email.trim() ? 'text-white' : 'text-gray-400'
                    }`}>
                    Continue
                  </Text>
                </TouchableOpacity>
              </>
            )}

            {step === 'loading' && (
              <View className="items-center py-12">
                <ActivityIndicator size="large" color="#133186" />
              </View>
            )}

            {step === 'auth-method' && (
              <View className="overflow-hidden rounded-xl border border-[#e2e8f0]">
                <TouchableOpacity
                  onPress={handleUsePassword}
                  className="w-full items-center bg-white p-5">
                  <Text className="text-lg font-medium text-gray-900">Use Password</Text>
                </TouchableOpacity>
                <View className="h-px bg-[#e2e8f0]" />
                <TouchableOpacity className="w-full items-center bg-white p-5 opacity-60">
                  <Text className="text-lg font-medium text-gray-900">Use Passkey</Text>
                </TouchableOpacity>
              </View>
            )}

            {step === 'password' && (
              <>
                <TextInput
                  className={`mb-4 w-full rounded-xl border p-4 text-base text-gray-900 ${
                    focusedField === 'password'
                      ? 'border-primary bg-white'
                      : 'border-gray-200 bg-gray-50'
                  }`}
                  placeholder="Password"
                  placeholderTextColor="#9CA3AF"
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
                  className={`mb-4 w-full items-center rounded-xl p-4 ${
                    password.trim() && !loading ? 'bg-primary' : 'bg-gray-200'
                  }`}>
                  {loading ? (
                    <ActivityIndicator color="white" />
                  ) : (
                    <Text
                      className={`text-lg font-semibold ${
                        password.trim() ? 'text-white' : 'text-gray-400'
                      }`}>
                      Sign In
                    </Text>
                  )}
                </TouchableOpacity>

                <TouchableOpacity className="items-center py-2">
                  <Text className="text-primary text-base font-medium">Forgot password?</Text>
                </TouchableOpacity>

                <TouchableOpacity onPress={handleBack} className="mt-4 items-center py-2">
                  <Text className="text-primary text-base font-medium">
                    Use a different account
                  </Text>
                </TouchableOpacity>
              </>
            )}
          </View>

          {/* Back / Different account */}
          {step === 'auth-method' && (
            <TouchableOpacity onPress={handleBack} className="mt-8 items-center">
              <Text className="text-gray-500">← Back to email</Text>
            </TouchableOpacity>
          )}

          {/* Powered by */}
          {step === 'email' && (
            <View className="absolute bottom-12 items-center">
              <View className="flex-row items-center gap-1">
                <Text className="text-base text-gray-600">Powered by</Text>
                <Text className="text-base font-semibold text-gray-900">LIMITIFY</Text>
              </View>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </>
  );
}
