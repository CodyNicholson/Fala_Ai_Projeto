import { Audio, type AVPlaybackSource, type AVPlaybackStatus } from 'expo-av';

export type PlaybackRate = 0.75 | 1.0;

export class AudioPlayerService {
  private activeSound: Audio.Sound | null = null;
  private opSeq = 0;

  constructor(private readonly assetMap: Record<string, AVPlaybackSource>) {}

  hasAsset(audioKey: string): boolean {
    return audioKey in this.assetMap && this.assetMap[audioKey] != null;
  }

  async prepareForPlayback(): Promise<void> {
    await Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
      playsInSilentModeIOS: true,
      staysActiveInBackground: false,
      shouldDuckAndroid: true,
      playThroughEarpieceAndroid: false,
    });
  }

  async prepareForRecording(): Promise<void> {
    const seq = ++this.opSeq;
    await this.unloadActiveSound();
    if (seq !== this.opSeq) return;

    await Audio.setAudioModeAsync({
      allowsRecordingIOS: true,
      playsInSilentModeIOS: true,
      staysActiveInBackground: false,
      shouldDuckAndroid: true,
      playThroughEarpieceAndroid: false,
    });
  }

  async play(
    audioKey: string,
    rate: PlaybackRate = 1.0,
    onFinish?: () => void
  ): Promise<void> {
    const source = this.assetMap[audioKey];
    if (!source) {
      throw new Error(`Audio asset not found for key "${audioKey}".`);
    }

    const seq = ++this.opSeq;
    await this.unloadActiveSound();
    if (seq !== this.opSeq) return;

    await this.prepareForPlayback();
    if (seq !== this.opSeq) return;

    let sound: Audio.Sound | null = null;
    try {
      const created = await Audio.Sound.createAsync(
        source,
        {
          shouldPlay: true,
          rate,
          shouldCorrectPitch: true,
          progressUpdateIntervalMillis: 150,
        },
        (status: AVPlaybackStatus) => {
          if (seq !== this.opSeq) return;
          if (status.isLoaded && status.didJustFinish) {
            onFinish?.();
          }
        }
      );
      sound = created.sound;

      if (seq !== this.opSeq) {
        await sound.unloadAsync().catch(() => undefined);
        return;
      }

      this.activeSound = sound;
    } catch (error) {
      if (sound) {
        await sound.unloadAsync().catch(() => undefined);
      }
      if (seq === this.opSeq) {
        throw error;
      }
    }
  }

  async stop(): Promise<void> {
    this.opSeq += 1;
    await this.unloadActiveSound();
  }

  async dispose(): Promise<void> {
    await this.stop();
  }

  private async unloadActiveSound(): Promise<void> {
    const sound = this.activeSound;
    this.activeSound = null;
    if (!sound) return;

    try {
      await sound.stopAsync();
    } catch {
      // Ignore errors when stopping an already unloaded sound.
    }

    try {
      await sound.unloadAsync();
    } catch {
      // Ignore errors during teardown.
    }
  }
}
