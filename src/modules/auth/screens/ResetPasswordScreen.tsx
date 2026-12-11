import React, { useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { showSuccessToast } from '../../../components';
import { useTheme } from '../../../theme';
import { AuthButton } from '../components/AuthButton';
import { AppTextInputRef, AuthInput } from '../components/AuthInput';
import { AuthLogo } from '../components/AuthLogo';
import { useAuth, useFocusOnScreenEnter } from '../hooks';

interface ResetPasswordScreenProps {
  initialEmail?: string;
  onNavigateToLogin?: () => void;
  onResetSuccess?: () => void;
}

export const ResetPasswordScreen: React.FC<ResetPasswordScreenProps> = ({
  initialEmail = '',
  onNavigateToLogin,
  onResetSuccess,
}) => {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const isTablet = windowWidth >= 600;
  const { colors, borderRadius } = useTheme();

  const [email, setEmail] = useState(initialEmail);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const { resetPassword, isLoading, error, clearError } = useAuth();

  const emailRef = useRef<AppTextInputRef | null>(null);
  const newPasswordRef = useRef<AppTextInputRef | null>(null);
  const confirmPasswordRef = useRef<AppTextInputRef | null>(null);

  useFocusOnScreenEnter(initialEmail ? newPasswordRef : emailRef, true, 180);

  const passwordRules = useMemo(() => {
    const hasMinLength = newPassword.length >= 6;
    const hasLetter = /[A-Za-z]/.test(newPassword);
    const hasNumber = /\d/.test(newPassword);
    const matchesConfirm =
      Boolean(newPassword) && Boolean(confirmPassword) && newPassword === confirmPassword;
    return [
      { key: 'length', label: 'At least 6 characters', met: hasMinLength },
      { key: 'letter', label: 'Contains at least one letter', met: hasLetter },
      { key: 'number', label: 'Contains at least one number', met: hasNumber },
      { key: 'match', label: 'Passwords match', met: matchesConfirm },
    ];
  }, [confirmPassword, newPassword]);

  const allRulesMet = useMemo(() => passwordRules.every(r => r.met), [passwordRules]);

  const handleReset = async () => {
    setValidationError(null);
    clearError();
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      setValidationError('Email address is required');
      return;
    }
    if (!allRulesMet) {
      setValidationError('Please meet all password requirements');
      return;
    }

    const success = await resetPassword(trimmedEmail, newPassword);
    if (success) {
      setNewPassword('');
      setConfirmPassword('');
      showSuccessToast(
        'Password Reset Successful',
        'You can now sign in with your new password.',
      );
      if (onResetSuccess) {
        onResetSuccess();
      } else if (onNavigateToLogin) {
        onNavigateToLogin();
      }
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: Math.max(insets.top + 12, 20),
            paddingBottom: Math.max(insets.bottom + 20, 24),
          },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={isTablet ? styles.tabletCenterContainer : styles.fullWidthContainer}>
          {/* Top Navigation Row */}
          <View style={styles.topNavRow}>
            {onNavigateToLogin ? (
              <TouchableOpacity
                onPress={() => {
                  setNewPassword('');
                  setConfirmPassword('');
                  clearError();
                  onNavigateToLogin();
                }}
                activeOpacity={0.7}
                style={[
                  styles.backBtn,
                  { backgroundColor: colors.surfaceVariant, borderColor: colors.border },
                ]}
              >
                <Ionicons name="chevron-back" size={20} color={colors.textPrimary} />
              </TouchableOpacity>
            ) : (
              <View style={styles.navPlaceholder} />
            )}

            <View style={[styles.badgePill, { backgroundColor: colors.surfaceVariant }]}>
              <Text style={[styles.badgePillText, { color: colors.primary }]}>NEW PASSWORD</Text>
            </View>
          </View>

          {/* Brand Logo Header */}
          <AuthLogo size="medium" tagline="Set a new secure password for your account" />

          {/* Header */}
          <View style={styles.headerSection}>
            <Text style={[styles.title, { color: colors.textPrimary }]}>
              Create New Password
            </Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Enter your registered email and choose a strong new password.
            </Text>
          </View>

          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                borderRadius: borderRadius.xl,
              },
            ]}
          >
            <AuthInput
              inputRef={emailRef}
              label="Registered Email *"
              iconName="mail-outline"
              placeholder="Enter registered email"
              value={email}
              onChangeText={text => {
                setEmail(text);
                if (validationError) setValidationError(null);
              }}
              autoCapitalize="none"
              keyboardType="email-address"
              returnKeyType="next"
              autoFocus={!initialEmail}
              onSubmitEditing={() => newPasswordRef.current?.focus()}
            />

            <AuthInput
              inputRef={newPasswordRef}
              label="New Password *"
              iconName="lock-closed-outline"
              placeholder="Enter new password"
              value={newPassword}
              onChangeText={text => {
                setNewPassword(text);
                if (validationError) setValidationError(null);
              }}
              secureTextEntry
              returnKeyType="next"
              autoFocus={Boolean(initialEmail)}
              onSubmitEditing={() => confirmPasswordRef.current?.focus()}
            />

            <AuthInput
              inputRef={confirmPasswordRef}
              label="Confirm New Password *"
              iconName="shield-checkmark-outline"
              placeholder="Enter confirm new password"
              value={confirmPassword}
              onChangeText={text => {
                setConfirmPassword(text);
                if (validationError) setValidationError(null);
              }}
              secureTextEntry
              returnKeyType="done"
              onSubmitEditing={handleReset}
              error={validationError || error || undefined}
            />

            <View
              style={[
                styles.checklistBox,
                {
                  backgroundColor: colors.surfaceVariant,
                  borderColor: colors.border,
                  borderRadius: borderRadius.md,
                },
              ]}
            >
              <Text style={[styles.checklistTitle, { color: colors.textPrimary }]}>
                Password Requirements
              </Text>
              {passwordRules.map(rule => (
                <View key={rule.key} style={styles.checklistRow}>
                  <Ionicons
                    name={rule.met ? 'checkmark-circle' : 'ellipse-outline'}
                    size={15}
                    color={rule.met ? colors.success : colors.textTertiary}
                    style={styles.checklistIcon}
                  />
                  <Text
                    style={[
                      styles.checklistText,
                      { color: rule.met ? colors.success : colors.textSecondary },
                    ]}
                  >
                    {rule.label}
                  </Text>
                </View>
              ))}
            </View>

            <AuthButton
              title="Reset Password"
              loadingTitle="Resetting Password..."
              loading={isLoading}
              disabled={!email.trim() || !allRulesMet}
              onPress={handleReset}
            />
          </View>

          {onNavigateToLogin ? (
            <View style={styles.footerContainer}>
              <Text style={[styles.footerText, { color: colors.textSecondary }]}>
                Remembered your password?
              </Text>
              <TouchableOpacity
                onPress={() => {
                  setNewPassword('');
                  setConfirmPassword('');
                  clearError();
                  onNavigateToLogin();
                }}
              >
                <Text style={[styles.footerLink, { color: colors.primary }]}>Sign In</Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    flexGrow: 1,
  },
  fullWidthContainer: {
    width: '100%',
  },
  tabletCenterContainer: {
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
  },
  topNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  navPlaceholder: {
    width: 38,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  badgePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  badgePillText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  headerSection: {
    marginBottom: 14,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 13.5,
    lineHeight: 19,
  },
  card: {
    padding: 18,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
  },
  checklistBox: {
    borderWidth: 1,
    padding: 10,
    marginBottom: 10,
    gap: 5,
  },
  checklistTitle: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 2,
  },
  checklistRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  checklistIcon: {
    marginRight: 6,
  },
  checklistText: {
    fontSize: 12,
    fontWeight: '600',
  },
  footerContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 20,
  },
  footerText: {
    fontSize: 13.5,
  },
  footerLink: {
    fontSize: 13.5,
    fontWeight: '800',
    marginLeft: 6,
  },
});
