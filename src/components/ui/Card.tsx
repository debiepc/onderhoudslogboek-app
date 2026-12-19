import React from 'react';
import { View, StyleSheet, type ViewProps } from 'react-native';
import { theme } from '../../theme/theme';

type CardProps = ViewProps & {
  padded?: boolean;
};

export function Card({ style, padded = true, ...props }: CardProps) {
  return (
    <View
      style={[styles.card, padded && styles.padded, style]}
      {...props}
    />
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  padded: {
    padding: theme.spacing.lg,
  },
});