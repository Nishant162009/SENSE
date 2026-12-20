import RadioGroup from './RadioGroup';
import { useSettings, type ExplainMode, type Length } from '../context/SettingsContext';

const MODES: { value: ExplainMode; label: string; hint: string }[] = [
  { value: 'simple', label: 'Simple', hint: 'Plain words' },
  { value: 'detailed', label: 'Detailed', hint: 'Full explanation' },
  { value: 'steps', label: 'Step by step', hint: 'One idea at a time' },
];

const LENGTHS: { value: Length; label: string; hint: string }[] = [
  { value: 'short', label: 'Short', hint: 'About 80 words' },
  { value: 'medium', label: 'Medium', hint: 'About 150 to 200 words' },
  { value: 'long', label: 'Long', hint: 'Up to about 350 words' },
];

/** The two answer preferences, switchable while working. Changes are saved as the person's defaults. */
export default function StyleControls() {
  const { settings, update } = useSettings();
  return (
    <div className="mb-4 space-y-4">
      <RadioGroup legend="Explanation style" value={settings.mode} options={MODES} onChange={(v) => update('mode', v)} />
      <RadioGroup legend="Answer length" value={settings.length} options={LENGTHS} onChange={(v) => update('length', v)} />
    </div>
  );
}
