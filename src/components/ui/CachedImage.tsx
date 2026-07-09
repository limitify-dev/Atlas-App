import React from 'react';
import { View, type ImageResizeMode, type StyleProp, type ViewStyle } from 'react-native';
import { Image as ExpoImage, type ImageContentFit, type ImageProps, type ImageSource } from 'expo-image';
import { cssInterop } from 'nativewind';

cssInterop(ExpoImage, { className: 'style' });

const RESIZE_MODE_TO_CONTENT_FIT: Record<string, ImageContentFit> = {
  cover: 'cover',
  contain: 'contain',
  stretch: 'fill',
  center: 'none',
  repeat: 'cover',
};

type CachedImageProps = Omit<ImageProps, 'source' | 'resizeMode'> & {
  source?: ImageSource | number | string | null;
  resizeMode?: ImageResizeMode;
  className?: string;
};

export function CachedImage({ source, resizeMode, contentFit, cachePolicy, ...rest }: CachedImageProps) {
  return (
    <ExpoImage
      source={source as ImageSource}
      contentFit={contentFit ?? (resizeMode ? RESIZE_MODE_TO_CONTENT_FIT[resizeMode] : 'cover')}
      cachePolicy={cachePolicy ?? 'memory-disk'}
      {...rest}
    />
  );
}

type CachedImageBackgroundProps = CachedImageProps & {
  style?: StyleProp<ViewStyle>;
  imageStyle?: ImageProps['style'];
  children?: React.ReactNode;
};

export function CachedImageBackground({
  source,
  resizeMode,
  contentFit,
  cachePolicy,
  style,
  imageStyle,
  children,
  ...rest
}: CachedImageBackgroundProps) {
  return (
    <View style={style}>
      <ExpoImage
        source={source as ImageSource}
        contentFit={contentFit ?? (resizeMode ? RESIZE_MODE_TO_CONTENT_FIT[resizeMode] : 'cover')}
        cachePolicy={cachePolicy ?? 'memory-disk'}
        style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, imageStyle]}
        {...rest}
      />
      {children}
    </View>
  );
}

export function prefetchImageUris(uris: (string | null | undefined)[]): Promise<void> {
  const cleanUris = Array.from(new Set(uris.filter((value): value is string => !!value)));
  if (!cleanUris.length) return Promise.resolve();
  return ExpoImage.prefetch(cleanUris, 'memory-disk').then(() => undefined);
}
