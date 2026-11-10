interface StatusBarProps {
 totalChunks?:number;vectorModel?:string;latencyMs?:number;hardwareTier?:string;hostRamUsedMB?:number;hostRamTotalMB?:number;engineAvailable?:boolean;relayConnected?:boolean;
}
export function StatusBar({totalChunks=0,latencyMs=0,engineAvailable=false,relayConnected=false}:StatusBarProps){
 return <footer className="gb-compact-status" data-purpose="electron-statusbar"><div><span>{engineAvailable?'Local workspace':'Engine unavailable'}</span>{engineAvailable&&<span>{totalChunks.toLocaleString()} indexed chunks</span>}</div><div><span>{relayConnected?'Relay connected':'Relay disconnected'}</span>{latencyMs>0&&<span className="gb-latency">Last response {(latencyMs/1000).toFixed(1)}s</span>}</div></footer>
}
