import {useEffect,useState} from 'react';
import {MobileRemote} from './MobileRemote';
import {ConnectModal} from '../landing/ConnectModal';
import {relayClient,parsePairingInput} from '../../lib/relay-client';

export default function RemoteExperience(){
 const [pairing,setPairing]=useState(false);
 useEffect(()=>{
  const handleHash=()=>{
   const hash=window.location.hash;
   if(!hash||!hash.includes('code='))return;
   try{
    const parsed=parsePairingInput(hash);
    window.history.replaceState(null,'',window.location.pathname+window.location.search);
    setPairing(false);
    void relayClient.pair(parsed.code,{sessionId:parsed.sessionId,expectedFp:parsed.expectedFp}).catch(()=>{});
   }catch{
    window.history.replaceState(null,'',window.location.pathname+window.location.search);
   }
  };
  handleHash();
  window.addEventListener('hashchange',handleHash);
  return()=>window.removeEventListener('hashchange',handleHash);
 },[]);
 return <><MobileRemote onOpenConnectModal={()=>setPairing(true)}/><ConnectModal isOpen={pairing} onClose={()=>setPairing(false)} onSuccessfulPair={()=>setPairing(false)}/></>;
}
