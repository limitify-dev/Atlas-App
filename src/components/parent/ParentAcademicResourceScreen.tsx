import React, { useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  StatusBar,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { format } from 'date-fns';
import { AcademicResourceItem } from '@/api/services/academics.service';
import { useTheme } from '@/context/ThemeContext';
import { useParentChildren } from '@/hooks/useParentChildren';

type Props = {
  title: string;
  subtitle: string;
  queryKey: string;
  icon: keyof typeof Ionicons.glyphMap;
  fetcher: (filters?: { studentId?: string; term?: string }) => Promise<AcademicResourceItem[]>;
  emptyTitle: string;
  emptyDescription: string;
};

const formatDate = (value: unknown) => {
  if (!value || typeof value !== 'string') return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return format(date, 'dd MMM yyyy');
};

const pickTitle = (item: AcademicResourceItem) =>
  (item.title || item.name || item.subject || 'Untitled') as string;

const pickDescription = (item: AcademicResourceItem) =>
  (item.description || item.content || item.details || '') as string;

const pickMetaLeft = (item: AcademicResourceItem) =>
  (item.examDate || item.date || item.dueDate || item.term || '') as string;

const pickMetaRight = (item: AcademicResourceItem) => {
  if (item.grade) return String(item.grade);
  if (typeof item.score === 'number') return `Score ${item.score}`;
  if (typeof item.points === 'number') return `${item.points} pts`;
  if (item.status) return String(item.status);
  return '';
};

export function ParentAcademicResourceScreen({
  title,
  subtitle,
  queryKey,
  icon,
  fetcher,
  emptyTitle,
  emptyDescription,
}: Props) {
  const { palette, isDark } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: children = [] } = useParentChildren();
  const [selectedStudentId, setSelectedStudentId] = React.useState<string | undefined>(undefined);
  const [selectedTerm, setSelectedTerm] = React.useState<string | undefined>(undefined);

  const terms = ['Term 1', 'Term 2', 'Term 3'];

  const { data, isLoading, isRefetching } = useQuery({
    queryKey: ['parent', 'academics', queryKey, selectedStudentId || 'all', selectedTerm || 'all'],
    queryFn: () => fetcher({ studentId: selectedStudentId, term: selectedTerm }),
    refetchInterval: 30000,
  });

  const rows = useMemo(() => (Array.isArray(data) ? data : []), [data]);

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: palette.background }}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <View className="px-5 pb-3 pt-2" style={{ borderBottomWidth: 1, borderBottomColor: palette.border }}>
        <View className="flex-row items-center">
          <TouchableOpacity className="mr-3" onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={24} color={palette.text} />
          </TouchableOpacity>
          <View className="flex-1">
            <Text className="font-header text-xl" style={{ color: palette.text }}>{title}</Text>
            <Text className="text-xs" style={{ color: palette.textMuted }}>{subtitle}</Text>
          </View>
        </View>
        {children.length > 0 && (
          <View className="mt-3 flex-row flex-wrap gap-2">
            <TouchableOpacity
              className="rounded-full px-3 py-1.5"
              style={{
                backgroundColor: !selectedStudentId ? palette.primary : palette.cardSoft,
              }}
              onPress={() => setSelectedStudentId(undefined)}>
              <Text
                className="text-xs font-n-semibold"
                style={{ color: !selectedStudentId ? '#ffffff' : palette.text }}>
                All Children
              </Text>
            </TouchableOpacity>
            {children.map((child) => (
              <TouchableOpacity
                key={child.id}
                className="rounded-full px-3 py-1.5"
                style={{
                  backgroundColor:
                    selectedStudentId === child.id ? palette.primary : palette.cardSoft,
                }}
                onPress={() => setSelectedStudentId(child.id)}>
                <Text
                  className="text-xs font-n-semibold"
                  style={{
                    color: selectedStudentId === child.id ? '#ffffff' : palette.text,
                  }}>
                  {child.firstName}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
        <View className="mt-2 flex-row flex-wrap gap-2">
          <TouchableOpacity
            className="rounded-full px-3 py-1.5"
            style={{ backgroundColor: !selectedTerm ? palette.primary : palette.cardSoft }}
            onPress={() => setSelectedTerm(undefined)}>
            <Text className="text-xs font-n-semibold" style={{ color: !selectedTerm ? '#fff' : palette.text }}>
              All Terms
            </Text>
          </TouchableOpacity>
          {terms.map((term) => (
            <TouchableOpacity
              key={term}
              className="rounded-full px-3 py-1.5"
              style={{
                backgroundColor: selectedTerm === term ? palette.primary : palette.cardSoft,
              }}
              onPress={() => setSelectedTerm(term)}>
              <Text
                className="text-xs font-n-semibold"
                style={{ color: selectedTerm === term ? '#fff' : palette.text }}>
                {term}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {isLoading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={palette.primary} />
        </View>
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(item, idx) => String(item.id || `${queryKey}-${idx}`)}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() =>
                queryClient.invalidateQueries({ queryKey: ['parent', 'academics', queryKey] })
              }
            />
          }
          contentContainerStyle={{ padding: 16, paddingBottom: 120 }}
          renderItem={({ item }) => (
            <View
              className="mb-3 rounded-2xl p-4"
              style={{ borderWidth: 1, borderColor: palette.border, backgroundColor: palette.card }}>
              <View className="mb-2 flex-row items-center">
                <View className="mr-3 h-10 w-10 items-center justify-center rounded-xl" style={{ backgroundColor: palette.chip }}>
                  <Ionicons name={icon} size={18} color={palette.primary} />
                </View>
                <View className="flex-1">
                  <Text className="font-n-bold text-sm" style={{ color: palette.text }}>{pickTitle(item)}</Text>
                  {!!item.studentName && (
                    <Text className="text-xs" style={{ color: palette.textMuted }}>{String(item.studentName)}</Text>
                  )}
                </View>
              </View>

              {!!pickDescription(item) && (
                <Text className="font-n-regular text-sm" style={{ color: palette.textMuted }}>
                  {pickDescription(item)}
                </Text>
              )}

              {(pickMetaLeft(item) || pickMetaRight(item)) && (
                <View className="mt-3 flex-row items-center justify-between">
                  <Text className="text-xs" style={{ color: palette.textMuted }}>{formatDate(pickMetaLeft(item))}</Text>
                  <Text className="text-xs uppercase" style={{ color: palette.textMuted }}>{pickMetaRight(item)}</Text>
                </View>
              )}

              {/* Open the attached PDF (e.g. a published report card) */}
              {!!(item as { fileUrl?: string }).fileUrl && (
                <TouchableOpacity
                  className="mt-3 flex-row items-center justify-center rounded-xl py-2.5"
                  style={{ backgroundColor: palette.primary + '14' }}
                  onPress={() => Linking.openURL((item as { fileUrl?: string }).fileUrl!)}>
                  <Ionicons name="document-text-outline" size={16} color={palette.primary} />
                  <Text className="ml-2 font-n-bold text-sm" style={{ color: palette.primary }}>
                    Open PDF
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}
          ListEmptyComponent={
            <View className="items-center pt-16">
              <Ionicons name="folder-open-outline" size={42} color={palette.textMuted} />
              <Text className="mt-3 font-n-semibold" style={{ color: palette.text }}>{emptyTitle}</Text>
              <Text className="mt-1 px-8 text-center text-xs" style={{ color: palette.textMuted }}>
                {emptyDescription}
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}
