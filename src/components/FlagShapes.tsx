import React, { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { colors } from '../theme/colors';

export interface FlagRhombusProps {
  width: number;
  height: number;
  color?: string;
}

/**
 * Rhombus drawn without an SVG dependency. The rotation and the vertical squash live on
 * separate views because Android cannot render the skew they produce when combined.
 */
export function FlagRhombus({
  width,
  height,
  color = colors.flagYellow,
}: FlagRhombusProps) {
  const side = width / Math.SQRT2;
  return (
    <View style={[styles.center, { width, height }]}>
      <View
        style={[
          styles.center,
          { width, height: width, transform: [{ scaleY: height / width }] },
        ]}
      >
        <View
          style={{
            width: side,
            height: side,
            backgroundColor: color,
            transform: [{ rotate: '45deg' }],
          }}
        />
      </View>
    </View>
  );
}

export interface FlagDiscProps {
  size: number;
  color?: string;
  bandColor?: string;
  children?: ReactNode;
}

/** The flag's blue globe with its white band, using the official construction ratios. */
export function FlagDisc({
  size,
  color = colors.flagBlue,
  bandColor = colors.white,
  children,
}: FlagDiscProps) {
  // The globe is 7 modules wide; the band is an arc centered 1.5 across and 10.5 down.
  const unit = size / 7;
  const outerRadius = unit * 8.5;
  return (
    <View
      style={[
        styles.disc,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: color },
      ]}
    >
      <View
        style={{
          position: 'absolute',
          left: unit * 1.5 - outerRadius,
          top: unit * 10.5 - outerRadius,
          width: outerRadius * 2,
          height: outerRadius * 2,
          borderRadius: outerRadius,
          borderWidth: unit * 0.5,
          borderColor: bandColor,
        }}
      />
      {children}
    </View>
  );
}

export interface MicIconProps {
  size: number;
  color: string;
}

export function MicIcon({ size, color }: MicIconProps) {
  const stroke = size * 0.09;
  return (
    <View style={{ width: size, height: size, alignItems: 'center' }}>
      <View
        style={{
          width: size * 0.34,
          height: size * 0.58,
          borderRadius: size * 0.17,
          backgroundColor: color,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: size * 0.36,
          width: size * 0.62,
          height: size * 0.4,
          borderWidth: stroke,
          borderTopWidth: 0,
          borderColor: color,
          borderBottomLeftRadius: size * 0.31,
          borderBottomRightRadius: size * 0.31,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: size * 0.74,
          width: stroke,
          height: size * 0.16,
          backgroundColor: color,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: size * 0.88,
          width: size * 0.38,
          height: stroke,
          borderRadius: stroke / 2,
          backgroundColor: color,
        }}
      />
    </View>
  );
}

export function PlayIcon({ size, color }: { size: number; color: string }) {
  return (
    <View
      style={{
        width: 0,
        height: 0,
        borderTopWidth: size / 2,
        borderBottomWidth: size / 2,
        borderLeftWidth: size * 0.85,
        borderTopColor: 'transparent',
        borderBottomColor: 'transparent',
        borderLeftColor: color,
      }}
    />
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  disc: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
