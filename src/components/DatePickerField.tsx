import React, { useState } from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';

interface DatePickerFieldProps {
  value: string; // YYYY-MM-DD
  onChange: (newDate: string) => void;
}

function parseIsoDate(iso: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return new Date();
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

function formatIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function DatePickerField({ value, onChange }: DatePickerFieldProps) {
  const [showNativePicker, setShowNativePicker] = useState(false);

  // Web: native browser kalender-kiezer
  if (Platform.OS === 'web') {
    return (
      <View style={styles.webWrapper}>
        <input
          type="date"
          value={value}
          onChange={(e) => {
            if (e.target.value) onChange(e.target.value);
          }}
          style={{
            width: '100%',
            border: 'none',
            outline: 'none',
            backgroundColor: 'transparent',
            fontSize: 15,
            color: '#0f172a',
            fontFamily: 'inherit',
            cursor: 'pointer',
          }}
        />
      </View>
    );
  }

  // Android / iOS: native DateTimePicker
  const handleNativeChange = (_event: DateTimePickerEvent, selectedDate?: Date) => {
    if (Platform.OS === 'android') {
      setShowNativePicker(false);
    }
    if (selectedDate) {
      onChange(formatIsoDate(selectedDate));
    }
  };

  return (
    <View>
      <TouchableOpacity
        style={styles.mobileButton}
        onPress={() => setShowNativePicker((prev) => !prev)}
        activeOpacity={0.7}
      >
        <Ionicons name="calendar-outline" size={18} color="#2563eb" />
        <Text style={styles.mobileButtonText}>{value}</Text>
      </TouchableOpacity>

      {showNativePicker && (
        <DateTimePicker
          value={parseIsoDate(value)}
          mode="date"
          display={Platform.OS === 'ios' ? 'inline' : 'default'}
          onChange={handleNativeChange}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  webWrapper: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 9,
    backgroundColor: '#ffffff',
  },
  mobileButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    padding: 11,
    backgroundColor: '#ffffff',
  },
  mobileButtonText: {
    fontSize: 15,
    color: '#0f172a',
    fontWeight: '500',
  },
});