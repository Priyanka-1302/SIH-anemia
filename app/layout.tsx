import "./globals.css";

export const metadata = {
  title: "AnemiaCheck AI",
  description: "Preliminary anemia screening prototype"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
