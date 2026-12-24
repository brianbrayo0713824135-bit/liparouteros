export {};

declare global {
  interface Window {
    lipa: {
      discover: () => Promise<any[]>;
      catalogue: () => Promise<any>;
      pairRouter: (payload: {
        pairingCode: string;
        ip: string;
        username: string;
        port: number;
        privateKeyPath: string;
      }) => Promise<any>;
      openRouterDashboard: () => Promise<void>;
      selectPrivateKey: () => Promise<string | null>;
      inspect: (ip: string) => Promise<any>;
      backup: (payload: any) => Promise<any>;
      install: (payload: any) => Promise<any>;
      logs: () => Promise<string[]>;
      logTail: (file: string) => Promise<string>;
      systemInfo: () => Promise<any>;
      onLog: (cb: (line: string) => void) => (() => void) | void;
    };
  }
}