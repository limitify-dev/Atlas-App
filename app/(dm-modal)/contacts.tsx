import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StatusBar,
  ActivityIndicator,
  TextInput,
  SectionList,
  FlatList,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons, Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { chatService, Contact } from '@/api/services/chat.service';
import { getDisplayRole } from '@/lib/formatRole';
import { AttendanceService } from '@/api/services/attendance.service';
import { Classroom } from '@/types/api';
import { useAuth } from '@/context/AuthContext';
import { CachedImage as Image } from '@/components/ui/CachedImage';
import { useTheme } from '@/context/ThemeContext';

const ROLE_LABELS: Record<string, string> = {
  ADMIN: 'Administration',
  DOS: 'Director of Studies',
  DM: 'Discipline Master',
  TEACHER: 'Teachers',
  PARENT: 'Parents',
};

const ROLE_ORDER = ['ADMIN', 'DOS', 'DM', 'TEACHER', 'PARENT'];

type ComposeMode = 'direct' | 'classroom';
type ClassroomGroupOption = { id: string; code: string; title: string; subtitle: string };

export default function ContactsScreen() {
  const { palette, isDark } = useTheme();
  const router = useRouter();
  const { session } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [mode, setMode] = useState<ComposeMode>('direct');
  const [creatingSectionId, setCreatingSectionId] = useState<string | null>(null);
  const [selectedClassroom, setSelectedClassroom] = useState<ClassroomGroupOption | null>(null);

  const allowClassroomGroups = ['SUPER_ADMIN', 'ADMIN', 'DOS', 'DM', 'TEACHER'].includes(
    session?.user?.role || '',
  );

  const { data: contacts = [], isLoading: contactsLoading } = useQuery({
    queryKey: ['contacts'],
    queryFn: async () => {
      const res = await chatService.getContacts();
      return res.data;
    },
  });

  const { data: classrooms = [], isLoading: classroomsLoading } = useQuery({
    queryKey: ['classrooms', 'for-group-creation'],
    queryFn: async () => AttendanceService.getStudentsByClassroom(),
    enabled: allowClassroomGroups,
    staleTime: 60000,
  });

  const sections = useMemo(() => {
    const filtered = contacts.filter((c: Contact) =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase()),
    );

    const grouped = new Map<string, Contact[]>();
    for (const contact of filtered) {
      const role = contact.role || 'OTHER';
      if (!grouped.has(role)) {
        grouped.set(role, []);
      }
      grouped.get(role)!.push(contact);
    }

    return ROLE_ORDER.filter((role) => grouped.has(role)).map((role) => ({
      title: ROLE_LABELS[role] || role,
      data: grouped.get(role)!,
    }));
  }, [contacts, searchQuery]);

  const classroomGroups = useMemo(() => {
    const deduped = new Map<string, Classroom>();

    classrooms.forEach((classroom) => {
      deduped.set(classroom.section.id, classroom);
    });

    const query = searchQuery.toLowerCase();

    return Array.from(deduped.values())
      .map((classroom) => {
        const gradeName = classroom.section.grade.name || '';
        const sectionName = (classroom.section.name || '').replace(/\s+/g, '');
        const code = sectionName;
        return {
          id: classroom.section.id,
          code,
          title: `${code} Parents`,
          subtitle: `${classroom.students.length} students in ${gradeName} ${sectionName}`,
        };
      })
      .filter(
        (item) =>
          item.title.toLowerCase().includes(query) || item.subtitle.toLowerCase().includes(query),
      )
      .sort((a, b) => a.code.localeCompare(b.code));
  }, [classrooms, searchQuery]);

  const handleSelectContact = async (contact: Contact) => {
    try {
      const res = await chatService.getOrCreateConversation(contact.id);
      const conversation = res.data;

      router.replace({
        pathname: '/(dm-modal)/chat',
        params: {
          conversationId: conversation.id,
          participantName: contact.name,
          participantAvatar: contact.avatar || '',
          displayRole: getDisplayRole(contact),
        },
      } as any);
    } catch (error) {
      console.error('Failed to create conversation:', error);
      Alert.alert('Error', 'Unable to open this chat right now.');
    }
  };

  const handleCreateSectionGroup = async (sectionId: string, fallbackTitle: string) => {
    try {
      setCreatingSectionId(sectionId);
      const res = await chatService.createSectionGroup(sectionId);
      const group = res.data;

      router.replace({
        pathname: '/(dm-modal)/chat',
        params: {
          conversationId: group.id,
          participantName: group.name || fallbackTitle,
          participantAvatar: group.avatar || '',
          displayRole: 'Group',
          conversationType: 'GROUP',
          isReadOnly: group.isReadOnly ? '1' : '0',
          myRole: 'ADMIN',
        },
      } as any);
    } catch (error: any) {
      console.error('Failed to create section group:', error);
      Alert.alert('Error', error?.message || 'Unable to create classroom parent group.');
    } finally {
      setCreatingSectionId(null);
    }
  };

  const renderContact = ({ item }: { item: Contact }) => (
    <TouchableOpacity
      className="flex-row items-center px-5 py-3.5"
      activeOpacity={0.7}
      onPress={() => handleSelectContact(item)}>
      <View
        className="mr-3 h-11 w-11 items-center justify-center overflow-hidden rounded-full"
        style={{ backgroundColor: isDark ? '#1F2937' : palette.primary }}>
        {item.avatar ? (
          <Image
            source={{ uri: item.avatar }}
            style={{ width: '100%', height: '100%' }}
            resizeMode="cover"
          />
        ) : (
          <Ionicons name="person-outline" size={18} color={isDark ? '#9CA3AF' : '#FFFFFF'} />
        )}
      </View>
      <View className="flex-1">
        <Text className="font-n-semibold text-[15px]" style={{ color: palette.text }}>{item.name}</Text>
        <Text className="font-n-regular mt-0.5 text-xs capitalize" style={{ color: palette.textMuted }}>
          {getDisplayRole(item)}
        </Text>
      </View>
      <Feather name="message-circle" size={20} color={palette.textMuted} />
    </TouchableOpacity>
  );

  const renderSectionHeader = ({ section: { title } }: { section: { title: string } }) => (
    <View className="px-5 py-2" style={{ backgroundColor: palette.cardSoft }}>
      <Text className="font-n-bold text-xs uppercase tracking-wider" style={{ color: palette.textMuted }}>{title}</Text>
    </View>
  );

  const renderClassroomItem = ({ item }: { item: ClassroomGroupOption }) => {
    const isCreating = creatingSectionId === item.id;
    const isSelected = selectedClassroom?.id === item.id;

    return (
      <TouchableOpacity
        className={`mx-5 mb-3 rounded-2xl border p-4 ${
          isSelected ? 'border-main' : ''
        }`}
        style={{
          borderColor: isSelected ? palette.primary : palette.border,
          backgroundColor: isSelected ? (isDark ? '#0F1D42' : '#EFF6FF') : palette.card,
        }}
        disabled={isCreating}
        onPress={() => setSelectedClassroom(item)}>
        <View className="flex-row items-center justify-between">
          <View className="flex-1 pr-3">
            <Text className="font-n-bold text-base" style={{ color: palette.text }}>{item.title}</Text>
            <Text className="font-n-regular mt-1 text-xs" style={{ color: palette.textMuted }}>{item.subtitle}</Text>
          </View>
          {isCreating ? (
            <ActivityIndicator size="small" color="#005ec4" />
          ) : isSelected ? (
            <Ionicons name="checkmark-circle" size={24} color="#005ec4" />
          ) : (
            <MaterialCommunityIcons name="account-group-outline" size={24} color="#005ec4" />
          )}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <SafeAreaView className="flex-1" style={{ backgroundColor: palette.background }} edges={['top']}>
        <View
          className="flex-row items-center px-4 py-3"
          style={{ borderBottomWidth: 1, borderBottomColor: palette.border, backgroundColor: palette.card }}>
          <TouchableOpacity onPress={() => router.back()} className="mr-3 p-1">
            <Ionicons name="arrow-back" size={24} color={palette.text} />
          </TouchableOpacity>
          <Text className="font-n-bold text-lg" style={{ color: palette.text }}>New Message</Text>
        </View>

        <View className="px-5 py-3">
          {allowClassroomGroups && (
            <View className="mb-3 flex-row rounded-xl p-1" style={{ backgroundColor: palette.cardSoft }}>
              <TouchableOpacity
                className="flex-1 rounded-lg py-2"
                style={{ backgroundColor: mode === 'direct' ? palette.card : 'transparent' }}
                onPress={() => {
                  setMode('direct');
                  setSelectedClassroom(null);
                }}>
                <Text className={`text-center text-xs font-semibold ${mode === 'direct' ? 'text-main' : 'text-gray-500'}`}>
                  Direct
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                className="flex-1 rounded-lg py-2"
                style={{ backgroundColor: mode === 'classroom' ? palette.card : 'transparent' }}
                onPress={() => {
                  setMode('classroom');
                }}>
                <Text className={`text-center text-xs font-semibold ${mode === 'classroom' ? 'text-main' : 'text-gray-500'}`}>
                  Classroom Groups
                </Text>
              </TouchableOpacity>
            </View>
          )}

          <View className="flex-row items-center rounded-xl px-4 py-2.5" style={{ backgroundColor: palette.cardSoft }}>
            <Feather name="search" size={18} color={palette.textMuted} />
            <TextInput
              className="font-n-regular ml-2 flex-1 text-sm"
              style={{ color: palette.text }}
              placeholder={mode === 'classroom' ? 'Search classrooms...' : 'Search contacts...'}
              placeholderTextColor={palette.textMuted}
              keyboardAppearance={isDark ? 'dark' : 'light'}
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoFocus
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={18} color={palette.textMuted} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {mode === 'classroom' && allowClassroomGroups ? (
          classroomsLoading ? (
            <View className="flex-1 items-center justify-center">
              <ActivityIndicator size="large" color={palette.primary} />
            </View>
          ) : classroomGroups.length === 0 ? (
            <View className="flex-1 items-center justify-center px-8">
              <View className="mb-4 h-20 w-20 items-center justify-center rounded-full" style={{ backgroundColor: palette.cardSoft }}>
                <MaterialCommunityIcons name="google-classroom" size={34} color={palette.textMuted} />
              </View>
              <Text className="mb-2 text-center font-n-bold text-lg" style={{ color: palette.text }}>
                No classrooms available
              </Text>
              <Text className="font-n-regular text-center text-sm" style={{ color: palette.textMuted }}>
                Classroom sections will appear here to create parent groups.
              </Text>
            </View>
          ) : (
            <FlatList
              data={classroomGroups}
              keyExtractor={(item) => item.id}
              renderItem={renderClassroomItem}
              contentContainerStyle={{ paddingBottom: 20 }}
              ListHeaderComponent={
                selectedClassroom ? (
                  <View
                    className="mx-5 mb-3 rounded-2xl p-4"
                    style={{ borderWidth: 1, borderColor: palette.primary, backgroundColor: isDark ? '#0F1D42' : '#EFF6FF' }}>
                    <Text className="font-n-bold text-sm" style={{ color: palette.text }}>
                      Selected: {selectedClassroom.title}
                    </Text>
                    <Text className="font-n-regular mt-1 text-xs" style={{ color: palette.textMuted }}>
                      All parents with students in {selectedClassroom.code} will be selected automatically.
                    </Text>
                    <TouchableOpacity
                      className="mt-3 self-start rounded-lg bg-main px-4 py-2"
                      disabled={creatingSectionId === selectedClassroom.id}
                      onPress={() =>
                        handleCreateSectionGroup(selectedClassroom.id, selectedClassroom.title)
                      }>
                      <Text className="font-n-bold text-xs uppercase text-white">
                        {creatingSectionId === selectedClassroom.id
                          ? 'Creating...'
                          : 'Create Parents Group'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View className="mx-5 mb-2 rounded-xl p-3" style={{ backgroundColor: palette.cardSoft }}>
                    <Text className="font-n-medium text-xs" style={{ color: palette.textMuted }}>
                      Select a classroom to auto-select all parents in that class.
                    </Text>
                  </View>
                )
              }
            />
          )
        ) : contactsLoading ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator size="large" color={palette.primary} />
          </View>
        ) : sections.length === 0 ? (
          <View className="flex-1 items-center justify-center px-8">
            <View className="mb-4 h-20 w-20 items-center justify-center rounded-full" style={{ backgroundColor: palette.cardSoft }}>
              <Feather name="users" size={36} color={palette.textMuted} />
            </View>
            <Text className="mb-2 text-center font-n-bold text-lg" style={{ color: palette.text }}>
              {searchQuery ? 'No contacts found' : 'No contacts available'}
            </Text>
            <Text className="font-n-regular text-center text-sm" style={{ color: palette.textMuted }}>
              {searchQuery ? 'Try a different search term' : 'Contacts will appear based on your role'}
            </Text>
          </View>
        ) : (
          <SectionList
            sections={sections}
            keyExtractor={(item) => item.id}
            renderItem={renderContact}
            renderSectionHeader={renderSectionHeader}
            contentContainerStyle={{ paddingBottom: 20 }}
            stickySectionHeadersEnabled
          />
        )}
      </SafeAreaView>
    </>
  );
}
