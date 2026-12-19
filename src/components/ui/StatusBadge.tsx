import React from 'react';
import { View, Text, StyleSheet, type ViewStyle } from 'react-native';
import { theme } from '../../theme/theme';

export type StatusVariant = 'ok' | 'warning' | 'danger' | 'neutral' | 'primary';

type StatusBadgeProps = {
  label: string;
  variant?: StatusVariant;
  style?: ViewStyle;
};

const variantStyles: Record<StatusVariant, { bg: string; text: string }> = {
  ok: { bg: theme.colors.statusOkBg, text: theme.colors.statusOk },
  warning: { bg: theme.colors.statusWarningBg, text: theme.colors.statusWarning },
  danger: { bg: theme.colors.statusDangerBg, text: theme.colors.statusDanger },
  primary: { bg: theme.colors.primarySoft, text: theme.colors.primary },
  neutral: { bg: theme.colors.surfaceMuted, text: theme.colors.textMuted },
};

export function StatusBadge({ label, variant = 'neutral', style }: StatusBadgeProps) {
  const colors = variantStyles[variant];
  return (
    <View style={[styles.badge, { backgroundColor: colors.bg }, style]}>
      <Text style={[styles.text, { color: colors.text }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radius.pill,
  },
  text: {
    ...theme.typography.badge,
  },
});