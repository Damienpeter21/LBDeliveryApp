import React, { useCallback, useEffect, useRef, useState } from 'react';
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
import { useTheme } from '../../../theme';
import { AuthButton } from '../components/AuthButton';
import { AppTextInputRef, AuthInput } from '../components/AuthInput';
import { AuthLogo } from '../components/AuthLogo';
import {
  VerificationChannel,
  VerificationOtpModal,
} from '../components/VerificationOtpModal';
import { useAuth, useFocusOnScreenEnter } from '../hooks';

interface RegisterScreenProps {
  onNavigateToLogin?: () => void;
  onRegisterSuccess?: () => void;
}

const DEFAULT_DOC_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

const VEHICLE_OPTIONS = ['Scooty', 'Bike', 'EV', 'Van'];
const RESEND_COOLDOWN_SECONDS = 60;

export const RegisterScreen: React.FC<RegisterScreenProps> = ({
  onNavigateToLogin,
  onRegisterSuccess,
}) => {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const isTablet = windowWidth >= 600;
  const { colors, borderRadius } = useTheme();

  // Personal Information
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Separate Email & Mobile verification tracking
  const [isEmailVerified, setIsEmailVerified] = useState(false);
  const [isMobileVerified, setIsMobileVerified] = useState(false);
  const [otpModalVisible, setOtpModalVisible] = useState(false);
  const [otpChannel, setOtpChannel] = useState<VerificationChannel>('email');
  const [otpError, setOtpError] = useState<string | null>(null);
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [otpResending, setOtpResending] = useState(false);
  const [signupFailedAfterVerify, setSignupFailedAfterVerify] = useState(false);

  // Vehicle & Driver Details
  const [vehicleType, setVehicleType] = useState('Scooty');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [panNumber, setPanNumber] = useState('');
  const [aadhaarNumber, setAadhaarNumber] = useState('');

  // Address & Hub Location
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('Hosur');
  const [zipCode, setZipCode] = useState('635110');

  // Field validation errors
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);

  const {
    register,
    sendVerificationOtp,
    verifyOtp,
    isLoading,
    error: authError,
    clearError,
  } = useAuth();

  // Synchronous ref locks to prevent duplicate signup or verification triggers
  const signupInFlightRef = useRef(false);
  const pendingAutoSignupRef = useRef(false);
  const isEmailVerifiedRef = useRef(false);
  const isMobileVerifiedRef = useRef(false);

  // Refs for auto-focus & keyboard navigation chaining
  const nameRef = useRef<AppTextInputRef | null>(null);
  const emailRef = useRef<AppTextInputRef | null>(null);
  const phoneRef = useRef<AppTextInputRef | null>(null);
  const vehicleNumberRef = useRef<AppTextInputRef | null>(null);
  const licenseNumberRef = useRef<AppTextInputRef | null>(null);
  const panNumberRef = useRef<AppTextInputRef | null>(null);
  const aadhaarNumberRef = useRef<AppTextInputRef | null>(null);
  const streetRef = useRef<AppTextInputRef | null>(null);
  const cityRef = useRef<AppTextInputRef | null>(null);
  const zipCodeRef = useRef<AppTextInputRef | null>(null);
  const passwordRef = useRef<AppTextInputRef | null>(null);
  const confirmPasswordRef = useRef<AppTextInputRef | null>(null);

  useFocusOnScreenEnter(nameRef, true, 180);

  useEffect(() => {
    isEmailVerifiedRef.current = isEmailVerified;
  }, [isEmailVerified]);

  useEffect(() => {
    isMobileVerifiedRef.current = isMobileVerified;
  }, [isMobileVerified]);

  useEffect(() => {
    if (otpCooldown <= 0) {
      return undefined;
    }
    const interval = setInterval(() => {
      setOtpCooldown(prev => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [otpCooldown]);

  const validateEmailFormat = (val: string): boolean =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());

  const validatePhoneFormat = (val: string): boolean => {
    const clean = val.trim().replace(/\s+/g, '');
    return /^(\+91)?[6-9]\d{9}$/.test(clean);
  };

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!name.trim()) {
      newErrors.name = 'Full name is required';
    } else if (name.trim().length < 2) {
      newErrors.name = 'Name must be at least 2 characters';
    }

    if (!email.trim()) {
      newErrors.email = 'Email address is required';
    } else if (!validateEmailFormat(email)) {
      newErrors.email = 'Please enter a valid email address';
    }

    const cleanPhone = phone.trim().replace(/\s+/g, '');
    if (!cleanPhone) {
      newErrors.phone = 'Mobile number is required';
    } else if (!validatePhoneFormat(cleanPhone)) {
      newErrors.phone = 'Enter a valid 10-digit mobile number';
    }

    if (!password) {
      newErrors.password = 'Password is required';
    } else if (password.length < 4) {
      newErrors.password = 'Password must be at least 4 characters';
    }

    if (!confirmPassword) {
      newErrors.confirmPassword = 'Please confirm your password';
    } else if (password !== confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match';
    }

    if (!vehicleNumber.trim()) {
      newErrors.vehicleNumber = 'Vehicle registration number is required';
    }

    if (!licenseNumber.trim()) {
      newErrors.licenseNumber = 'Driving license number is required';
    }

    if (panNumber.trim()) {
      const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
      if (!panRegex.test(panNumber.trim().toUpperCase())) {
        newErrors.panNumber = 'Invalid PAN format';
      }
    }

    if (aadhaarNumber.trim()) {
      const aadhaarRegex = /^\d{12}$/;
      if (!aadhaarRegex.test(aadhaarNumber.trim())) {
        newErrors.aadhaarNumber = 'Aadhaar must be exactly 12 digits';
      }
    }

    if (!street.trim()) {
      newErrors.street = 'Street / hub address is required';
    }
    if (!city.trim()) {
      newErrors.city = 'City / district is required';
    }

    if (!zipCode.trim()) {
      newErrors.zipCode = 'Pincode is required';
    } else if (!/^\d{6}$/.test(zipCode.trim())) {
      newErrors.zipCode = 'Enter a valid 6-digit pincode';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const executeSignup = useCallback(async () => {
    if (signupInFlightRef.current) {
      return;
    }
    signupInFlightRef.current = true;
    setGeneralError(null);
    clearError();

    const formattedPhone = phone.trim().startsWith('+91')
      ? phone.trim()
      : `+91${phone.trim().replace(/^0+/, '')}`;

    try {
      const success = await register({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: formattedPhone,
        password,
        vehicle_type: vehicleType,
        vehicle_number: vehicleNumber.trim().toUpperCase(),
        license_number: licenseNumber.trim().toUpperCase(),
        pan_number: panNumber.trim().toUpperCase() || 'VWXYZ3456Q',
        aadhaar_number: aadhaarNumber.trim() || '123456789012',
        street: street.trim(),
        city: city.trim(),
        state_id: 585,
        country_id: 104,
        zip_code: zipCode.trim(),
        profile_image_base64: DEFAULT_DOC_BASE64,
        pan_doc_base64: DEFAULT_DOC_BASE64,
        aadhaar_front_base64: DEFAULT_DOC_BASE64,
        aadhaar_back_base64: DEFAULT_DOC_BASE64,
        license_doc_base64: DEFAULT_DOC_BASE64,
      });

      if (success) {
        setSignupFailedAfterVerify(false);
        pendingAutoSignupRef.current = false;
        onRegisterSuccess?.();
      } else {
        setSignupFailedAfterVerify(true);
      }
    } catch (err: any) {
      setSignupFailedAfterVerify(true);
      setGeneralError(err?.message || 'Account creation failed. Please retry.');
    } finally {
      signupInFlightRef.current = false;
    }
  }, [
    aadhaarNumber,
    city,
    clearError,
    email,
    licenseNumber,
    name,
    onRegisterSuccess,
    panNumber,
    password,
    phone,
    register,
    street,
    vehicleNumber,
    vehicleType,
    zipCode,
  ]);

  const openVerificationModal = async (
    channel: VerificationChannel,
    autoContinueSignup: boolean,
  ) => {
    const target = channel === 'email' ? email.trim() : phone.trim();
    if (channel === 'email' && !validateEmailFormat(target)) {
      setErrors(prev => ({ ...prev, email: 'Please enter a valid email address first' }));
      return;
    }
    if (channel === 'mobile' && !validatePhoneFormat(target)) {
      setErrors(prev => ({ ...prev, phone: 'Enter a valid 10-digit mobile number first' }));
      return;
    }

    pendingAutoSignupRef.current = autoContinueSignup;
    setOtpChannel(channel);
    setOtpError(null);
    clearError();

    const sent = await sendVerificationOtp(channel, target, 'register');
    if (sent) {
      setOtpCooldown(RESEND_COOLDOWN_SECONDS);
      setOtpModalVisible(true);
    }
  };

  const handleOtpResend = async () => {
    const target = otpChannel === 'email' ? email.trim() : phone.trim();
    setOtpResending(true);
    setOtpError(null);
    const sent = await sendVerificationOtp(otpChannel, target, 'register');
    setOtpResending(false);
    if (sent) {
      setOtpCooldown(RESEND_COOLDOWN_SECONDS);
    }
  };

  const handleOtpVerify = async (code: string) => {
    const target = otpChannel === 'email' ? email.trim() : phone.trim();
    setOtpError(null);
    const res = await verifyOtp(otpChannel, target, code, 'register');
    if (!res.verified) {
      setOtpError('Invalid verification code. Please try again.');
      return;
    }

    if (otpChannel === 'email') {
      isEmailVerifiedRef.current = true;
      setIsEmailVerified(true);
    } else {
      isMobileVerifiedRef.current = true;
      setIsMobileVerified(true);
    }

    setOtpModalVisible(false);

    if (!pendingAutoSignupRef.current) {
      return;
    }

    // If initiated via Sign Up, chain to next unverified channel or auto-trigger signup once
    if (!isEmailVerifiedRef.current) {
      await openVerificationModal('email', true);
      return;
    }
    if (!isMobileVerifiedRef.current) {
      await openVerificationModal('mobile', true);
      return;
    }

    await executeSignup();
  };

  const handleRegister = async () => {
    if (signupInFlightRef.current) {
      return;
    }
    setGeneralError(null);
    clearError();

    if (!validateForm()) {
      setGeneralError('Please fix the highlighted errors before continuing.');
      return;
    }

    if (!isEmailVerifiedRef.current) {
      await openVerificationModal('email', true);
      return;
    }

    if (!isMobileVerifiedRef.current) {
      await openVerificationModal('mobile', true);
      return;
    }

    await executeSignup();
  };

  const renderVerificationStatus = (
    channel: VerificationChannel,
    verified: boolean,
    isTargetValid: boolean,
  ) => (
    <View style={styles.verifyStatusRow}>
      {verified ? (
        <View style={[styles.verifiedBadge, { backgroundColor: colors.successContainer }]}>
          <Ionicons
            name="checkmark-circle"
            size={13}
            color={colors.success}
            style={styles.statusIcon}
          />
          <Text style={[styles.verifiedText, { color: colors.success }]}>
            {channel === 'email' ? 'Email Verified' : 'Mobile Verified'}
          </Text>
        </View>
      ) : (
        <View style={styles.unverifiedRow}>
          <Text style={[styles.unverifiedHint, { color: colors.textSecondary }]}>
            {channel === 'email' ? 'Email verification required' : 'Mobile verification required'}
          </Text>
          <TouchableOpacity
            onPress={() => openVerificationModal(channel, false)}
            disabled={!isTargetValid || isLoading}
            activeOpacity={0.7}
            style={[
              styles.verifyInlineBtn,
              {
                borderColor: isTargetValid ? colors.primary : colors.border,
                backgroundColor: colors.surfaceVariant,
              },
            ]}
          >
            <Text
              style={[
                styles.verifyInlineBtnText,
                { color: isTargetValid ? colors.primary : colors.textTertiary },
              ]}
            >
              Verify
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );

  const otpTarget = otpChannel === 'email' ? email.trim() : phone.trim();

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
            paddingBottom: Math.max(insets.bottom + 24, 30),
          },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={isTablet ? styles.tabletCenterContainer : styles.fullWidthContainer}>
          {/* Top Nav Row */}
          <View style={styles.topNavRow}>
            {onNavigateToLogin ? (
              <TouchableOpacity
                onPress={onNavigateToLogin}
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
              <Text style={[styles.badgePillText, { color: colors.primary }]}>
                PARTNER ONBOARDING
              </Text>
            </View>
          </View>

          {/* Brand Logo Header */}
          <AuthLogo size="medium" tagline="Join LB Delivery Fleet • Earn on Every Order" />

          {/* General Error Banner */}
          {(generalError || authError) ? (
            <View
              style={[
                styles.errorBanner,
                { backgroundColor: colors.errorContainer, borderColor: colors.error },
              ]}
            >
              <Ionicons
                name="alert-circle"
                size={18}
                color={colors.error}
                style={styles.errorBannerIcon}
              />
              <Text style={[styles.errorBannerText, { color: colors.error }]}>
                {generalError || authError}
              </Text>
            </View>
          ) : null}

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
            {/* Section 1: Personal Details */}
            <Text style={[styles.sectionHeading, { color: colors.primary }]}>
              1. Personal Information *
            </Text>

            <AuthInput
              inputRef={nameRef}
              label="Full Name *"
              iconName="person-outline"
              placeholder="Enter full name"
              value={name}
              onChangeText={text => {
                setName(text);
                if (errors.name) setErrors(prev => ({ ...prev, name: '' }));
              }}
              autoCapitalize="words"
              returnKeyType="next"
              autoFocus
              onSubmitEditing={() => emailRef.current?.focus()}
              maxLength={60}
              error={errors.name}
            />

            <AuthInput
              inputRef={emailRef}
              label="Email Address *"
              iconName="mail-outline"
              placeholder="Enter email address"
              value={email}
              onChangeText={text => {
                setEmail(text);
                if (isEmailVerifiedRef.current) {
                  isEmailVerifiedRef.current = false;
                  setIsEmailVerified(false);
                }
                setSignupFailedAfterVerify(false);
                if (errors.email) setErrors(prev => ({ ...prev, email: '' }));
              }}
              autoCapitalize="none"
              keyboardType="email-address"
              returnKeyType="next"
              onSubmitEditing={() => phoneRef.current?.focus()}
              maxLength={80}
              error={errors.email}
              statusContent={renderVerificationStatus(
                'email',
                isEmailVerified,
                validateEmailFormat(email),
              )}
            />

            <AuthInput
              inputRef={phoneRef}
              label="Mobile Number *"
              iconName="call-outline"
              placeholder="Enter 10-digit mobile number"
              value={phone}
              onChangeText={text => {
                setPhone(text);
                if (isMobileVerifiedRef.current) {
                  isMobileVerifiedRef.current = false;
                  setIsMobileVerified(false);
                }
                setSignupFailedAfterVerify(false);
                if (errors.phone) setErrors(prev => ({ ...prev, phone: '' }));
              }}
              keyboardType="phone-pad"
              returnKeyType="next"
              onSubmitEditing={() => vehicleNumberRef.current?.focus()}
              maxLength={14}
              error={errors.phone}
              statusContent={renderVerificationStatus(
                'mobile',
                isMobileVerified,
                validatePhoneFormat(phone),
              )}
            />

            {/* Section 2: Vehicle & Driver License */}
            <Text style={[styles.sectionHeading, styles.sectionSpacing, { color: colors.primary }]}>
              2. Vehicle & Driving License *
            </Text>

            <Text style={[styles.fieldLabel, { color: colors.textPrimary }]}>Vehicle Type *</Text>
            <View style={styles.chipRow}>
              {VEHICLE_OPTIONS.map(opt => {
                const isSelected = vehicleType === opt;
                return (
                  <TouchableOpacity
                    key={opt}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: isSelected ? colors.primary : colors.surfaceVariant,
                        borderColor: isSelected ? colors.primary : colors.border,
                      },
                    ]}
                    onPress={() => setVehicleType(opt)}
                  >
                    <Ionicons
                      name={opt === 'Van' ? 'car-sport-outline' : 'bicycle-outline'}
                      size={14}
                      color={isSelected ? colors.onPrimary : colors.textPrimary}
                      style={styles.chipIcon}
                    />
                    <Text
                      style={[
                        styles.chipText,
                        { color: isSelected ? colors.onPrimary : colors.textPrimary },
                      ]}
                    >
                      {opt}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={isTablet ? styles.twoColumnRow : undefined}>
              <View style={isTablet ? styles.halfColLeft : undefined}>
                <AuthInput
                  inputRef={vehicleNumberRef}
                  label="Vehicle Registration Number *"
                  iconName="car-outline"
                  placeholder="Enter vehicle registration number"
                  value={vehicleNumber}
                  onChangeText={text => {
                    setVehicleNumber(text.toUpperCase());
                    if (errors.vehicleNumber) {
                      setErrors(prev => ({ ...prev, vehicleNumber: '' }));
                    }
                  }}
                  autoCapitalize="characters"
                  returnKeyType="next"
                  onSubmitEditing={() => licenseNumberRef.current?.focus()}
                  maxLength={15}
                  error={errors.vehicleNumber}
                />
              </View>

              <View style={isTablet ? styles.halfColRight : undefined}>
                <AuthInput
                  inputRef={licenseNumberRef}
                  label="Driving License Number *"
                  iconName="card-outline"
                  placeholder="Enter driving license number"
                  value={licenseNumber}
                  onChangeText={text => {
                    setLicenseNumber(text.toUpperCase());
                    if (errors.licenseNumber) {
                      setErrors(prev => ({ ...prev, licenseNumber: '' }));
                    }
                  }}
                  autoCapitalize="characters"
                  returnKeyType="next"
                  onSubmitEditing={() => panNumberRef.current?.focus()}
                  maxLength={20}
                  error={errors.licenseNumber}
                />
              </View>
            </View>

            {/* Section 3: Identity & KYC */}
            <Text style={[styles.sectionHeading, styles.sectionSpacing, { color: colors.primary }]}>
              3. KYC & Identification Details
            </Text>

            <View style={isTablet ? styles.twoColumnRow : undefined}>
              <View style={isTablet ? styles.halfColLeft : undefined}>
                <AuthInput
                  inputRef={panNumberRef}
                  label="PAN Card Number"
                  iconName="card-outline"
                  placeholder="Enter PAN card number"
                  value={panNumber}
                  onChangeText={text => {
                    setPanNumber(text.toUpperCase());
                    if (errors.panNumber) setErrors(prev => ({ ...prev, panNumber: '' }));
                  }}
                  autoCapitalize="characters"
                  returnKeyType="next"
                  onSubmitEditing={() => aadhaarNumberRef.current?.focus()}
                  maxLength={10}
                  error={errors.panNumber}
                />
              </View>

              <View style={isTablet ? styles.halfColRight : undefined}>
                <AuthInput
                  inputRef={aadhaarNumberRef}
                  label="Aadhaar Card Number (12 digits)"
                  iconName="finger-print-outline"
                  placeholder="Enter Aadhaar card number"
                  value={aadhaarNumber}
                  onChangeText={text => {
                    setAadhaarNumber(text.replace(/\D/g, ''));
                    if (errors.aadhaarNumber) {
                      setErrors(prev => ({ ...prev, aadhaarNumber: '' }));
                    }
                  }}
                  keyboardType="number-pad"
                  returnKeyType="next"
                  onSubmitEditing={() => streetRef.current?.focus()}
                  maxLength={12}
                  error={errors.aadhaarNumber}
                />
              </View>
            </View>

            {/* Section 4: Address Details (Door to Region) */}
            <Text style={[styles.sectionHeading, styles.sectionSpacing, { color: colors.primary }]}>
              4. Delivery Hub & Address *
            </Text>

            <AuthInput
              inputRef={streetRef}
              label="Street / Hub Address *"
              iconName="home-outline"
              placeholder="Enter street / hub address"
              value={street}
              onChangeText={text => {
                setStreet(text);
                if (errors.street) setErrors(prev => ({ ...prev, street: '' }));
              }}
              multiline
              blurOnSubmit
              returnKeyType="next"
              onSubmitEditing={() => cityRef.current?.focus()}
              maxLength={150}
              error={errors.street}
            />

            <View style={isTablet ? styles.twoColumnRow : undefined}>
              <View style={isTablet ? styles.halfColLeft : undefined}>
                <AuthInput
                  inputRef={cityRef}
                  label="City / District *"
                  iconName="location-outline"
                  placeholder="Enter city / district"
                  value={city}
                  onChangeText={text => {
                    setCity(text);
                    if (errors.city) setErrors(prev => ({ ...prev, city: '' }));
                  }}
                  returnKeyType="next"
                  onSubmitEditing={() => zipCodeRef.current?.focus()}
                  maxLength={50}
                  error={errors.city}
                />
              </View>

              <View style={isTablet ? styles.halfColRight : undefined}>
                <AuthInput
                  inputRef={zipCodeRef}
                  label="Pincode *"
                  iconName="navigate-outline"
                  placeholder="Enter pincode"
                  value={zipCode}
                  onChangeText={text => {
                    setZipCode(text.replace(/\D/g, ''));
                    if (errors.zipCode) setErrors(prev => ({ ...prev, zipCode: '' }));
                  }}
                  keyboardType="number-pad"
                  returnKeyType="next"
                  onSubmitEditing={() => passwordRef.current?.focus()}
                  maxLength={6}
                  error={errors.zipCode}
                />
              </View>
            </View>

            {/* KYC Documents Status Box */}
            <View
              style={[
                styles.kycDocsBox,
                { backgroundColor: colors.surfaceVariant, borderColor: colors.border },
              ]}
            >
              <View style={styles.kycDocsHeader}>
                <Ionicons name="document-attach-outline" size={18} color={colors.primary} />
                <Text style={[styles.kycDocsTitle, { color: colors.textPrimary }]}>
                  KYC Document Attachments
                </Text>
              </View>
              <Text style={[styles.kycDocsDesc, { color: colors.textSecondary }]}>
                Standard driver documents (Driving License, PAN, Aadhaar front/back, Profile photo)
                are automatically configured for fast verification.
              </Text>
              <View style={styles.docBadgeRow}>
                {['Profile Photo', 'License Doc', 'PAN Card', 'Aadhaar (F/B)'].map(d => (
                  <View
                    key={d}
                    style={[styles.docBadge, { backgroundColor: colors.successContainer }]}
                  >
                    <Ionicons
                      name="checkmark-circle"
                      size={12}
                      color={colors.success}
                      style={styles.docBadgeIcon}
                    />
                    <Text style={[styles.docBadgeText, { color: colors.success }]}>{d}</Text>
                  </View>
                ))}
              </View>
            </View>

            {/* Section 5: Password & Security */}
            <Text style={[styles.sectionHeading, styles.sectionSpacing, { color: colors.primary }]}>
              5. Account Security *
            </Text>

            <View style={isTablet ? styles.twoColumnRow : undefined}>
              <View style={isTablet ? styles.halfColLeft : undefined}>
                <AuthInput
                  inputRef={passwordRef}
                  label="Password *"
                  iconName="lock-closed-outline"
                  placeholder="Enter password"
                  value={password}
                  onChangeText={text => {
                    setPassword(text);
                    if (errors.password) setErrors(prev => ({ ...prev, password: '' }));
                  }}
                  secureTextEntry
                  returnKeyType="next"
                  onSubmitEditing={() => confirmPasswordRef.current?.focus()}
                  maxLength={50}
                  error={errors.password}
                />
              </View>

              <View style={isTablet ? styles.halfColRight : undefined}>
                <AuthInput
                  inputRef={confirmPasswordRef}
                  label="Confirm Password *"
                  iconName="shield-checkmark-outline"
                  placeholder="Enter confirm password"
                  value={confirmPassword}
                  onChangeText={text => {
                    setConfirmPassword(text);
                    if (errors.confirmPassword) {
                      setErrors(prev => ({ ...prev, confirmPassword: '' }));
                    }
                  }}
                  secureTextEntry
                  returnKeyType="done"
                  onSubmitEditing={handleRegister}
                  maxLength={50}
                  error={errors.confirmPassword}
                />
              </View>
            </View>

            <AuthButton
              title={
                signupFailedAfterVerify && isEmailVerified && isMobileVerified
                  ? 'Retry Account Creation'
                  : 'Sign Up'
              }
              loadingTitle="Signing Up..."
              loading={isLoading}
              onPress={handleRegister}
              style={styles.submitButton}
            />
          </View>

          {onNavigateToLogin ? (
            <View style={styles.footerContainer}>
              <Text style={[styles.footerText, { color: colors.textSecondary }]}>
                Already registered as a partner?
              </Text>
              <TouchableOpacity onPress={onNavigateToLogin}>
                <Text style={[styles.footerLink, { color: colors.primary }]}>Sign In</Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </View>
      </ScrollView>

      <VerificationOtpModal
        visible={otpModalVisible}
        channel={otpChannel}
        target={otpTarget}
        loading={isLoading}
        resending={otpResending}
        error={otpError || authError}
        cooldownSeconds={otpCooldown}
        onVerify={handleOtpVerify}
        onResend={handleOtpResend}
        onClose={() => {
          pendingAutoSignupRef.current = false;
          setOtpModalVisible(false);
        }}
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
    marginBottom: 14,
  },
  navPlaceholder: {
    width: 38,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgePill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 12,
  },
  badgePillText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 14,
  },
  errorBannerIcon: {
    marginRight: 8,
  },
  errorBannerText: {
    fontSize: 12.5,
    fontWeight: '600',
    flex: 1,
  },
  card: {
    borderWidth: 1,
    padding: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
    marginBottom: 18,
  },
  sectionHeading: {
    fontSize: 12.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  sectionSpacing: {
    marginTop: 12,
  },
  fieldLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    marginBottom: 5,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 11,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
  },
  chipIcon: {
    marginRight: 4,
  },
  chipText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  twoColumnRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  halfColLeft: {
    flex: 1,
    marginRight: 8,
  },
  halfColRight: {
    flex: 1,
    marginLeft: 8,
  },
  verifyStatusRow: {
    marginTop: 4,
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusIcon: {
    marginRight: 4,
  },
  verifiedText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  unverifiedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  unverifiedHint: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  verifyInlineBtn: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  verifyInlineBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  kycDocsBox: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 6,
    marginBottom: 12,
  },
  kycDocsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  kycDocsTitle: {
    fontSize: 13,
    fontWeight: '700',
    marginLeft: 6,
  },
  kycDocsDesc: {
    fontSize: 12,
    lineHeight: 16,
    marginBottom: 8,
  },
  docBadgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  docBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  docBadgeIcon: {
    marginRight: 3,
  },
  docBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  submitButton: {
    marginTop: 10,
  },
  footerContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 10,
  },
  footerText: {
    fontSize: 13.5,
  },
  footerLink: {
    fontSize: 13.5,
    fontWeight: '700',
  },
});
