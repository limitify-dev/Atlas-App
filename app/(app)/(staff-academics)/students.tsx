import React, { useState, useMemo, useCallback, memo } from 'react';
import {
  View,
  Text,
  SectionList,
  FlatList,
  Pressable,
  StatusBar,
  TextInput,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, Stack } from 'expo-router';
import { CachedImage as Image } from '@/components/ui/CachedImage';
import { useStudentsInfinite } from '@/hooks/useStudents';
import { Student } from '@/types/api';
import { useTheme } from '@/context/ThemeContext';

type FilterType = 'all' | 'grade' | 'level';
type ViewMode = 'list' | 'grid' | 'compact';
type GridEntry =
  | { id: string; type: 'header'; title: string; count: number }
  | { id: string; type: 'row'; left: Student; right?: Student };

type Palette = {
  card: string;
  cardSoft: string;
  border: string;
  text: string;
  textMuted: string;
  primary: string;
  chip: string;
  background: string;
};

// A colored accent bar per education level gives a long roster visual rhythm at a glance.
const LEVEL_ACCENTS: Record<string, string> = {
  NURSERY: '#EC4899',
  PRIMARY: '#10B981',
  ORDINARY: '#005EC4',
  ADVANCED: '#8B5CF6',
};
const levelAccent = (level?: string) => LEVEL_ACCENTS[level || ''] || '#94A3B8';

const FilterPill = memo(
  ({
    type,
    active,
    onPress,
    palette,
  }: {
    type: FilterType;
    active: boolean;
    onPress: () => void;
    palette: Palette;
  }) => (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [active && styles.activeElevation, { opacity: pressed ? 0.8 : 1 }]}
      className="h-10 flex-1 flex-row items-center justify-center rounded-full">
      <View
        className="absolute inset-0 rounded-full"
        style={{ backgroundColor: active ? palette.card : 'transparent' }}
      />
      <Text
        className="text-center font-n-black text-[10px] uppercase tracking-[1.5px]"
        style={{ includeFontPadding: false, color: active ? palette.primary : palette.textMuted }}>
        {type}
      </Text>
    </Pressable>
  )
);

const ViewModeBtn = memo(
  ({
    icon,
    active,
    onPress,
    palette,
  }: {
    icon: string;
    active: boolean;
    onPress: () => void;
    palette: Palette;
  }) => (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [active && styles.activeElevation, { opacity: pressed ? 0.8 : 1 }]}
      className="items-center justify-center rounded-full px-3 py-2">
      <View
        className="absolute inset-0 rounded-full"
        style={{ backgroundColor: active ? palette.card : 'transparent' }}
      />
      <Ionicons name={icon as any} size={18} color={active ? palette.primary : palette.textMuted} />
    </Pressable>
  )
);

const StudentItem = memo(
  ({
    student,
    viewMode,
    onPress,
    palette,
    isFirst,
    isLast,
  }: {
    student: Student;
    viewMode: ViewMode;
    onPress: (s: Student) => void;
    palette: Palette;
    isFirst?: boolean;
    isLast?: boolean;
  }) => {
    const isGrid = viewMode === 'grid';
    const avatarUri = student.photoUrl || null;

    if (isGrid) {
      return (
        <Pressable
          onPress={() => onPress(student)}
          style={styles.gridCard}
          className="mb-4 rounded-[28px] p-3">
          <View
            className="absolute inset-0 rounded-[28px]"
            style={{ borderWidth: 1, borderColor: palette.border, backgroundColor: palette.card }}
          />
          {avatarUri ? (
            <Image
              source={{ uri: avatarUri }}
              className="mb-3 h-28 w-full rounded-2xl"
              style={{ backgroundColor: palette.cardSoft }}
            />
          ) : (
            <View
              className="mb-3 h-28 w-full items-center justify-center rounded-2xl"
              style={{ backgroundColor: palette.cardSoft }}>
              <Ionicons name="person" size={48} color={palette.textMuted} />
            </View>
          )}
          <View className="px-1">
            <Text
              className="font-n-semibold text-sm"
              style={{ color: palette.text }}
              numberOfLines={1}>
              {student.fullName}
            </Text>
            <View className="mt-1 flex-row items-center">
              <View className="rounded px-1.5 py-0.5" style={{ backgroundColor: palette.chip }}>
                <Text className="font-n-black text-[9px]" style={{ color: palette.primary }}>
                  {student.grade.code} {student.section.name}
                </Text>
              </View>
              <Text
                className="ml-2 font-n-bold text-[9px] uppercase tracking-tight"
                style={{ color: palette.textMuted }}>
                {student.grade.educationLevel}
              </Text>
            </View>
          </View>
        </Pressable>
      );
    }

    return (
      <Pressable
        onPress={() => onPress(student)}
        style={[
          styles.rowItem,
          { backgroundColor: palette.card, borderColor: palette.border },
          isFirst && styles.rowItemFirst,
          isLast
            ? styles.rowItemLast
            : { borderBottomWidth: StyleSheet.hairlineWidth },
        ]}>
        <View
          style={[
            styles.rowAccent,
            { backgroundColor: levelAccent(student.grade.educationLevel) },
          ]}
        />
        {avatarUri ? (
          <Image source={{ uri: avatarUri }} style={[styles.rowAvatar, { backgroundColor: palette.cardSoft }]} />
        ) : (
          <View style={[styles.rowAvatar, { backgroundColor: palette.cardSoft, alignItems: 'center', justifyContent: 'center' }]}>
            <Ionicons name="person" size={18} color={palette.textMuted} />
          </View>
        )}
        <View style={styles.rowInfo}>
          <Text style={[styles.rowName, { color: palette.text }]} numberOfLines={1}>
            {student.fullName}
          </Text>
          <Text style={[styles.rowMeta, { color: palette.textMuted }]} numberOfLines={1}>
            {student.grade.code} {student.section.name} • {student.grade.educationLevel}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={14} color={palette.textMuted} />
      </Pressable>
    );
  }
);

