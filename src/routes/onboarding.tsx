import { createFileRoute } from '@tanstack/react-router';
import { OnboardingQuestions } from '@/components/frangometro/onboarding';
import { FirstUseConsent } from '@/components/frangometro/privacy-notices';
import { pageHead } from '@/components/frangometro/app';
export const Route=createFileRoute('/onboarding')({head:()=>pageHead('Seu começo','Oito passos opcionais para escolher objetivos, conferir metas e organizar seu treino.'),component:()=> <><OnboardingQuestions standalone/><FirstUseConsent/></>});