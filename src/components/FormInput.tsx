import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type TextInputProps,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MemoriaColors, MemoriaRadius } from '@/constants/colors';

interface FormInputProps extends TextInputProps {
  label: string;
  error?: string | null;
  helper?: string;
  isPassword?: boolean;
  required?: boolean;
}

export function FormInput({
  label,
  error,
  helper,
  isPassword = false,
  required = false,
  style,
  multiline,
  ...rest
}: FormInputProps) {
  const [hidden, setHidden] = useState(isPassword);

  return (
    <View style={styles.container}>
      <Text style={styles.label}>
        {label}
        {required ? <Text style={styles.required}> *</Text> : null}
      </Text>
      <View
        style={[
          styles.inputWrap,
          multiline && styles.multilineWrap,
          Boolean(error) && styles.inputError,
        ]}>
        <TextInput
          placeholderTextColor={MemoriaColors.muted}
          secureTextEntry={isPassword ? hidden : false}
          multiline={multiline}
          textAlignVertical={multiline ? 'top' : 'center'}
          style={[styles.input, multiline && styles.multilineInput, style]}
          {...rest}
        />
        {isPassword ? (
          <TouchableOpacity
            onPress={() => setHidden((prev) => !prev)}
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
            style={styles.eyeButton}>
            <Ionicons
              name={hidden ? 'eye-outline' : 'eye-off-outline'}
              size={20}
              color={MemoriaColors.muted}
            />
          </TouchableOpacity>
        ) : null}
      </View>
      {error ? (
        <Text style={styles.errorText}>{error}</Text>
      ) : helper ? (
        <Text style={styles.helperText}>{helper}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 14,
  },
  label: {
    fontSize: 13.5,
    fontWeight: '600',
    color: MemoriaColors.forest,
    marginBottom: 6,
  },
  required: {
    color: MemoriaColors.danger,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: MemoriaColors.white,
    borderWidth: 1,
    borderColor: MemoriaColors.border,
    borderRadius: MemoriaRadius.md,
    paddingHorizontal: 14,
    minHeight: 48,
  },
  multilineWrap: {
    alignItems: 'flex-start',
    paddingVertical: 10,
    minHeight: 96,
  },
  inputError: {
    borderColor: MemoriaColors.danger,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: MemoriaColors.text,
    paddingVertical: 10,
  },
  multilineInput: {
    minHeight: 76,
    paddingTop: 2,
  },
  eyeButton: {
    padding: 6,
    marginLeft: 4,
  },
  errorText: {
    marginTop: 4,
    fontSize: 12.5,
    color: MemoriaColors.danger,
  },
  helperText: {
    marginTop: 4,
    fontSize: 12,
    color: MemoriaColors.muted,
  },
});
