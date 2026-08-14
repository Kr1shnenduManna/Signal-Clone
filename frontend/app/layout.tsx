import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/contexts/AuthContext";
import { WebSocketProvider } from "@/contexts/WebSocketContext";
import { PresenceProvider } from "@/contexts/PresenceContext";
import { ConversationsProvider } from "@/contexts/ConversationsContext";

export const metadata: Metadata = {
  title: "Signal Clone",
  description: "A functional Signal clone with real-time messaging",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex h-full flex-col">
        <AuthProvider>
          <WebSocketProvider>
            <PresenceProvider>
              <ConversationsProvider>{children}</ConversationsProvider>
            </PresenceProvider>
          </WebSocketProvider>
        </AuthProvider>
      </body>
    </html>
  );
}