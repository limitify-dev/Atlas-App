import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { eventsService } from '@/api/services/events.service';
import { useTheme } from '@/context/ThemeContext';

type Category = 'Academic' | 'Sports' | 'Cultural' | 'Admin';
type Audience = 'ALL' | 'PARENTS' | 'STAFF' | 'TEACHERS';

const CATEGORY_OPTIONS: { value: Category; label: string; icon: keyof typeof Ionicons.glyphMap; color: string }[] = [
  { value: 'Academic', label: 'Academic', icon: 'school-outline', color: '#005EC4' },
  { value: 'Sports', label: 'Sports', icon: 'football-outline', color: '#10B981' },
  { value: 'Cultural', label: 'Cultural', icon: 'color-palette-outline', color: '#F59E0B' },
  { value: 'Admin', label: 'Admin', icon: 'document-text-outline', color: '#8B5CF6' },
];

const AUDIENCE_OPTIONS: { value: Audience; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { value: 'ALL', label: 'Everyone', icon: 'globe-outline' },
  { value: 'PARENTS', label: 'Parents', icon: 'people-outline' },
  { value: 'STAFF', label: 'Staff', icon: 'briefcase-outline' },
  { value: 'TEACHERS', label: 'Teachers', icon: 'book-outline' },
];

