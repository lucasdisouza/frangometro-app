import { createFileRoute } from '@tanstack/react-router';
import { OnboardingQuestions } from '@/components/frangometro/onboarding';
import { FirstUseConsent } from '@/components/frangometro/privacy-notices';
import { pageHead } from '@/components/frangometro/app';
export const Route=createFileRoute('/onboarding')({head:()=>pageHead('Seu começo','Perguntas opcionais para escolher objetivos, conferir metas e organizar seu treino. Dá para parar e continuar depois, sem perder as respostas.'),component:()=> <><OnboardingQuestions standalone/><FirstUseConsent/></>});