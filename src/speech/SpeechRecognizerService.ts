export type SpeechPermissionStatus =
  | 'undetermined'
  | 'granted'
  | 'denied'
  | 'unavailable';

export interface SpeechResultEvent {
  transcript: string;
  isFinal: boolean;
  confidence?: number;
}

export interface SpeechErrorEvent {
  code: string;
  message: string;
}

export interface SpeechStartOptions {
  lang?: string;
  interimResults?: boolean;
  contextualStrings?: string[];
  maxAlternatives?: number;
}

export interface SpeechRecognizerCallbacks {
  onStart?: () => void;
  onEnd?: () => void;
  onResult?: (event: SpeechResultEvent) => void;
  onError?: (event: SpeechErrorEvent) => void;
}

export interface SpeechRecognizerService {
  getPermissions(): Promise<SpeechPermissionStatus>;
  requestPermissions(): Promise<SpeechPermissionStatus>;
  isRecognitionAvailable(): boolean;
  startListening(options?: SpeechStartOptions): Promise<void>;
  stopListening(): Promise<void>;
  abort(): Promise<void>;
  subscribe(callbacks: SpeechRecognizerCallbacks): () => void;
}
