import React, {
  forwardRef,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme } from '../../../theme';

type OtpBoxInstance = React.ComponentRef<typeof TextInput>;

export interface OtpInputRef {
  focusFirst: () => void;
  clear: () => void;
}

interface OtpInputProps {
  value: string;
  onChange: (code: string) => void;
  length?: number;
  error?: string | null;
  disabled?: boolean;
  autoFocus?: boolean;
  onComplete?: (code: string) => void;
}

export const OtpInput = forwardRef<OtpInputRef, OtpInputProps>(
  (
    {
      value,
      onChange,
      length = 6,
      error,
      disabled = false,
      autoFocus = false,
      onComplete,
    },
    ref,
  ) => {
    const { colors, borderRadius } = useTheme();
    const inputRefs = useRef<Array<OtpBoxInstance | null>>([]);
    const [focusedIndex, setFocusedIndex] = useState<number | null>(null);

    useImperativeHandle(ref, () => ({
      focusFirst: () => {
        inputRefs.current[0]?.focus();
      },
      clear: () => {
        onChange('');
        inputRefs.current[0]?.focus();
      },
    }));

    const digits = useMemo(() => {
      const cleaned = value.replace(/\D/g, '').slice(0, length);
      return Array.from({ length }, (_, idx) => cleaned[idx] ?? '');
    }, [length, value]);

    const commitDigits = (nextDigits: string[]) => {
      const nextCode = nextDigits.join('');
      onChange(nextCode);
      if (nextCode.length === length && nextDigits.every(d => d !== '')) {
        onComplete?.(nextCode);
      }
    };

    const handleChangeText = (index: number, rawText: string) => {
      const clean = rawText.replace(/\D/g, '');

      if (clean.length === 0) {
        const nextDigits = [...digits];
        nextDigits[index] = '';
        commitDigits(nextDigits);
        return;
      }

      // Full-code paste or OS OTP autofill (e.g. oneTimeCode / sms-otp)
      if (clean.length >= length) {
        const pasted = clean.slice(0, length).split('');
        commitDigits(pasted);
        inputRefs.current[length - 1]?.focus();
        return;
      }

      if (clean.length > 1) {
        const nextDigits = [...digits];
        for (let offset = 0; offset < clean.length && index + offset < length; offset += 1) {
          nextDigits[index + offset] = clean[offset];
        }
        commitDigits(nextDigits);
        const targetIndex = Math.min(index + clean.length, length - 1);
        inputRefs.current[targetIndex]?.focus();
        return;
      }

      // Single digit entry with auto-advance
      const nextDigits = [...digits];
      nextDigits[index] = clean;
      commitDigits(nextDigits);

      if (index < length - 1) {
        inputRefs.current[index + 1]?.focus();
      }
    };

    const handleKeyPress = (
      index: number,
      event: { nativeEvent: { key: string } },
    ) => {
      if (event.nativeEvent.key === 'Backspace') {
        if (!digits[index] && index > 0) {
          const nextDigits = [...digits];
          nextDigits[index - 1] = '';
          commitDigits(nextDigits);
          inputRefs.current[index - 1]?.focus();
        }
      }
    };

    const errorTextStyle = useMemo(() => ({ color: colors.error }), [colors.error]);

    return (
      <View style={styles.container}>
        <View style={styles.boxRow}>
          {digits.map((digit, index) => {
            const isBoxFocused = focusedIndex === index;
            const hasDigit = Boolean(digit);
            const boxStyle = {
              backgroundColor: disabled ? colors.surfaceVariant : colors.surface,
              color: colors.textPrimary,
              borderRadius: borderRadius.md,
              borderWidth: isBoxFocused || Boolean(error) ? 1.5 : 1.2,
              borderColor: error
                ? colors.error
                : isBoxFocused || hasDigit
                ? colors.primary
                : colors.border,
            };

            return (
              <TextInput
                key={index}
                ref={el => {
                  inputRefs.current[index] = el;
                }}
                value={digit}
                onChangeText={text => handleChangeText(index, text)}
                onKeyPress={event => handleKeyPress(index, event)}
                onFocus={() => setFocusedIndex(index)}
                onBlur={() => setFocusedIndex(prev => (prev === index ? null : prev))}
                keyboardType="number-pad"
                textContentType="oneTimeCode"
                autoComplete="sms-otp"
                maxLength={length}
                editable={!disabled}
                autoFocus={autoFocus && index === 0}
                selectTextOnFocus
                returnKeyType={index === length - 1 ? 'done' : 'next'}
                style={[styles.otpBox, boxStyle]}
                accessibilityLabel={`OTP digit ${index + 1}`}
              />
            );
          })}
        </View>

        {error ? (
          <View style={styles.errorRow}>
            <Ionicons
              name="alert-circle-outline"
              size={13}
              color={colors.error}
              style={styles.errorIcon}
            />
            <Text style={[styles.errorText, errorTextStyle]}>{error}</Text>
          </View>
        ) : null}
      </View>
    );
  },
);

const styles = StyleSheet.create({
  container: {
    marginBottom: 10,
  },
  boxRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  otpBox: {
    flex: 1,
    maxWidth: 48,
    height: 44,
    paddingHorizontal: 0,
    paddingVertical: 0,
    includeFontPadding: false,
    textAlign: 'center',
    textAlignVertical: 'center',
    fontSize: 17,
    fontWeight: '800',
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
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
