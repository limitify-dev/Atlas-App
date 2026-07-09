import React, { useState, useMemo, useCallback } from 'react';
import {
    View,
    Text,
    Pressable,
    Modal,
    ScrollView,
    TextInput,
    KeyboardAvoidingView,
    Platform,
    StyleSheet,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { format } from 'date-fns';
import { CachedImage as Image } from '@/components/ui/CachedImage';
import { Student } from '@/types/api';
import { useTheme } from '@/context/ThemeContext';

const Label = ({
    text,
    required,
    color,
}: {
    text: string;
    required?: boolean;
    color: string;
}) => (
    <Text className="text-[11px] font-n-black uppercase tracking-widest mb-2 ml-1" style={{ color }}>
        {text}{required && <Text className="text-red-500"> *</Text>}
    </Text>
);

// Days of week for recurring permissions
const DAYS_OF_WEEK = [
    { value: 0, label: 'Sun' },
    { value: 1, label: 'Mon' },
    { value: 2, label: 'Tue' },
    { value: 3, label: 'Wed' },
    { value: 4, label: 'Thu' },
    { value: 5, label: 'Fri' },
    { value: 6, label: 'Sat' },
];

const WEEKDAYS = [1, 2, 3, 4, 5];
const EVERYDAY = [0, 1, 2, 3, 4, 5, 6];

const isSameDays = (a: number[], b: number[]) =>
    a.length === b.length && a.every((d) => b.includes(d));

interface PermissionFormProps {
    showPermissionForm: boolean;
    setShowPermissionForm: (show: boolean) => void;
    handleGrantPermission: (formData: {
        type: string;
        studentId: string;
        studentName: string;
        title: string;
        reason: string;
        fromDate: Date;
        toDate: Date;
        fromTime: Date;
        toTime: Date;
        remarks: string;
        scheduleDays?: number[];
    }) => void;
    students: Student[];
    isSubmitting?: boolean;
}

export default function PermissionForm({
    showPermissionForm,
    setShowPermissionForm,
    handleGrantPermission,
    students = [],
    isSubmitting = false,
}: PermissionFormProps) {
    const { palette, isDark } = useTheme();
    const [permissionForm, setPermissionForm] = useState({
        type: 'One-Time',
        studentId: '',
        studentName: '',
        title: '',
        reason: '',
        fromDate: new Date(),
        toDate: new Date(),
        fromTime: new Date(),
        toTime: new Date(),
        remarks: '',
        scheduleDays: [] as number[],
    });

    // Toggle day selection for recurring permissions
    const toggleDay = useCallback((day: number) => {
        setPermissionForm((prev) => ({
            ...prev,
            scheduleDays: prev.scheduleDays.includes(day)
                ? prev.scheduleDays.filter((d) => d !== day)
                : [...prev.scheduleDays, day].sort(),
        }));
    }, []);

    // Apply or clear a preset (Mon-Fri / Everyday)
    const togglePreset = useCallback((preset: number[]) => {
        setPermissionForm((prev) => ({
            ...prev,
            scheduleDays: isSameDays(prev.scheduleDays, preset)
                ? []
                : [...preset].sort(),
        }));
    }, []);

    const [searchQuery, setSearchQuery] = useState('');
    const [showStudentDropdown, setShowStudentDropdown] = useState(false);

    // Filter students based on search query
    const filteredStudents = useMemo(() => {
        if (!searchQuery.trim()) return [];
        const query = searchQuery.toLowerCase();
        return students
            .filter(
                (s) =>
                    s.fullName?.toLowerCase().includes(query) ||
                    s.studentId?.toLowerCase().includes(query)
            )
            .slice(0, 10); // Limit to 10 results like web app
    }, [students, searchQuery]);

    // Handle student selection
    const handleStudentSelect = useCallback((student: Student) => {
        setPermissionForm((prev) => ({
            ...prev,
            studentId: student.id,
            studentName: student.fullName,
        }));
        setSearchQuery(student.fullName);
        setShowStudentDropdown(false);
    }, []);

    // Handle search input change
    const handleSearchChange = useCallback((text: string) => {
        setSearchQuery(text);
        setShowStudentDropdown(true);
        // Clear selected student if search text changes
        if (text !== permissionForm.studentName) {
            setPermissionForm((prev) => ({
                ...prev,
                studentId: '',
                studentName: '',
            }));
        }
    }, [permissionForm.studentName]);

    const [pickerMode, setPickerMode] = useState<{
        show: boolean;
        field: keyof typeof permissionForm | '';
        type: 'date' | 'time';
    }>({
        show: false,
        field: '',
        type: 'date',
    });

    type DateTimeFields = 'fromDate' | 'toDate' | 'fromTime' | 'toTime';

    const onPickerChange = (_: any, selected?: Date) => {
        if (Platform.OS === 'android') {
            setPickerMode({ ...pickerMode, show: false });
        }

        if (selected && pickerMode.field) {
            const field = pickerMode.field as DateTimeFields;
            setPermissionForm((prev) => ({
                ...prev,
                [field]: selected,
            }));
        }
    };

    const showPicker = (field: keyof typeof permissionForm, type: 'date' | 'time') => {
        setPickerMode({ show: true, field, type });
    };

    return (
        <Modal visible={showPermissionForm} transparent animationType="slide" statusBarTranslucent>
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={{ flex: 1 }}
            >
                <View style={styles.backdrop}>
                    <Pressable
                        style={StyleSheet.absoluteFill}
                        onPress={() => setShowPermissionForm(false)}
                    />

                    <View style={[styles.sheet, { backgroundColor: palette.card }]}>
                        <View className="w-12 h-1.5 rounded-full self-center my-4" style={{ backgroundColor: palette.border }} />

                        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
                            <Text className="text-2xl font-n-black mb-2" style={{ color: palette.text }}>
                                New Permission
                            </Text>
                            <Text className="font-n-medium mb-8" style={{ color: palette.textMuted }}>
                                Authorizing student movement
                            </Text>

                            {/* TYPE SELECTOR */}
                            <View className="p-1.5 rounded-2xl flex-row mb-8" style={{ backgroundColor: palette.cardSoft }}>
                                {['One-Time', 'Recurring'].map(type => (
                                    <Pressable
                                        key={type}
                                        onPress={() =>
                                            setPermissionForm((prev) => ({
                                                ...prev,
                                                type,
                                                // Clear scheduleDays when switching to One-Time
                                                scheduleDays: type === 'One-Time' ? [] : prev.scheduleDays,
                                            }))
                                        }
                                        className="flex-1 py-3 rounded-xl items-center"
                                        style={{ backgroundColor: permissionForm.type === type ? palette.card : 'transparent' }}
                                    >
                                        <Text
                                            className="font-n-bold"
                                            style={{ color: permissionForm.type === type ? palette.text : palette.textMuted }}
                                        >
                                            {type}
                                        </Text>
                                    </Pressable>
                                ))}
                            </View>




                            {/* STUDENT SEARCH */}
                            <Label text="Student" color={palette.textMuted} />
                            <View className="mb-6 relative z-10">
                                <View className="rounded-xl px-4 flex-row items-center" style={{ backgroundColor: palette.cardSoft, borderWidth: 1, borderColor: palette.border }}>
                                    <Ionicons name="search" size={18} color={palette.textMuted} />
                                    <TextInput
                                        placeholder="Search by name or student ID..."
                                        value={searchQuery}
                                        onChangeText={handleSearchChange}
                                        onFocus={() => setShowStudentDropdown(true)}
                                        className="flex-1 h-14 ml-3 font-n-medium"
                                        style={{ color: palette.text }}
                                        placeholderTextColor={palette.textMuted}
                                    />
                                    {permissionForm.studentId && (
                                        <View className="bg-emerald-100 px-2 py-1 rounded-md">
                                            <Text className="text-emerald-700 text-[10px] font-n-bold">Selected</Text>
                                        </View>
                                    )}
                                </View>

                                {/* Student Dropdown */}
                                {showStudentDropdown && filteredStudents.length > 0 && (
                                    <View
                                        className="absolute top-16 left-0 right-0 rounded-xl shadow-lg overflow-hidden"
                                        style={[
                                            styles.dropdown,
                                            { backgroundColor: palette.card, borderWidth: 1, borderColor: palette.border },
                                        ]}
                                    >
                                        <ScrollView
                                            nestedScrollEnabled={true}
                                            keyboardShouldPersistTaps="handled"
                                            showsVerticalScrollIndicator={true}
                                            style={{ maxHeight: 200 }}
                                        >
                                            {filteredStudents.map((item) => (
                                                <Pressable
                                                    key={item.id}
                                                    onPress={() => handleStudentSelect(item)}
                                                    className="flex-row items-center p-3 border-b active:bg-gray-50"
                                                    style={{ borderBottomColor: palette.border }}
                                                >
                                                    {item.photoUrl ? (
                                                        <Image
                                                            source={{ uri: item.photoUrl }}
                                                            className="w-10 h-10 rounded-full"
                                                            style={{ backgroundColor: palette.cardSoft }}
                                                        />
                                                    ) : (
                                                        <View
                                                            className="w-10 h-10 rounded-full items-center justify-center"
                                                            style={{ backgroundColor: palette.cardSoft }}
                                                        >
                                                            <Ionicons name="person" size={18} color={palette.textMuted} />
                                                        </View>
                                                    )}
                                                    <View className="ml-3 flex-1">
                                                        <Text className="font-n-bold text-sm" style={{ color: palette.text }}>{item.fullName}</Text>
                                                        <Text className="text-xs" style={{ color: palette.textMuted }}>
                                                            {item.studentId} • {item.section?.name || item.grade?.name}
                                                        </Text>
                                                    </View>
                                                </Pressable>
                                            ))}
                                        </ScrollView>
                                    </View>
                                )}

                                {/* No results message */}
                                {showStudentDropdown && searchQuery.length > 0 && filteredStudents.length === 0 && (
                                    <View className="absolute top-16 left-0 right-0 rounded-xl p-4" style={{ backgroundColor: palette.card, borderWidth: 1, borderColor: palette.border }}>
                                        <Text className="text-center text-sm" style={{ color: palette.textMuted }}>No students found</Text>
                                    </View>
                                )}
                            </View>

                            {/* TITLE & REASON */}
                            <View className="flex-row gap-x-4 mb-6">
                                <View className="flex-1">
                                    <Label text="Title" color={palette.textMuted} />
                                    <View className="rounded-xl px-4" style={{ backgroundColor: palette.cardSoft, borderWidth: 1, borderColor: palette.border }}>
                                        <TextInput
                                            placeholder="e.g. Clinic"
                                            value={permissionForm.title}
                                            onChangeText={val => setPermissionForm((prev: any) => ({ ...prev, title: val }))}
                                            className="h-14 font-n-bold"
                                            style={{ color: palette.text }}
                                            placeholderTextColor={palette.textMuted}
                                        />
                                    </View>
                                </View>
                                <View className="flex-1">
                                    <Label text="Reason" color={palette.textMuted} />
                                    <View className="rounded-xl px-4" style={{ backgroundColor: palette.cardSoft, borderWidth: 1, borderColor: palette.border }}>
                                        <TextInput
                                            placeholder="Medical"
                                            value={permissionForm.reason}
                                            onChangeText={val => setPermissionForm((prev: any) => ({ ...prev, reason: val }))}
                                            className="h-14 font-n-bold"
                                            style={{ color: palette.text }}
                                            placeholderTextColor={palette.textMuted}
                                        />
                                    </View>
                                </View>
                            </View>

                            {/* DATES */}
                            <View className="flex-row gap-x-4 mb-6">
                                <View className="flex-1">
                                    <Label text="From Date" color={palette.textMuted} />
                                    <Pressable
                                        onPress={() => showPicker('fromDate', 'date')}
                                        className="rounded-xl h-14 px-4 flex-row items-center"
                                        style={{ backgroundColor: palette.cardSoft, borderWidth: 1, borderColor: palette.border }}
                                    >
                                        <Ionicons name="calendar-outline" size={18} color={palette.textMuted} />
                                        <Text className="ml-2 font-n-bold" style={{ color: palette.text }}>
                                            {format(permissionForm.fromDate, 'MMM dd, yyyy')}
                                        </Text>
                                    </Pressable>
                                </View>
                                <View className="flex-1">
                                    <Label text="To Date" color={palette.textMuted} />
                                    <Pressable
                                        onPress={() => showPicker('toDate', 'date')}
                                        className="rounded-xl h-14 px-4 flex-row items-center"
                                        style={{ backgroundColor: palette.cardSoft, borderWidth: 1, borderColor: palette.border }}
                                    >
                                        <Ionicons name="calendar-outline" size={18} color={palette.textMuted} />
                                        <Text className="ml-2 font-n-bold" style={{ color: palette.text }}>
                                            {format(permissionForm.toDate, 'MMM dd, yyyy')}
                                        </Text>
                                    </Pressable>
                                </View>
                            </View>

                            {/* TIMES */}
                            <View className="flex-row gap-x-4 mb-6">
                                <View className="flex-1">
                                    <Label text="From Time" required={permissionForm.type === 'Recurring'} color={palette.textMuted} />
                                    <Pressable
                                        onPress={() => showPicker('fromTime', 'time')}
                                        className="rounded-xl h-14 px-4 flex-row items-center"
                                        style={{ backgroundColor: palette.cardSoft, borderWidth: 1, borderColor: palette.border }}
                                    >
                                        <Ionicons name="time-outline" size={18} color={palette.textMuted} />
                                        <Text className="ml-2 font-n-bold" style={{ color: palette.text }}>
                                            {format(permissionForm.fromTime, 'hh:mm a')}
                                        </Text>
                                    </Pressable>
                                </View>
                                <View className="flex-1">
                                    <Label text="To Time" required={permissionForm.type === 'Recurring'} color={palette.textMuted} />
                                    <Pressable
                                        onPress={() => showPicker('toTime', 'time')}
                                        className="rounded-xl h-14 px-4 flex-row items-center"
                                        style={{ backgroundColor: palette.cardSoft, borderWidth: 1, borderColor: palette.border }}
                                    >
                                        <Ionicons name="time-outline" size={18} color={palette.textMuted} />
                                        <Text className="ml-2 font-n-bold" style={{ color: palette.text }}>
                                            {format(permissionForm.toTime, 'hh:mm a')}
                                        </Text>
                                    </Pressable>
                                </View>
                            </View>

                            {/* SCHEDULE DAYS - Only for Recurring */}
                            {permissionForm.type === 'Recurring' && (
                                <View className="mb-6">
                                    <Label text="Days of Week" required color={palette.textMuted} />
                                    <View className="flex-row flex-wrap gap-2 mb-2">
                                        <Pressable
                                            onPress={() => togglePreset(WEEKDAYS)}
                                            className="px-4 py-3 rounded-xl"
                                            style={{ backgroundColor: isSameDays(permissionForm.scheduleDays, WEEKDAYS) ? palette.primary : palette.cardSoft }}
                                        >
                                            <Text
                                                className="font-n-bold text-sm"
                                                style={{ color: isSameDays(permissionForm.scheduleDays, WEEKDAYS) ? '#FFFFFF' : palette.textMuted }}
                                            >
                                                Mon–Fri
                                            </Text>
                                        </Pressable>
                                        <Pressable
                                            onPress={() => togglePreset(EVERYDAY)}
                                            className="px-4 py-3 rounded-xl"
                                            style={{ backgroundColor: isSameDays(permissionForm.scheduleDays, EVERYDAY) ? palette.primary : palette.cardSoft }}
                                        >
                                            <Text
                                                className="font-n-bold text-sm"
                                                style={{ color: isSameDays(permissionForm.scheduleDays, EVERYDAY) ? '#FFFFFF' : palette.textMuted }}
                                            >
                                                Everyday
                                            </Text>
                                        </Pressable>
                                    </View>
                                    <View className="flex-row flex-wrap gap-2">
                                        {DAYS_OF_WEEK.map((day) => {
                                            const isSelected = permissionForm.scheduleDays.includes(day.value);
                                            return (
                                                <Pressable
                                                    key={day.value}
                                                    onPress={() => toggleDay(day.value)}
                                                    className="px-4 py-3 rounded-xl"
                                                    style={{ backgroundColor: isSelected ? palette.primary : palette.cardSoft }}
                                                >
                                                    <Text
                                                        className="font-n-bold text-sm"
                                                        style={{ color: isSelected ? '#FFFFFF' : palette.textMuted }}
                                                    >
                                                        {day.label}
                                                    </Text>
                                                </Pressable>
                                            );
                                        })}
                                    </View>
                                    {permissionForm.scheduleDays.length === 0 && (
                                        <Text className="text-amber-500 text-xs mt-2 ml-1">
                                            Select at least one day for recurring permission
                                        </Text>
                                    )}
                                </View>
                            )}

                            {/* REMARKS */}
                            <Label text="Additional Remarks" color={palette.textMuted} />
                            <View className="rounded-xl px-4 py-3 mb-8" style={{ backgroundColor: palette.cardSoft, borderWidth: 1, borderColor: palette.border }}>
                                <TextInput
                                    placeholder="Enter any additional notes..."
                                    multiline
                                    numberOfLines={3}
                                    value={permissionForm.remarks}
                                    onChangeText={val => setPermissionForm((prev: any) => ({ ...prev, remarks: val }))}
                                    className="font-n-bold min-h-[80px]"
                                    style={{ textAlignVertical: 'top', color: palette.text }}
                                    placeholderTextColor={palette.textMuted}
                                />
                            </View>

                            {/* ACTIONS */}
                            <Pressable
                                onPress={() => {
                                    // Validate student is selected
                                    if (!permissionForm.studentId) {
                                        return; // Form will show validation in parent
                                    }
                                    // Validate scheduleDays for recurring permissions
                                    if (permissionForm.type === 'Recurring' && permissionForm.scheduleDays.length === 0) {
                                        return; // Don't submit without days selected
                                    }
                                    handleGrantPermission({
                                        ...permissionForm,
                                        scheduleDays: permissionForm.type === 'Recurring'
                                            ? permissionForm.scheduleDays
                                            : undefined,
                                    });
                                }}
                                disabled={
                                    isSubmitting ||
                                    !permissionForm.studentId ||
                                    (permissionForm.type === 'Recurring' && permissionForm.scheduleDays.length === 0)
                                }
                                className="py-4 rounded-xl items-center mb-4"
                                style={{
                                    backgroundColor:
                                        isSubmitting ||
                                        !permissionForm.studentId ||
                                        (permissionForm.type === 'Recurring' && permissionForm.scheduleDays.length === 0)
                                            ? palette.border
                                            : palette.primary,
                                }}
                            >
                                <Text className="text-white font-n-black text-lg">
                                    {isSubmitting ? 'Creating...' : 'Issue Pass'}
                                </Text>
                            </Pressable>

                            <Pressable
                                onPress={() => setShowPermissionForm(false)}
                                disabled={isSubmitting}
                            >
                                <Text className="font-n-bold text-center" style={{ color: palette.textMuted }}>
                                    Discard Request
                                </Text>
                            </Pressable>
                        </ScrollView>
                    </View>
                </View>

                {/* PICKER — absolutely-positioned bottom sheet overlay.
                    Rendering it as a Modal nested inside the form Modal is
                    unreliable (often never presents); rendering it inline in
                    the sheet flow pushed it off-screen. This keeps it visible
                    and dismissable without nesting Modals. */}
                {pickerMode.show && (
                    <View
                        style={{
                            position: 'absolute',
                            top: 0,
                            left: 0,
                            right: 0,
                            bottom: 0,
                            justifyContent: 'flex-end',
                            backgroundColor: 'rgba(0,0,0,0.4)',
                        }}
                    >
                        <Pressable
                            style={StyleSheet.absoluteFill}
                            onPress={() => setPickerMode({ ...pickerMode, show: false })}
                        />
                        <View
                            className="rounded-t-3xl overflow-hidden"
                            style={{
                                backgroundColor: palette.card,
                                borderTopWidth: 1,
                                borderTopColor: palette.border,
                            }}
                        >
                            <View
                                className="flex-row justify-between items-center px-6 py-4 border-b"
                                style={{ borderBottomColor: palette.border }}
                            >
                                <Text className="font-n-bold" style={{ color: palette.textMuted }}>
                                    Select {pickerMode.type}
                                </Text>
                                <Pressable
                                    onPress={() => setPickerMode({ ...pickerMode, show: false })}
                                >
                                    <Text className="font-n-black" style={{ color: palette.primary }}>
                                        Done
                                    </Text>
                                </Pressable>
                            </View>
                            <DateTimePicker
                                value={
                                    pickerMode.field
                                        ? (permissionForm[pickerMode.field as DateTimeFields] as Date)
                                        : new Date()
                                }
                                mode={pickerMode.type}
                                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                                is24Hour={false}
                                onChange={onPickerChange}
                                textColor={isDark ? '#E5E7EB' : '#0F172A'}
                            />
                        </View>
                    </View>
                )}
            </KeyboardAvoidingView>
        </Modal>
    );
}

const styles = StyleSheet.create({
    backdrop: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.6)',
        justifyContent: 'flex-end',
    },
    sheet: {
        backgroundColor: 'white',
        borderTopLeftRadius: 40,
        borderTopRightRadius: 40,
        paddingHorizontal: 24,
        maxHeight: '90%',
    },
    dropdown: {
        zIndex: 1000,
        elevation: 5,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 8,
    },
});
