// https://webmachinelearning.github.io/translation-api/
type TranslationAvailability = 'unavailable' | 'downloadable' | 'downloading' | 'available';

interface TranslatorLanguages {
  sourceLanguage: string;
  targetLanguage: string;
}

interface DetectorLanguages {
  expectedInputLanguages?: string[];
}

interface TranslationOperationOptions {
  signal?: AbortSignal;
}

interface TranslationCreateOptions extends TranslationOperationOptions {
  monitor?: (monitor: EventTarget) => void;
}

interface TranslationSession {
  readonly inputQuota: number;
  measureInputUsage(input: string, options?: TranslationOperationOptions): Promise<number>;
  destroy(): void;
}

interface Translator extends TranslationSession {
  readonly sourceLanguage: string;
  readonly targetLanguage: string;
  translate(input: string, options?: TranslationOperationOptions): Promise<string>;
  translateStreaming(input: string, options?: TranslationOperationOptions): ReadableStream<string>;
}

interface LanguageDetector extends TranslationSession {
  readonly expectedInputLanguages: readonly string[] | null;
  detect(input: string, options?: TranslationOperationOptions): Promise<{ detectedLanguage: string; confidence: number }[]>;
}

declare const Translator: {
  availability(options: TranslatorLanguages): Promise<TranslationAvailability>;
  create(options: TranslatorLanguages & TranslationCreateOptions): Promise<Translator>;
};

declare const LanguageDetector: {
  availability(options?: DetectorLanguages): Promise<TranslationAvailability>;
  create(options?: DetectorLanguages & TranslationCreateOptions): Promise<LanguageDetector>;
};

interface Window {
  readonly Translator: typeof Translator;
  readonly LanguageDetector: typeof LanguageDetector;
}
