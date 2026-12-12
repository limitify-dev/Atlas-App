import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StatusBar,
  TouchableOpacity,
  TextInput,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { format } from 'date-fns';
import { useTheme } from '@/context/ThemeContext';
import { teacherAcademicsService } from '@/api/services/teacher-academics.service';
import { eventsService, SchoolEventApi } from '@/api/services/events.service';
import { CachedImage as Image } from '@/components/ui/CachedImage';

const CAT_COLORS: Record<string, string> = {
  Academic: '#3B82F6',
  Sports: '#10B981',
  Cultural: '#8B5CF6',
  Admin: '#F59E0B',
};

export default function TeacherHome() {
  const { palette, isDark } = useTheme();
  const router = useRouter();
  const [dateFilter, setDateFilter] = useState('');
  const [studentId, setStudentId] = useState('');
  const [consultationDate, setConsultationDate] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('09:12');
  const [location, setLocation] = useState('School Campus');
  const [submitMessage, setSubmitMessage] = useState<string | null>(null);
  const { data, refetch, isFetching } = useQuery({
    queryKey: ['teacher', 'consultation-slots', dateFilter || 'all'],
    queryFn: () => teacherAcademicsService.getMyConsultationSlots({ limit: 100, date: dateFilter || undefined }),
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
  });

  const slots = data?.items || [];

  const { data: eventsData } = useQuery({
    queryKey: ['teacher', 'upcoming-events'],
    queryFn: async () => (await eventsService.getUpcomingEvents(6)).data ?? [],
  });
  const upcomingEvents: SchoolEventApi[] = Array.isArray(eventsData) ? eventsData : [];
  const createBooking = async () => {
    setSubmitMessage(null);
    try {
      if (!studentId || !consultationDate) {
        setSubmitMessage('Student ID and date are required.');
        return;
      }
      await teacherAcademicsService.createConsultationBooking({
        studentId,
        consultationDate,
        startTime,
        endTime,
        location,
      });
      setSubmitMessage('Consultation slot created.');
      setStudentId('');
      void refetch();
    } catch (error: any) {
      setSubmitMessage(error?.message || 'Failed to create booking.');
    }
  };

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: palette.background }}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <View className="px-6 pb-2 pt-4">
        <Text className="font-header text-2xl" style={{ color: palette.text }}>
          Teacher Portal
        </Text>
        <Text className="font-n-regular text-sm" style={{ color: palette.textMuted }}>
          Academics and consultation schedule
        </Text>
      </View>

      <ScrollView className="flex-1 px-6 pt-4">
        <TouchableOpacity
          onPress={() => router.push('/(app)/(teacher)/attendance' as any)}
          className="mb-4 flex-row items-center gap-3 rounded-2xl p-4"
          style={{ borderWidth: 1, borderColor: palette.border, backgroundColor: palette.card }}>
          <View
            className="h-9 w-9 items-center justify-center rounded-lg"
            style={{ backgroundColor: palette.cardSoft }}>
            <Ionicons name="checkbox-outline" size={18} color={palette.primary} />
          </View>
          <View className="flex-1">
            <Text className="font-n-bold text-sm" style={{ color: palette.text }}>
              Take Attendance
            </Text>
            <Text className="font-n-regular text-xs" style={{ color: palette.textMuted }}>
              In-class attendance for your subjects
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={palette.textMuted} />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => router.push('/(app)/(teacher)/school-entry' as any)}
          className="mb-4 flex-row items-center gap-3 rounded-2xl p-4"
          style={{ borderWidth: 1, borderColor: palette.border, backgroundColor: palette.card }}>
          <View
            className="h-9 w-9 items-center justify-center rounded-lg"
            style={{ backgroundColor: palette.cardSoft }}>
            <Ionicons name="enter-outline" size={18} color={palette.primary} />
          </View>
          <View className="flex-1">
            <Text className="font-n-bold text-sm" style={{ color: palette.text }}>
              Campus Entry
            </Text>
            <Text className="font-n-regular text-xs" style={{ color: palette.textMuted }}>
              Record a student the gate missed today
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={palette.textMuted} />
        </TouchableOpacity>

        <View className="mb-4 flex-row items-center justify-between">
          <Text className="font-n-black text-lg" style={{ color: palette.text }}>
            Consultation Day
          </Text>
          <TouchableOpacity
            className="flex-row items-center rounded-full px-3 py-1.5"
            style={{ backgroundColor: palette.cardSoft }}
            onPress={() => refetch()}>
            <Ionicons name={isFetching ? 'sync' : 'refresh'} size={14} color={palette.primary} />
            <Text className="ml-1 font-n-semibold text-xs" style={{ color: palette.primary }}>
              Refresh
            </Text>
          </TouchableOpacity>
        </View>

        {slots.length === 0 ? (
          <View
            className="rounded-2xl p-5"
            style={{ borderWidth: 1, borderColor: palette.border, backgroundColor: palette.card }}>
            <Text className="font-n-semibold" style={{ color: palette.textMuted }}>
              No consultation slots assigned yet.
            </Text>
          </View>
        ) : (
          slots.map((slot) => (
            <View
              key={slot.id}
              className="mb-3 rounded-2xl p-4"
              style={{ borderWidth: 1, borderColor: palette.border, backgroundColor: palette.card }}>
              <Text className="font-n-bold text-base" style={{ color: palette.text }}>
                {slot.studentName}
              </Text>
              <Text className="font-n-medium text-xs mt-0.5" style={{ color: palette.textMuted }}>
                {slot.section || 'Section'} • Parent: {slot.parentName || 'N/A'}
              </Text>
              <Text className="font-n-semibold text-sm mt-2" style={{ color: palette.primary }}>
                {slot.date} • {slot.startTime} - {slot.endTime}
              </Text>
              <Text className="font-n-regular text-xs mt-1" style={{ color: palette.textMuted }}>
                {slot.location || 'School Campus'}
              </Text>
            </View>
          ))
        )}

        {/* ── Upcoming School Events ── */}
        <View className="mt-6 mb-2">
          <Text className="font-n-black text-lg" style={{ color: palette.text }}>
            Upcoming Events
          </Text>
        </View>
        {upcomingEvents.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 12, paddingBottom: 4 }}>
            {upcomingEvents.map((ev) => {
              const color = CAT_COLORS[ev.category] ?? '#64748B';
              return (
                <View
                  key={ev.id}
                  style={[
                    styles.evCard,
                    { backgroundColor: palette.card, borderColor: palette.border },
                  ]}>
                  <View
                    style={[
                      styles.evLeft,
                      !ev.thumbnailUrl && { backgroundColor: color + '18' },
                    ]}>
                    {ev.thumbnailUrl ? (
                      <>
                        <Image
                          source={{ uri: ev.thumbnailUrl }}
                          style={StyleSheet.absoluteFill}
                          resizeMode="cover"
                        />
                        <View style={styles.evLeftDateChip}>
                          <Text style={styles.evLeftDay}>
                            {format(new Date(ev.eventDate), 'd')}
                          </Text>
                          <Text style={styles.evLeftMonth}>
                            {format(new Date(ev.eventDate), 'MMM').toUpperCase()}
                          </Text>
                        </View>
                      </>
                    ) : (
                      <>
                        <Text style={[styles.evLeftMonthPlain, { color }]}>
                          {format(new Date(ev.eventDate), 'MMM').toUpperCase()}
                        </Text>
                        <Text style={[styles.evLeftDayPlain, { color }]}>
                          {format(new Date(ev.eventDate), 'd')}
                        </Text>
                      </>
                    )}
                  </View>
                  <View style={styles.evBody}>
                    <Text
                      style={[styles.evTitle, { color: palette.text }]}
                      numberOfLines={2}>
                      {ev.title}
                    </Text>
                    {ev.location && (
                      <View style={styles.evLocRow}>
                        <Ionicons
                          name="location-outline"
                          size={11}
                          color={palette.textMuted}
                        />
                        <Text
                          style={[styles.evLoc, { color: palette.textMuted }]}
                          numberOfLines={1}>
                          {ev.location}
                        </Text>
                      </View>
                    )}
                    <View style={[styles.evCatBadge, { backgroundColor: color + '18' }]}>
                      <Text style={[styles.evCatText, { color }]}>{ev.category}</Text>
                    </View>
                  </View>
                </View>
              );
            })}
          </ScrollView>
        ) : (
          <View
            className="rounded-2xl p-4 flex-row items-center"
            style={{ borderWidth: 1, borderColor: palette.border, backgroundColor: palette.card }}>
            <View
              className="h-10 w-10 rounded-full items-center justify-center"
              style={{ backgroundColor: '#8B5CF620' }}>
              <Ionicons name="calendar-outline" size={20} color="#8B5CF6" />
            </View>
            <View className="flex-1 ml-3">
              <Text className="font-n-bold text-sm" style={{ color: palette.text }}>
                No upcoming events
              </Text>
              <Text className="font-n-regular text-xs mt-0.5" style={{ color: palette.textMuted }}>
                School events will appear here when scheduled.
              </Text>
            </View>
          </View>
        )}

        <View
          className="mt-5 rounded-2xl p-4"
          style={{ borderWidth: 1, borderColor: palette.border, backgroundColor: palette.card }}>
          <Text className="font-n-bold text-base mb-3" style={{ color: palette.text }}>
            Manage Consultation Slots
          </Text>
          <TextInput
            placeholder="Filter by date (YYYY-MM-DD)"
            placeholderTextColor={palette.textMuted}
            value={dateFilter}
            onChangeText={setDateFilter}
            className="rounded-xl px-3 py-2 mb-2"
            style={{ borderWidth: 1, borderColor: palette.border, color: palette.text }}
          />
          <TextInput
            placeholder="Student ID"
            placeholderTextColor={palette.textMuted}
            value={studentId}
            onChangeText={setStudentId}
            className="rounded-xl px-3 py-2 mb-2"
            style={{ borderWidth: 1, borderColor: palette.border, color: palette.text }}
          />
          <TextInput
            placeholder="Date (YYYY-MM-DD)"
            placeholderTextColor={palette.textMuted}
            value={consultationDate}
            onChangeText={setConsultationDate}
            className="rounded-xl px-3 py-2 mb-2"
            style={{ borderWidth: 1, borderColor: palette.border, color: palette.text }}
          />
          <View className="flex-row gap-2 mb-2">
            <TextInput
              placeholder="Start HH:mm"
              placeholderTextColor={palette.textMuted}
              value={startTime}
              onChangeText={setStartTime}
              className="rounded-xl px-3 py-2 flex-1"
              style={{ borderWidth: 1, borderColor: palette.border, color: palette.text }}
            />
            <TextInput
              placeholder="End HH:mm"
              placeholderTextColor={palette.textMuted}
              value={endTime}
              onChangeText={setEndTime}
              className="rounded-xl px-3 py-2 flex-1"
              style={{ borderWidth: 1, borderColor: palette.border, color: palette.text }}
            />
          </View>
          <TextInput
            placeholder="Location"
            placeholderTextColor={palette.textMuted}
            value={location}
            onChangeText={setLocation}
            className="rounded-xl px-3 py-2 mb-3"
            style={{ borderWidth: 1, borderColor: palette.border, color: palette.text }}
          />
          <TouchableOpacity
            className="rounded-xl px-4 py-3 items-center"
            style={{ backgroundColor: palette.primary }}
            onPress={createBooking}>
            <Text className="font-n-bold text-sm text-white">Create Slot</Text>
          </TouchableOpacity>
          {!!submitMessage && (
            <Text className="mt-2 text-xs" style={{ color: palette.textMuted }}>
              {submitMessage}
            </Text>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // ── Events strip (mirrors the parent home card) ──
  evCard: {
    width: 300,
    flexDirection: 'row',
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  evLeft: {
    width: 118,
    alignSelf: 'stretch',
    minHeight: 132,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#00000010',
  },
  evLeftDateChip: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    paddingVertical: 4,
    backgroundColor: 'rgba(0,0,0,0.58)',
  },
  evLeftDay: { fontSize: 20, fontFamily: 'NunitoExtraBold', color: '#fff', lineHeight: 23 },
  evLeftMonth: { fontSize: 9.5, fontFamily: 'NunitoBold', color: '#fff', letterSpacing: 0.6 },
  evLeftMonthPlain: { fontSize: 11, fontFamily: 'NunitoBold', letterSpacing: 0.6 },
  evLeftDayPlain: { fontSize: 32, fontFamily: 'NunitoExtraBold', lineHeight: 36 },
  evBody: { flex: 1, padding: 14, justifyContent: 'center', gap: 2 },
  evTitle: { fontSize: 15, fontFamily: 'NunitoBold', lineHeight: 20 },
  evLocRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 5 },
  evLoc: { fontSize: 12, fontFamily: 'Nunito', flex: 1 },
  evCatBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 20,
    marginTop: 8,
  },
  evCatText: { fontSize: 11, fontFamily: 'NunitoBold' },
});
