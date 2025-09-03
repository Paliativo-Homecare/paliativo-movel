import React, { useState } from "react";
import { View, Dimensions  } from "react-native";
import { Text, Button, Menu, TextInput, Checkbox, TouchableRipple, useTheme } from "react-native-paper";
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

  const { width: screenW } = Dimensions.get("window");
  const menuWidth = Math.min(screenW - 32, 420); // largura máxima do menu

  return (
    <View style={{ marginTop: 16 }}>
      <Text variant="titleMedium" style={{marginBottom: 5}}>{field.displayText}</Text>
      {field.label && <Text variant="bodySmall" style={{marginBottom: 10, marginLeft: 5}}>{field.label}</Text>}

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
      // dá uma largura confortável p/ evitar quebra desnecessária
      contentStyle={{ width: menuWidth, paddingVertical: 4 }}
      // anchor com texto que PODE quebrar linha:
      anchor={
        <TouchableRipple
          onPress={() => setMenuVisible(true)}
          style={{
            borderWidth: 1,
            borderColor: "#C7C7C7",
            borderRadius: 6,
            paddingVertical: 12,
            paddingHorizontal: 12,
            alignSelf: "stretch",
            minHeight: 48,
            justifyContent: "center",
          }}
        >
          <Text style={{ flexShrink: 1 }}>
            {value || "Selecione uma opção"}
          </Text>
        </TouchableRipple>
      }
    >
      {field.options.map((option, index) => {
        const selected = value === option;
        return (
          <TouchableRipple
            key={index}
            onPress={() => {
              onChange(option);
              setMenuVisible(false);
            }}
            style={{
              paddingVertical: 12,
              paddingHorizontal: 16,
              borderRadius: 8,
              backgroundColor: selected ? "rgba(98, 0, 238, 0.08)" : "transparent",
            }}
          >
            <View>
              <Text
                // sem numberOfLines => pode quebrar em quantas linhas precisar
                style={{
                  flexShrink: 1,
                  color: selected ? "#6200ee" : "#1c1b1f",
                  fontWeight: selected ? "600" : "400",
                }}
              >
                {option}
              </Text>
            </View>
          </TouchableRipple>
        );
      })}
    </Menu>
  </>
)}
      {/* Lista */}
      {field.type === "list" && field.options && (
        <View style={{ marginTop: 8 }}>
          {field.options.map((option, index) => {
            const selected = value === option;
            return (
              <Button
                key={index}
                mode={selected ? "contained-tonal" : "outlined"}
                onPress={() => onChange(option)}
                style={{
                  marginBottom: 10,
                  borderRadius: 12,
                }}
                contentStyle={{ paddingVertical: 8 }}
                textColor={selected ? "#6200ee" : undefined}
              >
                {option}
              </Button>
            );
          })}
        </View>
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
        <>
          {field.options && field.options.length > 0 ? (
            <View style={{ marginTop: 8 }}>
              {(field.options ?? []).map((option, index) => {
                const arr: string[] = Array.isArray(value) ? value : [];
                const checked = arr.includes(option);
                return (
                  <Checkbox.Item
                    key={index}
                    label={option}
                    status={checked ? "checked" : "unchecked"}
                    onPress={() => {
                      const next = checked
                        ? arr.filter(v => v !== option)
                        : [...arr, option];
                      onChange(next);
                    }}
                  />
                );
              })}
            </View>
          ) : (
            // compat: se não houver options, mantém boolean único
            <Checkbox.Item
              label={field.displayText}
              status={value ? "checked" : "unchecked"}
              onPress={() => onChange(!value)}
            />
          )}
        </>
      )}
    </View>
    
  );
};

export default DynamicFieldRenderer;
