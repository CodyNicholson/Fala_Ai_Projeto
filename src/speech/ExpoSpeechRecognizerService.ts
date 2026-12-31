import {
  AVAudioSessionCategory,
  AVAudioSessionCategoryOptions,
  AVAudioSessionMode,
  ExpoSpeechRecognitionModule,
} from 'expo-speech-recognition';
import type {
  SpeechPermissionStatus,
  SpeechRecognizerCallbacks,
  SpeechRecognizerService,
  SpeechStartOptions,
} from './SpeechRecognizerService';

type NativePermissionResponse = Awaited<
  ReturnType<typeof ExpoSpeechRecognitionModule.getPermissionsAsync>
>;

function mapPermissionResponse(
  response: NativePermissionResponse
): SpeechPermissionStatus {
  if (response.granted) {
    return 'granted';
  }
  if (response.restricted) {
    return 'unavailable';
  }
  if (response.status === 'denied' || !response.canAskAgain) {
    return 'denied';
  }
  return 'undetermined';
}

export class ExpoSpeechRecognizerService implements SpeechRecognizerService {
  isRecognitionAvailable(): boolean {
    try {
      return ExpoSpeechRecognitionModule.isRecognitionAvailable();
    } catch {
      return false;
    }
  }

  async getPermissions(): Promise<SpeechPermissionStatus> {
    if (!this.isRecognitionAvailable()) {
      return 'unavailable';
    }
    const response = await ExpoSpeechRecognitionModule.getPermissionsAsync();
    return mapPermissionResponse(response);
  }

  async requestPermissions(): Promise<SpeechPermissionStatus> {
    if (!this.isRecognitionAvailable()) {
      return 'unavailable';
    }
    const response = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
    return mapPermissionResponse(response);
  }

  async startListening(options: SpeechStartOptions = {}): Promise<void> {
    ExpoSpeechRecognitionModule.start({
      lang: options.lang ?? 'pt-BR',
      interimResults: options.interimResults ?? true,
      maxAlternatives: options.maxAlternatives ?? 3,
      contextualStrings: options.contextualStrings,
      continuous: false,
      addsPunctuation: false,
      iosTaskHint: 'dictation',
      iosCategory: {
        category: AVAudioSessionCategory.playAndRecord,
        categoryOptions: [
          AVAudioSessionCategoryOptions.defaultToSpeaker,
          AVAudioSessionCategoryOptions.allowBluetooth,
        ],
        mode: AVAudioSessionMode.measurement,
      },
    });
  }

  async stopListening(): Promise<void> {
    ExpoSpeechRecognitionModule.stop();
  }

  async abort(): Promise<void> {
    ExpoSpeechRecognitionModule.abort();
  }

  subscribe(callbacks: SpeechRecognizerCallbacks): () => void {
    const subscriptions = [
      ExpoSpeechRecognitionModule.addListener('start', () => {
        callbacks.onStart?.();
      }),
      ExpoSpeechRecognitionModule.addListener('end', () => {
        callbacks.onEnd?.();
      }),
      ExpoSpeechRecognitionModule.addListener('result', (event) => {
        const best = event.results?.[0];
        if (!best) return;
        callbacks.onResult?.({
          transcript: best.transcript ?? '',
          isFinal: Boolean(event.isFinal),
          confidence: best.confidence >= 0 ? best.confidence : undefined,
        });
      }),
      ExpoSpeechRecognitionModule.addListener('error', (event) => {
        callbacks.onError?.({
          code: event.error,
          message: event.message || event.error,
        });
      }),
    ];

    return () => {
      for (const subscription of subscriptions) {
        subscription.remove();
      }
    };
  }
}
