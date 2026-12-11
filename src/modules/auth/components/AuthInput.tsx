import React, { useMemo, useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  View,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme } from '../../../theme';

export type AppTextInputRef = React.ComponentRef<typeof TextInput>;

export interface AuthInputProps extends TextInputProps {
  label: string;
  iconName?: string;
  error?: string;
  /** Set to true to highlight border red without displaying an error message below */
  hasError?: boolean;
  /** Forwarded ref to the underlying TextInput for auto-focus and keyboard chaining */
  inputRef?: React.Ref<AppTextInputRef>;
  /** Use 42px compact height for dense forms (default is 44px) */
  compact?: boolean;
  /** Optional trailing element inside the input wrapper (e.g., Verified badge / Verify CTA) */
  rightAdornment?: React.ReactNode;
  /** Optional leading element inside the input wrapper (e.g., +91 prefix) */
  prefixAdornment?: React.ReactNode;
  /** Optional helper/status content rendered below the input and above errors */
  statusContent?: React.ReactNode;
}

export const AuthInput: React.FC<AuthInputProps> = ({
  label,
  iconName,
  error,
  hasError,
  inputRef,
  compact = false,
  multiline = false,
  secureTextEntry,
  editable = true,
  rightAdornment,
  prefixAdornment,
  statusContent,
  style,
  onFocus,
  onBlur,
  ...props
}) => {
  const { colors, borderRadius } = useTheme();
  const [isFocused, setIsFocused] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const isPassword = !!secureTextEntry;
  const showErrorBorder = Boolean(error || hasError);

  const dynamicStyles = useMemo(
    () => ({
      label: { color: colors.textPrimary },
      wrapper: {
        backgroundColor: editable ? colors.surface : colors.surfaceVariant,
        borderColor: showErrorBorder
          ? colors.error
          : isFocused
          ? colors.primary
          : colors.border,
        borderWidth: isFocused || showErrorBorder ? 1.5 : 1.2,
        borderRadius: borderRadius.md,
      },
      input: {
        color: editable ? colors.textPrimary : colors.textSecondary,
      },
      errorText: { color: colors.error },
    }),
    [borderRadius.md, colors, editable, isFocused, showErrorBorder],
  );

  return (
    <View style={styles.container}>
      <Text style={[styles.label, dynamicStyles.label]}>{label}</Text>

      <View
        style={[
          styles.inputWrapper,
          compact ? styles.inputWrapperCompact : styles.inputWrapperDefault,
          multiline && styles.inputWrapperMultiline,
          dynamicStyles.wrapper,
        ]}
      >
        {iconName ? (
          <Ionicons
            name={iconName}
            size={18}
            color={
              showErrorBorder
                ? colors.error
                : isFocused
                ? colors.primary
                : colors.textSecondary
            }
            style={multiline ? styles.leadingIconMultiline : styles.leadingIcon}
          />
        ) : null}

        {prefixAdornment}

        <TextInput
          ref={inputRef}
          style={[
            styles.input,
            multiline && styles.inputMultiline,
            dynamicStyles.input,
            style,
          ]}
          placeholderTextColor={colors.inputPlaceholder}
          editable={editable}
          multiline={multiline}
          onFocus={e => {
            setIsFocused(true);
            onFocus?.(e);
          }}
          onBlur={e => {
            setIsFocused(false);
            onBlur?.(e);
          }}
          secureTextEntry={isPassword && !showPassword}
          {...props}
        />

        {rightAdornment}

        {isPassword ? (
          <TouchableOpacity
            onPress={() => setShowPassword(prev => !prev)}
            style={styles.eyeButton}
            activeOpacity={0.7}
            accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
          >
            <Ionicons
              name={showPassword ? 'eye-off-outline' : 'eye-outline'}
              size={19}
              color={colors.textSecondary}
            />
          </TouchableOpacity>
        ) : null}
      </View>

      {statusContent}

      {error ? (
        <View style={styles.errorRow}>
          <Ionicons
            name="alert-circle-outline"
            size={13}
            color={colors.error}
            style={styles.errorIcon}
          />
          <Text style={[styles.errorText, dynamicStyles.errorText]}>{error}</Text>
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 11,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '700',
    marginBottom: 4,
    letterSpacing: 0.2,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 11,
  },
  inputWrapperDefault: {
    height: 44,
  },
  inputWrapperCompact: {
    height: 42,
  },
  inputWrapperMultiline: {
    height: undefined,
    minHeight: 62,
    paddingHorizontal: 10,
    paddingVertical: 8,
    alignItems: 'flex-start',
  },
  leadingIcon: {
    marginRight: 9,
  },
  leadingIconMultiline: {
    marginRight: 9,
    marginTop: 2,
  },
  input: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '500',
    paddingVertical: 0,
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  inputMultiline: {
    minHeight: 44,
    textAlignVertical: 'top',
  },
  eyeButton: {
    padding: 5,
    marginLeft: 4,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  errorIcon: {
    marginRight: 4,
  },
  errorText: {
    fontSize: 11.5,
    fontWeight: '600',
    flex: 1,
  },
});
