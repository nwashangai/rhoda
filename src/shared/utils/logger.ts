export class Logger {
  static debug(message: string, ...args: any[]): void {
    if (process.env.NODE_ENV === "development") {
      console.debug(`[AI Web Interactor - DEBUG] ${message}`, ...args);
    }
  }

  static info(message: string, ...args: any[]): void {
    console.info(`[AI Web Interactor - INFO] ${message}`, ...args);
  }

  static warn(message: string, ...args: any[]): void {
    console.warn(`[AI Web Interactor - WARN] ${message}`, ...args);
  }

  static error(message: string, ...args: any[]): void {
    console.error(`[AI Web Interactor - ERROR] ${message}`, ...args);
  }
}
