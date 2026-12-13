import type { Metadata } from "next";
import { Homepage } from "../Homepage";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function ThemePreview({ searchParams }: { searchParams: Promise<{ theme?: string }> }) {
  const { theme } = await searchParams;
  return <Homepage previewTheme={theme} />;
}
