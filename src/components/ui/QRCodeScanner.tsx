import React, { useEffect, useRef } from 'react';
import { View, Text, Pressable, StyleSheet, Dimensions, Image, Modal } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import qrCodeLogo from "@assets/overlay.png";

const { width, height } = Dimensions.get('window');
const SCAN_AREA_SIZE = width * 0.75;

export default function QRCodeScanner({ isVisible, onClose, onScan }: any) {
    const [permission, requestPermission] = useCameraPermissions();
    const scannedRef = useRef(false);

    useEffect(() => {
        if (isVisible) {
            scannedRef.current = false;
            if (!permission?.granted) requestPermission();
        }
    }, [isVisible]);

    if (!isVisible) return null;

    return (
        <Modal
            visible={isVisible}
            transparent
            animationType="fade"
            statusBarTranslucent
        >
            <View style={StyleSheet.absoluteFill} className="bg-black">

                {/* 1. ABSOLUTE VIEW BEHIND (Background Layer) */}
                <View style={StyleSheet.absoluteFill}>
                    <Image
                        source={qrCodeLogo}
                        style={{ width: width, height: height }}
                        resizeMode="cover" // Use 'cover' to ensure it fills every corner of the screen
                    // className="opacity-90"
                    />
                </View>

                {/* 2. THE APPLE GLASS BLUR (Frosted Layer) */}
                <BlurView intensity={20} tint="dark" style={StyleSheet.absoluteFill} />

                {/* 3. CONTENT LAYER */}
                <View className="flex-1 items-center justify-center">

                    {/* Header branding with local image tag */}
                    <View className="items-center mb-12 mt-20">
                        <View className="bg-black/20 p-4 rounded-[24px] mb-4 border border-white/20">
                            <Ionicons name='qr-code' size={28} color={"#FFFFFF"} />
                        </View>
                        <Text className="text-gray-800 text-3xl font-n-black tracking-tight">Scan Card</Text>
                        <Text className="text-gray-500 text-base mt-2 px-10 text-center leading-5 font-n-medium">
                            Position the code within the frame below
                        </Text>
                    </View>

                    {/* FLOATING CAMERA WINDOW */}
                    <View
                        style={{
                            width: SCAN_AREA_SIZE,
                            height: SCAN_AREA_SIZE,
                            shadowColor: '#000',
                            shadowOffset: { width: 0, height: 25 },
                            shadowOpacity: 0.6,
                            shadowRadius: 35,
                        }}
                        className="rounded-[54px] overflow-hidden bg-black"
                    >
                        {permission?.granted ? (
                            <CameraView
                                style={StyleSheet.absoluteFill}
                                facing="back"
                                onBarcodeScanned={({ data }) => {
                                    if (!scannedRef.current) {
                                        scannedRef.current = true;
                                        onScan(data);
                                    }
                                }}
                                barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
                            />
                        ) : (
                            <View className="flex-1 items-center justify-center p-8">
                                <Text className="text-white text-center font-n-bold">
                                    Camera access is required
                                </Text>
                            </View>
                        )}
                        <View className="absolute inset-10 border border-white/10 rounded-[32px]" />
                    </View>

                    {/* Footer Action */}
                    <View className="mt-16 items-center">
                        <Pressable
                            onPress={onClose}
                            className="w-16 h-16 rounded-full bg-white items-center justify-center shadow-2xl active:scale-95 transition-all"
                        >
                            <Ionicons name="close" size={32} color="black" />
                        </Pressable>
                        <Text className="text-black/60 font-n-black mt-4 uppercase tracking-[3px] text-[9px]">
                            Dismiss
                        </Text>
                    </View>
                </View>
            </View>
        </Modal>
    );
}