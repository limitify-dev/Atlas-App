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
  StatusBar,
  StyleSheet,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { CachedImage as Image } from '@/components/ui/CachedImage';
import { useAuth } from '@/context/AuthContext';
import { UserService } from '@/api/services/user.service';
import { useTheme } from '@/context/ThemeContext';

type Field = { icon: keyof typeof Ionicons.glyphMap; label: string; key: keyof typeof emptyForm; placeholder: string; keyboard?: any; autoCapitalize?: any };

const emptyForm = { name: '', email: '', username: '', phone: '' };

const FIELDS: Field[] = [
  { icon: 'person-outline', label: 'Full Name', key: 'name', placeholder: 'Your full name' },
  { icon: 'at-outline', label: 'Username', key: 'username', placeholder: 'username', autoCapitalize: 'none', readOnly: true },
  { icon: 'mail-outline', label: 'Email', key: 'email', placeholder: 'your@email.com', keyboard: 'email-address', autoCapitalize: 'none' },
  { icon: 'call-outline', label: 'Phone', key: 'phone', placeholder: '+1 234 567 890', keyboard: 'phone-pad' },
];

export default function EditProfile() {
  const { palette, isDark } = useTheme();
  const { session, refreshUser } = useAuth();
  const insets = useSafeAreaInsets();
  const user = session?.user;

  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [formData, setFormData] = useState({
    name: user?.name || '',
    email: user?.email || '',
    username: user?.username || '',
    phone: user?.phone || '',
  });

  const initial = (user?.name?.[0] || '?').toUpperCase();

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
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
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Failed to upload photo');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    if (!user?.id) return;
    if (!formData.name || !formData.email || !formData.username) {
      Alert.alert('Missing fields', 'Name, email, and username are required.');
      return;
    }
    setLoading(true);
    try {
      await UserService.updateProfile(user.id, formData);
      await refreshUser();
      Alert.alert('Saved', 'Your profile has been updated.', [{ text: 'OK', onPress: () => router.back() }]);
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: palette.background }]}>
      <StatusBar translucent backgroundColor="transparent" barStyle={isDark ? 'light-content' : 'dark-content'} />

      {/* ── Header ── */}
      <View style={[styles.header, { paddingTop: insets.top + 12, borderBottomColor: palette.border }]}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="chevron-down" size={26} color={palette.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: palette.text }]}>Edit Profile</Text>
        <TouchableOpacity
          style={[styles.saveBtn, loading && { opacity: 0.6 }]}
          onPress={handleSave}
          disabled={loading}
          activeOpacity={0.8}>
          {loading ? (
            <ActivityIndicator color="white" size="small" />
          ) : (
            <Text style={styles.saveBtnText}>Save</Text>
          )}
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 80 }}>

          {/* ── Avatar ── */}
          <View style={styles.avatarSection}>
            <TouchableOpacity onPress={pickImage} disabled={uploading} activeOpacity={0.8} style={styles.avatarTouchable}>
              {/* Avatar circle */}
              <View style={[styles.avatarCircle, { backgroundColor: '#005EC418' }]}>
                {user?.avatar ? (
                  <Image source={{ uri: user.avatar }} style={styles.avatarImg} />
                ) : (
                  <Text style={[styles.avatarInitial, { color: '#005EC4' }]}>{initial}</Text>
                )}
                {uploading && (
                  <View style={styles.uploadingOverlay}>
                    <ActivityIndicator color="white" />
                  </View>
                )}
              </View>
              {/* Camera badge */}
              <View style={styles.cameraBadge}>
                <Ionicons name="camera" size={14} color="white" />
              </View>
            </TouchableOpacity>
            <Text style={[styles.changePhotoText, { color: '#005EC4' }]}>Change photo</Text>
          </View>

          {/* ── Fields ── */}
          <View style={styles.fieldsSection}>
            {FIELDS.map((field, i) => {
              const isLast = i === FIELDS.length - 1;
              return (
                <View
                  key={field.key}
                  style={[
                    styles.fieldRow,
                    !isLast && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.border },
                  ]}>
                  <View style={[styles.fieldIconBox, { backgroundColor: '#005EC410' }]}>
                    <Ionicons name={field.icon} size={16} color="#005EC4" />
                  </View>
                  <View style={styles.fieldContent}>
                    <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>{field.label}</Text>
                    <TextInput
                      style={[styles.fieldInput, { color: palette.text }]}
                      value={formData[field.key]}
                      onChangeText={(v) => setFormData((f) => ({ ...f, [field.key]: v }))}
                      placeholder={field.placeholder}
                      placeholderTextColor={palette.textMuted + '80'}
                      keyboardType={field.keyboard || 'default'}
                      autoCapitalize={field.autoCapitalize || 'words'}
                      keyboardAppearance={isDark ? 'dark' : 'light'}
                    />
                  </View>
                </View>
              );
            })}
          </View>

          {/* ── Note ── */}
          <Text style={[styles.note, { color: palette.textMuted }]}>
            Changes will be reflected across your account and visible to school staff.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: { fontFamily: 'Cabinet-Bold', fontSize: 18, letterSpacing: -0.2 },
  saveBtn: { backgroundColor: '#005EC4', borderRadius: 10, paddingHorizontal: 18, paddingVertical: 8, minWidth: 64, alignItems: 'center' },
  saveBtnText: { fontFamily: 'NunitoBold', fontSize: 14, color: 'white' },

  avatarSection: { alignItems: 'center', paddingTop: 32, paddingBottom: 28 },
  avatarTouchable: { position: 'relative' },
  avatarCircle: { width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarImg: { width: '100%', height: '100%' },
  avatarInitial: { fontFamily: 'Cabinet-Black', fontSize: 38 },
  uploadingOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center' },
  cameraBadge: { position: 'absolute', bottom: 2, right: 2, width: 26, height: 26, borderRadius: 13, backgroundColor: '#005EC4', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'white' },
  changePhotoText: { fontFamily: 'NunitoBold', fontSize: 14, marginTop: 10 },

  fieldsSection: { paddingHorizontal: 20 },
  fieldRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, gap: 14 },
  fieldIconBox: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  fieldContent: { flex: 1 },
  fieldLabel: { fontFamily: 'Nunito', fontSize: 11, marginBottom: 3 },
  fieldInput: { fontFamily: 'NunitoSemiBold', fontSize: 15 },

  note: { fontFamily: 'Nunito', fontSize: 12, textAlign: 'center', paddingHorizontal: 32, paddingTop: 24, lineHeight: 18 },
});
