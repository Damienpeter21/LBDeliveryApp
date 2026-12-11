import React from 'react';
import { ActivityIndicator, StyleSheet, TextInput, TouchableOpacity, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme } from '../../../theme';

interface SearchBarProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  onSubmitEditing?: () => void;
  loading?: boolean;
}

export const SearchBar: React.FC<SearchBarProps> = ({
  value,
  onChangeText,
  placeholder = 'Search products, brands and more...',
  onSubmitEditing,
  loading = false,
}) => {
  const { colors, spacing, borderRadius } = useTheme();

  const containerDynamicStyle = {
    backgroundColor: colors.surface,
    borderColor: value.trim().length > 0 ? colors.primary : colors.border,
    borderRadius: borderRadius.lg + 2,
    marginHorizontal: spacing.md,
    marginVertical: spacing.xs + 2,
    shadowColor: colors.primary,
  };

  return (
    <View
      style={[
        styles.container,
        value.trim().length > 0 ? styles.containerActive : styles.containerIdle,
        containerDynamicStyle,
      ]}
    >
      <View style={styles.contentRow}>
        <View
          style={[
            styles.searchIconBox,
            { backgroundColor: value.trim().length > 0 ? `${colors.primary}18` : colors.surfaceVariant },
          ]}
        >
          <Ionicons
            name="search"
            size={16}
            color={value.trim().length > 0 ? colors.primary : colors.textSecondary}
          />
        </View>

        <TextInput
          style={[styles.input, { color: colors.textPrimary }]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.inputPlaceholder}
          autoCorrect={false}
          returnKeyType="search"
          onSubmitEditing={onSubmitEditing}
        />

        {loading && (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="small" color={colors.primary} />
          </View>
        )}

        {value.length > 0 && !loading && (
          <TouchableOpacity
            onPress={() => onChangeText('')}
            style={styles.clearBtn}
            activeOpacity={0.7}
          >
            <Ionicons name="close-circle" size={18} color={colors.textSecondary} />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    height: 44,
    borderWidth: 1.2,
    paddingHorizontal: 10,
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    elevation: 3,
  },
  containerActive: {
    shadowOpacity: 0.08,
  },
  containerIdle: {
    shadowOpacity: 0.03,
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  searchIconBox: {
    width: 30,
    height: 30,
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  input: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    paddingVertical: 0,
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  clearBtn: {
    padding: 6,
    marginRight: 2,
  },
  loadingBox: {
    padding: 6,
    marginRight: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
