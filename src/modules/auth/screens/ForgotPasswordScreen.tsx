import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import { OtpInput, OtpInputRef } from '../components/OtpInput';
import { useAuth, useFocusOnScreenEnter } from '../hooks';

interface ForgotPasswordScreenProps {
  onNavigateToLogin?: () => void;
  onNavigateToResetPassword?: (email?: string) => void;
  onResetSuccess?: () => void;
}

type RecoveryStep = 'email' | 'otp' | 'password';

const RESEND_COOLDOWN_SECONDS = 60;

function formatCooldown(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const ForgotPasswordScreen: React.FC<ForgotPasswordScreenProps> = ({
  onNavigateToLogin,
  onResetSuccess,
}) => {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const isTablet = windowWidth >= 600;
  const { colors, borderRadius } = useTheme();

  const {
    requestPasswordReset,
    sendVerificationOtp,
    verifyOtp,
    resetPassword,
    isLoading,
    error,
    clearError,
  } = useAuth();

  const [step, setStep] = useState<RecoveryStep>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [cooldown, setCooldown] = useState(0);

  const [emailError, setEmailError] = useState<string | null>(null);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  // Temporary reset_token held strictly in memory (never persisted, logged, or put in route params)
  const resetTokenRef = useRef<string | null>(null);

  const emailRef = useRef<AppTextInputRef | null>(null);
  const otpRef = useRef<OtpInputRef | null>(null);
  const newPasswordRef = useRef<AppTextInputRef | null>(null);
  const confirmPasswordRef = useRef<AppTextInputRef | null>(null);
  const stepFocusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useFocusOnScreenEnter(emailRef, step === 'email', 180);

  const clearSensitiveState = () => {
    resetTokenRef.current = null;
    setOtp('');
    setNewPassword('');
    setConfirmPassword('');
    setEmailError(null);
    setOtpError(null);
    setPasswordError(null);
    clearError();
  };

  useEffect(() => {
    return () => {
      resetTokenRef.current = null;
      if (stepFocusTimerRef.current) {
        clearTimeout(stepFocusTimerRef.current);
      }
    };
  }, []);

  // Resend cooldown countdown timer (MM:SS)
  useEffect(() => {
    if (cooldown <= 0) {
      return undefined;
    }
    const interval = setInterval(() => {
      setCooldown(prev => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [cooldown]);

  // Focus primary control when transitioning between steps
  useEffect(() => {
    if (stepFocusTimerRef.current) {
      clearTimeout(stepFocusTimerRef.current);
    }

    if (step === 'otp') {
      stepFocusTimerRef.current = setTimeout(() => {
        otpRef.current?.focusFirst();
      }, 180);
    } else if (step === 'password') {
      stepFocusTimerRef.current = setTimeout(() => {
        newPasswordRef.current?.focus();
      }, 180);
    }

    return () => {
      if (stepFocusTimerRef.current) {
        clearTimeout(stepFocusTimerRef.current);
      }
    };
  }, [step]);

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

  const allPasswordRulesMet = useMemo(
    () => passwordRules.every(rule => rule.met),
    [passwordRules],
  );

  const handleBackPress = () => {
    if (step === 'email') {
      clearSensitiveState();
      onNavigateToLogin?.();
    } else if (step === 'otp') {
      resetTokenRef.current = null;
      setOtp('');
      setOtpError(null);
      setCooldown(0);
      clearError();
      setStep('email');
    } else {
      setNewPassword('');
      setConfirmPassword('');
      setPasswordError(null);
      clearError();
      setStep('otp');
    }
  };

  // Step 1: Send Verification Code
  const handleSendCode = async () => {
    setEmailError(null);
    clearError();

    const cleanEmail = email.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!cleanEmail) {
      setEmailError('Email address is required');
      return;
    }
    if (!emailRegex.test(cleanEmail)) {
      setEmailError('Please enter a valid email address');
      return;
    }

    const res = await requestPasswordReset(cleanEmail);
    if (res.success) {
      resetTokenRef.current = res.resetToken || null;
      await sendVerificationOtp('email', cleanEmail, 'forgot_password');
      setOtp('');
      setOtpError(null);
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setStep('otp');
    }
  };

  // Step 2: Change Email
  const handleChangeEmail = () => {
    resetTokenRef.current = null;
    setOtp('');
    setOtpError(null);
    setCooldown(0);
    clearError();
    setStep('email');
    if (stepFocusTimerRef.current) {
      clearTimeout(stepFocusTimerRef.current);
    }
    stepFocusTimerRef.current = setTimeout(() => {
      emailRef.current?.focus();
    }, 180);
  };

  // Step 2: Resend OTP
  const handleResendCode = async () => {
    if (cooldown > 0 || isLoading) {
      return;
    }
    const cleanEmail = email.trim();
    setOtp('');
    setOtpError(null);
    clearError();

    const ok = await sendVerificationOtp('email', cleanEmail, 'forgot_password');
    if (ok) {
      setCooldown(RESEND_COOLDOWN_SECONDS);
      if (stepFocusTimerRef.current) {
        clearTimeout(stepFocusTimerRef.current);
      }
      stepFocusTimerRef.current = setTimeout(() => {
        otpRef.current?.focusFirst();
      }, 180);
    }
  };

  // Step 2: Verify OTP
  const handleVerifyOtp = async () => {
    setOtpError(null);
    clearError();
    const cleanOtp = otp.replace(/\D/g, '');
    if (cleanOtp.length !== 6) {
      setOtpError('Please enter the 6-digit verification code');
      return;
    }

    const result = await verifyOtp('email', email.trim(), cleanOtp, 'forgot_password');
    if (result.verified) {
      if (result.resetToken) {
        resetTokenRef.current = result.resetToken;
      }
      setPasswordError(null);
      setStep('password');
    }
  };

  // Step 3: Create New Password & Return to Login
  const handleResetPassword = async () => {
    setPasswordError(null);
    clearError();

    if (!allPasswordRulesMet) {
      setPasswordError('Please meet all password requirements before continuing');
      return;
    }

    const cleanEmail = email.trim();
    const token = resetTokenRef.current;
    const success = await resetPassword(cleanEmail, newPassword, token);

    if (success) {
      clearSensitiveState();
      setEmail('');
      setCooldown(0);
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

  const stepNumber = step === 'email' ? 1 : step === 'otp' ? 2 : 3;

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
          {/* Top Nav Row */}
          <View style={styles.topNavRow}>
            <TouchableOpacity
              onPress={handleBackPress}
              activeOpacity={0.7}
              style={[
                styles.backBtn,
                { backgroundColor: colors.surfaceVariant, borderColor: colors.border },
              ]}
            >
              <Ionicons name="chevron-back" size={20} color={colors.textPrimary} />
            </TouchableOpacity>

            <View style={[styles.badgePill, { backgroundColor: colors.surfaceVariant }]}>
              <Text style={[styles.badgePillText, { color: colors.primary }]}>
                STEP {stepNumber} OF 3
              </Text>
            </View>
          </View>

          {/* Brand Logo Header */}
          <AuthLogo size="medium" tagline="Recover your partner account securely" />

          {/* Sequential Step Indicator */}
          <View style={styles.stepProgressRow}>
            {(['email', 'otp', 'password'] as const).map((s, idx) => {
              const isCompleted = stepNumber > idx + 1;
              const isActive = stepNumber === idx + 1;
              return (
                <View
                  key={s}
                  style={[
                    styles.stepBar,
                    {
                      backgroundColor:
                        isActive || isCompleted ? colors.primary : colors.border,
                    },
                  ]}
                />
              );
            })}
          </View>

          {/* Header */}
          <View style={styles.headerSection}>
            <Text style={[styles.title, { color: colors.textPrimary }]}>
              {step === 'email'
                ? 'Forgot Password'
                : step === 'otp'
                ? 'Verify Your Email'
                : 'Create New Password'}
            </Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              {step === 'email'
                ? 'Enter your registered email address to receive a 6-digit verification code.'
                : step === 'otp'
                ? 'Enter the 6-digit verification code sent to your email address.'
                : 'Set a strong new password for your LB Delivery Partner account.'}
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
            {step === 'email' && (
              <>
                <AuthInput
                  inputRef={emailRef}
                  label="Email Address *"
                  iconName="mail-outline"
                  placeholder="Enter email address"
                  value={email}
                  onChangeText={text => {
                    setEmail(text);
                    if (emailError) setEmailError(null);
                    if (error) clearError();
                  }}
                  autoCapitalize="none"
                  autoComplete="email"
                  keyboardType="email-address"
                  returnKeyType="done"
                  autoFocus
                  onSubmitEditing={handleSendCode}
                  maxLength={80}
                  error={emailError || error || undefined}
                />

                <AuthButton
                  title="Send Verification Code"
                  loadingTitle="Sending Code..."
                  loading={isLoading}
                  disabled={!email.trim()}
                  onPress={handleSendCode}
                />
              </>
            )}

            {step === 'otp' && (
              <>
                <View
                  style={[
                    styles.readOnlyEmailBox,
                    {
                      backgroundColor: colors.surfaceVariant,
                      borderColor: colors.border,
                      borderRadius: borderRadius.md,
                    },
                  ]}
                >
                  <View style={styles.readOnlyEmailLeft}>
                    <Ionicons
                      name="mail-outline"
                      size={17}
                      color={colors.primary}
                      style={styles.readOnlyIcon}
                    />
                    <Text
                      style={[styles.readOnlyEmailText, { color: colors.textPrimary }]}
                      numberOfLines={1}
                    >
                      {email.trim()}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={handleChangeEmail}
                    activeOpacity={0.7}
                    style={styles.changeBtn}
                  >
                    <Text style={[styles.changeBtnText, { color: colors.primary }]}>Change</Text>
                  </TouchableOpacity>
                </View>

                <Text style={[styles.otpLabel, { color: colors.textPrimary }]}>
                  Verification Code *
                </Text>

                <OtpInput
                  ref={otpRef}
                  value={otp}
                  onChange={code => {
                    setOtp(code);
                    if (otpError) setOtpError(null);
                    if (error) clearError();
                  }}
                  error={otpError || error}
                  disabled={isLoading}
                />

                <View style={styles.resendRow}>
                  {cooldown > 0 ? (
                    <Text style={[styles.cooldownText, { color: colors.textSecondary }]}>
                      Resend code in {formatCooldown(cooldown)}
                    </Text>
                  ) : (
                    <TouchableOpacity
                      onPress={handleResendCode}
                      disabled={isLoading}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.resendLink, { color: colors.primary }]}>
                        Resend OTP
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>

                <AuthButton
                  title="Verify"
                  loadingTitle="Verifying..."
                  loading={isLoading}
                  disabled={otp.replace(/\D/g, '').length !== 6}
                  onPress={handleVerifyOtp}
                />
              </>
            )}

            {step === 'password' && (
              <>
                <AuthInput
                  inputRef={newPasswordRef}
                  label="New Password *"
                  iconName="lock-closed-outline"
                  placeholder="Enter new password"
                  value={newPassword}
                  onChangeText={text => {
                    setNewPassword(text);
                    if (passwordError) setPasswordError(null);
                    if (error) clearError();
                  }}
                  secureTextEntry
                  returnKeyType="next"
                  onSubmitEditing={() => confirmPasswordRef.current?.focus()}
                  maxLength={50}
                />

                <AuthInput
                  inputRef={confirmPasswordRef}
                  label="Confirm New Password *"
                  iconName="shield-checkmark-outline"
                  placeholder="Enter confirm new password"
                  value={confirmPassword}
                  onChangeText={text => {
                    setConfirmPassword(text);
                    if (passwordError) setPasswordError(null);
                    if (error) clearError();
                  }}
                  secureTextEntry
                  returnKeyType="done"
                  onSubmitEditing={handleResetPassword}
                  maxLength={50}
                  error={passwordError || error || undefined}
                />

                {/* Live Password Requirement Checklist */}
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
                  disabled={!allPasswordRulesMet}
                  onPress={handleResetPassword}
                />
              </>
            )}
          </View>

          {onNavigateToLogin ? (
            <View style={styles.footerContainer}>
              <Text style={[styles.footerText, { color: colors.textSecondary }]}>
                Remember your password?
              </Text>
              <TouchableOpacity
                onPress={() => {
                  clearSensitiveState();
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
  stepProgressRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  stepBar: {
    flex: 1,
    height: 4,
    borderRadius: 2,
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
  readOnlyEmailBox: {
    height: 44,
    borderWidth: 1,
    paddingHorizontal: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  readOnlyEmailLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8,
  },
  readOnlyIcon: {
    marginRight: 8,
  },
  readOnlyEmailText: {
    fontSize: 13.5,
    fontWeight: '600',
    flex: 1,
  },
  changeBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  changeBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  otpLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    marginBottom: 6,
  },
  resendRow: {
    alignItems: 'center',
    marginTop: 2,
    marginBottom: 8,
  },
  cooldownText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  resendLink: {
    fontSize: 13,
    fontWeight: '800',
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
