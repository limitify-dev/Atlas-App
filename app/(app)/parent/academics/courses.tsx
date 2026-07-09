import React from 'react';
import {
  View,
  Text,
  ScrollView,
  StatusBar,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import { useParentChildren } from '@/hooks/useParentChildren';
import { parentService, type ClassroomTeacher, type ClassroomCourse } from '@/api/services/parent.service';
import { useTheme } from '@/context/ThemeContext';

const SUBJECT_ACCENTS = ['#005EC4', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899', '#0EA5E9'];

/* ─── Teacher row ────────────────────────────────────────────── */
function TeacherRow({
  teacher,
  role,
  palette,
}: {
  teacher: ClassroomTeacher;
  role?: string;
  palette: any;
}) {
  const initials = teacher.name
    .split(' ')
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <View style={tr.row}>
      <View style={[tr.avatar, { backgroundColor: palette.primary + '18' }]}>
        <Text style={[tr.avatarTxt, { color: palette.primary }]}>{initials}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[tr.name, { color: palette.text }]}>{teacher.name}</Text>
        <Text style={[tr.role, { color: palette.textMuted }]}>
          {role || teacher.specialization || 'Teacher'}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {!!teacher.phone && (
          <TouchableOpacity
            style={[tr.iconBtn, { backgroundColor: palette.chip }]}
            onPress={() => Linking.openURL(`tel:${teacher.phone}`)}>
            <Ionicons name="call-outline" size={15} color={palette.primary} />
          </TouchableOpacity>
        )}
        {!!teacher.email && (
          <TouchableOpacity
            style={[tr.iconBtn, { backgroundColor: palette.chip }]}
            onPress={() => Linking.openURL(`mailto:${teacher.email}`)}>
            <Ionicons name="mail-outline" size={15} color={palette.primary} />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

/* ─── Subject card ───────────────────────────────────────────── */
function SubjectCard({
  course,
  color,
  palette,
}: {
  course: ClassroomCourse;
  color: string;
  palette: any;
}) {
  return (
    <View style={[sc.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
      <View style={[sc.accentBar, { backgroundColor: color }]} />
      <View style={sc.body}>
        <View style={sc.titleRow}>
          <View style={[sc.iconWrap, { backgroundColor: color + '18' }]}>
            <Ionicons name="book-outline" size={16} color={color} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[sc.title, { color: palette.text }]}>{course.name}</Text>
            {!!course.code && (
              <Text style={[sc.code, { color: palette.textMuted }]}>{course.code}</Text>
            )}
          </View>
        </View>

        <View style={[sc.divider, { backgroundColor: palette.border }]} />

        {course.teachers?.length ? (
          course.teachers.map((teacher) => (
            <TeacherRow key={teacher.id} teacher={teacher} role={`${course.name} Teacher`} palette={palette} />
          ))
        ) : (
          <Text style={[sc.noTeacher, { color: palette.textMuted }]}>No teacher assigned.</Text>
        )}
      </View>
    </View>
  );
}

/* ─── Screen ─────────────────────────────────────────────────── */
export default function CoursesScreen() {
  const { palette, isDark } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { studentId } = useLocalSearchParams<{ studentId?: string }>();
  const { data: children = [] } = useParentChildren();
  const child = children.find((c) => c.id === studentId) ?? children[0] ?? null;

  const { data, isLoading } = useQuery({
    queryKey: ['parent', 'classroom', child?.id],
    queryFn: () => parentService.getMyClassroom(child!.id),
    enabled: !!child?.id,
    staleTime: 300_000,
  });
  const classroom = data?.[0] ?? null;

  const teacherCount =
    (classroom?.classTeacher ? 1 : 0) +
    (classroom?.courses ?? []).reduce((sum, c) => sum + (c.teachers?.length ?? 0), 0);

  return (
    <View style={[styles.root, { backgroundColor: palette.background }]}>
      <StatusBar
        translucent
        backgroundColor="transparent"
        barStyle={isDark ? 'light-content' : 'dark-content'}
      />

      <View
        style={[styles.header, { paddingTop: insets.top + 10, borderBottomColor: palette.border }]}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={10} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={26} color={palette.text} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={[styles.headerTitle, { color: palette.text }]}>Courses & Teachers</Text>
          <Text style={[styles.headerSub, { color: palette.textMuted }]}>
            {classroom?.grade?.name
              ? `${classroom.grade.name}${classroom.section?.name ? ` ${classroom.section.name}` : ''}`
              : child
                ? child.firstName || child.fullName
                : "Your child's classroom"}
          </Text>
        </View>
        <View style={{ width: 36 }} />
      </View>

      {isLoading ? (
        <View style={styles.loader}>
          <ActivityIndicator size="large" color="#005EC4" />
        </View>
      ) : !classroom ? (
        <View style={styles.empty}>
          <View style={[styles.emptyIcon, { backgroundColor: isDark ? '#1F2937' : '#F1F5F9' }]}>
            <Ionicons name="school-outline" size={28} color={palette.textMuted} />
          </View>
          <Text style={[styles.emptyTitle, { color: palette.text }]}>No classroom information</Text>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}>
          {/* Hero banner */}
          <LinearGradient
            colors={isDark ? ['#0f1e3a', '#0B1220'] : ['#EFF6FF', '#F8FAFC']}
            style={styles.heroBanner}>
            <View>
              <Text style={[styles.heroTitle, { color: palette.text }]}>Classroom</Text>
              <Text style={[styles.heroSub, { color: palette.textMuted }]}>
                {classroom.studentName}
              </Text>
            </View>
            <View style={styles.heroStats}>
              <View style={styles.heroStat}>
                <Text style={[styles.heroStatNum, { color: palette.text }]}>
                  {classroom.courses.length}
                </Text>
                <Text style={[styles.heroStatLabel, { color: palette.textMuted }]}>Subjects</Text>
              </View>
              <View style={[styles.heroStatDivider, { backgroundColor: palette.border }]} />
              <View style={styles.heroStat}>
                <Text style={[styles.heroStatNum, { color: palette.text }]}>{teacherCount}</Text>
                <Text style={[styles.heroStatLabel, { color: palette.textMuted }]}>Teachers</Text>
              </View>
            </View>
          </LinearGradient>

          <View style={{ paddingHorizontal: 16, gap: 16, marginTop: 20 }}>
            {/* Class teacher */}
            {classroom.classTeacher && (
              <View>
                <Text style={[styles.sectionLabel, { color: palette.textMuted }]}>Class Teacher</Text>
                <View style={[sc.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
                  <View style={[sc.accentBar, { backgroundColor: '#005EC4' }]} />
                  <View style={sc.body}>
                    <TeacherRow teacher={classroom.classTeacher} role="Class Teacher" palette={palette} />
                  </View>
                </View>
              </View>
            )}

            {/* Subjects */}
            <View>
              <View style={styles.sectionHeaderRow}>
                <Text style={[styles.sectionLabel, { color: palette.textMuted }]}>Subjects</Text>
                <View style={[styles.countPill, { backgroundColor: palette.chip }]}>
                  <Text style={[styles.countTxt, { color: palette.primary }]}>
                    {classroom.courses.length}
                  </Text>
                </View>
              </View>

              {classroom.courses.length === 0 ? (
                <Text style={[styles.emptySub, { color: palette.textMuted }]}>
                  No courses found for this classroom yet.
                </Text>
              ) : (
                <View style={{ gap: 10 }}>
                  {classroom.courses.map((course, i) => (
                    <SubjectCard
                      key={course.subjectId}
                      course={course}
                      color={SUBJECT_ACCENTS[i % SUBJECT_ACCENTS.length]}
                      palette={palette}
                    />
                  ))}
                </View>
              )}
            </View>
          </View>
        </ScrollView>
      )}
    </View>
  );
}

/* ─── Styles ─────────────────────────────────────────────────── */
const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontFamily: 'Cabinet-Bold', fontSize: 20, letterSpacing: -0.3 },
  headerSub: { fontFamily: 'Nunito', fontSize: 12, marginTop: 1 },
  loader: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  heroBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 20,
    padding: 20,
  },
  heroTitle: { fontSize: 18, fontFamily: 'Cabinet-Bold', letterSpacing: -0.3 },
  heroSub: { fontSize: 13, marginTop: 3, fontFamily: 'Nunito' },
  heroStats: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  heroStat: { alignItems: 'center' },
  heroStatNum: { fontSize: 24, fontFamily: 'Cabinet-Black', letterSpacing: -0.5 },
  heroStatLabel: { fontSize: 11, marginTop: 1, fontFamily: 'Nunito' },
  heroStatDivider: { width: 1, height: 28 },

  sectionLabel: {
    fontSize: 11,
    fontFamily: 'MontserratBlack',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    marginBottom: 10,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  countPill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  countTxt: { fontSize: 12, fontFamily: 'NunitoBold' },

  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  emptyIcon: {
    width: 60,
    height: 60,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { fontSize: 15, fontFamily: 'NunitoBold' },
  emptySub: { fontSize: 13, fontFamily: 'Nunito' },
});

const sc = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, flexDirection: 'row', overflow: 'hidden' },
  accentBar: { width: 4 },
  body: { flex: 1, padding: 14 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  title: { fontSize: 15, fontFamily: 'NunitoBold' },
  code: { fontSize: 12, fontFamily: 'Nunito', marginTop: 1 },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: 10 },
  noTeacher: { fontSize: 13, fontFamily: 'Nunito', paddingVertical: 6 },
});

const tr = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, gap: 10 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  avatarTxt: { fontSize: 13, fontFamily: 'NunitoBold' },
  name: { fontSize: 14, fontFamily: 'NunitoSemiBold' },
  role: { fontSize: 12, fontFamily: 'Nunito', marginTop: 1 },
  iconBtn: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});
