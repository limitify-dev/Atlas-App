import React, { useState } from 'react';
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

const Label = ({ text }: { text: string }) => (
    <Text className="text-[11px] font-black text-gray-400 uppercase tracking-widest mb-2 ml-1">
        {text}
    </Text>
);

export default function PermissionForm({
    showPermissionForm,
    setShowPermissionForm,
    handleGrantPermission,
}: any) {
    const [permissionForm, setPermissionForm]: any = useState({
        type: 'One-Time',
        studentName: '',
        title: '',
        reason: '',
        fromDate: new Date(),
        toDate: new Date(),
        fromTime: new Date(),
        toTime: new Date(),
        remarks: '',
    });

    const [pickerMode, setPickerMode] = useState<{
        show: boolean;
        field: keyof typeof permissionForm | '';
        type: 'date' | 'time';
    }>({
        show: false,
        field: '',
        type: 'date',
    });

    const onPickerChange = (_: any, selected?: Date) => {
        if (Platform.OS === 'android') {
            setPickerMode({ ...pickerMode, show: false });
        }

        if (selected && pickerMode.field) {
            setPermissionForm((prev: any) => ({
                ...prev,
                [pickerMode.field]: selected,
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

                    <View style={styles.sheet}>
                        <View className="w-12 h-1.5 bg-gray-200 rounded-full self-center my-4" />

                        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
                            <Text className="text-2xl font-black text-black mb-2">
                                New Permission
                            </Text>
                            <Text className="text-gray-400 font-medium mb-8">
                                Authorizing student movement
                            </Text>

                            {/* TYPE SELECTOR */}
                            <View className="bg-gray-100 p-1.5 rounded-2xl flex-row mb-8">
                                {['One-Time', 'Recurring'].map(type => (
                                    <Pressable
                                        key={type}
                                        onPress={() =>
                                            setPermissionForm((prev: any) => ({ ...prev, type }))
                                        }
                                        className={`flex-1 py-3 rounded-xl items-center ${permissionForm.type === type ? 'bg-white' : ''
                                            }`}
                                    >
                                        <Text
                                            className={`font-bold ${permissionForm.type === type
                                                ? 'text-black'
                                                : 'text-gray-400'
                                                }`}
                                        >
                                            {type}
                                        </Text>
                                    </Pressable>
                                ))}
                            </View>




                            {/* STUDENT NAME */}
                            <Label text="Student Name or ID" />
                            <View className="bg-gray-50 border border-gray-100 rounded-xl px-4 mb-6">
                                <TextInput
                                    placeholder="Search Name or Enter ID"
                                    value={permissionForm.studentName}
                                    onChangeText={val => setPermissionForm((prev: any) => ({ ...prev, studentName: val }))}
                                    className="h-14 font-medium text-black"
                                />
                            </View>

                            {/* TITLE & REASON */}
                            <View className="flex-row gap-x-4 mb-6">
                                <View className="flex-1">
                                    <Label text="Title" />
                                    <View className="bg-gray-50 border border-gray-100 rounded-xl px-4">
                                        <TextInput
                                            placeholder="e.g. Clinic"
                                            value={permissionForm.title}
                                            onChangeText={val => setPermissionForm((prev: any) => ({ ...prev, title: val }))}
                                            className="h-14 font-bold text-black"
                                        />
                                    </View>
                                </View>
                                <View className="flex-1">
                                    <Label text="Reason" />
                                    <View className="bg-gray-50 border border-gray-100 rounded-xl px-4">
                                        <TextInput
                                            placeholder="Medical"
                                            value={permissionForm.reason}
                                            onChangeText={val => setPermissionForm((prev: any) => ({ ...prev, reason: val }))}
                                            className="h-14 font-bold text-black"
                                        />
                                    </View>
                                </View>
                            </View>

                            {/* DATES */}
                            <View className="flex-row gap-x-4 mb-6">
                                <View className="flex-1">
                                    <Label text="From Date" />
                                    <Pressable
                                        onPress={() => showPicker('fromDate', 'date')}
                                        className="bg-gray-50 border border-gray-100 rounded-xl h-14 px-4 flex-row items-center"
                                    >
                                        <Ionicons name="calendar-outline" size={18} color="#9ca3af" />
                                        <Text className="ml-2 font-bold text-black">
                                            {format(permissionForm.fromDate, 'MMM dd, yyyy')}
                                        </Text>
                                    </Pressable>
                                </View>
                                <View className="flex-1">
                                    <Label text="To Date" />
                                    <Pressable
                                        onPress={() => showPicker('toDate', 'date')}
                                        className="bg-gray-50 border border-gray-100 rounded-xl h-14 px-4 flex-row items-center"
                                    >
                                        <Ionicons name="calendar-outline" size={18} color="#9ca3af" />
                                        <Text className="ml-2 font-bold text-black">
                                            {format(permissionForm.toDate, 'MMM dd, yyyy')}
                                        </Text>
                                    </Pressable>
                                </View>
                            </View>

                            {/* TIMES */}
                            <View className="flex-row gap-x-4 mb-6">
                                <View className="flex-1">
                                    <Label text="From Time" />
                                    <Pressable
                                        onPress={() => showPicker('fromTime', 'time')}
                                        className="bg-gray-50 border border-gray-100 rounded-xl h-14 px-4 flex-row items-center"
                                    >
                                        <Ionicons name="time-outline" size={18} color="#9ca3af" />
                                        <Text className="ml-2 font-bold text-black">
                                            {format(permissionForm.fromTime, 'hh:mm a')}
                                        </Text>
                                    </Pressable>
                                </View>
                                <View className="flex-1">
                                    <Label text="To Time" />
                                    <Pressable
                                        onPress={() => showPicker('toTime', 'time')}
                                        className="bg-gray-50 border border-gray-100 rounded-xl h-14 px-4 flex-row items-center"
                                    >
                                        <Ionicons name="time-outline" size={18} color="#9ca3af" />
                                        <Text className="ml-2 font-bold text-black">
                                            {format(permissionForm.toTime, 'hh:mm a')}
                                        </Text>
                                    </Pressable>
                                </View>
                            </View>

                            {/* REMARKS */}
                            <Label text="Additional Remarks" />
                            <View className="bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 mb-8">
                                <TextInput
                                    placeholder="Enter any additional notes..."
                                    multiline
                                    numberOfLines={3}
                                    value={permissionForm.remarks}
                                    onChangeText={val => setPermissionForm((prev: any) => ({ ...prev, remarks: val }))}
                                    className="font-bold text-black min-h-[80px]"
                                    style={{ textAlignVertical: 'top' }}
                                />
                            </View>

                            {/* ACTIONS */}
                            <Pressable
                                onPress={() => handleGrantPermission(permissionForm)}
                                className="bg-main py-4 rounded-xl items-center mb-4 active:opacity-90"
                            >
                                <Text className="text-white font-black text-lg">
                                    Issue Pass
                                </Text>
                            </Pressable>

                            <Pressable onPress={() => setShowPermissionForm(false)}>
                                <Text className="text-gray-400 font-bold text-center">
                                    Discard Request
                                </Text>
                            </Pressable>
                        </ScrollView>
                    </View>
                </View>

                {/* PICKER MODAL */}
                {pickerMode.show && (
                    <Modal transparent animationType="fade">
                        <Pressable
                            style={styles.pickerOverlay}
                            onPress={() => setPickerMode({ ...pickerMode, show: false })}
                        >
                            <View style={styles.pickerContainer}>
                                {Platform.OS === 'ios' && (
                                    <View className="flex-row justify-between px-6 py-4 border-b border-gray-100">
                                        <Text className="font-bold text-gray-400">Select {pickerMode.type}</Text>
                                        <Pressable onPress={() => setPickerMode({ ...pickerMode, show: false })}>
                                            <Text className="text-blue-600 font-black">Done</Text>
                                        </Pressable>
                                    </View>
                                )}
                                <DateTimePicker
                                    value={permissionForm[pickerMode.field as any] || new Date()}
                                    mode={pickerMode.type}
                                    display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                                    is24Hour={false}
                                    onChange={onPickerChange}
                                    textColor="#000"
                                />
                            </View>
                        </Pressable>
                    </Modal>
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
    pickerOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.4)',
        justifyContent: 'flex-end',
    },
    pickerContainer: {
        backgroundColor: 'white',
        borderTopLeftRadius: 30,
        borderTopRightRadius: 30,
        paddingBottom: Platform.OS === 'ios' ? 40 : 0,
    },
});