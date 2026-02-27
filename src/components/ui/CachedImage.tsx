import React, { useEffect, useMemo } from 'react';
import {
  Image as RNImage,
  ImageBackground as RNImageBackground,
  type ImageBackgroundProps,
  type ImageProps,
  type ImageSourcePropType,
  type ImageURISource,
} from 'react-native';

const prefetchedUris = new Set<string>();
const prefetchingUris = new Set<string>();

function extractUri(source?: ImageSourcePropType): string | null {
  if (!source) return null;

  if (Array.isArray(source)) {
    for (const item of source) {
      if (item && typeof item === 'object' && 'uri' in item && item.uri) {
        return item.uri;
      }
    }
    return null;
  }

  if (typeof source === 'object' && 'uri' in source && source.uri) {
    return source.uri;
  }

  return null;
}

function prefetchUri(uri: string): Promise<boolean> {
  if (!uri || prefetchedUris.has(uri) || prefetchingUris.has(uri)) {
    return Promise.resolve(true);
  }
  prefetchingUris.add(uri);

  return RNImage.prefetch(uri)
    .then((ok) => {
      if (ok) prefetchedUris.add(uri);
      return ok;
    })
    .catch(() => false)
    .finally(() => {
      prefetchingUris.delete(uri);
    });
}

function toCachedUriSource(source: ImageURISource): ImageURISource {
  return {
    ...source,
    cache: source.cache || 'force-cache',
  };
}

function normalizeSource(source?: ImageSourcePropType): ImageSourcePropType | undefined {
  if (!source) return source;

  if (Array.isArray(source)) {
    return source.map((item) => {
      if (item && typeof item === 'object' && 'uri' in item && item.uri) {
        return toCachedUriSource(item as ImageURISource);
      }
      return item;
    });
  }

  if (typeof source === 'object' && 'uri' in source && source.uri) {
    return toCachedUriSource(source as ImageURISource);
  }

  return source;
}

export function prefetchImageUris(uris: (string | null | undefined)[]): Promise<void> {
  const cleanUris = Array.from(new Set(uris.filter((value): value is string => !!value)));
  if (!cleanUris.length) return Promise.resolve();
  return Promise.all(cleanUris.map((uri) => prefetchUri(uri))).then(() => undefined);
}

function usePrefetchImageSource(source?: ImageSourcePropType) {
  useEffect(() => {
    const uri = extractUri(source);
    if (!uri) return;
    prefetchUri(uri);
  }, [source]);
}

type CachedImageProps = Omit<ImageProps, 'source'> & {
  source?: ImageSourcePropType;
};

type CachedImageBackgroundProps = Omit<ImageBackgroundProps, 'source'> & {
  source?: ImageSourcePropType;
};

export function CachedImage({ source, ...rest }: CachedImageProps) {
  usePrefetchImageSource(source);
  const normalizedSource = useMemo(() => normalizeSource(source), [source]);
  return <RNImage source={normalizedSource} {...rest} />;
}

export function CachedImageBackground({
  source,
  children,
  ...rest
}: CachedImageBackgroundProps) {
  usePrefetchImageSource(source);
  const normalizedSource = useMemo(() => normalizeSource(source), [source]);
  return (
    <RNImageBackground source={normalizedSource} {...rest}>
      {children}
    </RNImageBackground>
  );
}
