export interface TTSProvider {
  speak(text: string, opts: { rate: number }): Promise<void>;
  stop(): void;
}

// Returns the active provider based on env flag.
// Phase 1: always WebSpeech. Phase 2+: set TTS_PROVIDER=google|azure.
export async function getTTSProvider(): Promise<TTSProvider> {
  const { WebSpeechProvider } = await import('./web-speech');
  return new WebSpeechProvider();
}
