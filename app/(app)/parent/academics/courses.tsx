import React from 'react';
import {
  View,
  Text,
  ScrollView,
  StatusBar,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';

import { useParentChildren } from '@/hooks/useParentChildren';
import { parentService, type ClassroomTeacher } from '@/api/services/parent.service';
import { useTheme } from '@/context/ThemeContext';

function TeacherRow({
  teacher,
  palette,
  role,
}: {
  teacher: ClassroomTeacher;
  palette: any;
  role?: string;
}) {
  const initials = teacher.name
    .split(' ')
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <View className="flex-row items-center py-3">
      <View
        className="mr-3 h-11 w-11 items-center justify-center rounded-2xl"
        style={{
          backgroundColor: palette.primary + '15',
        }}>
        <Text className="font-n-bold text-sm" style={{ color: palette.primary }}>
          {initials}
        </Text>
      </View>

      <View className="flex-1">
        <Text className="font-n-semibold text-sm" style={{ color: palette.text }}>
          {teacher.name}
        </Text>

        <Text className="font-n-medium text-xs" style={{ color: palette.textMuted }}>
          {role || teacher.specialization || 'Teacher'}
        </Text>
      </View>

      <View className="flex-row gap-2">
        {teacher.phone ? (
          <TouchableOpacity
            className="h-9 w-9 items-center justify-center rounded-xl"
            style={{ backgroundColor: palette.chip }}
            onPress={() => Linking.openURL(`tel:${teacher.phone}`)}>
            <Ionicons name="call-outline" size={16} color={palette.primary} />
          </TouchableOpacity>
        ) : null}

        {teacher.email ? (
          <TouchableOpacity
            className="h-9 w-9 items-center justify-center rounded-xl"
            style={{ backgroundColor: palette.chip }}
            onPress={() => Linking.openURL(`mailto:${teacher.email}`)}>
            <Ionicons name="mail-outline" size={16} color={palette.primary} />
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

export default function CoursesScreen() {
  const { palette, isDark } = useTheme();
  const router = useRouter();

  const { data: children = [] } = useParentChildren();

  const [selectedIdx, setSelectedIdx] = React.useState(0);

  const safeIdx = Math.min(selectedIdx, Math.max(0, children.length - 1));

  const child = children[safeIdx] ?? null;

  const { data, isLoading } = useQuery({
    queryKey: ['parent', 'classroom', child?.id],
    queryFn: () => parentService.getMyClassroom(child!.id),
    enabled: !!child?.id,
    staleTime: 300000,
  });

  const classroom = data?.[0] ?? null;

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: palette.background }}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      {/* HEADER */}
      <View
        className="px-5 pb-4 pt-2"
        style={{
          borderBottomWidth: 1,
          borderBottomColor: palette.border,
        }}>
        <View className="flex-row items-center">
          <TouchableOpacity className="mr-3" onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={24} color={palette.text} />
          </TouchableOpacity>

          <View className="flex-1">
            <Text className="font-header text-xl" style={{ color: palette.text }}>
              Courses & Teachers
            </Text>

            <Text className="text-xs" style={{ color: palette.textMuted }}>
              {classroom?.grade?.name
                ? `${classroom.grade.name}${
                    classroom.section?.name ? `${classroom.section.name}` : ''
                  }`
                : "Your child's classroom"}
            </Text>
          </View>
        </View>

        {children.length > 1 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-4">
            {children.map((c, i) => (
              <TouchableOpacity
                key={c.id}
                className="mr-2 rounded-full px-4 py-2"
                style={{
                  backgroundColor: i === safeIdx ? palette.primary : palette.cardSoft,
                }}
                onPress={() => setSelectedIdx(i)}>
                <Text
                  className="font-n-semibold text-xs"
                  style={{
                    color: i === safeIdx ? '#FFFFFF' : palette.text,
                  }}>
                  {c.firstName || c.fullName?.split(' ')[0]}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}
      </View>

      {isLoading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={palette.primary} />
        </View>
      ) : !classroom ? (
        <View className="flex-1 items-center justify-center px-8">
          <Ionicons name="school-outline" size={44} color={palette.textMuted} />

          <Text className="mt-3 font-n-semibold" style={{ color: palette.text }}>
            No classroom information
          </Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{
            padding: 16,
            paddingBottom: 120,
          }}>
          {/* CLASS TEACHER */}
          {classroom.classTeacher && (
            <View
              className="mb-5 rounded-3xl p-5"
              style={{
                backgroundColor: palette.primary,
              }}>
              <View className="mb-4 flex-row items-center">
                <View className="mr-3 h-12 w-12 items-center justify-center rounded-2xl bg-white/20">
                  <Ionicons name="person-outline" size={22} color="#fff" />
                </View>

                <View>
                  <Text className="font-header text-lg text-white">Class Teacher</Text>
                </View>
              </View>

              <TeacherRow
                teacher={classroom.classTeacher}
                palette={{
                  ...palette,
                  text: '#FFFFFF',
                  textMuted: 'rgba(255,255,255,0.75)',
                  chip: 'rgba(255,255,255,0.15)',
                }}
                role="Class Teacher"
              />
            </View>
          )}

          {/* SUBJECT HEADER */}
          <View className="mb-4 flex-row items-center justify-between">
            <Text className="font-header text-lg" style={{ color: palette.text }}>
              Subjects
            </Text>

            <View
              className="rounded-full px-3 py-1.5"
              style={{
                backgroundColor: palette.chip,
              }}>
              <Text className="font-n-bold text-xs" style={{ color: palette.primary }}>
                {classroom.courses.length}
              </Text>
            </View>
          </View>

          {/* SUBJECTS */}
          {classroom.courses.length === 0 ? (
            <Text className="text-sm" style={{ color: palette.textMuted }}>
              No courses found for this classroom yet.
            </Text>
          ) : (
            classroom.courses.map((course) => (
              <View
                key={course.subjectId}
                className="mb-4 overflow-hidden rounded-3xl"
                style={{
                  backgroundColor: palette.card,
                  borderWidth: 1,
                  borderColor: palette.border,
                }}>
                {/* SUBJECT HEADER */}
                <View
                  className="flex-row items-center px-4 py-4"
                  style={{
                    backgroundColor: palette.cardSoft,
                  }}>
                  <View
                    className="h-12 w-12 items-center justify-center rounded-2xl"
                    style={{
                      backgroundColor: palette.primary,
                    }}>
                    <Ionicons name="book-outline" size={20} color="#fff" />
                  </View>

                  <View className="ml-3 flex-1">
                    <Text className="font-header text-base" style={{ color: palette.text }}>
                      {course.name}
                    </Text>

                    {!!course.code && (
                      <Text
                        className="text-xs"
                        style={{
                          color: palette.textMuted,
                        }}>
                        {course.code}
                      </Text>
                    )}
                  </View>
                </View>

                {/* TEACHERS */}
                <View className="px-4 py-2">
                  {course.teachers?.length ? (
                    course.teachers.map((teacher) => (
                      <TeacherRow
                        key={teacher.id}
                        teacher={teacher}
                        palette={palette}
                        role={`${course.name} Teacher`}
                      />
                    ))
                  ) : (
                    <Text
                      className="py-3 text-sm"
                      style={{
                        color: palette.textMuted,
                      }}>
                      No teacher assigned.
                    </Text>
                  )}
                </View>
              </View>
            ))
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
