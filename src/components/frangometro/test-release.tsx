import { useState } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
export const termsVersion='termos-2026-11-14-e';
export const storageNotice='Com conta, seus registros ficam neste aparelho e também na nuvem. Sem conta, ficam só neste aparelho. Limpar o navegador não apaga a conta nem a cópia na nuvem.';
export function TestRelease(){const [dismissed,setDismissed]=useState(false);return <><div className="release-space"/>{!dismissed&&<aside className="test-release"><span>Versão de teste. Em breve nas lojas.</span><Button variant="tool" size="touch" aria-label="Dispensar até a próxima abertura" onClick={()=>setDismissed(true)}><X/></Button></aside>}<footer className="copyright-footer">© 2026 Lucas de Souza Nunes</footer></>;}