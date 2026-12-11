import React, { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme } from '../../../theme';
import { AuthButton } from './AuthButton';
import { OtpInput, OtpInputRef } from './OtpInput';

export type VerificationChannel = 'email' | 'mobile';

interface VerificationOtpModalProps {
  visible: boolean;
  channel: VerificationChannel;
  target: string;
  loading?: boolean;
  resending?: boolean;
  error?: string | null;
  cooldownSeconds?: number;
  onVerify: (otp: string) => void;
  onResend: () => void;
  onClose: () => void;
}

function formatTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const VerificationOtpModal: React.FC<VerificationOtpModalProps> = ({
  visible,
  channel,
  target,
  loading = false,
  resending = false,
  error,
  cooldownSeconds = 0,
  onVerify,
  onResend,
  onClose,
}) => {
  const { colors, borderRadius } = useTheme();
  const otpRef = useRef<OtpInputRef>(null);
  const resendTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [otp, setOtp] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (resendTimerRef.current) {
        clearTimeout(resendTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!visible) {
      setOtp('');
      setLocalError(null);
      return undefined;
    }

    const timer = setTimeout(() => {
      otpRef.current?.focusFirst();
    }, 180);

    return () => clearTimeout(timer);
  }, [visible, channel]);

  const handleSubmit = () => {
    const cleanOtp = otp.replace(/\D/g, '');
    if (cleanOtp.length !== 6) {
      setLocalError('Please enter the 6-digit verification code');
      return;
    }
    setLocalError(null);
    onVerify(cleanOtp);
  };

  const handleResendPress = () => {
    if (cooldownSeconds > 0 || resending || loading) {
      return;
    }
    setOtp('');
    setLocalError(null);
    onResend();
    if (resendTimerRef.current) {
      clearTimeout(resendTimerRef.current);
    }
    resendTimerRef.current = setTimeout(() => {
      otpRef.current?.focusFirst();
    }, 180);
  };

  const isEmail = channel === 'email';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={loading ? undefined : onClose}
    >
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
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
          <View style={styles.headerRow}>
            <View style={[styles.iconCircle, { backgroundColor: colors.surfaceVariant }]}>
              <Ionicons
                name={isEmail ? 'mail-outline' : 'phone-portrait-outline'}
                size={20}
                color={colors.primary}
              />
            </View>
            <View style={styles.headerTextCol}>
              <Text style={[styles.title, { color: colors.textPrimary }]}>
                {isEmail ? 'Verify Email Address' : 'Verify Mobile Number'}
              </Text>
              <Text style={[styles.subtitle, { color: colors.textSecondary }]} numberOfLines={2}>
                Enter the 6-digit code sent to{' '}
                <Text style={[styles.targetText, { color: colors.textPrimary }]}>{target}</Text>
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              disabled={loading}
              style={[styles.closeBtn, { backgroundColor: colors.surfaceVariant }]}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="close" size={18} color={colors.textPrimary} />
            </TouchableOpacity>
          </View>

          <OtpInput
            ref={otpRef}
            value={otp}
            onChange={code => {
              setOtp(code);
              if (localError) setLocalError(null);
            }}
            error={localError || error}
            disabled={loading}
          />

          <View style={styles.resendRow}>
            {cooldownSeconds > 0 ? (
              <Text style={[styles.cooldownText, { color: colors.textSecondary }]}>
                Resend code in {formatTimer(cooldownSeconds)}
              </Text>
            ) : (
              <TouchableOpacity
                onPress={handleResendPress}
                disabled={resending || loading}
                activeOpacity={0.7}
              >
                <Text style={[styles.resendLink, { color: colors.primary }]}>
                  {resending ? 'Sending code...' : 'Resend OTP'}
                </Text>
              </TouchableOpacity>
            )}
          </View>

          <AuthButton
            title="Verify"
            loadingTitle="Verifying..."
            loading={loading}
            disabled={otp.replace(/\D/g, '').length !== 6}
            onPress={handleSubmit}
          />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    borderWidth: 1,
    padding: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 6,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  headerTextCol: {
    flex: 1,
    marginRight: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 2,
  },
  subtitle: {
    fontSize: 12.5,
    lineHeight: 17,
  },
  targetText: {
    fontWeight: '700',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  resendRow: {
    alignItems: 'center',
    marginBottom: 8,
    marginTop: 2,
  },
  cooldownText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  resendLink: {
    fontSize: 13,
    fontWeight: '700',
  },
});
