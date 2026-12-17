'use client';
import { FormEvent, useState } from 'react';
export default function AuthForm({change=false,csrf=''}:{change?:boolean;csrf?:string}) {
  const [activation,setActivation]=useState(false);const [message,setMessage]=useState('');const [busy,setBusy]=useState(false);
  async function submit(event:FormEvent<HTMLFormElement>){event.preventDefault();const form=event.currentTarget;const data=new FormData(form);const password=String(data.get('password'));if((change||activation)&&password!==data.get('confirm')){setMessage('Le password non coincidono.');return;}setBusy(true);setMessage('');
    try {const response=await fetch(`/api/auth/${change?'password':activation?'activate':'login'}`,{method:'POST',headers:{'Content-Type':'application/json','x-csrf-token':csrf},body:JSON.stringify(Object.fromEntries(data))});const result=await response.json();if(!response.ok){setMessage(result.error);return;}form.reset();if(change)location.assign('/login?changed=1');else if(activation){setActivation(false);setMessage('Password configurata. Ora puoi accedere.');}else location.assign('/iptv');}catch{setMessage('Connessione non disponibile. Riprova.');}finally{setBusy(false);}}
  return <section className="auth-card"><p className="eyebrow">BARONIZE / AREA PRIVATA</p><h1>{change?'Cambia password':activation?'Configura password':'Bentornato.'}</h1><p>{change?'La modifica disconnette tutte le sessioni.':'Solo gli utenti creati dall’admin possono accedere all’IPTV. YouTube è pubblico.'}</p><form onSubmit={submit}>
    {!change&&<label>Nome utente<input name="username" autoComplete="username" required minLength={3} maxLength={32} pattern="[a-z0-9][a-z0-9_.\-]{2,31}"/></label>}
    {change&&<label>Password attuale<input type="password" name="current" required autoComplete="current-password" maxLength={128}/></label>}
    {activation&&<label>Codice monouso dell’admin<input name="code" autoComplete="off" required maxLength={64}/></label>}
    <label>{change||activation?'Nuova password':'Password'}<input type="password" name="password" required autoComplete={change||activation?'new-password':'current-password'} minLength={change||activation?15:1} maxLength={128}/></label>
    {(change||activation)&&<><label>Conferma password<input type="password" name="confirm" required autoComplete="new-password" minLength={15} maxLength={128}/></label><p className="tip">15–128 caratteri. Scegli una passphrase lunga o una password casuale; evita nome utente, sequenze e ripetizioni.</p></>}
    <button className="primary" disabled={busy}>{busy?'Attendi…':change?'Salva e disconnetti':activation?'Configura password':'Accedi'}</button>
  </form>{message&&<p role="status" className="form-message">{message}</p>}{!change&&<button className="text-button" onClick={()=>{setActivation(!activation);setMessage('');}}>{activation?'Torna al login':'Hai un codice di configurazione?'}</button>}
  {!change&&<p className="tip">Dopo un riavvio chiedi all’admin un nuovo codice. Nessuna registrazione pubblica.</p>}</section>;
}
