import React from 'react';
import { Host, Button as SwiftButton, Text as SwiftText } from '@expo/ui/swift-ui';
import { fixedSize, frame, glassEffect } from '@expo/ui/swift-ui/modifiers';
import type { ComponentProps } from 'react';

type Symbol = ComponentProps<typeof SwiftButton>['systemImage'];

/** Native SwiftUI glass button (Apple's own button), icon-only or with a short text such as initials. */
export function GlassIconButton({
  symbol,
  text,
  onPress,
  color,
  size = 'regular',
}: {
  symbol?: Symbol;
  text?: string;
  onPress: () => void;
  color: string;
  size?: 'small' | 'regular' | 'large';
}) {
  const dim = size === 'large' ? 52 : size === 'small' ? 32 : 40;
  const sized = [frame({ width: dim, height: dim }), glassEffect({ glass: { variant: 'regular', interactive: true }, shape: 'circle' })];
  return (
    <Host matchContents>
      {text ? (
        <SwiftButton variant="plain" controlSize={size} color={color} onPress={onPress} modifiers={sized}>
          <SwiftText size={size === 'large' ? 17 : 15} weight="bold" color={color} lineLimit={1} modifiers={[fixedSize()]}>
            {text}
          </SwiftText>
        </SwiftButton>
      ) : (
        <SwiftButton variant="plain" controlSize={size} color={color} systemImage={symbol} onPress={onPress} modifiers={sized} />
      )}
    </Host>
  );
}