const LoadingFooter = memo(({ palette }: { palette: Palette }) => (
  <View className="items-center py-4">
    <ActivityIndicator size="small" color={palette.primary} />
    <Text className="mt-2 text-xs" style={{ color: palette.textMuted }}>
      Loading more...
    </Text>
  </View>
));

export default function Students() {
  const { palette, isDark } = useTheme();
  const [filter, setFilter] = useState<FilterType>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [searchQuery, setSearchQuery] = useState('');

  const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } = useStudentsInfinite({
    limit: 30,
  });

  const students = useMemo(() => {
    return data?.pages.flatMap((page) => page.data) ?? [];
  }, [data?.pages]);

  const handleFilter = useCallback((type: FilterType) => setFilter(type), []);
  const handleViewMode = useCallback((mode: ViewMode) => setViewMode(mode), []);

  const onStudentPress = useCallback((student: Student) => {
    router.push({
      pathname: '/(staff-modal)/student-detail',
      params: { student: JSON.stringify(student) },
    });
  }, []);

  const handleLoadMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const filteredStudents = useMemo(() => {
    return students.filter(
      (s: Student) =>
        (s.fullName?.toLowerCase() ?? '').includes(searchQuery.toLowerCase()) ||
        (s.studentId?.toLowerCase() ?? '').includes(searchQuery.toLowerCase()) ||
        (s.section?.name?.toLowerCase() ?? '').includes(searchQuery.toLowerCase())
    );
  }, [students, searchQuery]);

  const groupedData = useMemo(() => {
    if (filter === 'all') {
      return [{ title: 'All Students', data: filteredStudents }];
    }

    const groups: Record<string, Student[]> = {};
    filteredStudents.forEach((s: Student) => {
      const key = filter === 'grade' ? s.grade.name : s.grade.educationLevel;
      if (!groups[key]) {
        groups[key] = [];
      }
      groups[key].push(s);
    });

    return Object.keys(groups)
      .sort()
      .map((key) => ({ title: key, data: groups[key] }));
  }, [filteredStudents, filter]);

  const gridEntries = useMemo(() => {
    const entries: GridEntry[] = [];

    const toRows = (studentsList: Student[]) => {
      for (let i = 0; i < studentsList.length; i += 2) {
        entries.push({
          id: `row-${studentsList[i]?.id ?? i}-${studentsList[i + 1]?.id ?? 'empty'}`,
          type: 'row',
          left: studentsList[i],
          right: studentsList[i + 1],
        });
      }
    };

    if (filter === 'all') {
      toRows(filteredStudents);
      return entries;
    }

    groupedData.forEach((group) => {
      entries.push({
        id: `header-${group.title}`,
        type: 'header',
        title: group.title,
        count: group.data.length,
      });
      toRows(group.data);
    });

    return entries;
  }, [filter, filteredStudents, groupedData]);

  return (
    <SafeAreaView
      className="flex-1"
      style={{ backgroundColor: palette.background }}
      edges={['top']}>
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      <View className="px-6">
        <View className="flex-row items-end justify-between">
          <View>
            <Text style={{ fontFamily: 'Cabinet-Bold', fontSize: 24, letterSpacing: -0.5, color: palette.text }}>
              Students
            </Text>
          </View>
          <View
            className="flex-row rounded-full p-1"
            style={{ backgroundColor: palette.cardSoft }}>
            <ViewModeBtn
              icon="list"
              active={viewMode === 'list'}
              palette={palette as Palette}
              onPress={() => handleViewMode('list')}
            />
            <ViewModeBtn
              icon="grid"
              active={viewMode === 'grid'}
              palette={palette as Palette}
              onPress={() => handleViewMode('grid')}
            />
          </View>
        </View>

        <View
          className="rounded-2xl border p-2 my-2"
          style={{ borderColor: palette.border, backgroundColor: palette.card }}>
          <View className="flex-row items-center px-4 py-3">
            <Ionicons name="search" size={18} color={palette.textMuted} />
            <TextInput
              placeholder="Search student..."
              className="ml-3 flex-1 font-normal"
              style={{ color: palette.text }}
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholderTextColor={palette.textMuted}
            />
          </View>
          <View
            className="mt-1 h-12 flex-row items-center rounded-full p-1"
            style={{ backgroundColor: palette.cardSoft }}>
            <FilterPill
              type="all"
              active={filter === 'all'}
              palette={palette as Palette}
              onPress={() => handleFilter('all')}
            />
            <FilterPill
              type="grade"
              active={filter === 'grade'}
              palette={palette as Palette}
              onPress={() => handleFilter('grade')}
            />
            <FilterPill
              type="level"
              active={filter === 'level'}
              palette={palette as Palette}
              onPress={() => handleFilter('level')}
            />
          </View>
        </View>
      </View>

      {isLoading ? (
        <View className="flex-1 items-center justify-center gap-4">
          <Text style={{ color: palette.textMuted }}>Loading students...</Text>
          <ActivityIndicator size={'large'} color={palette.primary} />
        </View>
      ) : viewMode === 'grid' ? (
        <FlatList
          key="grid"
          data={gridEntries}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingBottom: 120, paddingTop: 10, paddingHorizontal: 16 }}
          showsVerticalScrollIndicator={false}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.5}
          maxToRenderPerBatch={10}
          windowSize={10}
          removeClippedSubviews={true}
          initialNumToRender={10}
          ListFooterComponent={
            isFetchingNextPage ? <LoadingFooter palette={palette as Palette} /> : null
          }
          ListEmptyComponent={
            <View className="items-center justify-center py-20">
              <Ionicons name="search-outline" size={64} color={palette.border} />
              <Text className="mt-4 text-base" style={{ color: palette.textMuted }}>
                No students found
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            if (item.type === 'header') {
              return (
                <View className="mb-4 pt-4">
                  <View className="flex-row items-center">
                    <Text
                      className="font-n-black text-[10px] uppercase tracking-[2.5px]"
                      style={{ color: palette.textMuted }}>
                      {item.title} ({item.count})
                    </Text>
                    <View
                      className="ml-4 h-[1px] flex-1"
                      style={{ backgroundColor: palette.border }}
                    />
                  </View>
                </View>
              );
            }

            return (
              <View className="flex-row justify-between">
                <StudentItem
                  student={item.left}
                  viewMode={viewMode}
                  palette={palette as Palette}
                  onPress={onStudentPress}
                />
                {item.right ? (
                  <StudentItem
                    student={item.right}
                    viewMode={viewMode}
                    palette={palette as Palette}
                    onPress={onStudentPress}
                  />
                ) : (
                  <View style={styles.gridCard} />
                )}
              </View>
            );
          }}
        />
      ) : (
        <SectionList
          key="list"
          sections={groupedData}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingBottom: 120, paddingTop: 10 }}
          showsVerticalScrollIndicator={false}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.5}
          stickySectionHeadersEnabled={false}
          maxToRenderPerBatch={15}
          windowSize={10}
          removeClippedSubviews={true}
          initialNumToRender={15}
          ListFooterComponent={
            isFetchingNextPage ? <LoadingFooter palette={palette as Palette} /> : null
          }
          ListEmptyComponent={
            <View className="items-center justify-center py-20">
              <Ionicons name="search-outline" size={64} color={palette.border} />
              <Text className="mt-4 text-base" style={{ color: palette.textMuted }}>
                No students found
              </Text>
            </View>
          }
          renderSectionHeader={({ section }) => (
            <View className="mb-4 px-6 pt-4">
              <View className="flex-row items-center">
                <Text
                  className="font-n-black text-[10px] uppercase tracking-[2.5px]"
                  style={{ color: palette.textMuted }}>
                  {section.title} ({section.data.length})
                </Text>
                <View className="ml-4 h-[1px] flex-1" style={{ backgroundColor: palette.border }} />
              </View>
            </View>
          )}
          renderItem={({ item: student, index, section }) => (
            <View className="px-6">
              <StudentItem
                student={student}
                viewMode={viewMode}
                palette={palette as Palette}
                onPress={onStudentPress}
                isFirst={index === 0}
                isLast={index === section.data.length - 1}
              />
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  activeElevation: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  gridCard: {
    width: '48.5%',
  },

  // Clean row table — contiguous rows within a section share one border
  // and are hairline-divided, joining into a single card instead of each
  // student getting its own separate box.
  rowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 10,
    borderLeftWidth: 1,
    borderRightWidth: 1,
  },
  rowItemFirst: { borderTopWidth: 1, borderTopLeftRadius: 18, borderTopRightRadius: 18 },
  rowItemLast: { borderBottomWidth: 1, borderBottomLeftRadius: 18, borderBottomRightRadius: 18 },
  rowAccent: { width: 3, alignSelf: 'stretch', borderRadius: 2 },
  rowAvatar: { width: 38, height: 38, borderRadius: 11, overflow: 'hidden', flexShrink: 0 },
  rowInfo: { flex: 1 },
  rowName: { fontSize: 14, fontWeight: '700', fontFamily: 'NunitoBold' },
  rowMeta: {
    fontSize: 10,
    fontFamily: 'NunitoBold',
    marginTop: 1,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
});
