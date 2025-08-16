import React, { useState } from "react";
import { View } from "react-native";
import { Text, Button, Menu, TextInput, Checkbox } from "react-native-paper";
import Slider from "@react-native-community/slider";
import DateTimePicker from "@react-native-community/datetimepicker";

interface Field {
  type: string;
  variableName: string;
  displayText: string;
  label?: string;
  min?: number;
  max?: number;
  options?: string[];
}

interface Props {
  field: Field;
  value: any;
  onChange: (value: any) => void;
}

const DynamicFieldRenderer: React.FC<Props> = ({ field, value, onChange }) => {
  const [menuVisible, setMenuVisible] = useState(false);
  const [sliderTempValue, setSliderTempValue] = useState<number>(value ?? field.min ?? 0);
  const [showDatePicker, setShowDatePicker] = useState(false);

  return (
    <View style={{ marginTop: 16 }}>
      <Text variant="titleMedium">{field.displayText}</Text>
      {field.label && <Text variant="bodySmall">{field.label}</Text>}

      {/* Texto */}
      {field.type === "text" && (
        <TextInput
          label={field.displayText}
          value={value ?? ""}
          onChangeText={(text) => onChange(text)}
          mode="outlined"
          style={{ marginTop: 8 }}
        />
      )}

      {/* Numérico */}
      {field.type === "number" && (
        <TextInput
          label={field.displayText}
          value={value?.toString() ?? ""}
          onChangeText={(text) => {
            const num = parseFloat(text);
            onChange(isNaN(num) ? "" : num);
          }}
          keyboardType="numeric"
          mode="outlined"
          style={{ marginTop: 8 }}
        />
      )}

      {/* Selecionável */}
      {field.type === "select" && field.options && (
        <>
          <Menu
            visible={menuVisible}
            onDismiss={() => setMenuVisible(false)}
            anchor={
              <Button mode="outlined" onPress={() => setMenuVisible(true)}>
                {value || "Selecione uma opção"}
              </Button>
            }
          >
            {field.options.map((option, index) => (
              <Menu.Item
                key={index}
                title={option}
                onPress={() => {
                  onChange(option);
                  setMenuVisible(false);
                }}
              />
            ))}
          </Menu>
        </>
      )}

      {/* Data */}
      {field.type === "date" && (
        <>
          <Button mode="outlined" onPress={() => setShowDatePicker(true)}>
            {value ? new Date(value).toLocaleDateString() : "Selecionar data"}
          </Button>
          {showDatePicker && (
            <DateTimePicker
              value={value ? new Date(value) : new Date()}
              mode="date"
              display="default"
              onChange={(event, selectedDate) => {
                setShowDatePicker(false);
                if (selectedDate) {
                  onChange(selectedDate.toISOString());
                }
              }}
            />
          )}
        </>
      )}

      {/* Slider */}
      {field.type === "slider" && (
        <>
          <Text>
            Min: {field.min ?? 0} | Max: {field.max ?? 10} | Selecionado: {sliderTempValue}
          </Text>
          <Slider
            style={{ width: "100%", height: 40 }}
            minimumValue={Number(field.min ?? 0)}
            maximumValue={Number(field.max ?? 10)}
            step={1}
            value={Number(value ?? field.min ?? 0)}
            onValueChange={(val) => setSliderTempValue(val)}
            onSlidingComplete={(val) => onChange(val)}
            minimumTrackTintColor="#1EB1FC"
            maximumTrackTintColor="#8B8B8B"
            thumbTintColor="#1EB1FC"
          />
        </>
      )}

      {/* Checkbox */}
      {field.type === "checkbox" && (
        <Checkbox.Item
          label={field.displayText}
          status={value ? "checked" : "unchecked"}
          onPress={() => onChange(!value)}
        />
      )}
    </View>
  );
};

export default DynamicFieldRenderer;
