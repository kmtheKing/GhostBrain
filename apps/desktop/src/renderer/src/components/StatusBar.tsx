interface StatusBarProps {
  totalChunks?: number;
  vectorModel?: string;
  latencyMs?: number;
  hardwareTier?: string;
  hostRamUsedMB?: number;
  hostRamTotalMB?: number;
  engineAvailable?: boolean;
  relayConnected?: boolean;
  phoneLinked?: boolean;
}

export function StatusBar({
  totalChunks = 0,
  latencyMs = 0,
  hardwareTier = 'Search Only',
  hostRamUsedMB = 0,
  hostRamTotalMB = 0,
  engineAvailable = false,
  relayConnected = false,
  phoneLinked
}: StatusBarProps) {
  const isPhoneLinked = phoneLinked ?? relayConnected;
  const hasRamTelemetry = hostRamTotalMB > 0;
  const freeRamMB = Math.max(0, hostRamTotalMB - hostRamUsedMB);
  const freeRamGB = (freeRamMB / 1024).toFixed(1);
  const usedRamGB = (hostRamUsedMB / 1024).toFixed(1);
  const totalRamGB = (hostRamTotalMB / 1024).toFixed(1);

  return (
    <footer className="gb-compact-status" data-purpose="electron-statusbar">
      <div>
        <span>{engineAvailable ? 'Local workspace' : 'Engine unavailable'}</span>
        {engineAvailable && <span>{totalChunks.toLocaleString()} indexed chunks</span>}
        <span className="gb-status-tier" data-purpose="status-model-tier">
          {hardwareTier}
        </span>
      </div>
      <div>
        {hasRamTelemetry && (
          <span
            className="gb-status-ram"
            data-purpose="status-ram-headroom"
            title={`System memory: ${usedRamGB} GB used of ${totalRamGB} GB`}
          >
            RAM {freeRamGB} GB free
          </span>
        )}
        <span>{isPhoneLinked ? 'Private · Phone Linked' : 'Private · Offline'}</span>
        {latencyMs > 0 && (
          <span className="gb-latency">Last response {(latencyMs / 1000).toFixed(1)}s</span>
        )}
      </div>
    </footer>
  );
}
