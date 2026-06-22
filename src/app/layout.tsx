import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Error to PR",
  description: "Local Crashlytics to pull request automation dashboard"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
