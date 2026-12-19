import React from 'react';
import { Pressable, Text, StyleSheet, type PressableProps, type ViewStyle } from 'react-native';
import { theme } from '../../theme/theme';

type ButtonVariant = 'primary' | 'outline' | 'danger';

type PrimaryButtonProps = Omit<PressableProps, 'style'> & {
  title: string;
  variant?: ButtonVariant;
  style?: ViewStyle;
};

export function PrimaryButton({
  title,
  variant = 'primary',
  disabled,
  style,
  ...props
}: PrimaryButtonProps) {
  return (
    <Pressable
      disabled={disabled}
      style={({ pressed }) => [
        styles.base,
        variant === 'primary' && styles.primary,
        variant === 'outline' && styles.outline,
        variant === 'danger' && styles.danger,
        pressed && !disabled && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}
      {...props}
    >
      <Text
        style={[
          styles.text,
          variant === 'outline' && styles.outlineText,
          variant === 'danger' && styles.dangerText,
        ]}
      >
        {title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    borderRadius: theme.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: {
    backgroundColor: theme.colors.primary,
  },
  outline: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  danger: {
    backgroundColor: theme.colors.statusDangerBg,
    borderWidth: 1,
    borderColor: theme.colors.statusDanger,
  },
  pressed: {
    opacity: 0.85,
  },
  disabled: {
    opacity: 0.5,
  },
  text: {
    ...theme.typography.bodyBold,
    color: theme.colors.textInverse,
  },
  outlineText: {
    color: theme.colors.text,
  },
  dangerText: {
    color: theme.colors.statusDanger,
  },
});