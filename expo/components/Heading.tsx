import { Text, type TextProps } from "react-native";

import { cn } from "@/lib/utils";

const sizes = {
  xl: "text-[34px] leading-[40px]",
  lg: "text-[28px] leading-[34px]",
  md: "text-[22px] leading-[28px]",
  sm: "text-[17px] leading-[22px]",
};

/** The app's condensed, upper-case heading face. */
export function Heading({
  size = "lg",
  className,
  style,
  ...props
}: TextProps & { size?: keyof typeof sizes; className?: string }) {
  return (
    <Text
      accessibilityRole="header"
      className={cn("uppercase text-foreground", sizes[size], className)}
      style={[{ fontFamily: "BarlowCondensed_700Bold", letterSpacing: 0.5 }, style]}
      {...props}
    />
  );
}