export default function ComposeEvent() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { palette, isDark } = useTheme();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [eventDate, setEventDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [time, setTime] = useState('');
  const [location, setLocation] = useState('');
  const [organizer, setOrganizer] = useState('');
  const [category, setCategory] = useState<Category>('Academic');
  const [audience, setAudience] = useState<Audience>('ALL');
  const [posting, setPosting] = useState(false);

  const canPost = title.trim().length > 0 && !posting;

  const handlePost = async () => {
    if (!canPost) return;
    setPosting(true);
    try {
      await eventsService.createEvent({
        title: title.trim(),
        description: description.trim() || undefined,
        eventDate: eventDate.toISOString(),
        time: time.trim() || undefined,
        location: location.trim() || undefined,
        organizer: organizer.trim() || undefined,
        category,
        audience,
      });

      queryClient.invalidateQueries({ predicate: (q) => q.queryKey.includes('events') });

      Alert.alert('Event created', 'Your event has been added to the school calendar.', [
        {
          text: 'OK',
          onPress: () => (router.canGoBack() ? router.back() : router.replace('/(app)/(admin)/events' as any)),
        },
      ]);
    } catch (e: any) {
      Alert.alert("Couldn't create event", e?.message || 'Please try again.');
    } finally {
      setPosting(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.background }}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      <View style={[s.header, { borderBottomColor: palette.border }]}>
        <TouchableOpacity style={s.headerBtn} onPress={() => router.back()}>
          <Ionicons name="close" size={22} color={palette.text} />
        </TouchableOpacity>
        <Text style={[s.headerTitle, { color: palette.text }]}>New Event</Text>
        <TouchableOpacity style={[s.postBtn, { opacity: canPost ? 1 : 0.4 }]} disabled={!canPost} onPress={handlePost}>
          {posting ? <ActivityIndicator size="small" color="white" /> : <Text style={s.postBtnText}>Create</Text>}
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}>
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 60, gap: 22 }} keyboardShouldPersistTaps="handled">
          {/* Title */}
          <View>
            <Text style={[s.label, { color: palette.textMuted }]}>Title</Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="e.g. Annual Sports Day"
              placeholderTextColor={palette.textMuted}
              style={[s.input, { color: palette.text, backgroundColor: palette.cardSoft, borderColor: palette.border }]}
              maxLength={150}
            />
          </View>

          {/* Description */}
          <View>
            <Text style={[s.label, { color: palette.textMuted }]}>Description</Text>
            <TextInput
              value={description}
              onChangeText={setDescription}
              placeholder="What's this event about?"
              placeholderTextColor={palette.textMuted}
              style={[s.input, s.textarea, { color: palette.text, backgroundColor: palette.cardSoft, borderColor: palette.border }]}
              multiline
              textAlignVertical="top"
            />
          </View>

          {/* Date */}
          <View>
            <Text style={[s.label, { color: palette.textMuted }]}>Date</Text>
            <TouchableOpacity
              onPress={() => setShowDatePicker(true)}
              style={[s.input, { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: palette.cardSoft, borderColor: palette.border }]}>
              <Ionicons name="calendar-outline" size={16} color={palette.textMuted} />
              <Text style={{ color: palette.text, fontFamily: 'Nunito', fontSize: 15 }}>
                {format(eventDate, 'EEEE, MMMM d, yyyy')}
              </Text>
            </TouchableOpacity>
            {showDatePicker && (
              <DateTimePicker
                value={eventDate}
                mode="date"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                minimumDate={new Date()}
                onChange={(_, date) => {
                  setShowDatePicker(Platform.OS === 'ios');
                  if (date) setEventDate(date);
                }}
                textColor={isDark ? '#E5E7EB' : '#0F172A'}
              />
            )}
          </View>

          {/* Time */}
          <View>
            <Text style={[s.label, { color: palette.textMuted }]}>Time (optional)</Text>
            <TextInput
              value={time}
              onChangeText={setTime}
              placeholder="e.g. 8:00 AM – 3:00 PM"
              placeholderTextColor={palette.textMuted}
              style={[s.input, { color: palette.text, backgroundColor: palette.cardSoft, borderColor: palette.border }]}
            />
          </View>

          {/* Location */}
          <View>
            <Text style={[s.label, { color: palette.textMuted }]}>Location (optional)</Text>
            <TextInput
              value={location}
              onChangeText={setLocation}
              placeholder="e.g. Main Hall"
              placeholderTextColor={palette.textMuted}
              style={[s.input, { color: palette.text, backgroundColor: palette.cardSoft, borderColor: palette.border }]}
            />
          </View>

          {/* Organizer */}
          <View>
            <Text style={[s.label, { color: palette.textMuted }]}>Organizer (optional)</Text>
            <TextInput
              value={organizer}
              onChangeText={setOrganizer}
              placeholder="e.g. Sports Department"
              placeholderTextColor={palette.textMuted}
              style={[s.input, { color: palette.text, backgroundColor: palette.cardSoft, borderColor: palette.border }]}
            />
          </View>

          {/* Category */}
          <View>
            <Text style={[s.label, { color: palette.textMuted }]}>Category</Text>
            <View style={s.pillRow}>
              {CATEGORY_OPTIONS.map((opt) => {
                const active = category === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    onPress={() => setCategory(opt.value)}
                    activeOpacity={0.78}
                    style={[
                      s.pill,
                      active ? { backgroundColor: opt.color } : { backgroundColor: palette.cardSoft, borderColor: palette.border, borderWidth: 1 },
                    ]}>
                    <Ionicons name={opt.icon} size={13} color={active ? 'white' : palette.textMuted} />
                    <Text style={[s.pillText, { color: active ? 'white' : palette.text }]}>{opt.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Audience */}
          <View>
            <Text style={[s.label, { color: palette.textMuted }]}>Audience</Text>
            <View style={s.pillRow}>
              {AUDIENCE_OPTIONS.map((opt) => {
                const active = audience === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    onPress={() => setAudience(opt.value)}
                    activeOpacity={0.78}
                    style={[
                      s.pill,
                      active ? { backgroundColor: '#005EC4' } : { backgroundColor: palette.cardSoft, borderColor: palette.border, borderWidth: 1 },
                    ]}>
                    <Ionicons name={opt.icon} size={13} color={active ? 'white' : palette.textMuted} />
                    <Text style={[s.pillText, { color: active ? 'white' : palette.text }]}>{opt.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 16, fontWeight: '700', fontFamily: 'Cabinet-Bold' },
  postBtn: {
    backgroundColor: '#005EC4',
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 8,
    minWidth: 72,
    alignItems: 'center',
  },
  postBtnText: { color: 'white', fontSize: 13, fontWeight: '700', fontFamily: 'NunitoBold' },

  label: { fontSize: 11, fontWeight: '700', letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: 8, fontFamily: 'NunitoBold' },
  input: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, fontFamily: 'Nunito' },
  textarea: { minHeight: 100 },

  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9 },
  pillText: { fontSize: 12.5, fontWeight: '700', fontFamily: 'NunitoBold' },
});
