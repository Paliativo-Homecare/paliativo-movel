import React, { useState } from "react";
import { View, Dimensions, TouchableOpacity, Image } from "react-native";
import {
  Text,
  Menu,
  TextInput,
  TouchableRipple,
  useTheme,
} from "react-native-paper";
import Slider from "@react-native-community/slider";
import DateTimePicker from "@react-native-community/datetimepicker";
import * as Speech from "expo-speech";

interface FieldOption {
  label: string;
  icon?: string;
  image?: string;
  value?: number;
}

interface Field {
  type: string;
  variableName: string;
  displayText: string;
  label?: string;
  description?: string;
  min?: number;
  max?: number;
  options?: (string | FieldOption)[];
  freeTextOptions?: string[];
  emoji?: string;
  icon?: string;
  readable?: boolean;
  // apenas para type === "section" — título e texto têm tamanho/estilo independentes
  sectionTitleSize?: "small" | "medium" | "large" | "xlarge";
  sectionTextSize?: "small" | "medium" | "large" | "xlarge";
  sectionTextBold?: boolean;
  sectionTextItalic?: boolean;
  sectionTextColor?: string;
}

// tamanho do título/ícone específico do bloco de Seção — espelha SECTION_SIZE_MAP do web
const SECTION_SIZE_MAP: Record<string, number> = {
  small: 18,
  medium: 22,
  large: 28,
  xlarge: 34,
};

// tamanho do texto explicativo da Seção — espelha FONT_SIZE_MAP do web
const SECTION_TEXT_SIZE_MAP: Record<string, number> = {
  small: 13,
  medium: 15,
  large: 18,
  xlarge: 22,
};

interface Props {
  field: Field;
  value: any;
  onChange: (value: any) => void;
  onOptionSelect?: (label: string) => void;
  onAutoAdvance?: () => void;
  baseSize?: number;
  compact?: boolean;
}

// espelha normalizeOptions() do web (src/pages/FormBuilder.tsx) — aceita string legado ou objeto
function normalizeOption(opt: string | FieldOption): FieldOption {
  return typeof opt === "string" ? { label: opt } : opt;
}

