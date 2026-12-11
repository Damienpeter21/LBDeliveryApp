import React, { useRef, useState } from 'react';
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
import { ODOO_CONFIG } from '../../../app/config';
import { useTheme } from '../../../theme';
import { AuthButton } from '../components/AuthButton';
import { AppTextInputRef, AuthInput } from '../components/AuthInput';
import { AuthLogo } from '../components/AuthLogo';
import { GoogleAccountPickerModal } from '../components/GoogleAccountPickerModal';
import { useAuth, useFocusOnScreenEnter } from '../hooks';

interface LoginScreenProps {
  onNavigateToRegister?: () => void;
  onNavigateToForgotPassword?: () => void;
  onLoginSuccess?: () => void;
  onBack?: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onNavigateToRegister,
  onNavigateToForgotPassword,
  onLoginSuccess,
  onBack,
}) => {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const isTablet = windowWidth >= 600;

  const { colors, borderRadius } = useTheme();
  const { login, loginWithGoogle, isLoading, error, clearError } = useAuth();

  const emailRef = useRef<AppTextInputRef | null>(null);
  const passwordRef = useRef<AppTextInputRef | null>(null);
  useFocusOnScreenEnter(emailRef, true, 180);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showGooglePicker, setShowGooglePicker] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const handleLogin = async () => {
    setEmailError(null);
    setPasswordError(null);
    clearError();

    let hasValidationErrors = false;
    const cleanEmail = email.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!cleanEmail) {
      setEmailError('Email address is required');
      hasValidationErrors = true;
    } else if (!emailRegex.test(cleanEmail)) {
      setEmailError('Please enter a valid email address');
      hasValidationErrors = true;
    }

    if (!password) {
      setPasswordError('Password is required');
      hasValidationErrors = true;
    } else if (password.length < 4) {
      setPasswordError('Password must be at least 4 characters');
      hasValidationErrors = true;
    }

    if (hasValidationErrors) return;

    const success = await login({
      db: ODOO_CONFIG.DB,
      login: cleanEmail,
      email: cleanEmail,
      password,
      app_type: 'delivery',
    });
    if (success && onLoginSuccess) {
      onLoginSuccess();
    }
  };

  const handleSelectGoogleAccount = async (account: {
    email: string;
    name?: string;
    password?: string;
  }) => {
    const success = await loginWithGoogle(account);
    if (success) {
      setShowGooglePicker(false);
      if (onLoginSuccess) {
        onLoginSuccess();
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
            {onBack ? (
              <TouchableOpacity
                onPress={onBack}
                activeOpacity={0.7}
                style={[
                  styles.closeBtn,
                  { backgroundColor: colors.surfaceVariant, borderColor: colors.border },
                ]}
              >
                <Ionicons name="close" size={20} color={colors.textPrimary} />
              </TouchableOpacity>
            ) : (
              <View style={styles.navPlaceholder} />
            )}

            {onBack ? (
              <TouchableOpacity onPress={onBack} style={styles.skipPill}>
                <Text style={[styles.skipText, { color: colors.primary }]}>Skip for now ›</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          {/* Brand Logo Header */}
          <AuthLogo size="large" tagline="Sign in to manage deliveries, shifts & earnings" />

          {/* Trust Badges */}
          <View
            style={[
              styles.trustRow,
              { backgroundColor: colors.surfaceVariant, borderRadius: borderRadius.md },
            ]}
          >
            <View style={styles.trustItem}>
              <Ionicons
                name="shield-checkmark-outline"
                size={14}
                color={colors.primary}
                style={styles.trustIcon}
              />
              <Text style={[styles.trustText, { color: colors.textPrimary }]}>Verified Fleet</Text>
            </View>
            <View style={[styles.trustDivider, { backgroundColor: colors.border }]} />
            <View style={styles.trustItem}>
              <Ionicons
                name="flash-outline"
                size={14}
                color={colors.secondary}
                style={styles.trustIcon}
              />
              <Text style={[styles.trustText, { color: colors.textPrimary }]}>Live Orders</Text>
            </View>
            <View style={[styles.trustDivider, { backgroundColor: colors.border }]} />
            <View style={styles.trustItem}>
              <Ionicons
                name="wallet-outline"
                size={14}
                color={colors.primary}
                style={styles.trustIcon}
              />
              <Text style={[styles.trustText, { color: colors.textPrimary }]}>Fast Payouts</Text>
            </View>
          </View>

          {/* Form Card */}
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
              returnKeyType="next"
              autoFocus
              onSubmitEditing={() => passwordRef.current?.focus()}
              maxLength={80}
              error={emailError || undefined}
            />

            <AuthInput
              inputRef={passwordRef}
              label="Password *"
              iconName="lock-closed-outline"
              placeholder="Enter password"
              value={password}
              onChangeText={text => {
                setPassword(text);
                if (passwordError) setPasswordError(null);
                if (error) clearError();
              }}
              secureTextEntry
              returnKeyType="done"
              onSubmitEditing={handleLogin}
              maxLength={50}
              error={passwordError || undefined}
              hasError={!!error}
            />

            {!!error && (
              <View
                style={[
                  styles.errorBanner,
                  {
                    backgroundColor: colors.errorContainer,
                    borderColor: colors.error,
                  },
                ]}
              >
                <Ionicons
                  name="alert-circle"
                  size={16}
                  color={colors.error}
                  style={styles.errorBannerIcon}
                />
                <Text style={[styles.errorBannerText, { color: colors.error }]}>{error}</Text>
              </View>
            )}

            {onNavigateToForgotPassword ? (
              <TouchableOpacity
                onPress={onNavigateToForgotPassword}
                style={styles.forgotPassBtn}
              >
                <Text style={[styles.forgotPassText, { color: colors.primary }]}>
                  Forgot Password?
                </Text>
              </TouchableOpacity>
            ) : null}

            <AuthButton
              title="Sign In to LB Delivery"
              loadingTitle="Signing In..."
              loading={isLoading}
              disabled={!email.trim() || !password}
              onPress={handleLogin}
            />
          </View>

          {/* Switch to Register */}
          {onNavigateToRegister ? (
            <View style={styles.registerPrompt}>
              <Text style={[styles.registerText, { color: colors.textSecondary }]}>
                Don't have a partner account?
              </Text>
              <TouchableOpacity onPress={onNavigateToRegister}>
                <Text style={[styles.registerLink, { color: colors.primary }]}>
                  Register as Delivery Partner
                </Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {/* Disclaimer Terms */}
          <Text style={[styles.disclaimer, { color: colors.textTertiary }]}>
            By continuing, you agree to LB Delivery Terms of Service & Privacy Policy
          </Text>
        </View>
      </ScrollView>

      {/* Google Identity Services Account Picker Modal */}
      <GoogleAccountPickerModal
        visible={showGooglePicker}
        loading={isLoading}
        onClose={() => setShowGooglePicker(false)}
        onSelectAccount={handleSelectGoogleAccount}
      />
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
    marginBottom: 16,
  },
  navPlaceholder: {
    width: 38,
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  skipPill: {
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  skipText: {
    fontSize: 13,
    fontWeight: '700',
  },
  trustRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: 9,
    paddingHorizontal: 12,
    marginBottom: 16,
  },
  trustItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  trustIcon: {
    marginRight: 4,
  },
  trustText: {
    fontSize: 11,
    fontWeight: '700',
  },
  trustDivider: {
    width: 1,
    height: 14,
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
  forgotPassBtn: {
    alignSelf: 'flex-end',
    marginBottom: 12,
    marginTop: 0,
  },
  forgotPassText: {
    fontSize: 13,
    fontWeight: '700',
  },
  registerPrompt: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 20,
    flexWrap: 'wrap',
  },
  registerText: {
    fontSize: 13.5,
  },
  registerLink: {
    fontSize: 13.5,
    fontWeight: '800',
    marginLeft: 6,
  },
  disclaimer: {
    fontSize: 11,
    textAlign: 'center',
    marginTop: 16,
    lineHeight: 16,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 10,
  },
  errorBannerIcon: {
    marginRight: 8,
    marginTop: 1,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    lineHeight: 18,
  },
});
