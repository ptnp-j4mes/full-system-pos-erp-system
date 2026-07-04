import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.showhuay.pos",
  appName: "Showhuay POS",
  webDir: "out",
  android: {
    // POS talks to shop server over LAN (http://192.168.x.x) — no TLS on local network
    allowMixedContent: true,
  },
  server: {
    cleartext: true,
  },
};

export default config;