const DynamicFieldRenderer: React.FC<Props> = ({ field, value, onChange, onOptionSelect, onAutoAdvance, baseSize = 15, compact }) => {
  const [menuVisible, setMenuVisible] = useState(false);
  const [sliderTempValue, setSliderTempValue] = useState<number>(value ?? field.min ?? 0);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const theme = useTheme();

  const { width: screenW } = Dimensions.get("window");
  const menuWidth = Math.min(screenW - 32, 420);

  const normalizedOptions = (field.options ?? []).map(normalizeOption);
  const freeTextSet = new Set(field.freeTextOptions ?? []);
  const isFreeText = (label: string) => freeTextSet.has(label);

  // opção "ativa" (valor único: select/list/card-select) — não pode ser `value === opt.label`
  // porque, numa opção de campo livre, `value` vira o texto digitado, não o label da opção
  const [activeOptionLabel, setActiveOptionLabel] = useState<string | null>(() => {
    if (value === undefined || value === null || value === "") return null;
    const direct = normalizedOptions.find((o) => o.label === value);
    if (direct) return direct.label;
    return field.freeTextOptions?.length ? field.freeTextOptions[0] : null;
  });
  const [freeTextValue, setFreeTextValue] = useState<string>(() => {
    if (activeOptionLabel && isFreeText(activeOptionLabel) && value !== activeOptionLabel) {
      return String(value ?? "");
    }
    return "";
  });

  // texto digitado por opção de campo livre marcada (checkbox — valor múltiplo)
  const [freeTextValues, setFreeTextValues] = useState<Record<string, string>>(() => {
    const arr: string[] = Array.isArray(value) ? value : [];
    const normalLabels = new Set(normalizedOptions.filter((o) => !isFreeText(o.label)).map((o) => o.label));
    const unmatched = arr.filter((v) => !normalLabels.has(v));
    const freeOpts = field.freeTextOptions ?? [];
    const init: Record<string, string> = {};
    unmatched.forEach((v, i) => { if (freeOpts[i]) init[freeOpts[i]] = v; });
    return init;
  });

  const handleSpeak = () => {
    if (speaking) {
      Speech.stop();
      setSpeaking(false);
      return;
    }
    const text = [field.displayText, field.label].filter(Boolean).join(". ");
    if (!text) return;
    setSpeaking(true);
    Speech.speak(text, {
      language: "pt-BR",
      onDone: () => setSpeaking(false),
      onStopped: () => setSpeaking(false),
      onError: () => setSpeaking(false),
    });
  };

  // ── SEÇÃO: mensagem centralizada, título e texto com tamanho/estilo independentes (espelha MobilePreview.tsx web).
  // Em modo compacto (agrupada com outras perguntas na mesma página paginada), usa um tratamento
  // bem menor — o "banner cheio" só faz sentido quando a seção está sozinha na tela. ──
  if (field.type === "section") {
    const scale = compact ? 0.7 : 1;
    const titleSize = (SECTION_SIZE_MAP[field.sectionTitleSize ?? "medium"] ?? SECTION_SIZE_MAP.medium) * scale;
    const textSize = (SECTION_TEXT_SIZE_MAP[field.sectionTextSize ?? "medium"] ?? SECTION_TEXT_SIZE_MAP.medium) * scale;
    return (
      <View
        style={{
          backgroundColor: theme.colors.primary,
          borderRadius: compact ? 14 : 20,
          padding: compact ? 14 : 24,
          alignItems: "center",
          width: "100%",
        }}
      >
        {field.icon ? (
          <Text style={{ fontSize: titleSize * 1.6, lineHeight: titleSize * 1.8, marginBottom: 8 }}>
            {field.icon}
          </Text>
        ) : null}
        <Text style={{ fontSize: titleSize, fontWeight: "700", color: "#fff", lineHeight: titleSize + 5, textAlign: "center" }}>
          {field.displayText || "Seção"}
        </Text>
        {field.description ? (
          <Text
            style={{
              fontSize: textSize,
              color: field.sectionTextColor || "rgba(255,255,255,0.85)",
              fontWeight: field.sectionTextBold ? "700" : "400",
              fontStyle: field.sectionTextItalic ? "italic" : "normal",
              marginTop: 8,
              lineHeight: textSize + 6,
              textAlign: "center",
            }}
          >
            {field.description}
          </Text>
        ) : null}
      </View>
    );
  }

  // Header: título e sublabel (omitido para step_choice, que tem layout próprio)
  const renderHeader = () => {
    if (field.type === "step_choice") return null;
    return (
      <View style={{ marginBottom: 16, flexDirection: "row", alignItems: "flex-start" }}>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            {field.icon ? (
              <Text style={{ fontSize: baseSize * 1.5, marginRight: 8 }}>{field.icon}</Text>
            ) : null}
            <Text
              style={{
                flex: 1,
                fontSize: baseSize + 3,
                fontWeight: "700",
                color: theme.colors.onSurface,
                lineHeight: baseSize + 8,
              }}
            >
              {field.displayText}
            </Text>
          </View>
          {field.label ? (
            <Text
              style={{
                fontSize: baseSize - 1,
                color: theme.colors.onSurfaceVariant,
                marginTop: 4,
                lineHeight: baseSize + 5,
              }}
            >
              {field.label}
            </Text>
          ) : null}
        </View>
        {field.readable ? (
          <TouchableOpacity
            onPress={handleSpeak}
            accessibilityLabel="Ouvir pergunta"
            style={{ padding: 6, marginLeft: 4 }}
          >
            <Text style={{ fontSize: 20 }}>{speaking ? "🔊" : "🔈"}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    );
  };

  return (
    <View>
      {renderHeader()}

      {/* ── Texto ── */}
      {field.type === "text" && (
        <TextInput
          label={field.displayText}
          value={value ?? ""}
          onChangeText={(text) => onChange(text)}
          mode="outlined"
          style={{ backgroundColor: theme.colors.surface }}
        />
      )}

      {/* ── Numérico ── */}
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
          style={{ backgroundColor: theme.colors.surface }}
        />
      )}

      {/* ── Select (dropdown) ── */}
      {field.type === "select" && normalizedOptions.length > 0 && (
        <>
        <Menu
          visible={menuVisible}
          onDismiss={() => setMenuVisible(false)}
          contentStyle={{ width: menuWidth, paddingVertical: 4, borderRadius: 14 }}
          anchor={
            <TouchableRipple
              onPress={() => setMenuVisible(true)}
              borderless
              style={{
                borderWidth: 1.5,
                borderColor: menuVisible ? theme.colors.primary : theme.colors.outline,
                borderRadius: 12,
                paddingVertical: 14,
                paddingHorizontal: 16,
                backgroundColor: theme.colors.surface,
                flexDirection: "row",
                alignItems: "center",
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <Text
                  style={{
                    flex: 1,
                    fontSize: baseSize + 1,
                    color: value ? theme.colors.onSurface : theme.colors.onSurfaceVariant,
                  }}
                >
                  {value || "Selecione uma opção"}
                </Text>
                <Text style={{ fontSize: 18, color: theme.colors.onSurfaceVariant, marginLeft: 8 }}>
                  {menuVisible ? "▴" : "▾"}
                </Text>
              </View>
            </TouchableRipple>
          }
        >
          {normalizedOptions.map((opt, index) => {
            const selected = activeOptionLabel === opt.label;
            return (
              <TouchableRipple
                key={index}
                onPress={() => {
                  setActiveOptionLabel(opt.label);
                  onChange(opt.label);
                  onOptionSelect?.(opt.label);
                  setMenuVisible(false);
                }}
                style={{
                  paddingVertical: 13,
                  paddingHorizontal: 16,
                  backgroundColor: selected ? theme.colors.primaryContainer : "transparent",
                  flexDirection: "row",
                  alignItems: "center",
                }}
              >
                <>
                  {opt.icon ? <Text style={{ fontSize: 16, marginRight: 8 }}>{opt.icon}</Text> : null}
                  <Text
                    style={{
                      fontSize: baseSize,
                      color: selected ? theme.colors.onPrimaryContainer : theme.colors.onSurface,
                      fontWeight: selected ? "600" : "400",
                    }}
                  >
                    {opt.label}
                  </Text>
                </>
              </TouchableRipple>
            );
          })}
        </Menu>
        {activeOptionLabel && isFreeText(activeOptionLabel) && (
          <TextInput
            mode="outlined"
            placeholder="Digite sua resposta"
            value={freeTextValue}
            onChangeText={(t) => { setFreeTextValue(t); onChange(t); }}
            style={{ marginTop: 8, backgroundColor: theme.colors.surface }}
          />
        )}
        </>
      )}

      {/* ── Lista (radio cards) ── */}
      {field.type === "list" && normalizedOptions.length > 0 && (
        <View style={{ rowGap: 10 }}>
          {normalizedOptions.map((opt, index) => {
            const selected = activeOptionLabel === opt.label;
            return (
              <React.Fragment key={index}>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => {
                  setActiveOptionLabel(opt.label);
                  onChange(opt.label);
                  onOptionSelect?.(opt.label);
                }}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  paddingVertical: 14,
                  paddingHorizontal: 16,
                  borderRadius: 14,
                  borderWidth: 1.5,
                  borderColor: selected ? theme.colors.primary : theme.colors.outlineVariant,
                  backgroundColor: selected ? theme.colors.primaryContainer : theme.colors.surface,
                }}
              >
                {/* Radio dot */}
                <View
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 11,
                    borderWidth: 2,
                    borderColor: selected ? theme.colors.primary : theme.colors.outline,
                    backgroundColor: selected ? theme.colors.primary : "transparent",
                    marginRight: 14,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {selected && (
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: "#fff" }} />
                  )}
                </View>
                {opt.icon ? <Text style={{ fontSize: 18, marginRight: 8 }}>{opt.icon}</Text> : null}
                <Text
                  style={{
                    flex: 1,
                    fontSize: baseSize,
                    fontWeight: selected ? "600" : "400",
                    color: selected ? theme.colors.onPrimaryContainer : theme.colors.onSurface,
                    lineHeight: baseSize + 7,
                  }}
                >
                  {opt.label}
                </Text>
              </TouchableOpacity>
              {selected && isFreeText(opt.label) && (
                <TextInput
                  mode="outlined"
                  placeholder="Digite sua resposta"
                  value={freeTextValue}
                  onChangeText={(t) => { setFreeTextValue(t); onChange(t); }}
                  style={{ backgroundColor: theme.colors.surface }}
                />
              )}
              </React.Fragment>
            );
          })}
        </View>
      )}

      {/* ── Data ── */}
      {field.type === "date" && (
        <>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => setShowDatePicker(true)}
            style={{
              flexDirection: "row",
              alignItems: "center",
              paddingVertical: 14,
              paddingHorizontal: 16,
              borderRadius: 12,
              borderWidth: 1.5,
              borderColor: theme.colors.outline,
              backgroundColor: theme.colors.surface,
            }}
          >
            <Text
              style={{
                flex: 1,
                fontSize: 16,
                color: value ? theme.colors.onSurface : theme.colors.onSurfaceVariant,
              }}
            >
              {value
                ? new Date(value).toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" })
                : "Selecionar data"}
            </Text>
            <Text style={{ fontSize: 22 }}>📅</Text>
          </TouchableOpacity>

          {showDatePicker && (
            <DateTimePicker
              value={value ? new Date(value) : new Date()}
              mode="date"
              display="default"
              onChange={(event, selectedDate) => {
                setShowDatePicker(false);
                if (selectedDate) onChange(selectedDate.toISOString());
              }}
            />
          )}
        </>
      )}

      {/* ── Slider ── */}
      {field.type === "slider" && (
        <View>
          {/* Valor em destaque */}
          <View style={{ alignItems: "center", marginBottom: 12 }}>
            <View
              style={{
                backgroundColor: theme.colors.primary,
                borderRadius: 24,
                paddingHorizontal: 28,
                paddingVertical: 10,
                minWidth: 72,
                alignItems: "center",
              }}
            >
              <Text style={{ color: "#fff", fontWeight: "700", fontSize: 26 }}>
                {sliderTempValue}
              </Text>
            </View>
          </View>

          <Slider
            style={{ width: "100%", height: 44 }}
            minimumValue={Number(field.min ?? 0)}
            maximumValue={Number(field.max ?? 10)}
            step={1}
            value={Number(value ?? field.min ?? 0)}
            onValueChange={(val) => setSliderTempValue(val)}
            onSlidingComplete={(val) => onChange(val)}
            minimumTrackTintColor={theme.colors.primary}
            maximumTrackTintColor={theme.colors.surfaceVariant}
            thumbTintColor={theme.colors.primary}
          />

          {/* Labels min / max */}
          <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 4 }}>
            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
              {field.min ?? 0}
            </Text>
            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
              {field.max ?? 10}
            </Text>
          </View>
        </View>
      )}

      {/* ── Step Choice ── */}
      {field.type === "step_choice" && field.options && (
        <>
          <View
            style={{
              backgroundColor: "#fff",
              borderRadius: 24,
              paddingHorizontal: 28,
              paddingVertical: 32,
              alignItems: "center",
              elevation: 3,
              shadowColor: "#000",
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.08,
              shadowRadius: 8,
              marginBottom: 8,
            }}
          >
            {field.emoji ? (
              <View
                style={{
                  width: 80,
                  height: 80,
                  borderRadius: 40,
                  backgroundColor: "#E6F4F1",
                  alignItems: "center",
                  justifyContent: "center",
                  marginBottom: 20,
                }}
              >
                <Text style={{ fontSize: 42 }}>{field.emoji}</Text>
              </View>
            ) : null}
            <Text
              style={{
                fontSize: 18,
                fontWeight: "700",
                textAlign: "center",
                color: "#1E2D3D",
                lineHeight: 26,
                marginBottom: field.label ? 10 : 0,
              }}
            >
              {field.displayText}
            </Text>
            {field.label ? (
              <Text style={{ fontSize: 14, textAlign: "center", color: "#8E9BAD", lineHeight: 20 }}>
                {field.label}
              </Text>
            ) : null}
          </View>

          <View style={{ marginTop: 16, rowGap: 10 }}>
            {field.options.slice(0, 4).map((option, index) => {
              const label = typeof option === "string" ? option : option.label;
              const isSelected = value === label;
              return (
                <TouchableOpacity
                  key={index}
                  activeOpacity={0.75}
                  onPress={() => {
                    onChange(label);
                    setTimeout(() => onAutoAdvance?.(), 350);
                  }}
                  style={{
                    height: 56,
                    borderRadius: 28,
                    backgroundColor: isSelected ? "#4A90B8" : "#CBE8E2",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text
                    style={{
                      fontSize: 16,
                      fontWeight: "600",
                      color: isSelected ? "#fff" : "#2D6B60",
                      letterSpacing: 0.5,
                    }}
                  >
                    {label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </>
      )}

      {/* ── Checkbox (multi-select cards) ── */}
      {field.type === "checkbox" && (
        <>
          {normalizedOptions.length > 0 ? (
            <View style={{ rowGap: 8 }}>
              {normalizedOptions.map((opt, index) => {
                const arr: string[] = Array.isArray(value) ? value : [];
                const optionIsFreeText = isFreeText(opt.label);
                const checked = optionIsFreeText
                  ? Object.prototype.hasOwnProperty.call(freeTextValues, opt.label)
                  : arr.includes(opt.label);
                return (
                  <React.Fragment key={index}>
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => {
                      if (optionIsFreeText) {
                        if (checked) {
                          const text = freeTextValues[opt.label] ?? "";
                          const nextFreeText = { ...freeTextValues };
                          delete nextFreeText[opt.label];
                          setFreeTextValues(nextFreeText);
                          onChange(arr.filter((v) => v !== text));
                        } else {
                          setFreeTextValues((prev) => ({ ...prev, [opt.label]: "" }));
                          onOptionSelect?.(opt.label);
                        }
                        return;
                      }
                      const next = checked
                        ? arr.filter((v) => v !== opt.label)
                        : [...arr, opt.label];
                      onChange(next);
                      onOptionSelect?.(opt.label);
                    }}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      paddingVertical: 13,
                      paddingHorizontal: 16,
                      borderRadius: 14,
                      borderWidth: 1.5,
                      borderColor: checked ? theme.colors.primary : theme.colors.outlineVariant,
                      backgroundColor: checked ? theme.colors.primaryContainer : theme.colors.surface,
                    }}
                  >
                    {/* Checkbox square */}
                    <View
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: 6,
                        borderWidth: 2,
                        borderColor: checked ? theme.colors.primary : theme.colors.outline,
                        backgroundColor: checked ? theme.colors.primary : "transparent",
                        marginRight: 14,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      {checked && (
                        <Text style={{ color: "#fff", fontSize: 13, fontWeight: "700", lineHeight: 16 }}>
                          ✓
                        </Text>
                      )}
                    </View>
                    {opt.icon ? <Text style={{ fontSize: 18, marginRight: 8 }}>{opt.icon}</Text> : null}
                    <Text
                      style={{
                        flex: 1,
                        fontSize: baseSize,
                        fontWeight: checked ? "600" : "400",
                        color: checked ? theme.colors.onPrimaryContainer : theme.colors.onSurface,
                        lineHeight: baseSize + 7,
                      }}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                  {checked && optionIsFreeText && (
                    <TextInput
                      mode="outlined"
                      placeholder="Digite sua resposta"
                      value={freeTextValues[opt.label] ?? ""}
                      onChangeText={(text) => {
                        const normalLabels = new Set(
                          normalizedOptions.filter((o) => !isFreeText(o.label)).map((o) => o.label)
                        );
                        const currentNormalChecked = arr.filter((v) => normalLabels.has(v));
                        const nextFreeTextValues = { ...freeTextValues, [opt.label]: text };
                        const contributions = Object.values(nextFreeTextValues).filter((v) => v.trim() !== "");
                        setFreeTextValues(nextFreeTextValues);
                        onChange([...currentNormalChecked, ...contributions]);
                      }}
                      style={{ backgroundColor: theme.colors.surface }}
                    />
                  )}
                  </React.Fragment>
                );
              })}
            </View>
          ) : (
            // Fallback boolean único
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => onChange(!value)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                paddingVertical: 13,
                paddingHorizontal: 16,
                borderRadius: 14,
                borderWidth: 1.5,
                borderColor: value ? theme.colors.primary : theme.colors.outlineVariant,
                backgroundColor: value ? theme.colors.primaryContainer : theme.colors.surface,
              }}
            >
              <View
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 6,
                  borderWidth: 2,
                  borderColor: value ? theme.colors.primary : theme.colors.outline,
                  backgroundColor: value ? theme.colors.primary : "transparent",
                  marginRight: 14,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {value && (
                  <Text style={{ color: "#fff", fontSize: 13, fontWeight: "700", lineHeight: 16 }}>
                    ✓
                  </Text>
                )}
              </View>
              <Text
                style={{
                  flex: 1,
                  fontSize: baseSize,
                  fontWeight: value ? "600" : "400",
                  color: value ? theme.colors.onPrimaryContainer : theme.colors.onSurface,
                }}
              >
                {field.displayText}
              </Text>
            </TouchableOpacity>
          )}
        </>
      )}

      {/* ── Seleção em Cards (grid 2 colunas com imagem/emoji) ── */}
      {field.type === "card-select" && (
        <>
        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 10 }}>
          {normalizedOptions.map((opt, index) => {
            const selected = activeOptionLabel === opt.label;
            return (
              <TouchableOpacity
                key={index}
                activeOpacity={0.85}
                onPress={() => {
                  setActiveOptionLabel(opt.label);
                  onChange(opt.label);
                  onOptionSelect?.(opt.label);
                }}
                style={{
                  width: "48%",
                  borderWidth: 2,
                  borderColor: selected ? theme.colors.primary : theme.colors.outlineVariant,
                  borderRadius: 14,
                  padding: 12,
                  alignItems: "center",
                  backgroundColor: selected ? theme.colors.primaryContainer : theme.colors.surface,
                }}
              >
                {opt.image ? (
                  <Image
                    source={{ uri: opt.image }}
                    style={{ width: "100%", height: 60, borderRadius: 8, marginBottom: 6 }}
                    resizeMode="cover"
                  />
                ) : null}
                {opt.icon ? <Text style={{ fontSize: 28, lineHeight: 34 }}>{opt.icon}</Text> : null}
                <Text
                  style={{
                    fontSize: baseSize - 1,
                    fontWeight: selected ? "600" : "400",
                    color: selected ? theme.colors.onPrimaryContainer : theme.colors.onSurface,
                    textAlign: "center",
                    marginTop: 4,
                  }}
                >
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
        {activeOptionLabel && isFreeText(activeOptionLabel) && (
          <TextInput
            mode="outlined"
            placeholder="Digite sua resposta"
            value={freeTextValue}
            onChangeText={(t) => { setFreeTextValue(t); onChange(t); }}
            style={{ marginTop: 10, backgroundColor: theme.colors.surface }}
          />
        )}
        </>
      )}

      {/* ── Tipo não reconhecido — evita pergunta em branco silenciosa ── */}
      {![
        "text", "number", "select", "list", "date", "slider",
        "step_choice", "checkbox", "card-select",
      ].includes(field.type) && (
        <Text style={{ fontSize: baseSize, color: theme.colors.error, fontStyle: "italic" }}>
          ⚠ Tipo de pergunta não suportado nesta versão do app.
        </Text>
      )}
    </View>
  );
};

export default DynamicFieldRenderer;
