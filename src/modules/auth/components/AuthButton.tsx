import React, { useMemo } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableOpacityProps,
  View,
} from 'react-native';
import { useTheme } from '../../../theme';

interface AuthButtonProps extends TouchableOpacityProps {
  title: string;
  loadingTitle?: string;
  loading?: boolean;
  compact?: boolean;
  variant?: 'primary' | 'secondary' | 'outline';
}

export const AuthButton: React.FC<AuthButtonProps> = ({
  title,
  loadingTitle,
  loading = false,
  disabled = false,
  compact = false,
  variant = 'primary',
  style,
  ...props
}) => {
  const { colors, borderRadius } = useTheme();

  const isOutline = variant === 'outline';
  const isSecondary = variant === 'secondary';

  const backgroundColor = isOutline
    ? 'transparent'
    : isSecondary
    ? colors.surfaceVariant
    : disabled
    ? colors.surfaceVariant
    : colors.primary;

  const textColor = isOutline
    ? colors.primary
    : isSecondary
    ? colors.textPrimary
    : disabled
    ? colors.textTertiary
    : colors.onPrimary;

  const borderColor = isOutline ? colors.primary : 'transparent';

  const dynamicStyle = useMemo(
    () => ({
      backgroundColor,
      borderColor,
      borderWidth: isOutline ? 1.4 : 0,
      borderRadius: borderRadius.md,
      shadowColor: disabled || isOutline ? 'transparent' : colors.primary,
      shadowOpacity: disabled || isOutline ? 0 : 0.22,
      elevation: disabled || isOutline ? 0 : 2,
    }),
    [backgroundColor, borderColor, borderRadius.md, colors.primary, disabled, isOutline],
  );

  return (
    <TouchableOpacity
      style={[
        styles.button,
        compact ? styles.buttonCompact : styles.buttonDefault,
        dynamicStyle,
        style,
      ]}
      disabled={disabled || loading}
      activeOpacity={0.85}
      {...props}
    >
      {loading ? (
        <View style={styles.loadingRow}>
          <ActivityIndicator color={textColor} size="small" />
          <Text style={[styles.buttonText, styles.loadingText, { color: textColor }]}>
            {loadingTitle || title}
          </Text>
        </View>
      ) : (
        <Text style={[styles.buttonText, { color: textColor }]}>{title}</Text>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginTop: 6,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 5,
  },
  buttonDefault: {
    height: 44,
  },
  buttonCompact: {
    height: 42,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    fontSize: 14.5,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  loadingText: {
    marginLeft: 8,
  },
});
