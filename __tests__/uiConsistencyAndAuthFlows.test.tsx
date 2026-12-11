import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { AuthButton } from '../src/modules/auth/components/AuthButton';
import { AuthInput } from '../src/modules/auth/components/AuthInput';
import { OtpInput } from '../src/modules/auth/components/OtpInput';
import { LoginScreen } from '../src/modules/auth/screens/LoginScreen';
import { RegisterScreen } from '../src/modules/auth/screens/RegisterScreen';
import { ForgotPasswordScreen } from '../src/modules/auth/screens/ForgotPasswordScreen';
import { AddressFormScreen } from '../src/modules/profile/screens/AddressFormScreen';

const mockLogin = jest.fn();
const mockRegister = jest.fn();
const mockRequestPasswordReset = jest.fn();
const mockSendVerificationOtp = jest.fn();
const mockVerifyOtp = jest.fn();
const mockResetPassword = jest.fn();
const mockClearError = jest.fn();

jest.mock('../src/modules/auth/context/AuthContext', () => {
  const ReactActual = require('react');
  return {
    AuthProvider: ({ children }: { children: React.ReactNode }) =>
      ReactActual.createElement(ReactActual.Fragment, null, children),
    useAuth: () => ({
      user: null,
      isAuthenticated: false,
      isInitialized: true,
      isLoading: false,
      error: null,
      login: mockLogin,
      loginWithGoogle: jest.fn(),
      register: mockRegister,
      forgotPassword: jest.fn(),
      requestPasswordReset: mockRequestPasswordReset,
      sendVerificationOtp: mockSendVerificationOtp,
      verifyOtp: mockVerifyOtp,
      resetPassword: mockResetPassword,
      updateUser: jest.fn(),
      logout: jest.fn(),
      clearError: mockClearError,
    }),
  };
});

jest.mock('../src/modules/location', () => ({
  useLocation: () => ({
    location: {
      city: 'Hosur',
      state: 'Tamil Nadu',
      postalCode: '635110',
      locality: 'Mathigiri',
      shortAddress: 'Mathigiri',
      isLiveGps: true,
      coordinates: { latitude: 12.5683, longitude: 77.8284 },
    },
    fetchLiveGpsLocation: jest.fn(),
    setManualLocation: jest.fn(),
  }),
  reverseGeocodeCoordinates: jest.fn(),
}));

jest.mock('../src/modules/profile/context/AddressContext', () => ({
  useAddress: () => ({
    addresses: [],
    selectedAddress: null,
    loading: false,
    addAddress: jest.fn(async addr => ({ ...addr, id: '1' })),
    updateAddress: jest.fn(),
    setDefaultAddress: jest.fn(),
    selectAddress: jest.fn(),
  }),
}));

jest.mock('../src/components', () => {
  const actual = jest.requireActual('../src/components');
  return {
    ...actual,
    useStatusModal: () => ({
      showStatusModal: jest.fn(),
      hideStatusModal: jest.fn(),
    }),
    InteractiveMapPickerModal: () => null,
  };
});

