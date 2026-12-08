
import "./globals.css";

export const metadata = {
  title: "LungAntigen | Cancer Research Platform",
  description:
    "Computational lung cancer antigen research and CAR-NK prioritisation platform.",
  applicationName: "LungAntigen Research"
};

export const viewport = {
  width: "device-width",
  initialScale: 1
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
