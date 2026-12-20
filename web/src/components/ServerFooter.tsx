import { useEffect } from 'react';
import { RefreshCw } from 'lucide-react';
import { useServerStatus } from '../hooks/useServerStatus';
import { useUsage } from '../hooks/useUsage';

/** Server and credit status. Pass `signal` and it refreshes the usage count whenever the signal changes. */
export default function ServerFooter({ signal }: { signal?: unknown }) {
  const { status, recheck } = useServerStatus();
  const { usage, refresh } = useUsage();

  useEffect(() => {
    refresh();
  }, [signal, refresh]);

  const text =
    status.state === 'checking'
      ? 'Checking the SENSE server…'
      : status.state === 'offline'
        ? 'The SENSE server is not running. Start it from the server folder with npm run dev.'
        : status.aiConfigured
          ? `The SENSE server is running and an AI key is set (model: ${usage?.model || 'unknown'}).`
          : 'The SENSE server is running, but no AI key is set. Add it to server/.env.';

  return (
    <div className="mt-6 space-y-1 border-t border-line pt-3 text-sm text-muted">
      <div className="flex flex-wrap items-center gap-3">
        <p>{text}</p>
        <button
          type="button"
          className="btn btn-quiet min-h-[36px] px-2 py-1"
          onClick={() => {
            recheck();
            refresh();
          }}
        >
          <RefreshCw aria-hidden="true" size={16} />
          Check again
        </button>
      </div>
      {usage && (
        <p>
          AI calls today: {usage.calls} of {usage.cap}.{' '}
          {usage.estimatedCredits !== null
            ? `Estimated credits used today: ${usage.estimatedCredits} (SENSE's own estimate, not your account balance).`
            : 'No credit estimate is available for this model.'}
        </p>
      )}
    </div>
  );
}