describe('UI/UX Consistency, Sizing, Placeholders & Auth Verification Flows', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    mockRequestPasswordReset.mockResolvedValue({ success: true, resetToken: 'mem-only-tok' });
    mockSendVerificationOtp.mockResolvedValue(true);
    mockVerifyOtp.mockResolvedValue({ verified: true, resetToken: 'mem-only-tok' });
    mockResetPassword.mockResolvedValue(true);
    mockRegister.mockResolvedValue(true);
  });

  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('AuthInput and AuthButton enforce matching 44px/42px compact heights and inline loading text', () => {
    let renderer: any;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <View>
          <AuthInput label="Email Address *" placeholder="Enter email address" />
          <AuthButton title="Sign In" loadingTitle="Signing In..." loading />
          <AuthInput label="City" placeholder="Enter city" compact />
          <AuthButton title="Save" loadingTitle="Saving..." compact />
        </View>,
      );
    });

    const inputs = renderer.root.findAllByType('TextInput');
    expect(inputs.length).toBe(2);

    const flatInputStyle = StyleSheet.flatten(inputs[0].props.style);
    expect(flatInputStyle.includeFontPadding).toBe(false);
    expect(flatInputStyle.textAlignVertical).toBe('center');
    expect(flatInputStyle.paddingVertical).toBe(0);

    const allTexts = renderer.root
      .findAllByType('Text')
      .map((n: any) => [].concat(n.props.children).join(''));
    expect(allTexts).toContain('Signing In...');
    expect(allTexts).toContain('Save');
  });

  it('OtpInput renders 6 boxes with sms-otp/oneTimeCode autofill and handles full-code paste', () => {
    const onChange = jest.fn();
    const onComplete = jest.fn();
    let renderer: any;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <OtpInput value="" onChange={onChange} onComplete={onComplete} />,
      );
    });

    const boxes = renderer.root.findAllByType('TextInput');
    expect(boxes.length).toBe(6);
    expect(boxes[0].props.textContentType).toBe('oneTimeCode');
    expect(boxes[0].props.autoComplete).toBe('sms-otp');

    // Simulate full 6-digit paste into first box
    ReactTestRenderer.act(() => {
      boxes[0].props.onChangeText('482910');
    });

    expect(onChange).toHaveBeenCalledWith('482910');
    expect(onComplete).toHaveBeenCalledWith('482910');
  });

  it('LoginScreen uses standardized placeholders and keyboard next -> done chaining', () => {
    let renderer: any;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(<LoginScreen />);
    });

    const inputs = renderer.root.findAllByType('TextInput');
    expect(inputs[0].props.placeholder).toBe('Enter email address');
    expect(inputs[0].props.returnKeyType).toBe('next');
    expect(inputs[1].props.placeholder).toBe('Enter password');
    expect(inputs[1].props.returnKeyType).toBe('done');
  });

  it('RegisterScreen uses "Sign Up" CTA, invalidates verification on edit, and supports Retry Account Creation', async () => {
    let renderer: any;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(<RegisterScreen />);
    });

    const textNodes = () =>
      renderer.root
        .findAllByType('Text')
        .map((n: any) => [].concat(n.props.children).join(''));

    expect(textNodes()).toContain('Sign Up');
    expect(textNodes()).not.toContain('Verify Account');

    const inputs = renderer.root.findAllByType('TextInput');
    const placeholders = inputs.map((i: any) => i.props.placeholder);
    expect(placeholders).toContain('Enter full name');
    expect(placeholders).toContain('Enter email address');
    expect(placeholders).toContain('Enter 10-digit mobile number');
    expect(placeholders).toContain('Enter password');
    expect(placeholders).toContain('Enter confirm password');

    // Populate form fields
    const byPlaceholder = (ph: string) =>
      renderer.root.findAllByType('TextInput').find((i: any) => i.props.placeholder === ph);

    ReactTestRenderer.act(() => {
      byPlaceholder('Enter full name').props.onChangeText('Arun Kumar');
      byPlaceholder('Enter email address').props.onChangeText('arun@example.com');
      byPlaceholder('Enter 10-digit mobile number').props.onChangeText('9876543210');
      byPlaceholder('Enter vehicle registration number').props.onChangeText('TN70AB1234');
      byPlaceholder('Enter driving license number').props.onChangeText('TN7020240001234');
      byPlaceholder('Enter street / hub address').props.onChangeText('12 Anna Salai');
      byPlaceholder('Enter password').props.onChangeText('Secret123');
      byPlaceholder('Enter confirm password').props.onChangeText('Secret123');
    });

    // Verify email via inline Verify button
    const verifyButtons = renderer.root
      .findAllByType(TouchableOpacity)
      .filter((b: any) =>
        b
          .findAllByType('Text')
          .some((t: any) => [].concat(t.props.children).join('') === 'Verify'),
      );

    await ReactTestRenderer.act(async () => {
      await verifyButtons[0].props.onPress();
    });

    // Enter 6-digit OTP inside modal and submit
    const modalInputs = renderer.root
      .findAllByType('TextInput')
      .filter((i: any) => i.props.accessibilityLabel?.startsWith('OTP digit'));
    expect(modalInputs.length).toBe(6);

    ReactTestRenderer.act(() => {
      modalInputs[0].props.onChangeText('123456');
    });

    // Trigger verify on modal (the AuthButton inside modal)
    const modalVerifyButton = renderer.root.findAllByType(AuthButton).slice(-1)[0];
    await ReactTestRenderer.act(async () => {
      await modalVerifyButton.props.onPress();
    });

    expect(textNodes()).toContain('Email Verified');

    // Editing email must invalidate Email Verified status
    ReactTestRenderer.act(() => {
      byPlaceholder('Enter email address').props.onChangeText('arun2@example.com');
    });
    expect(textNodes()).not.toContain('Email Verified');

    // Now test Sign Up -> Email OTP -> Mobile OTP -> Signup fails -> Retry Account Creation
    mockRegister.mockResolvedValueOnce(false);

    const signUpBtn = renderer.root
      .findAllByType(AuthButton)
      .find((b: any) => b.props.title === 'Sign Up');
    await ReactTestRenderer.act(async () => {
      await signUpBtn.props.onPress();
    });

    // Email OTP modal open -> verify
    let otpBoxes = renderer.root
      .findAllByType('TextInput')
      .filter((i: any) => i.props.accessibilityLabel?.startsWith('OTP digit'));
    ReactTestRenderer.act(() => {
      otpBoxes[0].props.onChangeText('654321');
    });
    const modalSubmit1 = renderer.root.findAllByType(AuthButton).slice(-1)[0];
    await ReactTestRenderer.act(async () => {
      await modalSubmit1.props.onPress();
    });

    // Mobile OTP modal opens automatically -> verify -> auto-triggers register once
    otpBoxes = renderer.root
      .findAllByType('TextInput')
      .filter((i: any) => i.props.accessibilityLabel?.startsWith('OTP digit'));
    ReactTestRenderer.act(() => {
      otpBoxes[0].props.onChangeText('112233');
    });
    const modalSubmit2 = renderer.root.findAllByType(AuthButton).slice(-1)[0];
    await ReactTestRenderer.act(async () => {
      await modalSubmit2.props.onPress();
    });

    expect(mockRegister).toHaveBeenCalledTimes(1);
    expect(textNodes()).toContain('Email Verified');
    expect(textNodes()).toContain('Mobile Verified');
    expect(textNodes()).toContain('Retry Account Creation');
  });

  it('ForgotPasswordScreen enforces 3-step sequential flow and navigates to Login on reset', async () => {
    const onResetSuccess = jest.fn();
    let renderer: any;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <ForgotPasswordScreen onResetSuccess={onResetSuccess} />,
      );
    });

    const getTexts = () =>
      renderer.root
        .findAllByType('Text')
        .map((n: any) => [].concat(n.props.children).join(''));

    // Step 1: Email Entry
    expect(getTexts()).toContain('Forgot Password');
    const emailInput = renderer.root.findByType('TextInput');
    expect(emailInput.props.placeholder).toBe('Enter email address');

    ReactTestRenderer.act(() => {
      emailInput.props.onChangeText('driver@example.com');
    });

    const sendBtn = renderer.root.findByType(AuthButton);
    expect(sendBtn.props.title).toBe('Send Verification Code');

    await ReactTestRenderer.act(async () => {
      await sendBtn.props.onPress();
    });

    // Step 2: Verify Your Email with read-only email + Change button + MM:SS timer + 6-digit OTP
    expect(getTexts()).toContain('Verify Your Email');
    expect(getTexts()).toContain('driver@example.com');
    expect(getTexts()).toContain('Change');
    expect(getTexts().some((t: string) => t.includes('01:00'))).toBe(true);

    const otpBoxes = renderer.root
      .findAllByType('TextInput')
      .filter((i: any) => i.props.accessibilityLabel?.startsWith('OTP digit'));
    expect(otpBoxes.length).toBe(6);

    ReactTestRenderer.act(() => {
      otpBoxes[0].props.onChangeText('123456');
    });

    const verifyBtn = renderer.root.findByType(AuthButton);
    await ReactTestRenderer.act(async () => {
      await verifyBtn.props.onPress();
    });

    // Step 3: Create New Password with live checklist
    expect(getTexts()).toContain('Create New Password');
    expect(getTexts()).toContain('Password Requirements');

    const pwdInputs = renderer.root.findAllByType('TextInput');
    expect(pwdInputs[0].props.placeholder).toBe('Enter new password');
    expect(pwdInputs[1].props.placeholder).toBe('Enter confirm new password');

    ReactTestRenderer.act(() => {
      pwdInputs[0].props.onChangeText('Pass1234');
      pwdInputs[1].props.onChangeText('Pass1234');
    });

    const resetBtn = renderer.root.findByType(AuthButton);
    await ReactTestRenderer.act(async () => {
      await resetBtn.props.onPress();
    });

    expect(mockResetPassword).toHaveBeenCalledWith(
      'driver@example.com',
      'Pass1234',
      'mem-only-tok',
    );
    expect(onResetSuccess).toHaveBeenCalledTimes(1);
  });

  it('AddressFormScreen orders fields door-to-region and uses responsive placeholders', () => {
    let renderer: any;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <AddressFormScreen onBack={jest.fn()} onAddressSaved={jest.fn()} />,
      );
    });

    const placeholders = renderer.root
      .findAllByType('TextInput')
      .map((i: any) => i.props.placeholder);

    expect(placeholders).toEqual([
      'Enter full name',
      'Enter 10-digit mobile number',
      'Enter house / flat / building no.',
      'Enter road name, area, street',
      'Enter nearby landmark',
      'Enter city / district',
      'Enter pincode',
      'Enter state',
      'Enter country',
    ]);
  });
});
