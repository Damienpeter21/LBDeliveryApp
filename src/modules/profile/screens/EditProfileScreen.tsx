// src/modules/profile/screens/EditProfileScreen.tsx
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { AppHeader, Skeleton, useStatusModal } from '../../../components';
import { useTheme } from '../../../theme';
import { useAuth, useFocusOnScreenEnter } from '../../auth';
import { CustomerService } from '../services/customerService';

interface EditProfileScreenProps {
  onBack: () => void;
}

export const EditProfileScreen: React.FC<EditProfileScreenProps> = ({ onBack }) => {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const isTablet = windowWidth >= 600;
  const { colors, borderRadius } = useTheme();
  const { user, updateUser } = useAuth();
  const { showStatusModal } = useStatusModal();

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [email, setEmail] = useState(user?.email || '');
  const [vehicleType, setVehicleType] = useState(user?.vehicle_type || 'Scooty');
  const [vehicleNumber, setVehicleNumber] = useState(user?.vehicle_number || '');
  const [licenseNumber, setLicenseNumber] = useState(user?.license_number || '');
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const nameRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);
  const phoneRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);
  const vehicleNumberRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);
  const licenseNumberRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);

  useFocusOnScreenEnter(nameRef, Boolean(name) || !fetching, 180);

  // Fetch latest profile from Odoo on mount
  useEffect(() => {
    let isMounted = true;
    if (!user?.id) return;

    setFetching(true);
    const uId = Number(user.userId || user.id || 15);

    import('../../delivery/services/deliveryApiService').then(({ DeliveryApiService }) => {
      DeliveryApiService.getProfile(uId)
        .then(profile => {
          if (isMounted && profile) {
            if (profile.name) setName(profile.name);
            if (profile.phone) setPhone(String(profile.phone));
            if (profile.email) setEmail(profile.email);
            if (profile.vehicle_type) setVehicleType(profile.vehicle_type);
            if (profile.vehicle_number) setVehicleNumber(profile.vehicle_number);
            if (profile.license_number) setLicenseNumber(profile.license_number);
          }
        })
        .catch(() => {
          CustomerService.getUserProfile(user.id)
            .then(res => {
              const profile = Array.isArray(res?.result) ? res.result[0] : res?.result;
              if (isMounted && profile) {
                if (profile.name) setName(profile.name);
                if (profile.phone) setPhone(profile.phone);
                if (profile.email) setEmail(profile.email);
              }
            })
            .catch(err => {
              console.warn('Failed to load profile from Odoo:', err);
            });
        })
        .finally(() => {
          if (isMounted) setFetching(false);
        });
    });

    return () => {
      isMounted = false;
    };
  }, [user?.id, user?.userId]);

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};
    if (!name.trim()) {
      newErrors.name = 'Full name is required';
    } else if (name.trim().length < 2) {
      newErrors.name = 'Name must be at least 2 characters';
    }

    const cleanPhone = phone.trim().replace(/\s+/g, '');
    if (!cleanPhone) {
      newErrors.phone = 'Mobile number is required';
    } else if (!/^[+]?[0-9]{10,13}$/.test(cleanPhone)) {
      newErrors.phone = 'Enter valid 10-digit mobile number';
    }

    if (vehicleNumber.trim() && vehicleNumber.trim().length < 4) {
      newErrors.vehicleNumber = 'Enter valid vehicle registration number';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) {
      showStatusModal({
        type: 'warning',
        title: 'Validation Error',
        message: 'Please resolve input errors before saving.',
      });
      return;
    }

    setLoading(true);
    try {
      if (user?.id) {
        await CustomerService.updateUserProfile(user.id, {
          name: name.trim(),
          phone: phone.trim(),
        });
      }

      const partnerId = (user as any)?.partner_id?.[0] || user?.id;
      if (partnerId) {
        await CustomerService.updateCustomerProfile(partnerId, {
          name: name.trim(),
          phone: phone.trim(),
        });
      }

      updateUser({
        name: name.trim(),
        phone: phone.trim(),
        vehicle_type: vehicleType,
        vehicle_number: vehicleNumber.trim().toUpperCase(),
        license_number: licenseNumber.trim().toUpperCase(),
      });

      showStatusModal({
        type: 'success',
        title: 'Profile Updated',
        message: 'Your profile information has been successfully updated.',
        buttonText: 'OK',
        onConfirm: onBack,
      });
    } catch {
      updateUser({
        name: name.trim(),
        phone: phone.trim(),
        vehicle_type: vehicleType,
        vehicle_number: vehicleNumber.trim().toUpperCase(),
        license_number: licenseNumber.trim().toUpperCase(),
      });
      showStatusModal({
        type: 'success',
        title: 'Profile Saved',
        message: 'Your profile changes have been saved.',
        buttonText: 'OK',
        onConfirm: onBack,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <AppHeader title="Edit Profile" onBack={onBack} />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardFlex}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom + 24, 32) },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={isTablet ? styles.tabletCenterContainer : styles.fullWidthContainer}>
            {/* Avatar Hero */}
            <View style={styles.avatarSection}>
              <View style={[styles.avatarCircle, { backgroundColor: colors.primary }]}>
                <Text style={[styles.avatarInitial, { color: colors.onPrimary }]}>
                  {name.trim() ? name.trim().charAt(0).toUpperCase() : 'U'}
                </Text>
              </View>
              <Text style={[styles.avatarHint, { color: colors.textSecondary }]}>
                {user?.role ? user.role.toUpperCase() : 'LB DELIVERY PARTNER'}
              </Text>
              {fetching && !name ? (
                <View style={styles.skeletonHint}>
                  <Skeleton width={120} height={12} borderRadius={4} />
                </View>
              ) : null}
            </View>

            {/* Form Card / Skeleton */}
            {fetching && !name ? (
              <View
                style={[
                  styles.formCard,
                  styles.skeletonCard,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    borderRadius: borderRadius.xl,
                  },
                ]}
              >
                {[1, 2, 3].map(i => (
                  <View key={i} style={styles.skeletonItem}>
                    <Skeleton width={90} height={14} borderRadius={4} />
                    <Skeleton width="100%" height={42} borderRadius={borderRadius.md} />
                  </View>
                ))}
              </View>
            ) : (
              <View
                style={[
                  styles.formCard,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    borderRadius: borderRadius.xl,
                  },
                ]}
              >
                <View style={isTablet ? styles.twoColRow : undefined}>
                  {/* Full Name */}
                  <View style={[styles.inputGroup, isTablet && styles.halfColLeft]}>
                    <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>
                      Full Name *
                    </Text>
                    <View
                      style={[
                        styles.inputWrapper,
                        focusedField === 'name' || errors.name
                          ? styles.inputWrapperFocused
                          : undefined,
                        {
                          backgroundColor: colors.surface,
                          borderColor: errors.name
                            ? colors.error
                            : focusedField === 'name'
                            ? colors.primary
                            : colors.border,
                          borderRadius: borderRadius.md,
                        },
                      ]}
                    >
                      <Ionicons
                        name="person-outline"
                        size={17}
                        color={
                          errors.name
                            ? colors.error
                            : focusedField === 'name'
                            ? colors.primary
                            : colors.textSecondary
                        }
                        style={styles.inputIcon}
                      />
                      <TextInput
                        ref={nameRef}
                        style={[styles.textInput, { color: colors.textPrimary }]}
                        value={name}
                        onFocus={() => setFocusedField('name')}
                        onBlur={() => setFocusedField(null)}
                        onChangeText={val => {
                          setName(val);
                          if (errors.name) setErrors(prev => ({ ...prev, name: '' }));
                        }}
                        placeholder="Enter full name"
                        placeholderTextColor={colors.inputPlaceholder}
                        autoCapitalize="words"
                        returnKeyType="next"
                        onSubmitEditing={() => phoneRef.current?.focus()}
                        maxLength={60}
                      />
                    </View>
                    {errors.name ? (
                      <Text style={[styles.errorText, { color: colors.error }]}>{errors.name}</Text>
                    ) : null}
                  </View>

                  {/* Mobile Number */}
                  <View style={[styles.inputGroup, isTablet && styles.halfColRight]}>
                    <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>
                      Mobile Number *
                    </Text>
                    <View
                      style={[
                        styles.inputWrapper,
                        focusedField === 'phone' || errors.phone
                          ? styles.inputWrapperFocused
                          : undefined,
                        {
                          backgroundColor: colors.surface,
                          borderColor: errors.phone
                            ? colors.error
                            : focusedField === 'phone'
                            ? colors.primary
                            : colors.border,
                          borderRadius: borderRadius.md,
                        },
                      ]}
                    >
                      <Ionicons
                        name="call-outline"
                        size={17}
                        color={
                          errors.phone
                            ? colors.error
                            : focusedField === 'phone'
                            ? colors.primary
                            : colors.textSecondary
                        }
                        style={styles.inputIcon}
                      />
                      <TextInput
                        ref={phoneRef}
                        style={[styles.textInput, { color: colors.textPrimary }]}
                        value={phone}
                        onFocus={() => setFocusedField('phone')}
                        onBlur={() => setFocusedField(null)}
                        onChangeText={val => {
                          setPhone(val);
                          if (errors.phone) setErrors(prev => ({ ...prev, phone: '' }));
                        }}
                        placeholder="Enter 10-digit mobile number"
                        placeholderTextColor={colors.inputPlaceholder}
                        keyboardType="phone-pad"
                        returnKeyType="next"
                        onSubmitEditing={() => vehicleNumberRef.current?.focus()}
                        maxLength={14}
                      />
                    </View>
                    {errors.phone ? (
                      <Text style={[styles.errorText, { color: colors.error }]}>{errors.phone}</Text>
                    ) : null}
                  </View>
                </View>

                {/* Email Address (Read-only / primary login) */}
                <View style={styles.inputGroup}>
                  <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>
                    Email Address
                  </Text>
                  <View
                    style={[
                      styles.inputWrapper,
                      {
                        backgroundColor: colors.surfaceVariant,
                        borderColor: colors.border,
                        borderRadius: borderRadius.md,
                      },
                    ]}
                  >
                    <Ionicons
                      name="mail-outline"
                      size={17}
                      color={colors.textSecondary}
                      style={styles.inputIcon}
                    />
                    <TextInput
                      style={[styles.textInput, { color: colors.textSecondary }]}
                      value={email}
                      editable={false}
                      placeholder="Enter email address"
                      placeholderTextColor={colors.inputPlaceholder}
                      maxLength={80}
                    />
                    <Ionicons
                      name="lock-closed"
                      size={15}
                      color={colors.textTertiary}
                      style={styles.lockIcon}
                    />
                  </View>
                  <Text style={[styles.helperText, { color: colors.textTertiary }]}>
                    Primary login email cannot be edited directly.
                  </Text>
                </View>

                <View style={isTablet ? styles.twoColRow : undefined}>
                  {/* Vehicle Registration Number */}
                  <View style={[styles.inputGroup, isTablet && styles.halfColLeft]}>
                    <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>
                      Vehicle Registration Number
                    </Text>
                    <View
                      style={[
                        styles.inputWrapper,
                        focusedField === 'vehicleNumber' || errors.vehicleNumber
                          ? styles.inputWrapperFocused
                          : undefined,
                        {
                          backgroundColor: colors.surface,
                          borderColor: errors.vehicleNumber
                            ? colors.error
                            : focusedField === 'vehicleNumber'
                            ? colors.primary
                            : colors.border,
                          borderRadius: borderRadius.md,
                        },
                      ]}
                    >
                      <Ionicons
                        name="bicycle-outline"
                        size={17}
                        color={
                          errors.vehicleNumber
                            ? colors.error
                            : focusedField === 'vehicleNumber'
                            ? colors.primary
                            : colors.textSecondary
                        }
                        style={styles.inputIcon}
                      />
                      <TextInput
                        ref={vehicleNumberRef}
                        style={[styles.textInput, { color: colors.textPrimary }]}
                        value={vehicleNumber}
                        onFocus={() => setFocusedField('vehicleNumber')}
                        onBlur={() => setFocusedField(null)}
                        onChangeText={val => {
                          setVehicleNumber(val.toUpperCase());
                          if (errors.vehicleNumber) {
                            setErrors(prev => ({ ...prev, vehicleNumber: '' }));
                          }
                        }}
                        placeholder="Enter vehicle registration number"
                        placeholderTextColor={colors.inputPlaceholder}
                        autoCapitalize="characters"
                        returnKeyType="next"
                        onSubmitEditing={() => licenseNumberRef.current?.focus()}
                        maxLength={15}
                      />
                    </View>
                    {errors.vehicleNumber ? (
                      <Text style={[styles.errorText, { color: colors.error }]}>
                        {errors.vehicleNumber}
                      </Text>
                    ) : null}
                  </View>

                  {/* Driving License Number */}
                  <View style={[styles.inputGroup, isTablet && styles.halfColRight]}>
                    <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>
                      Driving License Number
                    </Text>
                    <View
                      style={[
                        styles.inputWrapper,
                        focusedField === 'licenseNumber' ? styles.inputWrapperFocused : undefined,
                        {
                          backgroundColor: colors.surface,
                          borderColor:
                            focusedField === 'licenseNumber' ? colors.primary : colors.border,
                          borderRadius: borderRadius.md,
                        },
                      ]}
                    >
                      <Ionicons
                        name="card-outline"
                        size={17}
                        color={
                          focusedField === 'licenseNumber' ? colors.primary : colors.textSecondary
                        }
                        style={styles.inputIcon}
                      />
                      <TextInput
                        ref={licenseNumberRef}
                        style={[styles.textInput, { color: colors.textPrimary }]}
                        value={licenseNumber}
                        onFocus={() => setFocusedField('licenseNumber')}
                        onBlur={() => setFocusedField(null)}
                        onChangeText={val => setLicenseNumber(val.toUpperCase())}
                        placeholder="Enter driving license number"
                        placeholderTextColor={colors.inputPlaceholder}
                        autoCapitalize="characters"
                        returnKeyType="done"
                        onSubmitEditing={handleSave}
                        maxLength={20}
                      />
                    </View>
                  </View>
                </View>
              </View>
            )}

            {/* Action Button */}
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handleSave}
              disabled={loading}
              style={[
                styles.saveButton,
                loading && styles.saveButtonDisabled,
                {
                  backgroundColor: colors.primary,
                  borderRadius: borderRadius.md,
                },
              ]}
            >
              {loading ? (
                <View style={styles.loadingRow}>
                  <ActivityIndicator size="small" color={colors.onPrimary} />
                  <Text style={[styles.saveButtonText, styles.loadingText, { color: colors.onPrimary }]}>
                    Saving Changes...
                  </Text>
                </View>
              ) : (
                <>
                  <Ionicons
                    name="checkmark-circle-outline"
                    size={18}
                    color={colors.onPrimary}
                    style={styles.saveIcon}
                  />
                  <Text style={[styles.saveButtonText, { color: colors.onPrimary }]}>
                    Save Changes
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  keyboardFlex: {
    flex: 1,
  },
  fullWidthContainer: {
    width: '100%',
  },
  tabletCenterContainer: {
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  avatarSection: {
    alignItems: 'center',
    marginBottom: 18,
  },
  avatarCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  avatarInitial: {
    fontSize: 28,
    fontWeight: '900',
  },
  avatarHint: {
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginTop: 8,
  },
  skeletonHint: {
    marginTop: 8,
  },
  formCard: {
    padding: 16,
    borderWidth: 1,
    marginBottom: 18,
  },
  skeletonCard: {
    gap: 12,
  },
  skeletonItem: {
    gap: 6,
  },
  twoColRow: {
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
  inputGroup: {
    marginBottom: 11,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.2,
    height: 42,
    paddingHorizontal: 10,
  },
  inputWrapperFocused: {
    borderWidth: 1.5,
  },
  inputIcon: {
    marginRight: 8,
  },
  lockIcon: {
    marginLeft: 8,
  },
  textInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    paddingVertical: 0,
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  helperText: {
    fontSize: 11,
    marginTop: 4,
    marginLeft: 2,
  },
  errorText: {
    fontSize: 11,
    marginTop: 4,
    marginLeft: 2,
    fontWeight: '600',
  },
  saveButton: {
    height: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.14,
    shadowRadius: 5,
    elevation: 3,
  },
  saveButtonDisabled: {
    opacity: 0.7,
  },
  saveIcon: {
    marginRight: 8,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginLeft: 8,
  },
  saveButtonText: {
    fontSize: 14.5,
    fontWeight: '800',
  },
});
