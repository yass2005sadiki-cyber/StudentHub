import React, { useEffect, useRef, useState, useContext } from "react";
import {
  Animated,
  AccessibilityInfo,
  Pressable,
  Text,
  View,
  StyleSheet,
  Easing,
} from "react-native";
import Feather from "@expo/vector-icons/Feather";
export const ink = "#122C47",
  muted = "#50667A",
  green = "#126759",
  mint = "#B0F2D5",
  paper = "#F6F8F9",
  line = "#E0E7EA";
export const Motion = React.createContext(false);
export function useMotion() {
  const [on, set] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((v) => set(!v));
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", (v) =>
      set(!v),
    );
    return () => sub.remove();
  }, []);
  return on;
}
export function Enter({ children, style }) {
  const on = useContext(Motion),
    v = useRef(new Animated.Value(on ? 0 : 1)).current;
  useEffect(() => {
    if (!on) {
      v.setValue(1);
      return;
    }
    const a = Animated.timing(v, {
      toValue: 1,
      duration: 290,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    a.start();
    return () => a.stop();
  }, [on, v]);
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: v,
          transform: [
            {
              translateY: v.interpolate({
                inputRange: [0, 1],
                outputRange: [12, 0],
              }),
            },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}
export function Tap({ children, style, onPress, label, disabled = false }) {
  const v = useRef(new Animated.Value(1)).current,
    on = useContext(Motion);
  const scale = (to) => {
    if (on)
      Animated.spring(v, {
        toValue: to,
        speed: 42,
        bounciness: 2,
        useNativeDriver: true,
      }).start();
  };
  return (
    <Animated.View style={{ transform: [{ scale: v }] }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        disabled={disabled}
        onPressIn={() => scale(0.975)}
        onPressOut={() => scale(1)}
        onPress={onPress}
        style={({ pressed }) => [
          style,
          { opacity: disabled ? 0.5 : pressed ? 0.8 : 1 },
        ]}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}
export const I = ({ n, c = ink, size = 20 }) => (
  <Feather name={n} color={c} size={size} />
);
export const T = ({ children, size = 15, color = ink, b = false, style }) => (
  <Text
    style={[
      {
        fontSize: size,
        lineHeight: Math.ceil(size * 1.36),
        color,
        fontWeight: b ? "700" : "400",
        letterSpacing: size >= 24 ? -0.85 : 0,
      },
      style,
    ]}
  >
    {children}
  </Text>
);
export const Row = ({ children, style }) => (
  <View
    style={[{ flexDirection: "row", alignItems: "center", gap: 10 }, style]}
  >
    {children}
  </View>
);
export const Card = ({ children, style }) => (
  <View style={[s.card, style]}>{children}</View>
);
export const Title = ({ children }) => (
  <T size={21} b style={{ marginTop: 8 }}>
    {children}
  </T>
);
export const Button = ({
  children,
  onPress,
  light = false,
  disabled = false,
}) => (
  <Tap
    disabled={disabled}
    onPress={onPress}
    style={[s.button, { backgroundColor: light ? "#E4F4EF" : ink }]}
  >
    <T b color={light ? green : "white"}>
      {children}
    </T>
  </Tap>
);
export const Empty = ({ message }) => (
  <Card>
    <Row>
      <I n="info" c={muted} />
      <T color={muted} style={{ flex: 1 }}>
        {message}
      </T>
    </Row>
  </Card>
);
export const s = StyleSheet.create({
  card: {
    backgroundColor: "white",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: line,
    padding: 17,
    gap: 10,
  },
  button: {
    minHeight: 54,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    padding: 12,
  },
  input: {
    paddingHorizontal: 15,
    paddingVertical: 16,
    fontSize: 16,
    color: ink,
    flex: 1,
  },
  field: {
    backgroundColor: "white",
    borderRadius: 15,
    borderWidth: 1,
    borderColor: "#CBD7DD",
    paddingHorizontal: 14,
  },
  spread: { justifyContent: "space-between" },
  divider: { borderTopColor: line, borderTopWidth: 1, paddingTop: 14 },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 15,
    backgroundColor: "white",
    alignItems: "center",
    justifyContent: "center",
  },
});
export function Orbit() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <View
          key={i}
          style={{
            position: "absolute",
            height: 184 + i * 15,
            width: 112 + i * 13,
            borderRadius: 130,
            borderColor: "#61C7B2",
            borderWidth: 1.3,
            opacity: 0.45,
            top: -105 + i * 3,
            right: -42 - i * 6,
            transform: [{ rotate: "38deg" }],
          }}
        />
      ))}
    </View>
  );
}
