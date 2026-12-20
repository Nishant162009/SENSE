import { useSettings } from '../context/SettingsContext';
import { useSpeech } from '../context/SpeechContext';

/** What audio controls to show, depending on the person's experience profile. */
export function useAudioUi() {
  const { settings } = useSettings();
  const { status } = useSpeech();
  const hearing = settings.profile === 'hearing';
  return {
    /** The Read aloud buttons. Hidden only for the hearing profile. */
    showReadAloud: !hearing,
    /** The pause, skip and speed bar. Hidden for hearing, and for text-first until something is playing. */
    showAudioBar: !hearing && (settings.profile !== 'text' || status !== 'idle'),
  };
}
