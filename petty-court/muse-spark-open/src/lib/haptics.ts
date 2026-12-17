import { Platform } from "react-native";

let Haptics: any = null;
try {
  Haptics = require("expo-haptics");
} catch {}

export async function haptic(type: "light" | "medium" | "heavy" | "success" | "error" | "selection" = "light") {
  if (Platform.OS === "web") {
    if ("vibrate" in navigator) {
      const map: Record<string, number | number[]> = {
        light: 10,
        medium: 20,
        heavy: 40,
        success: [10, 30, 10],
        error: [30, 20, 30],
        selection: 5,
      };
      try { (navigator as any).vibrate(map[type]); } catch {}
    }
    return;
  }
  if (!Haptics) return;
  try {
    if (type === "success") await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else if (type === "error") await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    else if (type === "selection") await Haptics.selectionAsync();
    else if (type === "light") await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    else if (type === "medium") await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    else await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
  } catch {}
}
