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
  StyleSheet,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { chatService, Contact } from '@/api/services/chat.service';
import { getDisplayRole } from '@/lib/formatRole';
import { getContactGroupKey, resolveStaffDisplayRole } from '@/lib/staffRoles';
import { AttendanceService } from '@/api/services/attendance.service';
import { Classroom } from '@/types/api';
import { useAuth } from '@/context/AuthContext';
import { CachedImage as Image } from '@/components/ui/CachedImage';
import { useTheme } from '@/context/ThemeContext';

const ROLE_LABELS: Record<string, string> = {
  ADMIN: 'Administration',
  DOS: 'Academics (Director of Studies)',
  STAFF_ACADEMICS: 'Staff (Academics)',
  DM: 'Discipline Master',
  BURSAR: 'Finance (Bursar)',
  TEACHER: 'Teachers',
  PARENT: 'Parents',
};
const ROLE_ORDER = ['ADMIN', 'DOS', 'STAFF_ACADEMICS', 'DM', 'BURSAR', 'TEACHER', 'PARENT'];
const ACCENT_COLORS = ['#005EC4', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899', '#EF4444'];

function avatarColor(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return ACCENT_COLORS[Math.abs(hash) % ACCENT_COLORS.length];
}

type ComposeMode = 'direct' | 'classroom' | 'group';
type ClassroomGroupOption = { id: string; code: string; title: string; subtitle: string };

export default function ContactsScreen() {
  const { palette, isDark } = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ mode?: string }>();
  const { session } = useAuth();
  const insets = useSafeAreaInsets();

  const [search, setSearch] = useState('');
  const [mode, setMode] = useState<ComposeMode>(params.mode === 'group' ? 'group' : 'direct');
  const [creatingSectionId, setCreatingSectionId] = useState<string | null>(null);
  const [selectedClassroom, setSelectedClassroom] = useState<ClassroomGroupOption | null>(null);

  // WhatsApp-style custom group: pick any set of contacts, then name it.
  const [selectedContactIds, setSelectedContactIds] = useState<Set<string>>(new Set());
  const [groupStep, setGroupStep] = useState<'select' | 'name'>('select');
  const [groupName, setGroupName] = useState('');
  const [creatingGroup, setCreatingGroup] = useState(false);

  const resolvedRole =
    session?.user?.role === 'STAFF'
      ? resolveStaffDisplayRole(session.user.staffRole || '')
      : session?.user?.role;
  const allowClassroomGroups = [
    'SUPER_ADMIN',
    'ADMIN',
    'DOS',
    'DM',
    'STAFF_ACADEMICS',
    'TEACHER',
  ].includes(resolvedRole || '');
  // Freeform "pick anyone" groups are scoped tighter than classroom groups —
  // an admin managing whole-school communication, not every staff role.
  const allowCustomGroups = ['SUPER_ADMIN', 'ADMIN'].includes(resolvedRole || '');

  const { data: contacts = [], isLoading: contactsLoading } = useQuery({
    queryKey: ['contacts'],
    queryFn: async () => (await chatService.getContacts()).data,
  });

  const { data: classrooms = [], isLoading: classroomsLoading } = useQuery({
    queryKey: ['classrooms', 'for-group-creation'],
    queryFn: async () => AttendanceService.getStudentsByClassroom(),
    enabled: allowClassroomGroups,
    staleTime: 60_000,
  });

  const sections = useMemo(() => {
    const filtered = contacts.filter((c: Contact) =>
      c.name.toLowerCase().includes(search.toLowerCase())
    );
    const grouped = new Map<string, Contact[]>();
    for (const contact of filtered) {
      const role = getContactGroupKey(contact);
      if (!grouped.has(role)) grouped.set(role, []);
      grouped.get(role)!.push(contact);
    }
    return ROLE_ORDER.filter((r) => grouped.has(r)).map((r) => ({
      title: ROLE_LABELS[r] || r,
      data: grouped.get(r)!,
    }));
  }, [contacts, search]);

  const classroomGroups = useMemo(() => {
    const deduped = new Map<string, Classroom>();
    classrooms.forEach((c) => deduped.set(c.section.id, c));
    const q = search.toLowerCase();
    return Array.from(deduped.values())
      .map((c) => {
        const gradeCode = (c.section.grade?.code || '').replace(/\s+/g, '');
        const sectionName = (c.section.name || '').replace(/\s+/g, '');
        const code = `${gradeCode}${sectionName}`;
        return {
          id: c.section.id,
          code,
          title: `${code} Parents`,
          subtitle: `${c.students.length} students${c.section.grade.name ? ` · ${c.section.grade.name}` : ''}`,
        };
      })
      .filter((i) => i.title.toLowerCase().includes(q) || i.subtitle.toLowerCase().includes(q))
      .sort((a, b) => a.code.localeCompare(b.code));
  }, [classrooms, search]);

  const handleSelectContact = async (contact: Contact) => {
    try {
      const res = await chatService.getOrCreateConversation(contact.id);
      router.replace({
        pathname: '/(staff-modal)/chat',
        params: {
          conversationId: res.data.id,
          participantName: contact.name,
          participantAvatar: contact.avatar || '',
          displayRole: getDisplayRole(contact),
        },
      } as any);
    } catch {
      Alert.alert('Error', 'Unable to open this chat right now.');
    }
  };

  const handleCreateSectionGroup = async (sectionId: string, fallbackTitle: string) => {
    try {
      setCreatingSectionId(sectionId);
      const res = await chatService.createSectionGroup(sectionId);
      const group = res.data;
      router.replace({
        pathname: '/(staff-modal)/chat',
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
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Unable to create classroom parent group.');
    } finally {
      setCreatingSectionId(null);
    }
  };

  const toggleContactSelection = (contactId: string) => {
    setSelectedContactIds((prev) => {
      const next = new Set(prev);
      if (next.has(contactId)) next.delete(contactId);
      else next.add(contactId);
      return next;
    });
  };

  const handleCreateCustomGroup = async () => {
    if (!groupName.trim() || selectedContactIds.size === 0) return;
    try {
      setCreatingGroup(true);
      const res = await chatService.createGroup({
        name: groupName.trim(),
        participantIds: Array.from(selectedContactIds),
      });
      const group = res.data;
      router.replace({
        pathname: '/(staff-modal)/chat',
        params: {
          conversationId: group.id,
          participantName: group.name || groupName.trim(),
          participantAvatar: group.avatar || '',
          displayRole: 'Group',
          conversationType: 'GROUP',
          isReadOnly: '0',
          myRole: 'ADMIN',
        },
      } as any);
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Unable to create this group.');
    } finally {
      setCreatingGroup(false);
    }
  };

  const renderContact = ({ item }: { item: Contact }) => {
    const color = avatarColor(item.name);
    const initial = (item.name[0] || '?').toUpperCase();
    const isGroupMode = mode === 'group';
    const isSelected = selectedContactIds.has(item.id);
    return (
      <TouchableOpacity
        style={styles.contactRow}
        activeOpacity={0.65}
        onPress={() => (isGroupMode ? toggleContactSelection(item.id) : handleSelectContact(item))}>
        <View style={[styles.contactAvatar, { backgroundColor: color + '18' }]}>
          {item.avatar ? (
            <Image source={{ uri: item.avatar }} style={{ width: '100%', height: '100%', borderRadius: 22 }} />
          ) : (
            <Text style={[styles.contactInitial, { color }]}>{initial}</Text>
          )}
        </View>
        <View style={styles.contactInfo}>
          <Text style={[styles.contactName, { color: palette.text }]}>{item.name}</Text>
          <Text style={[styles.contactRole, { color: palette.textMuted }]}>{getDisplayRole(item)}</Text>
        </View>
        {isGroupMode && (
          <Ionicons
            name={isSelected ? 'checkmark-circle' : 'ellipse-outline'}
            size={22}
            color={isSelected ? '#005EC4' : palette.textMuted + '60'}
          />
        )}
      </TouchableOpacity>
    );
  };

  const renderSectionHeader = ({ section: { title } }: { section: { title: string } }) => (
    <View style={[styles.sectionHeader, { backgroundColor: palette.background }]}>
      <Text style={[styles.sectionTitle, { color: palette.textMuted }]}>{title}</Text>
    </View>
  );

  const renderClassroomItem = ({ item }: { item: ClassroomGroupOption }) => {
    const isCreating = creatingSectionId === item.id;
    const isSelected = selectedClassroom?.id === item.id;
    return (
      <TouchableOpacity
        style={[
          styles.classroomRow,
          { borderBottomColor: palette.border },
          isSelected && { backgroundColor: '#005EC408' },
        ]}
        disabled={isCreating}
        activeOpacity={0.65}
        onPress={() => setSelectedClassroom(isSelected ? null : item)}>
        <View style={[styles.classroomIcon, { backgroundColor: '#005EC414' }]}>
          <Ionicons name="people-outline" size={20} color="#005EC4" />
        </View>
        <View style={{ flex: 1, marginLeft: 14 }}>
          <Text style={[styles.classroomTitle, { color: palette.text }]}>{item.title}</Text>
          <Text style={[styles.classroomSub, { color: palette.textMuted }]}>{item.subtitle}</Text>
        </View>
        {isCreating ? (
          <ActivityIndicator size="small" color="#005EC4" />
        ) : isSelected ? (
          <Ionicons name="checkmark-circle" size={22} color="#005EC4" />
        ) : (
          <Ionicons name="chevron-forward" size={18} color={palette.textMuted} style={{ opacity: 0.4 }} />
        )}
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: palette.background }]}>
      <StatusBar translucent backgroundColor="transparent" barStyle={isDark ? 'light-content' : 'dark-content'} />

      {/* ── Header ── */}
      <View style={[styles.header, { paddingTop: insets.top + 12, borderBottomColor: palette.border }]}>
        <TouchableOpacity
          onPress={() => (mode === 'group' && groupStep === 'name' ? setGroupStep('select') : router.back())}
          hitSlop={10}>
          <Ionicons
            name={mode === 'group' && groupStep === 'name' ? 'chevron-back' : 'chevron-down'}
            size={26}
            color={palette.text}
          />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: palette.text }]}>
          {mode === 'group' ? (groupStep === 'name' ? 'Name Group' : 'New Group') : 'New Message'}
        </Text>
        <View style={{ width: 26 }} />
      </View>

      {/* ── To: field (hidden once naming the group) ── */}
      {!(mode === 'group' && groupStep === 'name') && (
        <View style={[styles.toRow, { borderBottomColor: palette.border }]}>
          <Text style={[styles.toLabel, { color: palette.textMuted }]}>To:</Text>
          <TextInput
            style={[styles.toInput, { color: palette.text }]}
            placeholder="Search name or role…"
            placeholderTextColor={palette.textMuted}
            value={search}
            onChangeText={setSearch}
            autoFocus
            keyboardAppearance={isDark ? 'dark' : 'light'}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={palette.textMuted} />
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* ── Mode toggle ── */}
      {(allowClassroomGroups || allowCustomGroups) && !(mode === 'group' && groupStep === 'name') && (
        <View style={[styles.modeRow, { borderBottomColor: palette.border }]}>
          {([
            'direct',
            ...(allowClassroomGroups ? ['classroom'] : []),
            ...(allowCustomGroups ? ['group'] : []),
          ] as ComposeMode[]).map((m) => (
            <TouchableOpacity
              key={m}
              style={[
                styles.modePill,
                mode === m
                  ? { backgroundColor: '#005EC4' }
                  : { backgroundColor: 'transparent', borderColor: palette.text + '30', borderWidth: 1.5 },
              ]}
              onPress={() => {
                setMode(m);
                setSelectedClassroom(null);
                setSelectedContactIds(new Set());
                setGroupStep('select');
              }}
              activeOpacity={0.75}>
              <Text style={[styles.modePillText, { color: mode === m ? 'white' : palette.text }]}>
                {m === 'direct' ? 'Direct' : m === 'classroom' ? 'Classroom Groups' : 'New Group'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* ── Selected classroom confirm banner ── */}
      {mode === 'classroom' && selectedClassroom && (
        <View style={[styles.selectedBanner, { backgroundColor: '#005EC414', borderBottomColor: palette.border }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.selectedBannerTitle, { color: palette.text }]}>{selectedClassroom.title}</Text>
            <Text style={[styles.selectedBannerSub, { color: palette.textMuted }]}>
              All parents in {selectedClassroom.code} will be added
            </Text>
          </View>
          <TouchableOpacity
            style={styles.createBtn}
            disabled={!!creatingSectionId}
            onPress={() => handleCreateSectionGroup(selectedClassroom.id, selectedClassroom.title)}
            activeOpacity={0.8}>
            {creatingSectionId ? (
              <ActivityIndicator size="small" color="white" />
            ) : (
              <Text style={styles.createBtnText}>Create Group</Text>
            )}
          </TouchableOpacity>
        </View>
      )}

      {/* ── Content ── */}
      {mode === 'group' && groupStep === 'name' ? (
        <View style={{ flex: 1, padding: 20 }}>
          <View style={[styles.groupNameInputWrap, { borderColor: palette.border }]}>
            <Ionicons name="people" size={18} color="#005EC4" />
            <TextInput
              style={[styles.groupNameInput, { color: palette.text }]}
              placeholder="Group name…"
              placeholderTextColor={palette.textMuted}
              value={groupName}
              onChangeText={setGroupName}
              autoFocus
              keyboardAppearance={isDark ? 'dark' : 'light'}
            />
          </View>

          <Text style={[styles.groupMembersLabel, { color: palette.textMuted }]}>
            {selectedContactIds.size} member{selectedContactIds.size === 1 ? '' : 's'}
          </Text>
          <View style={styles.groupMembersWrap}>
            {contacts
              .filter((c) => selectedContactIds.has(c.id))
              .map((c) => (
                <View key={c.id} style={[styles.memberChip, { backgroundColor: avatarColor(c.name) + '18' }]}>
                  <Text style={[styles.memberChipText, { color: avatarColor(c.name) }]}>{c.name}</Text>
                </View>
              ))}
          </View>

          <TouchableOpacity
            style={[styles.createGroupBtn, { opacity: groupName.trim() && !creatingGroup ? 1 : 0.5 }]}
            disabled={!groupName.trim() || creatingGroup}
            onPress={handleCreateCustomGroup}
            activeOpacity={0.85}>
            {creatingGroup ? (
              <ActivityIndicator size="small" color="white" />
            ) : (
              <Text style={styles.createGroupBtnText}>Create Group</Text>
            )}
          </TouchableOpacity>
        </View>
      ) : mode === 'classroom' && allowClassroomGroups ? (
        classroomsLoading ? (
          <View style={styles.loader}><ActivityIndicator size="large" color="#005EC4" /></View>
        ) : (
          <FlatList
            data={classroomGroups}
            keyExtractor={(item) => item.id}
            renderItem={renderClassroomItem}
            style={{ flex: 1 }}
            contentContainerStyle={{ paddingBottom: insets.bottom + 80 }}
            ListEmptyComponent={
              <View style={styles.emptyBlock}>
                <Ionicons name="people-outline" size={44} color={palette.textMuted} />
                <Text style={[styles.emptyText, { color: palette.textMuted }]}>No classrooms found</Text>
              </View>
            }
          />
        )
      ) : contactsLoading ? (
        <View style={styles.loader}><ActivityIndicator size="large" color="#005EC4" /></View>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.id}
          renderItem={renderContact}
          renderSectionHeader={renderSectionHeader}
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: insets.bottom + (mode === 'group' && selectedContactIds.size > 0 ? 90 : 80) }}
          stickySectionHeadersEnabled
          ListEmptyComponent={
            <View style={styles.emptyBlock}>
              <Ionicons name="person-outline" size={44} color={palette.textMuted} />
              <Text style={[styles.emptyText, { color: palette.textMuted }]}>
                {search ? 'No contacts found' : 'No contacts available'}
              </Text>
            </View>
          }
        />
      )}

      {/* ── Floating "Next" bar while multi-selecting for a new group ── */}
      {mode === 'group' && groupStep === 'select' && selectedContactIds.size > 0 && (
        <View style={[styles.nextBar, { paddingBottom: insets.bottom + 12, backgroundColor: palette.card, borderTopColor: palette.border }]}>
          <Text style={[styles.nextBarCount, { color: palette.text }]}>
            {selectedContactIds.size} selected
          </Text>
          <TouchableOpacity style={styles.nextBtn} onPress={() => setGroupStep('name')} activeOpacity={0.85}>
            <Text style={styles.nextBtnText}>Next</Text>
            <Ionicons name="arrow-forward" size={15} color="white" />
          </TouchableOpacity>
        </View>
      )}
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
  headerTitle: { fontFamily: 'Cabinet-Bold', fontSize: 18, letterSpacing: -0.3 },

  toRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  toLabel: { fontFamily: 'NunitoBold', fontSize: 15 },
  toInput: { flex: 1, fontFamily: 'Nunito', fontSize: 15 },

  modeRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 12,
    gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  modePill: { borderRadius: 999, paddingHorizontal: 16, paddingVertical: 7 },
  modePillText: { fontFamily: 'NunitoBold', fontSize: 13 },

  selectedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 14,
  },
  selectedBannerTitle: { fontFamily: 'NunitoBold', fontSize: 14 },
  selectedBannerSub: { fontFamily: 'Nunito', fontSize: 12, marginTop: 2 },
  createBtn: { backgroundColor: '#005EC4', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8 },
  createBtnText: { fontFamily: 'NunitoBold', fontSize: 13, color: 'white' },

  sectionHeader: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 6 },
  sectionTitle: { fontFamily: 'NunitoBold', fontSize: 11, letterSpacing: 0.5, textTransform: 'uppercase' },

  contactRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 12, gap: 14 },
  contactAvatar: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0 },
  contactInitial: { fontFamily: 'Cabinet-Bold', fontSize: 18 },
  contactInfo: { flex: 1 },
  contactName: { fontFamily: 'NunitoBold', fontSize: 15 },
  contactRole: { fontFamily: 'Nunito', fontSize: 12, marginTop: 2 },

  classroomRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  classroomIcon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  classroomTitle: { fontFamily: 'NunitoBold', fontSize: 14 },
  classroomSub: { fontFamily: 'Nunito', fontSize: 12, marginTop: 2 },

  loader: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyBlock: { alignItems: 'center', paddingTop: 80, gap: 12 },
  emptyText: { fontFamily: 'NunitoSemiBold', fontSize: 14 },

  // ── New Group: name step ──
  groupNameInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  groupNameInput: { flex: 1, fontFamily: 'Nunito', fontSize: 15 },
  groupMembersLabel: { fontFamily: 'NunitoBold', fontSize: 12, marginTop: 22, marginBottom: 10 },
  groupMembersWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  memberChip: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  memberChipText: { fontFamily: 'NunitoBold', fontSize: 12.5 },
  createGroupBtn: {
    marginTop: 28,
    backgroundColor: '#005EC4',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  createGroupBtnText: { color: 'white', fontFamily: 'NunitoBold', fontSize: 14.5 },

  // ── New Group: floating Next bar ──
  nextBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  nextBarCount: { fontFamily: 'NunitoBold', fontSize: 14 },
  nextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#005EC4',
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  nextBtnText: { color: 'white', fontFamily: 'NunitoBold', fontSize: 14 },
});
